/* Test sounds for the listening check. Runs inside the page, before the detector is fed.
   Everything is seeded, so every run makes exactly the same audio.
   Notes are {t, m, v, d}: start (s), MIDI number, loudness 0..1, how long the key is held (s). */
window.CKSynth = (() => {
  const TAU = Math.PI * 2;
  const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  // each voice returns partials [{f, a, tau}] for one note; louder = brighter, higher = shorter
  const VOICES = {
    // tine electric piano: strong fundamental, a few harmonics, a short bright "ting"
    tine(f, v){
      const life = 2.6 * Math.pow(261 / f, 0.55), out = [];
      const amp = [1, 0.42 * v + 0.12, 0.2 * v + 0.03, 0.13 * v, 0.08 * v, 0.05 * v];
      amp.forEach((a, i) => out.push({f:f * (i + 1), a, tau:life / (1 + i * 0.75)}));
      out.push({f:f * 7.1, a:0.22 * v, tau:0.045}, {f:f * 13.7, a:0.1 * v, tau:0.02});
      return out;
    },
    // FM electric piano (the glassy 80s one): 1:1 pair approximated by its sidebands plus a 14x tine
    fm(f, v){
      const life = 2.1 * Math.pow(261 / f, 0.6), out = [];
      const amp = [0.85, 0.55 * v + 0.2, 0.34 * v + 0.05, 0.16 * v, 0.06 * v];
      amp.forEach((a, i) => out.push({f:f * (i + 1) * (1 + 0.0004 * i), a, tau:life / (1 + i * 0.9)}));
      out.push({f:f * 14, a:0.2 * v, tau:0.06}, {f:f * 13, a:0.07 * v, tau:0.04}, {f:f * 15, a:0.07 * v, tau:0.04});
      return out;
    },
    // sampled-grand style tone, what a home keyboard plays when you switch it on: many stretched partials, weak bass fundamental
    grand(f, v){
      const life = 3.2 * Math.pow(261 / f, 0.7), B = 0.00035 * Math.pow(f / 261, 1.2), out = [];
      const bass = f < 200 ? f / 200 : 1;
      for (let k = 1; k <= 14; k++){
        const fk = k * f * Math.sqrt(1 + B * k * k); if (fk > 9000) break;
        const hammer = Math.abs(Math.sin(Math.PI * k / 7.6)) + 0.08;
        out.push({f:fk, a:(k === 1 ? bass : 1) * hammer * Math.pow(k, -1.25 + 0.55 * v) * 1.5, tau:life / (1 + 0.32 * (k - 1))});
        if (k < 4) out.push({f:fk * 1.0009, a:(k === 1 ? bass : 1) * hammer * 0.4 * Math.pow(k, -1.2), tau:life * 1.8 / k});
      }
      return out;
    },
    // toy piano: struck metal rods, so the overtones are not in tune with the note
    toy(f, v){
      return [{f, a:1, tau:0.55}, {f:f * 2.0 * 1.012, a:0.25, tau:0.3}, {f:f * 2.76, a:0.35 * v + 0.1, tau:0.18}, {f:f * 5.4, a:0.3 * v, tau:0.09}, {f:f * 8.9, a:0.12 * v, tau:0.04}];
    }
  };

  // recorded instruments, when real.mjs has loaded some: bank[voice][midi] = samples at 48 kHz
  const bank = {};
  function addRecorded(out, sr, n, smp){
    const relTau = n.m > 88 ? 0.12 : 0.045 + 0.05 * (84 - n.m) / 48, i0 = Math.round(n.t * sr), iRel = Math.round(n.d * sr), len = Math.min(smp.length, out.length - i0, Math.round((n.d + relTau * 6) * sr));
    const g = 0.32 * Math.pow(10, (n.v - 1) * 24 / 20), kr = Math.exp(-1 / (relTau * sr)), a = 1 - Math.exp(-TAU * (900 + 9000 * n.v) / sr); let e = g, lp = 0;
    for (let i = 0; i < len; i++){ lp += a * (smp[i] - lp); out[i0 + i] += lp * e; if (i > iRel) e *= kr; }
  }
  function addNote(out, sr, n, voice, R, cents){
    if (bank[voice]) return addRecorded(out, sr, n, bank[voice][n.m]);
    const f = hz(n.m + (cents || 0) / 100), i0 = Math.round(n.t * sr), ph = R;
    const relTau = n.m > 88 ? 0.12 : 0.045 + 0.05 * (84 - n.m) / 48;   // the damper falls when the key comes up
    const len = Math.min(out.length - i0, Math.round((n.d + relTau * 6) * sr)), iRel = Math.round(n.d * sr);
    const g = 0.26 * Math.pow(10, (n.v - 1) * 24 / 20);                  // v=1 loud, v=0.25 is 18 dB quieter
    const atk = 0.0025 * sr;
    for (const p of VOICES[voice](f, n.v)){
      if (p.f > sr * 0.45) continue;
      const w = TAU * p.f / sr, c = 2 * Math.cos(w), th = ph() * TAU;
      let y1 = Math.sin(th - w), y2 = Math.sin(th - 2 * w), env = p.a * g;
      const k = Math.exp(-1 / (p.tau * sr)), kr = Math.exp(-1 / (relTau * sr));
      for (let i = 0; i < len; i++){
        const y = c * y1 - y2; y2 = y1; y1 = y;
        out[i0 + i] += y * env * (i < atk ? i / atk : 1);
        env *= i > iRel ? kr : k;
        if (env < 1e-6) break;
      }
    }
    // key thump
    const thump = voice === 'toy' ? 0.05 : 0.02;
    let lp = 0; for (let i = 0; i < 0.02 * sr && i0 + i < out.length; i++){ lp += 0.25 * ((ph() * 2 - 1) - lp); out[i0 + i] += lp * thump * n.v * Math.exp(-i / (0.004 * sr)); }
  }

  // ---- people talking: buzzy voice through moving mouth shapes, with pauses, hisses and rising/falling pitch ----
  const VOWELS = [[730,1090,2440],[270,2290,3010],[530,1840,2480],[660,1720,2410],[300,870,2240],[570,840,2410],[440,1020,2240],[490,1350,1690]];
  function talk(dur, sr, seed, base){
    const R = rng(seed), out = new Float32Array(Math.round(dur * sr));
    let i = 0, ph = 0; const st = [[0,0],[0,0],[0,0]];
    let F = VOWELS[0].slice(), f0 = base;
    while (i < out.length){
      if (R() < 0.16){ i += Math.round((0.15 + R() * 0.5) * sr); continue; }     // breath
      const words = 2 + Math.floor(R() * 5), drift = -0.25 + R() * 0.3; let step = 0;
      f0 = base * (0.9 + R() * 0.45);
      for (let s = 0; s < words * 2 && i < out.length; s++){
        const V = VOWELS[Math.floor(R() * VOWELS.length)], n = Math.round((0.07 + R() * 0.16) * sr), f1 = f0 * (1 + drift * R() + (R() - 0.5) * 0.18), amp = 0.5 + R() * 0.5;
        if (R() < 0.35){ const h = Math.round((0.03 + R() * 0.07) * sr); let p = 0; for (let k = 0; k < h && i < out.length; k++, i++){ const w = R() * 2 - 1; out[i] += (w - p) * 0.10 * Math.sin(Math.PI * k / h); p = w; } }
        for (let k = 0; k < n && i < out.length; k++, i++){
          const u = k / n, f = f0 + (f1 - f0) * u + Math.sin(k / sr * TAU * 5) * f0 * 0.008;
          ph += f / sr * (1 + (R() - 0.5) * 0.01); if (ph >= 1) ph -= 1;
          const glot = ph < 0.6 ? 0.5 * (1 - Math.cos(Math.PI * ph / 0.6)) : 0.5 * (1 + Math.cos(Math.PI * (ph - 0.6) / 0.4)) * (ph < 1 ? 1 : 0);
          const src = (glot - step); step = glot;
          let y = 0;
          for (let q = 0; q < 3; q++){
            F[q] += (V[q] * (base > 160 ? 1.12 : 1) - F[q]) * 0.0015;
            const bw = [80, 110, 160][q], r = Math.exp(-Math.PI * bw / sr), c1 = 2 * r * Math.cos(TAU * F[q] / sr);
            const z = src * [1, 0.6, 0.3][q] + c1 * st[q][0] - r * r * st[q][1]; st[q][1] = st[q][0]; st[q][0] = z; y += z;
          }
          out[i] += y * amp * Math.min(1, k / 300, (n - k) / 400);
        }
        f0 = f1;
      }
      i += Math.round((0.05 + R() * 0.35) * sr);
    }
    return level(out, 0.1);
  }
  // ---- a game on TV: commentator, crowd roar that swells, whistle, buzzer, a bit of jingle ----
  function tv(dur, sr, seed){
    const R = rng(seed), out = talk(dur, sr, seed + 5, 125), b = talk(dur, sr, seed + 9, 205);
    let l1 = 0, l2 = 0;
    for (let i = 0; i < out.length; i++){
      const t = i / sr, w = R() * 2 - 1; l1 += 0.12 * (w - l1); l2 += 0.02 * (l1 - l2);
      const swell = 0.35 + 0.35 * Math.sin(t * 0.7) + 0.3 * Math.sin(t * 0.23 + 1);
      out[i] = out[i] + b[i] * (Math.sin(t * 0.5) > 0.2 ? 0.7 : 0) + (l1 - l2) * 0.35 * Math.max(0.1, swell);
    }
    for (let t = 3 + R() * 3; t < dur - 1; t += 6 + R() * 6){
      const kind = Math.floor(R() * 3), n = Math.round((kind === 2 ? 1.2 : 0.35) * sr), i0 = Math.round(t * sr);
      for (let k = 0; k < n; k++){
        const e = Math.min(1, k / 400, (n - k) / 400), tt = k / sr;
        if (kind === 0) out[i0 + k] += 0.12 * e * Math.sin(TAU * (2350 + 60 * Math.sin(TAU * 28 * tt)) * tt);            // whistle
        else if (kind === 1) out[i0 + k] += 0.07 * e * Math.sign(Math.sin(TAU * 233 * tt));                              // buzzer
        else out[i0 + k] += 0.06 * e * [0, 4, 7].reduce((a, s, q) => a + Math.sin(TAU * hz(57 + s + (tt > 0.6 ? 5 : 0)) * tt * (1 + q * 0.0007)), 0); // jingle
      }
    }
    return level(out, 0.1);
  }
  function level(x, rms){ let s = 0, n = 0; for (const v of x){ if (Math.abs(v) > 1e-4){ s += v * v; n++; } } const k = rms / Math.sqrt(s / Math.max(1, n)); for (let i = 0; i < x.length; i++) x[i] *= k; return x; }

  /* keyboard speaker -> room -> phone microphone:
     small speaker loses deep bass, a few early reflections, a short room tail, mic hiss and rumble */
  function room(x, sr, seed, wet){
    const R = rng(seed), N = x.length, y = new Float32Array(N);
    const a = Math.exp(-TAU * 110 / sr); let p = 0, q = 0, p2 = 0, q2 = 0;
    for (let i = 0; i < N; i++){ q = a * (q + x[i] - p); p = x[i]; q2 = a * (q2 + q - p2); p2 = q; y[i] = q2; }
    const taps = [[0.0031, .45], [0.0072, .32], [0.0117, .25], [0.019, .2], [0.027, .14]].map(([d, g]) => [Math.round(d * (0.9 + R() * 0.2) * sr), g * wet]);
    const z = Float32Array.from(y);
    for (const [d, g] of taps) for (let i = d; i < N; i++) z[i] += y[i - d] * g;
    const combs = [0.0297, 0.0371, 0.0411, 0.0437].map(d => ({b:new Float32Array(Math.round(d * sr)), i:0, g:Math.pow(0.001, d / 0.38), lp:0}));
    for (let i = 0; i < N; i++){
      let r = 0;
      for (const c of combs){ const o = c.b[c.i]; c.lp += 0.45 * (o - c.lp); c.b[c.i] = z[i] + c.lp * c.g; c.i = (c.i + 1) % c.b.length; r += o; }
      z[i] += r * 0.055 * wet;
    }
    return z;
  }
  function hiss(x, sr, seed, amt){ const R = rng(seed); let r = 0; for (let i = 0; i < x.length; i++){ const w = R() * 2 - 1; r += 0.004 * (w - r); x[i] += w * amt + r * amt * 9; } return x; }

  function render(notes, voice, sr, seed, opt = {}){
    const end = Math.max(1, ...notes.map(n => n.t + n.d)) + 0.6, out = new Float32Array(Math.round((opt.dur || end) * sr)), R = rng(seed);
    for (const n of notes) addNote(out, sr, n, n.voice || voice, R, opt.cents);
    const r = opt.rough ? rng(seed * 7 + 3) : null, wet = r ? 0.4 + r() * 1.8 : 1, vol = r ? Math.pow(10, (r() * 26 - 20) / 20) : 1, tilt = r ? r() * 0.6 : 0;
    let z = room(out, sr, seed + 1, wet);
    if (r){ let lp = 0; for (let i = 0; i < z.length; i++){ lp += 0.2 * (z[i] - lp); z[i] = (z[i] * (1 - tilt) + lp * tilt) * vol; } }
    if (opt.noise){ const nz = room(opt.noise, sr, seed + 2, 1.6); for (let i = 0; i < z.length; i++) z[i] += (nz[i] || 0) * opt.noiseGain * vol; }
    hiss(z, sr, seed + 3, r ? 0.0001 + 0.001 * r() * r() : 0.0004);
    if (r && r() < 0.5){ let g = 1, e = 0; for (let i = 0; i < z.length; i++){ const a = Math.abs(z[i]); e = a > e ? e + (a - e) * 0.002 : e * 0.99998; const want = Math.min(8, 0.3 / (e + 0.01)); g += (want - g) * (want < g ? 0.0008 : 0.00001); z[i] = Math.max(-1, Math.min(1, z[i] * g)); } }   // the phone's own auto gain
    return z;
  }
    // real recorded words from many people, strung together with short gaps
  const words = [];
  function realTalk(dur, sr, seed){ const R = rng(seed), out = new Float32Array(Math.round(dur * sr)); let i = 0; while (i < out.length){ const w = words[Math.floor(R() * words.length)], g = 0.6 + R() * 0.8; for (let k = 0; k < w.length && i + k < out.length; k++) out[i + k] += w[k] * g; i += Math.round(w.length * 0.75 + R() * 0.3 * sr); } return level(out, 0.1); }
  return {rng, render, talk, tv, realTalk, hz, VOICES, bank, words};
})();
