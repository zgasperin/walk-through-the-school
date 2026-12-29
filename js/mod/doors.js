/* Doors: how every kind of leaf looks, room numbers, hanging signs, coloured squares beside the classrooms, exit signs,
   knocking on locked doors and doors that burst open. Everything is drawn from one texture sheet, so a leaf is one mesh
   (plus one for its glass) and all signs of a corridor are one mesh. */
(function () {
  const SC = window.SC, K = SC.K, PI = Math.PI, N = 1024;

  /* ---------- the sheet ---------- */
  const T = {}; // name -> [x, y, w, h] in pixels, or flat colours: a point
  const FLAT = { // colour, roughness, metalness
    black: ['#1b1918', 0.45, 0], metal: ['#c3c6c6', 0.32, 0.6], alu: ['#cfd1cd', 0.42, 0.15], green: ['#1f4a31', 0.45, 0.1], dark: ['#1c2822', 0.5, 0.1], shell: ['#d8cda8', 0.7, 0],
    board: ['#17181b', 0.6, 0], sBlue: ['#3a94c9', 0.6, 0], sOrange: ['#dd8429', 0.6, 0], sGreen: ['#6f9c33', 0.6, 0], qGreen: ['#5f7d2f', 0.65, 0], qOrange: ['#e2811f', 0.65, 0], qBlue: ['#2350b4', 0.65, 0], qRed: ['#cf472a', 0.65, 0],
    white: ['#efeee9', 0.6, 0], closer: ['#c9cac6', 0.45, 0.1], panel: ['#dcd5c9', 0.6, 0], kick: ['#22211f', 0.6, 0], beige: ['#b48c58', 0.55, 0], frost: ['#465256', 0.3, 0], pane: ['#262a2b', 0.12, 0], iron: ['#2a2d2c', 0.5, 0.3], exit: ['#0c8a4b', 0.5, 0], bark: ['#7a4c22', 0.6, 0],
  };
  Object.keys(FLAT).forEach((k, i) => { T[k] = [i * 32, 848, 32, 32, 1]; });
  T.wood = [0, 0, 256, 512]; T.oak = [256, 0, 256, 512]; T.cream = [512, 0, 256, 512]; T.barn = [768, 0, 256, 512];
  for (let i = 0; i < 10; i++) { T['d' + i] = [i * 64, 512, 64, 96]; T['w' + i] = [i * 64, 608, 64, 96]; }
  T.wc = [640, 512, 128, 96]; T.man = [768, 512, 64, 96]; T.woman = [832, 512, 64, 96]; T.wcW = [640, 608, 128, 96];
  const SMALL = ['učilnica', 'predavalnica', 'pisarna']; SMALL.forEach((s, i) => { T['s:' + s] = [768, 608 + i * 32, 256, 32]; });
  const LABEL = ['KNJIŽNICA', 'ČITALNICA', 'AMFITEATER', 'ELEKTRO VZDRŽEVANJE', 'VZDRŽEVANJE', 'ZBORNICA', 'RAVNATELJICA'];
  LABEL.forEach((s, i) => { T['l:' + s] = i < 6 ? [(i % 3) * 256, 704 + Math.floor(i / 3) * 48, 256, 48] : [768, 704, 256, 48]; if (i < 3) T['h:' + s] = [i * 256, 800, 256, 48]; });
  T.exitD = [0, 896, 256, 128]; T.exitU = [256, 896, 256, 128]; T.star = [768, 768, 256, 256];
  const sub = (t, a, b, c, d) => { const q = T[t]; return [q[0] + q[2] * a, q[1] + q[3] * b, q[2] * (c - a), q[3] * (d - b)]; };
  T.stile = sub('wood', 0.1, 0, 0.3, 1); T.bstile = sub('barn', 0.02, 0, 0.23, 1); T.plank = sub('barn', 0.27, 0, 0.48, 0.5);

  const FONT = '"Segoe UI", "Trebuchet MS", Arial, sans-serif';
  function veneer(g, [x, y, w, h], base, line, n, seed) { // long vertical grain
    const r = SC.rng(seed); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = base; g.fillRect(x, y, w, h);
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? 'rgba(255,225,170,.07)' : 'rgba(70,30,0,.06)'; g.fillRect(x + r() * w, y, 20 + r() * 50, h); }
    for (let i = 0; i < n; i++) { const a = x + r() * w, s = (r() - 0.5) * 22; g.strokeStyle = line + (0.05 + r() * 0.13).toFixed(3) + ')'; g.lineWidth = 0.8 + r() * 1.6; g.beginPath(); g.moveTo(a, y); g.bezierCurveTo(a + s, y + h * 0.3, a - s, y + h * 0.65, a + s * 0.5, y + h); g.stroke(); }
    g.restore();
  }
  function person(g, x, y, woman) { const c = x + 32; g.beginPath(); g.arc(c, y + 17, 9, 0, 7); g.fill(); g.beginPath(); if (woman) { g.moveTo(c - 6, y + 29); g.lineTo(c + 6, y + 29); g.lineTo(c + 18, y + 64); g.lineTo(c - 18, y + 64); } else g.rect(c - 12, y + 29, 24, 36); g.fill(); g.fillRect(c - 9, y + 62, 7, 28); g.fillRect(c + 2, y + 62, 7, 28); }
  function runner(g, [x, y, w, h], up) {
    g.fillStyle = FLAT.exit[0]; g.fillRect(x, y, w, h); g.fillStyle = g.strokeStyle = '#f4fbf5'; g.lineCap = g.lineJoin = 'round';
    g.fillRect(x + 22, y + 18, 58, 92); g.fillStyle = g.strokeStyle = FLAT.exit[0]; // open door with a running figure in front of it
    const L = (w0, p, col) => { g.strokeStyle = col; g.lineWidth = w0; g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(x + a, y + b) : g.moveTo(x + a, y + b))); g.stroke(); };
    [['#0c8a4b', 7], ['#f4fbf5', 0]].forEach(([c, e]) => { L(13 + e, [[88, 48], [78, 72]], c); L(9 + e, [[78, 72], [96, 84], [90, 106]], c); L(9 + e, [[78, 72], [66, 88], [46, 92]], c); L(7 + e, [[88, 46], [106, 56], [116, 48]], c); L(7 + e, [[86, 46], [68, 50], [60, 64]], c); g.fillStyle = c; g.beginPath(); g.arc(x + 97, y + 30, 9 + e / 2, 0, 7); g.fill(); });
    const m = x + 190, k = up ? -1 : 1, q = y + 64; L(13, [[m, q - 34 * k], [m, q + 24 * k]], '#f4fbf5'); L(13, [[m - 26, q + 6 * k], [m, q + 34 * k], [m + 26, q + 6 * k]], '#f4fbf5');
  }
  function paint(g) {
    g.clearRect(0, 0, N, N); Object.keys(FLAT).forEach((k) => { const t = T[k]; g.fillStyle = FLAT[k][0]; g.fillRect(t[0], t[1], 32, 32); });
    veneer(g, T.wood, '#b2702a', 'rgba(74,34,4,', 95, 11); veneer(g, T.oak, '#b48a54', 'rgba(80,48,14,', 90, 23);
    veneer(g, T.cream, '#ddd6ca', 'rgba(120,104,84,', 16, 31);
    veneer(g, T.barn, '#a4672b', 'rgba(60,26,4,', 150, 47); { const [x, y, , h] = T.barn, r = SC.rng(9); g.fillStyle = 'rgba(40,18,4,.55)'; for (let i = 1; i < 4; i++) g.fillRect(x + i * 64 - 1, y, 3, h); for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(66,30,8,.6)'; g.beginPath(); g.ellipse(x + 12 + r() * 232, y + r() * h, 3 + r() * 3, 5 + r() * 5, 0, 0, 7); g.fill(); } }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#17181b'; g.fillRect(0, 608, 1024, 96); g.fillRect(0, 800, 768, 48);
    for (let i = 0; i < 10; i++) { g.font = '700 92px ' + FONT; g.fillStyle = '#141414'; g.fillText(i, i * 64 + 32, 563); g.font = '600 88px ' + FONT; g.fillStyle = '#f1f1ee'; g.fillText(i, i * 64 + 32, 659); }
    g.font = '700 70px ' + FONT; g.fillStyle = '#141414'; g.fillText('WC', 704, 563, 122); g.fillStyle = '#f1f1ee'; g.fillText('WC', 704, 659, 122); g.fillStyle = '#141414'; person(g, 768, 512, false); person(g, 832, 512, true);
    g.fillStyle = '#d8d8d4'; g.font = '400 25px ' + FONT; g.textAlign = 'left'; SMALL.forEach((s, i) => g.fillText(s, 772, 623 + i * 32)); g.textAlign = 'center';
    LABEL.forEach((s, i) => { const [x, y, w, h] = T['l:' + s]; const inv = s === 'RAVNATELJICA'; g.fillStyle = inv ? '#17181b' : '#f0efea'; g.fillRect(x, y, w, h); g.fillStyle = inv ? '#ffffff' : '#26282a'; g.font = '600 27px ' + FONT; g.fillText(s, x + w / 2, y + h / 2 + 1, w - 20); const q = T['h:' + s]; if (q) { g.fillStyle = '#f1f1ee'; g.font = '600 38px ' + FONT; g.fillText(s, q[0] + 128, q[1] + 25, 240); } });
    runner(g, T.exitD, false); runner(g, T.exitU, true);
    { const [x, y, w] = T.star; g.fillStyle = FLAT.frost[0]; g.fillRect(x, y, w, w); const c = x + w / 2, d = y + w / 2 + 8; g.fillStyle = '#c99a2e'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? 50 : 118; g.lineTo(c + Math.cos(a) * q, d + Math.sin(a) * q); } g.fill(); g.fillStyle = 'rgba(255,240,190,.28)'; g.beginPath(); for (let i = 0; i < 5; i++) { const a = -PI / 2 + i * PI * 2 / 5, b = a + PI / 5; g.moveTo(c, d); g.lineTo(c + Math.cos(a) * 118, d + Math.sin(a) * 118); g.lineTo(c + Math.cos(b) * 50, d + Math.sin(b) * 50); } g.fill(); }
  }
  let M = null; // {leaf, wall, glow}
  function mats() {
    if (M) return M;
    const map = K.canvasTex('doors:sheet', N, N, paint); map.anisotropy = 8;
    const rm = K.canvasTex('doors:rough', 256, 256, (g) => { const c = (r, m) => `rgb(0,${Math.round(r * 255)},${Math.round(m * 255)})`; g.fillStyle = c(0.55, 0); g.fillRect(0, 0, 256, 256); Object.keys(FLAT).forEach((k) => { g.fillStyle = c(FLAT[k][1], FLAT[k][2]); g.fillRect(T[k][0] / 4, T[k][1] / 4, 8, 8); }); }); rm.encoding = THREE.LinearEncoding;
    const mk = (o) => { const m = new THREE.MeshStandardMaterial(Object.assign({ map, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, alphaTest: 0.45 }, o)); if (textured()) m.userData.surf = RE.surf.index.powder; return SC.patch(m); }; // the layer of each part is in its sfU
    return (M = { leaf: mk({}), wall: mk({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), glow: mk({ emissive: new THREE.Color(1, 1, 1), emissiveMap: map, emissiveIntensity: 0.55 }) });
  }

  /* ---------- surface patterns: one material for everything, the pattern of a part follows its tile (none: signs, glass) ---------- */
  const RE = window.RE, textured = () => SC.tx !== false && !!RE.surf;
  const PAT = { wood: 'ply', oak: 'ply', barn: 'ply', stile: 'ply', bstile: 'ply', plank: 'ply', bark: 'ply', cream: 'laminate', panel: 'laminate', beige: 'laminate', white: 'laminate', kick: 'plastic', shell: 'paint', black: 'powder', green: 'powder', dark: 'powder', iron: 'powder', closer: 'powder', metal: 'brushed', alu: 'brushed', qBlue: 'paint', qOrange: 'paint', qGreen: 'paint', qRed: 'paint' };
  const sfGeos = new Map();
  function sfGeo(q, a, b, c) { // the unit shape with sfU for its real size; grain along the longer side of a face
    const name = q.userData.tile, l = PAT[name] ? RE.surf.index[PAT[name]] : -1, key = [q.uuid, a, b, c].join(); let g = sfGeos.get(key); if (g) return g;
    g = q.clone(); const p = g.attributes.position, n = g.attributes.normal, s = [a, b, c], out = new Float32Array(p.count * 3), t = l < 0 ? 1 : RE.surf.tile[l];
    for (let i = 0; i < p.count; i++) {
      const v = [p.getX(i) * a, p.getY(i) * b, p.getZ(i) * c], m = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
      let j = m[1] >= m[0] && m[1] >= m[2] ? 0 : 1, k = m[2] >= m[0] && m[2] >= m[1] ? 0 : 2; if (j === k) k = 2; if (j === 0 && k === 0) k = 1;
      if (s[k] > s[j]) { const x = j; j = k; k = x; }
      out[i * 3] = v[j] / t; out[i * 3 + 1] = v[k] / t; out[i * 3 + 2] = l;
    }
    g.setAttribute('sfU', new THREE.BufferAttribute(out, 3)); sfGeos.set(key, g); return g;
  }

  /* ---------- drawing with the sheet ---------- */
  const geos = new Map();
  function geo(kind, tile, make) { // a unit shape whose texture coordinates point at one tile
    const t = Array.isArray(tile) ? tile : T[tile], key = kind + '|' + t.join(); let q = geos.get(key); if (q) return q;
    q = make().clone(); const u = q.attributes.uv, e = 1.2; for (let i = 0; i < u.count; i++) { const a = t[4] ? 0.5 : u.getX(i), b = t[4] ? 0.5 : 1 - u.getY(i); u.setXY(i, (t[0] + e + a * (t[2] - 2 * e)) / N, 1 - (t[1] + e + b * (t[3] - 2 * e)) / N); }
    q.userData = { tile: Array.isArray(tile) ? null : tile }; geos.set(key, q); return q;
  }
  const mesh = (g, q, m, x, y, z, a, b, c, rot) => { m = m || mats().leaf; const o = new THREE.Mesh(textured() && m.userData.surf != null ? sfGeo(q, a, b, c) : q, m); o.position.set(x, y, z); o.scale.set(a, b, c); if (rot) o.rotation.set(rot[0], rot[1], rot[2]); g.add(o); return o; };
  const unit = { box: new THREE.BoxGeometry(1, 1, 1), plane: new THREE.PlaneGeometry(1, 1) };
  const B = (g, w, h, d, x, y, z, t, m, rot) => mesh(g, geo('box', t, () => unit.box), m, x, y + h / 2, z, w, h, d, rot);
  let turned = null; const HB = (g, w, h, d, x, y, z, t) => mesh(g, geo('boxh', t, () => { if (!turned) { turned = unit.box.clone(); const u = turned.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i), u.getX(i)); } return turned; }), null, x, y + h / 2, z, w, h, d); // grain runs sideways
  const P = (g, w, h, x, y, z, t, m) => mesh(g, geo('plane', t, () => unit.plane), m, x, y, z, w, h, 1);
  const C = (g, r, l, x, y, z, t, ax, seg) => mesh(g, geo('cyl' + (seg || 10), t, () => new THREE.CylinderGeometry(1, 1, 1, seg || 10)), null, x, y, z, r, l, r, ax === 'x' ? [0, 0, PI / 2] : ax === 'z' ? [PI / 2, 0, 0] : null);
  const ring = (g, R, r, x, y, z, t) => mesh(g, geo('ring' + (r / R).toFixed(3), t, () => new THREE.TorusGeometry(1, r / R, 6, 20)), null, x, y, z, R, R, R);
  // One side of a leaf: a group where x runs to the right for someone looking at it and z comes towards him. X(x) converts.
  function side(g, s, z) { const o = new THREE.Group(); o.position.z = s * z; if (s < 0) o.rotation.y = PI; o.X = (x) => x * s; g.add(o); return o; }
  function digits(g, str, x, y, z, h, m, pre) { const w = h * 0.6, n = str.length; for (let i = 0; i < n; i++) P(g, h * 2 / 3, h, x + (i - (n - 1) / 2) * w, y, z, (pre || 'd') + str[i], m); }
  const isWay = (r) => /corridor|lobby|hall|stairs/.test(r.kind || ''), way = (c) => (c.a !== SC.OUT && isWay(c.a) && !(isWay(c.b) && c.b.kind === 'corridor' && c.a.kind !== 'corridor') ? -1 : c.b !== SC.OUT && isWay(c.b) ? 1 : c.a === SC.OUT ? 1 : -1); // which side the corridor is on
  const hang = (c, i) => (c.double ? (i ? -1 : 1) : c.hinge), sideB = (c, i) => (c.run === 'x' ? hang(c, i) : -hang(c, i)); // z of the leaf that looks to room b
  const front = (c, i) => way(c) * sideB(c, i);

  const hinges = (g, h, t) => [0.22, h * 0.5, h - 0.28].forEach((y) => C(g, 0.011, 0.1, 0.004, y, 0, t || 'metal', 'y', 8));
  function lever(g, w, s, d, o) { // plate, handle and lock on side s; d = half the thickness
    o = o || {}; const k = side(g, s, d), x = k.X(w - 0.07), q = -s, y = 1.02;
    B(k, 0.045, 0.23, 0.01, x, y - 0.13, 0.005, 'metal'); if (o.knob) { C(k, 0.011, 0.05, x, y, 0.03, 'metal', 'z', 8); C(k, 0.027, 0.03, x, y, 0.062, 'metal', 'z', 12); } else { C(k, 0.0095, 0.05, x, y, 0.03, 'metal', 'z', 8); B(k, 0.125, 0.02, 0.016, x + q * 0.053, y - 0.01, 0.052, 'metal'); }
    C(k, 0.009, 0.006, x, y - 0.08, 0.012, 'iron', 'z', 8);
  }
  function closer(g, h, s, d) { const k = side(g, s, d); B(k, 0.25, 0.055, 0.045, k.X(0.26), h - 0.085, 0.0225, 'closer'); B(k, 0.27, 0.012, 0.018, k.X(0.4), h - 0.026, 0.03, 'closer'); }
  const plate = (g, w, s, d, t) => { if (!T['l:' + t]) return; const k = side(g, s, d + 0.004); const z = t === 'RAVNATELJICA' ? 1.45 : 1; P(k, 0.34 * z, 0.064 * z, k.X(w * 0.5), 1.56, 0, 'l:' + t); };
  const glassM = () => K.mat('#9fb6c4', { rough: 0.05, metal: 0.1, opacity: 0.16 });

  const D = 0.0225, L = SC.doorLooks = SC.doorLooks || {};
  L.white = (g, w, h, c, i) => {
    const s = front(c, i); B(g, w, h, 0.045, w / 2, 0, 0, c.tone || 'cream'); hinges(g, h); if (i !== 1) { lever(g, w, s, D, { knob: true }); lever(g, w, -s, D); } closer(g, h, s, D); if (c.label) plate(g, w, s, D, c.label);
  };
  L.wood = (g, w, h, c, i) => {
    const s = front(c, i), t = c.double && c.number && c.number !== '289' ? 'oak' : 'wood'; B(g, w, h, 0.045, w / 2, 0, 0, t); hinges(g, h);
    if (!c.double || i === 0) { lever(g, w, s, D); lever(g, w, -s, D); }
    if (c.double) { if (i === 1) { closer(g, h, s, D); [1, -1].forEach((q) => B(g, 0.035, h - 0.01, 0.008, w - 0.012, 0, q * (D + 0.004), t)); } if (c.number && i === (c.number === '245' ? 1 : 0)) { const k = side(g, s, D + 0.004); digits(k, c.number, k.X(w * 0.42), 1.5, 0, 0.12); } } else closer(g, h, s, D);
    if (c.label && (!c.double || i === 0)) plate(g, w, s, D, c.label);
    if (c.number === '253') [1, -1].forEach((q) => { const k = side(g, q, D); B(k, 0.46, 0.34, 0.008, k.X(w / 2), 0.12, 0.004, 'white'); for (let n = 0; n < 9; n++) B(k, 0.42, 0.012, 0.012, k.X(w / 2), 0.15 + n * 0.033, 0.01, 'closer'); });
  };
  L.wc = (g, w, h, c, i) => {
    const s = front(c, i); B(g, w, h, 0.045, w / 2, 0, 0, 'beige'); hinges(g, h); lever(g, w, s, D); lever(g, w, -s, D); closer(g, h, s, D);
    const k = side(g, s, D + 0.004), x = k.X(w / 2); P(k, 0.2, 0.15, x - 0.05, 1.5, 0, 'wc'); P(k, 0.1, 0.15, x + 0.1, 1.5, 0, c.woman ? 'woman' : 'man');
  };
  function frame(g, w, h, t, o) { // stiles and rails with glass between them
    const b = o.b || 0.085, d = o.d || 0.05; B(g, b, h, d, b / 2, 0, 0, t); B(g, b, h, d, w - b / 2, 0, 0, t); const y = [[0, o.low || 0.16]].concat(o.mid ? [[o.mid, 0.085]] : [], [[h - b, b]]);
    y.forEach(([a, k]) => B(g, w - 2 * b, k, d, w / 2, a, 0, t)); if (!o.solid) for (let i = 0; i + 1 < y.length; i++) { const a = y[i][0] + y[i][1], e = y[i + 1][0]; K.box(g, w - 2 * b, e - a, 0.012, w / 2, a, 0, glassM()); }
  }
  L.fire = (g, w, h, c, i) => { frame(g, w, h, 'black', { mid: 0.92, low: 0.2 }); hinges(g, h, 'black'); if (i !== 1) [1, -1].forEach((s) => lever(g, w, s, 0.025)); closer(g, h, front(c, i), 0.025); };
  L.exit = (g, w, h, c, i) => {
    frame(g, w, h, 'black', { mid: 0.82, low: 0.2, b: 0.09 }); hinges(g, h, 'black'); const s = c.b === SC.OUT || c.b.outdoor ? -sideB(c, i) : c.a === SC.OUT ? sideB(c, i) : front(c, i); // s = the inner side
    let k = side(g, s, 0.025); [0.09, w - 0.09].forEach((x) => B(k, 0.05, 0.09, 0.05, k.X(x), 0.98, 0.025, 'iron')); C(k, 0.017, w - 0.16, k.X(w / 2), 1.025, 0.062, 'metal', 'x', 10);
    k = side(g, -s, 0.025); const x = k.X(w - 0.05); C(k, 0.014, 0.9, x, 1.25, 0.06, 'metal', 'y', 10); [0.9, 1.6].forEach((y) => C(k, 0.009, 0.06, x, y, 0.03, 'metal', 'z', 8)); closer(g, h, s, 0.025);
  };
  L.glass = (g, w, h, c, i) => { frame(g, w, h, 'alu', { mid: 0.95, low: 0.14, b: 0.075 }); hinges(g, h); [1, -1].forEach((s) => lever(g, w, s, 0.025)); };
  L.steel = (g, w, h, c, i) => {
    B(g, w, h, 0.05, w / 2, 0, 0, 'dark'); [1, -1].forEach((s) => { B(g, w - 0.14, 0.012, 0.006, w / 2, 0.08, s * 0.027, 'green'); B(g, w - 0.14, 0.012, 0.006, w / 2, h - 0.1, s * 0.027, 'green'); }); hinges(g, h, 'iron');
    if (i !== 1) [1, -1].forEach((s) => lever(g, w, s, 0.025)); else [1, -1].forEach((s) => B(g, 0.05, h, 0.008, w - 0.005, 0, s * 0.029, 'dark'));
  };
  L.star = (g, w, h, c, i) => {
    frame(g, w, h, 'black', { b: 0.11, low: 0.13, solid: true }); B(g, w - 0.22, h - 0.24, 0.014, w / 2, 0.13, 0, 'frost'); hinges(g, h);
    [1, -1].forEach((s) => { const k = side(g, s, 0.011); P(k, 0.44, 0.44, k.X(w / 2), 1.46, 0, 'star'); }); lever(g, w, front(c, i), 0.025, { knob: true }); lever(g, w, -front(c, i), 0.025);
  };
  L.barn = (g, w, h, c, i) => {
    const d = 0.055, b = 0.12; B(g, b, h, d, b / 2, 0, 0, 'bstile'); B(g, b, h, d, w - b / 2, 0, 0, 'bstile'); [[0, 0.15], [0.98, 0.13], [h - 0.13, 0.13]].forEach(([y, k]) => HB(g, w - 2 * b, k, d, w / 2, y, 0, 'plank'));
    const n = 5, ph = 0.83 / n; for (let k = 0; k < n; k++) HB(g, w - 2 * b, ph - 0.012, 0.032, w / 2, 0.156 + k * ph, 0, 'plank'); B(g, w - 2 * b, 0.83, 0.02, w / 2, 0.15, 0, 'bark');
    B(g, w - 2 * b, h - 1.24, 0.014, w / 2, 1.11, 0, 'pane'); [1, -1].forEach((s) => { B(g, 0.02, h - 1.24, 0.012, w / 2, 1.11, s * 0.012, 'bark'); const k = side(g, s, d / 2); B(k, 0.03, 0.2, 0.012, k.X(w - 0.06), 0.96, 0.006, 'iron'); C(k, 0.01, 0.16, k.X(w - 0.06), 1.06, 0.04, 'iron', 'y', 8); [0.99, 1.13].forEach((y) => C(k, 0.007, 0.04, k.X(w - 0.06), y, 0.02, 'iron', 'z', 6)); [0.3, h - 0.3].forEach((y) => B(k, 0.3, 0.035, 0.006, k.X(0.16), y, 0.003, 'iron')); });
  };
  let wire = null; const wireM = () => wire || (wire = K.mat('#ffffff', { rough: 0.5, opacity: 0.999, side: THREE.DoubleSide, map: K.canvasTex('doors:wire', 128, 128, (g) => { g.strokeStyle = '#3c4a44'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { const a = i * 32 + 16; g.beginPath(); g.moveTo(a, 0); g.lineTo(a, 128); g.moveTo(0, a); g.lineTo(128, a); g.stroke(); } }, true) }));
  L.mesh = (g, w, h, c, i) => {
    frame(g, w, h, 'green', { b: 0.065, low: 0.09, d: 0.045, solid: true }); B(g, 0.02, h - 0.12, 0.02, w / 2, 0.06, -0.012, 'green'); hinges(g, h, 'green');
    const q = new THREE.PlaneGeometry(1, 1), u = q.attributes.uv, a = w - 0.12, b = h - 0.14; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * a / 0.18, u.getY(k) * b / 0.18); mesh(g, q, wireM(), w / 2, 0.08 + b / 2, 0, a, b, 1);
    if (i !== 1) [1, -1].forEach((s) => { const k = side(g, s, 0.0225); B(k, 0.09, 0.2, 0.012, k.X(w - 0.05), 0.92, 0.004, 'green'); }); if (i !== 1) [1, -1].forEach((s) => lever(g, w, s, 0.034));
  };
  L.blast = (g, w, h, c, i) => { // twenty centimetres of steel and concrete; the thickness lies on the side that faces the opening when it is open
    const sw = sideB(c, i) * c.into, t = 0.2, z = -sw * (t / 2 - 0.03), e = 0.09; B(g, w - 0.02, h - 0.02, t - 0.02, w / 2, 0.01, z, 'shell');
    [[e, h, e / 2, 0], [e, h, w - e / 2, 0]].forEach(([a, b, x, y]) => B(g, a, b, t, x, y, z, 'green')); [0, h - e].forEach((y) => B(g, w - 2 * e, e, t, w / 2, y, z, 'green'));
    [0.34, h - 0.44].forEach((y) => { B(g, 0.2, 0.15, t + 0.05, 0.02, y, z, 'green'); C(g, 0.045, 0.24, 0.0, y + 0.075, z, 'iron', 'y', 10); });
    [1, -1].forEach((s) => {
      const k = new THREE.Group(); k.position.z = z + s * t / 2; if (s < 0) k.rotation.y = PI; g.add(k); const X = (x) => x * s;
      [0.42, h - 0.55].forEach((y) => { B(k, 0.2, 0.2, 0.03, X(w - 0.13), y, 0.015, 'green'); C(k, 0.045, 0.1, X(w - 0.15), y + 0.1, 0.06, 'iron', 'z', 12); C(k, 0.026, 0.14, X(w - 0.15), y + 0.1, 0.09, 'metal', 'z', 10); B(k, 0.045, 0.5, 0.022, X(w - 0.15), y + (y < 1 ? 0.08 : -0.4), 0.1, 'green'); });
      const x = X(w * 0.42), y = 1.08; C(k, 0.07, 0.03, x, y, 0.015, 'green', 'z', 14); C(k, 0.02, 0.12, x, y, 0.06, 'iron', 'z', 10); ring(k, 0.19, 0.014, x, y, 0.115, 'iron'); [0, PI / 2].forEach((a) => mesh(k, geo('box', 'iron', () => unit.box), null, x, y, 0.115, 0.37, 0.02, 0.016, [0, 0, a + 0.4]));
    });
  };

  /* ---------- numbers, signs and squares on the walls ---------- */
  // [next to the door, upper, far]; the known ones are taken from the photos
  const SQ = { 333: 'bog', 356: 'obg', 314: 'bog', 316: 'ogb', 357: 'bgo', 325: 'ogb', 323: 'obg', 321: 'gbo', 339: 'brg', 331: 'gbo' }, PERM = ['bog', 'obg', 'ogb', 'bgo', 'gbo', 'gob', 'rgb', 'brg'], COL = { b: 'qBlue', o: 'qOrange', g: 'qGreen', r: 'qRed' };
  // A group on the wall of room r at opening c: x to the right for someone looking at the wall, y up from the floor, z into the room.
  function onWall(g, c, s, r) { const al = c.run === 'x' || (!c.run && c.alongX), o = new THREE.Group(), f = al ? (s > 0 ? r.z0 : r.z1) : (s > 0 ? r.x0 : r.x1), x = (c.x0 + c.x1) / 2, z = (c.z0 + c.z1) / 2; o.position.set(al ? x : f, c.y0, al ? f : z); o.rotation.y = al ? (s > 0 ? 0 : PI) : s > 0 ? PI / 2 : -PI / 2; o.up1 = al ? s : -s; o.u = al ? x : z; o.al = al; g.add(o); return o; }
  function sign(k, c, r, x) { // a board that sticks out from the wall and can be read when walking along the corridor
    const m = M.wall, w = 0.3, z0 = 0.13, bh = 0.3, st = 0.085, txt = c.label && T['h:' + c.label], h = bh + 3 * st, top = Math.min(r.h - 0.07, 2.93), y = top - h, o = new THREE.Group(); o.position.set(x, 0, z0 + w / 2); k.add(o);
    [1, -1].forEach((s) => { const q = new THREE.Group(); q.rotation.y = s * PI / 2; q.position.x = s * 0.007; o.add(q);
      ['sBlue', 'sOrange', 'sGreen'].forEach((t, i) => P(q, w, st, 0, top - st * (i + 0.5), 0, t, m));
      if (txt) { P(q, w, 0.06, 0, y + 0.17, 0, 'h:' + c.label, m); P(q, w, 0.14, 0, y + 0.07, 0, 'board', m); P(q, w, bh - 0.2, 0, y + 0.2 + (bh - 0.2) / 2, 0, 'board', m); return; }
      const dh = 0.13, dw = 0.08, y1 = y + 0.12, n = c.number ? c.number.length : 0, tw = n ? n * dw : 0.175, e = (w - tw) / 2; if (n) for (let i = 0; i < n; i++) P(q, dw, dh, (i - (n - 1) / 2) * dw, y1 + dh / 2, 0, [T['w' + c.number[i]][0] + 2, 608, 60, 96], m); else P(q, tw, dh, 0, y1 + dh / 2, 0, 'wcW', m);
      [1, -1].forEach((a) => P(q, e, dh, a * (tw / 2 + e / 2), y1 + dh / 2, 0, 'board', m)); P(q, w, bh - 0.12 - dh, 0, y1 + dh + (bh - 0.12 - dh) / 2, 0, 'board', m);
      const cap = n && (c.number === '289' ? 'predavalnica' : /office/.test((way(c) > 0 ? c.a : c.b).kind) ? 'pisarna' : 'učilnica'), a = 0.045; if (cap) { P(q, 0.256, 0.032, 0.022 - 0.0, y + 0.075, 0, 's:' + cap, m); P(q, 0.044, 0.032, -w / 2 + 0.022, y + 0.075, 0, 'board', m); P(q, w, 0.059, 0, y + 0.0295, 0, 'board', m); P(q, w, 0.029, 0, y + 0.1055, 0, 'board', m); } else P(q, w, 0.12, 0, y + 0.06, 0, 'board', m);
    });
    [[0, top - 0.002, 0.004], [0, y - 0.002, 0.004]].forEach(([a, b, e]) => B(o, 0.014, e, w, a, b, 0, 'iron', m)); [1, -1].forEach((s) => B(o, 0.014, h, 0.004, 0, y, s * w / 2, 'iron', m));
    if (r.h < 3.4) [1, -1].forEach((s) => B(o, 0.008, r.h - top, 0.008, 0, top, s * 0.11, 'iron', m)); else [top - 0.02, y + 0.02].forEach((a) => B(o, 0.012, 0.012, z0, 0, a, -w / 2 - z0 / 2, 'iron', m));
  }
  function build() {
    mats(); const plain = new Map(), glow = new Map(), of = (map, r) => map.get(r) || map.set(r, new THREE.Group()).get(r), cuts = SC.plan.cuts, m = M.wall;
    cuts.forEach((c) => {
      if (c.door && !c.wall) {
        const s = way(c), r = s > 0 ? c.b : c.a, room = s > 0 ? c.a : c.b; if (!r || r === SC.OUT) return;
        if (c.number || c.look === 'wc' || T['h:' + c.label]) {
          const k = onWall(of(plain, r), c, s, r), u0 = k.al ? r.x0 : r.z0, u1 = k.al ? r.x1 : r.z1, a = Math.max(u0, room && room !== SC.OUT ? (k.al ? room.x0 : room.z0) : u0), b = Math.min(u1, room && room !== SC.OUT ? (k.al ? room.x1 : room.z1) : u1), hi = b - k.u - c.w / 2, lo = k.u - c.w / 2 - a; // free wall on both sides
          sign(k, c, r, 0);
          let e = c.hinge > 0 ? 1 : -1; if ((e > 0 ? hi : lo) < 0.4) e = -e; const at = (d, q) => k.up1 * q * (c.w / 2 + d);
          if (c.look === 'white' && c.number && r.L !== 'B') {
            const q = hi > lo ? 1 : -1, fr = Math.max(hi, lo), st = r.sides[k.al ? (s > 0 ? 'n' : 's') : s > 0 ? 'w' : 'e'] || r.wall;
            if (st !== 'panel') [[hi, 1], [lo, -1]].forEach(([len, v]) => { if (len < 0.06) return; const w = len, x = at(len / 2, v); P(k, w, 2.02, x, 1.11, 0.004, 'panel', m); P(k, w, 0.1, x, 0.05, 0.004, 'kick', m); P(k, w, 0.08, x, 2.16, 0.004, 'kick', m); });
            if (fr > 1.62) { const S = Math.min(0.53, (fr - 0.08) / 3), p = SQ[c.number] || PERM[SC.hash(c.name) % PERM.length], y = 2.1; [[0, 1], [1, 0], [2, 1]].forEach(([n, d]) => P(k, S, 0.53, at(0.03 + S * (n + 0.5), q), y - 0.53 * (d + 0.5), 0.006, COL[p[n]], m)); }
          }
          if (c.number && !(c.look === 'wood' && c.double) && (e > 0 ? hi : lo) > 0.3) digits(k, c.number, at(0.2, e), 1.5, 0.009, 0.115, m);
        }
      }
      if (c.door && c.look === 'blast') { const s = way(c), k = onWall(of(plain, s > 0 ? c.b : c.a), c, s, s > 0 ? c.b : c.a), H = c.y1 - c.y0; [1, -1].forEach((q) => B(k, 0.15, H + 0.15, 0.06, q * (c.w / 2 + 0.075), 0, 0.03, 'green', m)); B(k, c.w, 0.15, 0.06, 0, H, 0.03, 'green', m); P(k, 0.001, 0.001, 0, 0.01, 0, 'green', m); }
      if (c.door && c.look === 'exit' && !c.locked) { // sign above the way out, on the inner side
        const s = c.b === SC.OUT || c.b.outdoor ? -1 : c.a === SC.OUT ? 1 : way(c), r = s > 0 ? c.b : c.a, k = onWall(of(glow, r), c, s, r), y = c.y1 - c.y0 + 0.12; B(k, 0.42, 0.22, 0.05, 0, y, 0.025, 'exit', M.glow); P(k, 0.4, 0.2, 0, y + 0.11, 0.053, 'exitD', M.glow);
      }
      if (!c.door && c.kind === 'gap' && !c.lift && c.L !== 'G') { // stairs: down from the first floor, up from the basement
        const s = c.a.kind === 'stairs' ? 1 : c.b.kind === 'stairs' ? -1 : 0; if (!s) return; const r = s > 0 ? c.b : c.a, st = s > 0 ? c.a : c.b; if (r.kind === 'stairs' || /STM/.test(st.id) && c.L === 'G') return;
        const k = onWall(of(glow, r), Object.assign({}, c, { alongX: c.x1 - c.x0 > c.z1 - c.z0 }), s, r), y = r.h - 0.34, t = c.L === 'F' ? 'exitD' : 'exitU'; B(k, 0.42, 0.22, 0.04, 0, y, 0.06, 'exit', M.glow); P(k, 0.4, 0.2, 0, y + 0.11, 0.083, t, M.glow); [1, -1].forEach((q) => B(k, 0.01, 0.13, 0.01, q * 0.15, y + 0.215, 0.06, 'iron', M.glow));
      }
    });
    [plain, glow].forEach((map) => map.forEach((g, r) => { const b = K.bake(g); b.children.forEach((q) => { q.castShadow = q.receiveShadow = false; q.matrixAutoUpdate = false; }); b.matrixAutoUpdate = false; (r.arch || r.group).add(b); }));
  }

  /* ---------- locked doors, knocking, bursting open ---------- */
  const LOCK = { 'G-MICx': 'Locked. This is the way to the neighbouring building.', 'G-207': 'Locked. Office hours are over for today.', 'B-S4': 'Locked. The boilers want to be left alone.' };
  const ANSWER = {
    'G-MICx': [['knock', 'Somebody knocks back from the other building.'], ['whistle', 'Far away somebody whistles a tune.'], ['step', 'Steps come closer, stop, and walk away again.']],
    'G-207': [['typing', '"One moment, please!" The typing goes on.'], ['paper', 'Paper rustles. "Come back tomorrow!"'], ['knock', 'Two short knocks come back.']],
    'B-S4': [['whoosh', 'The boiler answers with a deep whoosh.'], ['metal', 'Something metal falls over in there.'], ['knock', 'Clonk, clonk. Those are only the pipes. Probably.']],
  };
  SC.on('before', () => { SC.plan.cuts.forEach((c) => { if (!c.door) return; if (LOCK[c.name]) { c.locked = true; c.lockText = LOCK[c.name]; } if (c.look === 'blast') c.double = false; }); }); // the shelter doors are one wide leaf
  let waiting = false, count = 0;
  SC.on('knock', (c) => { // now and then somebody answers
    const l = ANSWER[c.name]; count++; if (!l || waiting || Math.random() > (count > 2 ? 0.75 : 0.45)) return; waiting = true; const [snd, txt] = l[Math.floor(Math.random() * l.length)], at = [c.x, c.y0 + 1.2, c.z];
    SC.after(1.1, () => { waiting = false; count = 0; if (!c.locked) return; /* unlocked in the meantime */ SC.sound(snd, { at, vol: 0.5 }); if (snd === 'knock' || snd === 'step') SC.after(0.35, () => SC.sound(snd, { at, vol: 0.45 })); SC.say(txt); });
  });
  function burst(c, dir) { // dir: 1 = away towards room b
    c.leaves.forEach((f) => { f.sgn = f.sgn0 * (dir === c.into ? 1 : -1); }); if (c.stop) c.stop(); c.opened = true; const at = [c.x, c.y0 + 1, c.z], k0 = c.k;
    SC.sound('door', { at, look: c.look, vol: 1 }); SC.sound(/steel|mesh|glass|fire|exit/.test(c.look) ? 'metal' : 'wood', { at, vol: 0.9 }); SC.emit('door', c); SC.say('The door flies open!');
    let t = 0; const off = SC.tick((dt) => { t += dt; const k = t < 0.2 ? t / 0.2 : 1 + 0.07 * Math.exp(-(t - 0.2) * 6) * Math.sin((t - 0.2) * 22); SC.setDoor(c, t < 0.2 ? k0 + (1 - k0) * k : k); if (t > 1) { off(); SC.setDoor(c, 1); c.stop = null; } }); c.stop = off;
  }
  SC.on('door', (c) => { if (c.opened && c.k < 0.02 && c.leaves && !c.bursting) c.leaves.forEach((f) => { f.sgn = f.sgn0; }); });
  function arm(c) {
    c.leaves.forEach((f) => {
      f.sgn0 = f.sgn;
      f.hit = (q, r, v) => {
        const at = [c.x, c.y0 + 1, c.z]; SC.sound(/exit|glass|fire/.test(c.look) ? 'glass' : 'knock', { at, vol: SC.clamp(v / 8, 0.1, 1) });
        if (c.opened || c.k > 0.02 || c.look === 'blast' || !r || r === SC.held || v < 3 || v * (r.mass || 0) < 20) return; if (c.locked) { if (!(SC.time - c.shook < 4)) { c.shook = SC.time; SC.say('The door shakes, but it stays shut.'); } return; }
        const d = c.run === 'x' ? c.z - r.z : c.x - r.x; c.bursting = true; burst(c, d > 0 ? 1 : -1); c.bursting = false;
      };
    });
  }
  /* ---------- closed leaves are drawn together, one mesh per corridor and material ---------- */
  const batches = [];
  function batch() {
    const by = new Map(), at = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), nm = new THREE.Matrix3(), v = new THREE.Vector3();
    SC.plan.cuts.forEach((c) => { if (!c.leaves) return; const r = c.a === SC.OUT ? c.b : c.b === SC.OUT ? c.a : way(c) > 0 ? c.b : c.a; c.leaves.forEach((f) => f.obj.traverse((m) => { if (!m.isMesh) return; const k = r.id + m.material.uuid; if (!by.has(k)) by.set(k, { mat: m.material, list: [], rooms: new Set() }); const b = by.get(k); b.list.push([c, f, m]); b.rooms.add(c.a).add(c.b); })); });
    by.forEach((b) => {
      let nv = 0, ni = 0; b.list.forEach(([, , m]) => { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; });
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), sf = b.mat.userData.surf != null ? new Float32Array(nv * 3) : null, idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni), g = new THREE.BufferGeometry(); let vo = 0, io = 0;
      const ia = new THREE.BufferAttribute(idx, 1);
      b.list.forEach(([c, f, m]) => {
        at.compose(f.obj.position, q.setFromAxisAngle(Y, f.base * PI / 180), one); nm.getNormalMatrix(at); const G = m.geometry, p = G.attributes.position, n = G.attributes.normal, own = new idx.constructor(G.index.count), i0 = io;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(at).toArray(pos, (vo + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).toArray(nor, (vo + i) * 3); } uv.set(G.attributes.uv.array, vo * 2); if (sf) sf.set(G.attributes.sfU.array.subarray(0, p.count * 3), vo * 3);
        for (let i = 0; i < own.length; i++) own[i] = vo + G.index.getX(i); vo += p.count; io += own.length;
        (f.inBatch = f.inBatch || []).push((shut) => { if (shut) idx.set(own, i0); else idx.fill(0, i0, i0 + own.length); ia.needsUpdate = true; });
      });
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ia); if (sf) g.setAttribute('sfU', new THREE.BufferAttribute(sf, 3)); g.computeBoundingSphere();
      const me = new THREE.Mesh(g, b.mat); me.matrixAutoUpdate = false; SC.scene.add(me); (SC.sharedParts = SC.sharedParts || []).push(me); b.mesh = me; b.list = null; batches.push(b);
    });
    SC.plan.cuts.forEach((c) => (c.leaves || []).forEach((f) => { // the core moves a leaf through setBoxes, so that is where the two drawings change places
      let was = null; const x0 = f.x, z0 = f.z, swap = () => { const shut = !(f.glass && f.glass.broken) && !(c.k > 0.0005) && Math.abs(f.x - x0) + Math.abs(f.z - z0) < 1e-4; /* sliding doors move without c.k */ if (shut === was) return; was = shut; f.obj.visible = !shut; f.inBatch.forEach((b) => b(shut)); }, sb = f.setBoxes; f.setBoxes = (l) => { sb(l); swap(); }; f.redraw = swap; swap(); // redraw: its glass is broken or whole again (js/mod/glass.js)
    }));
    const uv0 = SC.updateVisible; SC.updateVisible = function () { uv0.apply(this, arguments); batches.forEach((b) => { let on = false; b.rooms.forEach((r) => { if (r.seen) on = true; }); b.mesh.visible = on; }); };
  }
  SC.on('world', () => { build(); SC.plan.cuts.forEach((c) => { if (c.leaves) arm(c); }); batch(); });
})();
