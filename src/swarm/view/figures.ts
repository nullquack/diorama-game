/**
 * The players' figures at night: the Wardens of the tower game, each with a small lantern on a bent stick over the shoulder (the light the pests are after, and the light one sees by).
 * They read above the crowd: drawn a little in front of what presses against them, a silhouette where something hides them, a ring in their colour, a warm pool of light on the ground.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, clamp01, damp, lerp, lerpAngle, smooth, wrapAngle } from '@/core/math';
import { setBend } from '@/kit/grass';
import type { LogicalLight } from '@/render/lights';
import { patchMaterial } from '@/render/patch';
import { FX as FXU, Ground, vfxSettings } from '@/view/fx/common';
import { heroes, idleInput, PLAYER_COLORS, type FigInput, type HeroFigure, type PerfName } from '@/view/figures';
import { Afterimages, PARTY, xrayMesh } from '@/view/figures/ghost';
import { SEAT } from './marks';
import { mount } from '@/view/figures/embla';
import { Markers, NameTag, Pointer } from '@/view/figures/marker';
import { makeSwarmHero } from '@/view/figures/swarm';
import { HERO_SCALE } from '@/view/heroes';
import { OnTop } from './ontop';
import { SHF, type HeroId, type SwarmEvent, type SwarmHero } from '../types';
import type { SwarmCtx, SwarmSystem } from './types';

const P = new THREE.Vector3(), Q = new THREE.Vector3(), M = new THREE.Matrix4(), QT = new THREE.Quaternion(), UP = new THREE.Vector3(0, -1, 0), ONE = new THREE.Vector3(1, 1, 1), HID = new THREE.Matrix4().makeScale(0, 0, 0);
/** larger than in the tower game: at night there is one of them among hundreds */ const GROW = 1.15, TALL = HERO_SCALE * GROW;
/** drawn this much nearer to the eye than it stands */ const PULL = 1.4;
/** x, y, z from his place on the ground to the saddle; k = how far he is up; beat = where its wings are */ export interface Seat { x: number; y: number; z: number; k: number; beat: number }
const isBot = (h: SwarmHero): boolean => /^Bot \d+$/.test(h.name);

