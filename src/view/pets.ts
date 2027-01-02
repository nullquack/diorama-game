/**
 * The companions in the tower game: Glo, Embla's dragon, and Grim, Ylva's wolf (view/companions). One instanced mesh for all Glos, one for every Grim in a player's colour (docs/round4/heroes.md, 3.8 and 3.9).
 * The rules only know a point, a direction and a state for each of them (Hero.petX, petZ, petDir, petS, petEl); everything between two of those is made here: the way from her arm into the air, the gallop, the bite, the leap, the breath, the landing.
 * At home both belong to the figure that is drawn, not to the point the rules keep: whoever guesses ahead in co-op never sees them trailing behind her.
 * Their Wardens' figures are found in the scene (`userData.fig`, set by figures/embla.ts and figures/ylva.ts). Where they are is told to the effects through GLOS and GRIMS.
 * Ravn's copies are bodies of his own figure: view/heroes.ts. The wolves of ice that come with Ylva's winter are soldiers: view/soldiers.ts.
 */
import * as THREE from 'three';
import { ABILITIES } from '@/content/heroes';
import { shapeOf } from '@/content/shapes';
import { clamp, clamp01, damp, lerp, lerpAngle, smooth, wrapAngle } from '@/core/math';
import { PLAYER_COLORS } from '@/core/palette';
import { PET } from '@/sim/pets';
import { HF, type Form, type Hero, type SimEvent } from '@/sim/types';
import type { SwarmCtx, SwarmSystem } from '@/swarm/view/types';
import { Glo, GloFlock, GLOS, TIMES, type GloInput, type Spot } from './companions/glo';
import { GRIMS, Wolves } from './companions/grim';
import type { HeroFigure } from './figures';
import { mount, nestOf, perchOf } from './figures/embla';
import { xrayMesh } from './figures/ghost';
import { BESIDE, handOn, HEEL } from './figures/ylva';
import { col, rnd } from './fx/common';
import { D } from './fx/decals';
import { HANDS } from './fx/dolls';
import { P } from './fx/recipes';
import { HERO_SCALE } from './heroes';
import type { ViewCtx, ViewSystem } from './types';

const SHADE = col('#241c48'), RIME = col('#dff6ff'), COLD = col('#8fd0f2'), DUST = col('#cbb692');
const PUFF = { ...P.dust, life: [0.3, 0.5] as const, size: [0.9, 1.1] as const };
/** seconds of the ways there and back: into the saddle, down again */ const UP = { from: 0.14, to: 0.42, down: 0.22 } as const;
/** how long Grim howls, bites, and leaps with her (Soft Paws); after so many seconds at rest he sits down */ const HOWL = 1.3, BITE = 0.46, LEAP = 0.34, SITS = 9;
/** nobody goes further than this in one frame: it was put there */ const JUMP = 7;

/** The point of the rules between two of its steps. It has no "one step ago" of its own, so that is kept here. And when the picture was elsewhere a moment ago (it comes from her arm, or the host has corrected it), it gets there by and by instead of at once. */
class Way {
  x = 0; z = 0; dir = 0; /** units a second, smoothed */ v = 0; private ax = 0; private az = 0; private ad = 0; private bx = 0; private bz = 0; private bd = 0; private tick = -1; private ox = 0; private oz = 0; private live = false;
  step(h: Hero, c: ViewCtx, /** it did not come from the rules in the last frame: start from here */ from: { x: number; z: number } | null): void {
    const t = c.state.tick, n = t - this.tick; if (n !== 0) { const k = n > 0 && n < 4 ? (n - 1) / n : 0; this.ax = n > 0 && n < 4 ? lerp(this.bx, h.petX, k) : h.petX; this.az = n > 0 && n < 4 ? lerp(this.bz, h.petZ, k) : h.petZ; this.ad = n > 0 && n < 4 ? lerpAngle(this.bd, h.petDir, k) : h.petDir; this.bx = h.petX; this.bz = h.petZ; this.bd = h.petDir; this.tick = t; }
    const a = c.alpha, tx = lerp(this.ax, this.bx, a), tz = lerp(this.az, this.bz, a), dt = c.dt; if (from) { this.ox = from.x - tx; this.oz = from.z - tz; this.x = from.x; this.z = from.z; this.live = true; }
    else if (this.live) { const jx = tx + this.ox - this.x, jz = tz + this.oz - this.z, most = 46 * dt + 0.05; /* faster than anything of theirs: it was put there */ const l = Math.hypot(jx, jz); if (l > most && l < JUMP) { this.ox -= (jx / l) * (l - most); this.oz -= (jz / l) * (l - most); } }
    const q = Math.exp(-9 * dt); this.ox *= q; this.oz *= q; const nx = tx + this.ox, nz = tz + this.oz; if (this.live && dt > 1e-5) this.v = damp(this.v, Math.min(40, Math.hypot(nx - this.x, nz - this.z) / dt), 16, dt); this.x = nx; this.z = nz; this.dir = lerpAngle(this.ad, this.bd, a); this.live = true;
  }
}

