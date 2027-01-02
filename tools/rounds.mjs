#!/usr/bin/env node
/**
 * Bots play every island and every night arena from the first wave to the end, in plain Node, and only one thing is asked: does it hold? No rule may throw, no number may be NaN, and no wave and no night may go on for ever.
 *   node tools/rounds.mjs [--islands all|cove,mill|none] [--nights all|meadow|none] [--players 1,4] [--diff proper] [--night 3] [--seed 1] [--mode campaign|endless [--waves 20]]
 * One line for each game and the exit code 1 if anything is wrong. Who wins and how often: tools/balance.mjs and tools/swarm-bot.mjs.
 */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { bundle } from './run-ts.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), a = process.argv.slice(2), opt = (k) => { const i = a.indexOf(`--${k}`); return i < 0 ? 'all' : a[i + 1]; }, say = { islands: {}, nights: {} };
for (const [what, dir] of [['islands', 'src/levels'], ['nights', 'src/swarm/stages']]) for (const id of fs.readdirSync(path.join(root, dir))) { const f = path.join(root, dir, id, 'def.ts'), w = opt(what); if (id === 'testbed' || w === 'none' || (w !== 'all' && !w.split(',').includes(id)) || !fs.existsSync(f)) continue; say[what][id] = await bundle(f, `${what}-${id}`); }
process.env.VITRINE_ROUNDS = JSON.stringify(say); const file = await bundle(path.join(root, 'tools/rounds/main.ts'), `-rounds`); process.argv.splice(1, process.argv.length - 1, file, ...a); await import(pathToFileURL(file).href);