// ------------------------------------------------------------------ the lantern over the shoulder: one stick, one lamp, one flame per figure, three draws for the whole party
/** from the chest: where the stick ends, beside the head and clear of any hat */ const TIP: [number, number, number] = [-0.50, 0.94, -0.30], /** how large the lamp itself is */ LAMP = 1.55;
const tint = (g: THREE.BufferGeometry, c: string): THREE.BufferGeometry => { const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); const o = g.index ? g.toNonIndexed() : g; o.deleteAttribute('uv'); o.setAttribute('color', new THREE.BufferAttribute(g.index ? spread(a, g.index.array) : a, 3)); return o; };
const spread = (a: Float32Array, ix: ArrayLike<number>): Float32Array => { const o = new Float32Array(ix.length * 3); for (let i = 0; i < ix.length; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = a[ix[i] * 3 + k]; return o; };
class Lanterns {
  readonly group = new THREE.Group(); private stick: THREE.InstancedMesh; private frame: THREE.InstancedMesh; private glass: THREE.InstancedMesh; private bob = Array.from({ length: 4 }, () => ({ p: new THREE.Vector3(), q: new THREE.Vector3(), live: false })); readonly at = Array.from({ length: 4 }, () => new THREE.Vector3());
  constructor() {
    const wood = new THREE.CatmullRomCurve3([[0.10, -0.12, -0.17], [0.0, 0.14, -0.22], [-0.17, 0.52, -0.33], [-0.34, 0.86, -0.35], [-0.43, 0.965, -0.32], TIP].map((v) => new THREE.Vector3(...(v as [number, number, number]))));
    const stick = tint(new THREE.TubeGeometry(wood, 16, 0.021, 6), '#6a4326'), hook = tint(new THREE.TorusGeometry(0.028, 0.009, 5, 10).translate(TIP[0], TIP[1] - 0.02, TIP[2]), '#e9b64e'), strap = tint(new THREE.CylinderGeometry(0.034, 0.034, 0.05, 8).translate(0.045, 0.06, -0.185), '#3c4a8c');
    // hangs from its top at (0,0,0), about 0.27 high: a pointed roof, three leaves of gold that hold a splinter of crystal, a drop below
    const gold = '#e9b64e', deep = '#a86f2c', cap = tint(new THREE.ConeGeometry(0.064, 0.075, 6).translate(0, -0.050, 0), gold) /* small: one looks at it from above, and the light has to come past it */, top = tint(new THREE.TorusGeometry(0.026, 0.009, 5, 9).translate(0, -0.008, 0), gold), base = tint(new THREE.ConeGeometry(0.050, 0.060, 6).rotateX(Math.PI).translate(0, -0.262, 0), gold);
    const bars = Array.from({ length: 3 }, (_, i) => { const a = (i * Math.PI * 2) / 3, leaf = new THREE.CatmullRomCurve3([[0.050, -0.080], [0.122, -0.145], [0.108, -0.205], [0.032, -0.250]].map(([r, y]) => new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r))); return tint(new THREE.TubeGeometry(leaf, 5, 0.011, 4), i ? gold : deep); });
    const mat = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), { key: 'swarm-lantern' }); mat.userData.ink = 0.9; mat.userData.rim = 0.6;
    const mk = (g: THREE.BufferGeometry, m: THREE.Material): THREE.InstancedMesh => { const o = new THREE.InstancedMesh(g, m, 4); o.frustumCulled = false; for (let i = 0; i < 4; i++) o.setMatrixAt(i, HID); this.group.add(o); return o; };
    this.stick = mk(mergeGeometries([stick, hook, strap]), mat); this.frame = mk(mergeGeometries([cap, top, base, ...bars]), mat); this.glass = mk(new THREE.OctahedronGeometry(0.092).scale(1, 1.12, 1).translate(0, -0.168, 0), new THREE.MeshBasicMaterial({ color: 0xffffff })); for (let i = 0; i < 4; i++) this.glass.setColorAt(i, new THREE.Color(1, 1, 1)); this.group.name = 'lanterns'; this.group.matrixAutoUpdate = false;
  }
  put(i: number, chest: THREE.Matrix4, size: number, glow: number, warm: THREE.Color, dt: number): void {
    this.stick.setMatrixAt(i, chest); P.set(TIP[0], TIP[1] - 0.045, TIP[2]).applyMatrix4(chest); const b = this.bob[i], len = 0.2 * size; size *= LAMP; if (!b.live || b.p.distanceToSquared(P) > 9) { b.p.copy(P).y -= len; b.q.copy(b.p); b.live = true; }
    // a weight on a thread: it lags, swings out in turns and comes to rest
    const h = Math.min(dt, 0.05); if (h > 0) { const k = Math.exp(-2.6 * h); Q.copy(b.p); b.p.x += (b.p.x - b.q.x) * k; b.p.y += (b.p.y - b.q.y) * k - 20 * h * h; b.p.z += (b.p.z - b.q.z) * k; b.q.copy(Q); } Q.subVectors(b.p, P); const l = Q.length() || 1; Q.multiplyScalar(1 / l); if (Q.y > -0.25) { Q.y = -0.25; Q.normalize(); } b.p.copy(P).addScaledVector(Q, len);
    M.compose(P, QT.setFromUnitVectors(UP, Q), ONE.setScalar(size)); this.frame.setMatrixAt(i, M); this.glass.setMatrixAt(i, M); this.at[i].copy(P).addScaledVector(Q, 0.17 * size); this.glass.setColorAt(i, C.copy(warm).multiplyScalar(0.25 + 3.4 * glow));
  }
  hide(i: number): void { this.bob[i].live = false; this.stick.setMatrixAt(i, HID); this.frame.setMatrixAt(i, HID); this.glass.setMatrixAt(i, HID); }
  sync(): void { for (const m of [this.stick, this.frame, this.glass]) m.instanceMatrix.needsUpdate = true; this.glass.instanceColor!.needsUpdate = true; }
  dispose(): void { this.group.removeFromParent(); for (const m of [this.stick, this.frame, this.glass]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); } }
}
const C = new THREE.Color(), WARM = new THREE.Color(1.0, 0.62, 0.24), PALE = new THREE.Color(0.55, 0.72, 1.0);

