/* Main entrance: vestibule G-ENT, entrance hall G-LOB, main stairs G-STM / B-STM and the north-west end of corridor G-CN.
   The walk starts here. All texts, notices and drawings are invented. */
(function () {
  const SC = window.SC, RE = window.RE, K = SC.K, PI = Math.PI, clamp = SC.clamp;
  const FONT = '"Segoe UI", Arial, sans-serif';
  const has = (t) => !!RE.catalog[t];
  const put = (R, t, ...a) => (has(t) ? R.put(t, ...a) : null);
  const near = (x, y, z, r) => { const p = SC.player.pos; return Math.abs(p.y - y) < 2.2 && Math.hypot(p.x - x, p.z - z) < r; };
  const pad = (n) => (n < 10 ? '0' : '') + n;
  const clock = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };

  const CLOSED = SC.plan.basement === false; // the basement is not open: nothing here leads to it

  /* ================= printed matter: two sheets hold every picture of this module ================= */
  const txt = (g, s, x, y, px, col, w, al) => { g.font = (w || 400) + ' ' + px + 'px ' + FONT; g.fillStyle = col; g.textAlign = al || 'left'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); };
  const lines = (g, x, y, w, n, dy, col, seed, th) => { const r = SC.rng(seed || 3); g.fillStyle = col; for (let i = 0; i < n; i++) g.fillRect(x, y + i * dy, w * (i % 4 === 3 ? 0.35 + r() * 0.3 : 0.82 + r() * 0.18), th || 2); };
  const fill = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
  const grad = (g, x0, y0, x1, y1, ...st) => { const q = g.createLinearGradient(x0, y0, x1, y1); st.forEach((c, i) => q.addColorStop(i / (st.length - 1), c)); return q; };
  const poly = (g, pts, f, s, lw) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw || 2; g.stroke(); } };
  const disc = (g, x, y, r, f, s, lw) => { g.beginPath(); g.arc(x, y, r, 0, PI * 2); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw || 2; g.stroke(); } };
  const cog = (g, x, y, r, n, f, hole) => { g.beginPath(); for (let i = 0; i < n * 4; i++) { const a = (i + 0.5) / (n * 4) * PI * 2, q = i % 4 < 2 ? r : r * 0.8; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = f; g.fill(); if (hole) disc(g, x, y, r * 0.38, hole); };
  const arrow = (g, x, y, s, a, col) => { g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = col; g.lineWidth = s * 0.16; g.lineCap = 'round'; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.moveTo(s * 0.35, -s * 0.62); g.lineTo(s, 0); g.lineTo(s * 0.35, s * 0.62); g.stroke(); g.restore(); };

  const SIGN = '#2b333f', TILE = '#48525f', LIGHT = '#dfe4e8';
  // columns of a direction sign: {x, bar: [colours], arrow (radians), t: [lines]}
  function sign(g, w, h, cols) {
    fill(g, w, h, SIGN); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, 0, w, 3);
    cols.forEach((c) => {
      if (c.arrow != null) { g.fillStyle = TILE; g.fillRect(c.x - 72, 0, 72, h); arrow(g, c.x - 36, h - 44, 19, c.arrow, LIGHT); if (c.big) txt(g, c.big, c.x - 36, 52, 40, LIGHT, 600, 'center'); }
      c.bar.forEach((b, i) => { g.fillStyle = b; g.fillRect(c.x, h * i / c.bar.length, 8, h / c.bar.length + 1); });
      c.t.forEach((s, i) => txt(g, s, c.x + 26, h - 30 - (c.t.length - 1 - i) * 46, 34, LIGHT, 600));
    });
  }
  const P1 = '#d6457c', B1 = '#2f9fd8', O1 = '#e98a2b', G1 = '#7db63c', D = PI / 180;
  const A = { // name: [x, y, w, h, draw]
    s1: [0, 0, 1024, 244, (g, w, h) => sign(g, w, h, [{ x: 8, bar: [B1], t: ['Garderobe'] }, { x: 512, bar: [O1, P1], arrow: 90 * D, t: ['Glasbena soba'] }])],
    s2: [0, 244, 1024, 244, (g, w, h) => sign(g, w, h, [{ x: 80, bar: [P1, O1, B1], arrow: 0, t: ['Jedilnica', 'Knjižnica', 'Delavnice', 'Učilnice 240–289'] }, { x: 590, bar: [B1, O1], arrow: -45 * D, big: '1', t: ['Učilnice 313–358', 'Čitalnica', 'Amfiteater'] }])],
    s3: [0, 488, 1024, 150, (g, w, h) => sign(g, w, h, [{ x: 80, bar: [G1, O1], arrow: -135 * D, t: ['Uprava', 'Tajništvo'] }, { x: 370, bar: [G1], t: ['Svetovalna', 'služba'] }, { x: 690, bar: [P1, O1, B1], arrow: 180 * D, big: 'P', t: ['Glavni vhod', 'Izhod'] }])],
    p1: [0, 638, 250, 354, (g, w, h) => { // framed poster: a cube of rooms
      fill(g, w, h, '#f4f2ec'); const c = ['#d8572a', '#2b333f', '#e9a23b', '#7f8b96', '#b9c3c9', '#3c7fa8']; let k = 0;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const u = 28; poly(g, [[125 + (i - j) * u, 40 + (i + j) * u * 0.55], [125 + (i - j + 1) * u, 40 + (i + j + 1) * u * 0.55], [125 + (i - j) * u, 40 + (i + j + 2) * u * 0.55], [125 + (i - j - 1) * u, 40 + (i + j + 1) * u * 0.55]], c[(k += 2) % 6], '#fff', 2); poly(g, [[125 - 84 + i * u, 86 + i * 15.4 + j * 31], [125 - 84 + (i + 1) * u, 86 + (i + 1) * 15.4 + j * 31], [125 - 84 + (i + 1) * u, 86 + (i + 1) * 15.4 + (j + 1) * 31], [125 - 84 + i * u, 86 + i * 15.4 + (j + 1) * 31]], c[(k + i) % 6], '#fff', 2); poly(g, [[125 + i * u, 132 - i * 15.4 + j * 31], [125 + (i + 1) * u, 132 - (i + 1) * 15.4 + j * 31], [125 + (i + 1) * u, 132 - (i + 1) * 15.4 + (j + 1) * 31], [125 + i * u, 132 - i * 15.4 + (j + 1) * 31]], c[(k + j + 3) % 6], '#fff', 2); }
      txt(g, 'Vsaka soba', 22, 266, 27, '#d8572a', 800); txt(g, 'svoja ideja', 22, 296, 27, '#2b333f', 800); lines(g, 22, 314, 150, 3, 9, '#9aa2a8', 4); }],
    p2: [250, 638, 250, 354, (g, w, h) => { // framed poster: circuit board at night
      g.fillStyle = grad(g, 0, 0, 0, h, '#10213f', '#1d3a63', '#241a3c'); g.fillRect(0, 0, w, h); const r = SC.rng(12); g.lineWidth = 2.4;
      for (let i = 0; i < 24; i++) { let x = 20 + Math.floor(r() * 11) * 20, y = 20 + Math.floor(r() * 10) * 20; g.strokeStyle = ['#4fc3e8', '#e9a23b', '#7db63c'][i % 3]; g.beginPath(); g.moveTo(x, y); disc(g, x, y, 0.1); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 3; j++) { const q = r(); if (q < 0.4) x += 30; else if (q < 0.7) y += 30; else { x += 18; y += 18; } g.lineTo(Math.min(x, 236), Math.min(y, 236)); } g.stroke(); disc(g, Math.min(x, 236), Math.min(y, 236), 4.5, '#fff'); }
      g.fillStyle = '#0c1526'; g.fillRect(88, 88, 74, 74); g.strokeStyle = '#cfd6da'; g.strokeRect(88, 88, 74, 74); txt(g, '42', 125, 137, 34, '#cfd6da', 700, 'center'); txt(g, 'ELEKTRO', 22, 290, 32, '#fff', 800); txt(g, 'tok, ki poganja ideje', 22, 316, 19, '#9fd4ea', 400); }],
    plaque: [500, 638, 210, 386, (g, w, h) => { fill(g, w, h, '#1d1e21'); cog(g, 104, 48, 24, 9, '#cfd2d4', '#1d1e21');
      [['POSLANSTVO', 100, 4], ['VIZIJA', 184, 4], ['VREDNOTE', 268, 2]].forEach(([s, y, n], i) => { txt(g, s, 20, y, 15, '#e6e6e2', 700); lines(g, 20, y + 11, 165, n, 11, 'rgba(230,230,226,.6)', 5 + i, 3); }); disc(g, 172, 312, 20, O1); disc(g, 152, 352, 24, G1); disc(g, 192, 350, 13, B1); }],
    plan: [710, 638, 314, 216, (g, w, h) => { // escape plan as an abstract drawing
      fill(g, w, h, '#b3262b'); g.fillStyle = '#f7f6f2'; g.fillRect(9, 9, w - 18, h - 18); txt(g, 'NAČRT', w / 2, 32, 15, '#b3262b', 700, 'center'); g.fillStyle = '#4f9d5c'; g.fillRect(96, 62, 120, 100); g.fillStyle = '#f7f6f2'; g.fillRect(110, 75, 92, 74); g.fillStyle = '#4f9d5c'; g.fillRect(100, 40, 22, 30); g.fillRect(190, 150, 14, 42); g.strokeStyle = '#3c4046'; g.lineWidth = 1.5; g.strokeRect(110, 75, 92, 74); [[60, 62], [60, 88], [60, 116], [60, 142], [216, 62], [216, 88], [216, 116]].forEach(([x, y]) => g.strokeRect(x, y, 34, 24)); [[126, 166], [156, 166], [130, 42], [156, 42]].forEach(([x, y]) => g.strokeRect(x, y, 26, 20)); g.fillStyle = '#d7e6cf'; g.fillRect(262, 92, 34, 66); disc(g, 270, 102, 3, '#2c62a8'); lines(g, 277, 101, 16, 6, 9, '#6a7076', 6); }],
    rules: [710, 854, 120, 170, (g, w, h) => { fill(g, w, h, '#b3262b'); g.fillStyle = '#f7f6f2'; g.fillRect(6, 6, w - 12, h - 12); lines(g, 24, 22, 80, 9, 9, '#80868c', 8); disc(g, 15, 28, 5, '#2c62a8'); [50, 68, 86].forEach((y) => disc(g, 15, y, 4, null, '#b3262b', 2)); g.fillStyle = '#f0df62'; g.fillRect(12, 108, 96, 42); lines(g, 18, 114, 80, 4, 9, '#7a7138', 9); }],
    n1: [830, 854, 90, 128, (g, w, h) => { fill(g, w, h, '#fbfaf6'); g.fillStyle = B1; g.fillRect(0, 0, w, 22); lines(g, 10, 34, 70, 9, 9, '#8b9096', 21); }],
    n2: [920, 854, 90, 128, (g, w, h) => { fill(g, w, h, '#fbfaf6'); disc(g, 45, 38, 22, O1); lines(g, 10, 74, 70, 5, 9, '#8b9096', 22); }],
    white: [1000, 1000, 20, 20, (g, w, h) => fill(g, w, h, '#f4f3ef')],
  };
  if (CLOSED) delete A.s1; // both its places are in the basement
  const leaflet = (title, sub, c0, c1, art) => (g, w, h) => { g.fillStyle = grad(g, 0, 0, w, h, c0, c1); g.fillRect(0, 0, w, h); art(g, w, h); g.fillStyle = 'rgba(255,255,255,.93)'; g.fillRect(0, h - 58, w, 58); txt(g, title, 8, h - 34, 20, '#1f2a36', 800); txt(g, sub, 8, h - 16, 13, '#4d5a66', 600); };
  const big = (t1, t2, c, art, dark) => (g, w, h) => { fill(g, w, h, dark || '#f4f2ec'); art(g, w, h); txt(g, t1, 20, h - 60, Math.min(33, 400 / t1.length), c, 800); txt(g, t2, 20, h - 34, 18, dark ? '#d9dde0' : '#3c4650', 600); lines(g, 20, h - 22, 150, 2, 8, dark ? 'rgba(255,255,255,.4)' : '#a9b0b6', 7); };
  const B = {
    b0: [0, 0, 256, 341, big('REKA V MRAKU', 'fotografska razstava', '#ee7f3a', (g, w) => { g.fillStyle = grad(g, 0, 10, 0, 220, '#5b2a22', '#c9603a', '#2a1512'); g.fillRect(12, 12, w - 24, 226); g.fillStyle = '#e99a5c'; g.beginPath(); g.moveTo(60, 238); g.bezierCurveTo(40, 170, 200, 160, 120, 112); g.lineTo(150, 112); g.bezierCurveTo(236, 170, 100, 180, 150, 238); g.fill(); poly(g, [[12, 110], [70, 70], [120, 105], [180, 60], [244, 108], [244, 118], [12, 118]], '#24110f'); }, '#17110f')],
    b1: [256, 0, 256, 341, big('GLAVA, ROKE, SRCE', 'nove poti do znanja', '#2b333f', (g, w) => { const r = SC.rng(5); g.strokeStyle = '#59636d'; for (let i = 0; i < 26; i++) { const x = 40 + r() * 176, y = 34 + r() * 190, s = 8 + r() * 18; g.lineWidth = 1.6; if (i % 3 === 0) disc(g, x, y, s, null, '#59636d', 1.6); else if (i % 3 === 1) { g.strokeRect(x - s, y - s * 0.7, s * 2, s * 1.4); } else { g.beginPath(); g.moveTo(x - s, y); g.lineTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.closePath(); g.stroke(); } } })],
    b2: [512, 0, 256, 341, big('ROBOLIGA', 'ekipe se zbirajo v februarju', '#1f6f9c', (g) => { fill(g, 256, 250, '#bfe0ee'); g.fillStyle = '#e6eaec'; g.fillRect(78, 84, 100, 92); g.fillStyle = '#2b333f'; g.fillRect(92, 102, 72, 34); disc(g, 112, 119, 9, '#7fe0a0'); disc(g, 146, 119, 9, '#7fe0a0'); g.fillStyle = '#8b969e'; g.fillRect(122, 54, 12, 30); disc(g, 128, 50, 10, O1); disc(g, 92, 200, 26, '#3a4149'); disc(g, 164, 200, 26, '#3a4149'); disc(g, 92, 200, 11, '#bfc7cc'); disc(g, 164, 200, 11, '#bfc7cc'); })],
    b3: [768, 0, 256, 341, big('KNJIŽNI KLUB', 'vsak torek po pouku', '#4a7a2a', (g) => { fill(g, 256, 250, '#dfe9c6'); ['#d6457c', '#2f9fd8', '#e98a2b', '#5c8f36', '#6b4f9e', '#c9452f'].forEach((c, i) => { g.fillStyle = c; g.save(); g.translate(48 + i * 30, 216); if (i === 5) g.rotate(-0.16); g.fillRect(0, -110 - (i * 37) % 50, 25, 110 + (i * 37) % 50); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(4, -96, 17, 5); g.restore(); }); g.fillStyle = '#8a5a2c'; g.fillRect(20, 216, 216, 10); })],
    l0: [0, 341, 128, 180, leaflet('Strojništvo', 'izberi svojo pot', '#e98a2b', '#b8432a', (g) => { cog(g, 50, 52, 38, 11, 'rgba(255,255,255,.85)', '#c9582a'); cog(g, 98, 88, 24, 9, 'rgba(255,255,255,.6)', '#c9582a'); })],
    l1: [128, 341, 128, 180, leaflet('Elektro', 'tok je v tebi', '#1d3a63', '#2f9fd8', (g) => { poly(g, [[74, 14], [38, 68], [62, 68], [50, 112], [94, 50], [68, 50]], '#ffd84a'); })],
    l2: [256, 341, 128, 180, leaflet('Dan odprtih', 'vrat: 12. februar', '#7db63c', '#3f7f3a', (g) => { g.fillStyle = 'rgba(255,255,255,.88)'; g.fillRect(34, 20, 60, 90); g.fillStyle = '#3f7f3a'; g.fillRect(42, 28, 44, 82); poly(g, [[42, 28], [74, 38], [74, 118], [42, 110]], '#ffe9a8'); disc(g, 68, 78, 3, '#7a5a20'); })],
    l3: [384, 341, 128, 180, leaflet('Krožki', 'po pouku', '#d6457c', '#6b4f9e', (g) => { [[34, 40, 20, '#fff'], [84, 34, 14, '#ffd84a'], [64, 82, 24, '#7fd3ee'], [104, 78, 11, '#fff'], [22, 92, 10, '#ffd84a']].forEach(([x, y, r, c]) => disc(g, x, y, r, c)); })],
    lb: [512, 341, 128, 180, (g, w, h) => { fill(g, w, h, '#f7f6f2'); lines(g, 12, 20, 104, 14, 9, '#a7adb3', 14); g.fillStyle = O1; g.fillRect(0, h - 14, w, 14); }],
    w0: [0, 521, 160, 226, (g, w, h) => { fill(g, w, h, '#fdfdfb'); txt(g, 'Labirint', w / 2, 24, 17, '#222', 700, 'center'); // a real maze, made by walking
      const n = 14, s = 10, r = SC.rng(77), seen = new Set([0]), st = [0], open = new Set(); while (st.length) { const c = st[st.length - 1], x = c % n, y = (c / n) | 0, o = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => x + a >= 0 && x + a < n && y + b >= 0 && y + b < n + 4 && !seen.has(c + a + b * n)); if (!o.length) { st.pop(); continue; } const [a, b] = o[Math.floor(r() * o.length)], d = c + a + b * n; open.add(Math.min(c, d) + (a ? 'e' : 's')); seen.add(d); st.push(d); }
      g.strokeStyle = '#111'; g.lineWidth = 1.6; g.beginPath(); for (let y = 0; y < n + 4; y++) for (let x = 0; x < n; x++) { const c = x + y * n, X = 10 + x * s, Y = 34 + y * s; if (!open.has(c + 'e') && !(c === n * (n + 4) - 1)) { g.moveTo(X + s, Y); g.lineTo(X + s, Y + s); } if (!open.has(c + 's')) { g.moveTo(X, Y + s); g.lineTo(X + s, Y + s); } } g.moveTo(10, 44); g.lineTo(10, 214); g.moveTo(10, 34); g.lineTo(150, 34); g.stroke(); }],
    w1: [160, 521, 160, 226, (g, w, h) => { fill(g, w, h, '#fdfdfb'); txt(g, 'Nariši po točkah', w / 2, 24, 15, '#222', 700, 'center'); const p = [[80, 48], [94, 88], [136, 88], [102, 114], [116, 156], [80, 130], [44, 156], [58, 114], [24, 88], [66, 88]]; p.forEach(([x, y], i) => { disc(g, x, y, 2.4, '#111'); txt(g, String(i + 1), x + 4, y - 4, 10, '#444'); }); lines(g, 16, 182, 128, 4, 9, '#b9bec3', 5); }],
    w2: [320, 521, 160, 226, (g, w, h) => { fill(g, w, h, '#fdfdfb'); txt(g, 'Pobarvaj robota', w / 2, 24, 15, '#222', 700, 'center'); g.strokeStyle = '#111'; g.lineWidth = 2; g.strokeRect(52, 44, 56, 44); disc(g, 68, 64, 6, null, '#111'); disc(g, 92, 64, 6, null, '#111'); g.strokeRect(66, 77, 28, 5); g.strokeRect(42, 94, 76, 66); g.strokeRect(22, 98, 14, 50); g.strokeRect(124, 98, 14, 50); g.strokeRect(52, 166, 20, 40); g.strokeRect(88, 166, 20, 40); cog(g, 80, 126, 18, 8, '#e6e6e6', '#fff'); }],
    w3: [480, 521, 160, 226, (g, w, h) => { fill(g, w, h, '#fdfdfb'); txt(g, 'Sudoku', w / 2, 24, 17, '#222', 700, 'center'); const s = 15, X = 12, Y = 38; for (let i = 0; i < 10; i++) { g.fillStyle = '#111'; const t = i % 3 ? 1 : 2.4; g.fillRect(X + i * s, Y, t, 136); g.fillRect(X, Y + i * s, 136, t); } const r = SC.rng(9); for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if (r() < 0.36) txt(g, String(((x + (y % 3) * 3 + ((y / 3) | 0)) % 9) + 1), X + x * s + 5, Y + y * s + 12.5, 11, '#111', 600); lines(g, 12, 190, 130, 3, 9, '#b9bec3', 6); }],
    scr: [640, 521, 384, 226, (g, w, h) => { g.fillStyle = grad(g, 0, 0, 0, h, '#e9eef0', '#c9d6d2'); g.fillRect(0, 0, w, h); fill(g, w, 40, '#b3262b'); txt(g, 'Kaj naj natisnem?', w / 2, 29, 24, '#fff', 700, 'center'); [['Labirint', '#3c7fa8'], ['Zvezda', '#c98a1e'], ['Robot', '#4a7a2a'], ['Sudoku', '#6b4f9e']].forEach(([s, c], i) => { const x = 14 + (i % 2) * 182, y = 52 + (i >> 1) * 86; g.fillStyle = c; g.fillRect(x, y, 172, 76); txt(g, s, x + 86, y + 48, 27, '#fff', 700, 'center'); }); }],
    side: [0, 747, 90, 277, (g, w, h) => { fill(g, w, h, '#f1f1ee'); g.save(); g.translate(26, 10); g.rotate(PI / 2); txt(g, 'tiskomat', 0, 0, 58, '#b3262b', 800); g.restore(); }],
    top: [90, 747, 150, 150, (g, w, h) => { fill(g, w, h, '#b3262b'); g.fillStyle = '#fff'; g.fillRect(12, 14, 126, 122); txt(g, 'Natisni', 22, 48, 26, '#b3262b', 800); txt(g, 'svoj list', 22, 74, 22, '#2b333f', 700); lines(g, 22, 90, 66, 4, 10, '#a7adb3', 5); g.fillStyle = '#2b333f'; g.fillRect(100, 62, 28, 62); g.fillStyle = '#7fd3ee'; g.fillRect(103, 66, 22, 50); }],
    cork: [240, 747, 380, 277, (g, w, h) => { fill(g, w, h, '#96663a'); const r = SC.rng(41); for (let i = 0; i < 5200; i++) { g.fillStyle = ['rgba(60,32,12,.28)', 'rgba(220,170,110,.22)', 'rgba(30,14,4,.18)'][i % 3]; g.fillRect(r() * w, r() * h, 2, 2); } [[18, 20, 96, 134, '#fbfaf6', B1], [128, 34, 92, 64, '#fff3c4', O1], [236, 18, 124, 92, '#fbfaf6', G1], [132, 118, 88, 124, '#fbfaf6', P1], [240, 126, 82, 116, '#dff0f8', '#2c62a8'], [28, 172, 84, 62, '#fbe1ea', P1]].forEach(([x, y, a, b, c, d], i) => { g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.05); g.fillStyle = 'rgba(20,10,4,.35)'; g.fillRect(3, 4, a, b); g.fillStyle = c; g.fillRect(0, 0, a, b); g.fillStyle = d; g.fillRect(8, 10, a - 16, b * 0.16); lines(g, 8, 18 + b * 0.18, a - 18, Math.floor((b * 0.76) / 9) - 1, 9, 'rgba(70,76,84,.55)', 30 + i); disc(g, a / 2, 5, 4, ['#c9302c', '#2c62a8', '#f0c040'][i % 3]); g.restore(); }); }],
    vent: [620, 747, 90, 90, (g, w, h) => { fill(g, w, h, '#f1f1ee'); disc(g, 45, 45, 38, '#8f9496'); for (let i = 0; i < 24; i++) { const a = i * PI / 12; g.strokeStyle = '#2b2e30'; g.lineWidth = 4; g.beginPath(); g.moveTo(45 + Math.cos(a) * 12, 45 + Math.sin(a) * 12); g.lineTo(45 + Math.cos(a) * 34, 45 + Math.sin(a) * 34); g.stroke(); } disc(g, 45, 45, 24, null, '#8f9496', 3); }],
    mirror: [710, 747, 128, 224, (g, w, h) => { g.fillStyle = grad(g, 0, 0, 0, h * 0.5, '#c4cfcb', '#93a19d'); g.fillRect(0, 0, w, h * 0.52); g.fillStyle = grad(g, 0, h * 0.5, 0, h, '#54443a', '#7d6350', '#b09a80'); g.fillRect(0, h * 0.5, w, h * 0.5); g.fillStyle = '#2c2522'; g.fillRect(0, h * 0.5, w, 7); g.fillStyle = 'rgba(230,240,240,.85)'; g.fillRect(22, h * 0.56, 60, 4); g.fillRect(70, h * 0.61, 40, 3); g.strokeStyle = '#3f87a5'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, h * 0.72); g.lineTo(w, h * 0.86); g.stroke(); poly(g, [[0, 60], [50, 0], [74, 0], [0, 96]], 'rgba(255,255,255,.22)'); }],
    art: [838, 747, 160, 160, (g, w, h) => { g.fillStyle = grad(g, 0, 0, 0, h, '#f3b562', '#e4706a', '#5d3f78'); g.fillRect(0, 0, w, h); disc(g, 108, 54, 20, '#fff2cf'); poly(g, [[0, 112], [42, 58], [76, 98], [112, 70], [160, 116], [160, 160], [0, 160]], '#46355f'); poly(g, [[0, 134], [60, 104], [160, 140], [160, 160], [0, 160]], '#2a2444'); }],
    white: [1000, 1000, 20, 20, (g, w, h) => fill(g, w, h, '#f4f3ef')],
    red: [970, 1000, 20, 20, (g, w, h) => fill(g, w, h, '#b3262b')],
  };
  const sheet = (id, cells) => K.mat('#ffffff', { rough: 0.6, map: K.canvasTex('en:' + id, 1024, 1024, (g) => { Object.values(cells).forEach(([x, y, w, h, f]) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(g, w, h); g.restore(); }); }) });
  const sheetA = () => sheet('A', A), sheetB = () => sheet('B', B);
  const setUV = (geo, from, to, c) => { const u = geo.attributes.uv; for (let i = from; i < to; i++) u.setXY(i, (c[0] + 0.6 + u.getX(i) * (c[2] - 1.2)) / 1024, 1 - (c[1] + 0.6 + (1 - u.getY(i)) * (c[3] - 1.2)) / 1024); return geo; };
  // Flat print from a sheet, facing +z before ry. x, y, z = centre
  function print(g, cells, n, w, h, x, y, z, ry, rx) { const me = new THREE.Mesh(K.geo('en:' + (cells === A ? 'A' : 'B') + n, () => setUV(new THREE.PlaneGeometry(1, 1), 0, 4, cells[n])), cells === A ? sheetA() : sheetB()); me.position.set(x, y, z); me.scale.set(w, h, 1); me.rotation.set(rx || 0, ry || 0, 0, 'YXZ'); g.add(me); return me; }
  // Box whose faces come from a sheet: f = {px,nx,py,ny,pz,nz: cell name}, the rest is white. y = bottom
  function printBox(g, key, f, w, h, d, x, y, z) { const me = new THREE.Mesh(K.geo('en:bx' + key, () => { const q = new THREE.BoxGeometry(1, 1, 1); ['px', 'nx', 'py', 'ny', 'pz', 'nz'].forEach((s, i) => setUV(q, i * 4, i * 4 + 4, B[f[s] || 'white'])); return q; }), sheetB()); me.position.set(x, y + h / 2, z); me.scale.set(w, h, d); g.add(me); return me; }

  const octPts = (w, h, c) => [[-w / 2, -h / 2 + c], [-w / 2, h / 2 - c], [-w / 2 + c, h / 2], [w / 2 - c, h / 2], [w / 2, h / 2 - c], [w / 2, -h / 2 + c], [w / 2 - c, -h / 2], [-w / 2 + c, -h / 2]].map(([x, y]) => new THREE.Vector2(x, y));
  // Eight-sided black frame with a print behind it; back at z = 0, facing +z
  function octagon(g, w, h, c, dep, cell, x, y, z, ry) {
    const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = ry || 0; g.add(o);
    const s = new THREE.Shape(octPts(w, h, c)); s.holes.push(new THREE.Path(octPts(w - 0.13, h - 0.13, c - 0.035))); o.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: dep, bevelEnabled: false }), K.mat('#1c1512', { rough: 0.45 })));
    const q = new THREE.ShapeGeometry(new THREE.Shape(octPts(w - 0.12, h - 0.12, c - 0.03))), p = q.attributes.position, u = q.attributes.uv, k = B[cell]; for (let i = 0; i < p.count; i++) u.setXY(i, (k[0] + (p.getX(i) / w + 0.5) * k[2]) / 1024, 1 - (k[1] + (0.5 - p.getY(i) / h) * k[3]) / 1024);
    const m = new THREE.Mesh(q, sheetB()); m.position.z = dep * 0.45; o.add(m); return o;
  }

  /* ================= the mural ================= */
  function mural(g, W, H) {
    g.fillStyle = grad(g, 0, 0, W, 0, '#3a2712', '#8a6a34', '#d9c59a', '#8f6a3c', '#6d4522', '#4a2c16'); g.fillRect(0, 0, W, H);
    const r = SC.rng(19), vx = W * 0.33, vy = H * 0.48; g.lineCap = 'round';
    for (let i = 0; i < 520; i++) { const a = r() * PI * 2, d0 = 60 + r() * 380, l = 60 + r() * 240, c = Math.cos(a), s = Math.sin(a) * 0.72; g.strokeStyle = ['rgba(255,238,196,', 'rgba(40,24,10,', 'rgba(196,146,76,', 'rgba(96,84,40,'][i % 4] + (0.03 + r() * 0.09).toFixed(3) + ')'; g.lineWidth = 5 + r() * 26; g.beginPath(); g.moveTo(vx + c * d0, vy + s * d0); g.lineTo(vx + c * (d0 + l), vy + s * (d0 + l)); g.stroke(); }
    for (let i = 0; i < 22; i++) { g.fillStyle = `rgba(30,18,8,${0.05 + r() * 0.1})`; const x = i < 12 ? r() * W * 0.2 : W * (0.62 + r() * 0.38); g.fillRect(x, 0, 8 + r() * 46, H); }
    let q = g.createRadialGradient(vx, vy, 10, vx, vy, 330); q.addColorStop(0, 'rgba(255,252,238,.95)'); q.addColorStop(0.35, 'rgba(255,240,205,.5)'); q.addColorStop(1, 'rgba(255,230,180,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
    q = grad(g, vx - 80, 0, vx + 80, 0, 'rgba(255,255,248,0)', 'rgba(255,255,248,.75)', 'rgba(255,255,248,0)'); g.fillStyle = q; g.fillRect(vx - 80, H * 0.12, 160, H * 0.8);

    const LT = '#eef0ef', MD = '#b9bec0', DK = '#23262a', ED = '#43484d';
    const shell = (pts, x0, x1) => { // white armour plate with soft shading and a dark edge
      g.save(); g.shadowColor = 'rgba(15,8,2,.45)'; g.shadowBlur = 16; g.shadowOffsetX = 5; g.shadowOffsetY = 7; g.beginPath(); const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (!i) { const z = pts[n - 1]; g.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); } g.quadraticCurveTo(a[0], a[1], mx, my); } g.closePath(); g.fillStyle = grad(g, x0, 0, x1, 0, MD, '#ffffff', LT, '#9aa0a3'); g.fill(); g.restore(); g.strokeStyle = ED; g.lineWidth = 2.2; g.stroke(); };
    const joint = (x, y, R) => { disc(g, x, y, R, DK, '#0e0f11', 2); disc(g, x, y, R * 0.7, null, '#7e858a', 2.4); disc(g, x, y, R * 0.34, '#8d9498'); disc(g, x, y, R * 0.12, '#17181a'); };
    const limb = (a, b, w0, w1) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, P = (t, s) => [a[0] + dx * t + nx * s, a[1] + dy * t + ny * s]; g.strokeStyle = DK; g.lineWidth = Math.min(w0, w1) * 0.8; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); const pts = [P(0.1, -w0 * 0.55), P(0.3, -w0), P(0.62, -w1 * 1.02), P(0.93, -w1 * 0.7), P(0.93, w1 * 0.7), P(0.62, w1), P(0.3, w0 * 0.96), P(0.1, w0 * 0.55)], xs = pts.map((p) => p[0]); shell(pts, Math.min(...xs), Math.max(...xs)); g.strokeStyle = 'rgba(50,56,60,.6)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(...P(0.52, -w1)); g.lineTo(...P(0.56, 0)); g.lineTo(...P(0.52, w1)); g.stroke(); };
    // far leg stubs, hips, spine
    g.strokeStyle = DK; g.lineWidth = 34; g.beginPath(); g.moveTo(655, 360); g.lineTo(655, 560); g.stroke(); for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#6d7478' : '#34383c'; g.fillRect(628, 366 + i * 15, 54, 9); }
    [-1, 1].forEach((s) => { g.strokeStyle = '#565d62'; g.lineWidth = 7; g.beginPath(); g.moveTo(655 + s * 46, 372); g.quadraticCurveTo(655 + s * 26, 440, 655 + s * 50, 520); g.stroke(); });
    joint(655, 486, 33); shell([[590, 520], [560, 580], [572, 690], [640, 690], [644, 560], [626, 516]], 556, 646); shell([[720, 520], [750, 580], [738, 690], [670, 690], [666, 560], [684, 516]], 664, 754); joint(604, 560, 22); joint(706, 560, 22);
    // chest
    g.fillStyle = DK; poly(g, [[560, 190], [750, 190], [736, 330], [690, 372], [620, 372], [574, 330]], DK);
    shell([[552, 172], [640, 186], [652, 262], [640, 318], [592, 326], [546, 276]], 540, 656); shell([[758, 172], [670, 186], [658, 262], [670, 318], [718, 326], [764, 276]], 654, 768); shell([[596, 334], [714, 334], [698, 384], [655, 396], [612, 384]], 590, 720);
    g.fillStyle = '#17181a'; g.fillRect(647, 200, 16, 118); disc(g, 655, 232, 11, '#ffcf7a'); disc(g, 655, 232, 5, '#fff8e2'); g.strokeStyle = 'rgba(60,66,70,.6)'; g.lineWidth = 2; [[566, 226, 632, 236], [744, 226, 678, 236], [572, 290, 636, 296], [738, 290, 674, 296]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); });
    // neck and head
    g.strokeStyle = '#3b4045'; g.lineWidth = 30; g.beginPath(); g.moveTo(655, 186); g.lineTo(652, 138); g.stroke(); [-12, 0, 12].forEach((o) => { g.strokeStyle = '#80878c'; g.lineWidth = 3; g.beginPath(); g.moveTo(655 + o, 184); g.lineTo(652 + o * 0.8, 140); g.stroke(); });
    shell([[604, 62], [622, 22], [668, 14], [704, 40], [708, 92], [688, 136], [654, 150], [620, 136], [602, 100]], 598, 712); poly(g, [[606, 72], [692, 66], [690, 98], [660, 106], [608, 100]], '#15171a', '#3b4045', 2); disc(g, 630, 87, 6.5, '#ffd98f'); disc(g, 666, 85, 6.5, '#ffd98f'); disc(g, 700, 84, 13, DK, '#7e858a', 2.4); g.strokeStyle = 'rgba(50,56,60,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(628, 122); g.lineTo(676, 120); g.stroke();
    // raised arm with a wheel, hanging arm
    limb([548, 226], [432, 318], 30, 24); limb([428, 322], [412, 176], 25, 18); joint(550, 218, 30); joint(429, 322, 23); shell([[520, 176], [556, 160], [584, 186], [572, 226], [532, 236], [512, 208]], 510, 586);
    limb([764, 226], [834, 384], 30, 24); limb([838, 390], [828, 560], 26, 17); joint(762, 218, 30); joint(837, 388, 23); shell([[788, 176], [752, 160], [726, 186], [738, 226], [778, 236], [798, 208]], 724, 800);
    [[-15, 34], [-5, 42], [6, 42], [16, 33]].forEach(([o, l]) => { g.strokeStyle = DK; g.lineWidth = 9; g.beginPath(); g.moveTo(828 + o * 0.7, 566); g.lineTo(827 + o * 1.2, 566 + l * 0.55); g.lineTo(824 + o * 1.1, 566 + l); g.stroke(); g.strokeStyle = '#cfd3d5'; g.lineWidth = 4; g.stroke(); }); joint(828, 562, 14);
    cog(g, 400, 92, 74, 16, '#2b2f33', '#c9a05a'); disc(g, 400, 92, 52, null, '#8d9498', 5); for (let i = 0; i < 8; i++) { const a = i * PI / 4; g.strokeStyle = '#59605f'; g.lineWidth = 9; g.beginPath(); g.moveTo(400 + Math.cos(a) * 20, 92 + Math.sin(a) * 20); g.lineTo(400 + Math.cos(a) * 52, 92 + Math.sin(a) * 52); g.stroke(); disc(g, 400 + Math.cos(a + 0.39) * 60, 92 + Math.sin(a + 0.39) * 60, 4, '#a9afb2'); } joint(400, 92, 20);
    [[-20, -30], [-7, -40], [8, -38]].forEach(([o, l]) => { g.strokeStyle = DK; g.lineWidth = 10; g.beginPath(); g.moveTo(411 + o * 0.5, 168); g.lineTo(408 + o * 1.3, 168 + l); g.stroke(); g.strokeStyle = '#cfd3d5'; g.lineWidth = 4; g.stroke(); }); joint(411, 170, 14);
    // banner
    const y = H - 84; fill2(g, 0, y, W, 84, '#24262d'); g.fillStyle = '#5b5f68'; g.fillRect(0, y, W, 2); cog(g, 268, y + 44, 23, 9, '#e9ebec', '#24262d'); txt(g, 'TEHNIŠKA ŠOLA', 306, y + 60, 48, '#f2f3f3', 400); txt(g, 'ZNANJE, IDEJE,', 686, y + 38, 19, '#aeb4ba', 400); txt(g, 'SPRETNE ROKE', 686, y + 60, 19, '#aeb4ba', 400);
  }
  const fill2 = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

  /* ================= own things ================= */
  const L4 = [0, 1, 2, 3];
  const NEWS = ['A leaflet about mechanical engineering: gears, lathes and how to become a master of both.', 'A leaflet about electrical engineering: "The current is in you."', 'Open day on 12 February. Everybody is welcome.', 'After-school clubs: robotics, chess, climbing, choir and photography.'];
  SC.type('en_leaflet', { label: 'Leaflet', size: [0.15, 0.21, 0.03], colors: { main: '#ffffff' }, props: { v: 0 }, mass: 0.15, build(g, w, h, d, S, p) { const o = printBox(g, 'l' + p.v, { pz: 'l' + p.v, nz: 'lb' }, w - 0.004, h - 0.002, 0.004, 0, 0.001, 0); o.rotation.x = -0.11; }, tip: 'E: read', use: (r) => SC.say(NEWS[r.it.props.v] || NEWS[0]), heldTip: 'E: read', useHeld: (r) => { SC.sound('page'); SC.say(NEWS[r.it.props.v] || NEWS[0]); } });
  SC.type('en_sheet', { label: 'Printed sheet', size: [0.21, 0.01, 0.297], colors: { main: '#ffffff' }, props: { v: 0 }, mass: 0.15, build(g, w, h, d, S, p) { printBox(g, 'w' + p.v, { py: 'w' + p.v }, w, 0.004, d, 0, 0.002, 0); }, heldTip: 'E: fold a paper plane', useHeld: (r) => {
    if (!has('paper_plane')) { SC.sound('paper'); SC.say(['A maze. The way out is at the bottom right.', 'Join the dots: it becomes a star.', 'A robot to colour in.', 'A sudoku.'][r.it.props.v]); return; }
    const p = SC.held; const { x, y, z } = p; SC.remove(p); SC.sound('paper'); const n = SC.spawn('paper_plane', x, y + 0.05, z, {}, [0, 0, 0]); if (n) SC.grab(n);
  } });
  SC.type('en_stand', { label: 'Poster stand', size: [1.08, 1.92, 0.5], colors: { main: '#e9e8e4' }, props: { v: 0 }, mass: 9, shapes: [[1.04, 1.2, 0.035, 0, 0.7, 0], [0.035, 1.88, 0.035, -0.52, 0.02, 0], [0.035, 1.88, 0.035, 0.52, 0.02, 0], [0.05, 0.035, 0.5, -0.515, 0, 0], [0.05, 0.035, 0.5, 0.515, 0, 0]], build(g, w, h, d, S, p) {
    const m = K.mat('#a9adb0', { rough: 0.35, metal: 0.6 }); [-1, 1].forEach((s) => { K.box(g, 0.032, h - 0.02, 0.032, s * 0.52, 0.02, 0, m); K.box(g, 0.04, 0.03, d, s * 0.515, 0, 0, m); }); K.box(g, 1.01, 1.18, 0.022, 0, 0.71, 0, S('main', { rough: 0.7 })); K.box(g, 1.01, 0.02, 0.03, 0, 0.695, 0, m); K.box(g, 1.01, 0.02, 0.03, 0, 1.885, 0, m);
    print(g, B, 'b' + p.v, 0.76, 1.012, 0, 1.3, 0.0135); print(g, B, 'b' + ((p.v + 2) % 4), 0.76, 1.012, 0, 1.3, -0.0135, PI);
  } });
  SC.type('en_plant', { label: 'Plant', size: [0.5, 1.35, 0.5], colors: { main: '#3f7a35', pot: '#d9d6cd' }, mass: 14, shapes: [[0.34, 0.34, 0.34, 0, 0, 0], [0.1, 0.4, 0.1, 0, 0.34, 0], [0.4, 0.6, 0.4, 0, 0.74, 0]], build(g, w, h, d, S) {
    K.cyl(g, 0.13, 0.34, 0, 0.17, 0, S('pot', { rough: 0.5 }), { r2: 0.17, seg: 14 }); K.cyl(g, 0.155, 0.01, 0, 0.337, 0, K.mat('#3b2a1c', { rough: 1 }), { seg: 14 }); const r = SC.rng(8), leaf = S('main', { rough: 0.5, side: THREE.DoubleSide }), wood = K.mat('#6b4d2f', { rough: 0.8 });
    [[0, 0], [0.05, 0.03], [-0.04, 0.05]].forEach(([x, z], k) => { const T = 0.95 + k * 0.12; K.rod(g, [x, 0.33, z], [x * 2.4, T, z * 2.2], 0.011, wood, 5); for (let i = 0; i < 11; i++) { const a = i * 2.4 + k, y = 0.62 + (T - 0.52) * i / 11, l = 0.17 + r() * 0.09, m = new THREE.Mesh(K.geo('en:leaf', () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.28, 0.45, 0, 1); s.quadraticCurveTo(-0.28, 0.45, 0, 0); return new THREE.ShapeGeometry(s, 4); }), leaf); m.position.set(x * 2, y, z * 2); m.scale.set(l, l, l); m.rotation.set(0.7 + r() * 0.8, a, 0, 'YXZ'); g.add(m); } });
  } });
  SC.type('en_umbrella_stand', { label: 'Umbrella stand', size: [0.3, 0.5, 0.3], colors: { main: '#2b2d30' }, mass: 6, tip: '', shapes: [[0.3, 0.02, 0.3, 0, 0, 0], [0.3, 0.5, 0.014, 0, 0, 0.143], [0.3, 0.5, 0.014, 0, 0, -0.143], [0.014, 0.5, 0.3, 0.143, 0, 0], [0.014, 0.5, 0.3, -0.143, 0, 0]], build(g, w, h, d, S) { const m = S('main', { rough: 0.4, metal: 0.4 }); K.box(g, w, 0.02, d, 0, 0, 0, m); [[w, 0.014, 0, d / 2 - 0.007], [w, 0.014, 0, -d / 2 + 0.007], [0.014, d, w / 2 - 0.007, 0], [0.014, d, -w / 2 + 0.007, 0]].forEach(([a, b, x, z]) => { K.box(g, a, 0.34, b, x, 0, z, m); K.box(g, a, 0.03, b, x, h - 0.03, z, m); }); [-1, 1].forEach((a) => [-1, 1].forEach((b) => K.box(g, 0.014, h, 0.014, a * (w / 2 - 0.007), 0, b * (d / 2 - 0.007), m))); } });
  SC.type('en_ball', { label: 'Ball', size: [0.22, 0.22, 0.22], colors: { main: '#f2f1ec' }, round: 'ball', bounce: 0.8, mass: 0.45, build(g, w, h, d, S) { K.sphere(g, w / 2, 0, w / 2, 0, S('main', { rough: 0.5 })); K.torus(g, w / 2 - 0.004, 0.006, 0, w / 2, 0, K.mat('#22303c')); } });

  /* ================= floor pieces ================= */
  const perf = () => window.RE.sfShare(K.mat('#ffffff', { rough: 0.9, map: K.canvasTex('en:perf', 64, 64, (g) => { fill(g, 64, 64, '#2d2e30'); [[16, 16], [48, 48]].forEach(([x, y]) => { disc(g, x, y, 10, '#101012'); disc(g, x, y + 1, 10, null, '#4a4b4e', 1.5); }); }, true) }), 'rubber');
  const ribs = () => window.RE.sfShare(K.mat('#ffffff', { rough: 0.98, map: K.canvasTex('en:ribs', 64, 64, (g) => { fill(g, 64, 64, '#303236'); for (let i = 0; i < 4; i++) { g.fillStyle = '#1e1f22'; g.fillRect(0, i * 16, 64, 6); } const r = SC.rng(4); for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.2)'; g.fillRect(r() * 64, r() * 64, 2, 1); } }, true) }), 'rubber');
  function flat(g, m, x0, z0, x1, z1, y, s) { const q = new SC.Mesher(); q.quad(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, 1, 0], [[x0 / s, z0 / s], [x1 / s, z0 / s], [x1 / s, z1 / s], [x0 / s, z1 / s]]); g.add(q.build()); }
  const rubber = () => K.mat('#1b1c1e', { rough: 0.85 });
  function guide(g, pts) { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], L = Math.hypot(c - a, d - b), ang = Math.atan2(c - a, d - b); [-0.09, 0, 0.09].forEach((o) => K.box(g, 0.034, 0.005, L + 0.03, (a + c) / 2 + Math.cos(ang) * o, 0, (b + d) / 2 - Math.sin(ang) * o, rubber(), { rot: [0, ang, 0] })); } }
  function dots(g, x, z, n) { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) K.cyl(g, 0.017, 0.005, x + (i - (n - 1) / 2) * 0.075, 0.0025, z + (j - (n - 1) / 2) * 0.075, rubber(), { seg: 6 }); }

  /* ================= information kiosk ================= */
  const DAYS = ['nedelja', 'ponedeljek', 'torek', 'sreda', 'četrtek', 'petek', 'sobota'], MON = ['januar', 'februar', 'marec', 'april', 'maj', 'junij', 'julij', 'avgust', 'september', 'oktober', 'november', 'december'];
  const QUIZ = [['Kaj meri ampermeter?', ['Napetost', 'Električni tok', 'Upornost'], 1], ['Koliko stopinj ima pravi kot?', ['45', '90', '180'], 1], ['S čim najbolj natančno izmeriš premer gredi?', ['Z metrom', 'Z ravnilom', 'Z mikrometrom'], 2], ['Koliko bitov ima en bajt?', ['8', '10', '16'], 0], ['Katera kovina je pri sobni temperaturi tekoča?', ['Svinec', 'Kositer', 'Živo srebro'], 2], ['Enota za moč je …', ['vat', 'newton', 'volt'], 0]];
  const MENU = [['Zelenjavna juha', 'Testenine s paradižnikovo omako', 'Zelena solata', 'Jabolko'], ['Bučna juha', 'Pečenka, krompir', 'Zeljna solata', 'Jogurt'], ['Goveja juha z rezanci', 'Ajdovi žganci z zelenjavo', 'Rdeča pesa', 'Hruška'], ['Porova juha', 'Rižota z gobami', 'Mešana solata', 'Skutin zavitek'], ['Paradižnikova juha', 'Pečena riba, blitva', 'Kumarična solata', 'Mandarina']];
  const TABS = ['Domov', 'Vreme', 'Zemljevid', 'Kviz', 'Jedilnik'], W = 512, H = 912, NAV = 822;
  const LEVELS = [['B', 'Klet'], ['G', 'Pritličje'], ['F', '1. nadstropje']].slice(CLOSED ? 1 : 0), LW = 480 / LEVELS.length; // floor buttons of the map page
  const kioskState = { page: 0, level: 'G', q: 0, score: 0, pick: -1, day: -1, t: 0 };
  const round = (g, x, y, w, h, r, c) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fillStyle = c; g.fill(); };
  const cloud = (g, x, y, s, c) => { g.fillStyle = c; [[-0.5, 0, 0.36], [0, -0.22, 0.48], [0.5, 0, 0.36], [0, 0.08, 0.4]].forEach(([a, b, r]) => { g.beginPath(); g.arc(x + a * s, y + b * s, r * s, 0, PI * 2); g.fill(); }); };
  const sunny = (g, x, y, s) => { disc(g, x, y, s * 0.42, '#ffcf4a'); for (let i = 0; i < 8; i++) { const a = i * PI / 4; g.strokeStyle = '#ffcf4a'; g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(x + Math.cos(a) * s * 0.56, y + Math.sin(a) * s * 0.56); g.lineTo(x + Math.cos(a) * s * 0.78, y + Math.sin(a) * s * 0.78); g.stroke(); } };
  const sky = (g, k, x, y, s) => { if (k === 0) sunny(g, x, y, s); else { if (k === 1) sunny(g, x + s * 0.3, y - s * 0.3, s * 0.8); cloud(g, x, y, s * 0.8, k === 3 ? '#9fb0c4' : '#eef3f8'); if (k > 1) for (let i = 0; i < 3; i++) { if (k === 2) disc(g, x - s * 0.35 + i * s * 0.35, y + s * 0.62, s * 0.07, '#fff'); else { g.strokeStyle = '#7fc4ee'; g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(x - s * 0.3 + i * s * 0.35, y + s * 0.45); g.lineTo(x - s * 0.4 + i * s * 0.35, y + s * 0.75); g.stroke(); } } } };
  const maps = {};
  const COLOR = { corridor: '#8cc79a', hall: '#f3c77a', lobby: '#7db63c', classroom: '#cfe0f0', library: '#e3cdea', lecture: '#cfd6f3', office: '#ece4d2', workshop: '#f0cfb4', elab: '#f7e6a6', gym: '#f3b98a', kitchen: '#f2d3d8', canteen: '#f2d3d8', wc: '#c3e6e8', lab: '#ffd0a0', stairs: '#b9bfc5', shelter: '#d9d6cc', amphi: '#cfd6f3', staff: '#ece4d2', terrace: '#cde8c0' };
  function mapPic(L) { // floor plan drawn from the real rooms of the model
    if (maps[L]) return maps[L]; const rs = SC.plan.rooms.filter((r) => r.L === L); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; rs.forEach((r) => { a = Math.min(a, r.x0); b = Math.min(b, r.z0); c = Math.max(c, r.x1); d = Math.max(d, r.z1); });
    const s = Math.min(480 / (c - a), 520 / (d - b)), ox = 256 - (a + c) / 2 * s, oy = 262 - (b + d) / 2 * s, cv = document.createElement('canvas'); cv.width = W; cv.height = 524; const g = cv.getContext('2d');
    rs.forEach((r) => { g.fillStyle = COLOR[r.kind] || '#e2e2de'; g.fillRect(ox + r.x0 * s, oy + r.z0 * s, r.w * s, r.d * s); g.strokeStyle = '#4a545e'; g.lineWidth = 1.2; g.strokeRect(ox + r.x0 * s, oy + r.z0 * s, r.w * s, r.d * s); });
    const lab = { G: [['G-DIN', 'Jedilnica'], ['G-LIB', 'Knjižnica'], ['G-289', '289'], ['G-LOB', 'Vhod'], ['G-LAB', 'Lab'], ['G-KIT', 'Kuhinja']], B: [['B-GYM', 'Športna dvorana'], ['B-LOB', 'Garderobe'], ['B-S4', 'Kotlovnica']], F: [['F-AMF', 'Amfiteater'], ['F-CIT', 'Čitalnica'], ['F-ZBO', 'Zbornica']] }[L]; lab.forEach(([id, t]) => { const r = SC.plan.byId[id]; if (r) txt(g, t, ox + (r.x0 + r.x1) / 2 * s, oy + (r.z0 + r.z1) / 2 * s + 5, 15, '#1f2a36', 700, 'center'); });
    return (maps[L] = { cv, s, ox, oy });
  }
  function drawKiosk(g) {
    const s = kioskState, d = new Date(); fill(g, W, H, '#f3f5f8'); g.fillStyle = grad(g, 0, 0, W, 0, '#16357a', '#24509f'); g.fillRect(0, 0, W, 196);
    round(g, 24, 26, 62, 92, 10, '#e9eef6'); disc(g, 42, 58, 7, '#16357a'); disc(g, 68, 58, 7, '#16357a'); g.fillStyle = '#16357a'; g.fillRect(40, 82, 30, 6); g.fillStyle = '#e9eef6'; g.fillRect(52, 12, 6, 14); disc(g, 55, 11, 6, '#ff9d3c');
    txt(g, pad(d.getHours()) + ':' + pad(d.getMinutes()), 104, 88, 76, '#fff', 700); txt(g, pad(d.getSeconds()), 312, 54, 24, '#b9cbf0', 600); txt(g, DAYS[d.getDay()] + ', ' + d.getDate() + '. ' + MON[d.getMonth()], 106, 120, 20, '#dfe8fb', 600); sky(g, 1, 392, 72, 40); txt(g, '3°', 440, 92, 52, '#fff', 600);
    for (let i = 0; i < 6; i++) { const h = (d.getHours() + 1 + i) % 24; txt(g, h + 'h', 34 + i * 80, 164, 17, '#c9d8f5', 600); sky(g, [1, 2, 2, 1, 0, 0][i], 80 + i * 80, 160, 17); } g.fillStyle = '#e8584f'; g.fillRect(0, 188, W, 8);
    if (s.page === 0) {
      g.fillStyle = grad(g, 24, 220, 488, 400, '#57b3dc', '#7db63c', '#f3b562', '#d6457c'); g.fillRect(24, 220, 464, 190); disc(g, 120, 300, 46, 'rgba(255,255,255,.65)'); poly(g, [[190, 400], [270, 250], [350, 400]], 'rgba(255,255,255,.55)'); g.save(); g.translate(412, 310); g.rotate(0.4); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(-40, -40, 80, 80); g.restore();
      round(g, 24, 430, 92, 26, 13, '#24509f'); txt(g, 'Novice', 70, 449, 16, '#fff', 700, 'center'); txt(g, 'Pozdravljeni v šoli!', 24, 498, 36, '#1f2a36', 800);
      ['Oglejte si jedilnico, knjižnico', 'in delavnico. Kar vidite, lahko', 'primete, odprete in preizkusite.'].forEach((t, i) => txt(g, t, 24, 534 + i * 29, 21, '#4b5763', 400));
      const b = d.getHours() * 60 + d.getMinutes(), t0 = 450, n = Math.floor((b - t0) / 50); txt(g, 'Zvonec', 24, 660, 24, '#24509f', 800); for (let i = 0; i < 8; i++) { const x = 24 + (i % 4) * 118, y = 676 + (i >> 2) * 62, m = t0 + i * 50; round(g, x, y, 108, 52, 8, i === n ? '#7db63c' : '#dfe6f1'); txt(g, i + 1 + '. ura', x + 54, y + 22, 16, i === n ? '#fff' : '#4b5763', 700, 'center'); txt(g, pad(Math.floor(m / 60)) + ':' + pad(m % 60), x + 54, y + 43, 18, i === n ? '#fff' : '#1f2a36', 600, 'center'); }
    } else if (s.page === 1) {
      g.fillStyle = grad(g, 0, 196, 0, 540, '#5fa6d8', '#bfe0f2'); g.fillRect(0, 196, W, 344); sky(g, 1, 150, 350, 130); txt(g, '3°', 300, 380, 130, '#fff', 700); txt(g, 'delno oblačno', 300, 424, 26, '#fff', 600); txt(g, 'veter 8 km/h   vlaga 74 %', W / 2, 512, 22, '#16357a', 600, 'center');
      for (let i = 0; i < 5; i++) { const y = 556 + i * 52, k = [2, 2, 1, 0, 3][i]; if (i % 2 === 0) { g.fillStyle = '#e6ecf4'; g.fillRect(16, y, 480, 50); } txt(g, DAYS[(d.getDay() + 1 + i) % 7], 36, y + 34, 23, '#1f2a36', 600); sky(g, k, 300, y + 25, 30); txt(g, [2, 1, 4, 6, 5][i] + '°', 400, y + 34, 24, '#c9452f', 700, 'right'); txt(g, [-3, -4, -2, 0, 1][i] + '°', 470, y + 34, 24, '#2c62a8', 700, 'right'); }
    } else if (s.page === 2) {
      const m = mapPic(s.level); g.drawImage(m.cv, 0, 262); LEVELS.forEach(([l, t], i) => { round(g, 20 + i * LW, 208, LW - 8, 44, 8, s.level === l ? '#24509f' : '#d5deec'); txt(g, t, 16 + (i + 0.5) * LW, 237, 21, s.level === l ? '#fff' : '#1f2a36', 700, 'center'); });
      const p = SC.player.pos, l = p.y < -1.7 ? 'B' : p.y > 1.8 ? 'F' : 'G'; if (l === s.level) { const x = m.ox + p.x * m.s, y = 262 + m.oy + p.z * m.s; disc(g, x, y, 13, 'rgba(214,40,60,.3)'); disc(g, x, y, 7, '#d6283c', '#fff', 2.5); } disc(g, 40, 803, 6, '#d6283c'); txt(g, 'Tukaj ste', 54, 809, 18, '#1f2a36', 600);
    } else if (s.page === 3) {
      txt(g, 'Tehniški kviz', 24, 250, 36, '#24509f', 800); txt(g, 'točke: ' + s.score, 488, 250, 24, '#4b5763', 600, 'right');
      if (s.q >= QUIZ.length) { cog(g, 256, 440, 92, 12, '#ffcf4a', '#f3f5f8'); txt(g, s.score + ' / ' + QUIZ.length, 256, 455, 40, '#1f2a36', 800, 'center'); txt(g, s.score > 4 ? 'Mojstrsko!' : s.score > 2 ? 'Dobro opravljeno!' : 'Poskusite še enkrat!', 256, 590, 34, '#1f2a36', 800, 'center'); round(g, 126, 650, 260, 74, 14, '#7db63c'); txt(g, 'Znova', 256, 698, 32, '#fff', 800, 'center'); } else {
        const q = QUIZ[s.q]; txt(g, s.q + 1 + '. vprašanje', 24, 304, 22, '#7a8794', 600); let ln = '', y = 348; q[0].split(' ').forEach((w) => { g.font = '700 30px ' + FONT; if (g.measureText(ln + w).width > 460) { txt(g, ln, 24, y, 30, '#1f2a36', 700); ln = ''; y += 38; } ln += w + ' '; }); txt(g, ln, 24, y, 30, '#1f2a36', 700);
        q[1].forEach((t, i) => { const c = s.pick < 0 ? '#dfe6f1' : i === q[2] ? '#7db63c' : i === s.pick ? '#e8584f' : '#dfe6f1'; round(g, 24, 450 + i * 104, 464, 88, 14, c); txt(g, 'ABC'[i], 52, 505 + i * 104, 32, '#24509f', 800); txt(g, t, 104, 505 + i * 104, 28, '#1f2a36', 600); }); }
    } else {
      const k = (s.day < 0 ? (d.getDay() + 6) % 7 : s.day) % 5; txt(g, 'Jedilnik', 24, 250, 38, '#24509f', 800); ['pon', 'tor', 'sre', 'čet', 'pet'].forEach((t, i) => { round(g, 20 + i * 96, 270, 88, 50, 8, i === k ? '#e98a2b' : '#dfe6f1'); txt(g, t, 64 + i * 96, 303, 22, i === k ? '#fff' : '#1f2a36', 700, 'center'); });
      MENU[k].forEach((t, i) => { const y = 344 + i * 108; round(g, 20, y, 472, 94, 12, '#fff'); disc(g, 72, y + 47, 34, '#eef1f5', '#c9d2dd', 3); disc(g, 72, y + 47, 22, [['#e9a23b', '#d8572a', '#7db63c', '#c9302c'], ['#e98a2b', '#a9713f', '#cfe0a0', '#ffffff'], ['#e8c070', '#7a5a3a', '#a02848', '#c9d25a'], ['#b9cf8a', '#e6d6b0', '#7db63c', '#f0dca8'], ['#d8452a', '#e8c9a0', '#8cc79a', '#ef8f2a']][k][i]); txt(g, ['Juha', 'Glavna jed', 'Solata', 'Sladica'][i], 126, y + 36, 18, '#8b96a2', 600); txt(g, t, 126, y + 68, 24, '#1f2a36', 700); }); }
    TABS.forEach((t, i) => { const w = W / 5; g.fillStyle = i === s.page ? '#e8584f' : '#16357a'; g.fillRect(i * w + 1, NAV, w - 2, H - NAV); const x = i * w + w / 2, y = NAV + 34; g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 3.5; if (i === 0) { poly(g, [[x - 17, y], [x, y - 16], [x + 17, y], [x + 11, y], [x + 11, y + 14], [x - 11, y + 14], [x - 11, y]], '#fff'); } else if (i === 1) sunny(g, x, y, 24); else if (i === 2) { g.strokeRect(x - 16, y - 13, 32, 26); g.beginPath(); g.moveTo(x, y - 13); g.lineTo(x, y + 13); g.moveTo(x, y); g.lineTo(x + 16, y); g.stroke(); } else if (i === 3) txt(g, '?', x, y + 14, 40, '#fff', 800, 'center'); else { disc(g, x, y, 14, null, '#fff', 3.5); g.fillRect(x - 24, y - 14, 3, 28); g.fillRect(x + 21, y - 14, 3, 28); } txt(g, t, x, H - 14, 18, '#fff', 700, 'center'); });
  }
  let kiosk = null;
  function buildKiosk(R, x, z, rot) {
    const g = new THREE.Group(), m = K.mat('#0f1012', { rough: 0.25 }), sw = 0.64, sh = 1.14, y0 = 0.76; K.box(g, 0.76, 0.025, 0.42, 0, 0, 0, m); K.box(g, 0.74, 1.94, 0.075, 0, 0.02, 0, m); K.box(g, 0.745, 1.945, 0.05, 0, 0.018, -0.005, K.mat('#55585c', { rough: 0.35, metal: 0.6 })); K.cyl(g, 0.006, 0.004, 0.2, 0.68, 0.039, K.mat('#2f9fff', { emissive: '#2f9fff' }), { axis: 'z', seg: 8 });
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; const o = K.bake(g), sc = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: tex })); sc.position.set(0, y0 + sh / 2, 0.0395); o.add(sc);
    const draw = () => { drawKiosk(c); tex.needsUpdate = true; }; draw();
    kiosk = R.fixture({ name: 'Information screen', x, y: 0, z, rot, obj: o, boxes: [[0.74, 1.96, 0.075, 0, 0, 0], [0.76, 0.025, 0.42, 0, 0, 0]], tip: 'E: touch the screen', use(f, hit) {
      const l = (hit && hit.local) || { x: 0, y: 1, z: 0.04 }, px = (l.x / sw + 0.5) * W, py = (1 - (l.y - y0) / sh) * H, s = kioskState, at = [f.x, 1.3, f.z]; if (l.z < 0.02) { SC.say('This is the back of the screen'); return; }
      if (px < 0 || px > W || py < 0 || py > H) { SC.say('Aim at a button on the screen'); return; }
      SC.sound('tick', { at, vol: 0.5 });
      if (py >= NAV) { s.page = clamp(Math.floor(px / (W / 5)), 0, 4); if (s.page === 3 && s.q >= QUIZ.length) { s.q = s.score = 0; s.pick = -1; } } else if (s.page === 2 && py > 200 && py < 260) s.level = LEVELS[clamp(Math.floor((px - 16) / LW), 0, LEVELS.length - 1)][0];
      else if (s.page === 4 && py > 262 && py < 326) s.day = clamp(Math.floor((px - 16) / 96), 0, 4);
      else if (s.page === 3 && s.q >= QUIZ.length) { if (py > 640 && py < 740) { s.q = s.score = 0; s.pick = -1; } } else if (s.page === 3 && s.pick < 0) { const i = Math.floor((py - 446) / 104); if (i >= 0 && i < 3) { s.pick = i; const ok = i === QUIZ[s.q][2]; if (ok) s.score++; SC.sound(ok ? 'ding' : 'buzzer', { at, vol: ok ? 0.7 : 0.25 }); SC.after(1.3, () => { if (s.pick < 0) return; s.q++; s.pick = -1; draw(); }); } }
      draw();
    } }); kiosk.draw = draw; kiosk.R = R; kiosk.state = kioskState;
  }

  /* ================= entrance hall ================= */
  let bookCount = 0; const jobs = [];
  SC.fill('G-LOB', (R) => {
    const blk = K.mat('#2a2b2e', { rough: 0.6 }), white = K.mat('#e4e8ec', { rough: 0.45 }), E = R.w, S = R.d;
    R.scene((g) => {
      // dark wall towards the porter's room, lime green field, door left free
      [[0, 1.4, 0, 3], [1.4, 2.4, 2.12, 3], [2.4, 4, 0, 3]].forEach(([a, b, y0, y1]) => K.box(g, 0.014, y1 - y0, b - a, E - 0.007, y0, (a + b) / 2, blk)); K.box(g, 0.03, 3, 0.03, E - 0.015, 0, 3.985, K.mat('#c9ccc9', { rough: 0.4, metal: 0.4 }));
      K.box(g, 0.006, 0.86, 1.34, E - 0.017, 0.98, 0.68, K.mat('#86b93a', { rough: 0.6 }));
      // direction signs under the ceiling
      K.box(g, 0.07, 0.62, 5.2, E - 0.05, 2.37, 6.6, K.mat(SIGN, { rough: 0.5 })); if (!CLOSED) print(g, A, 's1', 2.6, 0.62, E - 0.0865, 2.68, 5.3, -PI / 2); print(g, A, 's2', 2.6, 0.62, E - 0.0865, 2.68, CLOSED ? 6.6 : 7.9, -PI / 2);
      K.box(g, 0.05, 0.5, 3.42, E - 0.04, 2.4, 2.12, K.mat(SIGN, { rough: 0.5 })); print(g, A, 's3', 3.42, 0.5, E - 0.0665, 2.65, 2.12, -PI / 2);
      [3.991, S + 0.009].forEach((z) => K.box(g, 0.21, 3, 0.016, E + 0.1, 0, z, K.mat('#d2cfc7', { rough: 0.8 }))); // ends of the wall beside the stairs
      [3.1, 4.2].forEach((x) => K.box(g, 0.05, 0.026, S, x, 2.974, S / 2, K.mat('#4a2a1a', { rough: 0.6 }))); K.box(g, 0.1, 2, 0.115, 2.6, 1, 0.0575, K.mat('#dcdad3', { rough: 0.6 })); // ceiling joints and a pipe casing; they also hide facade edges of the core
      // reception counter, open towards the back
      K.box(g, 1.76, 1.02, 0.03, 3.44, 0.06, 1.885, white); K.box(g, 1.72, 0.06, 0.03, 3.44, 0, 1.86, K.mat('#4a4d52')); [2.575, 4.305].forEach((x) => K.box(g, 0.03, 1.08, 0.56, x, 0, 1.6, white)); K.box(g, 1.8, 0.03, 0.34, 3.44, 1.08, 1.75, K.mat('#f1f2f2', { rough: 0.35 })); K.box(g, 1.7, 0.03, 0.42, 3.44, 0.74, 1.52, K.mat('#d8d3c7', { rough: 0.5 })); K.box(g, 1.7, 0.02, 0.4, 3.44, 0.35, 1.66, white);
      // north wall: plan, rules, plain dark green box, pipes; loudspeakers
      print(g, A, 'plan', 0.62, 0.427, 4.22, 1.72, 0.012); print(g, A, 'rules', 0.28, 0.397, 4.72, 1.735, 0.012); K.box(g, 0.94, 0.38, 0.13, 4.4, 1.08, 0.065, K.mat('#12281c', { rough: 0.3 })); K.box(g, 0.9, 0.34, 0.012, 4.4, 1.1, 0.136, K.mat('#163322', { rough: 0.25 })); K.cyl(g, 0.018, 0.012, 4.03, 1.27, 0.146, K.mat('#b9bec0', { rough: 0.3, metal: 0.7 }), { axis: 'z', seg: 10 });
      [3.3, 3.37].forEach((x) => K.rod(g, [x, 0, 0.03], [x, 3, 0.03], 0.014, K.mat('#5e6152', { rough: 0.6 }), 6)); [[4.0, 0], [4.8, 0.02]].forEach(([x, o]) => { K.box(g, 0.24, 0.2, 0.1, x, 2.58, 0.05, blk); K.box(g, 0.2, 0.16, 0.012, x, 2.6, 0.103, K.mat('#17181a', { rough: 0.95 })); });
      // mats and floor guidance
      flat(g, ribs(), 0.12, 3.5, 2.1, 5.8, 0.006, 0.2); [[0.12, 3.5, 2.1, 3.53], [0.12, 5.77, 2.1, 5.8], [2.07, 3.5, 2.1, 5.8]].forEach(([a, b, c, d]) => K.box(g, c - a, 0.008, d - b, (a + c) / 2, 0, (b + d) / 2, K.mat('#77797c', { rough: 0.4, metal: 0.5 })));
      flat(g, perf(), 4.98, 4.05, 5.6, 9.15, 0.005, 0.12);
      dots(g, 1.4, 0.62, 6); guide(g, [[1.4, 0.9], [1.4, 2.7], [2.75, 4.4]]); dots(g, 2.98, 4.65, 6); guide(g, [[2.12, 4.65], [2.72, 4.65]]); guide(g, [[3.2, 4.9], [4.45, 6.2], [4.45, 9.0]]); guide(g, [[3.24, 4.65], [4.9, 4.65]]);
      // west wall: octagonal picture, notices; south wall: art
      octagon(g, 0.9, 0.9, 0.264, 0.09, 'art', 0, 1.62, 2.3, PI / 2); print(g, A, 'n1', 0.24, 0.34, 0.012, 1.5, 6.1, PI / 2); print(g, A, 'n2', 0.24, 0.34, 0.012, 1.5, 1.35, PI / 2);
      // leaflet rack against the west wall
      const rk = new THREE.Group(), grey = K.mat('#d3d5d3', { rough: 0.55 }), inner = K.mat('#bfc2c1', { rough: 0.6 }); rk.position.set(0.18, 0, 7.55); rk.rotation.y = PI / 2; g.add(rk);
      [-0.51, 0.51].forEach((x) => K.box(rk, 0.02, 1.95, 0.34, x, 0, 0, grey)); K.box(rk, 1.0, 1.95, 0.012, 0, 0, -0.16, inner); K.box(rk, 1.04, 0.02, 0.34, 0, 1.94, 0, grey); K.box(rk, 1.0, 0.3, 0.02, 0, 0.02, 0.13, grey);
      RACK.forEach(([y, z]) => { K.box(rk, 1.0, 0.014, 0.05, 0, y - 0.014, z, grey); K.box(rk, 1.0, 0.045, 0.008, 0, y - 0.014, z + 0.024, grey); K.box(rk, 1.0, 0.31, 0.008, 0, y - 0.02, z - 0.026, inner); });
    }, [[2.56, 0, 1.86, 4.32, 1.08, 1.9], [2.54, 1.08, 1.58, 4.34, 1.11, 1.92], [2.56, 0, 1.32, 2.59, 1.08, 1.88], [4.29, 0, 1.32, 4.32, 1.08, 1.88], [2.59, 0.74, 1.31, 4.29, 0.77, 1.73], [2.59, 0.35, 1.46, 4.29, 0.37, 1.86], [3.93, 1.08, 0, 4.87, 1.46, 0.14],
      [0.01, 0, 7.03, 0.03, 1.96, 8.07], [0, 0, 7.03, 0.35, 1.96, 7.05], [0, 0, 8.05, 0.35, 1.96, 8.07], [0, 0, 7.04, 0.33, 0.3, 8.06], [0, 1.94, 7.03, 0.35, 1.96, 8.07]]);
    // colliders of the rack trays, and the leaflets in them. Rack space: x along the wall (north is +), z away from it.
    RACK.forEach(([y, z], k) => { const X = 0.18 + z; R.solid(X - 0.025, y - 0.014, 7.05, X + 0.028, y, 8.05); R.solid(X + 0.02, y, 7.05, X + 0.028, y + 0.031, 8.05); R.solid(X - 0.03, y - 0.02, 7.05, X - 0.022, y + 0.29, 8.05); for (let i = 0; i < 5; i++) if ((k * 5 + i) % 11 !== 7) R.put('en_leaflet', X - 0.001, y + 0.001, 7.17 + i * 0.19, 90, { props: { v: (k + (i >> 1)) % 4 } }); });

    put(R, 'bench_black', 4.33, 0, 0.25, 0, { size: [1.9, 0.82, 0.42] }); put(R, 'bench_black', E - 0.25, 0, 0.7, 270, { size: [1.24, 0.82, 0.42] });
    buildKiosk(R, E - 0.25, 3.3, 270);
    R.put('en_stand', 0.75, 0, 8.72, 180, { props: { v: 0 } }); R.put('en_stand', 1.95, 0, 8.72, 180, { props: { v: 1 } });
    put(R, 'radiator', 0.09, 0.12, 2.3, 90, { size: [1.2, 0.6, 0.1], fixed: true });
    put(R, 'plant_pot', 2.8, 1.112, 1.74, 0); put(R, 'pen', 3.93, 1.112, 1.76, 70); put(R, 'mug', 2.86, 0.772, 1.5, 0); put(R, 'folder', 3.3, 0.772, 1.5, 0);
    bookFixture(R, 3.62, 1.11, 1.75); deskBell(R, 3.2, 1.11, 1.76); schoolBell(R, 4.05, 0.77, 1.56); wallClock(R, 4.6, 2.56, S - 0.02, 180);

    // the lost ball waits at the edge of the stairs and rolls away when somebody comes close
    const ball = R.put(has('football') ? 'football' : 'en_ball', E + 0.27, 0.001, 5.0, 0); let gone = false;
    jobs.push(() => { if (gone) return; if (ball.gone || ball.loose) { gone = true; return; } if (!near(ball.x, 0, ball.z, 2.4) || !ball.b) return; gone = true; ball.b.wakeUp(); ball.b.velocity.set(1.5, 0, 0.06); ball.b.angularVelocity.set(0, 0, -14); SC.sound('ball', { at: [ball.x, 0.2, ball.z], vol: 0.4 }); });
  });
  const RACK = [[0.36, 0.105], [0.68, 0.055], [1.0, 0.005], [1.32, -0.045], [1.64, -0.095]]; // height and distance of the leaflet trays

  function deskBell(R, x, y, z) { const g = new THREE.Group(), m = K.mat('#d6b25a', { rough: 0.2, metal: 0.85 }); K.cyl(g, 0.042, 0.012, 0, 0.006, 0, K.mat('#1b1c1e'), { seg: 16 }); K.sphere(g, 0.037, 0, 0.012, 0, m, { scale: [1, 0.85, 1] }); const o = K.bake(g), k = K.cyl(o, 0.006, 0.016, 0, 0.05, 0, m, { seg: 8 }); R.fixture({ name: 'Desk bell', x, y, z, obj: o, boxes: [[0.09, 0.06, 0.09, 0, 0, 0]], tip: 'E: ring', use(f) { SC.sound('ding', { at: [f.x, f.y, f.z] }); SC.animate(0.2, (q) => { k.position.y = 0.05 - 0.007 * Math.sin(q * PI); }); }, hit(f) { f.use(f); } }); }
  function schoolBell(R, x, y, z) {
    const g = new THREE.Group(); K.box(g, 0.16, 0.09, 0.13, 0, 0, 0, K.mat('#e9c23a', { rough: 0.5 })); K.box(g, 0.13, 0.004, 0.1, 0, 0.09, 0, K.mat('#22252a')); const o = K.bake(g), b = K.cyl(o, 0.033, 0.03, 0, 0.105, 0, K.mat('#cf2a26', { rough: 0.35 }), { seg: 18 }); let busy = false;
    R.fixture({ name: 'School bell button', x, y, z, rot: 180, obj: o, boxes: [[0.16, 0.12, 0.13, 0, 0, 0]], tip: 'E: ring the school bell', use() { if (busy) return; busy = true; SC.animate(0.3, (q) => { b.position.y = 0.105 - 0.016 * Math.sin(q * PI); }); const w = [R.x0 + 3, 2.6, R.z0 + 4]; SC.sound('bell', { at: w, vol: 1 }); SC.after(1.1, () => SC.sound('bell', { at: [6, 2.6, -1.5], vol: 0.8 })); SC.emit('bell', { room: R.r }); SC.say('The bell rings through the whole school'); SC.after(3, () => { busy = false; }); } });
  }
  function bookFixture(R, x, y, z) {
    const g = new THREE.Group(), pap = K.mat('#f6f3ea', { rough: 0.9 }); K.box(g, 0.4, 0.008, 0.27, 0, 0, 0, K.mat('#6b2430', { rough: 0.6 })); [-1, 1].forEach((s) => K.box(g, 0.185, 0.014, 0.25, s * 0.094, 0.008, 0, pap)); const o = K.bake(g), cv = document.createElement('canvas'); cv.width = 512; cv.height = 340; const c = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding;
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.246), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); pl.rotation.x = -PI / 2; pl.position.y = 0.0232; o.add(pl);
    const fl = new THREE.Group(), leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.184, 0.246), K.mat('#f6f3ea', { rough: 0.9, side: THREE.DoubleSide })); leaf.rotation.x = -PI / 2; leaf.position.x = 0.092; fl.add(leaf); fl.position.y = 0.025; fl.visible = false; o.add(fl);
    const SAY = ['Zelo lepa šola!', 'Kje je jedilnica?', 'Roboti so super.', 'Pridem še enkrat.', 'Najboljše stopnice.', 'Pozdrav iz dvorane!'], INK = ['#24418a', '#1f1f24', '#8a2436', '#2a6a3a'];
    const page = () => { fill(c, 512, 340, '#f8f5ec'); c.strokeStyle = '#c9d3df'; c.lineWidth = 1; for (let i = 0; i < 9; i++) { [[16, 242], [270, 496]].forEach(([a, b]) => { c.beginPath(); c.moveTo(a, 66 + i * 32); c.lineTo(b, 66 + i * 32); c.stroke(); }); } c.fillStyle = grad(c, 236, 0, 276, 0, 'rgba(90,70,40,0)', 'rgba(90,70,40,.35)', 'rgba(90,70,40,0)'); c.fillRect(236, 0, 40, 340); txt(c, 'Knjiga obiskovalcev', 20, 34, 20, '#6b2430', 700); };
    const entry = (n, t) => { const k = n % 16, L = k < 8, i = k % 8; c.save(); c.translate(L ? 20 : 274, 88 + i * 32); c.rotate(-0.012); c.font = 'italic 17px "Segoe Print", "Comic Sans MS", cursive'; c.fillStyle = INK[n % 4]; c.textAlign = 'left'; c.fillText(SAY[n % 6], 0, 6); c.fillText(t, 170, 6); c.restore(); tex.needsUpdate = true; };
    page(); ['8:05', '9:40', '10:15', '11:52'].forEach((t) => entry(bookCount++, t)); let busy = false;
    R.fixture({ name: 'Visitors\u2019 book', x, y, z, obj: o, boxes: [[0.4, 0.026, 0.27, 0, 0, 0]], tip: 'E: write something', use(f) { if (busy) return; const put1 = () => { entry(bookCount++, clock()); SC.sound('chalk', { at: [f.x, f.y, f.z], vol: 0.3 }); SC.say('Written: ' + SAY[(bookCount - 1) % 6]); }; if (bookCount % 16 === 0) { busy = true; fl.visible = true; SC.sound('page', { at: [f.x, f.y, f.z] }); SC.animate(0.6, (k) => { fl.rotation.z = k * PI; if (k > 0.5 && !busy.p) { busy = { p: 1 }; page(); tex.needsUpdate = true; } }, () => { fl.visible = false; busy = false; put1(); }); } else put1(); } });
  }
  function wallClock(R, x, y, z, rot) {
    const o = new THREE.Group(), g = new THREE.Group(); K.cyl(g, 0.19, 0.035, 0, 0, 0.018, K.mat('#1d1e20', { rough: 0.4 }), { axis: 'z', seg: 24 }); K.cyl(g, 0.172, 0.004, 0, 0, 0.037, K.mat('#f6f5f0', { rough: 0.6 }), { axis: 'z', seg: 24 }); const blk = K.mat('#1b1c1e'); for (let i = 0; i < 12; i++) { const a = i * PI / 6; K.box(g, 0.009, i % 3 ? 0.018 : 0.034, 0.003, Math.sin(a) * 0.15, Math.cos(a) * 0.15 - (i % 3 ? 0.009 : 0.017), 0.0395, blk, { rot: [0, 0, -a] }); } o.add(K.bake(g));
    const hand = (l, w, m, d) => { const h = new THREE.Group(); K.box(h, w, l, 0.003, 0, -l * 0.15, d, m); o.add(h); return h; }, a = hand(0.1, 0.013, blk, 0.042), b = hand(0.15, 0.009, blk, 0.045), c = hand(0.15, 0.004, K.mat('#c9302c'), 0.048); R.add(o, x, y, z, rot); let last = -1;
    jobs.push(() => { if (R.r.seen < 2) return; const d = new Date(), s = d.getSeconds(); if (s === last) return; last = s; const m = d.getMinutes() + s / 60; a.rotation.z = -((d.getHours() % 12) + m / 60) * PI / 6; b.rotation.z = -m * PI / 30; c.rotation.z = -s * PI / 30; });
  }

  /* ================= vestibule with the automatic door ================= */
  SC.fill('G-ENT', (R) => {
    R.scene((g) => {
      flat(g, ribs(), 0.3, 0.9, 3.7, 3.5, 0.006, 0.2); [[0.3, 0.9, 3.7, 0.93], [0.3, 3.47, 3.7, 3.5]].forEach(([a, b, c, d]) => K.box(g, c - a, 0.008, d - b, (a + c) / 2, 0, (b + d) / 2, K.mat('#77797c', { rough: 0.4, metal: 0.5 })));
      print(g, B, 'b2', 0.6, 0.8, R.w - 0.012, 1.55, 0.6, -PI / 2); print(g, A, 'n1', 0.24, 0.34, R.w - 0.012, 1.6, 3.62, -PI / 2); print(g, A, 'n2', 0.24, 0.34, R.w - 0.012, 1.6, 3.95, -PI / 2);
      K.box(g, 0.3, 0.1, 2.3, R.w - 0.1, 2.14, 2.2, K.mat('#3a3d41', { rough: 0.5 })); K.box(g, 0.05, 0.05, 0.2, R.w - 0.26, 2.16, 2.2, K.mat('#101114', { rough: 0.2 })); // door drive
    });
    put(R, 'radiator', 1.9, 0.14, 0.09, 0, { size: [1.6, 0.6, 0.1], fixed: true }); put(R, 'radiator', 1.9, 0.14, R.d - 0.09, 180, { size: [1.6, 0.6, 0.1], fixed: true });
    R.put('en_umbrella_stand', 0.3, 0, 4.1, 0); if (has('umbrella2')) { const h = (RE.catalog.umbrella2.size || {}), wide = Math.max(h.w || 0, h.d || 0); [[0.23, 4.03], [0.37, 4.17]].slice(0, wide < 0.13 ? 2 : 1).forEach(([x, z], i) => R.put('umbrella2', wide < 0.13 ? x : 0.3, 0.022, wide < 0.13 ? z : 4.1, i * 40)); }
    R.put('en_plant', 0.35, 0, 0.35, 0);
    autoDoor();
  });
  function autoDoor() { // both leaves slide into the wall when somebody stands in front of them
    const c = SC.plan.cuts.find((q) => q.name === 'G-ENTi'); if (!c || !c.leaves || c.leaves.length < 2) return; c.max = 1e-4; const z0 = c.leaves.map((f) => f.z), way = c.leaves[0].lw * 0.93; let k = 0, want = false, hold = 0;
    c.leaves.forEach((f) => { f.name = 'Automatic door'; f.use = () => { c.opened = !c.opened; SC.sound('click', { at: [c.x, 1, c.z] }); SC.say(c.opened ? 'The door stays open' : 'The door works by itself again'); }; });
    jobs.push((dt) => {
      const go = c.opened || near(c.x, 0, c.z, 2.1) || (SC.net && SC.net.players && [...SC.net.players.values()].some((p) => Math.abs(p.pos.x - c.x) < 2.1 && Math.abs(p.pos.z - c.z) < 2.1 && Math.abs(p.pos.y) < 1.5)) || [...SC.looseThings].some((r) => r.moving && Math.abs(r.x - c.x) < 1.1 && Math.abs(r.z - c.z) < 1.2 && Math.abs(r.y) < 1.5); hold = go ? 0.9 : Math.max(0, hold - dt); const w = hold > 0; if (w !== want) { want = w; SC.sound('whoosh', { at: [c.x, 1, c.z], vol: 0.35 }); } const n = clamp(k + (w ? dt : -dt) / 0.75, 0, 1); if (n === k && c.k === k) return; k = c.k = n; const e = k * k * (3 - 2 * k); c.ajar = k > 0.02;
      c.leaves.forEach((f, i) => { f.z = z0[i] + (i ? 1 : -1) * way * e; f.obj.position.z = f.z; f.setBoxes([[f.lw, f.lh, 0.05, f.lw / 2, 0, 0]]); });
    }); SC.enDoor = () => k;
  }

  /* ================= main stairs ================= */
  const LINE = [[0, 0], [0.3, 0], [3.3, -1.485], [4.7, -1.485], [8.5, -3.3]], stairY = (x) => { for (let i = 1; i < 5; i++) if (x <= LINE[i][0]) { const a = LINE[i - 1], b = LINE[i]; return a[1] + (b[1] - a[1]) * clamp((x - a[0]) / (b[0] - a[0]), 0, 1); } return -3.3; };
  SC.fill('G-STM', (R) => {
    const wood = K.mat('#9a5f2e', { rough: 0.5, tex: 'wood' });
    R.scene((g) => {
      // two-tone paint that follows the steps
      const M = new SC.Mesher(), hi = K.mat('#dedbd3', { rough: 0.8 }), lo = K.mat('#a7a49e', { rough: 0.75 }), X = 8.38; [[0.012, 1], [R.d - 0.012, -1]].forEach(([z, n]) => { for (let i = 1; i < 5; i++) { const [x0, a] = LINE[i - 1], x1 = Math.min(LINE[i][0], X), b = stairY(x1), P = (x, y) => [x, y, z]; M.quad(hi, P(x0, a + 1.42), P(x1, b + 1.42), P(x1, 3), P(x0, 3), [0, 0, n]); M.quad(lo, P(x0, -3.3), P(x1, -3.3), P(x1, b + 1.42), P(x0, a + 1.42), [0, 0, n]); } }); g.add(M.build());
      // the mural closes the shaft above the way out
      const mw = 5.06, mh = 3.62, my = -0.66; K.box(g, 0.24, mh + 0.02, R.d - 0.02, 8.49, my, R.d / 2, K.mat('#3b2c1e', { rough: 0.8 })); K.box(g, 0.05, 0.035, mw + 0.06, 8.36, my - 0.03, R.d / 2, K.mat('#b9bec0', { rough: 0.35, metal: 0.6 })); K.box(g, 0.05, 0.03, mw + 0.06, 8.36, my + mh, R.d / 2, K.mat('#b9bec0', { rough: 0.35, metal: 0.6 }));
      const t = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), K.mat('#ffffff', { rough: 0.7, map: K.canvasTex('en:mural', 1024, 738, mural) })); t.position.set(8.362, my + mh / 2, R.d / 2); t.rotation.y = -PI / 2; g.add(t);
      K.box(g, 0.42, 6.25, 0.05, 8.12, -3.27, R.d - 0.03, wood); // wooden post strip at the foot
      // framed posters on the north wall
      [['p1', 5.15, -0.05], ['p2', 6.35, -0.62]].forEach(([n, x, y]) => { print(g, A, n, 0.6, 0.85, x, y, 0.034); const f = K.mat('#a9adb0', { rough: 0.35, metal: 0.6 }); K.box(g, 0.66, 0.91, 0.02, x, y - 0.455, 0.02, f); });
      // mirrors on the south wall, each with its small black box
      MIRROR.forEach(([x, y]) => { octagon(g, 0.8, 1.3, 0.25, 0.13, 'mirror', x, y, R.d - 0.012, PI); K.box(g, 0.34, 0.46, 0.12, x, y - 1.1, R.d - 0.072, K.mat('#1c1512', { rough: 0.45 })); K.box(g, 0.26, 0.38, 0.01, x, y - 1.06, R.d - 0.135, K.mat('#0c0d0f', { rough: 0.15 })); });
      // black grips at both ends of the middle rail
      const grip = K.mat('#17211f', { rough: 0.25 }), z = R.d / 2, T = (pts) => K.tube(g, pts, 0.026, grip, { closed: true, steps: 28, seg: 7, tension: 0.35 }); T([[0.34, 0.95, z - 0.09], [0.02, 0.97, z - 0.09], [-0.1, 0.97, z - 0.05], [-0.1, 0.97, z + 0.05], [0.02, 0.97, z + 0.09], [0.34, 0.95, z + 0.09]]); T([[8.46, -2.35, z - 0.09], [8.66, -2.36, z - 0.09], [8.74, -2.36, z - 0.05], [8.74, -2.36, z + 0.05], [8.66, -2.36, z + 0.09], [8.46, -2.35, z + 0.09]]);
    }, MIRROR.map(([x, y]) => [x - 0.4, y - 1.1, R.d - 0.14, x + 0.4, y + 0.65, R.d]).concat([[8.37, -0.66, 0, 8.6, 3, R.d]]));

    // breath on a mirror
    const fogM = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, map: K.canvasTex('en:fog', 128, 128, (g) => { const q = g.createRadialGradient(64, 64, 8, 64, 64, 62); q.addColorStop(0, 'rgba(238,243,244,.95)'); q.addColorStop(0.7, 'rgba(238,243,244,.7)'); q.addColorStop(1, 'rgba(238,243,244,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(64, 62, 30, 0.35, PI - 0.35); g.stroke(); g.beginPath(); g.arc(50, 50, 4, 0, 7); g.arc(80, 50, 4, 0, 7); g.fill(); }) });
    const fog = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), fogM), og = new THREE.Group(); og.add(fog); fog.visible = false; let stop = null;
    R.fixture({ name: 'Mirror', x: 0, y: 0, z: R.d, obj: og, solid: false, boxes: MIRROR.map(([x, y]) => [0.8, 1.3, 0.3, x, y - 0.65, 0]), tip: 'E: breathe on it', use(f, hit) {
      const l = (hit && hit.local) || { x: MIRROR[0][0], y: MIRROR[0][1] }, m = MIRROR.reduce((a, b) => (Math.abs(b[0] - l.x) < Math.abs(a[0] - l.x) ? b : a)); fog.position.set(clamp(l.x, m[0] - 0.12, m[0] + 0.12), clamp(l.y, m[1] - 0.35, m[1] + 0.35), -0.085); fog.rotation.y = PI; fog.visible = true; if (stop) stop(); SC.sound('swish', { at: [f.x + m[0], l.y, f.z], vol: 0.3 });
      stop = SC.animate(5, (k) => { fogM.opacity = k < 0.1 ? k * 10 : 1 - (k - 0.1) / 0.9; }, () => { fog.visible = false; stop = null; });
    } });

    // slide down the middle rail
    let ride = null; const pl = SC.player;
    R.fixture({ name: 'Handrail', x: 0, y: 0, z: R.d / 2, solid: false, boxes: [0, 1, 2, 3, 4, 5].map((i) => [1.42, 1.38, 0.15, 8.5 * (i + 0.5) / 6, -3.3 * (i + 1) / 6, 0]), tip: () => (pl.pos.y < -2.4 ? 'Slide down from the top' : 'E: slide down'), use(f) { if (ride || pl.seat || pl.pos.y < -2.4) return; ride = { x: clamp(pl.pos.x - f.x, 0.3, 7), v: 0.6 }; SC.sound('swish', { at: [pl.pos.x, pl.pos.y + 1, pl.pos.z], vol: 0.6 }); } });
    pl.hooks.push((dt) => { if (!ride) return false; ride.v = Math.min(4.2, ride.v + dt * 3.2); ride.x += ride.v * dt; const y = stairY(Math.min(ride.x, 8.5)); pl.vel.set(0, 0, 0); pl.vy = 0; pl.ground = true; pl.pos.z += (R.z0 + R.d / 2 - pl.pos.z) * Math.min(1, dt * 8); pl.pos.x = ride.x; pl.pos.y += (y + 0.55 - pl.pos.y) * Math.min(1, dt * 12); if (ride.x > 8.95) { ride = null; pl.pos.x = 9; pl.vel.set(2.2, 0, 0); SC.sound('land', { vol: 0.5 }); } return true; });
  });
  const MIRROR = [[2.1, 0.95], [3.75, 0.42], [5.4, 0.12]];

  /* ================= corridor, north-west end ================= */
  SC.fill('G-CN', (R) => {
    R.scene((g) => {
      // brick piece on the west wall, plaque, cork board
      const M = new SC.Mesher(), bm = RE.sfShare(K.mat('#ffffff', { map: K.canvasTex('sc:w:brick', 8, 8, (q) => fill(q, 8, 8, '#d8d3c6')), rough: 0.75 }), 'paint'), x = 0.024; for (let i = 0; i < 3; i++) { const v0 = 0.1 / 3, v1 = 2.1 / 3; M.quad(bm, [x, i, 1.98], [x, i, 0], [x, i + 1, 0], [x, i + 1, 1.98], [1, 0, 0], [[0, v0], [0.99, v0], [0.99, v1], [0, v1]]); } g.add(M.build()); K.box(g, x, 3, 0.02, x / 2, 0, 1.99, K.mat('#5e5c56'));
      K.box(g, 0.02, 1.35, 0.74, 0.034, 1.35, 1.24, K.mat('#8d9194', { rough: 0.35, metal: 0.6 })); print(g, A, 'plaque', 0.7, 1.29, 0.0455, 2.025, 1.24, PI / 2);
      K.box(g, 0.022, 0.7, 0.92, 0.011, 1.1, 2.5, K.mat('#d9b27c', { rough: 0.6, tex: 'wood' })); print(g, B, 'cork', 0.83, 0.605, 0.0235, 1.45, 2.5, PI / 2);
      // black octagon on the north wall
      octagon(g, 1.1, 1.1, 0.322, 0.12, 'art', 4.1, 1.5, 0, 0);
      // red two-way marking on the floor, dark joint
      const red = K.mat('#a92a2a', { rough: 0.5 }); for (let z = 0.12; z < 2.75; z += 0.3) K.box(g, 0.05, 0.003, 0.25, 1.6, 0, z + 0.125, red); [[1.1, 1, 0.75], [2.1, -1, 1.2]].forEach(([a, s, z]) => K.slab(g, [[-0.03, -0.18], [0.03, -0.18], [0.03, 0.04], [0.085, 0.04], [0, 0.18], [-0.085, 0.04], [-0.03, 0.04]].map(([u, v]) => [a + u, z + v * s]), 0.003, 0, red));
      K.box(g, 3, 0.004, 0.13, 1.5, 0, 2.92, K.mat('#4c4b48', { rough: 0.8 }));
    }, [[0, 1.35, 0.87, 0.045, 2.7, 1.61], [0, 1.1, 2.04, 0.022, 1.8, 2.96], [3.55, 0.95, 0, 4.65, 2.05, 0.12]]);
    printer(R, 0.3, 1.46);
  });
  function printer(R, x, z) {
    const g = new THREE.Group(), w = 0.6, white = K.mat('#f1f1ee', { rough: 0.4 }), red = K.mat('#b3262b', { rough: 0.4 }), dk = K.mat('#17181a', { rough: 0.4 }), D2 = 0.26;
    // side outline: deep below, sloping desk, narrow head
    const side = (m, x0, x1, pts) => { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), e = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }), m); e.rotation.y = -PI / 2; e.position.x = x1; g.add(e); }; // (z, y) outline
    side(white, -w / 2, w / 2, [[-D2, 0], [D2 - 0.012, 0], [D2 - 0.012, 1.0], [0.06, 1.33], [0.06, 1.74], [-D2, 1.74]]); side(red, -w / 2 - 0.004, w / 2 + 0.004, [[0.05, 1.34], [0.072, 1.34], [D2, 1.03], [D2, 0.9], [D2 - 0.03, 0.9]]); side(red, -w / 2 - 0.004, w / 2 + 0.004, [[0.02, 1.3], [0.072, 1.33], [0.072, 1.752], [0.02, 1.752]]);
    K.box(g, w + 0.006, 0.02, 0.3, 0, 1.738, -0.09, red); const sl = Math.atan2(0.188, 0.31); print(g, B, 'scr', 0.42, 0.247, 0, 1.19, 0.171, 0, -sl); print(g, B, 'top', 0.34, 0.34, 0, 1.54, 0.0735);
    print(g, B, 'side', 0.22, 0.68, -w / 2 - 0.0015, 0.62, 0.0, -PI / 2); print(g, B, 'side', 0.22, 0.68, w / 2 + 0.0015, 0.62, 0.0, PI / 2); [-1, 1].forEach((s) => { print(g, B, 'vent', 0.16, 0.16, s * (w / 2 + 0.0015), 1.6, -0.12, s * PI / 2); print(g, B, 'vent', 0.16, 0.16, s * (w / 2 + 0.0015), 0.16, 0.1, s * PI / 2); });
    K.box(g, 0.26, 0.03, 0.012, 0.08, 0.7, D2 - 0.01, dk); K.box(g, 0.07, 0.05, 0.012, -0.2, 0.72, D2 - 0.01, dk); K.box(g, 0.004, 0.86, 0.004, -w / 2 + 0.02, 0.03, D2 - 0.011, dk); K.box(g, 0.27, 0.012, 0.32, 0.08, 0.585, D2 + 0.14, white); K.box(g, 0.27, 0.03, 0.01, 0.08, 0.585, D2 + 0.3, red); K.box(g, 0.24, 0.06, 0.004, 0.08, 0.53, D2 - 0.01, white); K.cyl(g, 0.008, 0.006, -0.2, 0.8, D2 - 0.01, K.mat('#44e07a', { emissive: '#44e07a' }), { axis: 'z', seg: 8 });
    const o = K.bake(g), sh = K.L4 || L4.map((v) => { const h = new THREE.Group(); printBox(h, 'w' + v, { py: 'w' + v }, 0.21, 0.002, 0.297, 0, 0, 0); h.visible = false; o.add(h); return h; }), out = []; let next = 0, busy = false;
    R.fixture({ name: 'Printing machine', x, y: 0, z, rot: 90, obj: o, boxes: [[w, 1.0, 0.51, 0, 0, 0], [w, 0.18, 0.43, 0, 1.0, -0.045], [w, 0.56, 0.33, 0, 1.18, -0.095], [0.27, 0.012, 0.32, 0.08, 0.585, D2 + 0.14]], tip: () => (busy ? 'Printing …' : 'E: print a sheet'), use(f, hit) {
      if (busy) return; const l = hit && hit.local; let v = next; if (l && l.y > 1.05 && l.y < 1.34 && Math.abs(l.x) < 0.21) v = (l.x > 0 ? 1 : 0) + (l.y < 1.17 ? 2 : 0); next = (v + 1) % 4; busy = true; const at = [f.x, 0.8, f.z], q = sh[v]; SC.sound('beep', { at, vol: 0.5 }); SC.after(0.35, () => SC.sound('typing', { at, vol: 0.4 })); q.visible = true; q.position.set(0.08, 0.71, 0.1);
      SC.after(0.4, () => SC.animate(1.7, (k) => { q.position.z = 0.1 + 0.31 * k; q.position.y = 0.71 - 0.02 * k; q.rotation.x = 0.12 * k; }, () => { q.visible = false; busy = false; SC.sound('paper', { at }); while (out.length > 11) SC.remove(out.shift()); const r = SC.spawn('en_sheet', f.x + D2 + 0.145, 0.67, f.z - 0.08, { rot: 90, props: { v } }, [0, 0, 0]); if (r) out.push(r); }));
    } });
  }

  /* ================= one clockwork for everything ================= */
  let kt = 0;
  SC.tick((dt) => {
    for (const j of jobs) j(dt);
    if (kiosk && kiosk.R.r.seen > 1 && (kt -= dt) <= 0) { const n = near(kiosk.x, 0, kiosk.z, 7); kt = kioskState.page === 2 && near(kiosk.x, 0, kiosk.z, 4) ? 0.5 : 1; if (n) kiosk.draw(); }
  });
})();
