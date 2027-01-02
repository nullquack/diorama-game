/** The four mouths (models: maws.ts and the hole in wreck.ts). From kit/gates come only the dark inside, the eyes in it and the signs. Positions are in land.ts. */
import type { Engine } from '@/render/engine';
import type { LevelDef } from '../types';
import { placeGates, type GateSet } from '@/kit/gates';
import { height } from './land';

/** the clam's own throat: the dark begins behind the first fold, as wide as the shell is there (the kit lays this over its usual tube) */
const CLAM = { hole: Array.from({ length: 21 }, (_, i): [number, number] => { const a = (i / 20) * Math.PI; return [-1.68 * Math.cos(a), 2.0 * Math.sin(a)]; }), z0: -0.8, z1: -2.7, taper: 0.42 };

/** the coral pipe: a whole circle that begins inside the thickness of its lip (inner radius 0.86) and bends down with the pipe, short of the other pipes that stand behind it. The floor lies below the circle: nothing of it is cut away */
const PIPE = { hole: Array.from({ length: 25 }, (_, i): [number, number] => { const a = Math.PI * 1.5 - (i / 24) * Math.PI * 2; return [0.91 * Math.cos(a), 0.91 * Math.sin(a)]; }), z0: 0.05, z1: -1.25, taper: 0.66, floor: -0.93, bend: [0, -0.3] as [number, number] };

export const gates = (engine: Engine, def: LevelDef): GateSet => {
  const set = placeGates(engine, def, { ground: height, own: [0, 1, 2, 3], all: { top: 'none', wood: '#b98a9c', metal: '#e9b64e', accent: '#ff6a7a' }, looks: [
  { tone: '#b45ae8', dark: '#3c1a80', glow: '#c07aff', signAt: [0.9, 0, 0.9], tube: CLAM },
  { tone: '#3a4a86', dark: '#1c1450', glow: '#58e6ff', signAt: [0.7, 0, 0.9] },
  { tone: '#3f3a86', dark: '#140f3c', glow: '#7af0ff', signAt: [1.6, -0.2, 0.4] },
  { tone: '#8a2f6a', dark: '#2a0f44', glow: '#ff9ad8', signAt: [0.4, 0, 0.3], tube: PIPE },
] });
  for (const q of set.gates) q.glow(0);   // asleep until somebody comes: a picture taken before the first wave shows a dark throat and not a black one
  return set;
};
