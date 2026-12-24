/* The listening check itself. Feeds the test sounds through the page's own detector (window.__ck.Mic)
   and compares what it reported with what was really played. */
window.CKBench = (() => {
  let SR = 48000; const S = window.CKSynth, CHUNK = 512;
  const RANGE = [36, 96];                         // C2 to C7

  /* ---------- run sound through the real detector ---------- */
  // Same filters the app puts between the microphone and the detector. New versions build them with Mic.chain().
  function chain(ctx, src, Mic){
    if (Mic.chain) return Mic.chain(ctx, src);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180; hp.Q.value = 0.7;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = 4;
    src.connect(hp); hp.connect(lp); lp.connect(g); return g;
  }
  async function detect(audio, opt = {}){
    const {Mic, cfg} = window.__ck, sr = opt.sr || SR;
    const oc = new OfflineAudioContext(1, audio.length, sr), b = oc.createBuffer(1, audio.length, sr); b.copyToChannel(audio, 0);
    const src = oc.createBufferSource(); src.buffer = b; chain(oc, src, Mic).connect(oc.destination); src.start();
    const x = (await oc.startRendering()).getChannelData(0);
    const heard = [], keep = Mic.onNote;
    Object.assign(cfg, {sens:85, boost:true, offset:(opt.cents || 0) / 100, latency:90, tuned:true, input:'mic'}, opt.cfg || {});
    if (Mic.reset) Mic.reset(sr);
    else {
      Mic.sr = sr; Mic.buf = new Float32Array(2048);
      const tauMax = Math.min(Math.floor(sr / 70), 2048 - Mic.W - 2);
      Mic.d = new Float32Array(tauMax + 2); Mic.c = new Float32Array(tauMax + 2);
      Object.assign(Mic, {floor:0, hist:[], mins:[], blk:null, pending:null, cand:null, ring:new Float32Array(8192), ringN:0, hop:0, lastSus:0, lastT:0, lastOnset:0, lastMidi:null, armed:undefined, level:0, rms:0, ignoreUntil:0, heard:null});
    }
    Mic.on = true;
    let peak = 0;
    Mic.onNote = (m, t0, conf) => heard.push({m:m - cfg.offset, t:t0 / 1000, at:Mic.lastT / 1000, conf});
    // in a two-handed song the game tells the detector which melody note is due, and accepts a fainter match for it
    const due = opt.due, got = new Set(); let dk = 0; if (due) Mic.onFaint = (m, t0) => { const n = due.find(n => !got.has(n) && Math.abs(n.t - t0 / 1000) < 0.12 && Math.abs(m - cfg.offset - n.m) < 0.5); if (n){ got.add(n); heard.push({m:n.m, t:t0 / 1000, at:Mic.lastT / 1000, faint:true}); } };
    const cpu0 = performance.now();
    for (let i = 0; i + CHUNK <= x.length; i += CHUNK){
      if (due){ while (dk < due.length - 1 && due[dk + 1].t - 0.15 < i / sr) dk++; Mic.expect = [due[dk].m]; }
       Mic.feed(x.slice(i, i + CHUNK), (i + CHUNK - 1) / sr); if (Mic.rms > peak) peak = Mic.rms; }
    const cpu = performance.now() - cpu0;
    Mic.on = false; Mic.onNote = keep; Mic.onFaint = null; Mic.expect = null;
    return {heard, peak, cpu, sec:x.length / sr};
  }
  // what the tuning step would have measured for this keyboard
  const peaks = {};
  async function notePeak(voice, cents){
    if (!peaks[voice]){
      const ns = [60, 64, 67].map((m, i) => ({t:0.8 + i * 0.9, m, v:0.7, d:0.6}));
      const r = await detect(S.render(ns, voice, SR, 11, {cents}), {cents, cfg:{notePeak:undefined}});
      peaks[voice] = r.peak * 0.85;
    }
    return peaks[voice];
  }

  /* ---------- compare ---------- */
  // one detection may explain one played note: right pitch class (what the game scores) within the time window
  function compare(all, heard, tol = 0.09){
    const notes = all.filter(n => !n.lh), under = all.filter(n => n.lh);
    const used = new Set(); let hit = 0, exact = 0; const lat = [], terr = [], missed = [];
    const try1 = (n, test) => {
      let bi = -1, bd = tol;
      heard.forEach((h, i) => { if (used.has(i)) return; const d = Math.abs(h.t - n.t); if (d <= bd && test(h, n)){ bd = d; bi = i; } });
      return bi;
    };
    const left = [];
    for (const n of notes){ const i = try1(n, (h, k) => Math.abs(h.m - k.m) < 0.5); if (i >= 0){ used.add(i); hit++; exact++; lat.push(heard[i].at - n.t); terr.push(heard[i].t - n.t); } else left.push(n); }
    for (const n of left){ const i = try1(n, (h, k) => { const d = (((h.m - k.m) % 12) + 12) % 12; return d < 0.5 || d > 11.5; }); if (i >= 0){ used.add(i); hit++; lat.push(heard[i].at - n.t); terr.push(heard[i].t - n.t); n.octave = Math.round(heard[i].m); } else missed.push(n); }
    // hearing a left-hand note is not a mistake
    heard.forEach((h, i) => { if (!used.has(i) && under.some(n => Math.abs(h.t - n.t) <= tol && Math.abs(((h.m - n.m) % 12 + 18) % 12 - 6) < 0.5)) used.add(i); });
    return {played:notes.length, hit, exact, extra:heard.length - used.size, lat, terr, missed};
  }
  const sum = list => list.reduce((a, r) => ({played:a.played + r.played, hit:a.hit + r.hit, exact:a.exact + r.exact, extra:a.extra + r.extra, lat:a.lat.concat(r.lat), terr:a.terr.concat(r.terr), missed:a.missed.concat(r.missed)}), {played:0, hit:0, exact:0, extra:0, lat:[], terr:[], missed:[]});
  const f1 = r => 2 * r.hit / Math.max(1, 2 * r.hit + (r.played - r.hit) + r.extra) * 100;
  const pct = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] * 1000 : null; };

  /* ---------- the tests ---------- */
  let VO = ['tine', 'fm', 'grand'], TALK = ['talk', 'tv'];
  const keys = (v, seed) => { const R = S.rng(seed), ms = []; for (let m = RANGE[0]; m <= RANGE[1]; m++) ms.push(m); for (let i = ms.length - 1; i > 0; i--){ const j = Math.floor(R() * (i + 1)); [ms[i], ms[j]] = [ms[j], ms[i]]; } return ms.map((m, i) => ({t:0.8 + i * 0.75, m, v, d:0.45})); };
  const seq = (ms, step, v, d, t0 = 0.8) => ms.map((m, i) => m == null ? null : ({t:t0 + i * step, m, v, d})).filter(Boolean);

  function scenes(seed){
    const R = S.rng(seed), out = {soft:[], loud:[], repeat:[], runs:[], held:[], noisy:[], silent:[], octave:[], both:[], toy:[]};
    VO.forEach((voice, q) => {
      out.soft.push({voice, notes:keys(0.22, seed + q)});
      out.loud.push({voice, notes:keys(1, seed + 20 + q)});
      // fast repeats: 4, 6 and 8 a second
      let ns = [], t = 0.8;
      for (const m of [48, 55, 60, 64, 67, 72, 79, 84]) for (const rate of [4, 6, 8]){ for (let k = 0; k < 8; k++) ns.push({t:t + k / rate, m, v:0.55 + R() * 0.3, d:0.6 / rate}); t += 8 / rate + 0.5; }
      out.repeat.push({voice, notes:ns});
      // quick runs: scales and broken chords, 6 to 10 notes a second, joined up like real playing
      ns = []; t = 0.8;
      const scale = [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0], arp = [0, 4, 7, 12, 16, 12, 7, 4, 0], chrom = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], alb = [0, 7, 4, 7, 0, 7, 4, 7];
      for (const root of [48, 60, 67, 72]) for (const [shape, rate] of [[scale, 6], [scale, 9], [arp, 6], [arp, 8], [chrom, 10], [alb, 7]]){ shape.forEach((s, k) => ns.push({t:t + k / rate + (R() - 0.5) * 0.012, m:root + s, v:0.5 + R() * 0.35, d:1.08 / rate})); t += shape.length / rate + 0.45; }
      out.runs.push({voice, notes:ns});
      // held notes ringing on under (and over) new ones
      ns = []; t = 0.8;
      for (const [hold, tune] of [[[48], [64, 65, 67, 69, 67, 65, 64]], [[43], [71, 72, 74, 71, 67, 69, 71]], [[52], [60, 64, 67, 72, 67, 64]], [[48, 55], [76, 74, 72, 71, 72, 74]], [[53], [69, 72, 77, 76, 74, 72]], [[72], [60, 62, 64, 65, 64]], [[45, 52], [72, 71, 69, 68, 69, 71]], [[41, 48], [69, 67, 65, 67, 69]]]){
        hold.forEach(m => ns.push({t, m, v:0.62, d:tune.length * 0.36 + 0.3, chord:hold.length > 1}));
        tune.forEach((m, k) => ns.push({t:t + 0.36 * (k + 1), m, v:0.6 + R() * 0.25, d:0.34})); t += tune.length * 0.36 + 1.2;
      }
      // pedal down: every note keeps ringing
      for (const run of [[60, 64, 67, 72, 76, 72, 67, 64], [57, 60, 64, 69, 72, 69, 64, 60], [55, 62, 67, 71, 74, 71, 67, 62], [64, 63, 64, 63, 64, 59, 62, 60, 57]]){ run.forEach((m, k) => ns.push({t:t + k * 0.3, m, v:0.55 + R() * 0.2, d:(run.length - k) * 0.3 + 0.2})); t += run.length * 0.3 + 0.9; }
      out.held.push({voice, notes:ns, chords:true});
      // octave jumps on top of the every-key takes
      ns = []; t = 0.8;
      for (let m = 36; m <= 84; m += 3) for (const s of [0, 12, 0]) { ns.push({t, m:m + s, v:0.4 + R() * 0.5, d:0.4}); t += 0.5; }
      out.octave.push({voice, notes:ns});
    });
    // both hands: a melody with left-hand notes and two-note shapes struck at the same moment
    VO.forEach(voice => {
      const ns = []; let t = 0.8;
      for (const [rh, lh] of [[[64, 64, 65, 67, 67, 65, 64, 62], [48, null, 43, null, 48, null, 43, null]], [[72, 71, 69, 67, 69, 71, 72, 76], [[48, 55], null, [53, 57], null, [50, 53], null, [52, 55], null]], [[60, 64, 67, 72, 71, 67, 65, 62], [48, 52, 55, 52, 43, 47, 50, 47]], [[76, 77, 79, 76, 74, 72, 74, 71], [57, null, null, null, 55, null, null, null]], [[69, 72, 76, 69, 65, 69, 72, 65], [[45, 52], null, null, null, [41, 48], null, null, null]]]){
        rh.forEach((m, k) => { const l = lh[k]; ns.push({t:t + k * 0.4, m, v:0.6 + R() * 0.3, d:0.36}); (l == null ? [] : [].concat(l)).forEach(x => { let len = 1; while (k + len < lh.length && lh[k + len] == null) len++; ns.push({t:t + k * 0.4 + (R() - 0.5) * 0.024, m:x, v:0.45 + R() * 0.25, d:0.4 * len - 0.05, lh:true}); }); });
        t += rh.length * 0.4 + 0.9;
      }
      out.both.push({voice, notes:ns.sort((a, b) => a.t - b.t)});
    });
    // melodies with people talking or a game on in the room
    const mel = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62, null, 69, 72, 76, 74, 72, 71, 72, 74, 76, 72, 69, 69, null, 55, 57, 59, 60, 62, 59, 55, 57, 53, 50, 48];
    const kinds = [[TALK[0], 0.10], [TALK[1], 0.10], [TALK[0], 0.22], [TALK[1], 0.22]];
    kinds.forEach(([k, g], q) => {
      const voice = VO[q % VO.length], ns = seq(mel, 0.42, 0.6, 0.36).map(n => (n.v = 0.4 + R() * 0.4, n)), dur = ns[ns.length - 1].t + 1.2;
      out.noisy.push({voice, notes:ns, noise:k, noiseGain:g, dur});
      out.silent.push({voice, notes:[], noise:k, noiseGain:g, dur:40});
    });
    const tm = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84, 60, 64, 67, 72, 76, 79, 84, 61, 63, 66, 68, 70, 73, 75, 78, 80, 82];
    out.toy.push({voice:'toy', cents:28, notes:seq(tm, 0.5, 0.7, 0.3)}, {voice:'toy', cents:-22, notes:seq([64, 62, 60, 62, 64, 64, 64, null, 62, 62, 62, null, 64, 67, 67, null, 72, 72, 79, 79, 81, 81, 79], 0.34, 0.6, 0.25)});
    return out;
  }
  const NAMES = {soft:'Every key, played softly', loud:'Every key, played loudly', repeat:'Fast repeated notes', runs:'Quick runs', held:'Held notes ringing under new ones', noisy:'Playing with talking or TV on', silent:'Talking or TV, nobody playing', octave:'Right octave', both:'Melody while the left hand plays too', toy:'Toy piano'};

  async function run({seed = 7, only = null, trace = false, voices = null, talk = null, rough = false, sr = 48000} = {}){
    if (sr !== SR){ SR = sr; for (const k in peaks) delete peaks[k]; }
    VO = voices || ['tine', 'fm', 'grand']; TALK = talk || ['talk', 'tv'];
    const sc = scenes(seed), res = {}; let cpu = 0, sec = 0; const octs = [];
    for (const [cat, list] of Object.entries(sc)){
      if (only && !only.includes(cat)) continue;
      const parts = []; let minutes = 0, falseN = 0;
      for (const [i, s] of list.entries()){
        const np = rough ? undefined : await notePeak(s.voice, s.cents);
        const noise = s.noise ? S[s.noise](s.dur, SR, seed * 31 + i + (cat === 'silent' ? 100 : 0), i % 2 ? 190 : 115) : null;
        const audio = S.render(s.notes, s.voice, SR, seed * 17 + i, {cents:s.cents, noise, noiseGain:s.noiseGain, dur:s.dur, rough});
        const r = await detect(audio, {cents:s.cents, cfg:{notePeak:np}, due:cat === 'both' ? s.notes.filter(n => !n.lh) : null}); cpu += r.cpu; sec += r.sec;
        if (cat === 'silent'){ minutes += r.sec / 60; falseN += r.heard.length; if (trace) parts.push(r.heard); continue; }
        // a chord struck together counts as heard when any one of its notes is
        const c = compare(s.notes, r.heard); c.voice = s.voice; if (trace) c.heard = r.heard, c.notes = s.notes; parts.push(c);
      }
      if (cat === 'silent'){ res[cat] = {name:NAMES[cat], perMin:falseN / minutes, score:100 * Math.exp(-falseN / minutes / 30), parts:trace ? parts : undefined}; continue; }
      const t = sum(parts);
      if (['soft', 'loud', 'octave'].includes(cat)) octs.push(t);
      res[cat] = {name:NAMES[cat], score:cat === 'octave' ? null : f1(t), heard:t.hit / t.played * 100, exact:t.exact / t.played * 100, played:t.played, extra:t.extra, latMed:pct(t.lat, .5), lat90:pct(t.lat, .9), terrMed:pct(t.terr, .5), terrSpread:pct(t.terr, .9) - pct(t.terr, .1),
        byVoice:Object.fromEntries(parts.map(p => [p.voice, +f1(p).toFixed(1)])), missed:t.missed.map(n => n.m), wrongOct:t.played ? parts.flatMap(p => (p.notes || []).filter(n => n.octave)).map(n => [n.m, n.octave]) : [], parts:trace ? parts : undefined};
    }
    if (res.octave){ const o = sum(octs); res.octave.score = o.exact / o.played * 100; res.octave.played = o.played; res.octave.wrong = o.hit - o.exact; }
    return {seed, res, cpuPerSec:cpu / sec, audioSec:sec};
  }
  return {run, detect, compare, f1, sum, notePeak, scenes};
})();
