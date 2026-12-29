/* Ground-floor corridors: benches, panelling, notice boards, pipes, clocks, floor marks, hatches, wash basins and other things to play with. */
(function () {
  const SC = window.SC, K = SC.K, PI = Math.PI, RED = '#b3231f';
  const TURN = { n: 0, w: 90, s: 180, e: 270 };
  const grain = () => K.canvasTex('halls0:grain', 512, 256, (c, W, H) => { const r = SC.rng(77); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { c.fillStyle = r() < 0.6 ? `rgba(90,50,15,${0.03 + r() * 0.07})` : 'rgba(255,235,200,.10)'; c.fillRect(r() * W, 0, 1 + r() * 3, H); } }, true);
  const wood = (c, rough) => K.mat(c, SC.tx ? { rough, tex: 'wood' } : { rough, map: grain() }); // the surface pattern brings its own grain
  const M = {
    wood: () => wood('#a56a2e', 0.45), wood2: () => wood('#a9702f', 0.6), black: () => K.mat('#1d1a19', { rough: 0.5 }), orange: () => K.mat('#e07a1c', { rough: 0.6 }),
    grey: () => K.mat('#cfd0cb', { rough: 0.7 }), white: () => K.mat('#e8e6e0', { rough: 0.75 }), cream: () => K.mat('#dccbb0', { rough: 0.4 }), blue: () => K.mat('#2f80bd', { rough: 0.6 }), green: () => K.mat('#1f4a33', { rough: 0.5 }),
    cork: () => K.mat('#b98444', { rough: 0.95, tex: 'speckle' }), dark: () => K.mat('#262b30', { rough: 0.12, metal: 0.2 }), chrome: () => K.mat('#c3c9cc', { rough: 0.2, metal: 0.8 }), china: () => K.mat('#f3f3f0', { rough: 0.12 }), pipe: () => K.mat('#d9d6cc', { rough: 0.5 }), yellow: () => K.mat('#c9b52a', { rough: 0.7 }), red: () => K.mat(RED, { rough: 0.6 }),
  };

  /* ---------- places along a wall. u = WORLD coordinate along the wall (as in the plan), off = distance from the wall ---------- */
  const at = (R, s, u, off) => (s === 'n' ? [u - R.x0, off] : s === 's' ? [u - R.x0, R.d - off] : s === 'w' ? [off, u - R.z0] : [R.w - off, u - R.z0]);
  const along = (s) => s === 'n' || s === 's';
  // flat panel on a wall from u0 to u1, y0 to y1
  function bar(g, R, s, u0, u1, y0, y1, m, t, off) { t = t || 0.012; const [x, z] = at(R, s, (u0 + u1) / 2, (off || 0) + t / 2); K.box(g, along(s) ? u1 - u0 : t, y1 - y0, along(s) ? t : u1 - u0, x, y0, z, m); }
  // group in front of a wall: +z looks into the corridor
  function sub(g, R, s, u, off, y) { const o = new THREE.Group(), p = at(R, s, u, off || 0); o.position.set(p[0], y || 0, p[1]); o.rotation.y = TURN[s] * PI / 180; g.add(o); return o; }
  function wallBox(R, s, u0, u1, y0, y1, d) { const a = at(R, s, u0, 0), b = at(R, s, u1, d); return [Math.min(a[0], b[0]), y0, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y1, Math.max(a[1], b[1])]; }
  const orangeWall = (g, R, s, a, b) => { bar(g, R, s, a, b, 0.1, 0.98, M.grey()); bar(g, R, s, a, b, 0.98, 1.95, M.orange()); bar(g, R, s, a, b, 1.95, 2.99, M.white()); bar(g, R, s, a, b, 0, 0.1, M.black()); };

  /* ---------- all plain colours of the still scenery share one material (few draw calls) ---------- */
  const shades = new Map(), tinted = new Map(); let palMat = null, palTex = null, palCtx = null;
  function shade(m) { // number of the field with this colour in a 16 x 16 palette
    if (shades.has(m)) return shades.get(m);
    if (!palMat) { const c = document.createElement('canvas'); c.width = c.height = 64; palCtx = c.getContext('2d'); palTex = new THREE.CanvasTexture(c); palTex.encoding = THREE.sRGBEncoding; palTex.magFilter = palTex.minFilter = THREE.NearestFilter; palTex.generateMipmaps = false; palMat = window.RE.sfShare(K.mat('#ffffff', { map: palTex, rough: 0.55 })); }
    const i = shades.size; shades.set(m, i); palCtx.fillStyle = '#' + m.color.clone().convertLinearToSRGB().getHexString(); palCtx.fillRect((i % 16) * 4, (i >> 4) * 4, 4, 4); palTex.needsUpdate = true; return i;
  }
  function scene(R, draw, boxes) {
    return R.scene((g) => {
      draw(g); g.traverse((o) => {
        const m = o.material; if (!o.isMesh || m.map || m.transparent || m.metalness > 0.55 || m === M.dark()) return;
        const i = shade(m), key = o.geometry.uuid + i; let q = tinted.get(key);
        if (!q) { q = o.geometry.clone(); const u = q.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, (i % 16 + 0.5) / 16, 1 - ((i >> 4) + 0.5) / 16); if (/^(Box|Cylinder|Sphere)/.test(o.geometry.type)) tinted.set(key, q); }
        o.geometry = q; window.RE.sfPart(o, m.userData.surf); o.material = palMat;
      });
    }, boxes);
  }
  /* ---------- one picture with all printed sheets: 4 x 4 fields ---------- */
  const line = (c, x, y, w, col, h) => { c.fillStyle = col || '#8a8d92'; c.fillRect(x, y, w, h || 3); };
  const lines = (c, x, y, w, n, r, col) => { for (let i = 0; i < n; i++) line(c, x, y + i * 11, w * (0.6 + 0.4 * r()), col); };
  const title = (c, t, x, y, s, col, al) => { c.fillStyle = col; c.font = 'bold ' + s + 'px Arial, sans-serif'; c.textAlign = al || 'center'; c.fillText(t, x, y); };
  const bg = (c, col) => { c.fillStyle = col; c.fillRect(0, 0, 180, 256); };
  const SHEETS = [
    (c) => bg(c, '#f4f3ee'),
    (c, r) => { bg(c, '#f6f6f3'); line(c, 18, 20, 100, '#c0392b', 9); lines(c, 18, 48, 144, 16, r); c.strokeStyle = '#3b6fb0'; c.lineWidth = 2; c.beginPath(); c.arc(140, 232, 12, 0, 7); c.stroke(); },
    (c, r) => { bg(c, '#f8f8f6'); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { c.fillStyle = ['#7fc6b8', '#e9c46a', '#e58a7b', '#a9b8e0'][(i * 3 + j) % 4]; if (r() < 0.75) c.fillRect(20 + j * 36, 46 + i * 32, 30, 14); } title(c, 'KJE JE KAJ', 90, 30, 17, '#333'); },
    (c, r) => { bg(c, '#fdfdfb'); c.fillStyle = '#4f86b8'; c.fillRect(0, 0, 180, 70); c.fillStyle = '#cfe0ee'; for (let i = 0; i < 5; i++) c.fillRect(14 + i * 32, 60 - i * 9, 22, 10 + i * 9); lines(c, 18, 86, 144, 13, r); },
    (c, r) => { bg(c, '#f7efb2'); title(c, 'IZGUBLJENO', 90, 44, 21, '#3a3520'); title(c, '1 nogavica', 90, 76, 18, '#3a3520'); c.strokeStyle = '#3a3520'; c.lineWidth = 5; c.beginPath(); c.moveTo(78, 100); c.lineTo(78, 158); c.lineTo(112, 188); c.lineTo(126, 172); c.lineTo(102, 148); c.lineTo(102, 100); c.closePath(); c.stroke(); lines(c, 30, 212, 120, 3, r, '#8a8040'); },
    (c, r) => { bg(c, '#fafafa'); c.fillStyle = '#1f2226'; c.fillRect(0, 0, 80, 256); lines(c, 92, 30, 76, 18, r); for (let i = 0; i < 4; i++) { c.fillStyle = ['#5a7f9a', '#99a55c', '#b9743f', '#6e6a8c'][i]; c.fillRect(10, 20 + i * 58, 60, 44); } },
    (c, r) => { bg(c, '#c8313a'); c.fillStyle = '#fff'; c.fillRect(12, 120, 156, 70); lines(c, 22, 134, 130, 5, r); title(c, 'PRAKSA', 90, 60, 34, '#ffe07a'); title(c, 'poskusi', 90, 92, 22, '#fff'); },
    (c) => { bg(c, '#2f6fb5'); for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(255,255,255,${0.1 + i * 0.07})`; c.beginPath(); c.arc(90, 150, 90 - i * 9, 0, 7); c.fill(); } title(c, 'ZNANOST', 90, 40, 27, '#fff'); },
    (c) => { bg(c, '#ffffff'); ['#e07a1c', '#6a9a2f', '#2f80bd'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.moveTo(30 + i * 42, 190); c.lineTo(52 + i * 42, 90); c.lineTo(74 + i * 42, 190); c.fill(); }); title(c, 'GORE', 90, 50, 34, '#333'); line(c, 0, 226, 180, '#e07a1c', 30); },
    (c, r) => { bg(c, '#6b1f2b'); for (let i = 0; i < 24; i++) { c.save(); c.translate(90, 110); c.rotate(i * PI / 12); c.fillStyle = i % 2 ? '#e8c07a' : '#a8433f'; c.fillRect(8, -5, 56, 10); c.restore(); } lines(c, 24, 200, 132, 4, r, '#e8c07a'); },
    (c, r) => { bg(c, '#14100f'); const g = c.createLinearGradient(0, 0, 0, 110); g.addColorStop(0, '#5a2415'); g.addColorStop(1, '#e8622c'); c.fillStyle = g; c.fillRect(8, 8, 164, 104); c.fillStyle = '#1b0f0c'; c.beginPath(); c.moveTo(8, 112); c.lineTo(50, 62); c.lineTo(84, 96); c.lineTo(124, 48); c.lineTo(172, 112); c.fill(); title(c, 'MORJE', 90, 146, 40, '#ff7a38'); lines(c, 30, 166, 120, 6, r, '#b9a79f'); },
    (c, r) => { bg(c, '#8fbf2c'); title(c, 'POGUM', 90, 50, 38, '#fff'); title(c, 'vprašaj!', 90, 82, 25, '#26400a'); c.fillStyle = '#fff'; c.beginPath(); c.arc(90, 160, 48, 0, 7); c.fill(); title(c, '?', 90, 188, 80, '#6a9a2f'); lines(c, 26, 226, 128, 2, r, '#eaf5cf'); },
    (c) => { bg(c, '#f1ede2'); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#3a2c22' : '#e6d3ad'; c.fillRect(22 + i * 17, 76 + j * 17, 17, 17); } title(c, 'ŠAH', 90, 54, 44, '#3a2c22'); title(c, 'ob torkih', 90, 240, 20, '#3a2c22'); },
    (c) => { bg(c, '#1e3a5f'); c.fillStyle = '#f08a24'; c.beginPath(); c.arc(90, 110, 58, 0, 7); c.fill(); c.strokeStyle = '#1b1512'; c.lineWidth = 4; c.beginPath(); c.arc(90, 110, 58, 0, 7); c.moveTo(32, 110); c.lineTo(148, 110); c.moveTo(90, 52); c.lineTo(90, 168); c.stroke(); c.beginPath(); c.arc(20, 110, 62, -0.8, 0.8); c.stroke(); c.beginPath(); c.arc(160, 110, 62, 2.35, 3.95); c.stroke(); title(c, 'LIGA', 90, 210, 46, '#fff'); title(c, '2. a proti 3. b', 90, 238, 20, '#ffd9a8'); },
    (c) => { bg(c, '#f4f1e8'); const w = [['#e4572e', 20, 30, 80, 60], ['#17bebb', 70, 70, 90, 80], ['#ffc914', 30, 120, 70, 90], ['#2e282a', 110, 160, 40, 60], ['#76b041', 90, 25, 60, 40]]; w.forEach((q) => { c.globalAlpha = 0.85; c.fillStyle = q[0]; c.fillRect(q[1], q[2], q[3], q[4]); }); c.globalAlpha = 1; },
    (c, r) => { bg(c, '#fdfdfb'); c.fillStyle = '#d9e6ef'; c.fillRect(10, 10, 160, 60); c.fillStyle = '#2b8a5a'; c.fillRect(10, 200, 160, 40); title(c, 'DELO', 90, 52, 36, '#2b8a5a'); lines(c, 20, 84, 140, 10, r); },
  ];
  let sheetMat = null; const cellGeo = {};
  function paperMat() {
    return sheetMat || (sheetMat = K.mat('#ffffff', { rough: 0.8, map: K.canvasTex('halls0:sheets', 1024, 1024, (c) => SHEETS.forEach((f, i) => { c.save(); c.beginPath(); c.rect((i % 4) * 256, (i >> 2) * 256, 256, 256); c.clip(); c.translate((i % 4) * 256, (i >> 2) * 256); c.scale(256 / 180, 1); f(c, SC.rng(40 + i)); c.restore(); })) }));
  }
  function paper(g, w, h, x, y, z, cell, rot) { // printed rectangle out of the common picture, y = middle
    const q = cellGeo[cell] || (cellGeo[cell] = (() => { const p = new THREE.PlaneGeometry(1, 1), u = p.attributes.uv, e = 0.004; for (let i = 0; i < 4; i++) u.setXY(i, (cell % 4 + e + u.getX(i) * (1 - 2 * e)) / 4, 1 - ((cell >> 2) + 1 - e - u.getY(i) * (1 - 2 * e)) / 4); return p; })());
    const m = new THREE.Mesh(q, paperMat()); m.position.set(x, y, z); m.scale.set(w, h, 1); if (rot) m.rotation.set(rot[0], rot[1], rot[2]); g.add(m); return m;
  }

  /* ---------- sheets that can be pulled off, thrown and pinned up again ---------- */
  const loosen = (rec) => { // a fixed sheet becomes a loose one
    if (rec.fixed) { if (rec.b) { SC.world.removeBody(rec.b); rec.b = null; } rec.fixed = false; SC.sound('paper', { at: [rec.x, rec.y, rec.z] }); }
  };
  const unpin = (rec) => { loosen(rec); SC.grab(rec); }; // and jumps into the hand
  function pinUp(rec, a) {
    const o = a && a.col, p = a && a.point;
    if (o && (!a.ref || a.ref.fixed || a.ref.kind === 'fixture')) {
      const dx = p.x - o.x, dz = p.z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, ex = o.hx - Math.abs(lx), ez = o.hz - Math.abs(lz);
      if (o.hy - Math.abs(p.y - o.y) > Math.min(ex, ez) && o.hy > 0.15) {
        const X = ex < ez ? Math.sign(lx) : 0, Z = ex < ez ? 0 : Math.sign(lz), nx = X * o.c + Z * o.s, nz = -X * o.s + Z * o.c;
        SC.drop(); if (rec.b) { SC.world.removeBody(rec.b); rec.b = null; } rec.fixed = true; rec.moving = false; rec.x = p.x + nx * 0.025; rec.y = p.y - rec.size.h / 2; rec.z = p.z + nz * 0.025;
        rec.quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(nx, nz)); rec.obj.position.set(rec.x, rec.y, rec.z); rec.obj.quaternion.copy(rec.quat); rec.room = SC.roomAt(rec.x, rec.y, rec.z) || SC.OUT; SC.sound('tick', { at: [rec.x, rec.y, rec.z] }); return;
      }
    }
    SC.drop();
  }
  const sheet = (label, size) => ({ label, size, fixed: true, mass: 0.15, props: { v: 1 }, tip: 'E: pull off', heldTip: 'E: pin to the wall', use: unpin, loosen, useHeld: pinUp, build(g, w, h, d, S, p) { paper(g, w, h, 0, h / 2, d / 2, p.v); paper(g, w, h, 0, h / 2, -d / 2, 0, [0, PI, 0]); } });
  SC.type('notice_sheet', sheet('Notice', [0.24, 0.34, 0.012])); SC.type('brochure', sheet('Brochure', [0.17, 0.24, 0.012]));
  SC.type('paper_towel', { label: 'Paper towel', size: [0.15, 0.07, 0.14], colors: { main: '#e9e6dc' }, mass: 0.15, build(g, w, h, d, S) { const m = S('main', { rough: 1 }); K.box(g, w * 0.7, h * 0.5, d * 0.7, 0, 0, 0, m, { rot: [0.1, 0.4, 0.2] }); K.box(g, w * 0.55, h * 0.5, d * 0.75, 0.01, h * 0.4, 0, m, { rot: [0.4, 1, -0.3] }); } });
  // list of [u, y of the lower edge, picture]
  const pins = (R, s, off, list) => list.forEach(([u, y, v, t]) => { const p = at(R, s, u, off + 0.008); R.put(t || 'notice_sheet', p[0], y, p[1], TURN[s], { props: { v } }); });

  /* ---------- posters that can be turned ---------- */
  function poster(R, s, u, y, w, h, pic, o) { // y = middle; pic = field of the common picture or a function that adds the print
    o = o || {}; const p = at(R, s, u, o.off || 0.02), g = new THREE.Group(); if (typeof pic === 'function') pic(g, w, h); else paper(g, w, h, 0, 0, 0, pic); let k = 0, busy = false;
    R.fixture({ name: o.name || 'Poster', x: p[0], y, z: p[1], rot: TURN[s], obj: g, solid: false, pick: [w, h, 0.05, 0, -h / 2, 0], tip: o.big ? 'E: hang it crooked' : 'E: turn', use() {
      if (busy) return; busy = true; const a = g.rotation.z, b = o.big ? (k++ % 2 ? 0 : -0.09) : a - PI / 2; SC.sound('paper', { at: [R.x0 + p[0], y, R.z0 + p[1]] }); SC.animate(0.45, (q) => { g.rotation.z = a + (b - a) * q; }, () => { busy = false; if (o.big) SC.say(b ? 'Now it is crooked. Somebody will notice.' : 'Straight again.'); });
    } });
  }
  const meterPoster = (g, w, h) => K.decal(g, w, h, 0, 0, 0, 'halls0:meter', (c, W, H) => {
    c.fillStyle = '#1f78c2'; c.fillRect(0, 0, W, H); title(c, 'Merilnik od blizu', W / 2, H * 0.075, W * 0.105, '#fff'); const x = W * 0.36, y = H * 0.22, mw = W * 0.28, mh = H * 0.42;
    c.fillStyle = '#16181b'; c.strokeStyle = '#dfe6ea'; c.lineWidth = W * 0.02; c.beginPath(); c.moveTo(x, y); c.lineTo(x + mw, y); c.lineTo(x + mw * 1.05, y + mh * 0.4); c.lineTo(x + mw * 0.95, y + mh); c.lineTo(x + mw * 0.05, y + mh); c.lineTo(x - mw * 0.05, y + mh * 0.4); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#b9c8b4'; c.fillRect(x + mw * 0.12, y + mh * 0.07, mw * 0.76, mh * 0.24); title(c, '8.88', x + mw / 2, y + mh * 0.26, mw * 0.36, '#1b221b'); c.strokeStyle = '#e8edf0'; c.lineWidth = 3; c.beginPath(); c.arc(x + mw / 2, y + mh * 0.58, mw * 0.3, 0, 7); c.stroke(); c.fillStyle = '#e8622c'; c.fillRect(x + mw * 0.47, y + mh * 0.44, mw * 0.06, mh * 0.14); [0.25, 0.5, 0.75].forEach((q, i) => { c.fillStyle = ['#d33', '#222', '#d9b02a'][i]; c.beginPath(); c.arc(x + mw * q, y + mh * 0.88, mw * 0.08, 0, 7); c.fill(); c.stroke(); });
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; const r = SC.rng(9); for (let i = 0; i < 9; i++) for (const s of [0, 1]) { const yy = H * (0.17 + i * 0.054), a = s ? W * 0.72 : W * 0.04; c.fillStyle = '#fff'; c.fillRect(a, yy, W * (0.1 + 0.13 * r()), 6); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(a, yy + 10, W * (0.12 + 0.12 * r()), 3); c.beginPath(); c.moveTo(s ? W * 0.71 : W * 0.29, yy + 3); c.lineTo(s ? x + mw * 0.98 : x + mw * 0.02, y + mh * (0.1 + i * 0.09)); c.stroke(); }
    c.fillStyle = '#5c6166'; c.fillRect(0, H * 0.7, W, H * 0.12); c.save(); c.beginPath(); c.rect(0, H * 0.82, W, H * 0.03); c.clip(); for (let i = -2; i < 22; i++) { c.fillStyle = i % 2 ? '#f2f2ef' : '#17181a'; c.beginPath(); c.moveTo(i * W / 20, H * 0.85); c.lineTo((i + 1) * W / 20, H * 0.85); c.lineTo((i + 2) * W / 20, H * 0.82); c.lineTo((i + 1) * W / 20, H * 0.82); c.fill(); } c.restore(); title(c, 'najprej glej, potem meri', W / 2, H * 0.775, W * 0.062, '#fff'); title(c, 'V   A   Ω', W / 2, H * 0.94, W * 0.13, '#fff');
  }, { px: 512 });
  const ohmPoster = (g, w, h) => K.decal(g, w, h, 0, 0, 0, 'halls0:ohm', (c, W, H) => {
    c.fillStyle = '#14406e'; c.fillRect(0, 0, W, H); c.fillStyle = '#1f78c2'; c.fillRect(0, 0, W, H * 0.13); title(c, 'OHMOV ZAKON', W / 2, H * 0.09, W * 0.115, '#fff'); c.lineWidth = 8; c.strokeStyle = '#ffd23f'; c.beginPath(); c.moveTo(W / 2, H * 0.18); c.lineTo(W * 0.88, H * 0.5); c.lineTo(W * 0.12, H * 0.5); c.closePath(); c.moveTo(W * 0.31, H * 0.34); c.lineTo(W * 0.69, H * 0.34); c.moveTo(W / 2, H * 0.34); c.lineTo(W / 2, H * 0.5); c.stroke(); title(c, 'U', W / 2, H * 0.315, W * 0.19, '#fff'); title(c, 'R', W * 0.36, H * 0.465, W * 0.19, '#fff'); title(c, 'I', W * 0.64, H * 0.465, W * 0.19, '#fff');
    title(c, 'U = R · I', W / 2, H * 0.61, W * 0.15, '#ffd23f'); const col = ['#111', '#7a4a21', '#c0392b', '#e07a1c', '#f1c40f', '#3a9d4b', '#2f6fb5', '#7d3fa0', '#8a8d92', '#fff']; col.forEach((k, i) => { c.fillStyle = k; c.fillRect(W * (0.08 + i * 0.084), H * 0.68, W * 0.075, H * 0.1); title(c, String(i), W * (0.117 + i * 0.084), H * 0.82, W * 0.06, '#fff'); }); c.fillStyle = '#e6d2a8'; c.fillRect(W * 0.25, H * 0.87, W * 0.5, H * 0.07); [1, 0, 2].forEach((q, i) => { c.fillStyle = col[q]; c.fillRect(W * (0.33 + i * 0.12), H * 0.87, W * 0.05, H * 0.07); }); c.fillStyle = '#cfd4d6'; c.fillRect(W * 0.1, H * 0.9, W * 0.15, 8); c.fillRect(W * 0.75, H * 0.9, W * 0.15, 8);
  }, { px: 512 });

  /* ---------- clocks: one picture for all of them, drawn once a minute ---------- */
  let dial = null;
  function clockMat() {
    if (dial) return dial.mat;
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding;
    let shown = -1, wait = 0; const draw = () => {
      const d = new Date(), h = d.getHours() % 12, m = d.getMinutes(); shown = h * 60 + m; c.fillStyle = '#1b2836'; c.fillRect(0, 0, 256, 256); c.save(); c.translate(128, 128); c.strokeStyle = c.fillStyle = '#f0f4f6'; c.font = 'bold 26px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let i = 1; i <= 60; i++) { const a = i * PI / 30, s = Math.sin(a), k = -Math.cos(a), q = i % 5 ? 112 : 106; c.lineWidth = i % 5 ? 2 : 5; c.beginPath(); c.moveTo(s * q, k * q); c.lineTo(s * 119, k * 119); c.stroke(); if (i % 5 === 0) c.fillText(String(i / 5), s * 86, k * 86); }
      const hand = (a, l, w) => { c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(-Math.sin(a) * 16, Math.cos(a) * 16); c.lineTo(Math.sin(a) * l, -Math.cos(a) * l); c.stroke(); }; hand((h + m / 60) * PI / 6, 56, 10); hand(m * PI / 30, 92, 6); c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill(); c.restore(); tex.needsUpdate = true;
    };
    draw(); SC.tick((dt) => { wait += dt; if (wait < 1) return; wait = 0; const d = new Date(); if ((d.getHours() % 12) * 60 + d.getMinutes() !== shown) draw(); });
    dial = { mat: K.mat('#ffffff', { map: tex, rough: 0.35 }) }; return dial.mat;
  }
  function clock(g, x, z, alongX) { // hangs from the ceiling with a dial on both sides
    const o = new THREE.Group(); o.position.set(x, 2.62, z); if (alongX) o.rotation.y = PI / 2; g.add(o); K.cyl(o, 0.175, 0.075, 0, 0, 0, K.mat('#9fb0b8', { rough: 0.25 }), { axis: 'z', seg: 24 }); K.box(o, 0.03, 0.24, 0.03, 0, 0.15, 0, M.black()); K.box(o, 0.12, 0.03, 0.08, 0, 0.35, 0, M.black());
    const G = K.geo('halls0:dial', () => new THREE.CircleGeometry(0.158, 28)); [0, PI].forEach((a) => { const m = new THREE.Mesh(G, clockMat()); m.position.z = a ? -0.039 : 0.039; m.rotation.y = a; o.add(m); });
  }

  /* ---------- floor: arrows, strips, hatches ---------- */
  function arrows(g, x, z, dir, n) { // two-way traffic, keep right
    const o = new THREE.Group(); o.position.set(x, 0, z); if (dir === 'z') o.rotation.y = -PI / 2; g.add(o); n = n || 3;
    for (let i = 0; i < n; i++) K.box(o, 0.3, 0.004, 0.045, (i - (n - 1) / 2) * 0.4, 0.001, 0, M.red()); const p = [[-0.2, -0.032], [0.05, -0.032], [0.05, -0.08], [0.2, 0], [0.05, 0.08], [0.05, 0.032], [-0.2, 0.032]]; K.slab(o, p, 0.004, 0.001, M.red()).position.z = 0.27; K.slab(o, p.map((q) => [-q[0], -q[1]]), 0.004, 0.001, M.red()).position.z = -0.27;
  }
  function strip(g, x0, z0, x1, z1) { const ax = x1 - x0 > z1 - z0, w = ax ? x1 - x0 : 0.075, d = ax ? 0.075 : z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2; K.box(g, w, 0.004, d, x, 0.001, z, K.mat('#4c4a47', { rough: 0.4, metal: 0.5 })); K.box(g, ax ? w : 0.02, 0.006, ax ? 0.02 : d, x, 0.001, z, M.chrome()); }
  const LOOKS = [
    { say: 'A rubber duck. It looks as surprised as you are.', make(o) { const y = K.mat('#f6cf2b', { rough: 0.4 }), k = K.mat('#151515', { rough: 0.3 }); K.sphere(o, 0.13, 0, 0.1, 0, y, { scale: [1, 0.8, 1.25] }); K.sphere(o, 0.085, 0, 0.26, 0.08, y); K.box(o, 0.07, 0.025, 0.07, 0, 0.23, 0.17, K.mat('#e8622c', { rough: 0.4 })); [-1, 1].forEach((s) => K.sphere(o, 0.013, s * 0.04, 0.285, 0.153, k)); }, h: 0.38 },
    { say: 'A mole with a hard hat. "Closed for repairs!"', make(o) { const b = K.mat('#4a3b34', { rough: 1 }), p = K.mat('#e79a94', { rough: 0.6 }), k = K.mat('#101010', { rough: 0.2 }); K.sphere(o, 0.15, 0, 0.14, 0, b, { scale: [1, 1.1, 0.95] }); K.sphere(o, 0.03, 0, 0.16, 0.155, p); [-1, 1].forEach((s) => { K.sphere(o, 0.013, s * 0.05, 0.205, 0.125, k); K.sphere(o, 0.04, s * 0.14, 0.05, 0.09, p, { scale: [1, 0.5, 1.3] }); }); K.sphere(o, 0.125, 0, 0.27, -0.01, K.mat('#f1c40f', { rough: 0.35 }), { scale: [1, 0.72, 1] }); K.cyl(o, 0.145, 0.012, 0, 0.27, -0.01, K.mat('#f1c40f', { rough: 0.35 })); }, h: 0.4 },
    { say: 'A periscope from the basement. It has already seen you.', make(o) { const m = K.mat('#4d6a55', { rough: 0.45 }); K.cyl(o, 0.05, 0.4, 0, 0.2, 0, m); K.cyl(o, 0.055, 0.17, 0, 0.42, 0.04, m, { axis: 'z' }); K.cyl(o, 0.042, 0.01, 0, 0.42, 0.128, K.mat('#9fd4ea', { rough: 0.05 }), { axis: 'z' }); }, h: 0.52, turn: true },
  ];
  function hatch(g, R, x, z, look, rot) { // the drawn frame lies in the still scenery, the lid appears only while it is open
    const s = 0.86, m = K.mat('#57524a', { rough: 0.5, metal: 0.4 }), F = new THREE.Group(); F.position.set(x, 0, z); F.rotation.y = (rot || 0) * PI / 180; g.add(F); [-1, 1].forEach((k) => { K.box(F, s, 0.004, 0.012, 0, 0.001, k * s / 2, m); K.box(F, 0.012, 0.004, s, k * s / 2, 0.001, 0, m); }); K.box(F, s - 0.03, 0.002, s - 0.03, 0, 0.0008, 0, K.mat('#b3a68f', { rough: 0.35 })); K.cyl(F, 0.017, 0.004, 0, 0.004, 0, M.chrome(), { seg: 8 });
    const L = LOOKS[look % 3], o = new THREE.Group(), lid = new THREE.Group(), pet = new THREE.Group(); o.visible = false;
    K.decal(o, s - 0.02, s - 0.02, 0, 0.007, 0, 'halls0:hole', (c, W, H) => { c.fillStyle = '#0b0a0a'; c.fillRect(0, 0, W, H); for (let i = 0; i < 5; i++) { const q = i * W * 0.045, v = 74 - i * 13; c.strokeStyle = `rgb(${v},${v * 0.95},${v * 0.88})`; c.lineWidth = W * 0.045; c.strokeRect(q + 5, q * 0.5 + 5, W - 2 * q - 10, H - 1.5 * q - 10); } c.strokeStyle = '#8f8a80'; c.lineWidth = 7; c.beginPath(); c.moveTo(W * 0.3, H); c.lineTo(W * 0.38, H * 0.3); c.moveTo(W * 0.7, H); c.lineTo(W * 0.62, H * 0.3); for (let i = 0; i < 5; i++) { const t = i / 5; c.moveTo(W * (0.305 + t * 0.075), H * (0.95 - t * 0.65)); c.lineTo(W * (0.695 - t * 0.075), H * (0.95 - t * 0.65)); } c.stroke(); }, { rot: [-PI / 2, 0, 0] });
    lid.position.set(0, 0.01, -s / 2); const top = new THREE.Group(); K.box(top, s, 0.02, s, 0, 0, s / 2, K.mat('#b9ab93', { rough: 0.35 })); K.box(top, s - 0.06, 0.012, s - 0.06, 0, -0.012, s / 2, K.mat('#5a554c', { rough: 0.6, metal: 0.4 })); lid.add(K.bake(top)); o.add(lid); const pg = new THREE.Group(); L.make(pg); pet.add(K.bake(pg)); pet.position.y = -0.6; o.add(pet);
    let open = false, stop = null, run = null, ang = 0; const place = [R.x0 + x, 0.1, R.z0 + z];
    const move = (to) => { if (stop) stop(); const a = ang; o.visible = true; SC.sound(to ? 'metal' : 'knock', { at: place, vol: 0.5 }); stop = SC.animate(0.7, (k) => { ang = a + (to - a) * k; lid.rotation.x = -ang; pet.position.y = -L.h - 0.05 + (L.h + 0.03) * Math.min(1, ang / 0.95) * (ang > 0.25 ? (ang - 0.25) / 0.7 : 0); }, () => { stop = null; if (!to) o.visible = false; }); };
    R.fixture({ name: 'Floor hatch', x, y: 0, z, rot: rot || 0, obj: o, solid: false, pick: [s, 0.03, s, 0, 0, 0], tip: () => (open ? 'E: close' : 'E: lift'), use() {
      open = !open; move(open ? 0.95 : 0); if (!open) { if (run) run(); run = null; return; } SC.after(0.6, () => { if (open) SC.say(L.say); }); let t = 0; if (run) run();
      run = SC.tick((dt) => { t += dt; if (R.r.seen === 2) { pet.rotation.y = L.turn ? Math.sin(t * 1.1) * 1.3 : Math.sin(t * 3) * 0.12; } if (t > 9) { run(); run = null; open = false; move(0); } });
    } });
  }

  /* ---------- radiators, pipes, loudspeakers, posts ---------- */
  function radiator(g, bx, R, s, u, w, h, o) { // o.pipes: side (+1 or -1) on which two pipes go up, o.green
    o = o || {}; const q = sub(g, R, s, u, 0.03), m = K.mat('#ddd8c6', { rough: 0.45 }), y = o.y || 0.14; K.box(q, w, h, 0.05, 0, y, 0.075, m); K.box(q, w, h, 0.02, 0, y, 0.01, m);
    K.decal(q, w - 0.02, h - 0.03, 0, y + h / 2, 0.102, 'halls0:rad', (c, W, H) => { for (let i = 0; i < 32; i++) { const x = i * W / 32, e = c.createLinearGradient(x, 0, x + W / 32, 0); e.addColorStop(0, '#a9a493'); e.addColorStop(0.35, '#ebe7d8'); e.addColorStop(1, '#d6d1bf'); c.fillStyle = e; c.fillRect(x, 0, W / 32 + 1, H); } }, { px: 512 }); K.box(q, w - 0.03, 0.004, 0.05, 0, y + h, 0.04, K.mat('#6f6b60', { rough: 0.8 }));
    if (o.pipes) { const k = o.pipes * (w / 2), p = o.green ? M.green() : M.pipe(), e = o.pipes; K.cyl(q, 0.028, 0.07, k + e * 0.05, y + h - 0.07, 0.08, M.china(), { axis: 'x', seg: 10 }); K.tube(q, [[k, y + h - 0.07, 0.04], [k + e * 0.13, y + h - 0.07, 0.04], [k + e * 0.17, y + h, 0.04], [k + e * 0.17, 2.98, 0.04]], 0.013, p, { seg: 6, steps: 14, tension: 0.2 }); K.rod(q, [k + e * 0.24, 0.02, 0.04], [k + e * 0.24, 2.98, 0.04], 0.013, p, 6); K.rod(q, [k, y + 0.05, 0.04], [k + e * 0.24, y + 0.05, 0.04], 0.012, p, 6); [1.0, 2.3].forEach((v) => K.box(q, 0.12, 0.02, 0.05, k + e * 0.205, v, 0.025, p)); }
    bx.push(wallBox(R, s, u - w / 2, u + w / 2, 0, y + h, 0.135));
  }
  const pipes = (g, R, s, u, m, n) => { const q = sub(g, R, s, u, 0.05); for (let i = 0; i < (n || 1); i++) { K.rod(q, [i * 0.1, 0, 0], [i * 0.1, 2.98, 0], n === 1 ? 0.03 : 0.026, m, 8); } [0.5, 2.2].forEach((y) => K.box(q, 0.07 + ((n || 1) - 1) * 0.1, 0.03, 0.07, ((n || 1) - 1) * 0.05, y, -0.01, m)); };
  let song = 0; const TUNE = [523, 659, 784, 1047, 784, 659];
  function speaker(g, R, s, u, off) {
    const q = sub(g, R, s, u, off || 0, 2.45), b = new THREE.Group(); b.rotation.x = 0.22; b.position.z = 0.1; q.add(b); K.box(b, 0.23, 0.31, 0.16, 0, 0, 0, K.mat('#26282b', { rough: 0.7 })); K.box(b, 0.2, 0.28, 0.006, 0, 0.015, 0.081, K.mat('#3c3f43', { rough: 1, tex: 'speckle' })); K.box(q, 0.05, 0.1, 0.1, 0, 0.1, 0, M.black());
    const p = at(R, s, u, off || 0), w = [R.x0 + p[0], 2.6, R.z0 + p[1]]; R.fixture({ name: 'Loudspeaker', x: p[0], y: 2.4, z: p[1], rot: TURN[s], pick: [0.28, 0.42, 0.24, 0, 0, 0.12], tip: 'E: test', use() { const f = TUNE[song++ % TUNE.length]; SC.sound('note', { at: w, f, len: 0.5 }); if (song % 6 === 0) SC.say('"Attention please: the break is far too short."'); }, hit() { SC.sound('buzzer', { at: w, vol: 0.25 }); } });
  }
  function tracks(g, R, cross) { // black rails along the edges of the ceiling and across it
    const m = M.black(); if (R.w > R.d) { [0.05, R.d - 0.05].forEach((z) => K.box(g, R.w, 0.05, 0.07, R.w / 2, 2.945, z, m)); cross.forEach((x) => K.box(g, 0.06, 0.045, R.d, x - R.x0, 2.95, R.d / 2, m)); } else { [0.05, R.w - 0.05].forEach((x) => K.box(g, 0.07, 0.05, R.d, x, 2.945, R.d / 2, m)); cross.forEach((z) => K.box(g, R.w, 0.045, 0.06, R.w / 2, 2.95, z - R.z0, m)); }
  }
  function bench(R, s, u, len, back) { const p = at(R, s, u, 0.24); R.put('bench_black', p[0], 0, p[1], TURN[s], { size: [len, back ? 0.82 : 0.45, 0.42], props: { back: !!back } }); }
  function board(g, bx, R, s, u0, u1, y0, y1, frame, face) { bar(g, R, s, u0 + 0.002, u1 - 0.002, y0 + 0.002, y1 - 0.002, face || M.cork(), 0.018); const f = frame || K.mat('#c79a5a', { rough: 0.6, tex: 'wood' }), t = 0.03; [[u0, u1, y0, y0 + t], [u0, u1, y1 - t, y1], [u0, u0 + t, y0, y1], [u1 - t, u1, y0, y1]].forEach((q) => bar(g, R, s, q[0], q[1], q[2], q[3], f, 0.032)); bx.push(wallBox(R, s, u0, u1, y0, y1, 0.018)); }
  const label = (g, R, s, u, y, w, h, key, draw, off) => { const q = sub(g, R, s, u, off || 0.016, y); K.decal(q, w, h, 0, 0, 0, 'halls0:' + key, draw, { px: 256 }); };
  const roomsSign = (a, b, right) => (c, W, H) => { c.fillStyle = '#e9e4c4'; c.fillRect(0, 0, W, H); title(c, a, W / 2, H * 0.38, H * 0.36, '#17181a'); title(c, b, W / 2, H * 0.93, H * 0.36, '#17181a'); c.fillStyle = '#17181a'; c.fillRect(W * 0.08, H * 0.48, W * 0.84, H * 0.07); c.beginPath(); const x = right ? W * 0.97 : W * 0.03, k = right ? -1 : 1; c.moveTo(x, H * 0.515); c.lineTo(x + k * W * 0.08, H * 0.4); c.lineTo(x + k * W * 0.08, H * 0.63); c.fill(); };
  const squares = (g, R, s, u) => { const q = sub(g, R, s, u, 0.012), S = (x, y, c) => K.box(q, 0.3, 0.3, 0.01, x, y, 0, K.mat(c, { rough: 0.7 })); S(-0.31, 1.2, '#e59a3c'); S(0, 1.51, '#7fa83c'); S(0.31, 1.2, '#2f5fae'); S(-0.31, 1.51, '#f4f2ec'); S(0, 1.2, '#f4f2ec'); };
  const post = (g, bx, R, s, u0, u1, col, d) => { d = d || 0.1; bar(g, R, s, u0, u1, 0, 1.75, col, d); bar(g, R, s, u0, u1, 1.75, 2.94, M.white(), d); bx.push(wallBox(R, s, u0, u1, 0, 2.94, d)); };
  const loose = (R, type, alt, x, y, z, rot, o) => (window.RE.catalog[type] ? R.put(type, x, y, z, rot, o) : window.RE.catalog[alt] ? R.put(alt, x, y, z, rot, o) : null);

  /* ---------- water ---------- */
  const waterMat = () => K.mat('#bfe3f2', { rough: 0.05, opacity: 0.55 }); let soaped = -99;
  // running water: a thin column that trembles, with sound. Returns {on, set}
  function jet(parent, x, y, z, len, R, where, secs) {
    const m = K.cyl(parent, 0.009, len, x, y - len / 2, z, waterMat(), { seg: 8 }), ring = K.cyl(parent, 0.05, 0.004, x, y - len + 0.002, z, waterMat(), { seg: 12 }); m.visible = ring.visible = false; let stop = null; const J = { on: false, set(v) {
      if (v === J.on) return; J.on = v; m.visible = ring.visible = v; if (!v) { if (stop) stop(); stop = null; return; } SC.sound('water', { at: where, vol: 0.5 }); let t = 0, s = 0; stop = SC.tick((dt) => { t += dt; s += dt; if (t > (secs || 20)) { J.set(false); return; } if (R.r.seen !== 2) return; const q = 1 + 0.18 * Math.sin(t * 40); m.scale.x = m.scale.z = 0.009 * q; ring.scale.x = ring.scale.z = 0.05 * (1 + 0.25 * Math.sin(t * 17)); if (s > 1.6) { s = 0; SC.sound('water', { at: where, vol: 0.4 }); } });
    } }; return J;
  }
  const towels = []; function towel(x, y, z, nx, nz) { SC.sound('paper', { at: [x, y, z] }); const t = SC.spawn('paper_towel', x + nx * 0.16, y, z + nz * 0.16, {}, [nx * 0.7, 0.2, nz * 0.7]); if (!t) return; towels.push(t); if (towels.length > 12) { const o = towels.shift(); if (o !== SC.held) SC.remove(o); } }
  function drip(R, parent, x, y, z) { const d = K.sphere(parent, 0.014, x, y, z, K.mat('#e58ab0', { rough: 0.2 })); SC.patch(d.material); SC.sound('blip', { at: [SC.player.pos.x, 1.1, SC.player.pos.z], vol: 0.25 }); SC.animate(0.4, (k) => { d.position.y = y - 0.22 * k * k; }, () => parent.remove(d)); soaped = SC.time; }
  function soapBox(g, x, y, z) { K.box(g, 0.1, 0.2, 0.09, x, y, z + 0.045, M.china()); K.box(g, 0.06, 0.035, 0.012, x, y + 0.025, z + 0.095, K.mat('#4a90c2', { rough: 0.4 })); }
  function basins(g, bx, R) { // west end of the east wing: orange wall, tiles, two basins, towels and soap
    const s = 'w', a = R.z0, b = R.z0 + R.d; bar(g, R, s, a, b, 0, 0.42, K.mat('#26252a', { rough: 0.4 })); bar(g, R, s, a, b, 0.42, 1.36, M.cream()); bar(g, R, s, a, b, 1.36, 2.02, M.orange()); bar(g, R, s, a, b, 2.02, 2.99, M.white()); [0.73, 1.04, 1.35].forEach((y) => bar(g, R, s, a, b, y, y + 0.006, K.mat('#bfae92'), 0.014)); [0.6, 1.2, 1.8, 2.4].forEach((d) => bar(g, R, s, a + d, a + d + 0.006, 0.42, 1.36, K.mat('#bfae92'), 0.014));
    const mid = (a + b) / 2, q = sub(g, R, s, mid, 0.012), ch = M.china(), cr = M.chrome(), X = [-0.63, 0.3];
    X.forEach((x) => {
      const bowl = K.cyl(q, 0.15, 0.13, x, 0.785, 0.24, ch, { r2: 0.265, seg: 24 }); bowl.scale.z = 0.12; const rim = K.torus(q, 0.255, 0.02, x, 0.85, 0.24, ch, { rot: [PI / 2, 0, 0] }); rim.scale.y = 0.2; const inn = K.cyl(q, 0.24, 0.004, x, 0.85, 0.24, K.mat('#cdd3d5', { rough: 0.15 }), { seg: 24 }); inn.scale.z = 0.186; K.cyl(q, 0.02, 0.006, x, 0.853, 0.24, cr, { seg: 10 }); K.box(q, 0.4, 0.05, 0.08, x, 0.82, 0.04, ch);
      K.cyl(q, 0.024, 0.08, x, 0.9, 0.075, cr, { seg: 10 }); K.tube(q, [[x, 0.93, 0.075], [x, 1.08, 0.08], [x, 1.14, 0.14], [x, 1.1, 0.205], [x, 1.06, 0.21]], 0.012, cr, { steps: 14 }); K.rod(q, [x + 0.02, 0.92, 0.08], [x + 0.08, 0.96, 0.1], 0.007, cr, 6); K.rod(q, [x, 0.74, 0.2], [x, 0.55, 0.2], 0.018, cr, 8); K.rod(q, [x, 0.6, 0.2], [x, 0.6, 0.02], 0.016, cr, 8);
    });
    K.box(q, 0.3, 0.38, 0.17, -0.17, 1.02, 0.085, ch); K.box(q, 0.18, 0.07, 0.01, -0.17, 1.1, 0.172, K.mat('#c9cdcf', { rough: 0.4 })); K.box(q, 0.2, 0.05, 0.006, -0.17, 0.985, 0.1, K.mat('#f6f4ec')); soapBox(q, 0.14, 1.0, 0);
    const [fx, fz] = at(R, s, mid, 0.012), obj = new THREE.Group(), wx = R.x0 + fx, wz = R.z0 + fz, J = X.map((x) => jet(obj, x, 1.055, 0.21, 0.2, R, [wx + 0.2, 0.9, wz - x]));
    R.fixture({ name: (r, h) => (!h || !h.local ? 'Wash basin' : Math.abs(h.local.x + 0.17) < 0.17 && h.local.y > 0.97 ? 'Paper towels' : Math.abs(h.local.x - 0.14) < 0.08 && h.local.y > 0.97 ? 'Soap' : 'Wash basin'), x: fx, y: 0, z: fz, rot: 90, obj, boxes: X.map((x) => [0.54, 0.14, 0.45, x, 0.72, 0.23]), pick: [1.6, 0.8, 0.2, -0.16, 0.7, 0.1],
      tip: (r, h) => { const l = h && h.local; if (!l) return 'E: use'; if (Math.abs(l.x + 0.17) < 0.17 && l.y > 0.97) return 'E: take one'; if (Math.abs(l.x - 0.14) < 0.08 && l.y > 0.97) return 'E: press'; return J[l.x < -0.16 ? 0 : 1].on ? 'E: turn off' : 'E: turn on'; },
      use(f, h) { const l = h.local; if (Math.abs(l.x + 0.17) < 0.17 && l.y > 0.97) { towel(wx, 1.0, wz + 0.17, 1, 0); return; } if (Math.abs(l.x - 0.14) < 0.08 && l.y > 0.97) { drip(R, obj, 0.14, 1.0, 0.08); return; } const j = J[l.x < -0.16 ? 0 : 1]; j.set(!j.on); if (j.on && SC.time - soaped < 25) { soaped = -99; SC.say('Clean hands. They smell of strawberries.'); } } });
  }
  function fountain(R, s, u) { // invented: a drinking fountain on the wall
    let J; const p = at(R, s, u, 0.012), o = new THREE.Group(); scene(R, (g) => { const q = sub(g, R, s, u, 0.012), c = M.chrome(); K.box(q, 0.36, 0.3, 0.3, 0, 0.62, 0.15, c); K.box(q, 0.4, 0.04, 0.34, 0, 0.9, 0.17, c); K.box(q, 0.3, 0.004, 0.24, 0, 0.94, 0.17, K.mat('#6d7578', { rough: 0.3, metal: 0.6 })); K.box(q, 0.4, 0.5, 0.012, 0, 0.94, 0.006, c); K.tube(q, [[0.12, 0.94, 0.06], [0.12, 1.06, 0.07], [0.1, 1.08, 0.12]], 0.012, c, { steps: 8 }); K.cyl(q, 0.025, 0.02, -0.1, 0.8, 0.31, K.mat('#2f80bd', { rough: 0.3 }), { axis: 'z', seg: 12 }); K.box(q, 0.1, 0.62, 0.08, 0, 0, 0.05, c); K.decal(q, 0.2, 0.2, 0, 1.25, 0.014, 'halls0:drop', (x, W, H) => { x.fillStyle = '#2f80bd'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(W / 2, H * 0.14); x.bezierCurveTo(W * 0.95, H * 0.7, W * 0.72, H * 0.9, W / 2, H * 0.9); x.bezierCurveTo(W * 0.28, H * 0.9, W * 0.05, H * 0.7, W / 2, H * 0.14); x.fill(); }, { px: 128 }); });
    const arc = K.tube(o, [[0.1, 1.08, 0.12], [0.04, 1.15, 0.15], [-0.05, 1.12, 0.18], [-0.1, 0.945, 0.2]], 0.008, waterMat(), { steps: 14 }); arc.visible = false; let busy = false;
    R.fixture({ name: 'Drinking fountain', x: p[0], y: 0, z: p[1], rot: TURN[s], obj: o, boxes: [[0.4, 0.95, 0.34, 0, 0, 0.17]], pick: [0.42, 0.6, 0.36, 0, 0.62, 0.18], tip: () => (SC.held && /bottle|cup|mug/.test(SC.held.type) ? 'E: fill it' : 'E: drink'), use() { if (busy) return; busy = arc.visible = true; const w = [R.x0 + p[0], 1, R.z0 + p[1]], h = SC.held; SC.sound('water', { at: w }); SC.after(1, () => { if (h && /bottle|cup|mug/.test(h.type)) SC.say('Full to the brim.'); else { SC.sound('gulp', { at: w }); SC.say('Ice cold. Your teeth say hello.'); } }); SC.after(2.4, () => { busy = arc.visible = false; }); } });
  }

  /* ---------- whiteboard: every E draws something where you look ---------- */
  function whiteboard(R, s, u, y0, w, h) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w); const c = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; const wipe = () => { c.fillStyle = '#f2f4f3'; c.fillRect(0, 0, 512, 512); c.fillStyle = 'rgba(80,110,160,.05)'; for (let i = 0; i < 12; i++) c.fillRect((i * 97) % 460, (i * 53) % 230, 90, 7); tex.needsUpdate = true; }; wipe();
    const o = new THREE.Group(), m = new THREE.Mesh(K.geo('plane', () => new THREE.PlaneGeometry(1, 1)), K.mat('#ffffff', { map: tex, rough: 0.25 })); m.scale.set(w, h, 1); m.position.set(0, h / 2, 0.026); o.add(m); let n = 0; const col = ['#c0392b', '#2456a6', '#1f8a4c', '#17181a'];
    const D = [() => { c.arc(0, 0, 24, 0, 7); c.moveTo(-8, -6); c.arc(-9, -6, 2, 0, 7); c.moveTo(11, -6); c.arc(9, -6, 2, 0, 7); c.moveTo(13, 6); c.arc(0, 5, 13, 0.1, 3); }, () => { for (let i = 0; i <= 5; i++) { const a = -PI / 2 + i * 4 * PI / 5; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 27, Math.sin(a) * 27); } }, () => { c.moveTo(0, 22); c.bezierCurveTo(-42, -8, -16, -34, 0, -12); c.bezierCurveTo(16, -34, 42, -8, 0, 22); }, () => { c.rect(-20, -6, 40, 28); c.moveTo(-26, -6); c.lineTo(0, -28); c.lineTo(26, -6); c.rect(-6, 6, 12, 16); }, () => { c.moveTo(-34, 0); for (let i = 0; i <= 34; i++) c.lineTo(-34 + i * 2, Math.sin(i * 0.55) * 14); }, () => { c.moveTo(-32, 0); c.lineTo(-16, 0); c.rect(-16, -8, 32, 16); c.moveTo(16, 0); c.lineTo(32, 0); }];
    const p = at(R, s, u, 0); R.fixture({ name: 'Whiteboard', x: p[0], y: y0, z: p[1], rot: TURN[s], obj: o, pick: [w, h, 0.03, 0, 0, 0.015], tip: () => (n >= 14 ? 'E: wipe' : 'E: draw'), use(f, a) { const l = a.local; if (n >= 14) { n = 0; wipe(); SC.sound('swish', { at: a.point.toArray() }); return; } c.save(); c.translate(SC.clamp((l.x / w + 0.5) * 512, 36, 476), SC.clamp((1 - l.y / h) * cv.height, 36, cv.height - 36)); c.strokeStyle = col[n % 4]; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; c.beginPath(); D[(n * 5 + Math.floor(SC.time)) % 6](); c.stroke(); c.restore(); n++; tex.needsUpdate = true; SC.sound('chalk', { at: a.point.toArray(), vol: 0.4 }); } });
    scene(R, (g) => { const q = sub(g, R, s, u, 0), f = K.mat('#b9bec0', { rough: 0.3, metal: 0.6 }); K.box(q, w, h, 0.02, 0, y0, 0.012, M.white()); [[w + 0.04, 0.025, 0, y0 - 0.02], [w + 0.04, 0.025, 0, y0 + h - 0.005]].forEach((b) => K.box(q, b[0], b[1], 0.035, b[2], b[3], 0.018, f)); [-1, 1].forEach((k) => K.box(q, 0.025, h, 0.035, k * (w / 2 + 0.008), y0, 0.018, f)); K.box(q, w * 0.5, 0.012, 0.07, 0, y0 - 0.03, 0.05, f); });
  }

  /* ---------- letter box ---------- */
  function letterBox(R, s, u, y) {
    const p = at(R, s, u, 0.02), post = []; scene(R, (g) => { const q = sub(g, R, s, u, 0.02, y), w = M.wood(); K.box(q, 0.42, 0.24, 0.3, 0, 0, 0.15, w); K.box(q, 0.42, 0.08, 0.22, 0, 0.24, 0.11, w); K.box(q, 0.42, 0.012, 0.115, 0, 0.275, 0.262, w, { rot: [0.78, 0, 0] }); K.box(q, 0.32, 0.014, 0.045, 0, 0.282, 0.268, K.mat('#0e0d0d'), { rot: [0.78, 0, 0] }); K.box(q, 0.4, 0.004, 0.004, 0, 0.15, 0.301, M.black()); });
    const w = [R.x0 + p[0], y + 0.3, R.z0 + p[1]], n = TURN[s] * PI / 180;
    R.fixture({ name: 'Letter box', x: p[0], y, z: p[1], rot: TURN[s], boxes: [[0.42, 0.32, 0.3, 0, 0, 0.15]], tip: () => (SC.held ? 'E: post it' : post.length ? 'E: fish something out' : 'E: look inside'), use() {
      const h = SC.held; if (h) { if (Math.max(h.size.w, h.size.d) > 0.34 || h.size.h > 0.4) { SC.say('That does not fit through the slot.'); return; } post.push([h.type, { size: [h.size.w, h.size.h, h.size.d], colors: h.it.colors, props: h.it.props, fixed: false }]); SC.remove(h); SC.sound('paper', { at: w }); SC.say('Posted.'); return; }
      const q = post.pop(); SC.sound('knock', { at: w, vol: 0.4 }); if (!q) { SC.say('Only an old chewing gum wrapper.'); return; } SC.spawn(q[0], w[0] + Math.sin(n) * 0.5, w[1] + 0.05, w[2] + Math.cos(n) * 0.5, q[1], [Math.sin(n) * 0.6, 1, Math.cos(n) * 0.6]);
    } });
  }

  /* ================================ EAST WING ================================ */
  SC.fill('G-EW', (R) => {
    const bx = [], X = (x) => x - R.x0;
    scene(R, (g) => {
      basins(g, bx, R); tracks(g, R, [26.1, 31.5, 36.7, 44.6, 47.1, 54.6, 57.1, 64.5]);
      // north wall up to the fire door: pilaster, orange strip, doors, wooden panelling with the long notice board
      const N = 'n', w = M.wood(), k = M.black(); bar(g, R, N, 25.86, 26.2, 0, 2.94, M.white(), 0.06); orangeWall(g, R, N, 26.2, 26.74); bar(g, R, N, 26.74, 26.97, 0, 2.94, k, 0.03);
      const over = (a, b) => { bar(g, R, N, a, b, 2.14, 2.95, M.dark()); bar(g, R, N, a, b, 2.1, 2.18, k, 0.03); }; over(26.9, 34.4);
      [28.36, 31.86, 33.06].forEach((x) => bar(g, R, N, x, x + 0.07, 2.1, 2.94, k, 0.03));
      bar(g, R, N, 27.83, 28.36, 0.1, 2.1, w); bar(g, R, N, 28.36, 28.44, 0, 2.1, k, 0.02); bar(g, R, N, 28.44, 31.74, 0.1, 2.1, w); bar(g, R, N, 26.9, 34.4, 0, 0.1, k, 0.014); [29.3, 30.15, 31].forEach((x) => bar(g, R, N, x, x + 0.018, 0.1, 0.98, k, 0.014));
      bar(g, R, N, 31.74, 31.86, 0, 2.94, k, 0.02); for (let y = 0.1; y < 2.9; y += 0.115) bar(g, R, N, 31.755, 31.845, y, y + 0.1, M.white(), 0.03); bar(g, R, N, 31.86, 32.17, 0.1, 2.1, w);
      bar(g, R, N, 33.03, 33.42, 0.1, 2.1, K.mat('#8d9196', { rough: 0.6 })); bar(g, R, N, 33.42, 34.4, 0.1, 2.1, w); bar(g, R, N, 34.4, 34.68, 0, 2.94, M.white(), 0.07);
      bar(g, R, N, 34.7, 35.7, 2.12, 2.94, M.dark()); bar(g, R, N, 35.7, 36.84, 0.08, 2.94, M.white());
      board(g, bx, R, N, 28.75, 31.68, 0.98, 2.06, M.wood2()); board(g, bx, R, N, 33.47, 34.34, 0.85, 2.04);
      { const q = sub(g, R, N, 0, 0.02), P = (x, y, a, b, v) => paper(q, a, b, X(x) - X(0), y, 0, v); P(29.02, 1.58, 0.42, 0.62, 11); P(29.5, 1.5, 0.48, 0.92, 15); P(28.13, 1.5, 0.36, 0.52, 10); P(33.26, 1.78, 0.24, 0.32, 3); P(33.26, 1.42, 0.24, 0.32, 1); }
      label(g, R, N, 28.13, 1.92, 0.4, 0.2, 'r1', roomsSign('240 241 242', '246 245 244', true)); label(g, R, N, 30.35, 1.98, 0.72, 0.09, 'head', (c, W, H) => { c.fillStyle = '#efe6b0'; c.fillRect(0, 0, W, H); title(c, 'OGLASNA DESKA', W / 2, H * 0.8, H * 0.8, '#2b2a22'); }, 0.021);
      // folding whiteboard parked flat against the wall (photo 12)
      { const q = sub(g, R, N, 36.22, 0.05), m = K.mat('#aeb4b6', { rough: 0.35, metal: 0.6 }); K.box(q, 0.9, 1.25, 0.03, 0, 0.6, 0.03, M.white()); [-0.46, 0.46].forEach((x) => { K.box(q, 0.03, 1.88, 0.03, x, 0.02, 0.03, m); K.box(q, 0.04, 0.03, 0.4, x, 0, 0.17, m); }); K.box(q, 0.92, 0.03, 0.03, 0, 1.87, 0.03, m); bx.push(wallBox(R, N, 35.74, 36.7, 0, 1.9, 0.12)); }
      // south wall: orange wall with the radiator, toilet door, wooden cupboards
      const S = 's'; orangeWall(g, R, S, 26.0, 30.62); radiator(g, bx, R, S, 27.75, 2.1, 0.72, { pipes: -1 }); bar(g, R, S, 30.62, 30.85, 0, 2.94, k, 0.03); bar(g, R, S, 30.85, 31.75, 2.12, 2.94, k, 0.02); bar(g, R, S, 31.75, 31.9, 0, 2.94, k, 0.03); bar(g, R, S, 31.9, 33.3, 0.1, 2.94, w, 0.02); bar(g, R, S, 31.9, 33.3, 0, 0.1, k, 0.022); [32.6].forEach((x) => { bar(g, R, S, x, x + 0.012, 0.1, 2.94, k, 0.022); [1, -1].forEach((e) => bar(g, R, S, x + 0.006 + e * 0.05 - 0.02, x + 0.006 + e * 0.05 + 0.02, 1.0, 1.04, k, 0.03)); }); bar(g, R, S, 31.9, 33.3, 2.2, 2.212, k, 0.022); bar(g, R, S, 33.3, 33.45, 0, 2.94, k, 0.03); bar(g, R, S, 33.45, 34.35, 2.12, 2.94, k, 0.02); bar(g, R, S, 34.35, 34.5, 0, 2.94, k, 0.03); bar(g, R, S, 34.5, 36.84, 0.08, 2.94, M.white());
      // posts next to the locker niches, painted yellow and green up to shoulder height
      post(g, bx, R, N, 44.52, 44.68, M.white(), 0.08); post(g, bx, R, S, 44.52, 44.68, M.white(), 0.08); [47.02, 57.02].forEach((x) => { post(g, bx, R, S, x, x + 0.16, M.yellow(), 0.12); post(g, bx, R, N, x, x + 0.16, M.white(), 0.08); }); [54.52].forEach((x) => { post(g, bx, R, S, x, x + 0.16, M.white(), 0.08); });
      // panels that carry the big posters
      bar(g, R, N, 43.5, 44.52, 0.08, 0.62, K.mat('#d9cf7a', { rough: 0.8 })); bar(g, R, N, 43.5, 44.52, 0.62, 2.94, M.white()); bar(g, R, N, 53.66, 54.68, 0.08, 0.62, K.mat('#d9cf7a', { rough: 0.8 })); bar(g, R, N, 53.66, 54.68, 0.62, 2.94, M.white());
      // east end: plaster round the lift door, radiator with green pipes
      const E = 'e'; bar(g, R, E, -5.7, -4.93, 0, 2.94, M.white()); bar(g, R, E, -3.77, -3, 0, 2.94, M.white()); bar(g, R, E, -4.93, -3.77, 2.13, 2.94, M.white()); radiator(g, bx, R, N, 63.35, 1.5, 0.72, { pipes: 1, green: true });
      clock(g, X(48.9), 1.2, true); clock(g, X(31.2), 1.2, true); speaker(g, R, S, 47.1, 0.12); speaker(g, R, N, 34.54, 0.07);
      strip(g, X(23.32), R.d - 0.05, X(26), R.d + 0.04); strip(g, X(36.62), 0, X(36.7), R.d); K.box(g, 1.1, 0.002, 0.7, 1.9 - 1.2, 0.0006, 1.75, K.mat('#aab0b2', { rough: 0.4 })); K.box(g, 0.95, 0.002, 0.95, 0.52, 0.0006, 0.55, K.mat('#d8cfb8', { rough: 0.4 }));
      arrows(g, X(27.6), 1.35, 'x'); arrows(g, X(41), 1.3, 'x'); hatch(g, R, X(31.2), 1.75, 1, 90); hatch(g, R, X(35.2), 1.5, 0, 90); hatch(g, R, X(52), 1.45, 2, 270); hatch(g, R, X(60.4), 1.45, 0, 270);
    }, bx);
    bench(R, 'n', 41.05, 2.4); bench(R, 'n', 50.85, 2.4); bench(R, 'n', 53.0, 1.2); bench(R, 's', 59, 2.4); bench(R, 's', 61.0, 1.2);
    pins(R, 'n', 0.018, [[29.92, 1.56, 5], [29.92, 1.14, 3], [30.25, 1.45, 3], [30.53, 1.4, 1], [30.3, 1.04, 5], [30.62, 1.0, 1], [31.1, 1.0, 4], [33.7, 1.2, 1], [33.98, 1.45, 2], [34.12, 1.0, 4]]); poster(R, 'n', 31.32, 1.62, 0.46, 0.66, 6, { off: 0.035 });
    poster(R, 'n', 44.01, 1.42, 0.92, 1.62, meterPoster, { big: true, off: 0.022 }); poster(R, 'n', 54.17, 1.45, 0.86, 1.5, ohmPoster, { big: true, off: 0.022 }); poster(R, 's', 48.6, 1.55, 0.42, 0.6, 14, { off: 0.012 }); poster(R, 's', 60.2, 1.55, 0.5, 0.7, 7, { off: 0.012 });
    letterBox(R, 'n', 31.42, 0.68); whiteboard(R, 'n', 51.75, 0.95, 1.9, 1.05); fountain(R, 's', 35.3);
    loose(R, 'school_bag', 'backpack', X(42.75), 0.002, 0.3, 20);
  });

  /* ================================ SOUTH WING ================================ */
  SC.fill('G-SW', (R) => {
    const bx = [], Z = (z) => z - R.z0;
    scene(R, (g) => {
      const w = M.wood(), k = M.black(), wh = M.white(), W = 'w', E = 'e'; tracks(g, R, [24.4, 30.6, 34.6, 41.6, 43.9, 51.3, 53.7, 60.9, 63.1, 69.9]);
      // north end: orange wall, two grey pipes, bench above a radiator (297)
      orangeWall(g, R, 'n', 26.02, 28.6); pipes(g, R, 'n', 26.5, K.mat('#b4b4ae', { rough: 0.45 }), 2); radiator(g, bx, R, 'n', 27.85, 1.3, 0.3, { y: 0.08 });
      // west wall by the stairs: orange, radiator, pipes, sign with room numbers (49)
      orangeWall(g, R, W, 25.32, 30.1); radiator(g, bx, R, W, 27.6, 1.9, 0.78, { pipes: 1 }); label(g, R, W, 25.95, 1.72, 0.62, 0.22, 'r2', roomsSign('266 267 268', '264 263 262', false)); bar(g, R, W, 30.1, 30.3, 0, 2.94, k, 0.03); bar(g, R, W, 30.3, 31.2, 2.12, 2.94, k, 0.02); bar(g, R, W, 31.2, 31.65, 0, 2.94, wh); bar(g, R, W, 31.65, 32.55, 2.12, 2.94, k, 0.02); bar(g, R, W, 32.55, 32.7, 0, 2.94, k, 0.03);
      bar(g, R, W, 32.7, 33.6, 0.1, 2.94, w, 0.02); bar(g, R, W, 32.7, 33.6, 0, 0.1, k, 0.022); [33.15].forEach((z) => bar(g, R, W, z, z + 0.012, 0.1, 2.94, k, 0.022)); bar(g, R, W, 32.7, 33.6, 2.1, 2.112, k, 0.022); bar(g, R, W, 33.6, 35.45, 0.08, 2.94, wh); pipes(g, R, W, 33.75, M.green(), 1);
      // east wall: pilaster at the exit, brick, orange block after 259, plywood round the tool store
      post(g, bx, R, E, 24.26, 24.58, K.mat('#d9d3bd', { rough: 0.8 }), 0.07); orangeWall(g, R, E, 30.72, 31.64); bar(g, R, E, 31.64, 32.46, 0.1, 2.1, w); bar(g, R, E, 33.54, 34.6, 0.1, 2.1, w); bar(g, R, E, 31.64, 34.6, 2.13, 2.94, wh); bar(g, R, E, 32.46, 33.54, 2.12, 2.16, k, 0.03); bar(g, R, E, 31.64, 32.46, 0, 0.1, k, 0.014); bar(g, R, E, 33.54, 34.6, 0, 0.1, k, 0.014); { const q = sub(g, R, E, 31.2, 0.012); soapBox(q, 0, 1.15, 0); }
      // posts at the locker niches: white, yellow-green, green pipe (55)
      [43.84, 53.64, 63.04].forEach((z) => { post(g, bx, R, W, z, z + 0.08, wh, 0.1); post(g, bx, R, W, z + 0.08, z + 0.3, K.mat('#a9b13a', { rough: 0.7 }), 0.08); pipes(g, R, W, z + 0.36, M.green(), 1); post(g, bx, R, E, z, z + 0.14, wh, 0.08); }); [41.52, 51.0, 60.8].forEach((z) => { post(g, bx, R, W, z, z + 0.14, wh, 0.08); post(g, bx, R, E, z, z + 0.14, wh, 0.08); });
      clock(g, 1.3, Z(57.5), false); clock(g, 1.3, Z(32), false); speaker(g, R, W, 43.95, 0.1); speaker(g, R, W, 53.75, 0.1); speaker(g, R, E, 24.42, 0.07);
      strip(g, 0, Z(24.38), R.w, Z(24.46)); arrows(g, 1.35, Z(26.4), 'z'); arrows(g, 1.35, Z(46), 'z'); hatch(g, R, 1.45, Z(25.15), 2, 180); hatch(g, R, 1.25, Z(32.3), 1, 180); hatch(g, R, 1.0, Z(43.0), 0, 180); hatch(g, R, 1.0, Z(59.6), 1, 0);
      board(g, bx, R, W, 49.1, 50.5, 1.0, 1.95); board(g, bx, R, W, 65.9, 67.3, 1.0, 1.95);
    }, bx);
    { const p = at(R, 'n', 27.85, 0.27); R.put('bench_black', p[0], 0, p[1], 0, { size: [1.4, 0.45, 0.42], props: { back: false } }); }
    bench(R, 'e', 27.65, 2.4); [[38.35, 2.4], [40.35, 1.2], [47.65, 2.4], [49.65, 1.2], [57.45, 2.4], [59.45, 1.2], [67.1, 2.4]].forEach(([z, l]) => bench(R, 'e', z, l));
    pins(R, 'w', 0.018, [[49.4, 1.3, 1], [49.75, 1.45, 2], [50.15, 1.2, 4], [66.2, 1.35, 3], [66.6, 1.2, 5], [67, 1.4, 1]]);
    poster(R, 'w', 38.6, 1.55, 0.5, 0.7, 13, { off: 0.014 }); poster(R, 'w', 58.4, 1.55, 0.5, 0.7, 8, { off: 0.014 }); poster(R, 'e', 34.1, 1.55, 0.5, 0.7, 12, { off: 0.02 }); poster(R, 'w', 34.05, 1.55, 0.42, 0.6, 9, { off: 0.016 });
    const p = at(R, 'e', 31.2, 0.012), o = new THREE.Group(); R.fixture({ name: 'Hand sanitiser', x: p[0], y: 1.1, z: p[1], rot: 270, obj: o, solid: false, pick: [0.16, 0.32, 0.14, 0, 0, 0.07], tip: 'E: press', use() { drip(R, o, 0, 0.05, 0.08); SC.say('Cold! And it smells like a hospital.'); } });
    loose(R, 'school_bag', 'backpack', R.w - 0.3, 0.002, Z(35.2), 260);
  });

  /* ================================ EAST CORRIDOR ================================ */
  SC.fill('G-CE', (R) => {
    const bx = [], Z = (z) => z;
    scene(R, (g) => {
      tracks(g, R, [0.1, 11.6, 22.4]); bar(g, R, 'w', 21.35, 22.49, 0.08, 2.0, M.blue()); strip(g, 0, 22.42, R.w, 22.5); arrows(g, 1.5, Z(3.4), 'z'); arrows(g, 1.5, Z(16.6), 'z');
      // coloured fields beside the staff room door (44), pipes with a hand gel dispenser near 253 (301)
      bar(g, R, 'e', 13.12, 13.4, 0.1, 1.72, K.mat('#8f8b84', { rough: 0.6 })); bar(g, R, 'e', 13.12, 13.4, 1.72, 2.12, K.mat('#3f8fc4', { rough: 0.6 })); pipes(g, R, 'e', 15.0, M.green(), 1); { const q = sub(g, R, 'e', 15.5, 0); soapBox(q, 0, 1.15, 0); }
      clock(g, 1.5, 9.2, false); speaker(g, R, 'w', 11.45); speaker(g, R, 'e', 19.4);
    }, bx);
    [15.7, 18.15, 20.6].forEach((z) => bench(R, 'w', z, 2.4, true));
    pins(R, 'e', 0, [[15.68, 1.15, 1]]); poster(R, 'e', 19.4, 1.47, 0.5, 0.7, 14, { off: 0.012 });
    const o = new THREE.Group(); R.fixture({ name: 'Hand sanitiser', x: R.w, y: 1.1, z: 15.5, rot: 270, obj: o, solid: false, pick: [0.16, 0.32, 0.14, 0, 0, 0.07], tip: 'E: press', use() { drip(R, o, 0, 0.05, 0.08); SC.say('Squeaky clean.'); } });
  });

  /* ================================ SOUTH CORRIDOR ================================ */
  SC.fill('G-CS', (R) => {
    const bx = [];
    scene(R, (g) => {
      tracks(g, R, [0.1, 8.2, 11.7, 18.6, 25.9]); bar(g, R, 'n', 21.6, 22.99, 0.08, 2.0, M.blue()); strip(g, 0.03, 0, 0.11, R.d); strip(g, 25.9, 0.1, 25.98, R.d);
      arrows(g, 24.4, 2.05, 'z'); arrows(g, 13.6, 1.45, 'x'); arrows(g, 3.3, 1.45, 'x'); clock(g, 7.2, 1.45, true); clock(g, 21.2, 1.45, true); speaker(g, R, 'n', 8.9); speaker(g, R, 'n', 16.1); squares(g, R, 's', 9.4);
      // plain plaster with the star door between the stairs and 274 (62, 64)
      bar(g, R, 's', 19.15, 20.2, 0, 2.98, M.white()); bar(g, R, 's', 21.2, 22.95, 0, 2.98, M.white()); bar(g, R, 's', 20.2, 21.2, 2.12, 2.98, M.white());
    }, bx);
    [1.7, 4.15, 6.6, 9.05].forEach((x) => bench(R, 'n', x, 2.4, true)); [12.45, 14.9, 19.6, 22.05].forEach((x) => bench(R, 'n', x, 2.4, true));
    pins(R, 'n', 0, [[4.8, 1.3, 1], [5.15, 1.36, 4]]); poster(R, 's', 22.1, 1.55, 0.5, 0.7, 10, { off: 0.018 }); poster(R, 's', 8.45, 1.6, 0.42, 0.6, 14, { off: 0.012 });
    loose(R, 'football', 'ball_small', 10.75, 0.003, 0.45, 0); loose(R, 'school_bag', 'backpack', 16.25, 0.002, 0.3, 10);
  });

  /* ================================ WEST CORRIDOR ================================ */
  SC.fill('G-CW', (R) => {
    const bx = [], C = 0.24, rack = 11.95;
    scene(R, (g) => {
      tracks(g, R, [0.1, 8, 10.95, 15.4, 22.9, 28.3]); squares(g, R, 'w', 18.4); squares(g, R, 'w', 7.1);
      orangeWall(g, R, 'w', 15.36, 16.6); pipes(g, R, 'w', 15.46, M.green(), 1); arrows(g, 1.5, 8.6, 'z'); arrows(g, 1.5, 24.4, 'z'); clock(g, 1.5, 13.4, false); clock(g, 1.5, 3.2, false); speaker(g, R, 'e', 13.05); speaker(g, R, 'w', 8);
      // tilted shelves with brochures (75)
      { const q = sub(g, R, 'e', rack, 0.01), m = K.mat('#c9cac8', { rough: 0.5 }), sh = 0.36; K.box(q, 1.2, 1.95, 0.02, 0, 0, 0.012, m); [-0.59, 0.59].forEach((x) => K.box(q, 0.02, 1.95, sh, x, 0, sh / 2, m)); K.box(q, 1.2, 0.02, sh, 0, 1.93, sh / 2, m); K.box(q, 1.16, 0.1, sh - 0.04, 0, 0, sh / 2, m); for (let i = 0; i < 5; i++) { const y = 0.12 + i * 0.36; K.box(q, 1.16, 0.015, sh - 0.02, 0, y, sh / 2, m); K.box(q, 1.16, 0.05, 0.012, 0, y, sh - 0.012, m); } bx.push(wallBox(R, 'e', rack - 0.6, rack + 0.6, 0, 1.95, 0.02), wallBox(R, 'e', rack - 0.6, rack - 0.58, 0, 1.95, 0.36), wallBox(R, 'e', rack + 0.58, rack + 0.6, 0, 1.95, 0.36), wallBox(R, 'e', rack - 0.6, rack + 0.6, 0, 0.12, 0.36)); }
      // two standing pin boards at the edge of the dining hall (75)
      { const m = K.mat('#aeb4b6', { rough: 0.35, metal: 0.6 }), x = R.w - 0.2, a = 8.75, b = 10.95, c = (a + b) / 2; [[a + 0.03, c - 0.01], [c + 0.01, b - 0.03]].forEach(([p, q]) => K.box(g, 0.03, 1.2, q - p, x, 0.75, (p + q) / 2, M.white())); [a + 0.02, c, b - 0.02].forEach((z) => { K.box(g, 0.035, 1.98, 0.035, x, 0.02, z, m); K.box(g, 0.42, 0.03, 0.045, x, 0, z, m); }); [0.73, 1.94].forEach((y) => K.box(g, 0.035, 0.025, b - a, x, y, c, m)); bx.push([x - 0.02, 0.72, a, x + 0.02, 1.98, b]); }
    }, bx);
    [13.95, 16.4, 18.85, 21.3].forEach((z) => bench(R, 'e', z, 2.4, true));
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { if (i === 0 && j > 1) continue; const p = at(R, 'e', rack - 0.42 + j * 0.28, 0.23); R.put('brochure', p[0], 0.137 + i * 0.36, p[1], 270, { props: { v: 6 + (i * 2 + (j >> 1)) % 4 } }); }
    const stand = (z, y, w, h, v) => poster(R, 'e', z, y, w, h, v, { off: 0.225 }); stand(9.3, 1.42, 0.6, 0.86, 2); stand(10.4, 1.42, 0.6, 0.86, 10);
    pins(R, 'e', 0.216, [[9.72, 1.5, 3], [9.72, 1.08, 4]]); poster(R, 'w', 5.4, 1.5, 0.5, 0.7, 13, { off: 0.012 }); loose(R, 'school_bag', 'backpack', R.w - 0.3, 0.002, 22.75, 280);
  });

  /* ================================ NORTH CORRIDOR (x 2 to 9) ================================ */
  SC.fill('G-CN', (R) => {
    const bx = [], X = (x) => x - R.x0;
    scene(R, (g) => {
      tracks(g, R, [2.1, 8.7, 23.1]); clock(g, X(6.2), 1.45, true); arrows(g, X(7.4), 1.5, 'x'); arrows(g, X(24.6), 1.5, 'z'); strip(g, X(2.2), R.d - 0.09, X(20.8), R.d - 0.01); strip(g, X(23), R.d - 0.09, X(26), R.d - 0.01); speaker(g, R, 'n', 8.3);
      const f = M.black(), c = K.mat('#33373b', { rough: 0.9 }); [[15.1, 16.15], [16.3, 17.35]].forEach(([a, b]) => board(g, bx, R, 'n', a, b, 0.95, 2.05, null, c)); [[2.5, 3.9], [4.1, 5.5], [5.7, 7.1]].forEach(([a, b]) => board(g, bx, R, 'n', a, b, 1.05, 1.9, f, c));
    }, bx);
    pins(R, 'n', 0.018, [[15.35, 1.55, 2], [15.75, 1.3, 4], [16.6, 1.5, 1], [17.05, 1.25, 5], [2.8, 1.3, 1], [3.2, 1.2, 2], [3.6, 1.32, 3], [4.45, 1.25, 5], [4.85, 1.4, 1], [6.0, 1.3, 3], [6.4, 1.2, 4]]); poster(R, 'n', 5.22, 1.48, 0.42, 0.6, 9, { off: 0.036 }); poster(R, 'n', 6.8, 1.48, 0.42, 0.6, 12, { off: 0.036 });
  });

  /* ================================ SOUTH-WEST CORRIDOR AND LINK (invented) ================================ */
  SC.fill('G-CSW', (R) => {
    const bx = [];
    scene(R, (g) => { tracks(g, R, [-7.5, -3.1]); arrows(g, 5.2, 1.1, 'x'); clock(g, 1.9, 1.1, true); radiator(g, bx, R, 'n', -5.1, 1.6, 0.6, {}); board(g, bx, R, 's', -4.4, -3.3, 1.0, 1.9); squares(g, R, 's', -7.2); }, bx);
    pins(R, 's', 0.018, [[-4.15, 1.35, 1], [-3.8, 1.2, 2], [-3.5, 1.4, 4]]); poster(R, 'n', -5.1, 1.55, 0.5, 0.7, 7);
  });
  SC.fill('G-MIC', (R) => {
    const bx = [];
    scene(R, (g) => { tracks(g, R, [30.6, 33.4, 36.2]); arrows(g, 1.3, 5.2, 'z'); clock(g, 1.3, 7, false); radiator(g, bx, R, 'w', 34.2, 1.8, 0.6, { pipes: 1 }); board(g, bx, R, 'e', 31, 32.6, 1.0, 1.95); hatch(g, R, 1.1, 3.1, 2, 180); }, bx);
    bench(R, 'e', 36.5, 2.2); pins(R, 'e', 0.018, [[31.3, 1.3, 3], [31.7, 1.42, 5], [32.2, 1.2, 4]]); poster(R, 'w', 32, 1.55, 0.5, 0.7, 8); poster(R, 'w', 36.1, 1.55, 0.5, 0.7, 13);
  });
})();
