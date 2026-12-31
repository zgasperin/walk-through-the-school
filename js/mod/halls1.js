/* First-floor corridors: F-CN, F-CW, F-CE, F-CS, F-CSW and the wings F-EW and F-SW.
   Benches, framed pictures, notice boards, skylights, columns, closets, bend windows, clocks, floor marks.
   To keep the number of draw calls low everything plain comes from one palette texture, everything printed from one paper sheet
   and all pictures of a corridor are one mesh whose corners are moved when a picture swings or is taken down. */
(function () {
  const SC = window.SC, K = SC.K, PI = Math.PI, DEG = PI / 180;

  /* ---------- palette: one material for all plain colours ---------- */
  const COL = {
    white: '#e6e3db', grey: '#cfd0cb', base: '#77746c', black: '#1b1a1a', orange: '#e07a1c', green: '#3f8f2f', dgreen: '#173323', wood: '#b06f2f', woodD: '#8a5322',
    strip: '#4b4843', steel: '#a9aba8', red: '#a81f26', yellow: '#e8c21c', rad: '#efeee8', radD: '#b9b7af', frame: '#eceae4', cork: '#b98a55', dark: '#2a2c2e', blue: '#2f6fb5',
    pine: '#c79a62', brass: '#b8924a', paper: '#f4f2ea', shade: '#8f8c84', teal: '#2f8fb5', green2: '#1f7a48', rub: '#3a3b3d', pink: '#d8628c', roof: '#c9c4b8', iron: '#5d6064',
  }, CN = Object.keys(COL);
  const pal = () => window.RE.sfShare(K.mat('#ffffff', { rough: 0.55, map: K.canvasTex('h1:pal', 128, 128, (g) => CN.forEach((n, i) => { g.fillStyle = COL[n]; g.fillRect((i % 8) * 16, (i >> 3) * 16, 16, 16); })) }));
  // surface pattern of each palette colour
  const SF = { white: 'paint', grey: 'paint', base: 'plastic', black: 'powder', orange: 'paint', green: 'powder', dgreen: 'paint', wood: 'ply', woodD: 'ply', strip: 'brushed', steel: 'brushed', red: 'plastic', yellow: 'plastic', rad: 'powder', radD: 'powder', frame: 'powder', cork: 'cork', dark: 'plastic', blue: 'plastic', pine: 'ply', brass: 'brushed', paper: 'paper', shade: 'paint', teal: 'powder', green2: 'plastic', rub: 'rubber', pink: 'plastic', roof: 'paint', iron: 'powder' };
  const sf = (o, col) => window.RE.sfPart(o, SF[col]);
  const geos = new Map();
  function pgeo(kind, col, make) {
    const k = kind + ':' + col; let q = geos.get(k); if (q) return q;
    q = make(); const i = CN.indexOf(col), u = ((i % 8) + 0.5) / 8, v = 1 - ((i >> 3) + 0.5) / 8, t = q.attributes.uv; for (let j = 0; j < t.count; j++) t.setXY(j, u, v);
    geos.set(k, q); return q;
  }
  function mesh(g, geo, m, x, y, z, sx, sy, sz, rot) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); if (rot) o.rotation.set(rot[0], rot[1], rot[2]); g.add(o); return o; }
  const B = (g, w, h, d, x, y, z, col, rot) => sf(mesh(g, pgeo('b', col, () => new THREE.BoxGeometry(1, 1, 1)), pal(), x, y + h / 2, z, w, h, d, rot), col);
  const C = (g, r, len, x, y, z, col, o) => { o = o || {}; const s = o.seg || 12, k = o.r2 == null ? 1 : o.r2 / r; return sf(mesh(g, pgeo('c' + s + '_' + k.toFixed(2), col, () => new THREE.CylinderGeometry(k, 1, 1, s)), pal(), x, y, z, r, len, r, o.rot || (o.axis === 'x' ? [0, 0, PI / 2] : o.axis === 'z' ? [PI / 2, 0, 0] : null)), col); };
  function rod(g, a, b, r, col) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length(), o = C(g, r, L, 0, 0, 0, col, { seg: 8 }); o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o; }
  const at = (g, x, y, z, rot) => { const s = new THREE.Group(); s.position.set(x, y, z); s.rotation.y = (rot || 0) * DEG; g.add(s); return s; };

  /* ---------- paper sheet: notices, posters, banner, clock face, plates ---------- */
  const PC = {};
  for (let i = 0; i < 12; i++) PC['n' + i] = [(i % 8) * 128, (i >> 3) * 181, 128, 181];
  for (let i = 0; i < 4; i++) PC['p' + i] = [i * 200, 370, 200, 283];
  Object.assign(PC, { banner: [0, 740, 1024, 284], clock: [820, 380, 180, 180], cork: [512, 181, 256, 181], h0: [768, 190, 256, 48], h1: [768, 240, 256, 48], t0: [768, 296, 128, 32], t1: [896, 296, 128, 32], t2: [768, 330, 128, 32], tape: [0, 662, 512, 32], plan: [820, 566, 180, 128] });
  const FONT = '"Segoe UI", "Trebuchet MS", Arial, sans-serif';
  function paintPaper(g) {
    const r = SC.rng(77), txt = (s, x, y, px, c, w, a) => { g.font = '700 ' + px + 'px ' + FONT; g.fillStyle = c; g.textAlign = a || 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y, w); };
    g.fillStyle = '#888'; g.fillRect(0, 0, 1024, 1024);
    const N = [['KROŽEK', '#fdfdfa', '#2f6fb5', 1], ['ŠAH', '#fdfdfa', '#222222', 2], ['KVIZ', '#1d1b22', '#e24a5c', 3], ['OBVESTILO', '#ffffff', '#333333', 0], ['ROBOTIKA', '#ffffff', '#2c9aa0', 1], ['ZBOR', '#5b2a63', '#f0c33c', 3], ['IZLET', '#eaf5fb', '#2f80bd', 4], ['KNJIGE', '#fffaf0', '#c2571a', 1], ['ODBOJKA', '#17191d', '#d98a2b', 3], ['TEHNIKA', '#ffffff', '#4e9a33', 2], ['FOTO', '#fbfbfb', '#8c4aa8', 4], ['URNIK KROŽKOV', '#ffffff', '#555555', 5]];
    N.forEach(([s, bg, c, k], i) => {
      const [x, y, w, h] = PC['n' + i]; g.fillStyle = bg; g.fillRect(x, y, w, h); const dark = /^#[125]/.test(bg); txt(s, x + w / 2, y + 22, 21, c, w - 14);
      const lines = (y0, n) => { g.fillStyle = dark ? 'rgba(255,255,255,.45)' : 'rgba(40,40,44,.42)'; for (let j = 0; j < n; j++) g.fillRect(x + 12, y + y0 + j * 9, (w - 24) * (0.55 + r() * 0.45), 3); };
      if (k === 0) lines(46, 13);
      else if (k === 5) { g.strokeStyle = 'rgba(40,40,44,.5)'; g.lineWidth = 1; for (let a = 0; a < 6; a++) for (let b = 0; b < 8; b++) { g.strokeRect(x + 10 + a * 18, y + 42 + b * 16, 18, 16); if (r() < 0.4) { g.fillStyle = ['#bcd7ee', '#cfe6bd', '#f6dcae'][Math.floor(r() * 3)]; g.fillRect(x + 11 + a * 18, y + 43 + b * 16, 16, 14); } } }
      else {
        g.save(); g.beginPath(); g.rect(x + 10, y + 42, w - 20, 74); g.clip(); g.fillStyle = c; g.globalAlpha = 0.85; g.fillRect(x + 10, y + 42, w - 20, 74); g.globalAlpha = 0.55;
        for (let j = 0; j < 9; j++) { g.fillStyle = ['#ffffff', '#f0c33c', '#2f80bd', '#17191d'][Math.floor(r() * 4)]; g.beginPath(); if (k === 1) g.arc(x + r() * w, y + 42 + r() * 74, 6 + r() * 16, 0, 7); else if (k === 2) g.rect(x + 10 + (j % 5) * 22, y + 42 + (j % 3) * 26, 22, 26); else if (k === 3) { const a = x + r() * w; g.moveTo(a, y + 116); g.lineTo(a + 12, y + 50 + r() * 40); g.lineTo(a + 24, y + 116); } else g.ellipse(x + r() * w, y + 100 + r() * 16, 36, 12, 0, 0, 7); g.fill(); }
        g.restore(); lines(126, 5);
      }
    });
    // posters: butterfly, sound waves, mountains, circles
    const P = (i, bg) => { const [x, y, w, h] = PC['p' + i]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h); return [x, y, w, h]; };
    { const [x, y, w, h] = P(0, '#c86a9a'); g.fillStyle = '#f3d34a'; g.fillRect(x, y + h * 0.72, w, h); [[-1, '#2c2140'], [1, '#2c2140']].forEach(([s, c]) => { g.fillStyle = c; g.beginPath(); g.ellipse(x + w / 2 + s * 42, y + 105, 44, 30, s * -0.6, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + w / 2 + s * 30, y + 158, 30, 22, s * 0.7, 0, 7); g.fill(); g.fillStyle = '#f0f2f5'; g.beginPath(); g.arc(x + w / 2 + s * 48, y + 100, 12, 0, 7); g.fill(); }); g.fillStyle = '#17181a'; g.fillRect(x + w / 2 - 4, y + 78, 8, 100); txt('GLASBA', x + w / 2, y + 30, 34, '#ffffff'); txt('V AVLI', x + w / 2, y + 246, 26, '#2c2140'); g.restore(); }
    { const [x, y, w, h] = P(1, '#16181d'); for (let i = 0; i < 26; i++) { g.fillStyle = i % 3 ? '#e07a1c' : '#d83a2c'; const a = 20 + 90 * Math.abs(Math.sin(i * 0.55)) * (0.5 + r() * 0.5); g.fillRect(x + 12 + i * 7, y + 130 - a / 2, 4, a); } txt('RITEM', x + w / 2, y + 226, 36, '#f4f2ea'); g.restore(); }
    { const [x, y, w, h] = P(2, '#d9edf7'); [['#8fb4cc', 110], ['#5a88a6', 150], ['#2c5468', 195]].forEach(([c, b], k) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + h); for (let i = 0; i <= 8; i++) g.lineTo(x + i * w / 8, y + b + (i % 2 ? -34 + k * 8 : 12) * (0.6 + r() * 0.6)); g.lineTo(x + w, y + h); g.fill(); }); txt('V HRIBE!', x + w / 2, y + 40, 34, '#1d3f52'); g.restore(); }
    { const [x, y, w, h] = P(3, '#f4efe2'); ['#2f80bd', '#e07a1c', '#4e9a33', '#d83a2c', '#f0c33c'].forEach((c, i) => { g.globalAlpha = 0.8; g.fillStyle = c; g.beginPath(); g.arc(x + 50 + (i % 3) * 50, y + 90 + (i % 2) * 60, 38, 0, 7); g.fill(); }); g.globalAlpha = 1; txt('LOČUJ', x + w / 2, y + 226, 32, '#2a2d30'); txt('ODPADKE', x + w / 2, y + 256, 26, '#2a2d30'); g.restore(); }
    { const [x, y, w, h] = PC.banner; g.fillStyle = '#e9e9ec'; g.fillRect(x, y, w, h); for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.5)' : 'rgba(90,90,110,.05)'; g.fillRect(x + r() * w, y, 8 + r() * 40, h); }
      ['#26313a', '#2f7f74', '#d8343a', '#e8862e', '#f0c33c', '#b8264a', '#4a9a5a'].forEach((c, i) => { const a = i * PI * 2 / 7 - PI / 2; g.fillStyle = c; g.beginPath(); g.ellipse(x + 160 + Math.cos(a) * 48, y + 140 + Math.sin(a) * 48, 44, 26, a, 0, 7); g.fill(); });
      txt('DIGITALNA ŠOLA', x + 630, y + 122, 84, '#33405e', 690); txt('ustvarjamo · raziskujemo · programiramo', x + 630, y + 196, 34, '#5a6684', 660); }
    { const [x, y, w] = PC.clock, c = x + w / 2, d = y + w / 2; g.fillStyle = '#1b1a1a'; g.fillRect(x, y, w, w); g.fillStyle = '#f2f1ec'; g.beginPath(); g.arc(c, d, 80, 0, 7); g.fill(); g.strokeStyle = '#1b1a1a'; for (let i = 0; i < 60; i++) { const a = i * PI / 30, q = i % 5 ? 72 : 62; g.lineWidth = i % 5 ? 2 : 6; g.beginPath(); g.moveTo(c + Math.cos(a) * q, d + Math.sin(a) * q); g.lineTo(c + Math.cos(a) * 77, d + Math.sin(a) * 77); g.stroke(); } }
    { const [x, y, w, h] = PC.cork; g.fillStyle = '#b98a55'; g.fillRect(x, y, w, h); for (let i = 0; i < 1500; i++) { g.fillStyle = ['rgba(80,45,15,.22)', 'rgba(235,200,150,.25)'][i % 2]; g.fillRect(x + r() * (w - 2), y + r() * (h - 2), 2, 2); } }
    [['h0', 'OBVESTILA'], ['h1', 'MATURA']].forEach(([k, s]) => { const [x, y, w, h] = PC[k]; g.fillStyle = '#cfe7d2'; g.fillRect(x, y, w, h); txt(s, x + w / 2, y + h / 2 + 1, 34, '#26352a', w - 16); });
    [['t0', 'ČISTILA'], ['t1', 'SHRAMBA'], ['t2', 'KABINET']].forEach(([k, s]) => { const [x, y, w, h] = PC[k]; g.fillStyle = '#f1f0ea'; g.fillRect(x, y, w, h); g.fillStyle = '#8dbb4a'; g.fillRect(x, y + h - 6, w, 6); txt(s, x + w / 2, y + 13, 18, '#2a2d30', w - 12); });
    { const [x, y, w, h] = PC.tape; g.fillStyle = '#d8b414'; g.fillRect(x, y, w, h); g.fillStyle = '#1b1a1a'; for (let i = 0; i < 17; i++) { g.beginPath(); g.moveTo(x + i * 32, y); g.lineTo(x + i * 32 + 16, y); g.lineTo(x + i * 32 + 2, y + h); g.lineTo(x + i * 32 - 14, y + h); g.fill(); } }
    { const [x, y, w, h] = PC.plan; g.fillStyle = '#f7f6f1'; g.fillRect(x, y, w, h); txt('PO KORAKIH', x + w / 2, y + 16, 18, '#2f6fb5'); [0, 1, 2, 3].forEach((i) => { g.fillStyle = ['#2f80bd', '#e07a1c', '#4e9a33', '#d83a2c'][i]; g.fillRect(x + 14 + i * 40, y + 100 - i * 18, 32, 16 + i * 18); }); }
  }
  const paper = () => window.RE.sfShare(K.mat('#ffffff', { rough: 0.7, map: K.canvasTex('h1:paper', 1024, 1024, paintPaper) }));
  const cellUV = (q, n) => [q[0] / n, 1 - (q[1] + q[3]) / n, (q[0] + q[2]) / n, 1 - q[1] / n];
  function plane(g, cell, w, h, x, y, z, rot, rep) { const k = 'pp:' + cell; let q = geos.get(k); if (!q) { q = new THREE.PlaneGeometry(1, 1); const [a, b, c, d] = cellUV(PC[cell], 1024), t = q.attributes.uv; [[a, d], [c, d], [a, b], [c, b]].forEach((p, i) => t.setXY(i, p[0], p[1])); geos.set(k, q); } return mesh(g, q, paper(), x, y, z, w, h, 1, rot); }

  /* ---------- pictures: 16 landscape and 5 upright, invented landscapes and patterns ---------- */
  const NL = 16, NP = 5, PICN = NL + NP;
  const picCell = (i) => (i < NL ? [(i % 4) * 256, (i >> 2) * 176, 256, 176] : [(i - NL) * 204, 704, 204, 300]);
  function paintPics(g) {
    g.fillStyle = '#c9a878'; g.fillRect(0, 0, 1024, 1024);
    const sky = (x, y, w, h, a, b) => { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, w, h); };
    const hills = (x, y, w, h, y0, amp, c, r) => { const f = 1 + r() * 2.5, p = r() * 6; g.fillStyle = c; g.beginPath(); g.moveTo(x, y + h); for (let i = 0; i <= 24; i++) g.lineTo(x + w * i / 24, y + h * (y0 + amp * Math.sin(p + f * i / 5) + amp * 0.4 * Math.sin(p * 2 + i * 1.3))); g.lineTo(x + w, y + h); g.fill(); };
    const disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const K0 = [
      (x, y, w, h, r) => { sky(x, y, w, h, '#f2b45a', '#c2491f'); disc(x + w * 0.65, y + h * 0.45, h * 0.12, '#fff0c2'); hills(x, y, w, h, 0.62, 0.04, '#7a3420', r); hills(x, y, w, h, 0.8, 0.05, '#31160f', r); },
      (x, y, w, h, r) => { sky(x, y, w, h, '#4f95c9', '#d5ecf5'); g.fillStyle = '#e9f0f4'; g.beginPath(); g.moveTo(x, y + h * 0.65); g.lineTo(x + w * 0.3, y + h * 0.18); g.lineTo(x + w * 0.5, y + h * 0.5); g.lineTo(x + w * 0.72, y + h * 0.25); g.lineTo(x + w, y + h * 0.65); g.fill(); hills(x, y, w, h, 0.62, 0.03, '#3f7a4a', r); sky(x, y + h * 0.74, w, h * 0.26, '#2c6f93', '#17485f'); },
      (x, y, w, h, r) => { sky(x, y, w, h, '#10142c', '#3c2a66'); for (let i = 0; i < 60; i++) disc(x + r() * w, y + r() * h * 0.7, 0.6 + r(), '#ffffff'); hills(x, y, w, h, 0.75, 0.05, '#0a0c16', r); disc(x + w * 0.25, y + h * 0.28, h * 0.09, '#f7eecb'); },
      (x, y, w, h, r) => { ['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x + w * i / 5, y, w / 5 + 1, h); disc(x + w * (i + 0.5) / 5, y + h * (0.25 + 0.5 * (i % 2)), h * 0.16, ['#e9c46a', '#e76f51', '#264653', '#2a9d8f', '#f1f1e8'][i]); }); },
      (x, y, w, h, r) => { sky(x, y, w, h, '#bfe3ef', '#f8f3df'); for (let i = 0; i < 9; i++) { g.fillStyle = ['#d95f4b', '#e8b64a', '#5a8fb0', '#e9dccb', '#7aa66a'][i % 5]; const b = h * (0.35 + r() * 0.3); g.fillRect(x + i * w / 9, y + h - b, w / 9 - 1, b); g.fillStyle = 'rgba(30,40,60,.55)'; for (let j = 0; j < 6; j++) g.fillRect(x + i * w / 9 + 3 + (j % 2) * w / 22, y + h - b + 6 + (j >> 1) * 13, w / 40, 6); } },
      (x, y, w, h, r) => { g.fillStyle = '#f0e9d8'; g.fillRect(x, y, w, h); for (let i = 0; i < 16; i++) { g.globalAlpha = 0.6; disc(x + r() * w, y + r() * h, h * (0.06 + r() * 0.2), ['#d8343a', '#2f80bd', '#f0b429', '#1d1d24', '#3f8f6a'][i % 5]); } g.globalAlpha = 1; },
      (x, y, w, h, r) => { sky(x, y, w, h, '#0f6a86', '#0a2f45'); for (let i = 0; i < 8; i++) { g.strokeStyle = ['#8fe0e6', '#e6f7f2', '#3fb0bf'][i % 3]; g.lineWidth = 3; g.beginPath(); for (let j = 0; j <= 20; j++) g.lineTo(x + w * j / 20, y + h * (0.12 + i * 0.11) + Math.sin(j * 0.8 + i) * h * 0.04); g.stroke(); } },
      (x, y, w, h, r) => { sky(x, y, w, h, '#dfe9d0', '#9cb87a'); for (let i = 0; i < 15; i++) { const a = x + r() * w, b = h * (0.4 + r() * 0.4); g.fillStyle = ['#1f4a2c', '#2f6a3a', '#4d8a48'][i % 3]; g.beginPath(); g.moveTo(a, y + h - b); g.lineTo(a - w * 0.06, y + h); g.lineTo(a + w * 0.06, y + h); g.fill(); } },
      (x, y, w, h) => { sky(x, y, w, h, '#78bfe6', '#e8f4fa'); [['#d8343a', 0.3, 0.32, 0.2], ['#f0b429', 0.65, 0.45, 0.14], ['#3f8f6a', 0.82, 0.22, 0.09]].forEach(([c, a, b, q]) => { disc(x + w * a, y + h * b, h * q, c); g.fillStyle = '#5a3a1c'; g.fillRect(x + w * a - h * q * 0.18, y + h * (b + q * 1.35), h * q * 0.36, h * q * 0.3); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x + w * a, y + h * b, h * q * 0.45, h * q, 0, 0, 7); g.stroke(); }); },
      (x, y, w, h, r) => { sky(x, y, w, h, '#9fd0ea', '#f3efdc'); sky(x, y + h * 0.55, w, h * 0.45, '#2f86b0', '#1b5877'); [[0.3, 1], [0.62, 0.7], [0.82, 0.45]].forEach(([a, k]) => { const c = x + w * a, d = y + h * 0.6; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(c, d); g.lineTo(c, d - h * 0.4 * k); g.lineTo(c + h * 0.25 * k, d); g.fill(); g.fillStyle = '#7a3420'; g.fillRect(c - h * 0.12 * k, d, h * 0.4 * k, h * 0.05 * k); }); },
      (x, y, w, h) => { for (let i = 9; i > 0; i--) disc(x + w / 2, y + h / 2, w * 0.075 * i, ['#e07a1c', '#1d2b4a', '#f3e6c4', '#b8264a'][i % 4]); },
      (x, y, w, h, r) => { sky(x, y, w, h, '#f3cfa0', '#e8a45e'); hills(x, y, w, h, 0.5, 0.06, '#d9822e', r); hills(x, y, w, h, 0.65, 0.06, '#b85f1c', r); hills(x, y, w, h, 0.82, 0.05, '#7d3a10', r); },
      (x, y, w, h, r) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { g.fillStyle = `hsl(${(i * 47 + j * 83) % 360},${45 + r() * 30}%,${40 + r() * 30}%)`; g.fillRect(x + i * w / 6, y + j * h / 4, w / 6 - 2, h / 4 - 2); } },
      (x, y, w, h, r) => { g.fillStyle = '#17202e'; g.fillRect(x, y, w, h); [['#e8b04a', 0.25, 0.5, 0.2], ['#7ab0d8', 0.55, 0.3, 0.1], ['#c96a4a', 0.75, 0.65, 0.14]].forEach(([c, a, b, q]) => disc(x + w * a, y + h * b, h * q, c)); g.strokeStyle = '#d9cfa9'; g.lineWidth = 3; g.beginPath(); g.ellipse(x + w * 0.25, y + h * 0.5, h * 0.34, h * 0.08, 0.3, 0, 7); g.stroke(); for (let i = 0; i < 40; i++) disc(x + r() * w, y + r() * h, 0.8, '#fff'); },
      (x, y, w, h, r) => { sky(x, y, w, h, '#cfd8dc', '#f7f7f5'); hills(x, y, w, h, 0.45, 0.05, '#a9bcc4', r); hills(x, y, w, h, 0.6, 0.05, '#7a96a3', r); hills(x, y, w, h, 0.75, 0.04, '#4a6673', r); },
      (x, y, w, h, r) => { sky(x, y, w, h, '#a7d3ec', '#e9f5f8'); hills(x, y, w, h, 0.6, 0.03, '#5a9a3c', r); for (let i = 0; i < 130; i++) disc(x + r() * w, y + h * (0.68 + r() * 0.32), 1.6 + r() * 2, ['#d8343a', '#f0c33c', '#ffffff', '#8c4aa8'][i % 4]); },
      (x, y, w, h, r) => { sky(x, y, w, h, '#7fb6d8', '#f0e6cf'); g.fillStyle = '#f2f0ea'; g.beginPath(); g.moveTo(x + w * 0.4, y + h * 0.75); g.lineTo(x + w * 0.45, y + h * 0.25); g.lineTo(x + w * 0.58, y + h * 0.25); g.lineTo(x + w * 0.63, y + h * 0.75); g.fill(); g.fillStyle = '#c8302c'; g.fillRect(x + w * 0.43, y + h * 0.4, w * 0.17, h * 0.1); g.fillRect(x + w * 0.44, y + h * 0.17, w * 0.15, h * 0.07); hills(x, y, w, h, 0.78, 0.03, '#46555a', r); },
      (x, y, w, h) => { g.fillStyle = '#efe6d2'; g.fillRect(x, y, w, h); g.strokeStyle = '#2f6a3a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x + w / 2, y + h * 0.95); g.lineTo(x + w / 2, y + h * 0.15); g.stroke(); for (let i = 0; i < 7; i++) [-1, 1].forEach((s) => { g.fillStyle = i % 2 ? '#3f8f4a' : '#76a850'; g.beginPath(); g.ellipse(x + w / 2 + s * w * 0.17, y + h * (0.22 + i * 0.1), w * 0.17, h * 0.035, -s * 0.5, 0, 7); g.fill(); }); },
      (x, y, w, h, r) => { for (let i = 0; i < 14; i++) { g.fillStyle = `hsl(${200 + i * 11},${50 + r() * 20}%,${30 + i * 3}%)`; g.beginPath(); g.moveTo(x, y + h * i / 14); g.lineTo(x + w, y + h * (i - 3) / 14); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill(); } },
      (x, y, w, h, r) => { sky(x, y, w, h, '#2b2f6a', '#f08a4a'); for (let i = 0; i < 7; i++) { const b = h * (0.25 + r() * 0.45); g.fillStyle = '#15172c'; g.fillRect(x + i * w / 7, y + h - b, w / 7 + 1, b); g.fillStyle = '#f7d774'; for (let j = 0; j < 9; j++) if (r() < 0.6) g.fillRect(x + i * w / 7 + 4 + (j % 3) * 6, y + h - b + 8 + Math.floor(j / 3) * 12, 3, 5); } },
      (x, y, w, h, r) => { g.fillStyle = '#1f1d2b'; g.fillRect(x, y, w, h); for (let i = 0; i < 70; i++) { const a = i * 0.42, q = i * w * 0.0062; disc(x + w / 2 + Math.cos(a) * q, y + h / 2 + Math.sin(a) * q, 2 + i * 0.09, `hsl(${i * 7},75%,60%)`); } },
    ];
    for (let i = 0; i < PICN; i++) { const [x, y, w, h] = picCell(i), up = i >= NL, mx = up ? 34 : 44, my = up ? 48 : 30; g.fillStyle = '#c9a878'; g.fillRect(x, y, w, h); g.fillStyle = '#17171a'; g.fillRect(x + 7, y + 7, w - 14, h - 14); g.save(); g.beginPath(); g.rect(x + mx, y + my, w - 2 * mx, h - 2 * my); g.clip(); K0[i](x + mx, y + my, w - 2 * mx, h - 2 * my, SC.rng(i * 13 + 5)); g.restore(); }
  }
  const pics = () => K.mat('#ffffff', { rough: 0.45, map: K.canvasTex('h1:pics', 1024, 1024, paintPics) });
  // a box with a printed face: `face` = first vertex of that side, all other sides show the colour at `edge`
  function printed(w, h, d, cell, face, edge) { const q = new THREE.BoxGeometry(w, h, d), t = q.attributes.uv, [a, b, c, e] = cellUV(cell, 1024); for (let i = 0; i < 24; i++) t.setXY(i, edge[0], edge[1]); [[a, e], [c, e], [a, b], [c, b]].forEach((p, i) => t.setXY(face + i, p[0], p[1])); return q; }
  const picGeo = (i, w, h) => printed(w, h, 0.03, picCell(i), 16, [0.5, 0.008]);
  const sheetGeo = (c, w, h) => printed(w, 0.004, h, PC['n' + c], 8, [(PC.n3[0] + 5) / 1024, 1 - (PC.n3[1] + 40) / 1024]);

  SC.type('h1_picture', { label: 'Picture', size: [0.72, 0.5, 0.03], colors: { main: '#c9a878' }, props: { i: 0 }, mass: 1.6,
    build(g, w, h, d, S, p) { mesh(g, picGeo(p.i, w, h), pics(), 0, h / 2, 0, 1, 1, 1); },
    hit(rec, v) { if (v > 2) SC.sound('wood', { at: [rec.x, rec.y, rec.z], vol: Math.min(0.7, v / 9) }); } });
  SC.type('h1_sheet', { label: 'Notice sheet', size: [0.21, 0.012, 0.297], colors: { main: '#f4f2ea' }, props: { c: 0 }, mass: 0.1, heldTip: 'E: fold a paper plane (E at a board: pin up)',
    build(g, w, h, d, S, p) { mesh(g, sheetGeo(p.c, w, d), paper(), 0, h / 2, 0, 1, 1, 1); },
    useHeld(rec) { if (!SC.types.paper_plane) { SC.drop(); return; } const x = rec.x, y = rec.y, z = rec.z; SC.remove(rec); SC.sound('paper', { vol: 0.6 }); const q = SC.spawn('paper_plane', x, y, z, { rot: SC.player.yaw / DEG }); if (q) SC.grab(q); } });
  SC.type('h1_broom', { label: 'Broom', size: [0.34, 1.35, 0.1], colors: { main: '#b8322c' }, props: { col: 'red' }, mass: 0.9,
    build(g, w, h, d, S, p) { B(g, w, 0.06, 0.05, 0, 0.07, 0, p.col); B(g, w - 0.01, 0.075, 0.08, 0, 0, 0, 'cork'); C(g, 0.012, h - 0.12, 0, 0.12 + (h - 0.12) / 2, 0, 'pine', { seg: 8 }); },
    shapes: (it, w, h, d) => [[w, 0.13, d, 0, 0, 0], [0.03, h - 0.13, 0.03, 0, 0.13, 0]] });
  SC.type('h1_bucket', { label: 'Bucket', size: [0.28, 0.27, 0.28], colors: { main: '#2f6fb5' }, props: { col: 'blue' }, mass: 0.6, round: 'cyl',
    build(g, w, h, d, S, p) { C(g, 0.1, h - 0.03, 0, (h - 0.03) / 2, 0, p.col, { r2: 0.13, seg: 16 }); C(g, 0.138, 0.018, 0, h - 0.03, 0, p.col, { seg: 16 }); C(g, 0.122, 0.004, 0, h - 0.018, 0, 'dark', { seg: 16 }); const q = [[-0.135, h - 0.03, 0], [-0.1, h * 0.7, 0.1], [0, h * 0.58, 0.128], [0.1, h * 0.7, 0.1], [0.135, h - 0.03, 0]]; q.forEach((a, i) => { if (i) rod(g, q[i - 1], a, 0.004, 'steel'); }); } });
  /* ---------- printed things in one mesh whose corners can move ---------- */
  // items: {x,y,z centre, rot, geo, a (roll), off (hidden), ox, oy (turning point)}
  const mt = new THREE.Matrix4(), e1 = new THREE.Euler(), v = new THREE.Vector3(), nn = new THREE.Matrix3();
  function Swarm(R, mat, items) {
    const nv = items.reduce((s, i) => s + i.geo.attributes.position.count, 0), ix = [], uv = []; let o = 0;
    items.forEach((it) => { it.o = o; const g = it.geo; for (let k = 0; k < g.index.count; k++) ix.push(g.index.getX(k) + o); uv.push(...g.attributes.uv.array); o += g.attributes.position.count; });
    const G = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(new Float32Array(nv * 3), 3), N = new THREE.BufferAttribute(new Float32Array(nv * 3), 3);
    G.setAttribute('position', P); G.setAttribute('normal', N); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(ix);
    const place = (it) => {
      const p = it.geo.attributes.position, n = it.geo.attributes.normal; mt.makeRotationFromEuler(e1.set(0, it.rot * DEG, it.a || 0, 'YXZ')); nn.setFromMatrix4(mt); const oy = it.oy || 0;
      for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); v.y -= oy; v.applyMatrix4(mt); if (it.off) v.set(0, 0, 0); P.setXYZ(it.o + k, v.x + it.x, v.y + it.y + oy, v.z + it.z); v.fromBufferAttribute(n, k).applyMatrix3(nn); N.setXYZ(it.o + k, v.x, v.y, v.z); }
      P.needsUpdate = N.needsUpdate = true;
    };
    items.forEach(place); G.computeBoundingSphere(); R.add(new THREE.Mesh(G, mat)); return place;
  }
  const front = (rot, d) => [Math.sin(rot * DEG) * d, Math.cos(rot * DEG) * d];
  // list: [x, z, rot, picture number, size 0 normal | 1 large | 2 small]
  function pictures(R, list) {
    const items = list.map(([x, z, rot, i, s]) => { const up = i >= NL, w = up ? 0.46 : [0.72, 0.9, 0.6][s || 0], h = up ? 0.68 : w * 0.6875, [fx, fz] = front(rot, 0.018); return { x: x + fx, y: 1.47, z: z + fz, rot, i, w, h, geo: picGeo(i, w, h), a: 0, oy: h / 2 }; });
    const place = Swarm(R, pics(), items);
    items.forEach((it) => {
      const f = R.fixture({ name: () => (it.off ? 'Empty hook' : 'Picture'), x: it.x, y: it.y - it.h / 2, z: it.z, rot: it.rot, boxes: [[it.w, it.h, 0.05, 0, 0, 0]], solid: true,
        tip: () => (it.off ? 'bring a picture and press E to hang it' : Math.abs(it.a) > 0.02 ? 'E: put it straight' : 'E: take it down'),
        use() {
          const p = SC.held; if (it.off) { if (!p || p.type !== 'h1_picture') { SC.say('An empty hook. Bring a picture to hang it here.'); return; } hang(p.it.props.i, p.size.w, p.size.h); SC.remove(p); return; }
          if (Math.abs(it.a) > 0.02) { swing(0); SC.sound('tick', { vol: 0.4 }); return; }
          if (p) { SC.say('Your hands are full'); return; }
          const r = fall(); if (r) { SC.grab(r); SC.say('Hang it on any empty hook with E'); }
        },
        hit(q, rec, sp) { if (it.off) return; SC.sound('wood', { at: [f.x, f.y, f.z], vol: Math.min(0.8, sp / 9) }); if (sp > 6) { const r = fall(); if (r && r.b) { const [a, b] = front(it.rot, 0.8); r.b.velocity.set(a, 0.4, b); } } else swing((it.a > 0 ? -1 : 1) * (0.07 + 0.03 * sp * Math.random())); } });
      function swing(to) { const a0 = it.a, a1 = to; if (it.stop) it.stop(); it.stop = SC.animate(1.1, (k) => { it.a = k >= 1 ? a1 : a1 + (a0 - a1) * Math.cos(k * 15) * (1 - k) + (a1 - a0) * 0.25 * Math.sin(k * 15) * (1 - k); place(it); }, () => { it.stop = null; }); }
      function hide() { if (it.stop) it.stop(); it.stop = null; it.off = true; it.a = 0; place(it); f.setBoxes([]); f.cols.push(SC.solidAt(f.x, f.y, f.z, f.rot, [it.w, it.h, 0.04, 0, 0, 0], { ref: f, ghost: true })); }
      function hang(i, w, h) { it.i = i; it.w = w; it.h = h; it.oy = h / 2; it.off = false; it.a = 0.12; const u = picGeo(i, w, h); it.geo = u; retex(it, u); f.setBoxes([[w, h, 0.05, 0, 0, 0]]); swing(0); SC.sound('wood', { at: [f.x, f.y, f.z], vol: 0.4 }); }
      if (SC.friends && SC.friends.sync && f.nid) SC.friends.sync('pic:' + f.nid, () => (it.off ? 0 : [it.i, +it.w.toFixed(3), +it.h.toFixed(3)]), (v) => { // friends see an empty hook too, and what hangs there now
        if (v === 0) { if (!it.off) hide(); return true; } if (!Array.isArray(v) || v.length !== 3 || !Number.isInteger(v[0]) || v[0] < 0 || v[0] >= PICN || !v.slice(1).every((n) => typeof n === 'number' && n > 0.2 && n < 1.2)) return false;
        if (it.off || it.i !== v[0]) hang(v[0], v[1], v[2]); return true; });
      function fall() { hide(); const [a, b] = front(it.rot, 0.07); return SC.spawn('h1_picture', f.x + a, f.y, f.z + b, { rot: it.rot, props: { i: it.i }, size: [it.w, it.h, 0.03] }); }
      function retex(t, u) { const m = place.mesh || (place.mesh = R.r.props.children.find((c) => c.isMesh && c.material === pics())), q = m.geometry.attributes.uv; for (let k = 0; k < 24; k++) q.setXY(t.o + k, u.attributes.uv.getX(k), u.attributes.uv.getY(k)); q.needsUpdate = true; }
    });
  }
  // a cork board with sheets that can be pulled off and pinned up again. sheets: [dx, dy, design, tilt, scale]
  function sheets(R, o) {
    const [fx, fz] = front(o.rot, 0.034), c = Math.cos(o.rot * DEG), s = Math.sin(o.rot * DEG);
    const items = o.sheets.map(([dx, dy, n, a, k], j) => { const w = 0.21 * (k || 1), h = 0.297 * (k || 1), q = sheetGeo(n, w, h); q.rotateX(PI / 2); const [ax, az] = front(o.rot, j % 4 * 0.0015); return { x: o.x + fx + ax + dx * c, y: o.y + dy, z: o.z + fz + az - dx * s, rot: o.rot, a: a || 0, geo: q, n, w, h, dx, dy }; });
    const place = Swarm(R, paper(), items);
    const near = (l) => { let b = null, bd = 0.3; items.forEach((i) => { if (i.off) return; const d = Math.hypot(l.x - i.dx, l.y - o.h / 2 - i.dy); if (d < bd) { bd = d; b = i; } }); return b; };
    const pin = (i, x, y) => { i.dx = Math.round(SC.clamp(x, -o.w / 2 + 0.13, o.w / 2 - 0.13) * 100) / 100; i.dy = Math.round(SC.clamp(y, -o.h / 2 + 0.16, o.h / 2 - 0.16) * 100) / 100; const [ax, az] = front(o.rot, 0.006); i.x = o.x + fx + ax + i.dx * c; i.z = o.z + fz + az - i.dx * s; i.y = o.y + i.dy; i.off = false; i.a = (Math.random() - 0.5) * 0.15; i.pin = true; place(i); };
    const pull = (i, sp) => { i.off = true; place(i); SC.sound('paper', { at: [f.x, f.y + o.h / 2, f.z], vol: 0.5 }); const [a, b] = front(o.rot, 0.2), y = R.y0 + i.y, r = SC.spawn('h1_sheet', R.x0 + i.x + a, y, R.z0 + i.z + b, { rot: o.rot, props: { c: i.n }, size: [i.w, 0.012, i.h] }); if (r && sp) r.b.velocity.set(a * 2, 0.5, b * 2); return r; };
    const f = R.fixture({ name: 'Notice board', x: o.x, y: o.y - o.h / 2, z: o.z, rot: o.rot, boxes: [[o.w, o.h, 0.06, 0, 0, 0]], tip: 'E: pull off a sheet',
      use(q, hit) {
        const p = SC.held; if (p && p.type === 'h1_sheet') { const i = items.find((t) => t.off && t.n === p.it.props.c); if (!i) { SC.say('That sheet does not belong here'); return; } const l = hit.local; pin(i, l.x, l.y - o.h / 2); SC.remove(p); SC.sound('tick', { vol: 0.5 }); return; }
        if (p) { SC.say('Your hands are full'); return; } const i = near(hit.local); if (!i) { SC.say('Only drawing pins here'); return; } SC.grab(pull(i));
      },
      hit(q, rec, sp) { const l = items.filter((t) => !t.off); if (sp > 3 && l.length && rec.type !== 'h1_sheet') pull(l[Math.floor(Math.random() * l.length)], 1); } });
    // for friends: which sheets hang there, and where those are that somebody pinned up again: [number, across, up]
    if (SC.friends && SC.friends.sync && f.nid) { const home = items.map((i) => [i.dx, i.dy, i.x, i.y, i.z, i.a]);
      SC.friends.sync('board:' + f.nid, () => [items.map((i) => (i.off ? 0 : 1)).join(''), ...items.map((i, k) => (i.pin && !i.off ? [k, i.dx, i.dy] : null)).filter(Boolean).slice(0, 16)], (v) => {
        if (!Array.isArray(v) || typeof v[0] !== 'string' || v[0].length !== items.length || !/^[01]*$/.test(v[0]) || v.length > 17 || !v.slice(1).every((q) => Array.isArray(q) && q.length === 3 && Number.isInteger(q[0]) && items[q[0]] && Math.abs(q[1]) < 3 && Math.abs(q[2]) < 3)) return false;
        items.forEach((i, k) => { const on = v[0][k] === '1', q = v.slice(1).find((p) => p[0] === k); if (!on) { if (!i.off) { i.off = true; place(i); } } else if (q) { if (i.off || i.dx !== q[1] || i.dy !== q[2]) pin(i, q[1], q[2]); } else if (i.off || i.pin) { [i.dx, i.dy, i.x, i.y, i.z, i.a] = home[k]; i.off = i.pin = false; place(i); } }); return true; }); }
    return f;
  }
  function board(g, x, y, z, rot, w, h, col) { const s = at(g, x, 0, z, rot); window.RE.sfPart(plane(s, 'cork', w, h, 0, y, 0.022), 'cork'); const t = 0.045; B(s, w + 2 * t, t, 0.035, 0, y + h / 2, 0.018, col); B(s, w + 2 * t, t, 0.035, 0, y - h / 2 - t, 0.018, col); [-1, 1].forEach((k) => B(s, t, h, 0.035, k * (w / 2 + t / 2), y - h / 2, 0.018, col)); return s; }

  /* ---------- walls: other surfaces and real openings ---------- */
  function bricks(line, face, alt) { return (g, W, H) => { const r = SC.rng(41), rows = 40, h = H / rows, w = W / 16; g.fillStyle = line; g.fillRect(0, 0, W, H); for (let j = 0; j < rows; j++) for (let i = -1; i < 17; i++) { g.fillStyle = r() < 0.75 ? face : alt; g.fillRect((i + (j % 2) / 2) * w + 1.6, j * h + 1.6, w - 3.2, h - 3.2); } }; }
  const band = (l) => (g, W, H) => l.forEach(([a, b, c]) => { g.fillStyle = c; g.fillRect(0, H - b / 3 * H, W, (b - a) / 3 * H + 1); });
  const big = (g, W, H) => { band([[0, 1.6, '#d6d2c8'], [1.6, 3, '#e4e1d9']])(g, W, H); for (let j = 0; j < 15; j++) for (let i = -1; i < 9; i++) { g.fillStyle = 'rgba(95,90,80,.35)'; g.fillRect(0, j * H / 15, W / 8, 1.5); g.fillRect((i + (j % 2) / 2) * W / 8, j * H / 15, 1.5, H / 15); g.fillRect((i + 1) * W / 8, j * H / 15, W / 8, 1.5); } };
  const STY = {
    plain: ['sc:w:plain', band([[0, 1.6, '#d9d5cb'], [1.6, 3, '#e6e3db']])], orange: ['sc:w:orange', band([[0, 0.98, '#cfd0cb'], [0.98, 1.95, '#e07a1c'], [1.95, 3, '#e8e6e0']])], panel: ['sc:w:panel', band([[0, 0.1, '#22211f'], [0.1, 2.12, '#dcd5c9'], [2.12, 2.22, '#22211f'], [2.22, 3, '#e6e3db']])],
    brick: ['h1:brick', bricks('#4f4c46', '#d9d6cc', '#cbc7bb')], block: ['h1:block', big], green: ['h1:green', band([[0, 0.06, '#77746c'], [0.06, 0.98, '#3f8f2f'], [0.98, 1.95, '#e07a1c'], [1.95, 3, '#e8e6e0']])],
  };
  const sty = (s) => window.RE.sfShare(K.mat('#ffffff', { map: K.canvasTex(STY[s][0], 1024, 768, STY[s][1], true), rough: 0.75 }), s === 'brick' ? null : 'paint');
  // Rewrites the wall quads of one room. ops: {side, a, b, y0, y1, s: style or null for a hole} in world x or z; holes: rectangles in the ceiling.
  function carve(r, ops, sky) {
    const fm = SC.floorMat(r.floor), root = r.arch.children.find((c) => c.children && c.children.some((m) => m.material === fm)); if (!root) return;
    const M = new SC.Mesher(), S = { n: [r.z0, -1, 1], s: [r.z1, 1, 1], w: [r.x0, -1, 0], e: [r.x1, 1, 0] }, top = r.y + r.h;
    root.children.forEach((me) => {
      const p = me.geometry.attributes.position, n = me.geometry.attributes.normal, t = me.geometry.attributes.uv;
      for (let i = 0; i < p.count; i += 4) {
        const V = [0, 1, 2, 3].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]), N = [n.getX(i), n.getY(i), n.getZ(i)], uv = [0, 1, 2, 3].map((k) => [t.getX(i + k), t.getY(i + k)]); let done = false;
        if (N[1] < -0.5 && Math.abs(V[0][1] - top) < 1e-3 && sky && sky.length) {
          const s = 2.4, turn = r.w > r.d, q = (x, z) => (turn ? [z / s, x / s] : [x / s, -z / s]);
          SC.subtract([r.x0, r.z0, r.x1, r.z1], sky).forEach(([a, b, c, d]) => M.quad(me.material, [a, top, b], [c, top, b], [c, top, d], [a, top, d], N, [q(a, b), q(c, b), q(c, d), q(a, d)])); done = true;
        } else if (Math.abs(N[1]) < 0.5) for (const side in S) {
          const [pl, dir, al] = S[side], c = al ? 2 : 0; if (N[c] * -dir < 0.5 || V.some((q) => Math.abs(q[c] - pl) > 1e-3)) continue;
          const u = al ? 0 : 2, l = ops.filter((o) => o.side === side); if (!l.length) break;
          let list = [[Math.min(V[0][u], V[1][u]), Math.min(V[0][1], V[2][1]), Math.max(V[0][u], V[1][u]), Math.max(V[0][1], V[2][1]), me.material]], hit = false;
          l.forEach((o) => { const h = [o.a, r.y + (o.y0 || 0), o.b, r.y + (o.y1 == null ? 3 : o.y1)], nx = []; list.forEach((q) => { const x = [Math.max(q[0], h[0]), Math.max(q[1], h[1]), Math.min(q[2], h[2]), Math.min(q[3], h[3])]; if (x[0] >= x[2] - 1e-4 || x[1] >= x[3] - 1e-4) { nx.push(q); return; } hit = true; SC.subtract(q.slice(0, 4), [h]).forEach((z) => nx.push(z.concat(q[4]))); if (o.s) nx.push(x.concat(sty(o.s))); }); list = nx; });
          if (!hit) break; done = true; const pt = (a, y) => (al ? [a, y, pl] : [pl, y, a]), f = (a, y) => [(al ? (dir < 0 ? a : -a) : dir < 0 ? -a : a) / 4, (y - r.y) / 3];
          list.forEach(([a, b, c1, d, m]) => M.quad(m, pt(a, b), pt(c1, b), pt(c1, d), pt(a, d), N, [f(a, b), f(c1, b), f(c1, d), f(a, d)])); break;
        }
        if (!done) M.quad(me.material, V[0], V[1], V[2], V[3], N, uv);
      }
    });
    const g = M.build(); window.RE.sfFill(g); // the quads are new, so their surface pattern has to be worked out again
    r.arch.children[r.arch.children.indexOf(root)] = g; g.parent = r.arch; g.updateMatrixWorld(true);
    // lamps that would hang in a skylight
    if (sky && sky.length) r.arch.children.filter((c) => c.children && c.children.some((m) => m.material === r.lampMat)).forEach((c) => c.children.forEach((m) => {
      const q = m.geometry.attributes.position, I = m.geometry.index, out = []; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i); if (!sky.some((h) => q.getX(a) > h[0] - 0.7 && q.getX(a) < h[2] + 0.7 && q.getZ(a) > h[1] - 0.3 && q.getZ(a) < h[3] + 0.3)) out.push(a, I.getX(i + 1), I.getX(i + 2)); } m.geometry.setIndex(out);
    }));
  }
  // take a box out of the wall colliders
  function open(x0, y0, z0, x1, y1, z1) {
    const l = []; SC.near((x0 + x1) / 2, (z0 + z1) / 2, 1.5, (o) => { if (o.ref || o.walk || o.glass || o.ghost || o.s) return; if (o.x + o.hx > x0 + 0.01 && o.x - o.hx < x1 - 0.01 && o.z + o.hz > z0 + 0.01 && o.z - o.hz < z1 - 0.01 && o.y + o.hy > y0 + 0.01 && o.y - o.hy < y1 - 0.01) l.push(o); });
    l.forEach((o) => { const a = [o.x - o.hx, o.y - o.hy, o.z - o.hz, o.x + o.hx, o.y + o.hy, o.z + o.hz]; SC.delSolid(o); const S = SC.solid, ya = Math.max(a[1], y0), yb = Math.min(a[4], y1); S(a[0], a[1], a[2], a[3], ya, a[5]); S(a[0], yb, a[2], a[3], a[4], a[5]); if (o.hx > o.hz) { S(a[0], ya, a[2], x0, yb, a[5]); S(x1, ya, a[2], a[3], yb, a[5]); } else { S(a[0], ya, a[2], a[3], yb, z0); S(a[0], ya, z1, a[3], yb, a[5]); } });
  }

  /* ---------- pieces of scenery ---------- */
  // wall quads with a wall style, from (ax,az) to (bx,bz), outside on the side of (nx,nz)
  const wq = (M, s, ax, az, bx, bz, nx, nz, y0, y1, u0) => { const L = Math.hypot(bx - ax, bz - az), a = u0 || 0; M.quad(sty(s), [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [nx, 0, nz], [[a / 4, y0 / 3], [(a + L) / 4, y0 / 3], [(a + L) / 4, y1 / 3], [a / 4, y1 / 3]]); };
  // a post ends 2 mm in front of its wall: the dining hall uses the same plane from the other side, there its back would flicker
  const post = (M, s, x0, z0, x1, z1) => { wq(M, s, x0, z0, x1, z0, 0, -1, 0, 3, 0); wq(M, s, x1, z0, x1, z1, 1, 0, 0, 3, x1 - x0); wq(M, s, x1, z1, x0, z1, 0, 1, 0, 3, 0.1); wq(M, s, x0, z1, x0, z0, -1, 0, 0, 3, x1 - x0); };
  const strip = (g, x0, z0, x1, z1, col) => (Math.abs(x1 - x0) > Math.abs(z1 - z0) ? B(g, Math.abs(x1 - x0), 0.007, 0.07, (x0 + x1) / 2, 0, z0, col || 'strip') : B(g, 0.07, 0.007, Math.abs(z1 - z0), x0, 0, (z0 + z1) / 2, col || 'strip'));
  const line = (g, x0, z0, x1, z1) => (Math.abs(x1 - x0) > Math.abs(z1 - z0) ? B(g, Math.abs(x1 - x0), 0.02, 0.045, (x0 + x1) / 2, 2.98, z0, 'black') : B(g, 0.045, 0.02, Math.abs(z1 - z0), x0, 2.98, (z0 + z1) / 2, 'black'));
  function arrows(g, x, z, rot) { // red tape: a line with one arrow for each direction
    const s = at(g, x, 0, z, rot), t = () => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-0.07, 0, 0, 0.07, 0, 0, 0, 0, -0.1], 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2)); q.setIndex([0, 1, 2]); return q; };
    B(s, 0.05, 0.004, 0.42, 0, 0, -0.24, 'red'); B(s, 0.05, 0.004, 0.42, 0, 0, 0.24, 'red'); [[0.18, 0], [-0.18, 180]].forEach(([a, r]) => { const q = at(s, a, 0, 0, r); B(q, 0.055, 0.004, 0.15, 0, 0, 0.055, 'red'); sf(mesh(q, pgeo('tri', 'red', t), pal(), 0, 0.004, -0.015, 1, 1, 1), 'red'); });
  }
  function radiator(g, x, z, rot, len, h, y) { const s = at(g, x, y || 0.12, z, rot); B(s, len, h, 0.05, 0, 0, 0.055, 'rad'); B(s, len + 0.02, 0.025, 0.09, 0, h - 0.005, 0.05, 'rad'); const n = Math.round(len / 0.09); for (let i = 0; i < n; i++) B(s, 0.03, h - 0.08, 0.012, (i + 0.5) * len / n - len / 2, 0.04, 0.085, 'radD'); [-1, 1].forEach((k) => rod(s, [k * (len / 2 + 0.03), 0.06, 0.05], [k * (len / 2 + 0.03), -(y || 0.12), 0.05], 0.011, 'rad')); }
  const speaker = (g, x, y, z, rot) => { const s = at(g, x, y, z, rot); B(s, 0.22, 0.3, 0.16, 0, 0, 0.1, 'black'); B(s, 0.18, 0.25, 0.012, 0, 0.025, 0.185, 'dark'); };
  const vent = (g, x, z, rot) => { const s = at(g, x, 2.985, z, rot); B(s, 0.6, 0.016, 0.26, 0, 0, 0, 'white'); B(s, 0.5, 0.004, 0.17, 0, -0.003, 0, 'black'); for (let i = 0; i < 4; i++) B(s, 0.5, 0.006, 0.012, 0, -0.008, -0.06 + i * 0.04, 'iron'); };
  const poster = (g, cell, x, y, z, rot, w) => { const [a, b] = front(rot, 0.012), c = PC[cell]; const m = plane(at(g, x + a, y, z + b, rot), cell, w, w * c[3] / c[2], 0, 0, 0); return m; };
  const beam = (g, x0, z0, x1, z1) => B(g, x1 - x0, 0.2, z1 - z0, (x0 + x1) / 2, 2.8, (z0 + z1) / 2, 'white');

  /* skylight: a wooden shaft through the ceiling with bright daylight on top */
  const planks = () => K.canvasTex('h1:planks', 256, 256, (g, W, H) => { const r = SC.rng(6); for (let i = 0; i < 4; i++) { const c = 225 + r() * 30; g.fillStyle = `rgb(${c},${c * 0.96},${c * 0.88})`; g.fillRect(0, i * H / 4, W, H / 4); for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(120,70,20,.09)'; g.fillRect(0, i * H / 4 + r() * H / 4, W, 1 + r() * 2); } g.fillStyle = 'rgba(70,35,8,.55)'; g.fillRect(0, i * H / 4, W, 2.5); } }, true);
  let skyMat = null, shaftMat = null;
  function skyMats() { if (skyMat) return; skyMat = K.mat('#dfeaf2', { rough: 0.4, emissive: '#eef6ff', glow: 0.95 }); shaftMat = SC.patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#ddb27a').convertSRGBToLinear(), map: planks(), roughness: 0.7, emissive: new THREE.Color('#ddb27a').convertSRGBToLinear(), emissiveMap: planks(), emissiveIntensity: 0.45 })); }
  function skylight(g, M, x0, z0, x1, z1) {
    skyMats(); const k = 0.2, y0 = 3, ym = 3.62, y1 = 3.98, a = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], ix = (x1 - x0) * k, iz = (z1 - z0) * k, b = [[x0 + ix, z0 + iz], [x1 - ix, z0 + iz], [x1 - ix, z1 - iz], [x0 + ix, z1 - iz]], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, fr = K.mat('#cfd6d8', { rough: 0.6, emissive: '#cfdde6', glow: 0.45 }), out = K.mat('#b9b4a8', { rough: 0.9 });
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, A = a[i], D = a[j], E = b[i], F = b[j], n = [cx - (A[0] + D[0]) / 2, 0, cz - (A[1] + D[1]) / 2], q = Math.hypot(n[0], n[2]); n[0] /= q; n[2] /= q; const L = Math.hypot(D[0] - A[0], D[1] - A[1]);
      M.quad(shaftMat, [A[0], y0, A[1]], [D[0], y0, D[1]], [F[0], ym, F[1]], [E[0], ym, E[1]], n, [[0, 0], [L, 0], [L * 0.8, 1], [L * 0.2, 1]]); M.quad(fr, [E[0], ym, E[1]], [F[0], ym, F[1]], [F[0], y1, F[1]], [E[0], y1, E[1]], n);
      M.quad(out, [A[0], 3.4, A[1]], [D[0], 3.4, D[1]], [F[0], y1 + 0.05, F[1]], [E[0], y1 + 0.05, E[1]], [-n[0], 0, -n[2]]); }
    M.quad(skyMat, [b[0][0], y1, b[0][1]], [b[1][0], y1, b[1][1]], [b[2][0], y1, b[2][1]], [b[3][0], y1, b[3][1]], [0, -1, 0]); M.quad(fr, [b[0][0], y1 + 0.05, b[0][1]], [b[1][0], y1 + 0.05, b[1][1]], [b[2][0], y1 + 0.05, b[2][1]], [b[3][0], y1 + 0.05, b[3][1]], [0, 1, 0]);
    B(g, 0.03, 0.03, b[2][1] - b[0][1], cx, y1 - 0.035, cz, 'shade'); [[cx, z0, x1 - x0, 0.03], [cx, z1, x1 - x0, 0.03], [x0, cz, 0.03, z1 - z0], [x1, cz, 0.03, z1 - z0]].forEach(([x, z, w, d]) => B(g, w, 0.02, d, x, 2.985, z, 'woodD'));
  }
  const addM = (g, M) => { const q = M.build(); q.children.forEach((m) => { m.matrixAutoUpdate = true; }); g.add(q); };

  /* clocks that hang from the ceiling and show the time of this computer */
  const clocks = [];
  function clock(R, g, x, z, along) { // along 'x': readable when walking east or west
    const s = at(g, x, 0, z, along === 'x' ? 90 : 0), y = 2.6; B(s, 0.03, 0.2, 0.03, 0, 2.8, 0, 'black'); C(s, 0.185, 0.07, 0, y, 0, 'black', { axis: 'z', seg: 24 }); C(s, 0.02, 0.09, 0, y, 0, 'black', { axis: 'z', seg: 8 });
    const G = new THREE.CircleGeometry(0.165, 24), t = G.attributes.uv, [a, b, c, d] = cellUV(PC.clock, 1024); for (let i = 0; i < t.count; i++) t.setXY(i, a + (0.5 + (t.getX(i) - 0.5) * 0.9) * (c - a), b + (0.5 + (t.getY(i) - 0.5) * 0.9) * (d - b));
    [0, PI].forEach((r) => mesh(s, G, paper(), Math.sin(r) * 0.037, y, Math.cos(r) * 0.037, 1, 1, 1, [0, r, 0]));
    const H = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(new Float32Array(6 * 4 * 3), 3), ix = [], uv = [], nm = [], u = (n) => { const i = CN.indexOf(n); return [((i % 8) + 0.5) / 8, 1 - ((i >> 3) + 0.5) / 8]; };
    for (let k = 0; k < 6; k++) { ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); for (let i = 0; i < 4; i++) { uv.push(...u(k % 3 === 2 ? 'red' : 'black')); const f = k < 3 ? 1 : -1; nm.push(along === 'x' ? f : 0, 0, along === 'x' ? 0 : f); } }
    H.setAttribute('position', P); H.setAttribute('normal', new THREE.Float32BufferAttribute(nm, 3)); H.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); H.setIndex(ix); H.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 0.3);
    R.add(new THREE.Mesh(H, pal()), x, y, z);
    const c1 = { r: R.r, set() { const n = new Date(), S = n.getSeconds(), Mi = n.getMinutes() + S / 60, h = n.getHours() % 12 + Mi / 60; [[h / 12, 0.09, 0.008], [Mi / 60, 0.135, 0.006], [S / 60, 0.14, 0.0025]].forEach(([q, L, w], k) => [1, -1].forEach((f, j) => { const A = q * 2 * PI, sn = Math.sin(A), cs = Math.cos(A), o = 0.041 + k * 0.0015, put = (i, l, e) => { const a0 = (sn * l + cs * e) * f, y0 = cs * l - sn * e; if (along === 'x') P.setXYZ((j * 3 + k) * 4 + i, f * o, y0, -a0); else P.setXYZ((j * 3 + k) * 4 + i, a0, y0, f * o); }; put(0, -0.025, -w); put(1, -0.025, w); put(2, L, w); put(3, L, -w); })); P.needsUpdate = true; } };
    c1.set(); clocks.push(c1);
  }
  let ticking = false;
  function tick() { if (ticking) return; ticking = true; let T = 0, sun = -1; SC.tick((dt) => { T += dt; if (T < 1) return; T = 0; clocks.forEach((c) => { if (c.r.seen === 2) c.set(); }); const s = SC.uniforms.scSun.value; if (s !== sun && skyMat) { sun = s; skyMat.emissiveIntensity = 0.06 + 0.9 * Math.min(1, s); shaftMat.emissiveIntensity = 0.04 + 0.42 * Math.min(1, s); } }); }

  /* wooden doors between the classrooms. The wall stays flat; some hide a real, shallow closet */
  const ROT = { n: 0, w: 90, s: 180, e: 270 };
  function doorLeaf(s, x, plate) { B(s, 0.86, 2.02, 0.04, x, 0, 0, 'wood'); [0.28, 0.6].forEach((q) => B(s, 0.004, 2.0, 0.042, x - 0.43 + 0.86 * q, 0.01, 0, 'woodD')); [-1, 1].forEach((k) => { B(s, 0.035, 0.2, 0.008, x + 0.37, 0.94, k * 0.024, 'steel'); B(s, 0.12, 0.018, 0.018, x + 0.33, 1.05, k * 0.05, 'steel'); }); if (plate) plane(s, plate, 0.24, 0.06, x, 1.55, 0.0215); }
  const doorFrame = (s) => { [-1, 1].forEach((k) => B(s, 0.07, 2.1, 0.07, k * 0.475, 0, 0.015, 'woodD')); B(s, 1.02, 0.07, 0.07, 0, 2.05, 0.015, 'woodD'); B(s, 1.1, 0.004, 0.3, 0, 0, 0.17, 'pine'); };
  function wallPoint(R, side, u) { const r = R.r; return side === 'n' ? [u - r.x0, 0] : side === 's' ? [u - r.x0, r.d] : side === 'w' ? [0, u - r.z0] : [r.w, u - r.z0]; }
  function lockedDoor(R, g, side, u, plate) {
    const [x, z] = wallPoint(R, side, u), rot = ROT[side], s = at(g, x, 0, z, rot); doorFrame(s); doorLeaf(at(s, 0, 0.005, 0.02, 0), 0, plate);
    R.fixture({ name: 'Wooden door', x, z, rot, boxes: [[0.95, 2.05, 0.06, 0, 0, 0.01]], tip: 'Locked. E: knock', use: (f) => { SC.sound('knock', { at: [f.x, f.y + 1.2, f.z] }); SC.say('Locked. Nobody is in there.'); }, hit: (f, r, v2) => SC.sound('knock', { at: [f.x, f.y + 1, f.z], vol: Math.min(1, v2 / 8) }) });
  }
  const DEEP = 0.64;
  function closet(R, g, side, u, plate, fill) {
    const [x, z] = wallPoint(R, side, u), rot = ROT[side], s = at(g, x, 0, z, rot), W = 0.9, wx = R.x0 + x, wz = R.z0 + z, y = R.y0, box = (b, o) => SC.solidAt(wx, y, wz, rot, b, o); doorFrame(s);
    B(s, 0.02, 2.05, DEEP, -W / 2 - 0.01, 0, -DEEP / 2, 'white'); B(s, 0.02, 2.05, DEEP, W / 2 + 0.01, 0, -DEEP / 2, 'white'); B(s, W, 2.05, 0.02, 0, 0, -DEEP, 'grey'); B(s, W, 0.02, DEEP, 0, 2.05, -DEEP / 2, 'white'); B(s, W, 0.02, DEEP, 0, -0.018, -DEEP / 2, 'shade');
    [1.12, 1.6].forEach((q) => { B(s, W, 0.025, 0.31, 0, q - 0.025, -DEEP + 0.165, 'pine'); box([W, 0.025, 0.31, 0, q - 0.025, -DEEP + 0.165]); });
    B(s, W + 0.3, 5.9, 0.03, 0, -3.65, -DEEP - 0.026, 'roof'); // outside: a slim bay down to the ground
    box([0.1, 2.05, DEEP, -W / 2 - 0.05, 0, -DEEP / 2]); box([0.1, 2.05, DEEP, W / 2 + 0.05, 0, -DEEP / 2]); box([W + 0.2, 2.05, 0.1, 0, 0, -DEEP - 0.05]); box([W, 0.3, DEEP, 0, -0.3, -DEEP / 2], { walk: true }); const [ax, az] = front(rot, -DEEP / 2), al = side === 'n' || side === 's'; SC.addFloor(wx + ax - (al ? W / 2 : DEEP / 2), wz + az - (al ? DEEP / 2 : W / 2), wx + ax + (al ? W / 2 : DEEP / 2), wz + az + (al ? DEEP / 2 : W / 2), y); const nook = { x0: wx + ax - (al ? W / 2 : DEEP / 2), x1: wx + ax + (al ? W / 2 : DEEP / 2), z0: wz + az - (al ? DEEP / 2 : W / 2), z1: wz + az + (al ? DEEP / 2 : W / 2), y, room: R.r }; SC.plan.nooks.push(nook);
    const inside = (p) => p.x > nook.x0 - 0.2 && p.x < nook.x1 + 0.2 && p.z > nook.z0 - 0.2 && p.z < nook.z1 + 0.2 && Math.abs(p.y - y) < 1; // the player or a friend stands in it: it stays open
    const o = new THREE.Group(), leaf = new THREE.Group(), q = new THREE.Group(); doorLeaf(q, 0.43, plate); leaf.add(K.bake(q)); leaf.position.set(-0.43, 0.006, 0.03); o.add(leaf); const shut = [[0.86, 2.02, 0.05, 0, 0, 0.03]]; let on = false, stop = null, k0 = 0;
    R.fixture({ name: 'Closet', x, z, rot, obj: o, boxes: shut, isOpen: () => on, tip: () => (on ? 'E: close' : 'E: open'), hit: (f, r, v2) => SC.sound('knock', { at: [f.x, f.y + 1, f.z], vol: Math.min(1, v2 / 8) }),
      use(f) { if (on && !SC.remoteUse && (inside(SC.player.pos) || SC.net && SC.net.players && [...SC.net.players.values()].some((p) => inside(p.pos)))) { SC.say('Somebody is standing in the closet.'); return; } on = !on; if (stop) stop(); const a = k0, b = on ? 1 : 0; f.setBoxes([]); SC.sound(on ? 'door' : 'doorclose', { at: [f.x, f.y + 1, f.z] }); stop = SC.animate(0.7, (k) => { k0 = a + (b - a) * k; leaf.rotation.y = -110 * DEG * k0; }, () => { stop = null; f.setBoxes(on ? [0, 1, 2, 3].map((i) => [0.1, 2.02, 0.22, -0.43 - 0.342 * (i + 0.5) * 0.215, 0, 0.03 + 0.94 * (i + 0.5) * 0.215]) : shut); }); } });
    const c = Math.cos(rot * DEG), n = Math.sin(rot * DEG); fill((t, a, h, b, rr, op) => R.put(t, x + a * c + b * n, h + 0.002, z - a * n + b * c, rot + (rr || 0), op));
  }
  const closetOps = (list) => list.map(([side, u]) => ({ side, a: u - 0.45, b: u + 0.45, y0: 0, y1: 2.05, s: null }));
  const closetOpen = (r, list) => list.forEach(([side, u]) => { const y = r.y, a = u - 0.45, b = u + 0.45; if (side === 'n') open(a, y, r.z0 - 0.4, b, y + 2.05, r.z0 + 0.02); if (side === 's') open(a, y, r.z1 - 0.02, b, y + 2.05, r.z1 + 0.4); if (side === 'w') open(r.x0 - 0.4, y, a, r.x0 + 0.02, y + 2.05, b); if (side === 'e') open(r.x1 - 0.02, y, a, r.x1 + 0.4, y + 2.05, b); });

  /* white window frame at the bend with a sash that opens a little */
  function bendWindow(R, g, x, z, rot, w) { // middle of the window on the wall, w = clear width
    const s = at(g, x, 0, z, rot), y0 = 0.95, y1 = 2.75, F = (a, b, c, d) => B(s, c - a, d - b, 0.09, (a + c) / 2, b, -0.02, 'frame'); F(-w / 2 - 0.05, y0 - 0.06, w / 2 + 0.05, y0 + 0.03); F(-w / 2 - 0.05, y1 - 0.03, w / 2 + 0.05, y1 + 0.07); F(-w / 2 - 0.05, y0, -w / 2 + 0.03, y1); F(w / 2 - 0.03, y0, w / 2 + 0.05, y1); const m = -w / 2 + w * 0.36; F(m - 0.04, y0, m + 0.04, y1); F(-w / 2, 1.72, m, 1.8); F(m + (w / 2 - m) / 2 - 0.035, y0, m + (w / 2 - m) / 2 + 0.035, y1); B(s, w + 0.1, 0.03, 0.2, 0, y0 - 0.08, 0.05, 'frame');
    const o = new THREE.Group(), q = new THREE.Group(), W = m + w / 2 - 0.07, H = 0.68, leaf = new THREE.Group(); [[0, W, 0, 0.06], [0, W, H - 0.06, 0.06]].forEach(([a, b, c, d]) => B(q, b - a, d, 0.05, (a + b) / 2, c, 0, 'frame')); [0.03, W - 0.03].forEach((a) => B(q, 0.06, H, 0.05, a, 0, 0, 'frame')); B(q, 0.03, 0.12, 0.03, W - 0.03, H / 2 - 0.06, 0.04, 'steel'); K.box(q, W - 0.1, H - 0.1, 0.008, W / 2, 0.05, 0, K.mat('#9fb6c4', { rough: 0.05, metal: 0.1, opacity: 0.16 }));
    leaf.add(K.bake(q)); leaf.position.set(-w / 2 + 0.035, 1.02, 0.05); o.add(leaf); let on = false, k0 = 0;
    R.fixture({ name: 'Window', x, z, rot, obj: o, solid: false, pick: [W + 0.1, H + 0.1, 0.14, -w / 2 + 0.035 + W / 2, 0.98, 0.05], tip: () => (on ? 'E: close the window' : 'E: open it a little'), use(f) { on = !on; const a = k0, b = on ? 1 : 0; SC.sound(on ? 'door' : 'doorclose', { at: [f.x, f.y + 1.4, f.z], vol: 0.4 }); if (on) SC.after(0.4, () => SC.sound('whoosh', { at: [f.x, f.y + 1.4, f.z], vol: 0.25 })); SC.animate(0.6, (k) => { k0 = a + (b - a) * k; leaf.rotation.y = -34 * DEG * k0; }); } });
  }

  /* paper snowflakes and flowers on the glass strips */
  const decoTex = () => K.canvasTex('h1:deco', 512, 256, (g) => { g.clearRect(0, 0, 512, 256); for (let i = 0; i < 8; i++) { const x = (i % 4) * 128 + 64, y = (i >> 2) * 128 + 64; g.save(); g.translate(x, y); g.lineCap = 'round'; if (i < 4) { g.strokeStyle = ['#f2f6f8', '#bfe0ee', '#ffffff', '#5fb4d6'][i]; for (let k = 0; k < 6; k++) { g.rotate(PI / 3); g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -54); g.moveTo(-15, -44); g.lineTo(0, -26 - i * 2); g.lineTo(15, -44); if (i % 2) { g.moveTo(-12, -22); g.lineTo(0, -10); g.lineTo(12, -22); } g.stroke(); } g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.stroke(); } else { g.fillStyle = ['#d8d24a', '#e8b0c4', '#9fce6a', '#f2f1ea'][i - 4]; for (let k = 0; k < 6; k++) { g.rotate(PI / 3); g.beginPath(); g.ellipse(0, -30, 17, 26, 0, 0, 7); g.fill(); } g.fillStyle = '#e08a2c'; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); } g.restore(); } });
  function deco(g, list, rot) { // [x, y, z, number, size]
    const m = K.mat('#ffffff', { map: decoTex(), rough: 0.9, opacity: 0.999, side: THREE.DoubleSide }); list.forEach(([x, y, z, i, s]) => { const k = 'dq' + i; let q = geos.get(k); if (!q) { q = new THREE.PlaneGeometry(1, 1); const a = (i % 4) / 4, b = 1 - ((i >> 2) + 1) / 2, t = q.attributes.uv; [[a, b + 0.5], [a + 0.25, b + 0.5], [a, b], [a + 0.25, b]].forEach((p, j) => t.setXY(j, p[0], p[1])); geos.set(k, q); } mesh(g, q, m, x, y, z, s, s, 1, [0, rot, 0]); });
  }

  /* chamfered corner of the inner block with a green base. sx = 1: south-east corner, -1: south-west */
  function bulge(R, M, cx, cz, sx) {
    const P0 = [cx - sx * 0.9, cz], A = [cx - sx * 0.44, cz + 0.5], D = [cx + sx * 0.5, cz - 0.44], P1 = [cx, cz - 0.9]; wq(M, 'orange', P0[0], P0[1], A[0], A[1], -sx * 0.7, 0.7, 0, 3); wq(M, 'green', A[0], A[1], D[0], D[1], sx * 0.707, 0.707, 0, 3); wq(M, 'orange', D[0], D[1], P1[0], P1[1], sx * 0.7, -0.7, 0, 3);
    const mx = (A[0] + D[0]) / 2, mz = (A[1] + D[1]) / 2, rot = 45 * sx; SC.solidAt(R.x0 + mx, R.y0, R.z0 + mz, rot, [1.3, 3, 0.5, 0, 0, -0.25]);
    R.put('bench_black', mx + sx * 0.707 * 0.225, 0, mz + 0.707 * 0.225, rot, { size: [1.3, 0.82, 0.42], fixed: true }); return [-0.34, 0.34].map((u, i) => [mx + u * Math.cos(rot * DEG), mz - u * Math.sin(rot * DEG), rot, i ? 4 : 11, 2]);
  }
  // the slanted south-west corner of the inner block (the reading room): flush with both walls, green below
  function slantCorner(R) { // local x, z of F-CW: from (3, 21.6) to (3.9, 22.5)
    const L = 0.9 * Math.SQRT2, mx = 3.45, mz = 22.05, wx = R.x0 + mx, wz = R.z0 + mz, y = R.y0;
    open(-0.11, y, 21.6, 0.11, y + 3, 22.5); open(0.001, y, 22.39, 0.9, y + 3, 22.61); SC.solidAt(wx, y, wz, -45, [L + 0.04, 3, 0.1, 0, 0, -0.05]);
    R.scene((g) => {
      const M = new SC.Mesher(), tri = (m, h, n, s) => M.quad(m, [2.97, h, 21.55], [3.95, h, 22.53], [2.97, h, 22.53], [2.97, h, 22.53], n, [[2.97, 21.55], [3.95, 22.53], [2.97, 22.53], [2.97, 22.53]].map(([x, z]) => [(R.x0 + x) / s, -(R.z0 + z) / s]));
      wq(M, 'green', 3, 21.6, 3.9, 22.5, -0.707, 0.707, 0, 3); tri(SC.floorMat('vinyl'), 0.002, [0, 1, 0], SC.floorScale('vinyl')); tri(K.mat('#8a5535', { rough: 0.55 }), 2.998, [0, -1, 0], 2.4); addM(g, M);
    });
    R.put('bench_black', mx - 0.16, 0, mz + 0.16, -45, { size: [1.1, 0.82, 0.42], fixed: true });
  }
  SC.fill('F-CIT', (R) => { R.scene((g) => { const M = new SC.Mesher(), d = R.d; wq(M, 'plain', 0.9, d - 0.004, 0.004, d - 0.9, 0.707, -0.707, 0, 3); addM(g, M); }); }); // the same corner from inside
  const bench = (R, x, z, rot, w) => R.put('bench_black', x, 0, z, rot, { size: [w || 2.4, 0.82, 0.42], fixed: true });
  const plane2 = (R, x, z, rot) => R.put('paper_plane', x, 0.002, z, rot);
  // two columns and the ledge that runs around the corner of the gallery. sx: which way the corner points
  function galleryCorner(R, g, M, cx, cz, sx) { const X = (a) => cx - sx * a, p = [[X(0.24), cz], [X(0.24), cz - 0.3], [X(-0.3), cz + 0.24], [X(0), cz + 0.24], [X(0), cz]].map((q) => q); const slab = (h, y, col, e) => { const s = new THREE.Shape(p.map((q, i) => new THREE.Vector2(q[0] + (i === 2 ? sx * e : 0), -(q[1] - (i === 1 ? e : 0))))), q = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); q.rotateX(-PI / 2); const t = q.attributes.uv, k = CN.indexOf(col); for (let i = 0; i < t.count; i++) t.setXY(i, ((k % 8) + 0.5) / 8, 1 - ((k >> 3) + 0.5) / 8); q.setIndex([...Array(q.attributes.position.count).keys()]); sf(mesh(g, q, pal(), 0, y, 0, 1, 1, 1), col); }; slab(0.34, 0, 'white', 0); slab(0.06, 0.34, 'black', 0.05); }

  /* ---------- the corridors ---------- */
  const F = 3.6;
  SC.on('before', () => { const P = SC.plan.byId; P['F-CN'].sides = Object.assign({}, P['F-CN'].sides, { n: 'panel' }); P['F-CSW'].wall = 'orange'; P['F-CSW'].sides = Object.assign({}, P['F-CSW'].sides, { s: 'panel' }); }); // these walls are cream panels in the photos
  // North gallery
  SC.fill('F-CN', (R, r) => {
    tick(); const sk = [[-2.4, -2.35, -0.6, -0.65], [23.6, -2.35, 25.4, -0.65]];
    carve(r, [{ side: 'n', a: -3, b: -0.12, s: 'brick' }, { side: 'n', a: 22.65, b: 23.3, s: 'plain' }], sk);
    R.scene((g) => {
      const M = new SC.Mesher(); sk.forEach((q) => skylight(g, M, q[0] + 3, q[1] + 3, q[2] + 3, q[3] + 3));
      post(M, 'orange', 3.24, 2.62, 3.64, 2.998); post(M, 'orange', 25.36, 2.62, 25.76, 2.998); post(M, 'brick', 14.03, 2.5, 14.97, 2.998); galleryCorner(R, g, M, 3, 3, -1); galleryCorner(R, g, M, 26, 3, 1); addM(g, M);
      B(g, 0.38, 3, 0.03, 14.5, 0, 2.49, 'dgreen'); [0.95, 2.05].forEach((y) => B(g, 0.38, 0.012, 0.034, 14.5, y, 2.489, 'black')); [-1, 1].forEach((k) => B(g, 0.02, 3, 0.035, 14.5 + k * 0.2, 0, 2.492, 'black')); B(g, 1.0, 0.07, 0.03, 14.5, 0, 2.485, 'base');
      beam(g, 3, 2.74, 26, 3); strip(g, 3.3, 2.4, 14.0, 2.4); strip(g, 15, 2.4, 25.7, 2.4); strip(g, 3, 0, 3, 3, 'steel'); strip(g, 26, 0, 26, 2.8, 'steel'); line(g, 26, 0, 26, 3); line(g, 0, 2.98, 3, 2.98); line(g, 26, 2.98, 29, 2.98);
      B(g, 2.8, 0.08, 0.015, 1.45, 0, 0.008, 'base'); plane(g, 'banner', 2.5, 0.69, 1.52, 2.5, 0.05, [0.03, 0, 0]); board(g, 1.52, 1.52, 0.004, 0, 2.4, 1.05, 'wood');
      arrows(g, 5.4, 1.4, 90); arrows(g, 23.2, 1.4, 90); arrows(g, 2, 2.2, 0); vent(g, 9.8, 0.7, 90); vent(g, 19.4, 0.7, 90); speaker(g, 13.98, 2.42, 2.72, 270); clock(R, g, 12.9, 1.5, 'x');
      poster(g, 'n7', 3.44, 1.62, 2.61, 180, 0.2); poster(g, 'p0', 25.56, 1.55, 2.61, 180, 0.34); poster(g, 'n6', 26.04, 1.65, 0, 0, 0.24); B(g, 0.15, 2.1, 0.03, 29 - 0.02, 0, 0.1, 'green', [0, PI / 2, 0]);
      deco(g, [[4.7, 2.62, -0.05, 4, 0.2], [5.05, 2.45, -0.05, 6, 0.16], [5.4, 2.66, -0.05, 5, 0.18], [6.6, 2.5, -0.05, 7, 0.17], [8.2, 2.6, -0.05, 4, 0.18]], 0);
      C(g, 0.2, 0.03, 9.2, 0.015, 2.62, 'iron', { seg: 16 }); C(g, 0.035, 1.3, 9.2, 0.66, 2.62, 'teal', { seg: 12 }); C(g, 0.06, 0.05, 9.2, 1.32, 2.62, 'iron', { seg: 12 });
    }, [[3.24, 0, 2.62, 3.64, 3, 3], [25.36, 0, 2.62, 25.76, 3, 3], [14.03, 0, 2.48, 14.97, 3, 3], [2.8, 0, 2.8, 3.24, 0.4, 3.24], [25.76, 0, 2.8, 26.2, 0.4, 3.24], [9.1, 0, 2.52, 9.3, 1.3, 2.72]]);
    const S = []; [[-1.02, 0.34, 3], [-0.78, 0.35, 11], [-0.5, 0.31, 2, 0, 1.15], [-0.2, 0.33, 0], [0.05, 0.34, 4], [0.33, 0.31, 8, 0, 1.1], [0.62, 0.35, 6], [0.86, 0.34, 7], [1.08, 0.35, 9], [-1.0, 0.0, 10], [-0.76, 0.01, 3], [-0.18, -0.01, 1], [0.08, 0.0, 9], [0.36, -0.04, 7], [0.62, 0.0, 5], [0.88, 0.0, 11], [1.09, 0.01, 3], [-1.0, -0.33, 4], [-0.75, -0.34, 0], [-0.22, -0.33, 6], [0.62, -0.34, 1], [0.87, -0.3, 2], [1.08, -0.34, 10]].forEach(([x, y, n, a, k], i) => S.push([x, y, n, a == null || !a ? (R.rng() - 0.5) * 0.05 : a, k]));
    sheets(R, { x: 1.52, y: 1.52, z: 0, rot: 0, w: 2.4, h: 1.05, sheets: S });
    bench(R, 5.5, 0.225, 0); bench(R, 7.93, 0.225, 0);
    [[6.3, 2.62, 40], [11.6, 2.6, -70], [12.1, 2.66, 15], [20.4, 2.6, 100], [24.6, 2.63, 200]].forEach(([x, z, a]) => plane2(R, x, z, a));
    viewer(R, 9.2, 2.62, 180);
  });

  // Binoculars on a post at the rail
  function viewer(R, x, z, rot) {
    const o = new THREE.Group(), q = new THREE.Group(), hd = new THREE.Group(); [-1, 1].forEach((k) => { C(q, 0.045, 0.24, k * 0.055, 0.09, 0.06, 'teal', { axis: 'z', r2: 0.045, seg: 14 }); C(q, 0.055, 0.05, k * 0.055, 0.09, 0.19, 'rub', { axis: 'z', seg: 14 }); C(q, 0.03, 0.09, k * 0.04, 0.09, -0.1, 'rub', { axis: 'z', seg: 12 }); }); B(q, 0.16, 0.06, 0.12, 0, 0.06, 0.02, 'teal'); B(q, 0.03, 0.07, 0.03, 0, 0, 0.02, 'iron');
    hd.add(K.bake(q)); hd.position.y = 1.34; o.add(hd); let end = null;
    R.fixture({ name: 'Binoculars', x, z, rot, obj: o, solid: false, pick: [0.24, 0.26, 0.4, 0, 1.3, 0.02], tip: 'E: look through',
      use(f) {
        if (end) { SC.stand(); return; } if (SC.player.seat) return; const cam = SC.camera, fov = cam.fov, pl = SC.player, d = document.createElement('div'); d.className = 'h1-scope'; d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;background:radial-gradient(circle 41vmin at calc(50% - 25vmin) 50%,transparent 97%,#000 100%),radial-gradient(circle 41vmin at calc(50% + 25vmin) 50%,transparent 97%,#000 100%);-webkit-mask-composite:source-in;background-blend-mode:normal';
        // two overlapping round holes: an SVG mask is the simplest way to cut both out of the black
        d.style.background = 'none'; d.innerHTML = '<svg width="100%" height="100%" viewBox="-100 -50 200 100" preserveAspectRatio="xMidYMid slice"><path fill="#000" fill-rule="nonzero" mask="url(#h1m)" d="M-400-400h800v800h-800z"/><mask id="h1m"><rect x="-400" y="-400" width="800" height="800" fill="#fff"/><circle cx="-24" r="36" fill="#000"/><circle cx="24" r="36" fill="#000"/></mask></svg>'; document.body.append(d);
        const [a, b] = front(f.rot, 0.12); hd.visible = false; let t = 0, y0 = null, p0 = 0;
        const off = SC.tick((dt) => { t += dt; const k = Math.min(1, t / 0.4); if (cam.fov !== fov + (15 - fov) * k) { cam.fov = fov + (15 - fov) * k; cam.updateProjectionMatrix(); } if (t < 0.45) return; if (y0 != null) { pl.yaw = y0 + (pl.yaw - y0) * 0.3; pl.pitch = p0 + (pl.pitch - p0) * 0.3; } y0 = pl.yaw; p0 = pl.pitch; hd.rotation.y = pl.yaw - f.rot * DEG + PI; });
        end = () => { off(); end = null; hd.visible = true; d.remove(); cam.fov = fov; cam.updateProjectionMatrix(); };
        SC.sit(f.x + a, F + 1.5, f.z + b, -(180 - f.rot) * DEG + PI, { leave: () => end && end() }); SC.say('Look around. Walk or press E to stop.');
      } });
  }

  // West gallery with the reading room wall
  SC.fill('F-CW', (R, r) => {
    tick(); const sk = [[-2.4, 23.0, -0.6, 24.8]];
    const win = { x0: -2.55, x1: -0.05, z0: 28.42, z1: 28.5, y0: F + 0.62, y1: F + 2.75, alongX: true };
    carve(r, [{ side: 'w', a: 0, b: 1.3, s: 'plain' }, { side: 'w', a: 7.6, b: 8.8, s: 'plain' }, { side: 'w', a: 15.15, b: 16.4, s: 'orange' }, { side: 's', a: win.x0, b: win.x1, y0: 0.62, y1: 2.75, s: null }, { side: 'e', a: 21.6, b: 22.5, s: null }], sk);
    open(win.x0, win.y0, 28.38, win.x1, win.y1, 28.8); SC.glazing(r.arch, win, { colour: '#e4e2dc', mull: 1.25, pane: SC.plan.inside && SC.frosted() }); r.windows.push(win); SC.relight(r);
    slantCorner(R); r.arch.traverse((m) => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i + 3 < p.count; i += 4) if ([0, 1, 2, 3].every((k) => Math.abs(p.getZ(i + k) - 22.5) < 1e-3 && p.getX(i + k) > -0.001 && p.getX(i + k) < 0.101 && p.getY(i + k) < F + 3.01)) { for (let k = 0; k < 4; k++) p.setXYZ(i + k, 0, F, 22.5); p.needsUpdate = true; } }); // the jamb of the opening to the south corridor would stand free in front of the slant
    R.scene((g) => {
      const M = new SC.Mesher(); sk.forEach((q) => skylight(g, M, q[0] + 3, q[1], q[2] + 3, q[3])); post(M, 'orange', 2.62, 0.24, 2.998, 0.64); post(M, 'orange', 2.66, 10.84, 2.998, 11.3); addM(g, M);
      beam(g, 2.74, 0, 3, 11.3); strip(g, 2.4, 0.3, 2.4, 11.2); strip(g, 0, 0.02, 3, 0.02, 'steel'); strip(g, 0, 22.5, 2.6, 22.5, 'steel'); strip(g, 3, 22.8, 3, 25.3, 'steel'); strip(g, 0, 26.2, 0, 28.4, 'steel'); line(g, 0, 22.5, 3, 22.5); line(g, 2.98, 22.6, 2.98, 25.3); line(g, 0, 25.4, 3, 25.4);
      B(g, 0.05, 0.08, 1.25, 0.008, 0, 0.67, 'base'); board(g, 0, 1.5, 0.67, 90, 1.02, 0.72, 'woodD'); { const s = at(g, 0.028, 1.77, 0.67, 90); plane(s, 'h0', 0.48, 0.09, -0.25, 0, 0); plane(s, 'h1', 0.4, 0.09, 0.27, 0, 0); }
      { const s = at(g, 0.01, 1.5, 8.2, 90); B(s, 0.56, 0.42, 0.02, 0, -0.21, 0, 'steel'); plane(s, 'plan', 0.5, 0.36, 0, 0, 0.012); }
      arrows(g, 1.7, 20.4, 0); arrows(g, 1.6, 4.6, 0); arrows(g, 1.2, 26, 90); vent(g, 0.8, 6.2, 0); vent(g, 0.8, 12.6, 0); speaker(g, 2.99, 2.42, 15.2, 270); clock(R, g, 1.5, 10.2, 'z');
      radiator(g, 1.6, 28.4, 180, 1.8, 0.36); [[0.6, 0.02], [2.75, 0.02]].forEach(([y, h]) => B(g, 2.5, h, 0.14, 1.7, y, 28.45, 'frame')); [0.45, 2.95].forEach((x) => B(g, 0.02, 2.15, 0.14, x, 0.6, 28.45, 'frame')); poster(g, 'n4', 2.99, 1.6, 13.05, 270, 0.21); poster(g, 'p2', 2.99, 1.5, 15.0, 270, 0.4);
    }, [[2.62, 0, 0.24, 3, 3, 0.64], [2.66, 0, 10.84, 3, 3, 11.3]]);
    sheets(R, { x: 0, y: 1.45, z: 0.67, rot: 90, w: 1.0, h: 0.6, sheets: [[0.3, 0.02, 3, 0.02], [-0.32, -0.02, 11, -0.02], [-0.02, -0.03, 9, 0.03]] });
    bench(R, 2.775, 16.55, 270); bench(R, 2.775, 18.98, 270); bench(R, 2.775, 20.86, 270, 1.3);
    bench(R, 1.47, 28.07, 180, 2.0); bench(R, 2.775, 26.72, 270, 2.25);
    pictures(R, [[3, 11.72, 270, 17], [3, 12.5, 270, 4], [3, 15.75, 270, 1, 1], [3, 16.75, 270, 6], [3, 17.6, 270, 12], [3, 18.45, 270, 18], [3, 19.25, 270, 8], [3, 20.1, 270, 3], [3, 20.95, 270, 15], [3.21, 21.81, 315, 11, 2], [3.69, 22.29, 315, 0, 2]]);
    plane2(R, 2.62, 5.4, 80); plane2(R, 2.6, 8.8, -20); R.put('ball_small', 2.72, 0.002, 19.3, 0);
  });

  // South corridor with the long row of pictures
  SC.fill('F-CS', (R, r) => {
    tick(); const sk = [[23.6, 23.0, 25.4, 24.8]];
    carve(r, [{ side: 's', a: 0, b: 3.1, s: 'orange' }, { side: 's', a: 8.0, b: 10.6, s: 'plain' }, { side: 's', a: 19.2, b: 23, s: 'orange' }, { side: 'n', a: 0, b: 0.9, s: null }], sk);
    let extra; R.scene((g) => {
      const M = new SC.Mesher(); sk.forEach((q) => skylight(g, M, q[0], q[1] - 22.5, q[2], q[3] - 22.5)); extra = bulge(R, M, 23, 0, 1); wq(M, 'green', 0, -0.9, 0.9, 0, -0.707, 0.707, 0, 3); /* the slanted corner of F-CW, also here: F-CW may be culled */ addM(g, M);
      B(g, 0.52, 3, 0.05, 11.66, 0, 0.026, 'dgreen'); [0.95, 2.05].forEach((y) => B(g, 0.52, 0.012, 0.054, 11.66, y, 0.026, 'black')); [-1, 1].forEach((k) => B(g, 0.02, 3, 0.055, 11.66 + k * 0.27, 0, 0.028, 'black'));
      strip(g, 23, 0.55, 23, 2.8, 'steel'); strip(g, 23.4, 0, 26, 0, 'steel'); strip(g, 26, 0, 26, 2.8, 'steel'); line(g, 23, 0.45, 23, 2.8); line(g, 23.45, 0.02, 26, 0.02); line(g, 26, 0, 26, 2.8); B(g, 0.2, 2.1, 0.02, 25.9, 0, 2.79, 'green');
      arrows(g, 24.4, 2.1, 90); arrows(g, 17.4, 1.7, 90); arrows(g, 1.6, 1.7, 90); vent(g, 6.6, 1.9, 90); vent(g, 14.9, 1.9, 90); speaker(g, 19.6, 2.42, 0.01, 0); poster(g, 'n6', 1.2, 1.55, 2.8, 180, 0.24); poster(g, 'n9', 19.75, 1.5, 2.8, 180, 0.21); clock(R, g, 9.9, 1.4, 'x');
    });
    for (let i = 0; i < 4; i++) bench(R, 2.35 + i * 2.42, 0.225, 0); for (let i = 0; i < 3; i++) bench(R, 12.03 + i * 2.42, 0.225, 0);
    pictures(R, [[1.7, 11], [2.65, 16], [3.5, 9], [4.45, 5, 1], [5.4, 14], [6.3, 2], [7.2, 19], [8.05, 10], [9.0, 7], [10.0, 0, 1], [10.95, 13, 2], [12.55, 8], [13.45, 12], [14.35, 1], [15.2, 20], [16.05, 6], [17.0, 3, 1], [17.95, 15], [18.8, 18], [19.55, 4, 2]].map(([x, i, s]) => [x, 0, 0, i, s]).concat(extra));
    R.put('school_bag', 8.35, 0.002, 0.68, 20); R.put('water_bottle', 16.9, 0.002, 0.62, 0);
  });

  // East gallery
  SC.fill('F-CE', (R, r) => {
    tick(); carve(r, [{ side: 'e', a: 6.5, b: 7.4, s: 'brick' }, { side: 'e', a: 13.9, b: 14.8, s: 'brick' }, { side: 'e', a: 21.3, b: 22.5, s: 'brick' }]);
    R.scene((g) => {
      const M = new SC.Mesher(); post(M, 'orange', 0.002, 0.24, 0.38, 0.64); post(M, 'orange', 0.002, 10.84, 0.34, 11.3); addM(g, M);
      beam(g, 0, 0, 0.26, 11.3); strip(g, 0.6, 0.3, 0.6, 11.2); strip(g, 0, 0.02, 3, 0.02, 'steel'); line(g, 0, 0.02, 3, 0.02); arrows(g, 1.6, 9.2, 0); arrows(g, 1.6, 1.2, 0); vent(g, 2.2, 2.6, 0); vent(g, 2.2, 8.2, 0); vent(g, 2.2, 16.4, 0); speaker(g, 0.01, 2.42, 11.7, 90); clock(R, g, 1.5, 10.4, 'z'); poster(g, 'p1', 0.38, 1.52, 0.44, 90, 0.34); poster(g, 'n8', 2.995, 1.6, 21.8, 270, 0.21);
    }, [[0, 0, 0.24, 0.38, 3, 0.64], [0, 0, 10.84, 0.34, 3, 11.3]]);
    bench(R, 0.225, 15.95, 90); bench(R, 0.225, 18.38, 90); bench(R, 0.225, 20.26, 90, 1.3);
    pictures(R, [[11.95, 16], [14.3, 13], [15.2, 7, 1], [16.15, 5], [17.0, 10], [17.8, 19], [18.6, 9], [19.5, 14], [20.4, 0], [21.1, 2, 2]].map(([z, i, s]) => [0, z, 90, i, s]));
    plane2(R, 0.4, 3.6, 120); plane2(R, 0.38, 7.4, 60); R.put('cap', 0.7, 0.002, 19.5, 40);
  });

  // short corridor to the south-west classroom
  SC.fill('F-CSW', (R, r) => {
    carve(r, [{ side: 's', a: -4.6, b: -3, s: 'orange' }]);
    R.scene((g) => { radiator(g, 0, 1.1, 90, 1.3, 0.6); poster(g, 'p2', 0, 1.5, 1.1, 90, 0.42); poster(g, 'n1', 6.6, 1.55, 2.2, 180, 0.21); vent(g, 2.4, 1.1, 90); arrows(g, 5.6, 1.1, 90); B(g, 4.2, 0.08, 0.015, 5.1, 0, 0.008, 'base'); });
    pictures(R, [[3.8, 0, 0, 14], [4.75, 0, 0, 5], [5.7, 0, 0, 1], [6.6, 0, 0, 20]]);
  });

  // East wing
  SC.fill('F-EW', (R, r) => {
    tick(); const cl = [['n', 45.85], ['s', 55.75]], base = [];
    carve(r, [{ side: 'n', a: 23.3, b: 26.45, s: 'plain' }, { side: 'w', a: -5.7, b: -3, s: 'plain' }, { side: 'e', a: -5.7, b: -3, s: 'plain' }, { side: 's', a: 26, b: 30.6, s: 'plain' }]
      .concat([['n', 33.6, 34.6, 'block'], ['n', 34.6, 37.2, 'plain'], ['n', 43.7, 44.6, 'block'], ['n', 44.6, 47.2, 'plain'], ['n', 53.7, 54.6, 'block'], ['n', 54.6, 57.2, 'plain'], ['s', 44.6, 46.95, 'plain'], ['s', 46.95, 48.0, 'block'], ['s', 54.6, 56.95, 'plain'], ['s', 56.95, 58.0, 'block'], ['s', 36.4, 38.0, 'block']].map(([side, a, b, s]) => { base.push([side, a, b]); return { side, a, b, s }; }), closetOps(cl)));
    closetOpen(r, cl);
    R.scene((g) => {
      base.forEach(([side, a, b]) => { const cut = cl.find((c) => c[0] === side && c[1] > a && c[1] < b), z = side === 'n' ? 0.008 : 2.692, seg = (p, q) => B(g, q - p, 0.08, 0.016, (p + q) / 2 - 23.3, 0, z, 'base'); if (cut) { seg(a, cut[1] - 0.51); seg(cut[1] + 0.51, b); } else seg(a, b); });
      B(g, 0.016, 0.08, 2.7, 0.008, 0, 1.35, 'base'); radiator(g, 1.55, 0, 0, 2.0, 0.3, 0.1); radiator(g, 4.6, 2.7, 180, 2.1, 0.62); bendWindow(R, g, 1.55, 0, 0, 2.5);
      strip(g, 0, 2.7, 2.7, 2.7, 'steel'); strip(g, 2.7, 0, 2.7, 2.7, 'steel'); strip(g, 13.9, 0, 13.9, 2.7, 'steel'); line(g, 0, 2.68, 2.7, 2.68); line(g, 13.9, 0, 13.9, 2.7); line(g, 41.3 - 17.5, 0, 41.3 - 17.5, 2.7);
      arrows(g, 5.2, 1.3, 90); arrows(g, 38, 1.35, 90); B(g, 0.62, 3, 0.03, 11.6, 0, 2.685, 'dgreen'); [1.0, 2.05].forEach((y) => B(g, 0.62, 0.012, 0.034, 11.6, y, 2.684, 'black')); clock(R, g, 22.6, 1.35, 'x'); speaker(g, 24.05, 2.42, 2.69, 180); speaker(g, 32.7, 2.42, 0.01, 0); vent(g, 16, 1.35, 90); vent(g, 36, 1.35, 90); poster(g, 'n0', 3.05, 1.62, 2.7, 180, 0.21); poster(g, 'n5', 13.1, 1.5, 2.7, 180, 0.22);
      deco(g, [[3.8, 2.6, -0.06, 0, 0.3], [4.35, 2.42, -0.06, 3, 0.22], [4.9, 2.66, -0.06, 2, 0.26], [5.7, 2.5, -0.06, 1, 0.3], [6.4, 2.68, -0.06, 3, 0.2], [7.0, 2.46, -0.06, 0, 0.26], [7.8, 2.6, -0.06, 2, 0.32], [8.5, 2.48, -0.06, 1, 0.22]], 0); deco(g, [[16.6, 2.6, 2.76, 0, 0.26], [17.5, 2.48, 2.76, 1, 0.22], [18.4, 2.62, 2.76, 2, 0.28]], PI);
      lockedDoor(R, g, 'n', 35.85, 't2'); lockedDoor(R, g, 'n', 55.85, 't1'); lockedDoor(R, g, 's', 45.75, null);
      closet(R, g, 'n', 45.85, 't0', (P) => { P('h1_broom', -0.2, 0, -0.16, 0); P('h1_broom', 0.22, 0, -0.14, 0, { props: { col: 'blue' } }); P('h1_bucket', 0, 0, -0.46, 0); P('carton', -0.2, 1.12, -0.48, 0, { size: [0.36, 0.3, 0.26] }); P('carton', 0.22, 1.12, -0.48, 6, { size: [0.36, 0.3, 0.26] }); P('tape_roll', 0.1, 1.6, -0.48, 0); });
      closet(R, g, 's', 55.75, 't1', (P) => { P('carton', -0.18, 0, -0.3, 0, { size: [0.42, 0.36, 0.34] }); P('carton', -0.18, 0.362, -0.3, 8, { size: [0.36, 0.3, 0.26] }); P('h1_bucket', 0.26, 0, -0.3, 0); P('carton', 0, 1.12, -0.48, 0, { size: [0.36, 0.3, 0.26] }); P('globe', -0.1, 1.6, -0.48, 0); });
    });
    bench(R, 1.55, 0.31, 0); bench(R, 0.235, 1.22, 90, 1.3);
    R.put('scarf', 2.1, 0.452, 0.33, 0);
  });

  // South wing
  SC.fill('F-SW', (R, r) => {
    tick(); const cl = [['w', 42.7], ['e', 52.3]], base = [];
    const win = { x0: 28.72, x1: 28.8, z0: 22.7, z1: 24.4, y0: F + 0.95, y1: F + 2.75, alongX: false };
    carve(r, [{ side: 'n', a: 26, b: 28.6, s: 'plain' }, { side: 'e', a: 22.5, b: 24.7, s: 'plain' }, { side: 'w', a: 25.3, b: 30.0, s: 'plain' }]
      .concat([['e', 31.15, 31.65, 'block'], ['e', 31.65, 34.7, 'plain'], ['e', 40.9, 41.6, 'block'], ['e', 41.6, 44.1, 'plain'], ['e', 50.2, 50.9, 'block'], ['e', 50.9, 53.9, 'plain'], ['w', 40.9, 41.6, 'block'], ['w', 41.6, 44.1, 'plain'], ['w', 50.2, 50.9, 'block'], ['w', 50.9, 53.9, 'plain'], ['w', 31.8, 34.7, 'plain']].map(([side, a, b, s]) => { base.push([side, a, b]); return { side, a, b, s }; }), closetOps(cl), [{ side: 'e', a: win.z0, b: win.z1, y0: 0.95, y1: 2.75, s: null }]));
    closetOpen(r, cl); open(28.58, win.y0, win.z0, 29, win.y1, win.z1); SC.glazing(r.arch, win, { colour: '#e4e2dc', mull: 3, pane: SC.plan.inside && SC.frosted() }); r.windows.push(win); SC.relight(r);
    R.scene((g) => {
      base.forEach(([side, a, b]) => { const cut = cl.find((c) => c[0] === side && c[1] > a && c[1] < b), x = side === 'w' ? 0.008 : 2.592, seg = (p, q) => B(g, 0.016, 0.08, q - p, x, 0, (p + q) / 2 - 22.5, 'base'); if (cut) { seg(a, cut[1] - 0.51); seg(cut[1] + 0.51, b); } else seg(a, b); });
      const w0 = win.z0 - 22.5, w1 = win.z1 - 22.5, wm = (w0 + w1) / 2; [[0.94, 0.012], [2.75, 0.012]].forEach(([y, h]) => B(g, 0.3, h, w1 - w0, 2.75, y, wm, 'frame')); [w0, w1].forEach((z) => B(g, 0.3, 1.8, 0.012, 2.75, 0.95, z, 'frame')); bendWindow(R, g, 2.6, wm, 270, w1 - w0);
      radiator(g, 2.6, 1.15, 270, 1.5, 0.3, 0.1); radiator(g, 0, 4.6, 90, 2.0, 0.62); strip(g, 0, 2.15, 2.6, 2.15, 'steel'); line(g, 0, 2.15, 2.6, 2.15); line(g, 0, 19, 2.6, 19); line(g, 0, 28.3, 2.6, 28.3); B(g, 0.03, 2.1, 0.2, 0, 0, 2.9, 'green');
      arrows(g, 1.3, 3.4, 0); arrows(g, 1.3, 35.6, 0); [[0.42, 20.5], [2.2, 30.4]].forEach(([x, z]) => { plane(g, 'tape', 1.4, 0.06, x, 0.004, z, [-PI / 2, 0, PI / 2]); }); B(g, 0.03, 3, 0.66, 0.015, 0, 10.6, 'dgreen'); [1.0, 2.05].forEach((y) => B(g, 0.034, 0.012, 0.66, 0.016, y, 10.6, 'black'));
      clock(R, g, 1.3, 20.2, 'z'); speaker(g, 0.01, 2.42, 18.8, 90); vent(g, 1.3, 14, 0); vent(g, 1.3, 26, 0); B(g, 0.14, 0.14, 0.05, 0.9, 1.25, 0.03, 'dark'); poster(g, 'n10', 2.6, 1.6, 9.65, 270, 0.21); poster(g, 'p1', 0, 1.5, 31.05, 90, 0.4);
      lockedDoor(R, g, 'e', 33.15, 't2'); lockedDoor(R, g, 'e', 42.7, null); lockedDoor(R, g, 'w', 52.3, 't1');
      closet(R, g, 'w', 42.7, 't0', (P) => { P('h1_broom', -0.22, 0, -0.15, 0, { props: { col: 'blue' } }); P('h1_broom', 0.2, 0, -0.15, 0); P('h1_bucket', -0.05, 0, -0.45, 0, { props: { col: 'red' } }); P('carton', 0, 1.12, -0.48, 4, { size: [0.36, 0.3, 0.26] }); P('carton', 0.05, 1.6, -0.48, 0, { size: [0.36, 0.3, 0.26] }); });
      closet(R, g, 'e', 52.3, 't2', (P) => { P('carton', 0.18, 0, -0.32, 0, { size: [0.42, 0.36, 0.34] }); P('h1_broom', -0.24, 0, -0.16, 0); P('carton', -0.2, 1.12, -0.48, 0, { size: [0.36, 0.3, 0.26] }); P('ball_small', 0.2, 1.12, -0.48, 0); P('carton', 0, 1.6, -0.48, 0, { size: [0.36, 0.3, 0.26] }); });
    });
    bench(R, 1.3, 0.225, 0); bench(R, 2.365, 1.2, 270, 1.3); R.put('book', 1.8, 0.452, 0.25, 15);
  });
})();
