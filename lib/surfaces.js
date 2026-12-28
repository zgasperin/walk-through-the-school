/* Grey surface patterns of the fab lab, one layer each in an array texture. All calculated here, no image files.
   R = brightness factor * 128, G/B = slope dh/du, dh/dv ((byte-128)/127; u along a row, v along rows; the normal is
   tilted by -slope * bump[layer]), A = roughness factor * 128. u is the grain direction. Everything repeats seamlessly. */
(function () {
  const RE = (window.RE = window.RE || {});
  // id, metres per repeat, bump, rms of the stored slope (0..1)
  const L = [['paint', 0.6, 0.12, 0.3], ['laminate', 0.8, 0.08, 0.2], ['worktop', 0.5, 0.08, 0.2], ['wood', 1.2, 0.25, 0.2],
    ['ply', 0.8, 0.18, 0.2], ['brushed', 0.4, 0.13, 0.3], ['powder', 0.4, 0.18, 0.3], ['plastic', 0.12, 0.45, 0.35],
    ['gloss', 0.5, 0.08, 0.15], ['fabric', 0.1, 0.7, 0.4], ['cloth', 0.35, 0.55, 0.35], ['leather', 0.25, 0.75, 0.35],
    ['card', 0.4, 0.3, 0.25], ['rubber', 0.2, 0.55, 0.35], ['lino', 2.0, 0.025, 0.2], ['grit', 0.8, 0.35, 0.3],
    ['tile', 0.6, 0.6, 0.3], ['paper', 0.4, 0.15, 0.25], ['panel', 0.8, 0.1, 0.2], ['stone', 0.5, 0.45, 0.14], ['plank', 1.6, 0.35, 0.14],
    ['cork', 0.25, 0.35, 0.3]]; // cork: the pin boards of the corridors, no other pattern has granules
  const ids = L.map((l) => l[0]), index = {};
  ids.forEach((n, i) => (index[n] = i));
  const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const N = coarse ? 256 : 512, M = N - 1, P = N * N, K = N / 512; // K: sizes below are in texels of the 512 map
  let seed = 1;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd();

  /* adds amp * periodic value noise (fx by fy cells on the tile, -1..1) to out */
  function noise(out, fx, fy, amp) {
    fx = Math.min(fx, N >> 1); fy = Math.min(fy, N >> 1);
    const g = new Float32Array(fx * fy), xa = new Int32Array(N), xb = new Int32Array(N), xt = new Float32Array(N), row = new Float32Array(fx);
    for (let i = 0; i < g.length; i++) g[i] = (rnd() * 2 - 1) * amp;
    for (let x = 0; x < N; x++) { const p = (x * fx) / N, i = p | 0, t = p - i; xa[x] = i; xb[x] = (i + 1) % fx; xt[x] = t * t * (3 - 2 * t); }
    for (let y = 0, o = 0; y < N; y++) {
      const p = (y * fy) / N, j = p | 0; let t = p - j; t = t * t * (3 - 2 * t);
      const a = j * fx, b = ((j + 1) % fy) * fx;
      for (let i = 0; i < fx; i++) row[i] = g[a + i] + (g[b + i] - g[a + i]) * t;
      for (let x = 0; x < N; x++, o++) { const v = row[xa[x]]; out[o] += v + (row[xb[x]] - v) * xt[x]; }
    }
    return out;
  }
  const pool = []; let used = 0; // work maps, used again for every layer
  const buf = () => (pool[used] || (pool[used] = new Float32Array(P))).fill(0) && pool[used++];
  const field = (fx, fy) => noise(buf(), fx, fy || fx, 1);
  const add = (out, src, k) => { for (let i = 0; i < P; i++) out[i] += src[i] * k; };

  /* soft ellipse around (x,y), half axes rx, ry, turned by an: fn(pixel, weight 0..1); wraps round the edges */
  function spot(x, y, rx, ry, an, fn) {
    x *= K; y *= K; rx = Math.max(0.6, rx * K); ry = Math.max(0.6, ry * K);
    const c = Math.cos(an), s = Math.sin(an), ex = Math.ceil(Math.abs(c) * rx + Math.abs(s) * ry), ey = Math.ceil(Math.abs(s) * rx + Math.abs(c) * ry);
    for (let j = Math.floor(y - ey); j <= y + ey; j++) for (let i = Math.floor(x - ex); i <= x + ex; i++) {
      const dx = i - x, dy = j - y, a = (dx * c + dy * s) / rx, b = (dy * c - dx * s) / ry, d = a * a + b * b;
      if (d < 1) fn((j & M) * N + (i & M), Math.min(1, (1 - d) * 1.8));
    }
  }
  /* n spots at random places; f(k) returns [rx, ry, angle, fn] */
  const scatter = (n, f) => { for (let k = 0; k < n; k++) { const s = f(k); spot(rnd() * 512, rnd() * 512, s[0], s[1], s[2], s[3]); } };
  /* thin, slightly curved line */
  function scratch(len, wid, bend, ang, fn) {
    let x = rnd() * 512, y = rnd() * 512, a = ang;
    for (let t = 0; t < len; t += 3) { const f = Math.sin((Math.PI * (t + 1.5)) / (len + 3)); spot(x, y, 2.6, wid, a, (i, w) => fn(i, w * f)); x += Math.cos(a) * 2.6; y += Math.sin(a) * 2.6; a += bend; }
  }

  /* cells on an n by n grid: nearest distance, second distance (in cells) and the cell of each pixel */
  function cells(n, warp) {
    const px = new Float32Array(n * n), py = new Float32Array(n * n), f1 = buf(), f2 = buf(), id = new Int32Array(P);
    for (let i = 0; i < n * n; i++) { px[i] = rr(0.1, 0.9); py[i] = rr(0.1, 0.9); }
    const wx = warp ? field(n >> 1) : null, wy = warp ? field(n >> 1) : null;
    for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
      let u = (x * n) / N, v = (y * n) / N;
      if (warp) { u += wx[o] * warp; v += wy[o] * warp; }
      const ci = Math.floor(u - 0.5), cj = Math.floor(v - 0.5); let a = 9, b = 9, best = 0;
      for (let k = 0; k < 4; k++) {
        const i = ci + (k & 1), j = cj + (k >> 1), iw = i < 0 ? i + n : i >= n ? i - n : i, jw = j < 0 ? j + n : j >= n ? j - n : j, c = jw * n + iw, dx = i + px[c] - u, dy = j + py[c] - v, d = dx * dx + dy * dy;
        if (d < a) { b = a; a = d; best = c; } else if (d < b) b = d;
      }
      f1[o] = Math.sqrt(a); f2[o] = Math.sqrt(b); id[o] = best;
    }
    return { f1, f2, id };
  }

  /* h: height for the slopes, c: brightness change, r: roughness change */
  const PAT = {
    paint(h, c, r) { // rolled wall paint: orange peel
      noise(h, 100, 100, 1); noise(h, 55, 55, 0.7); noise(h, 200, 200, 0.3);
      noise(c, 5, 5, 0.01); noise(c, 22, 22, 0.008); add(c, h, 0.01); noise(r, 9, 9, 0.05); add(r, h, -0.03);
    },
    laminate(h, c, r) {
      noise(h, 170, 170, 1); noise(h, 60, 60, 0.5);
      noise(c, 3, 3, 0.014); noise(c, 7, 7, 0.012); noise(c, 19, 19, 0.008); noise(c, 180, 180, 0.008);
      noise(r, 5, 5, 0.1); noise(r, 17, 17, 0.05);
    },
    worktop(h, c, r) { // light grey with fine dark and light specks
      noise(h, 200, 200, 1); noise(c, 6, 6, 0.015); noise(c, 90, 90, 0.025); noise(c, 230, 230, 0.03);
      scatter(5200, () => { const s = rr(0.9, 1.9), k = -rr(0.12, 0.4); return [s * rr(1, 1.5), s, rr(0, 3.14), (i, w) => { c[i] += k * w; }]; });
      scatter(3600, () => { const s = rr(0.9, 1.8), k = rr(0.1, 0.24); return [s, s, 0, (i, w) => { c[i] += k * w; }]; });
      scatter(90, () => [rr(2.5, 4), rr(1.5, 2.5), rr(0, 3.14), (i, w) => { c[i] -= 0.22 * w; }]);
      noise(r, 8, 8, 0.07);
    },
    wood(h, c, r) { // beech boards glued side by side, fibres along u
      const wig = field(3, 5), wig2 = field(9, 14), fib = field(5, 230), fib2 = field(11, 120), fib3 = field(3, 48), tone = field(2, 9);
      const edge = [0];
      while (edge[edge.length - 1] < 440) edge.push(edge[edge.length - 1] + rr(38, 72));
      edge.push(512);
      const br = edge.map(() => [rr(-0.062, 0.062), (rnd() * N) | 0, rr(-0.12, 0.12), rr(0, 512), rr(-0.045, 0.045)]);
      for (let y = 0, o = 0; y < N; y++) {
        let b = 0; const yy = (y / K + 23) % 512; // no joint on the edge of the map
        while (yy >= edge[b + 1]) b++;
        const q = br[b], d = Math.min(yy - edge[b], edge[b + 1] - yy);
        for (let x = 0; x < N; x++, o++) {
          const sh = (((y + Math.round((wig[o] * 7 + wig2[o] * 2) * K)) & M) * N) + ((x + q[1]) & M); // grain wanders a little
          const g = fib[sh] * 0.5 + fib2[sh] * 0.35 + fib3[sh] * 0.45;
          const end = ((x / K + q[3]) % 512) < 230 ? q[4] : 0; // a second piece in the same strip
          c[o] = q[0] + end + g * 0.13 + tone[o] * 0.045;
          h[o] = fib[sh] * 0.25 + fib2[sh] * 0.2;
          r[o] = q[2] - g * 0.08;
          if (d < 1.6) { const w = 1 - d / 1.6; c[o] -= 0.1 * w; h[o] -= 0.6 * w; }
        }
      }
      scatter(5200, () => { const k = -rr(0.07, 0.2); return [rr(2, 7), rr(0.7, 1.2), rr(-0.04, 0.04), (i, w) => { c[i] += k * w; h[i] -= 0.3 * w; }]; }); // pores
      scatter(1500, () => [rr(3, 6), rr(1, 1.7), 0, (i, w) => { c[i] += 0.07 * w; }]); // flecks
      scatter(34, () => [rr(2, 6), rr(1.5, 3), rr(0, 3.14), (i, w) => { h[i] -= 2.2 * w; c[i] -= 0.14 * w; r[i] += 0.15 * w; }]); // dents
      scatter(11, () => { const k = rr(0.1, 0.24); return [rr(5, 14), rr(3, 8), rr(0, 3.14), (i, w) => { c[i] -= k * w * (0.75 + 0.5 * fib2[i]); r[i] -= 0.15 * w; }]; }); // stains
      scatter(14, () => [rr(28, 70), rr(14, 34), rr(-0.3, 0.3), (i, w) => { c[i] -= 0.035 * w; r[i] -= 0.1 * w; }]);
      for (let k = 0; k < 30; k++) scratch(rr(15, 70), 0.7, rr(-0.02, 0.02), rr(-0.7, 0.7), (i, w) => { c[i] += 0.1 * w; h[i] -= 0.5 * w; r[i] += 0.2 * w; });
    },
    ply(h, c, r) { // birch ply and MDF: soft wide grain
      const warp = field(2, 4), warp2 = field(5, 9), amp = field(3, 7), fib = field(8, 190), fib2 = field(16, 90);
      for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
        const p = (7 * y) / N + warp[o] * 0.95 + warp2[o] * 0.22, t = p - Math.floor(p), ring = t * t * t - 0.25; // slow rise, sharp fall
        const g = ring * (0.65 + 0.6 * amp[o]);
        c[o] = -g * 0.085 + fib[o] * 0.03 + fib2[o] * 0.02 + amp[o] * 0.02;
        h[o] = fib[o] * 0.6 + fib2[o] * 0.3 + g * 0.3; r[o] = g * 0.1 + fib2[o] * 0.05;
      }
      scatter(2600, () => [rr(2, 6), 0.8, rr(-0.05, 0.05), (i, w) => { c[i] -= 0.06 * w; h[i] -= 0.4 * w; }]);
    },
    brushed(h, c, r) {
      const a = field(4, 240), b = field(10, 150), d = field(3, 60);
      for (let i = 0; i < P; i++) { const g = a[i] * 0.55 + b[i] * 0.45 + d[i] * 0.12; c[i] = g * 0.05; h[i] = g; r[i] = -g * 0.12; }
      noise(c, 4, 4, 0.02); noise(r, 6, 6, 0.08);
      for (let k = 0; k < 40; k++) scratch(rr(30, 160), 0.6, 0, rr(-0.06, 0.06), (i, w) => { c[i] += 0.08 * w; r[i] -= 0.2 * w; });
    },
    powder(h, c, r) { // powder coat: fine grain, a few scratches
      noise(h, 130, 130, 1); noise(h, 75, 75, 0.6); noise(h, 230, 230, 0.4);
      add(c, h, 0.02); noise(c, 4, 4, 0.015); noise(r, 7, 7, 0.08); add(r, h, -0.05);
      for (let k = 0; k < 26; k++) scratch(rr(8, 45), 0.7, rr(-0.05, 0.05), rr(0, 6.28), (i, w) => { c[i] += 0.13 * w; r[i] -= 0.25 * w; h[i] -= 0.5 * w; });
      scatter(30, () => [rr(1, 2.5), rr(1, 2), 0, (i, w) => { c[i] -= 0.12 * w; }]);
    },
    plastic(h, c, r) { // fine matt grain
      noise(h, 80, 80, 1); noise(h, 140, 140, 0.8); noise(h, 40, 40, 0.35);
      add(c, h, 0.022); noise(c, 3, 3, 0.003); add(r, h, -0.09); noise(r, 5, 5, 0.012);
    },
    gloss(h, c, r) { // smooth, hairline scratches and finger smears
      noise(h, 10, 10, 1); noise(h, 30, 30, 0.3);
      noise(c, 4, 4, 0.008); noise(r, 4, 4, 0.08); noise(r, 11, 11, 0.05); noise(r, 40, 40, 0.03);
      for (let k = 0; k < 110; k++) scratch(rr(10, 70), 0.6, rr(-0.04, 0.04), rr(0, 6.28), (i, w) => { c[i] += 0.07 * w; r[i] += 0.6 * w; h[i] -= 0.12 * w; });
    },
    fabric(h, c, r) { // woven seat fabric: 36 threads each way, over and under
      const T = 36, tu = [], tv = [], wob = field(18, 18), fz = field(220, 220), slub = field(9, 110), slub2 = field(110, 9);
      for (let i = 0; i < T; i++) { tu.push(rr(-1, 1)); tv.push(rr(-1, 1)); }
      for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
        const a = (x * T) / N + wob[o] * 0.12, b = (y * T) / N + wob[(o + 137 * N) % P] * 0.12, i = Math.floor(a), j = Math.floor(b);
        const fa = a - i - 0.5, fb = b - j - 0.5, up = (i + j) & 1; // up: the thread along u lies on top
        const across = up ? fb : fa, along = up ? fa : fb, round = Math.sqrt(Math.max(0, 1 - across * across * 3.6));
        const z = round * (0.7 + 0.3 * (1 - along * along * 4));
        const th = up ? tv[(j + T) % T] + slub[o] * 0.8 : tu[(i + T) % T] + slub2[o] * 0.8;
        h[o] = z + fz[o] * 0.2;
        c[o] = (z - 0.65) * 0.34 + th * 0.09 + fz[o] * 0.06;
        r[o] = -z * 0.05 + fz[o] * 0.04;
      }
      noise(c, 4, 4, 0.03);
    },
    cloth(h, c, r) { // soft textile: fine weave and soft folds
      const w1 = field(3, 4), w2 = field(6, 11), fz = field(200, 200), T = 88;
      for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
        const weave = Math.sin((Math.PI * T * x) / N) * Math.sin((Math.PI * T * y) / N); // checker of small knots
        const f = w1[o] + w2[o] * 0.35;
        h[o] = weave * 0.09 + fz[o] * 0.04 + f * 2.5;
        c[o] = weave * 0.04 + fz[o] * 0.025 + f * 0.016; r[o] = -weave * 0.03;
      }
      noise(c, 21, 21, 0.015);
      scatter(14, () => [rr(8, 26), rr(5, 14), rr(0, 3.14), (i, w) => { c[i] -= 0.035 * w; }]);
    },
    leather(h, c, r) { // pebbled fake leather
      const q = cells(48, 0.35), fz = field(210, 210), cr = field(5, 5);
      for (let i = 0; i < P; i++) {
        const e = Math.min(1, (q.f2[i] - q.f1[i]) * 1.7), z = Math.sqrt(e); // grooves between the pebbles
        h[i] = z + fz[i] * 0.08 + cr[i] * 0.5;
        c[i] = (z - 0.75) * 0.14 + fz[i] * 0.02 + cr[i] * 0.025;
        r[i] = (0.75 - z) * 0.45 + fz[i] * 0.05;
      }
      noise(r, 4, 4, 0.1);
    },
    card(h, c, r) { // cardboard: fibres and faint flutes along u
      const wob = field(6, 8), am = field(4, 6), a = field(200, 200), b = field(40, 110), F = 46;
      for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
        const s = Math.sin(2 * Math.PI * ((F * y) / N + wob[o] * 0.22)), k = 0.65 + 0.55 * am[o];
        h[o] = s * k * 0.8 + a[o] * 0.35 + b[o] * 0.2;
        c[o] = s * k * 0.022 + a[o] * 0.05 + b[o] * 0.03; r[o] = a[o] * 0.05;
      }
      noise(c, 5, 5, 0.035); noise(c, 17, 17, 0.025);
      scatter(2600, () => { const k = rnd() < 0.6 ? -rr(0.08, 0.2) : rr(0.07, 0.15); return [rr(2, 6), 0.7, rr(-1.2, 1.2), (i, w) => { c[i] += k * w; }]; });
      scatter(70, () => [rr(1, 2.5), rr(1, 2), 0, (i, w) => { c[i] -= 0.25 * w; }]);
    },
    rubber(h, c, r) { // rubber and foam: small pores, a little dust
      noise(h, 90, 90, 0.7); noise(h, 180, 180, 0.3); noise(h, 34, 34, 0.35);
      add(c, h, 0.04); add(r, h, -0.1); noise(r, 9, 9, 0.025); noise(c, 40, 40, 0.02);
      scatter(2400, () => { const s = rr(1.2, 3); return [s, s * rr(0.7, 1), rr(0, 3.14), (i, w) => { h[i] -= 1.1 * w; c[i] -= 0.07 * w; r[i] += 0.1 * w; }]; });
      scatter(260, () => [rr(0.8, 2), rr(0.8, 1.5), 0, (i, w) => { c[i] += 0.3 * w; }]);
    },
    lino(h, c, r) { // cream vinyl: short streaks, scuffs, dull and shiny patches
      noise(h, 6, 6, 1); noise(h, 120, 120, 0.12);
      noise(c, 3, 3, 0.022); noise(c, 7, 7, 0.018); noise(c, 17, 17, 0.012); noise(c, 150, 150, 0.014);
      noise(r, 3, 3, 0.2); noise(r, 8, 8, 0.16); noise(r, 23, 23, 0.07);
      scatter(5200, () => { const k = rnd() < 0.62 ? -rr(0.03, 0.1) : rr(0.03, 0.08); return [rr(2.5, 9), rr(0.6, 1.1), rr(-0.16, 0.16), (i, w) => { c[i] += k * w; }]; });
      scatter(260, () => [rr(0.8, 1.8), rr(0.8, 1.4), 0, (i, w) => { c[i] -= 0.14 * w; }]);
      for (let k = 0; k < 46; k++) { const a = rr(0.05, 0.14); scratch(rr(9, 44), rr(0.7, 1.3), rr(-0.09, 0.09), rr(0, 6.28), (i, w) => { c[i] -= a * w; r[i] += 0.25 * w; }); }
      scatter(16, () => [rr(9, 28), rr(5, 13), rr(0, 3.14), (i, w) => { c[i] -= 0.035 * w; r[i] += 0.2 * w; }]);
    },
    grit(h, c, r) { // grey safety floor full of chips
      const q = cells(120, 0.3), tone = new Float32Array(14400), shine = new Float32Array(14400);
      for (let k = 0; k < tone.length; k++) { const p = rnd(); tone[k] = p < 0.16 ? rr(-0.32, -0.18) : p < 0.3 ? rr(0.2, 0.36) : rr(-0.07, 0.07); shine[k] = rnd() < 0.08 ? -0.35 : rr(-0.05, 0.08); }
      for (let i = 0; i < P; i++) { const k = q.id[i], z = Math.min(1, (q.f2[i] - q.f1[i]) * 2.5); c[i] = tone[k] * (0.4 + 0.6 * z); h[i] = z * (0.6 + tone[k]); r[i] = shine[k]; }
      noise(c, 6, 6, 0.025); noise(c, 33, 33, 0.04);
    },
    tile(h, c, r) { // mineral ceiling board: pin holes and worms
      noise(h, 90, 90, 0.18); noise(h, 180, 180, 0.1); add(c, h, 0.05);
      const hole = (k) => (i, w) => { if (w * k > -c[i]) { c[i] = -w * k; h[i] = -w * k * 3.2; r[i] = 0.2 * w; } };
      scatter(2600, () => { const s = rr(0.9, 2); return [s, s, 0, hole(rr(0.26, 0.52))]; });
      scatter(750, () => [rr(2.4, 5.5), rr(1, 1.8), rr(0, 3.14), hole(rr(0.28, 0.55))]);
      for (let k = 0; k < 130; k++) { const f = hole(rr(0.24, 0.45)); scratch(rr(8, 16), 1.1, rr(-0.5, 0.5), rr(0, 6.28), (i, w) => f(i, Math.min(1, w * 1.4))); }
    },
    paper(h, c, r) {
      noise(h, 190, 190, 1); noise(h, 70, 70, 0.6); noise(h, 6, 6, 1.2);
      noise(c, 190, 190, 0.014); noise(c, 45, 45, 0.008); noise(c, 4, 4, 0.008); noise(r, 9, 9, 0.04);
      scatter(2400, () => { const k = rnd() < 0.6 ? -rr(0.02, 0.07) : rr(0.02, 0.05); return [rr(2, 5), 0.6, rr(0, 3.14), (i, w) => { c[i] += k * w; }]; });
    },
    panel(h, c, r) { // coated sheet metal: almost smooth, faint waves of the sheet
      noise(h, 3, 14, 1); noise(h, 140, 140, 0.05);
      noise(c, 3, 3, 0.012); noise(c, 9, 4, 0.008); noise(c, 130, 130, 0.006);
      noise(r, 4, 3, 0.09); noise(r, 14, 14, 0.05);
      scatter(60, () => [rr(0.8, 1.6), rr(0.8, 1.4), 0, (i, w) => { c[i] -= 0.05 * w; }]);
    },
    stone(h, c, r) { // one polished floor tile or slab per repeat: joint round the edge, mineral specks (joints need the same size as the floor picture)
      noise(h, 5, 5, 0.18); noise(h, 110, 110, 0.04);
      noise(c, 3, 3, 0.012); noise(c, 11, 11, 0.012); noise(r, 4, 4, 0.14); noise(r, 17, 17, 0.07);
      scatter(2600, () => { const k = rnd() < 0.55 ? -rr(0.04, 0.12) : rr(0.04, 0.1); return [rr(1, 3), rr(1, 2), rr(0, 3.14), (i, w) => { c[i] += k * w; }]; });
      for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
        const d = Math.min(x, N - x, y, N - y) / K;
        if (d < 6) { const w = 1 - d / 6; h[o] -= 1.6 * w; c[o] -= 0.07 * w; r[o] += 0.4 * w; }
      }
    },
    plank(h, c, r) { // four boards or slats side by side, grain along u, joints at quarters of v
      const wig = field(3, 6), fib = field(5, 210), fib2 = field(9, 90), tone = field(2, 8);
      for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
        const sh = (((y + Math.round(wig[o] * 8 * K)) & M) * N) + x, g = fib[sh] * 0.6 + fib2[sh] * 0.5, q = (y / K) % 128, d = Math.min(q, 128 - q);
        c[o] = g * 0.07 + tone[o] * 0.025; h[o] = fib[sh] * 0.12; r[o] = -g * 0.08 + tone[o] * 0.08;
        if (d < 4) { const w = 1 - d / 4; h[o] -= 1.4 * w; c[o] -= 0.08 * w; r[o] += 0.3 * w; }
      }
      for (let k = 0; k < 40; k++) scratch(rr(10, 50), 0.7, rr(-0.02, 0.02), rr(-0.4, 0.4), (i, w) => { c[i] += 0.05 * w; r[i] += 0.2 * w; });
    },
    cork(h, c, r) { // pressed cork: brown granules of different shades with dark gaps
      const q = cells(46, 0.6), fz = field(180, 180), tone = new Float32Array(46 * 46);
      for (let k = 0; k < tone.length; k++) tone[k] = rr(-0.17, 0.17);
      for (let i = 0; i < P; i++) { const e = Math.min(1, (q.f2[i] - q.f1[i]) * 3); c[i] = tone[q.id[i]] * e + (e - 0.8) * 0.2 + fz[i] * 0.04; h[i] = e + fz[i] * 0.2; r[i] = fz[i] * 0.05; }
      noise(c, 5, 5, 0.025);
    },
  };

  const byte = (v) => (v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0);
  function paintLayer(out, l) {
    const [id, , , rms] = L[l];
    used = 0;
    const h = buf(), c = buf(), r = buf();
    seed = 7919 * (l + 1);
    PAT[id](h, c, r);
    let mean = 0, q = 0, n = 0;
    for (let i = 0; i < P; i++) mean += c[i];
    mean /= P;
    for (let y = 0; y < N; y++) for (let x = (y * 3) % 5; x < N; x += 5, n++) { // slope strength from every fifth pixel
      const a = h[y * N + ((x + 1) & M)] - h[y * N + ((x - 1) & M)], b = h[((y + 1) & M) * N + x] - h[((y - 1) & M) * N + x];
      q += a * a + b * b;
    }
    const k = q > 0 ? (rms * 127) / Math.sqrt(q / n) : 0;
    for (let y = 0, i = 0, o = l * P * 4; y < N; y++) {
      const up = ((y + 1) & M) * N, dn = ((y - 1) & M) * N, row = y * N;
      for (let x = 0; x < N; x++, i++, o += 4) {
        const a = (h[row + ((x + 1) & M)] - h[row + ((x - 1) & M)]) * k, b = (h[up + x] - h[dn + x]) * k;
        out[o] = byte(128 + (c[i] - mean) * 128);
        out[o + 1] = byte(128 + (a > 127 ? 127 : a < -127 ? -127 : a));
        out[o + 2] = byte(128 + (b > 127 ? 127 : b < -127 ? -127 : b));
        out[o + 3] = byte(128 + r[i] * 128);
      }
    }
  }

  let data = null, tex = null;
  const pixels = () => {
    if (!data) { data = new Uint8Array(P * 4 * L.length); for (let l = 0; l < L.length; l++) paintLayer(data, l); pool.length = 0; }
    return data;
  };
  function texture() {
    if (tex) return tex;
    tex = new THREE.DataArrayTexture(pixels(), N, N, L.length);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true;
    return tex;
  }
  RE.surf = { ids, index, tile: L.map((l) => l[1]), bump: L.map((l) => l[2]), size: N, pixels, texture };
})();
