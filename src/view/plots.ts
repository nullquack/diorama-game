/**
 * Building plots: the sites, the coins poured onto them, their lines, and the cut-out of what might be built (ghost + range). Also the ground round the Lamp: how far it reaches (its gauge: towers/lamp.ts).
 * Also what a tower shows on the ground: how far it reaches, where it aims and by which rule, whom it helps, how near its great moment is (written by towers/standing.ts into `plotUi.act`), and whose it is.
 * HUD hooks: `setPlotPreview(p | null, who?)`, `plotUi.hover`. Cost: 1 draw + 1 shadow for all sites, 1 + 1 for coins (only while pouring), 1 for all lines, 2–4 for a ghost.
 */
import * as THREE from 'three';
import { smooth } from '@/core/math';
import { U } from '@/render/shared';
import { LAMP_STEPS } from '@/content/lamp';
import { HIGH_BONUS, priceOf, reachesAir, TOWERS, towerStats } from '@/content/towers';
import { inGold, signOf } from '@/content/towers/def';
import { PLAYER_COLORS } from '@/core/palette';
import type { Branch, Tower, TowerId } from '@/sim/types';
import type { ViewCtx, ViewSystem } from './types';
import { BASE_PATH, BASE_STD, DEAF, plotUi, plotYaw, roadFrom, variantOf, type PlotPreview } from './towers/index';
import { Ghost } from './towers/ghost';
import { foundations, SILL_X, SILL_Z } from './plots/foundation';
import { Rings, type RangeLook } from './plots/rings';
import { trinket } from './plots/coins';
import { uberMaterial } from './towers/paint';
import { holds } from '@/content/hand';

export { plotUi, setPlotPreview, type PlotPreview } from './towers/ui';

const COINS = 24, COIN_R = 0.155, COIN_H = 0.055, GOLD = new THREE.Color('#ffcf4a'), CREAM = new THREE.Color('#fff3d0'), OLD = new THREE.Color('#d8cdb4'), ROSE = new THREE.Color('#ff8fb8'), SUN = new THREE.Color('#ffd45a'), OWNERS = PLAYER_COLORS.map((c) => new THREE.Color(c).multiplyScalar(1.25).lerp(new THREE.Color('#ffffff'), 0.1)), OWN_HEX = PLAYER_COLORS.map((c) => parseInt(c.slice(1), 16));
/** fire, frost, storm, wild: what a pylon is set to */
const ELEMENT = ['#ff7a3c', '#5cc8ff', '#9d90ff', '#86e46e'].map((c) => new THREE.Color(c)), wrap = (a: number): number => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
/** how far a tower of that kind shows it reaches: thorns only where they stand, and the moons of an orrery draw their own ring once it is built */
const SILENT: ReadonlySet<TowerId> = new Set<TowerId>(['pins']), DRAWS_ITSELF: ReadonlySet<TowerId> = new Set<TowerId>(['orrery']);
const damp = (a: number, b: number, k: number, dt: number): number => a + (b - a) * (1 - Math.exp(-k * dt));

