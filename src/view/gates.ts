/**
 * Life in the gates. In the calm before a wave the ones that will open stir: eyes in the dark, crumbs from the lintel, a notice with who and how many. They announce themselves with a rumble,
 * doors fly open, those who come burst out; a boss is first a glow, a shaking door and two big eyes. Afterwards they shut again.
 * The models are the level's (`art.gates`) or plain ones put up here; how pests leave the dark is gates-emerge.ts.
 */
import * as THREE from 'three';
import { clamp01, smooth } from '@/core/math';
import { ENEMIES, isFlyer } from '@/content/enemies';
import { EF, type EnemyId, type SimEvent } from '@/sim/types';
import { gatesOf, type Gate, type GateSet } from '@/kit/gates';
import type { BurstOpts } from './vfx';
import type { ViewCtx, ViewSystem } from './types';
import { doorDue, frontOf, setGateMouths } from './gates-emerge';
import { Room, clearings } from './gates-notice';
import { Signs, type Notice } from './gates-signs';

/** The eyes each one is drawn with, as they look from the dark (docs/round4/monsters.md, 8). shape: 0 round and curious, 1 slanted and cross, 3 beads */
const EYES: Record<EnemyId, [shape: number, size: number, color: string]> = {
  silverfish: [1, 0.44, '#8ef7c9'], beetle: [0, 0.52, '#ffb52e'], dustbunny: [0, 0.62, '#9ff3ff'], dustling: [0, 0.42, '#9ff3ff'], moth: [0, 0.6, '#ff9fc0'], pillbug: [0, 0.46, '#ffb648'], ant: [1, 0.46, '#ffd24a'], earwig: [1, 0.44, '#ffe98a'], larva: [0, 0.4, '#ffb52e'], woodworm: [0, 0.3, '#ffdc8a'],
  weevil: [0, 0.54, '#ff9a4a'], mold: [1, 0.6, '#9dff9a'], hornet: [3, 0.6, '#ffcf3a'], stag: [1, 0.8, '#ffb648'], spiderling: [3, 0.4, '#8ef7c9'], spider: [3, 1.15, '#8ef7c9'], centipede: [1, 1.1, '#ffb648'], mouse: [0, 1.25, '#ff6a3a'], hawkmoth: [0, 1.3, '#ffd76a'],
  bats: [3, 0.34, '#ff9fc0'], balloon: [0, 0.5, '#ffb52e'], wyvern: [1, 0.8, '#ff7d9c'], knight: [1, 0.4, '#ffb52e'], shade: [0, 0.66, '#d5fff0'], sapper: [0, 0.56, '#ffe38a'], dragon: [1, 1.4, '#ffffff'],
};
const TINT = Object.fromEntries(Object.entries(EYES).map(([k, v]) => [k, new THREE.Color(v[2])])) as Record<EnemyId, THREE.Color>;
/** what a gate throws up when it opens */
const DEBRIS: Record<Gate['debris'], Partial<BurstOpts>> = {
  dust: {}, leaves: { kind: 'petal', color: '#9ccf4a', color2: '#e8b43a' }, snow: { kind: 'dust', color: '#ffffff', color2: '#cfe6ff' }, bubbles: { kind: 'splash', color: '#c8fff4' }, feathers: { kind: 'petal', color: '#ffffff', color2: '#e8dcff' }, paper: { kind: 'petal', color: '#fff4dc', color2: '#ffd9a0' }, sparks: { kind: 'spark', color: '#ffb040', color2: '#ff5a1e' }, sand: { color: '#f2cf96', color2: '#dba868' }, spray: { kind: 'splash', color: '#e8fbff' },
};
interface Life { g: Gate; list: Notice[]; /** 0…1 how awake */ stir: number; sign: number; signV: number; tilt: number; crumb: number; /** when it was announced, sim time; −1 = at rest */ t0: number; dur: number; n: number; boss: EnemyId | ''; blown: boolean; door: number; doorV: number; last: EnemyId | ''; glow: number; puffT: number; /** last time a thief was running home to it */ guest: number; /** from the front of the foremost in the dark to the doorway, and its speed */ gap: number; pace: number; /** who it was announced for */ who: EnemyId | ''; /** seconds to the next spark of a fuse */ fuse: number }
/** the cold light behind the dragon */ const COLD = new THREE.Color('#b9c6de');