interface Dragon { glo: Glo; in: GloInput; way: Way; /** in the last frame it was with her */ home: boolean; seen: number; shotT: number; /** seconds into the breath, −1 none; this one is the second, which comes back the other way */ breath: number; back: boolean; dur: number; still: number; ride: number; /** seconds since she was put down */ down: number; lift: number; yawnT: number }
interface Beast { pack: Wolves; xray: THREE.InstancedMesh; way: Way; x: number; y: number; z: number; dir: number; vx: number; vz: number; home: boolean; seen: number; color: string; still: number; leapT: number; howlT: number; /** how far he has gone without leaving anything */ state: number; held: number; hx: number; hz: number; paw: number }

export function createPets(ctx: ViewCtx): ViewSystem {
  const S = ctx.engine.scene, dragons = new Map<number, Dragon>(), beasts = new Map<number, Beast>(), figs = new Map<number, HeroFigure>(); let flock: GloFlock | null = null, frame = 0;
  const spot = (): Spot => ({ x: 0, y: 0, z: 0, yaw: 0 }), FROM = { x: 0, y: 0, z: 0 };
  const fly = (): GloFlock => { if (!flock) { flock = new GloFlock(); S.add(flock.group); } return flock; };
  /** her figure: the one nearest to her of those in the scene that are hers */
  const figure = (h: Hero): HeroFigure | null => {
    const was = figs.get(h.id); if (was && was.object.parent && was.spec.id === h.hero) { const p = was.object.position; if (!sure(h, p)) { /* somebody else's after all */ } else return was; }
    let best: HeroFigure | null = null, bd = 9; for (const o of S.children) { const f = o.userData.fig as HeroFigure | undefined; if (!f || f.spec.id !== h.hero) continue; const d = (o.position.x - h.x) ** 2 + (o.position.z - h.z) ** 2; if (d < bd) { bd = d; best = f; } } if (best) figs.set(h.id, best); return best;
  };
  const sure = (h: Hero, p: THREE.Vector3): boolean => (p.x - h.x) ** 2 + (p.z - h.z) ** 2 < 9 || ctx.state.heroes.filter((o) => o.hero === h.hero).length < 2;
  const color = (h: Hero): string => PLAYER_COLORS[h.color % 4];
  const hatch = (h: Hero): Dragon => { const q: Dragon = { glo: new Glo((h.id * 0.37 + 0.37) % 1), in: { petX: h.x, petZ: h.z, petDir: h.dir, petS: 0, petEl: 0, perch: spot(), nest: spot(), size: HERO_SCALE, still: 0, moving: 0, ground: () => 0, breathT: -1 }, way: new Way(), home: true, seen: 0, shotT: h.shotT, breath: -1, back: false, dur: TIMES.breath, still: 0, ride: 0, down: 9, lift: 0, yawnT: rnd(20, 50) }; q.in.ground = (x, z) => ctx.y(x, z) + q.lift; dragons.set(h.id, q); GLOS.set(h.id, q.glo); return q; };
  const whelp = (h: Hero): Beast => { const pack = new Wolves(1, { color: color(h), scale: HERO_SCALE }), xray = xrayMesh(pack.low.geometry, pack.bones.tex, pack.uniforms.uPlayer, 0.9); xray.matrixAutoUpdate = false; S.add(pack.group, xray); const q: Beast = { pack, xray, way: new Way(), x: h.x + 0.9, y: 0, z: h.z - 0.3, dir: h.dir, vx: 0, vz: 0, home: true, seen: 0, color: color(h), still: 0, leapT: 9, howlT: 9, state: 0, held: 0, hx: h.x, hz: h.z, paw: 0 }; beasts.set(h.id, q); GRIMS.set(h.id, pack.all[0]); pack.all[0].onStep = (x, z, dir, force) => print(q, x, z, dir, force); return q; };
  for (const h of ctx.state.heroes) if (h.state !== 'gone') { if (h.hero === 'embla') { fly(); hatch(h); } else if (h.hero === 'ylva') whelp(h); }

  /** where a paw came down at a run: a print of rime, and a little of the ground */
  function print(q: Beast, x: number, z: number, dir: number, force: number): void {
    const fx = ctx.vfx.fx; if (!fx || force < 0.35 || fx.ground.isWater?.(x, z)) return; q.paw++; fx.decals.add(D.FROSTRING, x, z, 0.30 + 0.14 * force, RIME, 1.1, { alpha: 0.85, rot: dir }); if (q.paw & 1 && force > 0.7) fx.sprites.emit(PUFF, x, fx.y(x, z) + 0.06, z, -Math.sin(dir) * 1.1, 0.5, -Math.cos(dir) * 1.1, 0.34, q.home ? DUST : RIME, q.home ? null : COLD);
  }

  // ------------------------------------------------------------------------------------------------ Glo
  function glo(h: Hero, c: ViewCtx): void {
    const q = dragons.get(h.id) ?? hatch(h), i = q.in, f = figure(h), dt = c.dt; q.seen = frame; const ridden = h.state === 'alive' && (h.petS === PET.ridden || (h.flags & HF.RIDING) !== 0), S0 = ridden ? PET.ridden : h.state === 'alive' ? h.petS : PET.home, hx = lerp(h.px, h.x, c.alpha), hz = lerp(h.pz, h.z, c.alpha), yaw = lerpAngle(h.pdir, h.dir, c.alpha);
    q.still = h.moving > 0.05 || S0 !== PET.home || c.now - h.shotT < 1.5 ? 0 : q.still + dt; if (q.breath >= 0) { q.breath += dt * (TIMES.breath / q.dur); if (q.breath > TIMES.breath) { const more = !q.back && h.petS === PET.holds && h.hold !== 2; q.breath = more ? 0 : -1; if (more) { q.back = true; i.breathHalf = -(i.breathHalf ?? 0.65); } } } /* still busy when it should be done: the talent of the second breath, embla16a */
    if (f) { perchOf(f, i.perch); nestOf(f, i.nest); f.st.petting = damp(f.st.petting ?? 0, S0 === PET.home && q.still < 6 ? 1 : 0, 12, dt); } else { const g = c.y(hx, hz); i.perch.x = i.nest.x = hx; i.perch.y = g + 1.5; i.nest.y = g + 2.3; i.perch.z = i.nest.z = hz; i.perch.yaw = i.nest.yaw = yaw; }
    const atHome = S0 === PET.home || S0 === PET.swallows; if (ridden) { q.way.step(h, c, { x: hx, z: hz }); i.petX = hx; i.petZ = hz; i.petDir = yaw; } else if (atHome) { q.way.step(h, c, null); i.petX = q.way.x; i.petZ = q.way.z; i.petDir = yaw; } else { q.way.step(h, c, q.home ? { x: hx, z: hz } : null); i.petX = q.way.x; i.petZ = q.way.z; i.petDir = q.way.dir; } q.home = atHome;
    i.petS = S0; i.petEl = h.petEl; i.still = q.still; i.moving = h.moving; i.breathT = q.breath; if (ridden && q.ride > 0.55) { /* in the air it never stops: the mouth wanders to and fro inside the breath */ const n = ABILITIES.ride.n; i.breathT = 0.4 + 0.22 * Math.sin(c.now * 3.1); i.breathLen = n.len[0]; i.breathHalf = n.ang[0]; i.petDir = h.aim; } if (q.breath >= 0 && !ridden && S0 === PET.home) i.petS = PET.holds; /* it blows on to the end, wherever the rules are by now */
    if (q.shotT !== h.shotT) { q.shotT = h.shotT; if (S0 === PET.attacks || S0 === PET.holds || ridden) q.glo.bite(); } if (S0 === PET.home && (q.yawnT -= dt) < 0) { q.yawnT = rnd(24, 60); if (q.still > 2 && q.still < 6) q.glo.yawn(); }
    q.glo.step(dt, i); fly().put(q.glo); const v = q.glo.view, g = c.y(v.x, v.z), up = v.y - g; if (c.vfx.fx && !atHome && up > 0.4) { const r = (ridden ? 1.15 : 0.55) * HERO_SCALE; c.vfx.fx.decals.push(D.SHADOW, v.x, g, v.z, r, r * 0.9, v.yaw, SHADE, 0.62, 0.55, c.now, v.seed); }
    // ---- her into the saddle, and down again
    if (!f) return; if (ridden) { if (q.ride === 0) q.down = 9; q.ride += dt; FROM.x = f.object.position.x; FROM.y = f.object.position.y; FROM.z = f.object.position.z; const k = smooth(UP.from, UP.to, q.ride); if (q.ride > 0.2 && f.perf?.name !== 'ride') f.play('ride', h.dir); f.st.beat = v.beat; f.ground = null; mount(f, q.glo.seat, FROM, k, q.glo.horn); raise(h, f, FROM); }
    else if (q.ride > 0) { q.ride = 0; q.down = 0; f.stop('ride'); f.play('land', h.dir); }
    if (!ridden && q.down < UP.down) { const k = q.down / UP.down, p = f.object.position; FROM.x = p.x; FROM.y = p.y; FROM.z = p.z; p.y += 1.25 * HERO_SCALE * (1 - k * k); q.down += dt; if (q.down >= UP.down) ground(f, c); raise(h, f, FROM); }
  }
  /** her feet find the ground again */ const ground = (f: HeroFigure, c: ViewCtx): void => { const p = f.object.position; f.ground = (a, b) => c.y(a, b) - c.y(p.x, p.z); };
  /** whoever asks where her hands are gets the place she is drawn at */ const raise = (h: Hero, f: HeroFigure, from: { x: number; y: number; z: number }): void => { const H = HANDS[h.id & 3], p = f.object.position; if (!H.live) return; for (const k of ['tip', 'butt', 'hand', 'head'] as const) { H[k].x += p.x - from.x; H[k].y += p.y - from.y; H[k].z += p.z - from.z; } H.up = p.y - from.y; f.pivot.updateWorldMatrix(true, false); };

  // ------------------------------------------------------------------------------------------------ Grim
  function grim(h: Hero, c: ViewCtx): void {
    const q = beasts.get(h.id) ?? whelp(h), w = q.pack.all[0], f = figure(h), dt = Math.max(1e-4, c.dt), css = color(h); q.seen = frame; if (css !== q.color) { q.color = css; q.pack.setColor(css); }
    const hx = lerp(h.px, h.x, c.alpha), hz = lerp(h.pz, h.z, c.alpha), yaw = lerpAngle(h.pdir, h.dir, c.alpha), sn = Math.sin(yaw), cs = Math.cos(yaw), down = h.state !== 'alive', home = down || h.petS === PET.home && q.leapT > LEAP, hvx = (hx - q.hx) / dt, hvz = (hz - q.hz) / dt; q.hx = hx; q.hz = hz; q.leapT += dt; q.howlT += dt;
    const ox = q.x, oz = q.z, first = q.pack.show[0] <= 0 && q.seen < 2; let turn = q.dir;
    if (home) { // at heel: his own legs, with an eye on her
      const going = Math.hypot(hvx, hvz) > 0.6, s = going ? HEEL : BESIDE, tx = hx + (cs * s.x + sn * s.z) * HERO_SCALE, tz = hz + (cs * s.z - sn * s.x) * HERO_SCALE; let dx = tx - q.x, dz = tz - q.z; const d = Math.hypot(dx, dz); if (d > 18 || first) { q.x = tx; q.z = tz; q.vx = q.vz = 0; }
      else { const v = Math.min(15, Math.min(d * 7, 14) + 0), ax = d > 1e-4 ? (dx / d) * v + hvx * 0.72 * clamp01(1.6 - d * 0.2) : 0, az = d > 1e-4 ? (dz / d) * v + hvz * 0.72 * clamp01(1.6 - d * 0.2) : 0, k = 1 - Math.exp(-16 * dt), cap = Math.min(16, Math.hypot(ax, az)) / (Math.hypot(ax, az) || 1); q.vx += (ax * cap - q.vx) * k; q.vz += (az * cap - q.vz) * k; if (!going && d < 0.06) { q.vx = q.vz = 0; } q.x += q.vx * dt; q.z += q.vz * dt; }
      // not through her: he goes round her feet
      dx = q.x - hx; dz = q.z - hz; const l = Math.hypot(dx, dz), R = 0.62 * HERO_SCALE; if (l < R && l > 1e-3) { q.x = hx + (dx / l) * R; q.z = hz + (dz / l) * R; } const sp = Math.hypot(q.vx, q.vz); turn = sp > 0.9 ? Math.atan2(q.vx, q.vz) : yaw + (going ? 0 : BESIDE.turn); q.still = sp > 0.5 || going ? 0 : q.still + dt; q.way.step(h, c, { x: q.x, z: q.z });
    } else { q.way.step(h, c, q.home ? { x: q.x, z: q.z } : null); q.x = q.way.x; q.z = q.way.z; q.vx = (q.x - ox) / dt; q.vz = (q.z - oz) / dt; const sp = Math.hypot(q.vx, q.vz), prey = h.petS === PET.carries || sp < 3; turn = prey ? q.way.dir : Math.atan2(q.vx, q.vz); q.still = 0; }
    q.home = home; q.dir = wrapAngle(q.dir + wrapAngle(turn - q.dir) * (first ? 1 : 1 - Math.exp(-(home ? 11 : 18) * dt))); const g = c.y(q.x, q.z); q.y = first ? g : damp(q.y, g, 20, dt);
    // ---- what he does
    w.air = 0; w.rise = 0; if (q.leapT < LEAP) { const k = q.leapT / LEAP; if (w.act !== 'leap') w.play('leap'); w.air = Math.sin(k * Math.PI) * 1.7; w.rise = Math.cos(k * Math.PI); }
    else if (h.petS === PET.carries && !down) { if (q.state !== PET.carries) q.held = 0; q.held += dt; const k = clamp01(q.held / 0.16); if (w.act !== 'hold') w.play('hold'); w.air = 0.55 * (1 - k * k); w.rise = -0.5 * (1 - k); }
    else if (q.howlT < HOWL && !down) { if (w.act !== 'howl') w.play('howl'); } else if (w.act === 'bite' && w.t < BITE) { /* let him finish */ } else { const a = down ? 'lie' : c.state.phase === 'victory' ? (q.still > 1 ? 'lie' : 'follow') : home && q.still > SITS ? 'sit' : home && q.still > 0.25 ? 'pet' : 'follow'; if (w.act !== a) w.play(a); }
    q.state = h.petS; q.pack.show[0] = Math.min(1, q.pack.show[0] + dt * 5); q.pack.group.visible = q.xray.visible = true; w.ground = (a, b) => c.y(a, b) - q.y; w.look = home && f ? clamp(wrapAngle(Math.atan2(hx - q.x, hz - q.z) - q.dir), -1, 1) * 0.35 * clamp01(q.still) : 0; w.update(dt, q.x, q.y, q.z, q.dir); q.pack.night(c.engine.night); q.pack.sync(); q.xray.matrix.copy(w.matrix); q.xray.matrixWorldNeedsUpdate = true;
    if (f) handOn(f, w.crown, home && !down && q.still > 0.1 && q.still < SITS + 30 ? 1 : 0);
  }

  return {
    update(c) {
      frame++; let any = false; for (const h of c.state.heroes) if (h.state !== 'gone' && h.hero === 'embla') any = true; if (any || flock) fly().begin(c.engine.camera as THREE.PerspectiveCamera, c.engine.renderer?.domElement?.height ?? 720);
      for (const h of c.state.heroes) { if (h.state === 'gone') continue; if (h.hero === 'embla') glo(h, c); else if (h.hero === 'ylva') grim(h, c); }
      if (flock) flock.end(); for (const [id, q] of dragons) if (q.seen !== frame) { dragons.delete(id); GLOS.delete(id); figs.delete(id); } for (const [id, q] of beasts) if (q.seen !== frame) { free(q); beasts.delete(id); GRIMS.delete(id); figs.delete(id); }
    },
    onEvent(e: SimEvent, c) {
      switch (e.e) {
        case 'cast': {
          const q = dragons.get(e.by), b = beasts.get(e.by), h = c.state.heroes.find((o) => o.id === e.by); if (q && h) { if (e.slot === 'b' && !e.again) { const s = shapeOf('breath', e.form as Form, Math.max(1, e.rank)); q.breath = 0; q.dur = ABILITIES.breath.n.sweep[Math.max(1, e.rank) - 1]; q.back = false; q.in.breathHalf = s.ang ?? 0.65; q.in.breathLen = s.reach; } else if (e.slot === 'c' && !e.again) q.in.from = { x: e.tx, y: c.y(e.tx, e.tz) + 0.4, z: e.tz }; }
          if (b && h) { if (e.slot === 'c' && !e.again) b.howlT = 0; if (e.slot === 'a' && h.petS === PET.attacks && Math.hypot(e.tx - h.petX, e.tz - h.petZ) > 0.5 && Math.abs(wrapAngle(Math.atan2(e.tx - h.petX, e.tz - h.petZ) - h.petDir)) < 0.07) b.leapT = 0; /* Soft Paws: the rules have pointed him at the place where she comes down */ } break;
        }
        case 'burst': if (e.kind === 'burp') dragons.get(e.by)?.glo.pardon(); break;
        case 'hit': if (e.src === 'bite') for (const [id, b] of beasts) { const h = c.state.heroes.find((o) => o.id === id); if (!h || h.petS !== PET.attacks || (b.x - e.x) ** 2 + (b.z - e.z) ** 2 > 9) continue; const w = b.pack.all[0]; if (w.act !== 'bite' || w.t > 0.2) w.play('bite'); } break;
      }
    },
    dispose() { flock?.dispose(); flock = null; for (const q of beasts.values()) free(q); beasts.clear(); dragons.clear(); GLOS.clear(); GRIMS.clear(); figs.clear(); },
  };
  function free(q: Beast): void { q.pack.dispose(); q.xray.removeFromParent(); (q.xray.material as THREE.Material).dispose(); q.xray.dispose(); }
}

/** In the night they are helpers (kinds `glo`, `grim`, `copy`), many of them and in their coarse form, and `swarm/view/pets.ts` shows them together with the other helpers. This name is the door the contract has for it; whoever goes through it gets a system without anything to do. */
export function createNightPets(_ctx: SwarmCtx): SwarmSystem { return { update() { /* swarm/view/pets.ts, asked by helpers.ts */ } }; }
