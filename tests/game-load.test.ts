/** One plinth: the diorama behind the menus must be gone, finished or not, before a run is built on it. */
import { describe, expect, it, vi } from 'vitest';
const log: string[] = []; const gates = new Map<string, () => void>(); let broken = '';
vi.mock('../src/levels', () => ({
  hasLevel: () => true, loadDef: async (id: string) => ({ id, bounds: { type: 'circle', r: 10 }, camera: { dist: 20, yaw: 0 } }),
  loadArt: async (id: string) => async () => { log.push('build ' + id); await new Promise<void>((r) => gates.set(id, r)); if (id === broken) throw new Error('loose screw'); return { id, group: {}, gates: { update() {}, dispose() {} }, atmosphere: [], beauty: [] }; },
}));
vi.mock('../src/view/gameview', () => ({ setUp: () => 0, disposeArt: (e: { clearLevel(): void }, a: { id: string }) => { log.push('dispose ' + a.id); e.clearLevel(); } }));
vi.mock('../src/view/figures', () => ({ buildHeroFigure: () => ({}) })); vi.mock('../src/render/engine', () => ({ DEFAULT_ATMO: {} }));
vi.mock('../src/render/shared', () => ({ BLACK_TEX: {}, WHITE_TEX: {}, U: { uWaterY: { value: 0 }, uWind: { value: { set() { /* */ } } }, uWetness: { value: 0 } } }));
const { Showcase } = await import('../src/game/showcase');
const engine = { scene: { add: () => 0, remove: () => 0 }, camera: { clearViewOffset: () => 0 }, lights: { remove: () => 0 }, setContent: () => 0, setAtmosphere: () => 0, quality: {}, warmup: async () => { log.push('warm'); }, clearLevel: () => { log.push('clearLevel'); } };
const soon = (): Promise<void> => new Promise((r) => setTimeout(r, 5)); const make = (): InstanceType<typeof Showcase> => { log.length = 0; gates.clear(); broken = ''; return new Showcase(engine as never); };

describe('showcase', () => {
  it('clear() waits for a diorama that is still being put together, and nothing of it is touched afterwards', async () => {
    const s = make(); void s.show('cove'); await soon(); expect(log).toEqual(['build cove']); let free = false; const c = s.clear().then(() => { free = true; }); await soon(); expect(free).toBe(false);
    gates.get('cove')!(); await c; expect(log).toEqual(['build cove', 'dispose cove', 'clearLevel']); await soon(); expect(log.length).toBe(3); expect([s.level, s.visible]).toEqual([null, false]);
  });
  it('browsing quickly builds only the first and the last', async () => { const s = make(); void s.show('cove'); await soon(); void s.show('mill'); void s.show('stave'); gates.get('cove')!(); await soon(); expect(log).toEqual(['build cove', 'dispose cove', 'clearLevel', 'build stave']); gates.get('stave')!(); await soon(); expect(s.level).toBe('stave'); });
  it('a diorama that cannot be built leaves the menu standing, and the next one is shown', async () => { const s = make(); broken = 'cove'; const w = vi.spyOn(console, 'warn').mockImplementation(() => undefined); const p = s.show('cove'); await soon(); gates.get('cove')!(); await expect(p).resolves.toBeUndefined(); expect(w).toHaveBeenCalled(); w.mockRestore(); expect(s.level).toBe(null); void s.show('mill'); await soon(); gates.get('mill')!(); await soon(); expect(s.level).toBe('mill'); await s.clear(); });
  it('a diorama goes to a run and comes back: nothing is built twice, and none that is unfinished or of another make is given away', async () => {
    const s = make(); const p = s.show('cove'); await soon(); expect(s.take('cove')).toBeNull(); gates.get('cove')!(); await p; expect(s.take('mill')).toBeNull();
    const art = s.take('cove')!; expect(art).toBeTruthy(); expect([s.level, s.visible]).toEqual([null, false]); await s.clear(); expect(log).toEqual(['build cove', 'warm']);
    s.adopt({ id: 'cove' } as never, art); expect([s.level, s.visible]).toEqual(['cove', true]); void s.show('cove'); await soon(); expect(log.filter((x) => x.startsWith('build'))).toEqual(['build cove']);
  });
});