class Actor {
  readonly fig: HeroFigure; private readonly xray: THREE.InstancedMesh; private readonly top: OnTop; private readonly ghosts: Afterimages; private readonly tag: NameTag; private readonly ptr: Pointer; private readonly light: LogicalLight; private called: string; private readonly chest: number; private i: FigInput = idleInput(); private size = 1;
  private y = 0; private vy = 0; private air = false; private live = false; private lx = 0; private lz = 0; private nx = 0; private nz = 0; private tagK = 0; private ptrK = 0; private was = 'alive'; private glow = 1; private big = 1; private hurt = -9; private warm = WARM.clone(); private flare = 0; /** since when it is in pieces */ private pieces = -1; hidden = 0; /** in the saddle of something that flies: where that is from where the rules have him, written every frame by pets.ts */ seat: Seat | null = null; private up = false; /** hammers of his own in the air */ private thrown = 0;
  constructor(readonly hero: HeroId, readonly slot: number, h: SwarmHero, ctx: SwarmCtx, private readonly lanterns: Lanterns) {
    const css = PLAYER_COLORS[h.color % 4], S = ctx.engine.scene; this.fig = makeSwarmHero(hero, css); this.size = this.fig.object.scale.x * GROW; S.add(this.fig.object); this.xray = xrayMesh(this.fig.low!, this.fig.bones.tex, this.fig.uniforms.uPlayer, PULL); this.top = new OnTop(this.fig); this.fig.pivot.add(this.xray, this.top.mesh); this.ghosts = new Afterimages(this.fig.low!, this.fig.bones, this.fig.uniforms.uPlayer); S.add(this.ghosts.mesh);
    this.called = h.name; this.tag = new NameTag(h.name || heroes[hero].name, css, slot); this.ptr = new Pointer({ value: MARK[h.color % 4].clone() }, slot); S.add(this.tag.mesh, this.ptr.mesh); this.chest = this.fig.rig.index('chest');
    this.light = ctx.engine.lights.add({ x: 0, y: 0, z: 0, color: '#ffb35c', intensity: 0, radius: 11, flicker: 0.06, priority: slot === ctx.slot ? 9 : 5 }); this.fig.uniforms.uFx.value.w = 0.16; this.fig.ground = (x, z) => ctx.y(x, z) - this.y;
  }
  play(name: PerfName, dir = 0): void { this.fig.play(name, dir); } stop(name: PerfName): void { this.fig.stop(name); } shine(k: number): void { this.flare = Math.max(this.flare, k); }
  hit(dir: number, now: number): void { if (now - this.hurt > 0.3 || now < this.hurt) { this.hurt = now; this.fig.play('hurt', dir); } }
  update(h: SwarmHero, c: SwarmCtx, m: Markers): void {
    const f = this.fig, gone = h.state === 'gone', st = m.s[this.slot], dt = c.dt; f.object.visible = !gone && this.hidden <= 0; if (gone) { PARTY.value[this.slot].w = 0; this.ghosts.mesh.visible = this.tag.mesh.visible = this.ptr.mesh.visible = false; st.show = 0; this.light.intensity = 0; this.lanterns.hide(this.slot); setBend(this.slot, 0, -999, 0, 0); this.live = false; return; }
    const mine = h.id === c.slot, a = c.alpha, x = lerp(h.px, h.x, a), z = lerp(h.pz, h.z, a), g = c.y(x, z), i = this.i, play = c.state.phase === 'play', down = h.state === 'down', dash = play && (h.dashT > 0 || (h.flags & SHF.DASHING) !== 0), jump = !this.live || Math.hypot(x - this.lx, z - this.lz) > 3.5;
    if (h.state !== this.was || !this.live) { if (down) f.play('fall', h.dir); else if (this.was === 'down') { f.stop('fall'); f.play('rise', h.dir); this.flare = 1; } this.was = h.state; }
    // Saga's Shards: for as long as it lasts only gold and light are left of her, turning in the middle of the whirl that `fx` draws; then she is whole again on one knee
    const apart = h.hero === 'saga' && h.ultT > 0 && !down; if (apart) this.pieces = this.pieces < 0 ? (this.live ? 0 : 1) : this.pieces + dt; else if (this.pieces >= 0) { if (this.pieces > 0.3 && !down && play) f.play('mend'); this.pieces = -1; this.flare = 1; } f.broken = this.pieces > 0.3;
    // height: legs soak up small rises, drops are real falls with a landing
    if (jump) { this.y = g; this.vy = 0; this.air = false; } else if (this.air) { this.vy -= 26 * dt; this.y += this.vy * dt; if (this.y <= g) { f.kick(clamp(this.vy * 0.42, -4.5, -0.6)); this.y = g; this.vy = 0; this.air = false; } } else if (g < this.y - 0.22) { this.air = true; this.vy = 0.4; } else this.y = damp(this.y, g, 20, dt);
    const e = 0.42, gx = (c.y(x + e, z) - c.y(x - e, z)) / (2 * e), gz = (c.y(x, z + e) - c.y(x, z - e)) / (2 * e); this.nx = damp(this.nx, clamp(gx, -1, 1), 9, dt); this.nz = damp(this.nz, clamp(gz, -1, 1), 9, dt); const sn = Math.sin(f.hipYaw), cs = Math.cos(f.hipYaw); f.slopeF = this.nx * sn + this.nz * cs; f.slopeS = this.nx * cs - this.nz * sn;
    this.big = damp(this.big, h.flags & SHF.GIANT ? 1.55 : 1, 7, dt); f.object.scale.setScalar(this.size * this.big); f.object.position.set(x, this.y, z);
    const sit = this.seat; this.seat = null; if (sit && !down) { if (sit.k > 0.6 && !this.up) { this.up = true; f.play('ride', h.dir); } f.st.beat = sit.beat; mount(f, Q.set(x + sit.x, g + sit.y, z + sit.z), { x, y: this.y, z }, sit.k); f.ground = null; } else if (this.up || !f.ground) { f.ground = (px, pz) => ctxY(c, px, pz) - this.y; if (this.up) { f.stop('ride'); f.play('land', h.dir); } this.up = false; }
    i.dir = lerpAngle(h.pdir, h.dir, a); i.aim = h.aim; i.dist = jump || !play ? 0 : Math.hypot(x - this.lx, z - this.lz) / (GROW * this.big); /* long legs, long steps */ i.moving = play && !down ? clamp01(Math.max(h.moving, dash ? 1 : 0)) : 0; i.shotAge = down || !play ? 99 : Math.max(0, c.now - h.shotT); i.shotPeriod = h.shotPeriod || 0.6; i.hasTarget = !down && play && i.shotAge < i.shotPeriod + 0.35; i.step = h.combo > 0 ? ((h.combo - 1) % 3) + 1 : 0;
    // the Sledge: her hand is empty while it flies, and goes up when it comes home
    { let n = 0; for (const s of c.state.shots) if (s.owner === h.id && (s.kind as string) === 'sledge') n++; if (n < this.thrown && play && !down && !dash) f.play('catch', h.dir); if (h.hero === ('tora' as string)) f.st.away = n > 0 ? 1 : 0; this.thrown = n; }
    i.dash = dash ? 1 : 0; i.dashDir = h.dashDir; i.night = c.engine.night; i.ult = h.ult; i.qReady = h.dashCd <= 0 ? 1 : 0; this.lx = x; this.lz = z; this.live = true;
    const cp = c.engine.camera.position; f.showFace(Math.atan2(cp.x - x, cp.z - z), down ? 0 : 0.34); f.update(dt, i); f.pivot.updateWorldMatrix(true, false); this.ghosts.update(dt, dash && !this.hidden && !f.broken, f.pivot.matrixWorld);
    // in front of whatever presses against it; a soft shimmer while nothing can touch it
    f.uniforms.uSmear.value.w = PULL; const F = f.uniforms.uFx.value, safe = (h.flags & SHF.INVULNERABLE) !== 0 && !dash && !down; if (safe) F.x = Math.max(F.x, (vfxSettings.reduceFlashes ? 0.10 : 0.20) * (0.5 + 0.5 * Math.sin(c.now * 15)));
    setBend(this.slot, x, this.y, z, this.air || this.hidden > 0 || f.broken ? 0 : (0.75 + 0.3 * f.dashW) * this.big);
    // ---- the light it carries
    const night = c.engine.night, want = down ? 0.16 + 0.5 * h.reviveP : c.state.phase === 'defeat' ? 0 : 1; this.glow = damp(this.glow, want, down ? 2.2 : 5, dt); this.flare = Math.max(0, this.flare - dt * 1.4); this.warm.lerp(down ? PALE : WARM, 1 - Math.exp(-4 * dt));
    M.multiplyMatrices(f.pivot.matrixWorld, f.rig.world[this.chest]); if (this.hidden > 0 || f.broken) this.lanterns.hide(this.slot); else { if (f.pose.lay > 0.5) { /* on its back: the stick stands in the ground beside it and says where */ const q = h.dir + 1.9, lx = x + Math.sin(q) * 0.95, lz = z + Math.cos(q) * 0.95; M.makeRotationY(h.dir + 0.5).scale(ONE.setScalar(this.size * this.big)).setPosition(lx, c.y(lx, lz) + 0.10, lz); } this.lanterns.put(this.slot, M, this.size * this.big, this.glow * (1 + this.flare), this.warm, dt); }
    const L = this.light, w = this.glow * (0.12 + 0.88 * smooth(0.05, 0.6, night)); L.color.copy(this.warm); L.color.lerp(ONEC, 0.08); L.pos.set(x, this.y + 2.9 * this.big, z); L.intensity = w * (mine ? 54 : 28) * (1 + 0.35 * (c.dark ?? 0)) * (1 + 1.1 * this.flare); L.radius = (mine ? 14 : 10.5) * (1 + 0.25 * this.flare);
    // ---- ring on the ground, label, arrow
    PARTY.value[this.slot].set(x, this.y, z, TALL * this.big); this.top.set(1, mine); st.x = x; st.z = z; st.show = damp(st.show, down ? 0.25 : this.air ? 0.4 : 1, 10, dt); st.aim = jump ? h.aim : st.aim + wrapAngle(h.aim - st.aim) * (1 - Math.exp(-18 * dt)); st.steady = 0; st.dash = h.dashCdMax > 0 ? clamp01(1 - h.dashCd / h.dashCdMax) : 1; st.ult = h.ult; st.local = mine ? 1 : 0; m.col[this.slot].copy(MARK[h.color % 4]);
    let humans = 0, all = 0; for (const q of c.state.heroes) if (q.state !== 'gone') { all++; if (!isBot(q)) humans++; } if (h.name !== this.called) { this.called = h.name; this.tag.paint(h.name || heroes[this.hero].name, PLAYER_COLORS[h.color % 4], this.slot); }
    const top = this.y + (f.d.neckY + f.d.topY + 0.42 + f.pose.lift * 0.5) * TALL * this.big; this.tagK = damp(this.tagK, humans > 1 && !isBot(h) && !mine ? 1 : 0, 6, dt); this.tag.set(x, top, z, this.tagK); this.ptrK = damp(this.ptrK, mine && all > 1 && !down ? 1 : 0, 6, dt); this.ptr.set(x, top, z, this.ptrK, mine && !down ? 1 : 0);
  }
  dispose(c: SwarmCtx): void { PARTY.value[this.slot].w = 0; this.fig.object.removeFromParent(); this.top.dispose(); this.xray.dispose(); (this.xray.material as THREE.Material).dispose(); this.ghosts.mesh.removeFromParent(); this.ghosts.dispose(); this.tag.mesh.removeFromParent(); this.tag.dispose(); this.ptr.mesh.removeFromParent(); this.ptr.dispose(); this.fig.dispose(); c.engine.lights.remove(this.light); this.lanterns.hide(this.slot); setBend(this.slot, 0, -999, 0, 0); }
}
const ONEC = new THREE.Color(1, 0.92, 0.8), ctxY = (c: SwarmCtx, x: number, z: number): number => c.y(x, z);
const MARK = SEAT.map((c) => new THREE.Color(c));