/** One damped spring, in steps short enough to stay calm on a slow machine too. */
const at = { x: 0, v: 0 };
function spring(x: number, v: number, goal: number, k: number, c: number, dt: number): typeof at { const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let i = 0; i < n; i++) { v += ((goal - x) * k - v * c) * h; x += v * h; } at.x = x; at.v = v; return at; }

export function createGates(ctx: ViewCtx): ViewSystem {
  const set: GateSet = gatesOf(ctx.engine, ctx.def, ctx.art);
  const roads = ctx.def.paths.length, yaw = ((ctx.def.camera?.yaw ?? 0) * Math.PI) / 180, nails = set.gates.map((g) => g.sign && g.sign.clone().setY(g.sign.y + (g.air ? 0 : 1.72))), clear = clearings(ctx.def, set.gates.map((g) => g.plan));
  const signs = new Signs(nails, yaw, nails.map((n) => n && new Room([n.x, n.y, n.z], yaw, ctx.def.camera?.pitch ?? 48, clear)), roads), view = new THREE.Vector2(); set.group.add(signs.mesh);
  setGateMouths(set.gates.map((g) => ({ x: g.plan.x, y: g.plan.y, z: g.plan.z, heading: g.plan.heading, w: g.plan.w, h: g.plan.h, s: g.plan.s, air: g.air, dark: g.dark, depth: g.depth })), roads);
  const lives: Life[] = set.gates.map((g) => ({ g, list: [], stir: 0, sign: 0, signV: 0, tilt: 0, crumb: 2, t0: -1, dur: 1, n: 0, boss: '', blown: false, door: 0, doorV: 0, last: '', glow: 0, puffT: 0, guest: -9, who: '', fuse: 0, gap: Infinity, pace: 1 })); let seed = 7; const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const vfx = ctx.vfx; const crumbs = (l: Life, n: number, s = 1): void => { const p = l.g.crumbs[Math.floor(rnd() * l.g.crumbs.length)]; if (!p) return; const d = l.g.debris === 'leaves' || l.g.debris === 'snow' || l.g.debris === 'sand' ? DEBRIS[l.g.debris] : {}; ctx.vfx.burst({ x: p.x, y: p.y, z: p.z, count: n, speed: 0.4, up: 0, size: 0.5 * s, life: 0.9, gravity: 5, spread: 0.3, color: '#d8c8b0', ...d }); };
  /** out of the opening, along the road */
  const puff = (l: Life, k: number): void => { const { g } = l, m = g.mouth, y = g.air ? m.y : m.y + 0.4; ctx.vfx.burst({ x: m.x + g.out.x * 0.5, y, z: m.z + g.out.z * 0.5, count: 7 * k, speed: 2.6, up: 1.4, size: 0.9, spread: g.plan.w * 0.6 }); if (g.debris !== 'dust') ctx.vfx.burst({ x: m.x + g.out.x * 0.7, y: y + 0.3, z: m.z + g.out.z * 0.7, count: 9 * k, speed: 3.4, up: 2.6, size: 1, spread: g.plan.w * 0.5, ...DEBRIS[g.debris] }); };
  /** How some of them announce themselves in their own way, from the moment the gate is called out until it gives way (docs/round4/monsters.md, 8). `k` 0…1 through that time; called many times a second. */
  const herald = (l: Life, who: EnemyId, k: number, dt: number, since: number): void => {
    const { g } = l, m = g.mouth, o = g.out, w = g.plan.w, h = g.plan.h, y0 = g.air ? m.y - h / 2 : m.y, every = (secs: number): boolean => Math.floor(since / secs) !== Math.floor((since - dt) / secs), side = (rnd() - 0.5) * w * 0.8, left = l.dur - since;
    switch (who) {
      case 'bats': if (left < 0.6 && every(0.07)) vfx.burst({ x: m.x + o.z * side, y: m.y + (rnd() - 0.5) * h * 0.7, z: m.z - o.x * side, count: 3, kind: 'smoke', color: '#3a2b5e', color2: '#ff5f9e', speed: 1.5, up: 0.4, size: 0.5, life: 0.35, spread: 0.2 }); break;   // the dark boils
      case 'balloon': if (k > 0.35 && every(0.22)) vfx.burst({ x: m.x - o.x * 0.4, y: y0 + h + 0.5, z: m.z - o.z * 0.4, count: 2, kind: 'smoke', color: '#fff0d6', color2: '#ffb87a', speed: 0.6, up: 1.8, size: 0.8, life: 0.9, spread: w * 0.3 }); break;   // warm air behind and above
      case 'wyvern': for (const q of [0.45, 0.62, 0.78]) if (k >= q && (since - dt) / l.dur < q) { const u = q === 0.62 ? 1 : -1; vfx.burst({ x: m.x + o.z * w * 0.5 * u, y: y0 + h * 0.7, z: m.z - o.x * w * 0.5 * u, count: 9, kind: 'splinter', speed: 2.4, up: 1.2, size: 0.8 }); vfx.addShake(0.08); } break;   // claws round the frame
      case 'knight': if (every(0.55)) { vfx.burst({ x: m.x + o.x * 0.2, y: y0 + 0.15, z: m.z + o.z * 0.2, count: 5, kind: 'spark', color: '#ffd27a', color2: '#ff8a3a', speed: 1.8, up: 1, size: 0.7, spread: w * 0.35 }); vfx.addShake(0.05 + 0.05 * k); } break;   // a door of iron over stone
      case 'shade': if (every(0.3)) vfx.burst({ x: m.x + o.x * 0.5, y: y0 + 0.25, z: m.z + o.z * 0.5, count: 2, kind: 'smoke', color: '#bfeee0', color2: '#8fb8c8', speed: 0.7, up: 0.1, size: 0.9, life: 1.1, gravity: 0, spread: w * 0.4 }); break;
      case 'sapper': { const gap = 0.5 - 0.4 * k; l.fuse -= dt; if (l.fuse <= 0) { l.fuse = gap; vfx.burst({ x: m.x - o.x * 0.5 * (1 - k) + o.z * side * 0.4, y: y0 + 0.9 * Math.min(1, h / 2), z: m.z - o.z * 0.5 * (1 - k) - o.x * side * 0.4, count: 4, kind: 'spark', color: '#fff2b0', color2: '#ffa02e', speed: 1.6, up: 1.4, size: 0.7, life: 0.4 }); } break; }   // a spark in the dark, and steps that get faster
      case 'dragon': if (every(0.12)) vfx.burst({ x: m.x + o.x * 0.4, y: y0 + 0.1, z: m.z + o.z * 0.4, count: 3, kind: 'smoke', color: '#eef4ff', color2: '#b9c6de', speed: 2.6 * (0.4 + k), up: -0.2, size: 1.3, life: 1.4, gravity: 0.6, spread: w * 0.5 }); break;   // cold air runs out along the ground
    }
  };
  /** the notice: biggest names first, three at most */
  const read = (c: ViewCtx): void => { for (const l of lives) l.list.length = 0; for (const n of c.state.nextWave) { const i = isFlyer(n.enemy) ? roads + (n.path % Math.max(1, set.gates.length - roads)) : n.path % roads, l = lives[i]; if (!l) continue; const o = l.list.find((q) => q.enemy === n.enemy); if (o) o.count += n.count; else l.list.push({ enemy: n.enemy, count: n.count }); } for (const [i, l] of lives.entries()) { l.list.sort((a, b) => ENEMIES[b.enemy].cost * (ENEMIES[b.enemy].boss ? 99 : 1) - ENEMIES[a.enemy].cost * (ENEMIES[a.enemy].boss ? 99 : 1)); signs.say(i, l.list); } };
  let known = ''; const doors = set.gates.some((g) => g.hasDoor && !g.air), hinged = set.gates.some((g) => g.hasDoor);
  return {
    onEvent(e: SimEvent, c: ViewCtx) {
      if (e.e === 'gate') { const l = lives[e.gate]; if (!l) return; l.t0 = c.state.time; l.dur = Math.max(0.35, e.dur); l.n = e.n; l.who = e.type; l.fuse = 0; l.blown = false; l.puffT = 0; c.vfx.addShake(Math.min(0.22, 0.08 + e.n * 0.008)); crumbs(l, 6, 1.3); }
      else if (e.e === 'entrance') { const l = lives[e.gate]; if (!l) return; l.t0 = c.state.time; l.dur = Math.max(0.6, e.dur); l.boss = l.who = e.type; l.blown = false; l.puffT = 0; c.vfx.addShake(0.3); crumbs(l, 9, 1.6); }
      else if (e.e === 'spawn' && isFlyer(e.type)) { const l = lives.find((q) => q.g.air && Math.hypot(q.g.mouth.x - e.x, q.g.mouth.z - e.z) < 4); if (l && c.state.time - l.puffT > 0.45) { l.puffT = c.state.time; const m = l.g.mouth, o = l.g.out; c.vfx.burst({ x: m.x + o.x * 0.4, y: m.y, z: m.z + o.z * 0.4, count: 5, speed: 2.6, up: 1.6, size: 0.8, spread: 0.4, ...(l.g.debris === 'dust' ? { kind: 'lint' } : DEBRIS[l.g.debris]) }); } }
      else if (e.e === 'boss') for (const l of lives) { if (l.boss === e.type) { puff(l, 3); l.boss = ''; } }
      else if (e.e === 'escaped') { const l = lives.find((q) => !q.g.air && Math.hypot(q.g.mouth.x - e.x, q.g.mouth.z - e.z) < 5); if (l) puff(l, 0.8); }
    },
    update(c: ViewCtx) {
      const s = c.state, dt = Math.min(0.1, c.dt), t = c.now, build = s.phase === 'build', key = build ? `${s.wave}:${s.nextWave.length}:${s.waveSize}` : `w${s.wave}`; if (key !== known) { known = key; if (build) read(c); }
      if (doors) for (const e of s.enemies) if (e.flags & EF.LOADED && e.path < roads) { const l = lives[e.path]; if (e.s < l.g.plan.s + 7) l.guest = t; }
      if (hinged) { for (const l of lives) l.gap = Infinity; for (const e of s.enemies) if (e.flags & EF.INSIDE) { const d = ENEMIES[e.type], l = lives[d.alt > 0 ? roads + e.path : e.path]; if (!l?.g.hasDoor) continue; const q = l.g.plan.s - e.s - frontOf(d.radius, e.scale); if (q < l.gap) { l.gap = q; l.pace = e.speed; } } }
      for (let i = 0; i < lives.length; i++) {
        const l = lives[i], g = l.g, q = s.gates?.[i], left = q?.left ?? 0, eta = q && q.eta >= 0 ? q.eta : 99, awake = left > 0, since = l.t0 >= 0 ? t - l.t0 : 99, run = clamp01(since / l.dur), opening = l.t0 >= 0 && since < l.dur;
        // awake: the closer it gets, the more of them come forward
        const want = !awake ? 0 : build ? 0.35 + 0.65 * (1 - clamp01(eta / 30)) : 1; l.stir += (want - l.stir) * (1 - Math.exp(-dt * 1.5));
        const next = (l.boss || q?.next || l.last) as EnemyId | ''; if (next) l.last = next; const look = next ? EYES[next] : EYES.beetle, wait = l.boss ? 1 : build ? 1 : smooth(0.5, 1.6, eta);
        const pairs = l.boss ? smooth(0.12, 0.35, run) * (1 - smooth(0.78, 0.9, since / l.dur))   /* its own eyes take over */ : awake && next ? Math.min(ENEMIES[next].boss ? 1 : 3, 1 + left / 7) * smooth(0.12, 0.4, l.stir) * wait : 0;
        g.eyes(pairs, l.boss ? 0.15 + 0.75 * run : opening && l.who === 'shade' ? 0.9 + 0.35 * run /* the eyes come out, the body follows */ : 0.15 + 0.75 * l.stir, look[1] * Math.min(1.25, g.plan.h / (g.air ? 1.5 : 2.3)), look[0], next ? TINT[next] : TINT.beetle);
        // light in the depth: a hint while something waits, a blaze behind a boss
        const lit = l.boss ? 0.35 + 1.05 * run : opening ? 0.3 + 0.35 * run : awake ? (build ? 0.16 * l.stir : 0.34) : 0; l.glow += (lit - l.glow) * (1 - Math.exp(-dt * (lit > l.glow ? 5 : 1.6))); g.glow(l.glow * (1 + 0.05 * Math.sin(t * 7 + i * 2) + 0.03 * Math.sin(t * 17.3 + i)), opening && l.who === 'dragon' ? COLD : undefined); if (opening && !l.blown && l.who) herald(l, l.who, run, dt, since);
        // crumbs, now and then; without a pause while it rumbles
        if (awake || opening) { l.crumb -= dt; if (l.crumb <= 0) { crumbs(l, opening ? 5 : 3, l.boss ? 1.5 : 1); l.crumb = opening ? (l.boss ? 0.12 : 0.22) : 1.4 + rnd() * 3.5 * (1.3 - l.stir); } }
        if (l.boss && opening && Math.floor(since * 2.6) !== Math.floor((since - dt) * 2.6)) c.vfx.addShake(0.12 + 0.3 * run);
        // the moment it gives way
        if (l.t0 >= 0 && !l.blown && doorDue(since, l.dur, l.gap, l.pace, !!l.boss)) { l.blown = true; l.doorV = l.boss ? 16 : 9; puff(l, l.boss ? 2.6 : Math.min(1.8, 0.7 + l.n * 0.06)); if (l.boss || l.n > 7) c.vfx.ring(g.mouth.x + g.out.x, g.mouth.z + g.out.z, l.boss ? 7 : 4, '#fff0cc', 0.6); if (l.boss) { for (const p of g.crumbs) c.vfx.burst({ x: p.x, y: p.y, z: p.z, count: 8, kind: 'splinter', speed: 5, up: 3, size: 1.2 }); c.vfx.addShake(0.5); } else c.vfx.addShake(0.14); }
        if (l.boss && since > l.dur + 1.5) l.boss = '';   // whoever joined late never heard it step out
        if (l.t0 >= 0 && l.blown && !awake && since > l.dur + 2.2) { l.t0 = -1; l.blown = false; l.boss = ''; }
        // doors: a gap to peek through while they wait, a rattle, then wide open with a swing; they close by themselves
        const ajar = awake && build ? 0.3 * smooth(0.25, 0.7, l.stir) : 0, wide = l.blown || t - l.guest < 0.9, goal = wide ? 1 : ajar; const D = spring(l.door, l.doorV, goal, wide ? 90 : 14, wide ? 9 : 7, dt); l.door = D.x; l.doorV = D.v; if (l.door < 0) { l.door = 0; l.doorV *= -0.2; } if (l.door > 1.12) { l.door = 1.12; l.doorV *= -0.35; } if (!goal && l.door < 0.002 && Math.abs(l.doorV) < 0.02) l.door = l.doorV = 0;
        const rattle = opening && !l.blown ? (l.boss ? 0.09 : 0.045) * (0.3 + 0.7 * run) * Math.abs(Math.sin(t * 31) * Math.sin(t * 13.7 + i)) : awake && build && l.stir > 0.8 ? 0.014 * Math.max(0, Math.sin(t * 24)) * smooth(0.93, 1, Math.sin(t * 0.9 + i * 2.2)) : 0; g.open(l.door + rattle, t);
        // the notice hops up for the calm and drops away when they are out
        const show = build && l.list.length ? 1 : 0; { const S = spring(l.sign, l.signV, show, 130, 13, dt); l.sign = Math.max(0, S.x); l.signV = S.v; } if (!show && l.sign < 0.01) l.sign = l.signV = 0; l.tilt = (opening ? 0.05 * Math.sin(t * 27) : 0) + (1 - Math.min(1, l.sign)) * 0.5; signs.pose(i, l.sign, l.tilt);
      }
      signs.fit(c.engine.camera, c.engine.renderer.getSize(view).y); signs.refresh(); set.update(c.dt, c.engine.time, c.engine.night);
    },
    dispose() { signs.mesh.removeFromParent(); signs.dispose(); setGateMouths([], 0); },
  };
}
