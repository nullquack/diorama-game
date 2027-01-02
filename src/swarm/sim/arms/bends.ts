/** What relics and boons do beyond plain numbers (content/relics.ts, content/boons.ts), by id. Their blows are measured in beetles: what an ordinary one has of health at this hour. */
import { FF, SHF, type Area, type Helper } from '../../types';
import { LAST_MATCH, STILL, WEAPON_SLOTS } from '../../content/relics';
import type { FoeX, HeroX, Hooks, HurtOpts, SwarmWorld } from '../api';
import { TAU, beetle, blast, blow, seen, toward } from './common';
import { bolt } from './storm';
import { walk } from './toys';

const PLAIN = { crit: 0, critMul: 2, knock: 0 };
const force = (w: SwarmWorld, me: HeroX, beetles: number): number => beetle(w) * beetles * me.h.stats.might;
const tell = (w: SwarmWorld, me: HeroX, id: string, r: number, x = me.h.x, z = me.h.z): void => w.emit({ e: 'relicfx', by: me.slot, id, x, z, r });
const far2 = (me: HeroX, m: FoeX): number => (m.f.x - me.h.x) ** 2 + (m.f.z - me.h.z) ** 2;
const smoulder = (o: HurtOpts): boolean => o.src === 'burn' || o.src === 'poison';
/** all weapons run faster for a moment: their clocks lose more than the time that passes */
const hurry = (me: HeroX, dt: number, k: number): void => { for (const o of me.h.weapons) if (o.cd > 0) o.cd -= dt * k; };
/** at most n a step, so that a chain of bursts stays a chain and does not become a flood */
const limit = (w: SwarmWorld, me: HeroX, key: string, n: number): boolean => { const t = w.state.tick; if (me.mem[key + 't'] !== t) { me.mem[key + 't'] = t; me.mem[key + 'n'] = 0; } return me.mem[key + 'n']++ < n; };
/** at most `many` a second on the whole, four at once: bursts that light the next burst must die down again */
const spark = (w: SwarmWorld, me: HeroX, key: string, many: number): boolean => { const t = w.state.time, M = me.mem, n = Math.min(4, (M[key + 'n'] ?? 4) + (t - (M[key + 't'] ?? t)) * many); M[key + 't'] = t; if (n < 1) { M[key + 'n'] = n; return false; } M[key + 'n'] = n - 1; return true; };
const stumps = new WeakMap<HeroX, Area>(), strays = new WeakMap<HeroX, Helper[]>();
const MT = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [`mt${i}`, `mn${i}`] as const);