export interface FiguresView extends SwarmSystem { /** where the light of figure i hangs, in the world */ lamp(slot: number): THREE.Vector3; /** a figure out of sight for a while (Saga as a whirl of shards) */ hide(slot: number, seconds: number): void; /** the figure itself, for whoever copies what it does */ fig(slot: number): HeroFigure | undefined; /** it sits on something in the next frame */ ride(slot: number, at: Seat): void }
export function makeFigures(ctx: SwarmCtx): FiguresView {
  const actors: (Actor | undefined)[] = [], markers = new Markers(), lanterns = new Lanterns(), S = ctx.engine.scene; markers.mesh.renderOrder = 52; /* above all of our own effects, below what threatens */ S.add(markers.mesh, lanterns.group); let map: Ground | null = null, stage: string = ctx.state.phase;
  const get = (h: SwarmHero, c: SwarmCtx): Actor => { const i = h.id & 3; let a = actors[i]; if (a && a.hero !== h.hero) { a.dispose(c); a = undefined; } return (a ??= actors[i] = new Actor(h.hero, i, h, c, lanterns)); }; for (const h of ctx.state.heroes) get(h, ctx);
  return {
    lamp: (i) => lanterns.at[i & 3], hide(i, s) { const a = actors[i & 3]; if (a) a.hidden = s; }, fig: (i) => actors[i & 3]?.fig, ride(i, at) { const a = actors[i & 3]; if (a) a.seat = at; },
    update(c) {
      if (!map && (FXU.tGround.value.image as { width: number }).width < 8) map = new Ground(c.stage.land); // the rings lie on this height map; the toolbox of `fx` makes one as well, whoever comes first
      const ph = c.state.phase; if (ph !== stage) { if (ph === 'victory') actors.forEach((a) => { a?.play('victory'); a?.shine(1); }); else if (stage === 'victory') actors.forEach((a) => a?.stop('victory')); stage = ph; }
      for (const h of c.state.heroes) { const a = get(h, c); if (a.hidden > 0) a.hidden = Math.max(0, a.hidden - c.dt); a.update(h, c, markers); } for (let i = 0; i < 4; i++) if (actors[i] && !c.state.heroes.some((h) => (h.id & 3) === i)) { actors[i]!.dispose(c); actors[i] = undefined; markers.s[i].show = 0; } markers.sync(); lanterns.sync();
    },
    onEvent(e: SwarmEvent, c) {
      switch (e.e) {
        case 'hurt': { const h = c.state.heroes[e.by], a = actors[e.by & 3], q = e.from > 0 ? c.state.foes.find((f) => f.id === e.from) : undefined; if (h && a) a.hit(q ? Math.atan2(h.x - q.x, h.z - q.z) : h.dir + Math.PI, c.now); break; }
        case 'ult': actors[e.by & 3]?.play('r', e.dir); actors[e.by & 3]?.shine(1); break;
        case 'cast': { const h = c.state.heroes[e.by], a = actors[e.by & 3]; if (e.slot !== 'a' || !h || !a) break; /* pressed a second time: the hammer is called, the copy changes places with him */ const again = (h.hero === 'tora' || h.hero === 'ravn') && h.againAt <= c.state.time; a.play(again ? 'a2' : 'a', e.dir); a.shine(0.35); break; }
        case 'evolve': case 'chest': actors[e.by & 3]?.play('cheer'); actors[e.by & 3]?.shine(1); break;
        case 'level': actors.forEach((a) => a?.shine(0.7)); break;
        case 'bossdown': actors.forEach((a) => a?.play('cheer')); break;
      }
    },
    dispose() { for (const a of actors) a?.dispose(ctx); markers.mesh.removeFromParent(); markers.dispose(); lanterns.dispose(); map?.dispose(); },
  };
}
