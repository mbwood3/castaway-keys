#!/usr/bin/env node
/* Listening check. Usage: node run.mjs [page.html] [--seed 7] [--json out.json] [--only soft,held] [--md]
   Needs Playwright with Chromium. Opens the page, plays synthesized keyboards into its real detector, prints a score per category. */
import {createRequire} from 'module'; import path from 'path'; import fs from 'fs'; import {fileURLToPath, pathToFileURL} from 'url';
const require = createRequire(import.meta.url), {chromium} = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2);
const opt = k => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : null; };
const page0 = args[0] && !args[0].startsWith('--') ? args[0] : path.join(here, '../../index.html');
const seeds = (opt('seed') || '7').split(',').map(Number), only = opt('only') ? opt('only').split(',') : null;
export async function open(file){
  const b = await chromium.launch(), p = await b.newPage();
  await p.route(/^https?:/, r => r.abort());
  p.on('pageerror', e => console.error('page error:', e.message));
  await p.addInitScript(() => { window.__noFrames = true; const A = window.AudioContext; A.prototype.getOutputTimestamp = () => ({performanceTime:1, contextTime:0.001}); });   // audio time = test time
  await p.goto(pathToFileURL(path.resolve(file)).href);
  await p.evaluate(() => { const k = window.__ck; if (k.ensureAudio) k.ensureAudio(); else { k.openSong(0); k.begin(true); k.state.running = false; } });
  for (const f of ['synth.js', 'bench.js']) await p.addScriptTag({path:path.join(here, f)});
  return {b, p};
}
// optional: recorded instruments and voices instead of synthesized ones. --samples DIR holds <instrument>/<midi>.f32 and speech/*.f32 (48 kHz mono)
export async function loadSamples(p, dir){
  await p.route('https://samples.test/**', r => r.fulfill({body:fs.readFileSync(path.join(dir, decodeURIComponent(new URL(r.request().url()).pathname))), headers:{'access-control-allow-origin':'*'}}));
  const inst = fs.readdirSync(dir).filter(d => d !== 'speech' && fs.statSync(path.join(dir, d)).isDirectory());
  const list = Object.fromEntries(inst.map(i => [i, fs.readdirSync(path.join(dir, i))])), sp = fs.readdirSync(path.join(dir, 'speech'));
  await p.evaluate(async ({list, sp}) => {
    const get = async u => new Float32Array(await (await fetch('https://samples.test/' + u)).arrayBuffer());
    for (const [i, files] of Object.entries(list)){ CKSynth.bank[i] = {}; for (const f of files) CKSynth.bank[i][parseInt(f)] = await get(i + '/' + f);
      let pk = 0; for (const v of CKSynth.bank[i][60]) pk = Math.max(pk, Math.abs(v)); for (const a of Object.values(CKSynth.bank[i])) for (let k = 0; k < a.length; k++) a[k] /= pk; }
    for (const f of sp) CKSynth.words.push(await get('speech/' + f));
  }, {list, sp});
  return {voices:inst, talk:['realTalk', 'realTalk']};
}
if (process.argv[1] === fileURLToPath(import.meta.url)){
  const {b, p} = await open(page0), all = [], extra = opt('samples') ? await loadSamples(p, opt('samples')) : {};
  for (const seed of seeds) all.push(await p.evaluate(o => CKBench.run(o), {seed, only, rough:args.includes('--rough'), sr:+(opt('sr') || 48000), ...extra}));
  await b.close();
  const cats = Object.keys(all[0].res), avg = (c, k) => all.reduce((a, r) => a + (r.res[c][k] ?? 0), 0) / all.length;
  const f = (v, d = 1) => v == null || Number.isNaN(v) ? '-' : v.toFixed(d);
  console.log(`${path.basename(page0)}  seeds ${seeds.join(',')}  (${f(all[0].audioSec / 60)} min of audio each, detector uses ${f(all[0].cpuPerSec / 10, 2)}% of real time here)`);
  for (const c of cats){
    const r = all[0].res[c];
    if (c === 'silent') console.log(`${r.name.padEnd(36)} ${f(avg(c, 'score')).padStart(5)}   ${f(avg(c, 'perMin'))} false notes a minute`);
    else console.log(`${r.name.padEnd(36)} ${f(avg(c, 'score')).padStart(5)}   heard ${f(avg(c, 'heard'))}%  exact key ${f(avg(c, 'exact'))}%  extra ${f(avg(c, 'extra'), 0)}/${r.played}  delay ${f(avg(c, 'latMed'), 0)}/${f(avg(c, 'lat90'), 0)} ms  timing ${f(avg(c, 'terrMed'), 0)}±${f(avg(c, 'terrSpread') / 2, 0)} ms  ${JSON.stringify(r.byVoice)}`);
  }
  if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(all, null, 1));
}
