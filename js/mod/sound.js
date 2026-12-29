/* Sound: everything is synthesised, there are no audio files.
   Part 1 calculates short pieces of sound as plain samples (no audio context needed, so they can be measured in a test).
   Part 2 plays them in the room: distance, left/right, muffled behind walls, reverb by room size.
   Part 3: loops, melodies, impact sounds, quiet room tone.
     SC.playSound(name, {at:[x,y,z], vol, rate, f, len, look, floor, kind, wave, loop}) -> {stop()} | null
     SC.loop(name, {at, vol, rate}) -> {set({vol, rate, at}), stop()}
     SC.melody([[freq | [freqs] | 0, beats], ...], {tempo, at, wave, vol, loop}) -> {stop()}
     SC.sounds[name](ctx, destination, time, opts) = the same sound without the room around it. Modules may add their own.
   A type may set `sound: 'metal'` (or false) in SC.type to choose its impact sound. SC.ambience = false switches the room tone off. */
(function () {
  const SC = (window.SC = window.SC || {}), PI = Math.PI, TAU = PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

  /* ================================ 1. SYNTHESIS ================================ */
  const BLK = 16; // envelopes are calculated every 16 samples and drawn straight in between
  function rng(n) { n = Math.imul(n | 0, 40503) ^ 0x5bd1e995; const r = () => { n = (Math.imul(n, 1664525) + 1013904223) | 0; return (n >>> 0) / 4294967296; }; r(); r(); return r; }
  // A piece of sound being built. loop: everything written past the end comes back in at the beginning.
  function Snd(sr, sec, seed, loop) { this.sr = sr; this.len = sec; this.n = Math.max(8, Math.round(sr * sec)); this.x = new Float32Array(this.n); this.r = rng(seed); this.loop = !!loop; this.seed = seed; }
  const S = Snd.prototype;
  S.rnd = function (a, b) { return a + (b - a) * this.r(); };
  S.env = function (o, dur) { const a = o.a == null ? 0.001 : o.a, d = o.d, rel = o.rel == null ? 0.004 : o.rel; if (o.env) return (t) => o.env(clamp(t / dur, 0, 1)); return (t) => { let e = t < a ? t / a : d ? Math.exp(-6.9 * (t - a) / d) : 1; if (rel > 0 && dur - t < rel) e *= Math.max(0, (dur - t) / rel); return e; }; };
  // write n samples from fn() at time t with an envelope
  S.write = function (t, dur, amp, o, fn) {
    const sr = this.sr, x = this.x, N = this.n, i0 = Math.round(t * sr), m = Math.round(dur * sr), e = this.env(o, dur); let v0 = e(0) * amp;
    for (let i = 0; i < m; i += BLK) { const v1 = e((i + BLK) / sr) * amp, k = (v1 - v0) / BLK; if (fn.block) fn.block(i / sr, dur); for (let j = 0; j < BLK && i + j < m; j++) { let p = i0 + i + j; if (p >= N) { if (!this.loop) return this; p %= N; } if (p >= 0) x[p] += fn() * (v0 + k * j); else fn(); } v0 = v1; }
    return this;
  };
  // state variable filter, type lp | bp | hp
  function svf(sr, type, f, q) {
    let a1, a2, a3, k, z1 = 0, z2 = 0; const y = type === 'hp' ? 2 : type === 'lp' ? 1 : 0;
    const run = (v0) => { const v3 = v0 - z2, v1 = a1 * z1 + a2 * v3, v2 = z2 + a2 * z1 + a3 * v3; z1 = 2 * v1 - z1; z2 = 2 * v2 - z2; return y === 1 ? v2 : y ? v0 - k * v1 - v2 : v1 * k; };
    run.set = (f2, q2) => { const g = Math.tan(PI * clamp(f2, 15, sr * 0.46) / sr); k = 1 / (q2 || q || 0.7); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }; run.set(f, q); return run;
  }
  // filtered noise. o: {type, f, f1 (glides there), ff(k) frequency over 0..1, q, a, d, env}
  S.noise = function (t, dur, amp, o) {
    const r = this.r, fl = svf(this.sr, o.type || 'bp', o.ff ? o.ff(0) : o.f, o.q), fn = () => fl(r() * 2 - 1);
    if (o.ff || o.f1) fn.block = (s, d) => { const k = clamp(s / d, 0, 1); fl.set(o.ff ? o.ff(k) : o.f * Math.pow(o.f1 / o.f, k)); };
    const q = o.q || 0.7, bw = o.type === 'hp' ? 1 : Math.sqrt(clamp(9000 / ((o.f || o.ff(0.5)) / (o.type === 'lp' ? 1 : q)), 1, 60)); // keep the loudness roughly the same for every width
    return this.write(t, dur, amp * bw * 0.7, o, fn);
  };
  // steady noise over the whole length; in a loop the end is blended into the start. am(k) must be periodic
  S.bed = function (amp, o) {
    const am = o.am || (() => 1); if (!this.loop) return this.noise(0, this.len, amp, Object.assign({}, o, { env: am }));
    const X = Math.min(0.4, this.len / 3), b = new Snd(this.sr, this.len + X, this.seed + 77); b.noise(0, b.len, amp, Object.assign({}, o, { env: () => 1 })); const n = this.n, m = b.n - n, x = this.x, y = b.x; for (let i = 0; i < m; i++) { const k = i / m; y[i] = y[i] * Math.sqrt(k) + y[i + n] * Math.sqrt(1 - k); }
    let g = am(0); for (let i = 0; i < n; i += 32) { const e = Math.min(n, i + 32), h = am(e / n), k = (h - g) / (e - i); for (let j = i; j < e; j++) x[j] += y[j] * (g + k * (j - i)); g = h; } return this;
  };
  // oscillator. o: {f, f1, fm(t) factor, wave sine|saw|square|tri, a, d, env}
  S.tone = function (t, dur, amp, o) {
    const sr = this.sr, w = o.wave || 'sine', pw = o.pw || 0.5; let p = o.ph || 0, dp = o.f / sr;
    const blep = (q) => (q < dp ? (q /= dp, q + q - q * q - 1) : q > 1 - dp ? (q = (q - 1) / dp, q * q + q + q + 1) : 0);
    const fn = w === 'sine' ? () => { const v = Math.sin(p * TAU); p += dp; if (p >= 1) p -= 1; return v; } : w === 'saw' ? () => { const v = 2 * p - 1 - blep(p); p += dp; if (p >= 1) p -= 1; return v; } : w === 'square' ? () => { let q = p + 1 - pw; if (q >= 1) q -= 1; const v = (p < pw ? 1 : -1) + blep(p) - blep(q); p += dp; if (p >= 1) p -= 1; return v; } : () => { const v = 1 - 4 * Math.abs(p - 0.5); p += dp; if (p >= 1) p -= 1; return v; };
    if (o.f1 || o.fm || o.ff) fn.block = (s, d) => { const k = clamp(s / d, 0, 1); dp = Math.min(0.45, (o.ff ? o.ff(k) : o.f1 ? o.f * Math.pow(o.f1 / o.f, k) : o.f) * (o.fm ? o.fm(s) : 1) / sr); };
    return this.write(t, dur, amp, o, fn);
  };
  // something struck once: list of [frequency, strength, seconds to silence]
  S.modes = function (t, amp, list, k) {
    const sr = this.sr, x = this.x, N = this.n, i0 = Math.round(t * sr); k = k || 1;
    for (const [f0, a, d] of list) { const f = f0 * k; if (f > sr * 0.44) continue; const w = TAU * f / sr, r = Math.exp(-6.9 / (d * sr)), c = 2 * r * Math.cos(w), r2 = r * r, m = Math.round(d * 1.25 * sr); let y1 = 0, y2 = -Math.sin(w) / r * a * amp; for (let i = 0; i < m; i++) { let p = i0 + i; if (p >= N) { if (!this.loop) break; p %= N; } x[p] += y1; const y = c * y1 - r2 * y2; y2 = y1; y1 = y; } }
    return this;
  };
  // resonances driven by a train of small pushes: creaks, rattles, bells with a hammer. ex: Float32Array
  S.drive = function (ex, amp, list) { const sr = this.sr, x = this.x; for (const [f, a, d] of list) { if (f > sr * 0.44) continue; const w = TAU * f / sr, r = Math.exp(-6.9 / (d * sr)), c = 2 * r * Math.cos(w), r2 = r * r, g = Math.sin(w) * a * amp; let y1 = 0, y2 = 0; for (let i = 0; i < this.n; i++) { const y = g * ex[i] + c * y1 - r2 * y2; y2 = y1; y1 = y; x[i] += y; } } return this; };
  S.train = function (t, dur, rate, jit, amp) { const ex = new Float32Array(this.n); let u = 0; while (u < dur) { const k = u / dur, i = Math.round((t + u) * this.sr); if (i < this.n) ex[i] += (amp ? amp(k) : 1) * (1 - jit * 0.6 * this.r()); u += (1 + (this.r() - 0.5) * 2 * jit) / Math.max(1, rate(k)); } return ex; };
  S.part = function () { return new Snd(this.sr, this.len, this.seed + 31, this.loop); };
  S.mix = function (p, amp) { const n = Math.min(this.n, p.n); for (let i = 0; i < n; i++) this.x[i] += p.x[i] * amp; return this; };
  S.filt = function (type, f, q) { const fl = svf(this.sr, type, f, q), x = this.x; if (this.loop) for (let i = Math.max(0, this.n - 6000); i < this.n; i++) fl(x[i]); for (let i = 0; i < this.n; i++) x[i] = fl(x[i]); return this; };
  S.sat = function (k) { for (let i = 0; i < this.n; i++) this.x[i] = Math.tanh(this.x[i] * k); return this; };
  S.gate = function (t, rel) { const i0 = Math.round(t * this.sr), k = Math.exp(-6.9 / (rel * this.sr)); let g = 1; for (let i = i0; i < this.n; i++) { this.x[i] *= g; g *= k; } return this; };
  S.shape = function (f) { for (let i = 0; i < this.n; i++) this.x[i] *= f(i / this.sr, this.len); return this; };
  // run faster or slower along the way (motors spinning up)
  S.warp = function (rate) { const y = new Float32Array(this.n), x = this.x; let p = 0; for (let i = 0; i < this.n; i++) { const j = p | 0; if (j >= this.n - 1) break; y[i] = x[j] + (x[j + 1] - x[j]) * (p - j); p += rate(i / this.n); } this.x = y; return this; };
  S.finish = function (peak) {
    let x = this.x; const sr = this.sr, n = this.n; let m = 0;
    if (this.loop) { let s = 0; for (let i = 0; i < n; i++) s += x[i]; s /= n; for (let i = 0; i < n; i++) x[i] -= s; }
    else { const k = Math.exp(-TAU * 22 / sr); let px = 0, y = 0; for (let i = 0; i < n; i++) { y = k * (y + x[i] - px); px = x[i]; x[i] = y; } }
    if (!this.loop) { const a = Math.min(n >> 2, Math.round(sr * 0.0005)); for (let i = 0; i < a; i++) x[i] *= i / a; }
    for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); if (a > m) m = a; } if (!(m > 1e-9)) return x;
    const g = peak / m; for (let i = 0; i < n; i++) x[i] *= g; if (this.loop) return x;
    let e = n - 1; while (e > 64 && Math.abs(x[e]) < 0.0012 * peak) e--; e = Math.min(n, e + Math.round(sr * 0.004)); x = x.slice(0, e);
    const b = Math.min(e >> 1, Math.round(sr * 0.012)); for (let i = 0; i < b; i++) x[e - 1 - i] *= i / b; return x;
  };

  /* ---------- building blocks ---------- */
  const WOOD = [[190, 1, 0.13], [335, 0.7, 0.1], [560, 0.45, 0.07], [910, 0.28, 0.05], [1480, 0.12, 0.03]], METAL = [[420, 0.6, 0.35], [985, 0.8, 0.42], [1730, 0.7, 0.34], [2655, 0.5, 0.26], [4010, 0.34, 0.18], [6130, 0.18, 0.1]], LATCH = [[1250, 0.6, 0.03], [2480, 0.8, 0.028], [4150, 0.5, 0.018], [6200, 0.3, 0.012]], CHINA = [[1480, 1, 0.09], [2710, 0.7, 0.07], [4230, 0.45, 0.05], [6900, 0.2, 0.03]], GLASS = [[2150, 1, 0.3], [3420, 0.55, 0.22], [5680, 0.4, 0.15], [8300, 0.2, 0.09]], BELL = [[1, 1, 1], [2.01, 0.55, 0.62], [2.74, 0.5, 0.48], [3.76, 0.36, 0.34], [5.18, 0.25, 0.22], [6.9, 0.14, 0.14]];
  const bell = (f, d, bright) => BELL.map(([k, a, t]) => [f * k, k > 1 ? a * (bright == null ? 1 : bright) : a, d * t]);
  const thud = (s, t, a, f, d) => s.tone(t, d * 1.2, a, { f: f * 1.35, f1: f * 0.8, a: 0.003, d });
  const tap = (s, t, a, f, d) => s.noise(t, d * 1.2, a, { type: 'bp', f, q: 0.8, a: 0.0006, d });
  const latch = (s, t, a, k) => { s.modes(t, a, LATCH, k || 1); s.modes(t + 0.028, a * 0.7, LATCH, (k || 1) * 0.86); thud(s, t, a * 0.6, 160, 0.03); };
  // stick and slip in a hinge: pushes at r0 -> r1 -> r2 per second through a few resonances
  const creak = (s, t, dur, amp, r, list, jit) => { const q = s.part(); q.drive(q.train(t, dur, (k) => (k < 0.5 ? r[0] + (r[1] - r[0]) * k * 2 : r[1] + (r[2] - r[1]) * (k * 2 - 1)), jit || 0.18, (k) => Math.pow(Math.sin(PI * clamp(k * 0.94 + 0.03, 0, 1)), 0.7) * (0.55 + 0.45 * Math.sin(k * 9 + 1))), 1, list); s.mix(q, amp); };
  const rattle = (s, t, dur, n, amp, lo, hi, d) => { for (let i = 0; i < n; i++) { const u = Math.pow(s.r(), 1.3), f = s.rnd(lo, hi); s.modes(t + u * dur, amp * (1 - u * 0.75) * s.rnd(0.3, 1), [[f, 1, d], [f * 1.47, 0.6, d * 0.7], [f * 2.3, 0.35, d * 0.5]]); } };
  const bubbles = (s, t, dur, rate, amp, lo, hi) => { const n = Math.round(dur * rate); for (let i = 0; i < n; i++) { const f = lo * Math.pow(hi / lo, s.r()), d = clamp(14 / f, 0.008, 0.06) * s.rnd(0.8, 1.6); s.tone(t + s.r() * (s.loop ? dur : Math.max(0, dur - d)), d, amp * s.rnd(0.2, 1), { f, f1: f * s.rnd(1.05, 1.5), a: d * 0.15, d: d * 0.9 }); } };
  const crackle = (s, t, dur, n, amp, lo, hi, w) => { for (let i = 0; i < n; i++) { const k = s.r(), f = s.rnd(lo, hi); s.noise(t + k * dur, s.rnd(0.004, 0.016), amp * s.rnd(0.25, 1) * (w ? w(k) : 1), { type: 'bp', f, q: 1.4, a: 0.0008, d: 0.012 }); } };

  /* ---------- the sounds: def(name, seconds, peak level, how many variants, draw(s, o, v)) ---------- */
  const DEF = {}, def = (name, sec, peak, vars, draw, x) => { DEF[name] = Object.assign({ sec, peak, vars, draw }, x); };
  const FLOOR = {
    vinyl: (s, a, t) => { thud(s, t, a * 0.42, 118, 0.055); s.noise(t, 0.06, a * 0.6, { type: 'bp', f: 430, q: 0.7, a: 0.002, d: 0.05 }); s.modes(t, a * 0.16, [[265, 1, 0.05], [610, 0.6, 0.03]]); tap(s, t + 0.002, a * 0.3, 1450, 0.018); },
    marble: (s, a, t) => { thud(s, t, a * 0.5, 120, 0.05); s.modes(t, a * 0.3, [[690, 0.6, 0.04], [1580, 1, 0.03], [2640, 0.7, 0.022], [4300, 0.3, 0.014]]); tap(s, t, a * 0.22, 2300, 0.016); },
    wood: (s, a, t) => { thud(s, t, a * 0.3, 115, 0.06); s.modes(t, a * 0.6, [[148, 0.8, 0.12], [262, 1, 0.1], [468, 0.7, 0.07], [860, 0.35, 0.04]]); tap(s, t, a * 0.28, 1350, 0.018); },
    tile: (s, a, t) => { thud(s, t, a * 0.6, 112, 0.05); s.modes(t, a * 0.24, [[540, 0.7, 0.035], [1240, 1, 0.026], [2180, 0.6, 0.018]]); tap(s, t, a * 0.2, 1900, 0.018); },
    gym: (s, a, t) => { thud(s, t, a * 0.4, 96, 0.1); s.modes(t, a * 0.6, [[122, 0.9, 0.18], [214, 1, 0.13], [378, 0.6, 0.09]]); s.noise(t, 0.04, a * 0.4, { type: 'bp', f: 900, q: 0.7, d: 0.035 }); },
    concrete: (s, a, t) => { thud(s, t, a * 0.7, 96, 0.05); s.noise(t, 0.06, a * 0.3, { type: 'bp', f: 780, q: 0.6, a: 0.001, d: 0.05 }); crackle(s, t + 0.01, 0.09, 5, a * 0.2, 2200, 4600); },
    grass: (s, a, t) => { s.noise(t, 0.12, a * 0.35, { type: 'bp', f: 420, q: 0.6, a: 0.012, d: 0.12 }); crackle(s, t, 0.13, 16, a * 0.4, 1500, 5200, (k) => 1 - k * 0.5); },
    paving: (s, a, t) => { thud(s, t, a * 0.6, 104, 0.05); s.modes(t, a * 0.14, [[880, 1, 0.024], [1720, 0.7, 0.018]]); s.noise(t, 0.05, a * 0.24, { type: 'bp', f: 1100, q: 0.6, a: 0.001, d: 0.045 }); crackle(s, t + 0.008, 0.1, 8, a * 0.22, 2600, 6000); },
    metal: (s, a, t) => { thud(s, t, a * 0.6, 92, 0.08); s.modes(t, a * 0.35, [[310, 1, 0.22], [742, 0.7, 0.18], [1290, 0.4, 0.12]]); },
  };
  FLOOR.lab = FLOOR.vinyl;
  const floorOf = (o) => (FLOOR[o.floor] ? o.floor : 'vinyl');
  def('step', 0.32, 0.8, 5, (s, o, v) => { const fl = FLOOR[floorOf(o)], g = s.rnd(0.066, 0.092); fl(s, 1, 0); const q = s.part(); fl(q, 0.5, g); q.filt('hp', 150); s.mix(q, 1); if (o.floor === 'gym' && v === 4) s.tone(0.03, 0.09, 0.1, { f: 1500, f1: 2250, fm: (t) => 1 + 0.02 * Math.sin(t * 900), a: 0.012, env: (k) => Math.sin(PI * k) }); });
  def('land', 0.5, 0.85, 2, (s, o) => { const fl = FLOOR[floorOf(o)]; fl(s, 0.8, 0); fl(s, 0.6, 0.024); thud(s, 0, 0.7, 92, 0.14); s.noise(0, 0.09, 0.5, { type: 'bp', f: 480, q: 0.6, a: 0.002, d: 0.08 }); s.noise(0.02, 0.2, 0.14, { type: 'bp', f: 1100, q: 0.6, a: 0.03, d: 0.18 }); });
  // somebody joins or leaves (js/mod/friends.js): a soft pop and two small notes, up or down
  [['friend_in', 1], ['friend_out', -1]].forEach(([name, up]) => def(name, 0.5, 0.4, 1, (s) => { s.tone(0, 0.09, 0.8, { f: 240, f1: 240 * (up > 0 ? 2.4 : 0.55), a: 0.004, d: 0.08 }); s.modes(0.07, 0.3, [[up > 0 ? 660 : 880, 1, 0.22]]); s.modes(0.17, 0.3, [[up > 0 ? 880 : 660, 1, 0.3]]); }));
  def('pick', 0.16, 0.5, 4, (s) => { s.noise(0, 0.09, 0.6, { type: 'bp', f: s.rnd(1500, 2300), q: 0.7, a: 0.014, d: 0.07 }); tap(s, 0.03, 0.5, 2700, 0.012); thud(s, 0.03, 0.35, 210, 0.03); });
  def('throw', 0.3, 0.55, 3, (s) => { s.noise(0, 0.26, 1, { type: 'bp', q: 1.5, ff: (k) => 420 + 1100 * Math.sin(PI * Math.pow(k, 0.7)), env: (k) => Math.pow(Math.sin(PI * Math.pow(k, 0.8)), 1.6) }); });
  def('whoosh', 0.62, 0.6, 2, (s) => { s.noise(0, 0.6, 1, { type: 'bp', q: 1.1, ff: (k) => 240 + 760 * Math.sin(PI * Math.pow(k, 0.8)), env: (k) => Math.pow(Math.sin(PI * k), 1.8) }); s.noise(0.05, 0.5, 0.15, { type: 'hp', f: 3500, env: (k) => Math.pow(Math.sin(PI * k), 3) }); });
  def('swish', 0.4, 0.55, 3, (s) => { s.noise(0, 0.36, 0.8, { type: 'bp', q: 0.9, ff: (k) => 5200 - 2600 * k, env: (k) => Math.pow(Math.sin(PI * Math.pow(k, 0.55)), 1.5) }); crackle(s, 0.03, 0.26, 20, 0.5, 2600, 6500, (k) => 1 - k * 0.6); });
  def('drop', 0.32, 0.8, 3, (s) => { thud(s, 0, 0.7, 108, 0.09); s.modes(0, 0.7, WOOD, s.rnd(0.85, 1)); s.noise(0, 0.06, 0.45, { type: 'bp', f: 800, q: 0.6, d: 0.05 }); const g = s.rnd(0.09, 0.12); thud(s, g, 0.3, 110, 0.06); s.modes(g, 0.16, WOOD, 0.95); });
  const KNOCK = { wood: [WOOD, 1], glass: [[[330, 0.7, 0.07], [810, 1, 0.1], [1620, 0.6, 0.09], [2700, 0.25, 0.05]], 1], metal: [[[118, 1, 0.3], [236, 0.8, 0.34], [402, 0.6, 0.26], [655, 0.45, 0.2], [1130, 0.25, 0.12]], 1] };
  const doorMat = (l) => (/glass|exit|fire/.test(l || '') ? 'glass' : /blast|mesh|steel|metal/.test(l || '') ? 'metal' : 'wood');
  def('knock', 1, 0.8, 3, (s, o) => { const [m, k] = KNOCK[doorMat(o.look)], one = (t, a) => { s.modes(t, a, m, k * s.rnd(0.97, 1.03)); thud(s, t, a * 0.7, 140, 0.05); tap(s, t, a * 0.3, 1700, 0.01); }; if (o.n === 1) { one(0, 1); return; } if (o.n === 2) { one(0.135, 0.92); one(0.335, 1); return; } /* n 2: in time with the hand of js/mod/hands.js */ one(0, 0.92); one(s.rnd(0.165, 0.18), 1); one(s.rnd(0.345, 0.365), 0.85); });
  const lookOf = (l) => ({ wc: 'white', star: 'wood', exit: 'fire', steel: 'fire' }[l] || (/^(white|wood|fire|glass|blast|mesh|barn)$/.test(l || '') ? l : 'wood'));
  const HINGE = [[430, 0.5, 0.03], [820, 0.9, 0.026], [1360, 1, 0.022], [2150, 0.6, 0.016], [3300, 0.25, 0.01]], DEEP = [[74, 1, 0.5], [131, 0.9, 0.55], [224, 0.7, 0.42], [391, 0.5, 0.33], [702, 0.3, 0.22], [1210, 0.16, 0.12]];
  const air = (s, t, d, a, f) => s.noise(t, d, a, { type: 'lp', f, env: (k) => Math.pow(Math.sin(PI * k), 1.5) });
  const DOOR = {
    white: (s) => { latch(s, 0, 0.8, 1.05); creak(s, 0.1, 0.42, 0.34, [55, 105, 62], HINGE); air(s, 0.05, 0.5, 0.1, 500); },
    wood: (s) => { latch(s, 0, 0.9, 0.85); s.modes(0.01, 0.3, WOOD, 0.8); creak(s, 0.1, 0.46, 0.45, [38, 76, 44], HINGE.map(([f, a, d]) => [f * 0.8, a, d * 1.2])); air(s, 0.05, 0.5, 0.12, 420); },
    barn: (s) => { s.modes(0, 0.7, METAL, 0.8); s.modes(0.02, 0.6, WOOD, 0.62); creak(s, 0.1, 0.52, 0.7, [24, 52, 30], HINGE.map(([f, a, d]) => [f * 0.62, a, d * 1.5])); air(s, 0.05, 0.55, 0.16, 350); },
    fire: (s) => { s.modes(0, 0.7, [[172, 1, 0.16], [388, 0.8, 0.14], [905, 0.6, 0.09], [1980, 0.4, 0.05]]); latch(s, 0.012, 0.6, 0.72); thud(s, 0, 0.9, 82, 0.11); air(s, 0.04, 0.62, 0.34, 330); s.noise(0.12, 0.45, 0.035, { type: 'bp', f: 2300, q: 0.8, env: (k) => Math.sin(PI * k) }); },
    glass: (s) => { latch(s, 0, 0.6, 1.2); s.modes(0.02, 0.22, [[290, 1, 0.12], [1080, 0.6, 0.1], [2340, 0.45, 0.08], [3910, 0.2, 0.05]]); s.modes(0.06, 0.1, [[1080, 0.6, 0.1], [2340, 0.45, 0.08]]); air(s, 0.04, 0.5, 0.2, 650); },
    blast: (s) => { s.modes(0, 1, DEEP, 1.5); s.modes(0.13, 0.7, METAL, 0.55); thud(s, 0, 0.8, 58, 0.2); creak(s, 0.24, 1.45, 2.1, [13, 27, 9], DEEP, 0.34); s.noise(0.2, 1.6, 0.32, { type: 'lp', f: 130, env: (k) => Math.sin(PI * k) }); s.noise(0.2, 1.5, 0.05, { type: 'bp', f: 640, q: 1.2, env: (k) => Math.sin(PI * k) * (0.6 + 0.4 * Math.sin(k * 40)) }); s.modes(1.76, 0.45, DEEP, 1.2); },
    mesh: (s) => { s.modes(0, 0.7, METAL, 0.9); rattle(s, 0.02, 0.6, 30, 0.42, 900, 3600, 0.07); creak(s, 0.1, 0.4, 0.2, [42, 70, 50], HINGE); thud(s, 0, 0.4, 120, 0.06); },
  };
  const SLAM = {
    white: (s, t) => { thud(s, t, 0.65, 108, 0.09); s.modes(t, 0.95, WOOD, 0.86); tap(s, t, 0.3, 900, 0.03); latch(s, t + 0.012, 0.6, 1.05); air(s, 0.02, t, 0.12, 460); },
    wood: (s, t) => { thud(s, t, 0.7, 96, 0.11); s.modes(t, 1.2, WOOD, 0.74); tap(s, t, 0.35, 760, 0.035); latch(s, t + 0.014, 0.6, 0.85); air(s, 0.02, t, 0.14, 400); creak(s, 0.03, 0.3, 0.16, [58, 44, 30], HINGE); },
    barn: (s, t) => { thud(s, t, 0.8, 84, 0.13); s.modes(t, 1.3, WOOD, 0.62); tap(s, t, 0.35, 620, 0.04); s.modes(t + 0.02, 0.35, METAL, 0.8); creak(s, 0.02, 0.4, 0.4, [40, 34, 22], HINGE.map(([f, a, d]) => [f * 0.62, a, d * 1.5])); },
    fire: (s, t) => { thud(s, t, 0.9, 76, 0.18); s.modes(t, 0.9, [[142, 1, 0.24], [268, 0.9, 0.2], [560, 0.6, 0.12], [1240, 0.35, 0.06]]); tap(s, t, 0.4, 700, 0.04); latch(s, t + 0.02, 0.6, 0.7); air(s, 0.02, t, 0.32, 320); },
    glass: (s, t) => { thud(s, t, 0.6, 110, 0.09); s.modes(t, 0.55, [[290, 1, 0.14], [1080, 0.6, 0.12], [2340, 0.4, 0.09], [3910, 0.2, 0.05]]); latch(s, t + 0.01, 0.4, 1.2); air(s, 0.02, t, 0.18, 600); },
    blast: (s, t) => { creak(s, 0.02, t - 0.1, 1.6, [9, 25, 12], DEEP, 0.34); s.noise(0.05, t, 0.26, { type: 'lp', f: 130, env: (k) => Math.sin(PI * k) }); thud(s, t, 1.6, 58, 0.45); s.modes(t, 2.6, DEEP); tap(s, t, 0.5, 500, 0.06); s.modes(t + 0.26, 0.9, METAL, 0.5); },
    mesh: (s, t) => { thud(s, t, 0.5, 100, 0.08); s.modes(t, 0.9, METAL, 0.85); rattle(s, t, 0.42, 30, 0.5, 900, 3800, 0.08); },
  };
  def('door', (o) => (lookOf(o.look) === 'blast' ? 2.6 : 0.95), 0.62, 2, (s, o) => DOOR[lookOf(o.look)](s));
  def('doorclose', (o) => (lookOf(o.look) === 'blast' ? 3 : 1.1), 0.85, 2, (s, o) => SLAM[lookOf(o.look)](s, lookOf(o.look) === 'blast' ? 1.66 : 0.47));
  def('sit', 0.5, 0.6, 3, (s) => { s.noise(0, 0.2, 0.7, { type: 'lp', f: 700, a: 0.03, d: 0.2 }); s.noise(0.02, 0.22, 0.12, { type: 'bp', f: 2100, q: 0.7, a: 0.05, d: 0.18 }); thud(s, 0.05, 0.5, 105, 0.08); creak(s, 0.1, 0.24, 0.35, [48, 34, 26], HINGE.map(([f, a, d]) => [f * 0.75, a, d])); });
  def('click', 0.06, 0.45, 3, (s) => { const k = s.rnd(0.95, 1.05); s.modes(0, 0.8, [[1750, 1, 0.012], [3300, 0.8, 0.009], [5600, 0.4, 0.006]], k); s.modes(0.014, 0.4, [[2100, 1, 0.012], [3900, 0.7, 0.008]], k); tap(s, 0, 0.3, 3000, 0.005); });
  def('switch', 0.12, 0.55, 3, (s) => { const k = s.rnd(0.95, 1.05); s.modes(0, 0.7, [[720, 0.8, 0.026], [1530, 1, 0.018], [3150, 0.6, 0.011]], k); thud(s, 0, 0.4, 230, 0.02); s.modes(0.026, 0.9, [[930, 0.8, 0.022], [2050, 1, 0.014], [4200, 0.5, 0.008]], k); });
  def('punch', 0.22, 0.75, 3, (s) => { thud(s, 0, 0.9, s.rnd(95, 125), 0.07); s.noise(0, 0.08, 0.6, { type: 'bp', f: 900, q: 0.6, a: 0.001, d: 0.05 }); tap(s, 0, 0.35, 1900, 0.012); });
  def('siren', 1.6, 0.4, 1, (s) => { s.tone(0, 0.8, 0.7, { f: 420, f1: 860, wave: 'saw', a: 0.05, rel: 0.05 }); s.tone(0.8, 0.8, 0.7, { f: 860, f1: 420, wave: 'saw', a: 0.05, rel: 0.1 }); s.filt('lp', 2200, 0.8); });
  def('boom', 5, 0.88, 1, (s) => { s.tone(0, 2.2, 0.9, { f: 72, f1: 24, a: 0.004, d: 1.9 }); s.noise(0, 4.8, 0.9, { type: 'lp', ff: (k) => 1800 * Math.exp(-k * 5) + 90, a: 0.006, d: 3.6 }); s.noise(0.5, 4, 0.35, { type: 'lp', f: 160, a: 0.4, d: 3 }); crackle(s, 0.6, 3.6, 40, 0.25, 300, 1800); });
  def('crackle', 0.4, 0.4, 5, (s) => { crackle(s, 0, 0.36, 9, 0.9, 900, 5200); s.noise(0, 0.36, 0.1, { type: 'bp', f: 420, q: 0.5, a: 0.05, d: 0.25 }); });
  def('crumble', 0.6, 0.4, 2, (s) => { crackle(s, 0, 0.5, 26, 0.8, 500, 2600); s.noise(0, 0.5, 0.4, { type: 'lp', f: 700, q: 0.5, a: 0.02, d: 0.4 }); });
  def('tick', 0.06, 0.4, 2, (s, o, v) => { s.modes(0, 1, [[2350, 1, 0.018], [3900, 0.7, 0.013], [6500, 0.3, 0.008]], v ? 0.88 : 1); tap(s, 0, 0.2, 4000, 0.004); });
  def('beep', (o) => o.len || 0.14, 0.3, 1, (s, o) => { const f = o.f || 1000; s.tone(0, s.len, 1, { f, a: 0.006, rel: 0.012 }); s.tone(0, s.len, 0.12, { f: f * 3, a: 0.006, rel: 0.012 }); });
  def('blip', (o) => o.len || 0.09, 0.32, 1, (s, o) => { const f = o.f || 660; s.tone(0, s.len, 1, { f, f1: f * 1.5, a: 0.005, env: (k) => Math.pow(Math.sin(PI * Math.min(1, k * 0.98 + 0.01)), 0.6), wave: 'tri' }); });
  def('ding', 1.9, 0.5, 1, (s, o) => { s.modes(0, 1, bell(o.f || 1318, 1.5, 0.5)); s.tone(0, 1.2, 0.3, { f: (o.f || 1318) * 1.003, a: 0.002, d: 1.1 }); });
  def('bell', (o) => (o.len || 2.5) + 0.8, 0.62, 1, (s) => { const on = s.len - 0.8, ex = s.train(0.01, on, () => 23, 0.05, (k) => Math.min(1, 0.6 + k * 8)); s.drive(ex, 1, bell(742, 0.95, 1.15)); s.drive(ex, 0.55, bell(1163, 0.6, 1)); s.drive(ex, 0.35, [[3100, 1, 0.012], [5200, 0.7, 0.008]]); s.tone(0, on, 0.05, { f: 100, wave: 'saw', a: 0.01, rel: 0.02 }); });
  const stream = (s, body) => { s.bed(0.5, { type: 'bp', f: 950 * body, q: 0.45 }); s.bed(0.16, { type: 'bp', f: 3600, q: 0.5, am: (k) => 0.8 + 0.2 * Math.sin(TAU * k * 3) }); bubbles(s, 0, s.len, 70, 0.55, 380 * body, 2300); };
  const inOut = (a, b) => (t, d) => Math.min(1, t / a, (d - t) / b) || 0;
  def('water', (o) => o.len || 1.3, 0.5, 2, (s) => { stream(s, 1); s.shape(inOut(0.12, 0.35)); }, { loop: 3.2, lpeak: 0.42, ldraw: (s) => stream(s, 1) });
  def('flush', 4.6, 0.62, 1, (s) => { thud(s, 0, 0.6, 140, 0.05); s.modes(0, 0.4, METAL, 1.2); s.noise(0.04, 4.4, 1, { type: 'bp', q: 0.5, ff: (k) => 480 + 560 * Math.sin(PI * Math.min(1, k * 1.7)), env: (k) => (k < 0.07 ? k / 0.07 : k < 0.45 ? 1 : Math.exp(-(k - 0.45) * 9)) }); s.noise(0.1, 4.3, 0.4, { type: 'lp', f: 260, env: (k) => Math.pow(Math.sin(PI * Math.min(1, k * 1.5)), 2) }); bubbles(s, 0.2, 2.2, 45, 0.5, 220, 1100); bubbles(s, 1.9, 1.1, 26, 0.9, 110, 420); s.noise(1.6, 2.9, 0.13, { type: 'bp', f: 3900, q: 0.8, env: (k) => Math.min(1, k * 4) * (1 - k) }); });
  def('paper', 0.42, 0.42, 4, (s) => { for (let i = 0; i < 4; i++) s.noise(i * 0.075 + s.r() * 0.03, s.rnd(0.06, 0.13), s.rnd(0.35, 0.8), { type: 'bp', f: s.rnd(2600, 5200), q: 0.7, a: 0.015, d: 0.11 }); crackle(s, 0, 0.34, 24, 0.9, 2200, 7000); });
  def('page', 0.42, 0.42, 3, (s) => { s.noise(0, 0.3, 0.8, { type: 'bp', q: 0.9, ff: (k) => 2100 + 3600 * k, env: (k) => Math.pow(Math.sin(PI * Math.pow(k, 0.8)), 1.3) * (0.7 + 0.3 * Math.sin(k * 60)) }); s.noise(0.25, 0.09, 1, { type: 'bp', f: 1300, q: 0.7, a: 0.003, d: 0.07 }); crackle(s, 0.05, 0.24, 12, 0.5, 3000, 7000); });
  def('typing', 0.75, 0.42, 4, (s) => { let t = 0.005; for (let i = 0; i < 6; i++) { const k = s.rnd(0.85, 1.15), a = s.rnd(0.6, 1); s.modes(t, a * 0.5, [[1450, 1, 0.014], [2900, 0.8, 0.01], [4700, 0.4, 0.007]], k); thud(s, t, a * 0.4, 260 * k, 0.022); tap(s, t, a * 0.3, 3400, 0.008); s.modes(t + 0.055, a * 0.18, [[1900, 1, 0.01], [3600, 0.7, 0.007]], k); t += s.rnd(0.085, 0.15); } });
  def('chalk', 0.52, 0.42, 3, (s) => { [[0, 0.17], [0.23, 0.2]].forEach(([t, d]) => { tap(s, t, 0.7, 1900, 0.012); s.modes(t, 0.35, [[1350, 1, 0.02], [2500, 0.6, 0.015]]); s.noise(t + 0.008, d, 0.55, { type: 'bp', q: 1.3, ff: (k) => 3000 + 900 * Math.sin(k * PI), env: (k) => Math.pow(Math.sin(PI * Math.min(1, k + 0.02)), 0.5) * (0.65 + 0.35 * Math.sin(k * d * 700)) }); }); });
  def('glass', 1.1, 0.75, 3, (s) => { s.noise(0, 0.2, 0.9, { type: 'hp', f: 2300, a: 0.0008, d: 0.13 }); thud(s, 0, 0.4, 170, 0.04); s.modes(0, 0.5, GLASS, s.rnd(0.9, 1.1)); for (let i = 0; i < 34; i++) { const u = Math.pow(s.r(), 1.9) * 0.72, f = s.rnd(1900, 8200), d = s.rnd(0.05, 0.26); s.modes(u, s.rnd(0.12, 0.42) * (1 - u), [[f, 1, d], [f * 1.63, 0.5, d * 0.6]]); } });
  def('clink', 0.42, 0.6, 3, (s) => { const k = s.rnd(0.94, 1.06); s.modes(0, 0.8, GLASS, k); tap(s, 0, 0.25, 4200, 0.006); thud(s, 0, 0.2, 320, 0.02); s.modes(0.075, 0.22, GLASS, k * 1.01); }, { inner: true });
  def('china', 0.3, 0.65, 3, (s) => { const k = s.rnd(0.94, 1.06); s.modes(0, 0.9, CHINA, k); thud(s, 0, 0.35, 260, 0.025); tap(s, 0, 0.25, 3200, 0.006); s.modes(0.09, 0.35, CHINA, k * 1.02); s.modes(0.15, 0.16, CHINA, k); }, { inner: true });
  def('metal', 0.62, 0.65, 3, (s) => { const k = s.rnd(0.95, 1.06); s.modes(0, 0.8, METAL, k); tap(s, 0, 0.35, 2600, 0.01); thud(s, 0, 0.3, 190, 0.04); const g = s.rnd(0.09, 0.13); s.modes(g, 0.2, METAL, k * 1.01); }, {});
  def('wood', 0.3, 0.75, 3, (s) => { const k = s.rnd(1.25, 1.45); s.modes(0, 1, WOOD, k); s.modes(0, 0.35, [[1120, 1, 0.045], [1890, 0.6, 0.03]]); tap(s, 0, 0.5, 1900, 0.01); s.modes(s.rnd(0.07, 0.1), 0.25, WOOD, k * 1.04); });
  def('furniture', 0.45, 0.8, 3, (s) => { const k = s.rnd(0.72, 0.84); thud(s, 0, 0.5, 100, 0.1); s.modes(0, 1.1, WOOD, k * 1.1); s.modes(0.004, 0.12, METAL, 0.8); tap(s, 0, 0.3, 1200, 0.016); s.modes(s.rnd(0.1, 0.14), 0.35, WOOD, k * 1.05); }, { inner: true });
  def('plastic', 0.24, 0.65, 3, (s) => { const k = s.rnd(0.93, 1.07), m = [[640, 0.8, 0.045], [1220, 1, 0.034], [2140, 0.6, 0.022], [3600, 0.25, 0.012]]; s.modes(0, 0.9, m, k); tap(s, 0, 0.35, 2100, 0.009); thud(s, 0, 0.35, 210, 0.03); s.modes(s.rnd(0.06, 0.09), 0.3, m, k * 1.03); });
  def('soft', 0.26, 0.6, 3, (s) => { thud(s, 0, 0.45, 110, 0.08); s.noise(0, 0.16, 0.8, { type: 'bp', f: 330, q: 0.6, a: 0.004, d: 0.11 }); s.noise(0.01, 0.12, 0.16, { type: 'bp', f: 1700, q: 0.7, a: 0.012, d: 0.1 }); }, { inner: true });
  def('book', 0.24, 0.7, 3, (s) => { thud(s, 0, 0.8, 118, 0.06); s.noise(0, 0.07, 0.6, { type: 'bp', f: 900, q: 0.6, a: 0.0008, d: 0.05 }); s.noise(0.012, 0.12, 0.14, { type: 'bp', f: 3300, q: 0.7, a: 0.01, d: 0.1 }); s.modes(0, 0.3, WOOD, 0.9); }, { inner: true });
  const BALL = {
    basket: (s) => { thud(s, 0, 0.65, 98, 0.12); s.modes(0, 0.5, [[196, 1, 0.12], [496, 0.6, 0.11], [905, 0.42, 0.12], [1330, 0.24, 0.09]]); s.noise(0, 0.03, 0.6, { type: 'bp', f: 1100, q: 0.7, a: 0.0008, d: 0.022 }); },
    foot: (s) => { thud(s, 0, 0.7, 116, 0.09); s.modes(0, 0.45, [[244, 1, 0.08], [610, 0.5, 0.06]]); s.noise(0, 0.03, 0.75, { type: 'bp', f: 850, q: 0.7, a: 0.0008, d: 0.025 }); },
    volley: (s) => { thud(s, 0, 0.75, 142, 0.075); s.modes(0, 0.4, [[285, 1, 0.07], [760, 0.4, 0.05]]); s.noise(0, 0.03, 0.5, { type: 'bp', f: 1300, q: 0.7, a: 0.0008, d: 0.02 }); },
    small: (s) => { thud(s, 0, 1, 168, 0.055); s.modes(0, 0.3, [[410, 1, 0.045], [980, 0.4, 0.03]]); s.noise(0, 0.025, 0.4, { type: 'bp', f: 1700, q: 0.7, a: 0.0006, d: 0.016 }); },
    ping: (s) => { s.modes(0, 1, [[1080, 1, 0.022], [1930, 0.6, 0.016], [4350, 0.3, 0.009]], s.rnd(0.96, 1.04)); tap(s, 0, 0.25, 5200, 0.004); },
  };
  const ballOf = (o) => (BALL[o.kind] ? o.kind : 'basket');
  def('ball', 0.26, 0.78, 3, (s, o) => BALL[ballOf(o)](s));
  // motors: whole numbers of turns fit into the loops
  const engine = (s) => { const f = 44, q = s.part(); [[1, 0.8], [2, 1], [3, 0.55], [4, 0.9], [6, 0.6], [8, 0.5], [12, 0.3]].forEach(([k, a], i) => q.tone(0, s.len, a, { f: f * k / 2, wave: i < 3 ? 'saw' : 'sine', a: 0, rel: 0, ph: i * 0.13 })); q.sat(0.6).filt('hp', 70).filt('lp', 1100, 0.7); s.mix(q, 0.8); s.bed(0.3, { type: 'bp', f: 480, q: 0.5, am: (k) => 0.55 + 0.45 * Math.sin(TAU * k * f / 2 * s.len) }); s.bed(0.04, { type: 'hp', f: 2600 }); };
  const drill = (s) => { const q = s.part(); q.tone(0, s.len, 0.5, { f: 210, wave: 'saw', a: 0, rel: 0 }).tone(0, s.len, 0.35, { f: 418, wave: 'square', a: 0, rel: 0 }).filt('lp', 2300, 0.8); s.mix(q, 0.8); s.tone(0, s.len, 0.22, { f: 1672, a: 0, rel: 0, wave: 'tri' }).tone(0, s.len, 0.1, { f: 2930, a: 0, rel: 0 }); s.bed(0.16, { type: 'bp', f: 3400, q: 0.6, am: (k) => 0.75 + 0.25 * Math.sin(TAU * k * 60 * s.len) }); };
  const saw = (s) => { const q = s.part(); q.tone(0, s.len, 0.5, { f: 124, wave: 'saw', a: 0, rel: 0 }).filt('lp', 1500, 0.7); s.mix(q, 0.7); s.tone(0, s.len, 0.3, { f: 992, a: 0, rel: 0, wave: 'tri' }).tone(0, s.len, 0.16, { f: 1984, a: 0, rel: 0 }); s.bed(0.42, { type: 'bp', f: 2700, q: 0.55, am: (k) => 0.62 + 0.38 * Math.sin(TAU * k * 32 * s.len) }); s.bed(0.1, { type: 'hp', f: 5200 }); };
  const spin = (a, b) => (k) => Math.min(1, 0.45 + k / a * 0.55, 0.5 + (1 - k) / b * 0.5);
  const motor = (name, sec, peak, fn, L, lp) => def(name, (o) => o.len || sec, peak, 1, (s) => { fn(s); s.warp(spin(0.15, 0.2)); s.shape(inOut(0.05, 0.22)); }, { loop: L, lpeak: lp, ldraw: fn });
  motor('engine', 1.6, 0.6, engine, 1, 0.55); motor('drill', 1.3, 0.5, drill, 1, 0.42); motor('saw', 1.5, 0.55, saw, 1, 0.45);
  const liftHum = (s) => { [[50, 0.4], [100, 0.8], [150, 0.4], [200, 0.6], [300, 0.35], [400, 0.22]].forEach(([f, a], i) => s.tone(0, s.len, a, { f, a: 0, rel: 0, ph: i * 0.17 })); s.bed(0.5, { type: 'bp', f: 360, q: 0.6 }); s.bed(0.1, { type: 'bp', f: 1500, q: 0.8 }); };
  def('lift', (o) => o.len || 2.8, 0.5, 1, (s) => { liftHum(s); s.warp(spin(0.18, 0.2)); s.shape(inOut(0.12, 0.3)); s.modes(0.01, 0.5, DEEP, 1.6); s.modes(s.len - 0.42, 0.35, DEEP, 1.7); }, { loop: 2, lpeak: 0.4, ldraw: liftHum });
  const spray = (s) => { s.bed(0.8, { type: 'bp', f: 5200, q: 0.5 }); s.bed(0.25, { type: 'bp', f: 2100, q: 0.7 }); };
  def('spray', (o) => o.len || 0.6, 0.42, 1, (s) => { spray(s); s.shape(inOut(0.02, 0.09)); tap(s, 0, 0.4, 1800, 0.01); }, { loop: 1.5, lpeak: 0.35, ldraw: spray });
  def('coin', 0.8, 0.5, 3, (s) => { const m = [[2480, 1, 0.3], [4120, 0.55, 0.24], [5170, 0.7, 0.26], [7850, 0.4, 0.16]], k = s.rnd(0.96, 1.05); s.modes(0, 0.8, m, k); s.modes(0.085, 0.65, m, k * 1.035); s.modes(0.19, 0.35, m, k * 0.98); s.modes(0.26, 0.2, m, k); s.modes(0.3, 0.3, [[610, 1, 0.05], [1340, 0.7, 0.04]]); });
  def('cork', 0.22, 0.75, 2, (s) => { s.tone(0, 0.07, 1, { f: 330, f1: 1050, a: 0.002, d: 0.075 }); s.noise(0.004, 0.14, 0.24, { type: 'bp', f: 1500, q: 0.6, a: 0.002, d: 0.11 }); thud(s, 0, 0.4, 150, 0.04); });
  def('crunch', 0.36, 0.6, 3, (s) => { s.noise(0, 0.09, 0.5, { type: 'bp', f: 1100, q: 0.7, a: 0.002, d: 0.07 }); crackle(s, 0, 0.13, 30, 1, 900, 4600, (k) => 1 - 0.5 * k); crackle(s, 0.16, 0.13, 18, 0.55, 700, 3200); thud(s, 0, 0.4, 170, 0.05); });
  def('plop', 0.5, 0.7, 3, (s) => { const f = s.rnd(150, 230); s.tone(0, 0.09, 1, { f: f * 1.5, f1: f * 0.75, a: 0.003, d: 0.09 }); s.tone(0.07, 0.12, 0.8, { f: f * 1.2, f1: f * 3.4, a: 0.006, d: 0.11 }); s.noise(0.06, 0.22, 0.22, { type: 'bp', f: 1700, q: 0.7, a: 0.004, d: 0.2 }); bubbles(s, 0.12, 0.28, 30, 0.35, 350, 1300); });
  // blasters, paint bombs and glass (js/mod/blasters.js, glass.js): toys, nothing like real shots
  def('pew', 0.3, 0.6, 3, (s) => { const f = s.rnd(1500, 1900); s.tone(0, 0.2, 1, { f, f1: f * 0.16, a: 0.002, d: 0.2 }); s.tone(0, 0.12, 0.4, { f: f * 1.5, f1: f * 0.3, a: 0.002, d: 0.12 }); s.noise(0, 0.05, 0.2, { type: 'bp', f: 2600, q: 0.8, a: 0.001, d: 0.05 }); });
  def('pip', 0.16, 0.5, 4, (s) => { const f = s.rnd(820, 1050); s.tone(0, 0.09, 1, { f, f1: f * 0.4, a: 0.002, d: 0.09 }); s.noise(0, 0.04, 0.35, { type: 'bp', f: 1500, q: 0.8, a: 0.001, d: 0.04 }); });
  def('thoop', 0.45, 0.75, 2, (s) => { s.tone(0, 0.26, 1, { f: 260, f1: 70, a: 0.004, d: 0.26 }); s.tone(0.02, 0.1, 0.5, { f: 420, f1: 900, a: 0.01, d: 0.1 }); s.noise(0, 0.2, 0.25, { type: 'lp', f: 900, a: 0.003, d: 0.18 }); });
  def('splat', 0.35, 0.6, 4, (s) => { s.noise(0, 0.14, 0.9, { type: 'lp', f: s.rnd(900, 1500), a: 0.002, d: 0.12 }); s.tone(0, 0.08, 0.6, { f: 240, f1: 90, a: 0.002, d: 0.08 }); bubbles(s, 0.04, 0.22, 60, 0.4, 300, 1500); });
  def('kaboom', 1.3, 0.85, 2, (s) => { s.tone(0, 0.5, 1, { f: 150, f1: 38, a: 0.003, d: 0.5 }); s.noise(0, 0.7, 0.7, { type: 'lp', f: 700, f1: 160, a: 0.003, d: 0.6 }); s.tone(0.1, 0.5, 0.25, { f: 300, f1: 900, a: 0.02, d: 0.45 }); bubbles(s, 0.25, 0.7, 40, 0.35, 250, 1200); });
  def('shatter', 1.1, 0.7, 3, (s) => { s.noise(0, 0.12, 0.8, { type: 'hp', f: 2500, a: 0.001, d: 0.1 }); for (let i = 0; i < 26; i++) { const f = s.rnd(2200, 7000); s.tone(0.01 + Math.pow(s.r(), 1.7) * 0.75, s.rnd(0.05, 0.16), s.rnd(0.1, 0.4), { f, a: 0.001, d: 0.12 }); } });
  def('gulp', 0.55, 0.6, 2, (s) => { s.tone(0, 0.11, 0.9, { f: 170, f1: 420, a: 0.02, env: (k) => Math.pow(Math.sin(PI * k), 0.8) }); s.tone(0.13, 0.13, 0.8, { f: 390, f1: 150, a: 0.02, env: (k) => Math.pow(Math.sin(PI * k), 0.8) }); bubbles(s, 0.02, 0.24, 40, 0.35, 260, 900); s.noise(0.09, 0.05, 0.25, { type: 'lp', f: 700, a: 0.004, d: 0.04 }); s.noise(0.3, 0.2, 0.05, { type: 'bp', f: 1300, q: 0.7, env: (k) => Math.sin(PI * k) }); });
  def('camera', 0.34, 0.5, 2, (s) => { s.modes(0, 0.7, LATCH, 0.8); tap(s, 0.002, 0.6, 2600, 0.014); s.noise(0.02, 0.1, 0.16, { type: 'bp', f: 4200, q: 1, a: 0.01, d: 0.1 }); s.modes(0.115, 0.6, LATCH, 0.95); tap(s, 0.117, 0.45, 3100, 0.012); s.tone(0.15, 0.14, 0.05, { f: 320, wave: 'saw', a: 0.02, env: (k) => Math.sin(PI * k) }); });
  def('buzzer', (o) => o.len || 1, 0.5, 1, (s, o) => { const f = o.f || 196; s.tone(0, s.len, 0.6, { f, wave: 'square', a: 0.008, rel: 0.04, pw: 0.42 }).tone(0, s.len, 0.5, { f: f * 1.262, wave: 'saw', a: 0.008, rel: 0.04 }).tone(0, s.len, 0.4, { f: f * 0.501, wave: 'saw', a: 0.008, rel: 0.04 }); s.filt('lp', 2700, 0.8); });
  def('cheer', 2.3, 0.55, 2, (s) => { const q = s.part(), shapeA = (k) => Math.min(1, k * 9) * Math.pow(1 - k, 0.8); for (let i = 0; i < 16; i++) { const f = s.rnd(170, 470), t = s.r() * 0.25, d = s.rnd(1.2, 2), p = s.r() * 6, up = s.rnd(1.1, 1.5); q.tone(t, d, s.rnd(0.3, 0.7), { f, wave: 'saw', fm: (x) => (1 + (up - 1) * Math.min(1, x * 3)) * (1 - 0.12 * x) * (1 + 0.018 * Math.sin(x * 34 + p) + 0.012 * Math.sin(x * 21 + p * 2)), env: shapeA }); } [[720, 3.5, 1], [1180, 4, 0.8], [2650, 4, 0.45]].forEach(([f, w, a]) => { const p = s.part(); p.x.set(q.x); p.filt('bp', f, w); s.mix(p, a); }); s.noise(0, 2.2, 0.55, { type: 'bp', f: 1500, q: 0.5, env: (k) => Math.min(1, k * 7) * Math.pow(1 - k, 1.1) }); for (let i = 0; i < 46; i++) { const u = s.r(); tap(s, 0.12 + u * 1.9, 0.5 * (1 - u * 0.75) * s.rnd(0.3, 1), s.rnd(1000, 1900), 0.018); } });
  def('whistle', (o) => o.len || 0.6, 0.38, 1, (s) => { const w = (a, f, r) => s.tone(0, s.len, a, { f, fm: (t) => 1 + 0.022 * Math.sin(TAU * 37 * t) + Math.min(0, (t - 0.03) * 2), env: (k) => Math.min(1, k * s.len / 0.018, (1 - k) * s.len / 0.04) * (0.72 + 0.28 * Math.sin(TAU * r * k * s.len)) }); w(1, 2480, 37); w(0.6, 2690, 37); s.noise(0, s.len, 0.05, { type: 'bp', f: 3000, q: 1, env: (k) => Math.min(1, k * 30, (1 - k) * 14) }); });
  const DRUM = {
    kick: (s) => { s.tone(0, 0.34, 1, { ff: (k) => 52 + 150 * Math.exp(-k * 13), f: 200, a: 0.001, d: 0.36 }); tap(s, 0, 0.9, 2100, 0.012); s.modes(0, 0.45, [[215, 1, 0.06], [390, 0.5, 0.04]]); },
    snare: (s) => { s.modes(0, 0.5, [[186, 1, 0.13], [331, 0.7, 0.09]]); s.noise(0, 0.24, 0.55, { type: 'hp', f: 1500, a: 0.0008, d: 0.19 }); tap(s, 0, 0.4, 1300, 0.012); },
    hat: (s) => { [3170, 4230, 5510, 6340, 8120].forEach((f) => s.tone(0, 0.09, 0.14, { f, wave: 'square', a: 0.0006, d: 0.07 })); s.noise(0, 0.09, 0.5, { type: 'hp', f: 6500, a: 0.0006, d: 0.065 }); s.filt('hp', 5000, 0.7); },
    tom: (s, o) => { const f = o.f || 118; s.tone(0, 0.42, 1, { f, ff: (k) => f * (1 + 0.45 * Math.exp(-k * 12)), a: 0.001, d: 0.38 }); s.modes(0, 0.25, [[f * 1.59, 1, 0.16], [f * 2.14, 0.6, 0.1]]); tap(s, 0, 0.2, 1500, 0.01); },
    cymbal: (s) => { for (let i = 0; i < 16; i++) { const f = 700 * Math.pow(1.19, i) * s.rnd(0.97, 1.03); s.modes(0, 0.1 + i * 0.006, [[f, 1, 1.9 - i * 0.07]]); } s.noise(0, 1.7, 0.42, { type: 'hp', f: 4200, a: 0.002, d: 1.3 }); s.noise(0, 0.12, 0.35, { type: 'bp', f: 2600, q: 0.6, a: 0.001, d: 0.1 }); },
  };
  const drumOf = (o) => (DRUM[o.kind] ? o.kind : 'snare');
  def('drum', (o) => ({ kick: 0.4, snare: 0.32, hat: 0.13, tom: 0.5, cymbal: 1.9 }[drumOf(o)]), (o) => ({ kick: 0.85, snare: 0.7, hat: 0.4, tom: 0.75, cymbal: 0.5 }[drumOf(o)]), 2, (s, o) => DRUM[drumOf(o)](s, o));
  def('explode', 0.8, 0.8, 2, (s) => { s.tone(0, 0.42, 0.9, { f: 105, f1: 38, a: 0.004, d: 0.4 }); s.noise(0, 0.7, 0.9, { type: 'lp', ff: (k) => 1500 * Math.exp(-k * 3.4) + 110, a: 0.006, d: 0.55 }); s.noise(0.03, 0.4, 0.06, { type: 'bp', f: 2600, q: 0.6, a: 0.04, d: 0.35 }); });
  // notes: opts.f in Hz, opts.len in seconds, opts.wave
  const plucked = (s, f, bright) => { const sr = s.sr, n = Math.max(4, Math.floor(sr / f - 0.5)), fr = sr / f - 0.5 - n, ln = new Float32Array(n + 1), lp = svf(sr, 'lp', bright, 0.7), g = Math.pow(0.001, 1 / (f * clamp(4.2 * Math.pow(196 / f, 0.5), 0.5, 6))); let m = 0; for (let i = 0; i <= n; i++) { ln[i] = lp(s.r() * 2 - 1); m += ln[i]; } m /= n + 1; for (let i = 0; i <= n; i++) ln[i] -= m; let p = 0, last = 0; for (let i = 0; i < s.n; i++) { const q = p + 1 > n ? 0 : p + 1, a = ln[p] * fr + ln[q] * (1 - fr); s.x[i] += a; ln[p] = g * 0.5 * (a + last); last = a; p = q; } };
  const WAVE = {
    piano: (s, f, L) => { const B = 0.00035, n = clamp(Math.floor(s.sr * 0.4 / f), 1, f < 300 ? 13 : 8), base = clamp(3.4 * Math.pow(220 / f, 0.6), 0.35, 6), l = []; for (let i = 1; i <= n; i++) { const a = Math.pow(i, -1.25) * (0.25 + Math.abs(Math.sin(PI * i / 7.3))) * Math.exp(-i * f / 5200), d = base / (1 + 0.32 * (i - 1)), g = f * i * Math.sqrt(1 + B * i * i); l.push([g, a, d], [g * 1.0011, a * 0.45, d * 1.4]); } s.modes(0, 1, l); s.noise(0, 0.03, 0.07, { type: 'bp', f: clamp(f * 3, 400, 2600), q: 0.8, a: 0.001, d: 0.025 }); s.gate(L, 0.32); },
    guitar: (s, f, L) => { plucked(s, f, 2600); s.gate(L, 0.4); }, pluck: (s, f, L) => { plucked(s, f, 4200); s.gate(L, 0.4); }, bass: (s, f, L) => { plucked(s, f, 700); s.gate(L, 0.25); },
    organ: (s, f, L) => { [[0.5, 0.5], [1, 1], [1.5, 0.35], [2, 0.6], [3, 0.35], [4, 0.3], [6, 0.12], [8, 0.1]].forEach(([k, a]) => { if (f * k < s.sr * 0.42) s.tone(0, L + 0.05, a, { f: f * k, fm: (t) => 1 + 0.002 * Math.sin(t * 38), a: 0.012, rel: 0.05 }); }); },
    flute: (s, f, L) => { const v = (t) => 1 + 0.005 * Math.min(1, t * 4) * Math.sin(t * 32); s.tone(0, L + 0.06, 1, { f, fm: v, a: 0.05, rel: 0.07 }).tone(0, L + 0.06, 0.22, { f: f * 2, fm: v, a: 0.06, rel: 0.07 }).tone(0, L + 0.06, 0.08, { f: f * 3, fm: v, a: 0.07, rel: 0.07 }); s.noise(0, L + 0.05, 0.04, { type: 'bp', f: clamp(f * 2, 600, 6000), q: 1.5, a: 0.03, rel: 0.05 }); },
    trumpet: (s, f, L) => { s.tone(0, L + 0.05, 1, { f, fm: (t) => 1 - 0.03 * Math.exp(-t * 60) + 0.004 * Math.min(1, t * 3) * Math.sin(t * 34), wave: 'saw', a: 0.03, rel: 0.05 }); s.filt('lp', clamp(f * 5, 900, 6000), 0.9); },
    violin: (s, f, L) => { s.tone(0, L + 0.08, 1, { f, fm: (t) => 1 + 0.007 * Math.min(1, t * 3) * Math.sin(t * 36), wave: 'saw', a: 0.07, rel: 0.08 }); const p = s.part(); p.x.set(s.x); p.filt('bp', 1100, 1.5); s.filt('lp', clamp(f * 4, 1200, 5000), 0.7).mix(p, 0.5); },
    xylophone: (s, f) => { s.modes(0, 1, [[f, 1, clamp(180 / f, 0.12, 0.6)], [f * 3.01, 0.35, clamp(70 / f, 0.05, 0.25)], [f * 6.1, 0.12, 0.04]]); tap(s, 0, 0.12, 2600, 0.006); },
    bell: (s, f) => { s.modes(0, 1, bell(f, 1.6, 0.55)); },
    sine: (s, f, L) => { s.tone(0, L + 0.04, 1, { f, a: 0.008, rel: 0.045 }); },
    triangle: (s, f, L) => { s.tone(0, L + 0.04, 1, { f, wave: 'tri', a: 0.006, rel: 0.045 }); },
    square: (s, f, L) => { s.tone(0, L + 0.04, 1, { f, wave: 'square', env: (k) => (1 - 0.45 * k) * Math.min(1, k * (L + 0.04) / 0.005, (1 - k) * (L + 0.04) / 0.045) }); s.filt('lp', clamp(f * 8, 1500, 9000), 0.7); },
    sawtooth: (s, f, L) => { s.tone(0, L + 0.04, 1, { f, wave: 'saw', env: (k) => (1 - 0.45 * k) * Math.min(1, k * (L + 0.04) / 0.005, (1 - k) * (L + 0.04) / 0.045) }); s.filt('lp', clamp(f * 7, 1200, 8000), 0.7); },
  };
  WAVE.saw = WAVE.sawtooth; WAVE.tri = WAVE.triangle; WAVE.marimba = WAVE.xylophone;
  const waveOf = (o) => (WAVE[o.wave] ? o.wave : 'piano'), noteLen = (o) => o.len || 0.6;
  def('note', (o) => { const w = waveOf(o), L = noteLen(o); return w === 'bell' ? 2 : /xylo|marimba/.test(w) ? 0.8 : /piano|guitar|pluck|bass/.test(w) ? L + 0.3 : L + 0.1; }, (o) => (/square|saw/.test(waveOf(o)) ? 0.22 : /piano|guitar|pluck|bass|xylo|marimba|bell/.test(waveOf(o)) ? 0.55 : 0.32), 1, (s, o) => WAVE[waveOf(o)](s, o.f || 440, noteLen(o)));

  /* ---------- only loops: hum, fan, wind, music, room tone ---------- */
  const loopDef = (name, L, peak, fn, x) => def(name, 0, peak, 1, null, Object.assign({ loop: L, lpeak: peak, ldraw: fn }, x)), hums = (s, l) => l.forEach(([f, a], i) => s.tone(0, s.len, a, { f, a: 0, rel: 0, ph: (i * 0.29) % 1 }));
  const per = (s, n, p) => (k) => Math.sin(TAU * (k * n + (p || 0))); // n whole waves in the loop
  loopDef('hum', 2, 0.35, (s) => { hums(s, [[50, 0.3], [100, 0.9], [150, 0.25], [200, 0.6], [300, 0.35], [400, 0.25], [600, 0.12]]); s.bed(0.05, { type: 'bp', f: 700, q: 0.6 }); }, { sr: 24000 });
  loopDef('fan', 3, 0.35, (s) => { s.bed(0.6, { type: 'bp', f: 420, q: 0.5, am: (k) => 0.88 + 0.12 * per(s, 66)(k) }); s.bed(0.12, { type: 'bp', f: 1900, q: 0.6 }); hums(s, [[110, 0.16], [220, 0.1], [331, 0.04]]); });
  loopDef('wind', 9, 0.5, (s) => { const g = (k) => 0.55 + 0.25 * per(s, 1)(k) + 0.2 * per(s, 3, 0.2)(k); s.bed(0.7, { type: 'lp', f: 300, am: g }); s.bed(0.3, { type: 'bp', f: 560, q: 1.2, am: (k) => Math.pow(g(k), 2) }); s.bed(0.05, { type: 'bp', f: 2600, q: 0.6, am: (k) => Math.pow(g(k), 2) }); }, { sr: 24000 });
  // a small tune of our own: 8 bars at 100 beats a minute, as from a kitchen radio
  loopDef('music', 19.2, 0.42, (s) => {
    const N = (m) => 440 * Math.pow(2, (m - 69) / 12), b = 0.6, ch = [[48, 64, 67, 72], [45, 64, 69, 72], [41, 65, 69, 72], [43, 62, 67, 71], [48, 64, 67, 72], [40, 64, 67, 71], [41, 65, 69, 72], [43, 65, 67, 71]];
    const tune = [[0, 76, 1], [1, 79, 0.5], [1.5, 76, 0.5], [2, 74, 1], [3, 72, 1], [4, 69, 1.5], [5.5, 72, 0.5], [6, 76, 1.5], [8, 77, 1], [9, 76, 0.5], [9.5, 74, 0.5], [10, 72, 1], [11, 74, 1], [12, 71, 2], [14.5, 67, 0.5], [15, 71, 0.5], [15.5, 74, 0.5], [16, 76, 1], [17, 79, 0.5], [17.5, 81, 0.5], [18, 79, 1], [19, 76, 1], [20, 74, 1.5], [21.5, 71, 0.5], [22, 67, 1.5], [24, 69, 0.5], [24.5, 72, 0.5], [25, 77, 1], [26, 76, 0.5], [26.5, 74, 0.5], [27, 72, 1], [28, 74, 1.5], [29.5, 71, 0.5], [30, 72, 1.5]];
    ch.forEach((c, i) => { const t = i * 4 * b; [0, 2.5].forEach((q) => s.modes(t + q * b, 0.55, [[N(c[0]), 1, 0.9], [N(c[0]) * 2, 0.4, 0.5], [N(c[0]) * 3, 0.15, 0.3]])); [1, 3].forEach((q) => c.slice(1).forEach((m) => s.modes(t + q * b, 0.13, [[N(m), 1, 0.45], [N(m) * 2, 0.35, 0.3], [N(m) * 3, 0.12, 0.2]]))); for (let q = 0; q < 4; q++) s.noise(t + (q + 0.5) * b, 0.04, 0.05, { type: 'hp', f: 6000, a: 0.001, d: 0.035 }); });
    tune.forEach(([t, m, l]) => { const f = N(m); s.modes(t * b, 0.42, [[f, 1, 0.5 + l * 0.5], [f * 2, 0.3, 0.45], [f * 3.98, 0.12, 0.16]]); });
  }, { sr: 24000 });
  const tone = (name, L, fn) => loopDef(name, L, 0.5, fn, { inner: true, stereo: true, sr: 16000 });
  tone('_air', 7, (s) => { s.bed(0.7, { type: 'lp', f: 210 }); s.bed(0.16, { type: 'bp', f: 620, q: 0.5 }); });
  tone('_lamps', 6, (s) => { s.bed(0.5, { type: 'lp', f: 260 }); hums(s, [[100, 0.14], [200, 0.07], [300, 0.05], [600, 0.02]]); s.bed(0.1, { type: 'bp', f: 900, q: 0.5 }); });
  tone('_big', 10, (s) => { s.bed(0.8, { type: 'lp', f: 170, am: (k) => 0.85 + 0.15 * per(s, 2)(k) }); s.bed(0.22, { type: 'bp', f: 420, q: 0.6, am: (k) => 0.8 + 0.2 * per(s, 3, 0.3)(k) }); });
  tone('_kitchen', 6, (s) => { hums(s, [[50, 0.18], [100, 0.24], [150, 0.09], [250, 0.05]]); s.bed(0.5, { type: 'bp', f: 340, q: 0.5 }); s.bed(0.08, { type: 'bp', f: 1700, q: 0.6 }); });
  tone('_boiler', 6, (s) => { hums(s, [[50, 0.3], [100, 0.2], [148.5, 0.08]]); s.bed(0.9, { type: 'lp', f: 140, am: (k) => 0.8 + 0.2 * per(s, 23)(k) }); s.bed(0.16, { type: 'bp', f: 800, q: 0.5 }); });
  tone('_wind', 11, (s) => { const g = (k) => 0.6 + 0.25 * per(s, 1)(k) + 0.15 * per(s, 3, 0.4)(k); s.bed(0.7, { type: 'lp', f: 240, am: g }); s.bed(0.16, { type: 'bp', f: 620, q: 0.7, am: g }); s.bed(0.06, { type: 'bp', f: 3300, q: 0.5, am: (k) => Math.pow(g(k), 3) }); });
  def('_bird', 1.5, 0.4, 7, (s, o, v) => { const base = [3100, 3900, 4500, 2700, 5200, 3500, 2300][v], n = [4, 3, 6, 2, 5, 3, 2][v]; let t = 0.01; for (let i = 0; i < n; i++) { const d = s.rnd(0.05, 0.13) * (v === 6 ? 2.2 : 1), f = base * s.rnd(0.9, 1.12), up = s.r() < 0.5; s.tone(t, d, s.rnd(0.6, 1), { ff: (k) => f * (up ? 1 + 0.25 * Math.sin(PI * k) : 1.18 - 0.3 * k), f, env: (k) => Math.pow(Math.sin(PI * k), 0.8) }); t += d + s.rnd(0.03, 0.12); } }, { inner: true });
  def('_drip', 0.3, 0.45, 3, (s) => { const f = s.rnd(700, 1250); s.tone(0, 0.06, 0.9, { f, f1: f * 1.9, a: 0.002, d: 0.055 }); s.tone(0.05, 0.1, 0.35, { f: f * 1.4, f1: f * 1.7, a: 0.004, d: 0.08 }); tap(s, 0, 0.15, 3000, 0.006); }, { inner: true });

  /* ---------- from a name to finished samples ---------- */
  const seedOf = (n, v) => { let h = 7; for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) | 0; return Math.abs(h) % 1e6 + v * 7919 + 1; };
  const clean = (o) => { o = o || {}; const c = {}; if (num(o.f) > 0) c.f = clamp(Math.round(o.f * 10) / 10, 20, 9000); if (num(o.len) > 0) c.len = clamp(Math.round(o.len * 20) / 20, 0.05, 8); ['look', 'floor', 'kind', 'wave'].forEach((k) => { if (typeof o[k] === 'string') c[k] = o[k]; }); if (o.n === 1) c.n = 1; return c; };
  function render(name, sr, o, v) { const d = DEF[name]; o = clean(o); const s = new Snd(sr, typeof d.sec === 'function' ? d.sec(o) : d.sec, seedOf(name, v || 0)); d.draw(s, o, v || 0); return s.finish(typeof d.peak === 'function' ? d.peak(o) : d.peak); }
  function renderLoop(name, sr, seed) { const d = DEF[name], s = new Snd(d.sr || sr, d.loop, seedOf(name, seed || 0), true); d.ldraw(s, {}); return { x: s.finish(d.lpeak), sr: s.sr }; }
  // names of the options that change the samples, so that equal sounds are calculated once
  const USES = { step: ['floor'], land: ['floor'], door: ['look'], doorclose: ['look'], knock: ['look', 'n'], ball: ['kind'], drum: ['kind', 'f'], note: ['f', 'len', 'wave'], beep: ['f', 'len'], blip: ['f', 'len'], ding: ['f'], buzzer: ['f', 'len'] }, NORM = { floor: floorOf, look: (o) => o.look, kind: (o) => o.kind, wave: waveOf };
  const cache = new Map(); let cached = 0; const MAXB = 9e6; // samples kept, about 36 MB
  function store(key, make) { let b = cache.get(key); if (b) { cache.delete(key); cache.set(key, b); return b; } b = make(); cache.set(key, b); cached += b.length * b.numberOfChannels; for (const [k, q] of cache) { if (cached < MAXB || k === key) break; if (k[0] === '~') continue; cache.delete(k); cached -= q.length * q.numberOfChannels; } return b; }
  function buffer(ctx, name, o, v) { const c = clean(o), key = [name, v, ctx.sampleRate].concat((USES[name] || ['len']).map((k) => (NORM[k] && k !== 'n' ? NORM[k](c) : c[k]))).join('|'); return store(key, () => { const x = render(name, ctx.sampleRate, c, v), b = ctx.createBuffer(1, x.length, ctx.sampleRate); b.copyToChannel(x, 0); return b; }); }
  function loopBuffer(ctx, name) { return store('~' + name + ctx.sampleRate, () => { const st = DEF[name].stereo, a = renderLoop(name, ctx.sampleRate, 0), b = ctx.createBuffer(st ? 2 : 1, a.x.length, a.sr); b.copyToChannel(a.x, 0); if (st) b.copyToChannel(renderLoop(name, ctx.sampleRate, 5).x, 1); return b; }); }
  const lastV = {}, variant = (name) => { const n = DEF[name].vars; if (n < 2) return 0; let v = Math.floor(Math.random() * n); if (v === lastV[name]) v = (v + 1) % n; lastV[name] = v; return v; };
  const LIVELY = { step: 0.07, land: 0.05, pick: 0.08, throw: 0.08, drop: 0.06, knock: 0.04, sit: 0.06, click: 0.04, paper: 0.08, page: 0.08, typing: 0.04, plastic: 0.05, wood: 0.04, metal: 0.04, glass: 0.05, crunch: 0.08, gulp: 0.08, coin: 0.03, ball: 0.03, chalk: 0.05, water: 0.04, _bird: 0.08, _drip: 0.12, soft: 0.07, book: 0.06, china: 0.04, clink: 0.04, furniture: 0.05 };
  // fn(ctx, destination, time, opts) for every name: works in any context, also an OfflineAudioContext
  const LIB = (SC.sounds = SC.sounds || {}), MINE = {};
  Object.keys(DEF).forEach((name) => {
    if (!DEF[name].draw) return;
    const fn = (ctx, dest, time, o) => { o = o || {}; const src = ctx.createBufferSource(), l = LIVELY[name] || 0; src.buffer = buffer(ctx, name, o, num(o.variant, variant(name))); src.playbackRate.value = clamp(num(o.rate, 1), 0.25, 8) * (o.variant == null ? 1 + (Math.random() * 2 - 1) * l : 1); src.connect(dest); src.start(time); return src; };
    MINE[name] = fn; if (!LIB[name]) LIB[name] = fn;
  });
  SC.synth = { names: Object.keys(DEF).filter((n) => DEF[n].draw && !DEF[n].inner), all: Object.keys(DEF), loops: Object.keys(DEF).filter((n) => DEF[n].loop && !DEF[n].inner), render, renderLoop, floors: Object.keys(FLOOR), looks: Object.keys(DOOR), balls: Object.keys(BALL), drums: Object.keys(DRUM), waves: Object.keys(WAVE) };

  /* ================================ 2. THE ROOM AROUND IT ================================ */
  const pl = () => SC.player, vol = () => clamp(num(SC.volume, 0.8), 0, 1);
  // room class -> [seconds of reverb, how dark (Hz), first echo in seconds, how much]
  const VERB = { small: [0.42, 3800, 0.006, 0.1], tiled: [0.7, 6500, 0.005, 0.2], corridor: [1.15, 3600, 0.009, 0.2], stairs: [1.8, 4200, 0.009, 0.2], hall: [1.8, 3000, 0.02, 0.16], gym: [2.8, 2500, 0.034, 0.19] };
  function verbOf(r) { if (!r || r.outdoor) return null; if (r.kind === 'gym') return 'gym'; if (r.kind === 'stairs' || r.kind === 'shelter' || r.kind === 'boiler') return 'stairs'; if (r.kind === 'corridor' || r.kind === 'lobby') return 'corridor'; if (r.kind === 'wc' || r.kind === 'kitchen' || r.kind === 'canteen') return 'tiled'; const v = (r.x1 - r.x0) * (r.z1 - r.z0) * r.h; return r.h > 5 || v > 420 ? 'hall' : v > 330 && r.kind !== 'library' ? 'corridor' : 'small'; }
  function impulse(ctx, [t60, dark, pre]) { // two channels of noise that dies away and gets darker, with a few early echoes
    const sr = ctx.sampleRate, n = Math.round(sr * (t60 + pre)), b = ctx.createBuffer(2, n, sr), p0 = Math.round(pre * sr);
    for (let c = 0; c < 2; c++) { const r = rng(101 + c * 57), x = b.getChannelData(c); let y = 0, z = 0; for (let i = p0; i < n; i++) { const t = (i - p0) / sr, k = Math.exp(-6.9 * t / t60), q = i % 64 === 0 || !z ? (z = 1 - Math.exp(-TAU * (dark * Math.exp(-2.2 * t / t60) + 250) / sr)) : z; y += ((r() * 2 - 1) - y) * q; x[i] = y * k * Math.min(1, (i - p0) / (0.004 * sr)) / Math.sqrt(q); } for (let e = 0; e < 5; e++) { const i = Math.round((pre * (0.6 + e * 0.7) + r() * 0.004) * sr); if (i < n) x[i] += (r() < 0.5 ? -1 : 1) * 1.6 * Math.exp(-e * 0.5); } const f = Math.round(sr * 0.02); for (let i = 0; i < f; i++) x[n - 1 - i] *= i / f; }
    return b;
  }
  // everything goes through here: sum -> limiter -> soft edge that never passes 0.88 -> volume
  function chain(ctx, out) {
    const m = { ctx, dry: ctx.createGain(), send: ctx.createGain(), amb: ctx.createGain(), verbs: {}, room: null, wet: 0 }, lim = ctx.createDynamicsCompressor(), trim = ctx.createGain(), edge = ctx.createWaveShaper(), n = 2049, cv = new Float32Array(n);
    lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.16; trim.gain.value = 0.62; // the browser's limiter adds gain by itself, this takes it back
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.28 * Math.tanh((a - 0.6) / 0.28)); } edge.curve = cv;
    m.master = ctx.createGain(); m.master.gain.value = vol(); m.dry.connect(lim); m.amb.gain.value = 1.6; m.amb.connect(lim); lim.connect(trim); trim.connect(edge); edge.connect(m.master); m.master.connect(out || ctx.destination);
    m.setRoom = (r) => { const k = verbOf(r); if (k === m.room) return; const now = ctx.currentTime, old = m.verbs[m.room]; m.room = k; if (old) { old.g.gain.setTargetAtTime(0, now, 0.15); old.off = now + 1; } if (!k) return; let v = m.verbs[k]; if (!v) { v = m.verbs[k] = { c: ctx.createConvolver(), g: ctx.createGain() }; v.c.buffer = impulse(ctx, VERB[k]); v.g.gain.value = 0; v.c.connect(v.g); v.g.connect(m.dry); } if (!v.on) { m.send.connect(v.c); v.on = true; } v.off = 0; v.g.gain.setTargetAtTime(VERB[k][3] * 2.6, now, 0.12); };
    m.tidy = () => { const now = ctx.currentTime; for (const k in m.verbs) { const v = m.verbs[k]; if (v.off && now > v.off && v.on) { m.send.disconnect(v.c); v.on = false; v.off = 0; } } };
    return m;
  }
  SC.synth.chain = chain;
  const xyz = (a) => { if (!a) return null; const p = Array.isArray(a) ? a : [a.x, a.y, a.z]; return p.length > 2 && p.every((v) => typeof v === 'number' && isFinite(v)) ? p : null; };
  function roomsNear(p) { const l = []; if (!SC.roomAt) return l; [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].forEach(([a, b]) => { const r = SC.roomAt(p[0] + a, p[1] + 0.05, p[2] + b) || SC.OUT; if (r && l.indexOf(r) < 0) l.push(r); }); return l; }
  // where a sound is heard: level, left/right, cut-off frequency, share of reverb
  function place(at, rooms, o) {
    const q = { g: 1, pan: 0, lp: 21000, wet: 1, hid: false }, p = pl(); if (!at || !p) return q;
    const dx = at[0] - p.pos.x, dy = at[1] - (p.pos.y + 1.5), dz = at[2] - p.pos.z, d = Math.hypot(dx, dy, dz), h = Math.hypot(dx, dz);
    q.g = d < 1.5 ? 1 : 1.5 / (1.5 + (d - 1.5) * 0.85); if (d > 45) q.g *= Math.max(0, 1 - (d - 45) / 25); q.wet = 1 + Math.min(1.6, d / 9);
    q.pan = clamp((dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / Math.max(0.9, h), -1, 1) * 0.85; q.lp = clamp(21000 / (1 + d / 22), 3500, 21000);
    q.hid = d > 1.3 && rooms.length > 0 && rooms.every((r) => r !== p.room && r.seen === 0); if (q.hid) { q.lp = Math.abs(dy) > 2.6 ? 420 : 720; q.g *= Math.abs(dy) > 2.6 ? 0.32 : 0.5; }
    else if (d > 1.3 && rooms.length > 0 && rooms.every((r) => r !== p.room && r.seen === 1)) { q.lp = Math.min(q.lp, 2400); q.g *= 0.75; } // seen only through a glass strip or very far away
    if (o && num(o.muff) > 0) q.lp = Math.min(q.lp, o.muff); return q;
  }
  const safePan = (ctx) => (ctx.createStereoPanner ? ctx.createStereoPanner() : null);
  // the nodes for one voice; returns {in, gain, lp, pan, send, free()}
  function outlet(m, q, g, keepLp) {
    const c = m.ctx, o = { gain: c.createGain(), send: c.createGain(), pan: safePan(c), lp: null }; o.gain.gain.value = g * q.g; o.in = o.gain; let n = o.gain;
    if (keepLp || q.lp < 15000) { o.lp = c.createBiquadFilter(); o.lp.type = 'lowpass'; o.lp.Q.value = 0.4; o.lp.frequency.value = Math.min(q.lp, c.sampleRate * 0.45); n.connect(o.lp); n = o.lp; }
    o.send.gain.value = q.wet; n.connect(o.send); o.send.connect(m.send); if (o.pan) { o.pan.pan.value = q.pan; n.connect(o.pan); n = o.pan; } n.connect(m.dry);
    o.free = () => { [o.gain, o.lp, o.pan, o.send].forEach((k) => { if (k) k.disconnect(); }); }; return o;
  }
  SC.synth.place = place; SC.synth.outlet = outlet;

  /* ---------- the live context: only after a click, key or touch ---------- */
  let ac = null, m = null; const voices = [], MAXV = 24;
  const still = () => document.hidden || SC.paused;
  const ready = () => ac && !still() && vol() > 0 && ac.state !== 'closed';
  function wake() {
    if (SC.shot) return;
    try {
      if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A({ latencyHint: 'interactive' }); m = chain(ac); SC.synth.ctx = ac; SC.synth.live = m; setInterval(pulse, 250); document.addEventListener('visibilitychange', pulse); warm(); }
      if (ac.state !== 'running' && !still()) ac.resume().catch(() => {});
    } catch (e) { ac = null; m = null; }
  }
  function pulse() { if (!ac) return; const want = still() ? 'suspended' : 'running'; if (want === 'suspended' && ac.state === 'running') ac.suspend().catch(() => {}); else if (want === 'running' && ac.state === 'suspended') ac.resume().catch(() => {}); }
  ['pointerdown', 'keydown', 'touchstart', 'touchend'].forEach((e) => window.addEventListener(e, wake, { capture: true, passive: true }));
  // calculate the usual sounds bit by bit while nothing else happens, so that the first use does not stutter
  function warm() {
    const jobs = [], add = (n, o, k) => { for (let v = 0; v < (k || DEF[n].vars); v++) jobs.push(() => buffer(ac, n, o || {}, v)); };
    const fl = (pl() && pl().room && pl().room.floor) || 'marble'; [fl, 'vinyl', 'marble', 'wood', 'tile', 'concrete', 'gym', 'grass'].forEach((f) => add('step', { floor: f })); ['pick', 'throw', 'land', 'click', 'sit', 'drop', 'wood', 'plastic', 'book', 'soft', 'metal', 'furniture', 'china', 'clink', 'switch', 'paper'].forEach((n) => add(n)); Object.keys(BALL).forEach((k) => add('ball', { kind: k })); ['white', 'wood', 'fire', 'glass', 'blast', 'mesh'].forEach((l) => { add('door', { look: l }); add('doorclose', { look: l }); }); add('knock', { look: 'white' }); ['beep', 'ding', 'bell', 'glass', 'flush', 'cheer', 'water', 'explode', '_bird', '_drip', 'buzzer', 'whistle', 'coin'].forEach((n) => add(n));
    ['_air', '_lamps', '_wind', '_big', '_kitchen', 'hum', 'fan', 'water', 'music'].forEach((n) => jobs.push(() => loopBuffer(ac, n)));
    const idle = window.requestIdleCallback ? (f) => window.requestIdleCallback(f, { timeout: 1500 }) : (f) => setTimeout(f, 60); const go = () => { const j = jobs.shift(); if (!j) return; if (!still()) { try { j(); } catch (e) { /* that sound is calculated later */ } } else jobs.unshift(j); idle(go); }; idle(go);
  }
  let told = false; const oops = (e) => { if (!told) { told = true; console.warn('sound', e); } };
  let doorHit = -1; // the core plays "knock" when a thing flies against a door: that is one thud, not three knocks
  SC.playSound = function (name, o) {
    o = o || {}; if (o.loop) return SC.loop(name, o);
    if (!ready()) return null;
    try {
      const now = ac.currentTime; m.master.gain.value = vol(); if (pl()) m.setRoom(pl().room);
      let v = clamp(num(o.vol, 1), 0, 2); if (typeof name !== 'string' || typeof LIB[name] !== 'function') { name = 'click'; v = Math.min(v, 1) * 0.35; }
      if (name === 'knock' && doorHit >= 0) { if (performance.now() - doorHit < 8) o = Object.assign({}, o, { n: 1 }); doorHit = -1; }
      const at = xyz(o.at), q = place(at, at ? roomsNear(at) : [], o), g = v * q.g; if (g < 0.004) return null;
      if (voices.length >= MAXV) { let w = voices[0]; voices.forEach((k) => { if (k.g * (1 - (now - k.t) / 6) < w.g * (1 - (now - w.t) / 6)) w = k; }); if (w.g > g * 1.5) return null; cut(w); }
      const out = outlet(m, q, v), src = LIB[name](ac, out.in, now + 0.002, o), vo = { g, t: now, out, src, name }; voices.push(vo);
      const end = () => { const i = voices.indexOf(vo); if (i >= 0) voices.splice(i, 1); out.free(); }; if (src && 'onended' in src) src.onended = end; else setTimeout(end, 1000 * num(o.len, 4) + 500);
      return { stop: () => cut(vo) };
    } catch (e) { oops(e); return null; }
  };
  function cut(vo) { const i = voices.indexOf(vo); if (i < 0) return; voices.splice(i, 1); const t = ac.currentTime; vo.out.gain.gain.setTargetAtTime(0, t, 0.008); try { vo.src.stop(t + 0.06); } catch (e) { vo.out.free(); } }

  /* ================================ 3. LOOPS, MELODIES, IMPACTS, ROOM TONE ================================ */
  const loops = new Set(), songs = new Set(), MAXL = 10;
  // A loop may be started at any time. It only costs something while it can be heard.
  SC.loop = function (name, o) {
    o = o || {}; const n = DEF[name] && DEF[name].loop && !DEF[name].inner ? name : 'hum', L = { name: n, at: xyz(o.at), vol: clamp(num(o.vol, 1), 0, 2), rate: clamp(num(o.rate, 1), 0.1, 6), muff: o.muff, near: null, node: null }; loops.add(L); if (ready()) tune(L);
    return { set: (p) => { p = p || {}; if (p.vol != null) L.vol = clamp(num(p.vol, L.vol), 0, 2); if (p.rate != null) L.rate = clamp(num(p.rate, L.rate), 0.1, 6); if (p.at) { L.at = xyz(p.at) || L.at; L.near = null; } if (ready() && loops.has(L)) tune(L, 0.04); }, stop: () => { loops.delete(L); silence(L); } };
  };
  function silence(L) { const k = L.node; if (!k) return; L.node = null; const t = ac.currentTime; k.out.gain.gain.cancelScheduledValues(t); k.out.gain.gain.setTargetAtTime(0, t, 0.05); try { k.src.stop(t + 0.4); } catch (e) { /* never started */ } k.src.onended = () => k.out.free(); }
  function tune(L, tau) {
    try {
      if (L.at && !L.near) L.near = roomsNear(L.at); const q = place(L.at, L.near || [], L), g = q.g * L.vol, t = ac.currentTime; tau = tau || 0.1;
      if (g < 0.004) { silence(L); return; }
      if (!L.node) { let n = 0; loops.forEach((k) => { if (k.node) n++; }); if (n >= MAXL) { let w = null; loops.forEach((k) => { if (k.node && (!w || k.node.g < w.node.g)) w = k; }); if (w.node.g * 1.2 > g) return; silence(w); } const src = ac.createBufferSource(); src.buffer = loopBuffer(ac, L.name); src.loop = true; src.playbackRate.value = L.rate; const out = outlet(m, Object.assign({}, q, { g: 0 }), 1, true); src.connect(out.in); src.start(t, Math.random() * src.buffer.duration); L.node = { src, out, g }; }
      const k = L.node; k.g = g; k.out.gain.gain.setTargetAtTime(g, t, tau); k.src.playbackRate.setTargetAtTime(L.rate, t, tau); k.out.lp.frequency.setTargetAtTime(Math.min(q.lp, ac.sampleRate * 0.45), t, tau); if (k.out.pan) k.out.pan.pan.setTargetAtTime(q.pan, t, tau); k.out.send.gain.setTargetAtTime(q.wet, t, tau);
    } catch (e) { oops(e); }
  }
  SC.melody = function (notes, o) {
    o = o || {}; const M = { notes: Array.isArray(notes) ? notes : [], i: 0, t: 0, b: 60 / clamp(num(o.tempo, 120), 20, 600), o, v: clamp(num(o.vol, 0.8), 0, 2), at: xyz(o.at), out: null, src: [] }; if (!ready() || !M.notes.length) return { stop() {} };
    try { M.near = M.at ? roomsNear(M.at) : []; m.setRoom(pl() && pl().room); M.out = outlet(m, place(M.at, M.near, o), M.v, true); M.t = ac.currentTime + 0.05; songs.add(M); sing(M); } catch (e) { oops(e); }
    return { stop: () => { if (!songs.delete(M)) return; const t = ac.currentTime; M.out.gain.gain.setTargetAtTime(0, t, 0.02); M.src.forEach((s) => { try { s.stop(t + 0.15); } catch (e) { /* over */ } }); setTimeout(M.out.free, 400); } };
  };
  function sing(M) { // hand over the notes of the next half second
    const now = ac.currentTime, q = place(M.at, M.near, M.o); M.out.gain.gain.setTargetAtTime(M.v * q.g, now, 0.08); M.out.lp.frequency.setTargetAtTime(Math.min(q.lp, ac.sampleRate * 0.45), now, 0.08); if (M.out.pan) M.out.pan.pan.setTargetAtTime(q.pan, now, 0.08);
    if (M.t < now && M.i < M.notes.length) M.t = now + 0.02; if (M.src.length > 40) M.src.splice(0, M.src.length - 40);
    while (M.i < M.notes.length && M.t < now + 0.5) { const n = M.notes[M.i++], d = Math.max(0.02, num(n && n[1], 1)) * M.b, f = n && n[0]; (Array.isArray(f) ? f : [f]).forEach((k) => { if (num(k, 0) >= 20) M.src.push(MINE.note(ac, M.out.in, M.t, { f: k, len: Math.min(6, d * 0.94), wave: M.o.wave })); }); M.t += d; if (M.i >= M.notes.length && M.o.loop) M.i = 0; }
    if (M.i >= M.notes.length && now > M.t + 2.5) { songs.delete(M); M.out.free(); }
  }

  /* ---------- things that hit something ---------- */
  // [name, options, mass in kg that sounds at normal pitch]
  const KINDS = [
    [/ping_?pong/, 'ball', { kind: 'ping' }, 0], [/basketball/, 'ball', { kind: 'basket' }, 0], [/football|soccer/, 'ball', { kind: 'foot' }, 0], [/volleyball/, 'ball', { kind: 'volley' }, 0], [/tennis_ball|ball_small|small_ball/, 'ball', { kind: 'small' }, 0], [/paper_ball|paper_plane|paper_cup|napkin|tissue|card_piece/, 'paper', {}, 0],
    [/plush|sofa|armchair|futon|bag|backpack|cushion|pillow|cap$|hat$|scarf|sponge|eraser|apple|banana|orange|pear|sandwich|bread|bun|cake|cloth|towel|jacket|coat$|shoe|glove|sock|foam|sack|mat$|plant$|snack|food|rug/, 'soft', {}, 0.6],
    [/desk|table|bench|shelf|cupboard|cabinet|chair|stool|drawer|locker|kallax|wardrobe|piano|podium|ladder/, 'furniture', {}, 12],
    [/book|folder|binder|papers|magazine|newspaper|carton|cardboard|box|card|envelope|letter|calendar|poster/, 'book', {}, 0.8],
    [/glass|jar|vase|mirror|bulb|beaker|flask|test_tube|tubes/, 'clink', {}, 0.25], [/plate|mug|cup|bowl|saucer|teapot|pot|dish|piggy|ceramic/, 'china', {}, 0.35],
    [/fork|knife|spoon|cutlery|can$|can_|tin|key|scissors|stapler|extinguisher|bin|wrench|spanner|hammer|screw|pan$|pipe|steel|metal|tool|trophy|medal|drill|anvil|bucket|cymbal|weight|dumbbell|whistle|coin|bolt|nut$|gear|motor|alu|rod|ladle|tongs|clamp|vise/, 'metal', {}, 0.9],
    [/wood|ruler|pencil|pen$|chalk|racket|bat$|guitar|violin|crate|drum|board|easel|plank|offcut|broom|mdf|stick|brush|chess|block/, 'wood', {}, 0.35],
  ];
  const kindOf = new Map();
  function classify(rec) {
    let k = kindOf.get(rec.type); if (k) return k; const d = rec.def || {}, s = rec.size || { w: 0.3, h: 0.3, d: 0.3 };
    if (typeof d.sound === 'string' && LIB[d.sound]) k = [null, d.sound, {}, 0]; if (!k) k = KINDS.find((q) => q[0].test(rec.type)); if (!k && d.round === 'ball') k = [null, 'ball', { kind: s.h > 0.17 ? 'foot' : 'small' }, 0]; if (!k) k = [null, s.w * s.h * s.d > 0.08 ? 'furniture' : 'plastic', {}, s.w * s.h * s.d > 0.08 ? 12 : 0.3];
    kindOf.set(rec.type, k); return k;
  }
  SC.synth.classify = classify;
  let tokens = 4, tokenT = 0;
  function onHit(e) {
    if (!e || !e.rec || !ready()) return; const rec = e.rec, v = num(e.speed, 0), now = performance.now() / 1000; if (e.other && e.other.isDoor && v > 1) doorHit = performance.now();
    if (rec.def && rec.def.sound === false) return; const k = classify(rec), ball = k[1] === 'ball'; if (v < (ball ? 0.55 : 0.8) || now - (rec.sndT || 0) < 0.09) return;
    tokens = Math.min(4, tokens + (now - tokenT) * 12); tokenT = now; if (tokens < 1) return; tokens--; rec.sndT = now;
    const loud = clamp(Math.pow((v - 0.35) / (ball ? 7 : 6), 1.15), 0.03, 1) * clamp(0.55 + Math.pow(rec.mass || 0.3, 0.3) * 0.5, 0.45, 1), soft = rec.room && rec.room.outdoor ? 0.6 : 1;
    SC.playSound(k[1], Object.assign({ at: [rec.x, rec.y + (rec.size ? rec.size.h / 2 : 0), rec.z], vol: loud * soft, rate: k[3] ? clamp(Math.pow(k[3] / Math.max(0.01, rec.mass || k[3]), 0.2), 0.62, 1.6) : 1, muff: (soft < 1 ? 1200 : 2200) + v * v * 450 }, k[2])); // a gentle touch sounds duller than a hard knock
  }

  /* ---------- very quiet room tone ---------- */
  const TONE = { corridor: { _lamps: 0.03 }, lobby: { _lamps: 0.026, _air: 0.02 }, stairs: { _big: 0.028 }, kitchen: { _kitchen: 0.05 }, canteen: { _kitchen: 0.03 }, boiler: { _boiler: 0.11 }, shelter: { _big: 0.05 }, hall: { _big: 0.045 }, amphi: { _air: 0.03 }, gym: { _big: 0.06 }, wc: { _air: 0.045 }, workshop: { _lamps: 0.035, _air: 0.03 }, lab: { _lamps: 0.035, _air: 0.03 }, elab: { _lamps: 0.04 }, library: { _air: 0.014 }, lift: { _lamps: 0.05 }, out: { _wind: 0.1 } };
  const beds = {}; let birdT = 3, dripT = 6;
  function ambience(dt) {
    const p = pl(), r = p && p.room, on = SC.ambience !== false && r, t = ac.currentTime, want = !on ? {} : r.outdoor ? TONE.out : Object.assign({}, TONE[r.kind] || { _air: 0.022 }); if (on && !r.outdoor && r.windows && r.windows.length) want._wind = 0.012;
    for (const n in want) if (!beds[n]) { const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = loopBuffer(ac, n); src.loop = true; g.gain.value = 0; src.connect(g); g.connect(m.amb); src.start(t, Math.random() * src.buffer.duration); beds[n] = { src, g, v: 0, idle: 0 }; }
    for (const n in beds) { const b = beds[n], v = want[n] || 0; if (v !== b.v) { b.v = v; b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(v, t, 0.7); } b.idle = v ? 0 : b.idle + dt; if (b.idle > 5) { b.src.stop(); b.g.disconnect(); delete beds[n]; } }
    if (!on) return; const w = !r.outdoor && r.windows && r.windows.length ? r.windows[0] : null;
    if (r.outdoor || w) { birdT -= dt; if (birdT <= 0) { birdT = r.outdoor ? 1.5 + Math.random() * 5 : 9 + Math.random() * 16; const a = Math.random() * TAU, d = 9 + Math.random() * 16; if (r.outdoor) SC.playSound('_bird', { at: [p.pos.x + Math.cos(a) * d, p.pos.y + 5, p.pos.z + Math.sin(a) * d], vol: 0.3 }); else SC.playSound('_bird', { at: [(w.x0 + w.x1) / 2, r.y + 2, (w.z0 + w.z1) / 2], vol: 0.03, muff: 2600 }); } }
    if (/^(wc|shelter|boiler)$/.test(r.kind)) { dripT -= dt; if (dripT <= 0) { dripT = 6 + Math.random() * 18; SC.playSound('_drip', { at: [r.x0 + Math.random() * (r.x1 - r.x0), r.y + 0.3, r.z0 + Math.random() * (r.z1 - r.z0)], vol: 0.12 }); } }
  }
  let acc = 0;
  function tick(dt) {
    if (!ac) return; acc += dt; if (acc < 0.1) return; const d = acc; acc = 0; if (still() || ac.state !== 'running') return; m.master.gain.value = vol(); if (!(vol() > 0)) return;
    if (pl()) m.setRoom(pl().room); m.tidy(); loops.forEach((L) => tune(L)); songs.forEach((M) => { try { sing(M); } catch (e) { songs.delete(M); oops(e); } }); try { ambience(d); } catch (e) { oops(e); }
  }
  SC.synth.state = () => ({ ctx: ac && ac.state, voices: voices.length, loops: Array.from(loops).map((L) => [L.name, !!L.node]), songs: songs.size, beds: Object.keys(beds), verb: m && m.room, cached, buffers: cache.size });
  if (SC.on) SC.on('hit', onHit); if (SC.tick) SC.tick(tick);
})();