export function createPlots(ctx: ViewCtx): ViewSystem {
  const scene = ctx.engine.scene, defs = ctx.def.plots, yaws = defs.map((_, i) => plotYaw(ctx, i)), ys = defs.map((p) => ctx.y(p.x, p.z)), yawTo = ctx.def.camera.yaw * (Math.PI / 180); ctx.vfx.init(ctx);
  const base = foundations(ctx.def, ctx.y, (i) => yaws[i]); if (defs.length) scene.add(base.root); const rings = new Rings(scene), ghosts = [new Ghost(), new Ghost()]; for (const g of ghosts) scene.add(g.group);
  const coins = new THREE.InstancedMesh(trinket('coin'), uberMaterial(), COINS * 8); coins.castShadow = coins.receiveShadow = true; coins.frustumCulled = false; coins.count = 0; scene.add(coins);
  const study = [true, true], st = defs.map(() => ({ glow: 0, wake: 0, sel: 0, k: 0, sink: 0, aim: 0, wear: 0, ages: new Float32Array(COINS), any: false })), rg = [{ key: '', t: 0 }, { key: '', t: 0 }], lp = { glow: 0, r: 0 };
  const wear = defs.map(() => -1), roads: (number | undefined)[] = [], tw = new Map<number, Tower>(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s3 = new THREE.Vector3();
  const reach = (i: number, type: TowerId, level: number, branch: Branch, craft: number): number => towerStats(type, level, branch, craft).range * (defs[i].bonus === 'high' ? 1 + HIGH_BONUS : 1);
  /** what lies on the ring of a tower: wings, a cone instead of a round, dashes where somebody flies out, and how it aims */
  const look = (type: TowerId, level: number, branch: Branch, craft: number, dir: number, mode: number, o: RangeLook): RangeLook => { const arc = towerStats(type, level, branch, craft).arc, cone = arc > 0 && arc < 360; o.wings = reachesAir({ type, level: level as Tower['level'], branch }); o.half = cone ? (arc * Math.PI) / 360 : 4; o.dir = dir; o.dashed = type === 'roost'; o.mark = mode >= 0 && type !== 'pylon' && TOWERS[type].modes?.length ? (Math.min(2, mode) + 1) as 1 | 2 | 3 : 0; return o; };
  /** the ring itself; round a cone there is a faint one as well, for it turns. `col` a pylon shows the element it is set to */
  const ringOf = (x: number, y: number, z: number, R: number, type: TowerId, mode: number, col: THREE.Color, al: number, o: RangeLook): void => { const c = type === 'pylon' && mode >= 0 ? ELEMENT[Math.min(3, mode)] : col; if ((o.half ?? 4) < 3.1) { rings.range(x, y, z, R, c, al * 0.4, { w: 0.5, grow: o.grow, dashed: true, wings: o.wings, dir: o.dir }); o = { ...o, wings: false }; } rings.range(x, y, z, R, c, al, o); };
  /** whoever keeps time with a bell, or hangs on a pylon, lights up with it */
  const helped = (S: ViewCtx['state'], type: TowerId, plot: number, x: number, z: number, R: number, mode: number, al: number): void => { const deaf = DEAF[type]; if (!deaf || al < 0.02) return; for (const o of S.towers) if (o.plot !== plot && !deaf.has(o.type) && Math.hypot(o.x - x, o.z - z) < R) { const col = type === 'pylon' ? ELEMENT[Math.max(0, Math.min(3, mode))] : ROSE, od = defs[o.plot]; if (od.kind === 'std') rings.round(o.x, ys[o.plot], o.z, 1.58, col, al, 0, 0, 1); else rings.sill(o.x, ys[o.plot], o.z, SILL_X + 0.3, SILL_Z + 0.12, yaws[o.plot], col, al, 0, 0, 1); } };
  return {
    update(c) {
      const S = c.state, dt = c.dt, night = c.engine.night; tw.clear(); for (const t of S.towers) tw.set(t.plot, t); let nc = 0; const want: (PlotPreview | null)[] = [plotUi.preview, plotUi.preview2];
      study[0] = study[1] = true; const near = (i: number): number => { let v = 0; S.heroes.forEach((h, k) => { if (h.nearPlot === i) v = Math.max(v, c.localSlots.includes(k) ? 1 : 0.45); }); return v; };
      // pouring without the dial open: show what the coins are becoming
      c.localSlots.forEach((slot, w) => { const h = S.heroes[slot]; if (w > 1 || want[w] || !h || h.nearPlot < 0) return; const o = S.plots[h.nearPlot]; if (o?.want && o.poured > 0) { const t = tw.get(h.nearPlot); study[w] = !t; want[w] = { plot: h.nearPlot, tower: o.want, level: t ? t.level + 1 : 1, branch: o.branch }; } });
      // an empty plot rests until a hero of this screen comes close: 3 m, or from a little further off with the money to build
      let least = Infinity, leastPath = Infinity; const me = c.localSlots[0] ?? 0, hand = S.heroes[me]?.hand ?? 0; for (const id of S.unlocked) { if (!holds(hand, id)) continue; const c0 = priceOf(S, me, id, 1, ''); if (TOWERS[id].plot === 'path') leastPath = Math.min(leastPath, c0); else least = Math.min(least, c0); }
      const wakeOf = (i: number): number => { const d = defs[i], rich = S.gold >= (d.kind === 'path' ? leastPath : least), R = rich ? 4.6 : 3; let v = 0; for (const s of c.localSlots) { const h = S.heroes[s]; if (!h) continue; const x = h.px + (h.x - h.px) * c.alpha, z = h.pz + (h.z - h.pz) * c.alpha; v = Math.max(v, 1 - smooth(R - 0.6, R + 0.9, Math.hypot(x - d.x, z - d.z))); } return v; };
      for (let i = 0; i < defs.length; i++) {
        const d = defs[i], o = S.plots[i], v = st[i], t = tw.get(i), n = near(i), hov = plotUi.hover === i ? 0.7 : 0, pv = want[0]?.plot === i || want[1]?.plot === i ? 1 : 0, y = ys[i], path = d.kind === 'path', k = o && o.cost > 0 ? Math.min(1, o.poured / o.cost) : 0;
        v.glow = damp(v.glow, Math.max(n, hov, pv), 10, dt); { const w = Math.max(wakeOf(i), pv, hov, k > 0 ? 1 : 0); v.wake = damp(v.wake, w, w > v.wake ? 5 : 2, dt); } v.sel = damp(v.sel, k > 0 || (n > 0.9 && !!o?.want && o.cost > 0) ? 1 : 0, 9, dt); v.k = k < v.k - 0.02 ? k : damp(v.k, k, 18, dt); v.sink = damp(v.sink, t || pv || k > 0 ? 1 : 0, 11, dt); /* the plus makes way for what is coming */
        const mk = base.j('m' + i); const up = v.wake * (1 - v.sink), bob = Math.sin(c.engine.time * 2.6 + i * 1.7); mk.y = -v.sink * 0.3 + up * ((path ? 0.42 : 0.62) + 0.07 * bob) + v.glow * up * 0.16; mk.rx = up * (1.05 + 0.06 * bob); mk.ry = (path ? 0 : yawTo - yaws[i]) * up + 0.32 * Math.sin(c.engine.time * 1.1 + i) * up; mk.s = (1 + 0.16 * v.glow) * Math.max(0.001, 1 - v.sink); if (d.bonus === 'high') base.j('flag' + i).ry = Math.atan2(-U.uWind.value.y, U.uWind.value.x) - yaws[i] + Math.sin(c.engine.time * 0.7 + i) * 0.22;
        // light
        const idle = t ? 0 : (0.5 + night * 0.12) * v.wake, /* asleep there is no line round it: stones are enough */ al = Math.max(idle, v.glow * (t ? 0.7 : 1)), live = v.glow;
        if (path) rings.sill(d.x, y, d.z, SILL_X + 0.3, SILL_Z + 0.12, yaws[i], t ? CREAM : GOLD, al, v.k, v.sel, live); else rings.round(d.x, y, d.z, 1.58, t ? CREAM : GOLD, al, v.k, v.sel, live);
        // coins: 12 little stacks, two high
        const on = Math.ceil(k * COINS - 1e-4); if (on || v.any) { v.any = false; for (let j = 0; j < COINS; j++) {
          let a = v.ages[j]; if (j < on) a = Math.min(1, a + dt * 4.5); else a = Math.max(0, a - dt * 3.4); v.ages[j] = a; if (a <= 0) continue; v.any = true; if (nc >= coins.instanceMatrix.count) continue;
          const stack = j >> 1, h = j & 1, jit = Math.sin(j * 12.9 + i) * 0.5, gone = j >= on, fall = gone ? 0 : (1 - a) * (1 - a) * 1.5; let lx: number, lz: number, ly: number;
          if (path) { lx = -SILL_X + 0.42 + (stack / 11) * (2 * SILL_X - 0.84); lz = (SILL_Z - 0.2) * (stack % 2 ? 1 : -1); ly = 0.09 + COIN_H * 0.5; } else { const A = Math.PI - ((stack + 0.5) / 12) * Math.PI * 2; lx = Math.sin(A) * 1.38; lz = Math.cos(A) * 1.38; ly = 0.085 + COIN_H * 0.5; }
          lx += jit * 0.03; lz += Math.cos(j * 7.7) * 0.015; const yw = path ? yaws[i] : 0, cs = Math.cos(yw), sn = Math.sin(yw); p.set(d.x + lx * cs + lz * sn, y + ly + h * COIN_H + fall, d.z - lx * sn + lz * cs); const sc = Math.min(1, a * 3) * COIN_R; m.compose(p, q.setFromEuler(e.set(-Math.PI / 2 + (gone ? 0 : (1 - a) * 5), 0, jit * 6 + (gone ? 0 : (1 - a) * 3))), s3.setScalar(sc)); coins.setMatrixAt(nc++, m);
        } }
        // whoever stands here: how far, where to, by which rule, whom it helps
        if (t) { v.aim = wrap(v.aim + wrap(t.aim - v.aim) * (1 - Math.exp(-14 * dt))); const a = Math.max(v.glow, hov); if (!pv && a > 0.3 && (n > 0.9 || hov) && t.range > 0 && !SILENT.has(t.type)) { if (!DRAWS_ITSELF.has(t.type)) ringOf(d.x, y, d.z, t.range, t.type, t.mode ?? 0, CREAM, 0.5 * a, look(t.type, t.level, t.branch, t.craft ?? 0, v.aim, t.mode ?? 0, { w: 0.8 })); helped(S, t.type, i, d.x, d.z, t.range, t.mode ?? 0, 0.7 * a); } }
        // the great moment of an awakened one draws near; whose it is, when there are several; and the staff of whoever has come as far as regalia
        const A = t && plotUi.act.get(i); if (A) rings.act(d.x, y, d.z, path ? 2.05 : 1.74, A.c, 1, A.k, A.wind, A.hit, yaws[i]); const by = t ? t.by ?? -1 : o && o.poured > 0 ? o.by ?? -1 : -1, who = by >= 0 ? S.heroes[by] : undefined, oc = who ? (who.color ?? 0) % OWNERS.length : -1; if (oc >= 0 && S.heroes.length > 1) rings.owner(d.x, y, d.z, path ? 2.4 : 2.02, OWNERS[oc], t ? 0.9 + 0.1 * v.glow : 1, path ? yaws[i] + (Math.cos(yaws[i] - yawTo) < 0 ? Math.PI : 0) : yaws[i]);
        const gold = !!t && t.hp > 0 && inGold(t.craft ?? 0) && oc >= 0; v.wear = damp(v.wear, gold && !pv ? 1 : 0, 6, dt); const blow = Math.atan2(-U.uWind.value.y, U.uWind.value.x) - yaws[i] + Math.sin(c.engine.time * 0.8 + i * 1.3) * 0.25; if (d.bonus !== 'high') { base.j('w' + i).s = v.wear < 0.01 ? 0.0001 : v.wear * (1 + 0.25 * Math.sin(Math.min(1, v.wear) * Math.PI)); base.j('p' + i).ry = blow; } wear[i] = gold ? OWN_HEX[oc] : -1;
      }
      // what is being considered
      want.forEach((w, k) => {
        const g = ghosts[k], r = rg[k]; if (!w || !defs[w.plot]) { g.clear(); r.key = ''; return; } const d = defs[w.plot], t = tw.get(w.plot), lvl = Math.min(5, Math.max(1, w.level ?? (t ? t.level + 1 : 1))), br: Branch = lvl > 3 ? w.branch || t?.branch || 'a' : '', key = `${w.plot}${w.tower}${lvl}${br}`, mine = S.heroes[c.localSlots[k] ?? me]?.craft, craft = mine ? signOf(mine, w.tower) : t?.craft ?? 0; if (r.key !== key) { r.key = key; r.t = 0; } r.t += dt;
        if (!study[k]) g.clear(); else { g.strength = t ? 0.7 : 1; g.show(w.tower, variantOf(lvl, br), d.x, ys[w.plot] + (d.kind === 'path' ? BASE_PATH : BASE_STD), d.z, yaws[w.plot], !!t); g.progress = st[w.plot].k; g.update(dt, c.engine.time, night); }
        const R = reach(w.plot, w.tower, lvl, br, craft), u = Math.min(1, r.t * 3.2), grow = 1 - Math.pow(1 - u, 3) * 0.45 + Math.sin(u * Math.PI) * 0.03, dir = t ? st[w.plot].aim : (roads[w.plot] ??= roadFrom(ctx.def, d.x, d.z, yaws[w.plot])), y = ys[w.plot]; if (!(R > 0) || SILENT.has(w.tower)) return;
        const al = Math.min(1, r.t * 6), mode = t && t.type === w.tower ? t.mode ?? 0 : -1, o = look(w.tower, lvl, br, craft, dir, -1, { grow }); ringOf(d.x, y, d.z, R, w.tower, w.tower === 'pylon' ? Math.max(0, mode) : mode, GOLD, al, o); if (t && Math.abs(t.range - R) > 0.2) rings.range(d.x, y, d.z, t.range, OLD, 0.4, { w: 0.7, half: o.half, dir });
        helped(S, w.tower, w.plot, d.x, d.z, R, Math.max(0, mode), al);
      });
      { // the Lamp: how far its light reaches, how far it will after the next step, and the coins poured in
        const L = S.lamp, l = c.def.lamp; if (L && l) { const y0 = c.y(l.x, l.z), nl = c.localSlots.some((q) => S.heroes[q]?.nearLamp) && L.cost > 0, step = LAMP_STEPS[L.level], k = L.cost > 0 ? Math.min(1, L.poured / L.cost) : 0; lp.glow = damp(lp.glow, nl ? 1 : k > 0 ? 0.4 : 0, 9, dt); lp.r = damp(lp.r, L.r, 3, dt);
          if (lp.r > 0.5) rings.light(l.x, y0, l.z, lp.r, SUN, 0.7); if (lp.glow > 0.02) { rings.round(l.x, y0, l.z, 2.3, GOLD, lp.glow, 0, 0, 1); if (step && step.r > L.r && nl) rings.range(l.x, y0, l.z, step.r, GOLD, 0.8 * lp.glow, { w: 0.8 }); } }
      }
      base.update(); st.forEach((v, i) => { const r = 1 - v.wake; base.tag('base' + i, r); base.tag('m' + i, r); base.own((defs[i].bonus === 'high' ? 'flag' : 'p') + i, wear[i]); }); coins.count = nc; coins.visible = nc > 0; if (nc) { coins.instanceMatrix.clearUpdateRanges(); coins.instanceMatrix.addUpdateRange(0, nc * 16); coins.instanceMatrix.needsUpdate = true; } rings.flush();
    },
    warm() { const s = ctx.state, bits = s.heroes[ctx.localSlots[0] ?? 0]?.hand ?? 0; ghosts[0].show(s.unlocked.find((id) => holds(bits, id)) ?? s.unlocked[0] ?? 'watch', 1, 0, -60, 0, 0, false, true); const w = new THREE.InstancedMesh(trinket('coin'), uberMaterial(), 1); w.castShadow = w.receiveShadow = true; w.setMatrixAt(0, m.identity()); return [w]; },   // cleared by the next update
    dispose() { base.dispose(); base.d.solid.dispose(); coins.removeFromParent(); coins.dispose(); rings.dispose(); for (const g of ghosts) { g.dispose(); g.group.removeFromParent(); } plotUi.preview = plotUi.preview2 = null; plotUi.hover = -1; },
  };
}