export const HOOKS: Record<string, Hooks> = {
  // ---- dashing, walking, standing
  bell: { dash: (w, me) => { const h = me.h; tell(w, me, 'bell', 5); const q = blow(me, 'relic', { ...PLAIN, knock: 1.4 }, h); for (const m of w.query(h.x, h.z, 5)) if (!w.hurt(m, force(w, me, 0.5), q)) w.ail(m, 'stun', 1); } },
  inkwell: {
    tick: (w, me) => { const h = me.h; if (!(h.flags & SHF.DASHING)) return; for (const m of w.query(h.x, h.z, 1.5)) { if (m.inkT > 5) continue; w.hurt(m, force(w, me, 0.6), blow(me, 'relic', PLAIN)); w.ail(m, 'ink', 6); } },
    kill: (w, me, m) => { if (!(m.inkT > 0) || !spark(w, me, 'iw', 5)) return; const x = m.f.x, z = m.f.z; w.after(0.09, () => { blast(w, x, z, 2.1 * me.h.stats.area, force(w, me, 0.75), blow(me, 'relic', PLAIN)); }); } },
  sock: { tick: (w, me) => { const h = me.h, M = me.mem, d = Math.hypot(h.x - (M.sx ?? h.x), h.z - (M.sz ?? h.z)); M.sx = h.x; M.sz = h.z; if (d > 2) return; M.sock = (M.sock ?? 0) + d; if (M.sock < 30) return; const t = w.nearest(h.x, h.z, 11); if (!t) return; M.sock = 0; tell(w, me, 'sock', 1); bolt(w, me, 'relic', h.x, h.z, t, 5, 7, { ...PLAIN, dmg: force(w, me, 2.6) }, 1, 0.4); } },
  ribbon: { deal: (_w, me, _m, d) => d * (me.h.stillT > 0.3 ? 0.9 : 1 + 1.5 * Math.max(0, me.h.stats.speed - 1)) },
  paperweight: { deal: (_w, me, _m, d) => d * (me.h.stillT >= STILL ? 1.4 : 0.92), hurt: (_w, me, d) => (me.h.stillT >= STILL ? Math.max(1, d - 3) : d) },
  candlestump: { tick: (w, me, dt) => {
    const h = me.h; let a = stumps.get(me); if (h.stillT < 2) { if (a) { a.dur = 0; stumps.delete(me); } return; }
    if (!a || a.dur <= 0) { tell(w, me, 'candlestump', 4); stumps.set(me, a = w.area({ kind: 'lantern', owner: me.slot, src: 'relic', x: h.x, z: h.z, to: me.slot, r: 4 * h.stats.area, dur: 1e9, dmg: force(w, me, 0.3), beat: 0.4, onBeat: (m) => w.ail(m, 'burn', 1.5, force(w, me, 0.3), me.slot) })); me.mem.stump = 0; }
    if ((me.mem.stump = (me.mem.stump ?? 0) + dt) > 1) { me.mem.stump = 0; w.heal(me.slot, 1.5); } } },
  // ---- glass cannons and gamblers
  lastmatch: { tick: (w, me, dt) => { const h = me.h; if (h.hp > h.maxHp * LAST_MATCH) return; hurry(me, dt, 0.5); if ((me.mem.lm = (me.mem.lm ?? 0) - dt) > 0) return; me.mem.lm = 0.5; const r = 3.2 * h.stats.area; tell(w, me, 'lastmatch', r); const q = blow(me, 'relic', PLAIN); for (const m of w.query(h.x, h.z, r)) { w.hurt(m, force(w, me, 0.4), q); w.ail(m, 'burn', 2, force(w, me, 0.5), me.slot); } } },
  dice: { deal: (_w, _me, _m, d) => d * 0.8 },
  tally: { deal: (_w, me, _m, d) => d * (1 + Math.min(0.45, Math.floor((me.mem.tally ?? 0) / 50) * 0.03)), kill: (_w, me) => { me.mem.tally = (me.mem.tally ?? 0) + 1; }, hurt: (_w, me, d) => { me.mem.tally = 0; return d; } },
  mothjar: { hurt: (w, me, d) => { if (!w.rng.chance(0.2)) return d; tell(w, me, 'mothjar', 1.2); return 0; } },
  // ---- partnerships
  icetongs: { deal: (w, me, m, d, o) => { if (!(m.freezeT > 0) || smoulder(o)) return d; m.freezeT = 0; m.f.flags &= ~FF.FROZEN; if (limit(w, me, 'it', 4)) tell(w, me, 'icetongs', 0.8, m.f.x, m.f.z); return d * 3; } },
  paraffin: { hurt: (_w, _me, d) => d * 1.1, kill: (w, me, m, o) => { if (!(m.burnT > 0) && o.src !== 'burn') return; if (!spark(w, me, 'pf', 5)) return; const x = m.f.x, z = m.f.z, dps = Math.max(m.burnDps * 0.8, force(w, me, 0.25)); w.after(0.09, () => { blast(w, x, z, 2 * me.h.stats.area, force(w, me, 0.6), blow(me, 'relic', PLAIN), false, (q) => w.ail(q, 'burn', 2.5, dps / me.h.stats.ails, me.slot)); }); } },
  pillow: { hit: (w, _me, m, _d, o) => { if (o.src === 'poison') w.ail(m, 'slow', 1.1, 0.67); }, kill: (w, me, m) => { if (!(m.poisonT > 0) || !spark(w, me, 'pl', 10)) return; let n = 0; for (const q of w.query(m.f.x, m.f.z, 2.6)) { if (q.poisonT > 1) continue; w.ail(q, 'poison', 3, m.poisonDps / me.h.stats.ails, me.slot); if (++n >= 3) break; } } },
  thorns: { hurt: (w, me, d, from) => { if (from && !from.dead) { const q = blow(me, 'relic', { ...PLAIN, knock: 1 }, me.h), x = from.f.x, z = from.f.z; tell(w, me, 'thorns', 2.2, x, z); for (const m of w.query(x, z, 2.2)) w.hurt(m, force(w, me, 0.6 * (1 + me.h.stats.armour)), q); } return d; } },
  stray: {
    tick: (w, me) => {
      const h = me.h, M = me.mem, n = Math.max(0, Math.min(4, 1 + Math.floor((h.kills - (M.stray0 ??= h.kills)) / 120) - (M.scared ?? 0))); let l = strays.get(me); if (!l) strays.set(me, l = []); for (let i = l.length - 1; i >= 0; i--) if (l[i].ttl <= 0) l.splice(i, 1); while (l.length > n) l.pop()!.ttl = 0; for (const q of l) q.ttl = 0.6;
      if (l.length < n) { const k = l.length; let cd = 0.5; l.push(w.helper('tin', me.slot, h.x - Math.sin(h.dir) * 1.5, h.z - Math.cos(h.dir) * 1.5, 0.6, (q, dt) => { const a = k * TAU / 4 + 2.2; walk(w, q, h.x + Math.sin(a) * 2.6, h.z + Math.cos(a) * 2.6, 7.2, dt); if ((cd -= dt) > 0) return; const f = w.nearest(q.x, q.z, 9); if (!f) return; cd = 1.1; q.dir = toward(q.x, q.z, f.f.x, f.f.z); q.shotT = w.state.time; w.shoot({ kind: 'soldierball', owner: me.slot, src: 'relic', x: q.x, z: q.z, h: 0.8, dir: q.dir, speed: 24, r: 0.3, life: 0.45, dmg: force(w, me, 1.1), pierce: h.stats.pierce }); })); }
    },
    hurt: (_w, me, d) => { if (d >= 8 && 1 + Math.floor((me.h.kills - (me.mem.stray0 ?? 0)) / 120) > (me.mem.scared ?? 0)) me.mem.scared = Math.max(me.mem.scared ?? 0, Math.floor((me.h.kills - (me.mem.stray0 ?? 0)) / 120) - 3) + 1; return d; } },
  // ---- money
  pockethole: { tick: (w, me, dt) => { const h = me.h; if ((me.mem.hole = (me.mem.hole ?? 0) + dt) < 2 || h.gold < 1) return; const l = seen(w, h.x, h.z, 9); if (!l.length) return; me.mem.hole = 0; h.gold -= 1; const m = l[w.rng.int(0, l.length - 1)], x = m.f.x, z = m.f.z; w.shoot({ kind: 'button', owner: me.slot, src: 'relic', x: h.x, z: h.z, h: 1, dir: toward(h.x, h.z, x, z), speed: Math.hypot(x - h.x, z - h.z) / 0.4, r: 0.35, life: 0.4, dmg: 0, lob: true, onEnd: (X, Z) => { blast(w, X, Z, 1.1, force(w, me, 3.5), blow(me, 'relic', PLAIN)); } }); } },
  savings: { hurt: (w, me, d) => { const h = me.h, left = Math.max(1, d - h.stats.armour), pay = Math.min(Math.floor(h.gold), Math.ceil(left)); if (pay <= 0) return d; h.gold -= pay; tell(w, me, 'savings', 1.2); return pay >= left ? 0 : d - pay; } },
  // ---- time and cards
  watch: { tick: (w, me, dt) => { const M = me.mem; if ((M.watch = (M.watch ?? 0) + dt) >= 60) { M.watch = 0; M.rounds = 3; M.round = 0; tell(w, me, 'watch', 3); } if ((M.rounds ?? 0) > 0 && (M.round -= dt) <= 0) { M.rounds--; M.round = 0.45; for (const o of me.h.weapons) if (o.cd > 0) o.cd = 0; } } },
  metronome: { tick: (_w, me) => { const l = me.h.weapons, M = me.mem; for (let i = 0; i < l.length && i < MT.length; i++) { const o = l[i], [was, n] = MT[i], c = M[was] ?? 0; if (o.cd > c + 0.12) { if ((M[n] = (M[n] ?? 0) + 1) >= 4) { M[n] = -1; o.cd = Math.min(o.cd, 0.22); } } M[was] = o.cd; } } },
  hourglass: { level: (w, me) => w.heal(me.slot, me.h.maxHp * 0.25), heal: (_w, _me, v, why) => (why === 'jam' ? 0 : v) },
  librarybook: { level: (w, me) => w.visit(me.slot, 12) },
  feather: { pickup: (w, me, kind, v) => { if (kind === 'glim1' || kind === 'glim2' || kind === 'glim3') { if ((me.mem.glim = (me.mem.glim ?? 0) + 1) >= 20) { me.mem.glim = 0; const r = 4 * me.h.stats.area; tell(w, me, 'feather', r); blast(w, me.h.x, me.h.z, r, force(w, me, 1.6), blow(me, 'relic', { ...PLAIN, knock: 0.6 }), false, undefined, false); } } return v; } },
  // ---- staying alive
  umbrella: { hurt: (w, me, d) => { const t = w.state.time; if (t < (me.mem.umb ?? -1)) return d; me.mem.umb = t + 10; tell(w, me, 'umbrella', 1.2); return 0; } },
  blanket: { heal: (_w, me, v) => { const h = me.h, over = h.hp + v - h.maxHp; if (over > 0 && h.shield < 40) h.shield = Math.min(40, h.shield + over * 0.5); return v; } },
  loosethread: { fall: (w, me) => { const t = w.state.time; if (t < (me.mem.thread ?? -1)) return false; me.mem.thread = t + 180; tell(w, me, 'loosethread', 4); for (const m of w.query(me.h.x, me.h.z, 4)) { const d = Math.sqrt(far2(me, m)) || 1; w.push(m, (m.f.x - me.h.x) / d * 4, (m.f.z - me.h.z) / d * 4); } return true; } },
  // ---- distance, prey, one good thing
  operaglass: { deal: (_w, me, m, d) => { const q = far2(me, m); return q > 64 ? d * 1.35 : q < 16 ? d * 0.75 : d; } },
  ruler: { deal: (_w, me, m, d) => { const q = far2(me, m); return q < (3.5 + m.r) ** 2 ? d * 1.5 : q > 64 ? d * 0.75 : d; } },
  licence: { deal: (_w, _me, m, d) => (m.elite || m.boss ? d * 1.4 : d * 0.95) },
  favourite: { deal: (_w, me, _m, d, o) => (o.src === me.h.weapons[0]?.id ? d * 1.8 : d * 0.85) },
  emptydrawer: { deal: (_w, me, _m, d) => d * (1 + 0.2 * Math.max(0, WEAPON_SLOTS - me.h.weapons.length)) },
  // ---- boons
  secondwind: { dash: (_w, me) => { me.mem.wind = 3; }, tick: (_w, me, dt) => { if ((me.mem.wind ?? 0) > 0) { me.mem.wind -= dt; hurry(me, dt, 0.4); } } },
};
