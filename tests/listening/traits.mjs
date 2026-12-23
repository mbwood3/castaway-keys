#!/usr/bin/env node
/* Step 1 of teaching the detector to tell keys from voices.
   Plays the test sounds through the detector and writes, for every sudden sound it noticed, the 12 traits and whether a key was really struck.
   Usage: node traits.mjs out.jsonl --seeds 101,102,103 [--samples DIR] [--rough]
   Use other seeds than the check itself (7, 21, 99), so the score stays honest. */
import fs from 'fs'; import path from 'path'; import {fileURLToPath} from 'url'; import {open, loadSamples} from './run.mjs';
const args = process.argv.slice(2), opt = k => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : null; };
const {b, p} = await open(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../index.html'));
const extra = opt('samples') ? await loadSamples(p, opt('samples')) : {}, rough = args.includes('--rough'), out = fs.createWriteStream(args[0]); let n = 0;
await p.evaluate(async v => { for (const x of v) await CKBench.notePeak(x, 0); await CKBench.notePeak('toy', 28); }, extra.voices || ['tine', 'fm', 'grand']);
for (const seed of (opt('seeds') || '101').split(',').map(Number)) for (const cat of ['soft', 'loud', 'repeat', 'runs', 'held', 'noisy', 'octave', 'silent', 'both']){
  const rows = await p.evaluate(async o => {
    const got = [], M = __ck.Mic; M.dbg = d => got.push(d); M.ALSO = 9; M.report = function(m, t){ this.emit(m, t, 1); };      // report everything, judged or not
    const r = await CKBench.run(o), rows = []; let i = 0;
    for (const part of r.res[o.only[0]].parts){ const heard = Array.isArray(part) ? part : part.heard, notes = part.notes || []; for (const h of heard){ const near = notes.filter(k => Math.abs(k.t - h.t) < 0.06).map(k => k.m); rows.push({x:got[i++].x, near, m:h.m}); } }
    return rows;
  }, {seed, only:[cat], trace:true, rough, ...extra});
  for (const r of rows){ const real = r.near.some(k => Math.abs(r.m - k) < 0.5); if (!real && r.near.length) continue; out.write(JSON.stringify({x:r.x, y:real ? 1 : 0, cat}) + '\n'); n++; }   // right moment, wrong key: teaches nothing
}
await b.close(); out.end(); console.log(n, 'examples');
