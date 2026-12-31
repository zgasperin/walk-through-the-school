/* Fire safety and hygiene in the corridors: hydrants, extinguishers, waste-sorting bins, soap, alarm boxes, exit signs, evacuation plans.
   Everything solid is drawn with one material: a texture atlas whose first row holds plain colours, so a whole corridor costs 1-2 draw calls. */
(function () {
  const SC = window.SC, K = SC.K, P = SC.plan, PI = Math.PI, DEG = PI / 180, clamp = SC.clamp;
  const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), pick1 = (l) => l[Math.floor(Math.random() * l.length)];

  /* ================= where things hang: [kind, wall n|s|w|e, world coordinate along that wall, options] ================= */
  // hyd: pipe = offset of the riser. exit on a wall: y, art. hang: [x, z, rot, art] under the ceiling, readable from both sides.
  const PLACES = {
    'G-CE': [['hyd', 'e', 14.83, { pipe: 0.42 }], ['ext', 'e', 15.36], ['soap', 'e', 15.6], ['aid', 'w', 15.2], ['plan', 'w', 16.5]],
    'G-CN': [['hyd', 'n', 8.25, { pipe: -0.42 }], ['ext', 'w', -1.1], ['alarm', 'n', 22.2], ['hang', -1.4, -2.2, 0, 'exitU'], ['hang', 24.7, -1.6, 0, 'exitU']],
    'G-CW': [['ext', 'w', 16.37], ['hyd', 'w', 15.72, { pipe: 0.42 }], ['hang', -1.5, 22.6, 0, 'exitR']],
    'G-CS': [['ext', 's', 8.75], ['hyd', 's', 9.6, { pipe: -0.42 }], ['plan', 'n', 9.3], ['alarm', 'n', 11.7], ['bins', 's', 19.45, 'bgy'], ['hang', 21.6, 23.9, 90, 'exitL']],
    'G-EW': [['alarm', 'n', 26.25], ['bins', 's', 38.65, 'ygb'], ['hyd', 's', 47.8, { w: 1.1, pipe: 0.6 }], ['plan', 's', 48.85], ['exit', 'n', 24.7, { y: 2.36, art: 'exitU' }], ['hang', 45.85, -4.35, 90, 'exitR']],
    'G-SW': [['exit', 'n', 27.9, { y: 2.2, art: 'exitR' }], ['hyd', 'w', 44.1, { pipe: 0.4 }], ['ext', 'w', 48.8], ['plan', 'w', 47.4], ['alarm', 'e', 43.2], ['exit', 's', 27.3, { y: 2.36, art: 'exitU' }], ['exit', 'e', 23.4, { y: 2.36, art: 'exitU' }], ['hang', 27.3, 53, 0, 'exitU']],
    'G-LOB': [['bins', 'n', -3.2, 'bgy'], ['soap', 'w', -5.9], ['alarm', 'w', -9.35], ['exit', 'w', -7.8, { y: 2.36, art: 'exitU' }]],
    'G-MG': [['ext', 'e', -15.7], ['hyd', 'e', -14.3, { pipe: 0.42 }]],
    'G-MIC': [['exit', 's', -1.1, { y: 2.36, art: 'exitU' }]],
    'B-CN': [['ext', 's', 11.88], ['hyd', 's', 11.1, { pipe: 0.42 }], ['plan', 's', 10.25], ['alarm', 'n', 15.2], ['hang', 24.8, -1.5, 90, 'exitL'], ['hang', 15, -1.5, 90, 'exitR']],
    'B-CM': [['ext', 'e', 11.1]],
    'B-CS': [['hyd', 's', 12.5, { pipe: 0.42 }], ['ext', 's', 13.5], ['plan', 's', 10.4], ['hang', -1.6, 23.9, 90, 'exitU'], ['hang', 21.8, 23.9, 90, 'exitL']],
    'B-LOB': [['hang', 9.3, -5.8, 90, 'exitU']],
    'B-LNK': [['hang', 12.45, -11.5, 0, 'exitU'], ['ext', 'w', -20]],
    'F-CN': [['hyd', 'n', 1.42, { pipe: 0.42 }], ['ext', 'n', 9.15], ['soap', 'n', 22.7], ['plan', 'n', 6.75], ['hang', 24.6, -1.5, 90, 'exitL']],
    'F-CW': [['hyd', 'w', 15.75, { pipe: 0.42 }], ['bins', 'e', 0.1, 'bgy'], ['hang', -1.5, 22.6, 0, 'exitR']],
    'F-CE': [['hyd', 'e', 14.55, { pipe: -0.42 }], ['bins', 'w', 11.73, 'byg'], ['plan', 'e', 21.9]],
    'F-CS': [['bins', 's', 0.65, 'byg'], ['soap', 's', 1.55], ['hyd', 's', 11.42, { pipe: 0.4 }], ['ext', 's', 10.86], ['alarm', 'n', 11.7], ['hang', 21.6, 23.9, 90, 'exitL']],
    'F-STSE': [['exit', 'w', 25.95, { y: 2.3, art: 'exitL' }]],
    'F-EW': [['ext', 'n', 45.0], ['plan', 'n', 46.75], ['soap', 'n', 54.15], ['soap', 's', 26.65], ['alarm', 's', 29.9], ['bins', 's', 36.75, 'bgy'], ['hyd', 's', 47.62, { pipe: 0.42 }], ['hang', 33.6, -4.35, 90, 'exitR']],
    'F-SW': [['bins', 'w', 33.75, 'bgy'], ['hyd', 'w', 43.72, { pipe: 0.42 }], ['plan', 'w', 41.87], ['ext', 'e', 51.6], ['exit', 's', 27.3, { y: 2.36, art: 'exitU' }], ['hang', 27.3, 35.6, 0, 'exitU']],
    'F-ADM': [['ext', 'e', -12.5]],
  };
  const ROT = { n: 0, w: 90, s: 180, e: 270 };
  const onWall = (r, side, u) => (side === 'n' ? [u - r.x0, 0, 0] : side === 's' ? [u - r.x0, r.z1 - r.z0, 180] : side === 'w' ? [0, u - r.z0, 90] : [r.x1 - r.x0, u - r.z0, 270]);

  /* ================= atlas ================= */
  const COL = { red: '#ae171b', redl: '#d2231d', dred: '#6d1013', black: '#17181a', grey: '#606166', lgrey: '#c6c7c5', white: '#f1f1ed', blue: '#2459bd', green: '#0c7d3f', yellow: '#e4c11d', pipe: '#1f4a31', steel: '#a4a8ab', brass: '#c2953a', dot: '#2440a8', dark: '#0a0a0b', rubber: '#26272a' }, NAMES = Object.keys(COL);
  const S = 1024, ART = { H: [0, 40, 160, 160], ext: [168, 40, 160, 160], cross: [336, 40, 160, 160], glass: [504, 40, 128, 128], broken: [640, 40, 128, 128], alarm: [776, 40, 160, 160],
    exitR: [0, 210, 340, 170], exitL: [348, 210, 340, 170], exitU: [0, 390, 340, 170], extbox: [696, 210, 160, 340], tank: [864, 210, 150, 190],
    sb: [0, 570, 170, 280], sg: [178, 570, 170, 280], sy: [356, 570, 170, 280], lb: [534, 570, 220, 44], lg: [534, 622, 220, 44], ly: [534, 674, 220, 44], note: [534, 726, 90, 110], soap: [640, 726, 90, 140] };
  let AT = null, GL = null;
  function man(g, x, y, s, flip) { // running man in the drawing's own simple strokes, s = height
    g.save(); g.translate(x, y); g.scale(flip ? -s : s, s); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.arc(0.13, -0.41, 0.085, 0, 7); g.fill();
    const L = (w, ...p) => { g.lineWidth = w; g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); };
    L(0.15, [0.05, -0.22], [-0.03, 0.06]); L(0.085, [0.07, -0.25], [0.24, -0.1], [0.36, -0.18]); L(0.085, [0.02, -0.26], [-0.17, -0.2], [-0.24, -0.03]);
    L(0.1, [-0.03, 0.08], [0.17, 0.17], [0.13, 0.45]); L(0.1, [-0.05, 0.08], [-0.13, 0.28], [-0.36, 0.33]); g.restore();
  }
  function arrow(g, x, y, s, a) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#fff'; g.beginPath(); [[-0.5, -0.13], [0.05, -0.13], [0.05, -0.36], [0.5, 0], [0.05, 0.36], [0.05, 0.13], [-0.5, 0.13]].forEach(([p, q]) => g.lineTo(p * s, q * s)); g.fill(); g.restore(); }
  function drawAtlas(g) {
    g.fillStyle = '#888'; g.fillRect(0, 0, S, S); NAMES.forEach((n, i) => { g.fillStyle = COL[n]; g.fillRect(i * 32, 0, 32, 32); });
    const at = (n, f) => { const [x, y, w, h] = ART[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
    const sign = (n, bg, f) => at(n, (w, h) => { g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, w, h); g.fillStyle = bg; g.fillRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9); g.strokeStyle = '#f3f1ec'; g.lineWidth = 5; g.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8); f(w, h); });
    sign('H', '#ad1a1f', (w, h) => { g.fillStyle = '#fff'; g.fillRect(w * 0.26, h * 0.22, w * 0.15, h * 0.56); g.fillRect(w * 0.59, h * 0.22, w * 0.15, h * 0.56); g.fillRect(w * 0.3, h * 0.43, w * 0.4, h * 0.14); });
    const bottle = (x, y, s, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - 0.15 * s, y + 0.5 * s); g.lineTo(x - 0.15 * s, y - 0.12 * s); g.quadraticCurveTo(x - 0.15 * s, y - 0.28 * s, x, y - 0.28 * s); g.quadraticCurveTo(x + 0.15 * s, y - 0.28 * s, x + 0.15 * s, y - 0.12 * s); g.lineTo(x + 0.15 * s, y + 0.5 * s); g.fill(); g.fillRect(x - 0.05 * s, y - 0.4 * s, 0.1 * s, 0.14 * s); g.fillRect(x - 0.05 * s, y - 0.42 * s, 0.24 * s, 0.06 * s); g.strokeStyle = c; g.lineWidth = 0.05 * s; g.beginPath(); g.moveTo(x - 0.02 * s, y - 0.37 * s); g.quadraticCurveTo(x - 0.27 * s, y - 0.36 * s, x - 0.27 * s, y + 0.02 * s); g.stroke(); };
    sign('ext', '#ad1a1f', (w, h) => bottle(w * 0.52, h * 0.5, w * 0.62, '#fff'));
    sign('cross', '#0b8a4a', (w, h) => { g.fillStyle = '#fff'; g.fillRect(w * 0.4, h * 0.2, w * 0.2, h * 0.6); g.fillRect(w * 0.2, h * 0.4, w * 0.6, h * 0.2); });
    const glass = (n, bad) => at(n, (w, h) => { g.fillStyle = bad ? '#3a3b3c' : '#efeee9'; g.fillRect(0, 0, w, h); g.fillStyle = bad ? '#c0201f' : '#26272a'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.2, 0, 7); g.fill(); if (!bad) { g.fillStyle = '#26272a'; g.beginPath(); [[-0.4, 0], [-0.28, -0.1], [-0.28, 0.1]].forEach(([a, b]) => g.lineTo(w * (0.5 + a), h * (0.5 + b))); g.fill(); g.beginPath(); [[0.4, 0], [0.28, -0.1], [0.28, 0.1]].forEach(([a, b]) => g.lineTo(w * (0.5 + a), h * (0.5 + b))); g.fill(); } else { g.strokeStyle = '#e8f0f2'; g.lineWidth = 2.5; for (let i = 0; i < 11; i++) { const a = i * 0.57, r = w * (0.3 + 0.35 * ((i * 7) % 5) / 5); g.beginPath(); g.moveTo(w * 0.48, h * 0.52); g.lineTo(w * 0.48 + Math.cos(a) * r * 0.5, h * 0.52 + Math.sin(a + 0.2) * r * 0.5); g.lineTo(w * 0.48 + Math.cos(a) * r, h * 0.52 + Math.sin(a) * r); g.stroke(); } } });
    glass('glass', false); glass('broken', true);
    at('alarm', (w, h) => { g.fillStyle = '#b8181b'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('POŽAR', w / 2, 24); g.fillText('ALARM', w / 2, h - 10); g.fillStyle = '#7f0f12'; g.fillRect(w * 0.2, h * 0.2, w * 0.6, h * 0.6); });
    const ex = (n, f) => at(n, (w, h) => { g.fillStyle = '#078a4c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#eafff2'; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12); f(w, h); });
    const gate = (x, y, w, h) => { g.fillStyle = '#fff'; g.fillRect(x, y, w, h); g.fillStyle = '#078a4c'; g.fillRect(x + 6, y + 6, w - 12, h - 6); };
    ex('exitR', (w, h) => { gate(w * 0.36, h * 0.18, w * 0.2, h * 0.66); man(g, w * 0.27, h * 0.52, h * 0.66, false); arrow(g, w * 0.77, h * 0.5, w * 0.28, 0); });
    ex('exitL', (w, h) => { gate(w * 0.44, h * 0.18, w * 0.2, h * 0.66); man(g, w * 0.73, h * 0.52, h * 0.66, true); arrow(g, w * 0.23, h * 0.5, w * 0.28, PI); });
    ex('exitU', (w, h) => { gate(w * 0.36, h * 0.18, w * 0.2, h * 0.66); man(g, w * 0.27, h * 0.52, h * 0.66, false); arrow(g, w * 0.78, h * 0.5, w * 0.27, -PI / 2); });
    at('extbox', (w, h) => { g.fillStyle = '#d2231d'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,140,110,.55)'; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18); g.fillStyle = '#191b1d'; g.fillRect(w * 0.36, h * 0.3, w * 0.28, h * 0.52); g.fillStyle = '#7f1a1a'; g.fillRect(w * 0.41, h * 0.42, w * 0.18, h * 0.4); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(w * 0.43, h * 0.32, w * 0.04, h * 0.48); bottle(w * 0.42, h * 0.19, w * 0.28, '#fff'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * 0.6, h * 0.24); g.quadraticCurveTo(w * 0.54, h * 0.18, w * 0.63, h * 0.12); g.quadraticCurveTo(w * 0.62, h * 0.17, w * 0.68, h * 0.17); g.quadraticCurveTo(w * 0.74, h * 0.22, w * 0.6, h * 0.24); g.fill(); });
    at('tank', (w, h) => { g.fillStyle = '#f3efe4'; g.fillRect(0, 0, w, h); g.fillStyle = '#c21c1c'; g.fillRect(0, 0, w, h * 0.2); g.fillStyle = '#fff'; g.font = 'bold 24px Arial'; g.textAlign = 'center'; g.fillText('GASILNIK', w / 2, h * 0.145); g.fillStyle = '#222'; g.font = 'bold 34px Arial'; g.fillText('9 kg', w / 2, h * 0.42); ['#c21c1c', '#2459bd', '#e0b81c'].forEach((c, i) => { g.fillStyle = c; g.fillRect(w * (0.12 + i * 0.27), h * 0.52, w * 0.22, h * 0.18); }); g.fillStyle = '#999'; for (let i = 0; i < 4; i++) g.fillRect(w * 0.12, h * (0.77 + i * 0.05), w * (0.76 - (i % 2) * 0.2), 4); });
    [['sb', '#2459bd', '#fff'], ['sg', '#176b3a', '#fff'], ['sy', '#e2c43a', '#fff']].forEach(([n, c, t], k) => at(n, (w, h) => { g.fillStyle = '#eee'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(5, 5, w - 10, h - 10); g.fillStyle = t; g.globalAlpha = 0.85; for (let i = 0; i < 13; i++) g.fillRect(24, 24 + i * 12, 50 + ((i * 37 + k * 19) % 60), 5); g.globalAlpha = 1; g.strokeStyle = t; g.lineWidth = 5; g.beginPath(); g.arc(w / 2, h - 52, 30, 0, 7); g.stroke(); for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3 - PI / 2; g.save(); g.translate(w / 2 + Math.cos(a) * 14, h - 52 + Math.sin(a) * 14); g.rotate(a + PI / 2); g.fillStyle = t; g.beginPath(); g.moveTo(-10, 6); g.lineTo(5, 6); g.lineTo(5, 12); g.lineTo(14, 1); g.lineTo(5, -9); g.lineTo(5, -3); g.lineTo(-10, -3); g.fill(); g.restore(); } }));
    [['lb', 'PAPIR'], ['lg', 'KOMUNALNI ODPADKI'], ['ly', 'EMBALAŽA']].forEach(([n, t]) => at(n, (w, h) => { g.fillStyle = '#eceeed'; g.fillRect(0, 0, w, h); g.strokeStyle = '#555'; g.lineWidth = 2; g.strokeRect(2, 2, w - 4, h - 4); g.fillStyle = '#333'; g.textAlign = 'center'; g.font = (t.length > 10 ? '19' : '27') + 'px Arial'; g.fillText(t, w / 2, h * 0.68, w - 12); }));
    at('note', (w, h) => { g.fillStyle = '#eceae4'; g.fillRect(0, 0, w, h); g.fillStyle = '#9a9a96'; for (let i = 0; i < 8; i++) g.fillRect(10, 12 + i * 12, 34 + (i * 29) % 36, 4); });
    at('soap', (w, h) => { g.fillStyle = '#f4f5f4'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f9fc4'; g.fillRect(w * 0.24, h * 0.32, w * 0.52, h * 0.2); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2, h * 0.34); g.quadraticCurveTo(w * 0.62, h * 0.46, w / 2, h * 0.49); g.quadraticCurveTo(w * 0.38, h * 0.46, w / 2, h * 0.34); g.fill(); g.fillStyle = '#50565c'; g.beginPath(); g.ellipse(w / 2, h * 0.72, w * 0.13, h * 0.12, 0, 0, 7); g.fill(); });
  }
  function atlas() {
    if (AT) return AT; const t = K.canvasTex('safety:atlas', S, S, drawAtlas); t.anisotropy = 8;
    GL = K.mat('#ffffff', { map: t, rough: 0.5, emissive: '#ffffff', glow: 0.8 }); GL.emissiveMap = t; return (AT = window.RE.sfShare(K.mat('#ffffff', { map: t, rough: 0.45 })));
  }
  // C('red') = placeholder material for a plain colour; art() = printed panel facing +z; fuse() turns a group of these into one mesh
  const SF = { red: 'powder', redl: 'gloss', dred: 'powder', black: 'plastic', grey: 'plastic', lgrey: 'powder', white: 'plastic', blue: 'plastic', green: 'plastic', yellow: 'plastic', pipe: 'powder', steel: 'brushed', brass: 'brushed', rubber: 'rubber' }; // surface pattern of each plain colour
  const cm = {}, C = (n) => { if (!cm[n]) { cm[n] = new THREE.MeshBasicMaterial(); cm[n].userData.sfName = SF[n]; const i = NAMES.indexOf(n); cm[n].userData.uv = [(i * 32 + 16) / S, 1 - 16 / S]; } return cm[n]; };
  const plane = () => K.geo('safety:plane', () => new THREE.PlaneGeometry(1, 1)), paper = new THREE.MeshBasicMaterial();
  function art(g, name, w, h, x, y, z, rot) { const m = new THREE.Mesh(plane(), paper); m.position.set(x, y, z); m.scale.set(w, h, 1); if (rot) m.rotation.set(rot[0], rot[1], rot[2]); m.userData.art = ART[name]; g.add(m); return m; }
  function fuse(g, glow) {
    atlas(); g.updateMatrixWorld(true); const p = [], n = [], u = [], sf = [], ix = [], v = V(), nm = new THREE.Matrix3(), inv = g.matrixWorld.clone().invert(), M = new THREE.Matrix4();
    g.traverse((o) => {
      if (!o.isMesh) return; const e = o.geometry, a = e.attributes, b = p.length / 3, q = o.userData.art, c = o.material.userData.uv || [0, 0]; M.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(M);
      for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(M); p.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); n.push(v.x, v.y, v.z); if (q) u.push((q[0] + 1 + a.uv.getX(i) * (q[2] - 2)) / S, 1 - (q[1] + 1 + (1 - a.uv.getY(i)) * (q[3] - 2)) / S); else u.push(c[0], c[1]); }
      if (AT.userData.surf != null) { const t = new THREE.Mesh(e, o.material); t.position.copy(o.position); t.quaternion.copy(o.quaternion); t.scale.copy(o.scale); window.RE.sfPart(t, q ? null : o.material.userData.sfName); const w = t.geometry.attributes.sfU.array; for (let i = 0; i < w.length; i++) sf.push(w[i]); }
      const k = e.index ? e.index.count : a.position.count; for (let i = 0; i < k; i++) ix.push(b + (e.index ? e.index.getX(i) : i));
    });
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); e.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); e.setIndex(ix);
    if (sf.length) e.setAttribute('sfU', new THREE.Float32BufferAttribute(sf, 3));
    return new THREE.Mesh(e, glow ? GL : AT);
  }
  const cache = new Map(), model = (key, make) => { let m = cache.get(key); if (!m) { const g = new THREE.Group(); make(g); m = fuse(g); cache.set(key, m); } return new THREE.Mesh(m.geometry, AT); }; // same shape, own mesh
  const sub = (g, x, y, z, rot) => { const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = rot * DEG; g.add(q); return q; };
  // box whose eight corners are moved by f(x, y, z in -0.5..0.5) -> [x, y, z]
  function warp(g, key, f, m) { const e = K.geo('safety:' + key, () => { const b = new THREE.BoxGeometry(1, 1, 1), a = b.attributes.position; for (let i = 0; i < a.count; i++) a.setXYZ(i, ...f(a.getX(i), a.getY(i), a.getZ(i))); b.computeVertexNormals(); return b; }), o = new THREE.Mesh(e, m); g.add(o); return o; }
  const world = (f, x, y, z) => { const a = f.rot * DEG, c = Math.cos(a), s = Math.sin(a); return [f.x + x * c + z * s, f.y + y, f.z - x * s + z * c]; };
  const camDir = () => V(0, 0, -1).applyQuaternion(SC.camera.quaternion);

  /* ================= particles: one pool for water, foam and bubbles ================= */
  const MAX = 160, parts = []; let pool = null, aC, aK, pOff = null, nextP = 0; const m4 = new THREE.Matrix4();
  function makePool() {
    const e = new THREE.PlaneGeometry(1, 1); e.setAttribute('aC', (aC = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4))); e.setAttribute('aK', (aK = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1)));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 aC; attribute float aK; varying vec4 vC; varying float vK; varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; vC = aC; vK = aK; vec4 q = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); q.xy += position.xy * length(instanceMatrix[0].xyz); gl_Position = projectionMatrix * q; }',
      fragmentShader: 'varying vec4 vC; varying float vK; varying vec2 vU; void main() { float r = length(vU); if (r > 1.0) discard; float hi = 1.0 - smoothstep(0.0, 0.3, length(vU - vec2(-0.35, 0.4))); vec3 c = vC.rgb; float a; if (vK < 0.5) a = 1.0 - smoothstep(0.15, 1.0, r); else if (vK < 1.5) { a = 1.0 - smoothstep(0.55, 1.0, r); c += hi * 0.5; } else { a = 0.14 + 0.8 * smoothstep(0.66, 0.88, r) * (1.0 - smoothstep(0.92, 1.0, r)) + hi * 0.8; } gl_FragColor = vec4(c, a * vC.a); }' });
    pool = new THREE.InstancedMesh(e, m, MAX); pool.frustumCulled = false; pool.matrixAutoUpdate = false; pool.renderOrder = 5; pool.visible = false; SC.scene.add(pool); for (let i = 0; i < MAX; i++) parts.push({ on: false });
  }
  // kind: water | foam | bubble. far = how far it may fly before it meets a wall
  function emit(kind, x, y, z, vx, vy, vz, o) {
    if (!pool) makePool(); let p = null; for (let i = 0; i < MAX && !p; i++) { const q = parts[(nextP + i) % MAX]; if (!q.on) { p = q; nextP = (nextP + i + 1) % MAX; } } if (!p) { p = parts[nextP]; nextP = (nextP + 1) % MAX; }
    const g = pl().room, dim = g && g.lit === false ? 0.45 : 1; Object.assign(p, { on: true, kind, x, y, z, vx, vy, vz, t: 0, life: 1, size: 0.05, grow: 0, far: 99, gone: 0, dim, tone: 1, seed: Math.random() * 9, floor: kind === 'bubble' ? -99 : SC.floorAt(x, z, y, 0.1) }, o);
    if (!pOff) { pool.visible = true; pOff = SC.tick(step); } return p;
  }
  const pl = () => SC.player;
  function step(dt) {
    let n = 0; const C3 = { water: [0.72, 0.86, 0.97, 0.75, 1], foam: [0.95, 0.96, 0.97, 0.5, 0], bubble: [0.9, 0.95, 1, 0.9, 2] };
    for (const p of parts) {
      if (!p.on) continue; p.t += dt; if (p.t >= p.life) { p.on = false; continue; }
      if (p.kind === 'water') p.vy -= 9.8 * dt; else if (p.kind === 'foam') { const k = Math.exp(-2.6 * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k + 0.05 * dt; } else { p.vx += Math.sin(SC.time * 2 + p.seed) * 0.12 * dt; p.vz += Math.cos(SC.time * 1.7 + p.seed) * 0.12 * dt; p.vy += (0.12 - p.vy) * dt; }
      const d = Math.hypot(p.vx, p.vz) * dt; p.gone += d; if (p.gone > p.far) { if (p.kind === 'water') splash(p); p.vx *= -0.15; p.vz *= -0.15; p.far = 99; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const r = p.size + p.grow * Math.min(1, p.t * 1.4);
      if (p.y < p.floor + r * 0.3) { p.y = p.floor + r * 0.3; if (p.kind === 'water' && !p.wet) splash(p); else p.vy = Math.max(0, p.vy); }
      const c = C3[p.kind], k = p.t / p.life, a = c[3] * (p.kind === 'foam' ? Math.min(1, p.t * 8) * (1 - k) * (p.thick || 1) : p.kind === 'water' ? 1 - k * k : k > 0.94 ? 0 : 1);
      m4.makeScale(r, r, r).setPosition(p.x, p.y, p.z); pool.setMatrixAt(n, m4); aC.setXYZW(n, c[0] * p.dim * p.tone, c[1] * p.dim * p.tone, c[2] * p.dim * p.tone, a); aK.setX(n, c[4]); n++;
    }
    pool.count = n; pool.instanceMatrix.needsUpdate = aC.needsUpdate = aK.needsUpdate = true; if (!n) { pool.visible = false; pOff(); pOff = null; }
  }
  function splash(p) { p.wet = true; p.vx = (Math.random() - 0.5) * 1.6; p.vz = (Math.random() - 0.5) * 1.6; p.vy = 0.6 + Math.random() * 0.9; p.t = 0; p.life = 0.3; p.size *= 0.7; p.far = 99; }
  // Push light things that stand in the jet
  function blow(o, d, range, F, dt) {
    if (SC.fire) SC.fire.douse(o, d, range, dt);
    const got = new Set(), push = (r) => {
      if (!r || got.has(r) || r.kind !== 'thing' || r.fixed || r.gone || r === SC.held || !r.b || r.mass > 7) return; got.add(r);
      const b = r.b.position, x = b.x - o.x, y = b.y - o.y, z = b.z - o.z, a = x * d.x + y * d.y + z * d.z; if (a < 0.15 || a > range) return; if (Math.sqrt(Math.max(0, x * x + y * y + z * z - a * a)) > 0.22 + 0.14 * a + Math.max(r.size.w, r.size.h) * 0.5) return;
      const v = r.b.velocity; if (v.x * d.x + v.y * d.y + v.z * d.z > 6) return; const k = F * dt / (0.25 + r.mass); r.b.wakeUp(); r.b.velocity.set(v.x + d.x * k, v.y + d.y * k + k * 0.22, v.z + d.z * k); r.b.angularVelocity.x += (Math.random() - 0.5) * k * 2; r.b.angularVelocity.z += (Math.random() - 0.5) * k * 2;
    };
    for (let s = 0.4; s < range; s += 1) SC.near(o.x + d.x * s, o.z + d.z * s, 1, (c) => push(c.ref)); SC.looseThings.forEach(push);
  }
  const reach = (o, d, far) => { const h = SC.pick(far, o, d); return h ? h.t : far; };

  /* ================= shared types ================= */
  const LIDS = { b: 'blue', g: 'green', y: 'yellow' }, LH = 0.72, LD = 0.36; // lid: bottom height, depth
  function lid(g, k, w) { // origin at the back bottom edge of the lid, front towards +z
    const m = C(LIDS[k]), t = (z) => 0.27 - 0.17 * z / LD, a = Math.atan2(0.17, LD); warp(g, 'lid' + w.toFixed(3), (x, y, z) => [x * w, y > 0 ? t((z + 0.5) * LD) : 0, (z + 0.5) * LD], m);
    const q = new THREE.Group(); q.position.set(0, t(LD * 0.45), LD * 0.45); q.rotation.x = a; g.add(q);
    if (k === 'b') K.box(q, 0.028, 0.006, 0.24, 0, 0, 0, C('dark'), { rot: [0, 0.62, 0] }); else if (k === 'g') K.cyl(q, 0.082, 0.006, 0, 0.003, 0, C('dark'), { seg: 20 }); else K.box(q, 0.16, 0.006, 0.15, 0, 0, 0, C('dark'));
    art(g, 'l' + k, w * 0.8, 0.048, 0, 0.05, LD + 0.002);
  }
  const binX = (w, i) => (i - 1) * w * 0.317;
  SC.type('bin_trio', {
    label: 'Waste sorting bins', size: [0.9, 1.0, 0.4], colors: { main: '#606166' }, props: { order: 'bgy' }, fixed: true, mass: 14,
    shapes: (it, w, h, d) => [[w, h * 0.86, d * 0.92, 0, 0, 0], [w, h * 0.09, d * 0.4, 0, h * 0.86, -d * 0.24]],
    build(g, w, h, d, Sm, p) {
      const o = new THREE.Group(), n = p.order || 'bgy', bw = w * 0.305; K.box(o, w, 0.02, d, 0, 0, 0, C('grey')); K.box(o, w, 0.075, 0.014, 0, 0, d / 2 - 0.007, C('grey')); K.box(o, w, 0.075, 0.014, 0, 0, -d / 2 + 0.007, C('grey')); [-1, 1].forEach((s) => K.box(o, 0.014, 0.1, d, s * (w / 2 - 0.007), 0, 0, C('grey')));
      for (let i = 0; i < 3; i++) {
        const q = sub(o, binX(w, i), 0, 0, 0), k = n[i]; warp(q, 'body', (x, y, z) => [x * (y > 0 ? 0.265 : 0.215), y > 0 ? LH : 0.02, z * (y > 0 ? 0.33 : 0.26)], C('grey')); if (k !== 'b') K.box(q, 0.272, 0.05, 0.337, 0, LH - 0.045, 0, C('black'));
        art(q, 's' + k, 0.17, 0.3, 0, 0.36, 0.1488, [-0.05, 0, 0]); lid(sub(q, 0, LH, -LD / 2, 0), k, bw * 0.97);
      }
      g.add(fuse(o));
    },
    tip: 'E: what is in there?', use: (rec, a) => spit(rec, a), hit: (rec, v, other) => swallow(rec, other),
  });
  const WASTE = [[/paper|notebook|textbook|book|folder|carton|card|poster|binder|sketch|plane/, 'paper', 'b'], [/bottle|juice|drink|can$|plastic|cup$|packag|snack|crisp|wrapper|bag$|tray|foam/, 'packaging', 'y'], [/apple|banana|sandwich|bread|fruit|food|plant/, 'food waste', 'g']], WORD = { b: 'blue', g: 'green', y: 'yellow' };
  function toLocal(rec, x, z) { const a = rec.rot * DEG, c = Math.cos(a), s = Math.sin(a), dx = x - rec.x, dz = z - rec.z; return [dx * c - dz * s, dx * s + dz * c]; }
  let sayT = 0; const say = (t, gap) => { if (gap && SC.time < sayT) return; sayT = SC.time + (gap || 0); SC.say(t); };
  function swallow(rec, o) {
    if (!o || o.kind !== 'thing' || o.fixed || o.gone || o === SC.held || !o.b || (o.data.noBin || 0) > SC.time || (o.def && o.def.keep)) return;
    const q = o.b.position, [x, z] = toLocal(rec, q.x, q.z), h = rec.size.h, w = rec.size.w; if (q.y < rec.y + h * 0.74 || Math.abs(x) > w / 2 + 0.06 || Math.abs(z) > rec.size.d / 2 + 0.12) return;
    if (Math.max(o.size.w, o.size.h, o.size.d) > 0.46 || o.mass > 5) { say(o.name + ': too big for the bin', 3); return; }
    const i = clamp(Math.round(x / (w * 0.317)) + 1, 0, 2), k = (rec.it.props.order || 'bgy')[i], hit = WASTE.find((l) => l[0].test(o.type)), kind = hit ? hit[1] : 'general waste', want = hit ? hit[2] : 'g';
    rec.data.in = (rec.data.in || 0) + 1; flap(rec, i, k); const at = [q.x, q.y, q.z]; SC.remove(o); SC.sound('plastic', { at, vol: 0.5 }); SC.after(0.18, () => SC.sound(kind === 'paper' ? 'paper' : 'drop', { at, vol: 0.5 }));
    say(o.name + ': ' + kind + (want === k ? '. Just right, the ' + WORD[k] + ' bin!' : '. Landed in the ' + WORD[k] + ' bin, ' + WORD[want] + ' would fit better'));
  }
  // The lid of the batch cannot move, so an open bin with its own lid is laid over it for a moment
  function flap(rec, i, k) {
    const e = new THREE.Group(), w = rec.size.w, lw = w * 0.305 * 0.97; e.position.set(rec.x, rec.y, rec.z); e.rotation.y = rec.rot * DEG;
    const hole = model('hole', (g) => warp(g, 'hole', (x, y, z) => [x * (lw + 0.008), y > 0 ? 0.279 - 0.17 * (z + 0.5) : 0.09, (z + 0.5) * (LD + 0.006)], C('dark'))); hole.position.set(binX(w, i), LH, -LD / 2 - 0.003); const m = model('lid' + k, (g) => lid(g, k, lw)); m.position.set(binX(w, i), LH + 0.012, -LD / 2); e.add(hole, m); SC.scene.add(e);
    SC.animate(0.75, (t) => { m.rotation.x = -1.15 * Math.sin(Math.min(1, t * 1.15) * PI) * (t < 0.87 ? 1 : 0); }, () => { SC.scene.remove(e); });
  }
  const balls = [];
  function spit(rec, a) {
    let i = 1; if (a && a.point) i = clamp(Math.round(toLocal(rec, a.point.x, a.point.z)[0] / (rec.size.w * 0.317)) + 1, 0, 2); const k = (rec.it.props.order || 'bgy')[i]; flap(rec, i, k); SC.sound('plastic', { at: [rec.x, rec.y + 0.9, rec.z], vol: 0.5 });
    const f = world(rec, binX(rec.size.w, i), 1.06, 0.05), r = rec.rot * DEG, s = 1 + Math.random() * 0.5, y = (Math.random() - 0.5) * 0.7, can = k === 'y' && Math.random() < 0.5; balls.filter((b) => b.gone).forEach((b) => balls.splice(balls.indexOf(b), 1)); if (balls.length > 13) { const b = balls.find((q) => q !== SC.held); balls.splice(balls.indexOf(b), 1); SC.remove(b); }
    const b = SC.spawn(can ? 'drink_can' : 'paper_ball', f[0], f[1], f[2], { colors: can ? {} : { main: pick1(['#f0efea', '#f0efea', '#d9e4f2']) }, data: { noBin: SC.time + 1.3 } }, [Math.sin(r + y) * s, 2.3, Math.cos(r + y) * s]); if (b) { b.b.angularVelocity.set(5, 2, 4); balls.push(b); SC.sound('paper', { at: f, vol: 0.5 }); }
    say(pick1(['Somebody aimed badly: it comes right back', 'The bin says: no thank you', 'A crumpled sheet jumps out', 'Old homework. Better not read it']), 1.5);
  }

  function drawTank(g) {
    K.cyl(g, 0.078, 0.33, 0, 0.185, 0, C('redl'), { seg: 16 }); K.cyl(g, 0.078, 0.05, 0, 0.375, 0, C('redl'), { seg: 16, r2: 0.032 }); K.cyl(g, 0.08, 0.022, 0, 0.011, 0, C('black'), { seg: 16 }); K.cyl(g, 0.026, 0.045, 0, 0.42, 0, C('brass'), { seg: 10 });
    K.box(g, 0.024, 0.016, 0.15, 0, 0.445, -0.02, C('black')); K.box(g, 0.024, 0.014, 0.14, 0, 0.484, -0.025, C('black'), { rot: [0.14, 0, 0] }); K.cyl(g, 0.016, 0.014, 0.03, 0.43, 0.02, C('white'), { axis: 'x', seg: 10 });
    K.tube(g, [[0.02, 0.43, 0], [0.075, 0.42, 0], [0.092, 0.33, 0], [0.088, 0.2, 0]], 0.009, C('black'), { steps: 9, seg: 6 }); K.cyl(g, 0.02, 0.09, 0.087, 0.16, 0, C('black'), { seg: 10, r2: 0.011 }); art(g, 'tank', 0.11, 0.15, 0, 0.2, 0.0795);
  }
  SC.type('extinguisher2', {
    label: 'Fire extinguisher', size: [0.2, 0.5, 0.2], colors: { main: '#d2231d' }, mass: 5, round: 'cyl', build(g) { const o = new THREE.Group(); drawTank(o); g.add(fuse(o)); },
    heldTip: 'hold E: spray', useHeld: sprayFoam,
    hit(rec, v) { if (v > 5.5 && (rec.data.puff || 0) < SC.time && (rec.data.left == null ? 12 : rec.data.left) > 0) { rec.data.puff = SC.time + 1; SC.sound('spray', { at: [rec.x, rec.y, rec.z], vol: 0.4 }); for (let i = 0; i < 6; i++) emit('foam', rec.x, rec.y + 0.4, rec.z, (Math.random() - 0.5) * 2, 0.6, (Math.random() - 0.5) * 2, { life: 2 + Math.random(), size: 0.12, grow: 0.5 }); } },
  });
  function sprayFoam(rec) {
    const D = rec.data; if (D.spray) return; if (D.left == null) D.left = 12; if (D.left <= 0) { SC.sound('click', { vol: 0.5 }); say('Empty. Hang it back into a red box and it is refilled'); return; }
    let t = 0, q = 0, s = 0, far = 4, fT = 0; D.spray = true;
    const off = SC.tick((dt) => {
      t += dt; if (rec.gone || SC.held !== rec || D.left <= 0 || (t > 0.7 && !SC.keys.has('KeyE'))) { D.spray = false; off(); if (D.left <= 0) { D.left = 0; say('Empty. Hang it back into a red box and it is refilled'); } return; }
      D.left -= dt; const d = camDir(), r = V(d.z, 0, -d.x).normalize(), o = V(rec.x - r.x * 0.08, rec.y + 0.34, rec.z - r.z * 0.08).addScaledVector(d, 0.14);
      s -= dt; if (s <= 0) { s = 0.42; SC.sound('spray', { vol: 0.35 }); } fT -= dt; if (fT <= 0) { fT = 0.12; far = reach(SC.camera.position, d, 5); }
      q += dt * 17; while (q > 1) { q--; const v = 5.5 + Math.random() * 1.5, w = () => (Math.random() - 0.5) * 2.4; emit('foam', o.x, o.y, o.z, d.x * v + w(), d.y * v + w() * 0.6, d.z * v + w(), { life: 4.5 + Math.random() * 3.5, size: 0.1, grow: 0.35 + Math.random() * 0.75, far: Math.max(0.2, far - 0.5), thick: 0.75, tone: 0.86 + Math.random() * 0.14 }); }
      blow(o, d, Math.min(3.2, far + 0.6), 9, dt);
    });
  }

  /* ---------- hydrant hose ---------- */
  SC.type('hydrant_nozzle', {
    label: 'Fire hose nozzle', size: [0.09, 0.09, 0.3], colors: { main: '#ae171b' }, mass: 1.2, heldTip: 'E: put the hose back', build(g) { const o = new THREE.Group(); nozzle(sub(o, 0, 0.045, 0, 0)); g.add(fuse(o)); }, useHeld: (rec) => stow(rec),
  });
  function nozzle(g) { K.cyl(g, 0.02, 0.11, 0, 0, -0.095, C('black'), { axis: 'z', seg: 10 }); K.cyl(g, 0.032, 0.05, 0, 0, -0.02, C('red'), { axis: 'z', seg: 12 }); K.cyl(g, 0.026, 0.11, 0, 0, 0.06, C('steel'), { axis: 'z', seg: 12, r2: 0.017 }); K.cyl(g, 0.022, 0.03, 0, 0, 0.13, C('black'), { axis: 'z', seg: 12 }); K.box(g, 0.012, 0.06, 0.02, 0, 0.015, -0.03, C('black')); }
  let hose = null; const HOSE = 13, SEG = 34;
  function takeNozzle(f) {
    if (SC.held) { say('Put down what you are holding first'); return; } if (hose) return;
    const w = world(f, 0, 0.3, f.depth + 0.2), r = SC.spawn('hydrant_nozzle', w[0], w[1], w[2], { rot: pl().yaw / DEG + 180, data: { f } }); if (!r) return; if (!SC.grab(r)) { SC.remove(r); return; }
    f.out = true; f.nz.visible = false; SC.sound('metal', { at: w, vol: 0.5 }); say('Water on! E puts the hose back');
    const mesh = new THREE.InstancedMesh(K.geo('safety:hose', () => new THREE.CylinderGeometry(0.017, 0.017, 1, 7, 1, true)), K.mat('#d8d4c6', { rough: 0.8 }), SEG); mesh.frustumCulled = false; SC.scene.add(mesh); hose = { f, r, mesh, q: 0, s: 0, fT: 0, far: 7, loose: 0 }; hose.off = SC.tick(flow);
  }
  function stow(rec, quiet) { if (!hose || hose.r !== rec) { SC.remove(rec); return; } const h = hose; hose = null; h.off(); SC.scene.remove(h.mesh); h.mesh.dispose(); SC.remove(rec); h.f.out = false; h.f.nz.visible = true; SC.sound('metal', { at: [h.f.x, h.f.y, h.f.z], vol: 0.4 }); if (!quiet) say('The hose is back on its reel'); spin(h.f, -1.2); if (h.f.follow) h.f.follow(); }
  const spin = (f, turns) => { const a = f.reel.rotation.z; SC.animate(0.9, (k) => { f.reel.rotation.z = a + turns * k * PI * 2; }); };
  const vA = V(), vB = V(), qS = new THREE.Quaternion(), UP = V(0, 1, 0);
  function flow(dt) {
    if (!hose) return; // put away earlier in the same step
    const { f, r, mesh } = hose, A = world(f, 0.05, 0.12, f.depth * 0.7), held = SC.held === r, d = camDir(), back = V(0, 0, -0.14).applyQuaternion(r.quat || qS.identity()), B = [r.x + back.x, r.y + 0.045, r.z + back.z], L = Math.hypot(A[0] - B[0], A[2] - B[2]), y0 = f.room.y + 0.02, y1 = Math.min(B[1], pl().pos.y + 0.02);
    f.reel.rotation.z = L * 2.2; const pt = (t, v) => v.set(A[0] + (B[0] - A[0]) * t, Math.max(y0 + (y1 - y0) * t + (A[1] - y0) * Math.pow(Math.max(0, 1 - t / 0.2), 1.6) + (B[1] - y1) * Math.pow(Math.max(0, 1 - (1 - t) / 0.24), 1.6), Math.min(y0, y1)), A[2] + (B[2] - A[2]) * t);
    pt(0, vA); for (let i = 0; i < SEG; i++) { pt((i + 1) / SEG, vB); const dv = vB.clone().sub(vA), l = dv.length() || 1e-4; m4.compose(vA.clone().addScaledVector(dv, 0.5), qS.setFromUnitVectors(UP, dv.multiplyScalar(1 / l)), V(1, l * 1.06, 1)); mesh.setMatrixAt(i, m4); vA.copy(vB); } mesh.instanceMatrix.needsUpdate = true;
    if (!held) { hose.loose += dt; if (hose.loose > 1.6 || r.gone) { stow(r, true); say('The hose rolls itself back up'); } return; }
    if (Math.hypot(L, B[1] - A[1]) > HOSE) { stow(r, true); say('The hose is only ' + HOSE + ' metres long: it slips out of your hand and rolls up'); return; }
    hose.s -= dt; if (hose.s <= 0) { hose.s = 0.5; SC.sound('water', { vol: 0.3 }); } hose.fT -= dt; if (hose.fT <= 0) { hose.fT = 0.1; hose.far = reach(SC.camera.position, d, 8); }
    hose.q += dt * 95; const o = V(r.x, r.y + 0.045, r.z).addScaledVector(d, 0.16); while (hose.q > 1) { hose.q--; const v = 8.5 + Math.random(), w = () => (Math.random() - 0.5) * 0.9, u = Math.random() * 0.1; emit('water', o.x + d.x * u, o.y + d.y * u, o.z + d.z * u, d.x * v + w(), d.y * v + 1.5 + w(), d.z * v + w(), { life: 1.5, size: 0.03 + Math.random() * 0.04, grow: 0.05, far: Math.max(0.05, hose.far - 0.3) }); }
    blow(o, d, Math.min(6.5, hose.far + 0.6), 22, dt);
  }

  /* ================= fixtures ================= */
  // Playing with friends: a red box is open or shut, full or empty for everybody. v = [open, empty]. Whoever holds the hose keeps the door open until it is back.
  function together(q, swing, fill) {
    q.follow = () => { if (!q.wish || q.busy || q.out) return; const w = q.wish; q.wish = null; if (fill) fill(q, !!w[1]); if (!!q.open !== !!w[0]) swing(q, !!w[0]); };
    if (SC.friends && SC.friends.sync && q.nid) SC.friends.sync('box:' + q.nid, () => q.wish || [+!!(q.busy ? q.to : q.open), +!!q.empty], (v) => { if (!Array.isArray(v) || v.length !== 2 || !v.every((b) => b === 0 || b === 1)) return false; q.wish = v; q.follow(); return true; });
    return q;
  }
  const H = 0.74, HD = 0.27, HY = 1.0; // hydrant cabinet
  function hydrant(R, still, x, z, rot, o) {
    const w = (o.w || 0.7) + 0.004 /* its sides never in one plane with a picture beside it */, s = sub(still, x, 0, z, rot), t = 0.018, red = C('red');
    K.box(s, w, t, HD, 0, HY, HD / 2, red); K.box(s, w, t, HD, 0, HY + H - t, HD / 2, red); [-1, 1].forEach((k) => K.box(s, t, H, HD, k * (w / 2 - t / 2), HY, HD / 2, red)); K.box(s, w - 0.01, H - 0.01, 0.01, 0, HY + 0.005, 0.006, C('dred'));
    K.cyl(s, 0.028, 0.1, -w * 0.32, HY + H * 0.8, 0.07, C('brass'), { axis: 'z', seg: 10 }); K.torus(s, 0.04, 0.008, -w * 0.32, HY + H * 0.8, 0.13, C('black')); if (w > 1) K.box(s, t, H, HD - 0.02, -w / 2 + 0.36, HY, HD / 2 - 0.01, red);
    if (o.pipe) { K.cyl(s, 0.032, R.h, o.pipe, R.h / 2, 0.05, C('pipe'), { seg: 10 }); K.rod(s, [o.pipe, HY + H * 0.86, 0.05], [Math.sign(o.pipe) * w * 0.48, HY + H * 0.86, 0.1], 0.028, C('steel'), 9); }
    art(s, 'H', 0.17, 0.17, 0.02, HY + H + 0.17, 0.008); K.box(s, 0.175, 0.175, 0.006, 0.02, HY + H + 0.0825, 0.003, C('white'));
    const g = new THREE.Group(), cx = w > 1 ? 0.17 : 0, reel = model('reel', (q) => { K.cyl(q, 0.27, 0.012, 0, 0, -0.06, red, { axis: 'z', seg: 24 }); [0.24, 0.215, 0.19, 0.165].forEach((r, i) => K.torus(q, r, 0.019, 0, 0, (i % 2) * 0.03 - 0.02, C('lgrey'))); K.cyl(q, 0.13, 0.11, 0, 0, 0, red, { axis: 'z', seg: 18 }); for (let i = 0; i < 3; i++) K.box(q, 0.5, 0.03, 0.01, 0, -0.015, 0.058, C('dred'), { rot: [0, 0, i * PI / 3] }); K.cyl(q, 0.035, 0.03, 0, 0, 0.07, C('steel'), { axis: 'z', seg: 12 }); });
    reel.position.set(cx, H * 0.46, 0.12); const nz = model('nz', (q) => nozzle(q)); nz.position.set(cx + 0.17, 0.12, 0.215); nz.rotation.y = -PI / 2;
    const door = model('hd' + w, (q) => { K.box(q, w, H, 0.022, -w / 2, 0, 0.011, red); K.box(q, w - 0.05, 0.004, 0.004, -w / 2, 0.02, 0.023, C('dred')); if (w > 1) { K.box(q, 0.006, H, 0.004, -w + 0.36, 0, 0.022, C('dred')); K.cyl(q, 0.024, 0.016, -w + 0.31, H * 0.55, 0.026, C('black'), { axis: 'z', seg: 14 }); } const kx = w > 1 ? -w + 0.42 : -w + 0.07; K.cyl(q, 0.026, 0.018, kx, H * 0.46, 0.027, C('black'), { axis: 'z', seg: 14 }); K.box(q, 0.008, 0.032, 0.008, kx, H * 0.46 - 0.016, 0.036, C('steel')); art(q, 'H', 0.13, 0.13, w > 1 ? -0.42 : -w * 0.55, H * (w > 1 ? 0.2 : 0.5), 0.0235); art(q, 'note', 0.07, 0.085, kx + 0.02, H * 0.86, 0.0235); });
    const hinge = new THREE.Group(); hinge.position.set(w / 2, 0, HD); hinge.add(door); g.add(hinge, reel, nz); reel.visible = nz.visible = false;
    const shut = [[w, H, HD + 0.02, 0, 0, (HD + 0.02) / 2]], open = [[w, H, HD * 0.8, 0, 0, HD * 0.4], [0.05, H, w, w / 2 + 0.05, 0, HD + w / 2 + 0.01]];
    const f = together(R.fixture({ name: 'Fire hydrant', x, y: HY, z, rot, obj: g, boxes: shut, depth: HD, reel, nz, tip: (q, a) => (q.busy ? '' : !q.open ? 'E: open' : q.out ? 'E: put the hose back' : a && a.local && a.local.z > HD + 0.04 ? 'E: close' : 'E: take the hose'),
      use(q, a) { if (q.busy) return; if (q.out) { stow(hose.r); return; } if (!q.open) { swing(q, true); return; } if (a && a.local && a.local.z > HD + 0.04) swing(q, false); else takeNozzle(q); }, hit: (q, r, v) => SC.sound('metal', { at: [q.x, q.y, q.z], vol: clamp(v / 9, 0.1, 0.8) }) }), (q, on) => swing(q, on));
    function swing(q, on) { q.busy = true; q.to = on; if (on) reel.visible = nz.visible = true; SC.sound('metal', { at: [q.x, q.y, q.z], vol: 0.4 }); SC.animate(0.6, (k) => { hinge.rotation.y = (on ? k : 1 - k) * 1.72; }, () => { q.busy = false; q.open = on; if (q.follow) SC.after(0.01, q.follow); q.setBoxes(on ? open : shut); if (!on) reel.visible = nz.visible = false; }); }
    return f;
  }

  const BW = 0.27, BH = 0.6, BD = 0.23, BY = 0.46; // extinguisher box
  function extBox(R, still, x, z, rot) {
    const s = sub(still, x, 0, z, rot), b = C('black'), t = 0.016, D0 = 0.13; K.box(s, BW, BH, 0.012, 0, BY, 0.006, b); K.box(s, BW, t, D0, 0, BY, D0 / 2, b); K.box(s, BW, t, D0, 0, BY + BH - t, D0 / 2, b); [-1, 1].forEach((k) => { K.box(s, t, BH, D0, k * (BW / 2 - t / 2), BY, D0 / 2, b); for (let i = 0; i < 5; i++) K.box(s, 0.012, 0.05, D0 * 0.8, k * (BW / 2 + 0.004), BY + 0.05 + i * 0.11, D0 / 2, b); });
    art(s, 'ext', 0.17, 0.17, 0, 1.92, 0.008); K.box(s, 0.175, 0.175, 0.006, 0, 1.8325, 0.003, C('white'));
    const g = new THREE.Group(), hinge = new THREE.Group(), T = BD - D0, door = model('xd', (q) => { const r = C('redl'); warp(q, 'xshell', (a, c, e) => [(a * (e > 0 ? 0.9 : 1) + 0.5) * BW, (c * (e > 0 ? 0.95 : 1) + 0.5) * BH, (e + 0.5) * T], r); art(q, 'extbox', BW * 0.89, BH * 0.94, BW / 2, BH / 2, T + 0.0015); K.box(q, BW * 0.9, BH * 0.94, 0.004, BW / 2, BH * 0.03, -0.002, C('dred')); K.box(q, 0.02, 0.07, 0.02, BW - 0.004, BH * 0.45, T * 0.35, b); });
    hinge.position.set(-BW / 2, 0, D0); hinge.add(door); const tank = model('tank', drawTank); tank.position.set(0, 0.03, D0 * 0.72); tank.visible = false; g.add(hinge, tank);
    const shut = [[BW, BH, BD, 0, 0, BD / 2]], open = [[BW, BH, D0, 0, 0, D0 / 2], [0.1, BH, BW, -BW / 2 - 0.05, 0, D0 + BW / 2 + 0.01]], onDoor = (a) => a && a.local && a.local.z > D0 + 0.07;
    const mine = () => SC.held && SC.held.type === 'extinguisher2';
    function swing(q, on, then) { q.busy = true; q.to = on; if (on) tank.visible = !q.empty; SC.sound('plastic', { at: [q.x, q.y, q.z], vol: 0.5 }); SC.animate(0.4, (k) => { hinge.rotation.y = -(on ? k : 1 - k) * 1.75; }, () => { q.busy = false; q.open = on; if (q.follow) SC.after(0.01, q.follow); q.setBoxes(on ? open : shut); if (!on) tank.visible = false; if (then) then(); }); }
    function put(q) { SC.remove(SC.held); q.empty = false; tank.visible = true; SC.sound('metal', { at: [q.x, q.y, q.z], vol: 0.4 }); say('Refilled and hung up again'); }
    return together(R.fixture({ name: 'Fire extinguisher box', x, y: BY, z, rot, obj: g, boxes: shut, tip: (q, a) => (q.busy ? '' : mine() && q.empty ? 'E: hang it back' : !q.open ? 'E: open' : q.empty || onDoor(a) ? 'E: close' : 'E: take the extinguisher'),
      use(q, a) {
        if (q.busy) return; if (mine()) { if (!q.empty) { say('This box already has one'); return; } if (q.open) put(q); else swing(q, true, () => { if (mine()) put(q); }); return; }
        if (!q.open) { swing(q, true); return; } if (q.empty || onDoor(a)) { swing(q, false); return; } if (SC.held) { say('Put down what you are holding first'); return; }
        const p = world(q, 0, 0.1, 0.42), r = SC.spawn('extinguisher2', p[0], p[1], p[2], { rot: pl().yaw / DEG }); if (!r) return; q.empty = true; tank.visible = false; SC.grab(r); say('Hold E to spray');
      } }), swing, (q, e) => { q.empty = e; tank.visible = !!q.open && !e; });
  }

  function soap(R, still, x, z, rot) {
    const s = sub(still, x, 0, z, rot), y = 1.22; warp(sub(s, 0, y, 0, 0), 'soap', (a, b, c) => [a * (c > 0 ? 0.1 : 0.115), (b + 0.5) * 0.21 + (c > 0 ? (b > 0 ? -0.02 : 0.025) : 0), (c + 0.5) * 0.1], C('white')); art(s, 'soap', 0.08, 0.13, 0, y + 0.11, 0.1035); K.box(s, 0.05, 0.05, 0.05, 0, y - 0.022, 0.05, C('lgrey')); K.box(s, 0.11, 0.035, 0.003, 0, y + 0.28, 0.002, C('lgrey'));
    let n = 0; return R.fixture({ name: 'Soap and hand sanitiser', x, y, z, rot, solid: false, pick: [0.16, 0.28, 0.14, 0, -0.03, 0.07], tip: 'E: one drop, please',
      use(q) { const p = world(q, 0, -0.03, 0.06); SC.sound('gulp', { at: p, vol: 0.4 }); emit('water', p[0], p[1], p[2], 0, -0.2, 0, { life: 1.2, size: 0.03 }); const out = world(q, 0, 0.02, 0.18), d = [out[0] - p[0], out[2] - p[2]]; for (let i = 0; i < 14; i++) emit('bubble', out[0], out[1], out[2], d[0] * (0.6 + Math.random() * 1.6) + (Math.random() - 0.5) * 0.35, 0.05 + Math.random() * 0.4, d[1] * (0.6 + Math.random() * 1.6) + (Math.random() - 0.5) * 0.35, { life: 2.2 + Math.random() * 2.6, size: 0.022 + Math.random() * 0.05 }); say(['Squish. Clean hands!', 'Bubbles!', 'That is plenty of soap', 'Squeaky clean'][n++ % 4], 1); } });
  }

  let alarmOn = false;
  function alarmBox(R, still, x, z, rot) {
    const s = sub(still, x, 0, z, rot), y = 1.4; K.box(s, 0.13, 0.13, 0.045, 0, y, 0.0225, C('redl')); art(s, 'alarm', 0.128, 0.128, 0, y + 0.065, 0.0455);
    const g = new THREE.Group(), ok = model('glass', (q) => art(q, 'glass', 0.075, 0.075, 0, 0.065, 0.0475)), bad = model('broken', (q) => art(q, 'broken', 0.075, 0.075, 0, 0.065, 0.0475)); bad.visible = false; g.add(ok, bad);
    return R.fixture({ name: 'Fire alarm button', x, y, z, rot, obj: g, solid: false, pick: [0.17, 0.17, 0.08, 0, -0.02, 0.04], tip: () => (alarmOn ? 'The alarm is ringing' : bad.visible ? 'The glass is already broken' : 'E: break the glass'),
      use(q) { if (alarmOn || bad.visible) { SC.sound('click', { vol: 0.3 }); return; } ok.visible = false; bad.visible = true; SC.sound('glass', { at: [q.x, q.y, q.z], vol: 0.8 }); SC.after(0.35, () => alarm([q.x, q.y + 0.8, q.z])); SC.after(25, () => { ok.visible = true; bad.visible = false; }); } });
  }
  function alarm(at) {
    if (alarmOn) return; alarmOn = true; const p = pl().pos, dist = (r) => Math.hypot(Math.max(r.x0 - p.x, 0, p.x - r.x1), Math.max(r.z0 - p.z, 0, p.z - r.z1));
    const list = SC.reduced ? [] : P.rooms.filter((r) => r.seen && !r.custom && /corridor|hall|lobby|stairs/.test(r.kind)).sort((a, b) => dist(a) - dist(b)).slice(0, 5).map((r) => [r, r.lit !== false]);
    let t = 0, n = 0, dark = false; const off = SC.tick((dt) => {
      t += dt; if (t >= 6) { off(); alarmOn = false; list.forEach(([r, on]) => SC.setLights(r, on)); say('Just a drill. Well done, everybody stayed calm!'); return; }
      if (t >= n * 0.4) { SC.sound('note', { at, f: n % 2 ? 660 : 880, len: 0.38, vol: 0.55 }); n++; } const d = t % 1 > 0.6; if (d !== dark) { dark = d; list.forEach(([r, on]) => { if (on) SC.setLights(r, !d); }); } // once a second: not a strobe
    });
  }

  SC.type('bandage_roll', { label: 'Bandage', size: [0.07, 0.05, 0.07], colors: { main: '#f4f1e8' }, mass: 0.1, round: 'cyl', roll: 1, build(g, w, h, d, Sm) { K.cyl(g, w / 2, h, 0, h / 2, 0, Sm('main', { rough: 0.95 }), { seg: 14 }); K.cyl(g, 0.012, h + 0.001, 0, h / 2, 0, K.mat('#c9c2b0', { rough: 0.9 }), { seg: 8 }); } });
  function firstAid(R, still, x, z, rot) {
    const s = sub(still, x, 0, z, rot), y = 1.3, w = 0.4, h = 0.32, d = 0.13, t = 0.012, m = C('white'); K.box(s, w, h, 0.01, 0, y, 0.005, m); K.box(s, w, t, d, 0, y, d / 2, m); K.box(s, w, t, d, 0, y + h - t, d / 2, m); K.box(s, w, 0.008, d - 0.02, 0, y + 0.15, d / 2 - 0.01, m); [-1, 1].forEach((k) => K.box(s, t, h, d, k * (w / 2 - t / 2), y, d / 2, m)); art(s, 'cross', 0.17, 0.17, 0, 1.92, 0.006);
    const g = new THREE.Group(), stuff = model('aid', (q) => { K.box(q, 0.13, 0.09, 0.07, -0.11, 0.013, 0.05, C('blue')); K.box(q, 0.1, 0.06, 0.07, 0.03, 0.013, 0.05, C('lgrey')); K.cyl(q, 0.026, 0.1, 0.13, 0.063, 0.05, C('brass'), { seg: 10 }); K.box(q, 0.16, 0.05, 0.08, 0.08, 0.159, 0.05, C('green')); K.box(q, 0.11, 0.075, 0.06, -0.11, 0.159, 0.05, C('yellow')); }), hinge = new THREE.Group(), door = model('aidd', (q) => { K.box(q, w, h, 0.014, w / 2, 0, 0.007, m); art(q, 'cross', 0.2, 0.2, w / 2, h / 2, 0.0155); K.box(q, 0.02, 0.05, 0.014, w - 0.02, h / 2 - 0.025, 0.018, C('steel')); });
    hinge.position.set(-w / 2, 0, d); hinge.add(door); stuff.visible = false; g.add(hinge, stuff); const shut = [[w, h, d + 0.015, 0, 0, d / 2]], open = [[w, h, d, 0, 0, d / 2], [0.03, h, w, -w / 2 - 0.02, 0, d + w / 2]]; let left = 4; const onDoor = (a) => a && a.local && a.local.z > d + 0.04;
    const swing = (q, on) => { q.busy = true; q.to = on; if (on) stuff.visible = true; SC.sound('metal', { at: [q.x, q.y, q.z], vol: 0.3 }); SC.animate(0.45, (k) => { hinge.rotation.y = -(on ? k : 1 - k) * 1.65; }, () => { q.busy = false; q.open = on; if (q.follow) SC.after(0.01, q.follow); q.setBoxes(on ? open : shut); if (!on) stuff.visible = false; }); };
    return together(R.fixture({ name: 'First-aid box', x, y, z, rot, obj: g, boxes: shut, tip: (q, a) => (q.busy ? '' : !q.open ? 'E: open' : onDoor(a) || !left ? 'E: close' : 'E: take a bandage'),
      use(q, a) { if (q.busy) return; if (!q.open) { swing(q, true); return; } if (onDoor(a) || !left) { swing(q, false); return; } if (SC.held) { say('Put down what you are holding first'); return; } left--; const p = world(q, 0, 0.15, 0.3), r = SC.spawn('bandage_roll', p[0], p[1], p[2], {}); if (r) SC.grab(r); say(left ? 'One bandage. Luckily nobody is hurt' : 'That was the last bandage'); } }), swing);
  }

  /* ================= evacuation plans ================= */
  const PW = 864, PH = 1008, frames = {};
  function frame(L) { // metres -> pixels of the level's drawing
    if (frames[L]) return frames[L]; const l = P.rooms.filter((r) => r.L === L && !r.away), x0 = Math.min(...l.map((r) => r.x0)), x1 = Math.max(...l.map((r) => r.x1)), z0 = Math.min(...l.map((r) => r.z0)), z1 = Math.max(...l.map((r) => r.z1)), k = Math.min((PW - 90) / (x1 - x0), (PH - 210) / (z1 - z0));
    return (frames[L] = { list: l, k, x: (x) => (PW - (x1 - x0) * k) / 2 + (x - x0) * k, z: (z) => 125 + ((PH - 210) - (z1 - z0) * k) / 2 + (z - z0) * k });
  }
  const levelTex = (L) => K.canvasTex('safety:plan' + L, PW, PH, (g) => {
    const F = frame(L), { k } = F; g.fillStyle = '#f5f4ef'; g.fillRect(0, 0, PW, PH); g.strokeStyle = '#a8202a'; g.lineWidth = 22; g.strokeRect(11, 11, PW - 22, PH - 22); g.textAlign = 'center'; g.fillStyle = '#a8202a'; g.font = 'bold 40px Arial'; g.fillText('NAČRT EVAKUACIJE', PW / 2, 72); g.font = '28px Arial'; g.fillText({ B: 'Klet', G: 'Pritličje', F: 'Nadstropje' }[L], PW / 2, 108);
    const way = (r) => /corridor|lobby|stairs/.test(r.kind); [false, true].forEach((w) => F.list.forEach((r) => { if (way(r) !== w) return; g.fillStyle = w ? '#6fb27c' : r.outdoor ? '#e4efda' : '#ffffff'; g.strokeStyle = '#4a4d50'; g.lineWidth = 2.5; g.fillRect(F.x(r.x0), F.z(r.z0), r.w * k, r.d * k); g.strokeRect(F.x(r.x0), F.z(r.z0), r.w * k, r.d * k); if (r.kind === 'stairs') { g.lineWidth = 1; for (let i = 1; i < 6; i++) { const u = i / 6; g.beginPath(); if (r.w > r.d) { g.moveTo(F.x(r.x0 + r.w * u), F.z(r.z0)); g.lineTo(F.x(r.x0 + r.w * u), F.z(r.z1)); } else { g.moveTo(F.x(r.x0), F.z(r.z0 + r.d * u)); g.lineTo(F.x(r.x1), F.z(r.z0 + r.d * u)); } g.stroke(); } } }));
    P.cuts.forEach((c) => { if (c.L !== L || (!c.door && c.kind !== 'gap')) return; const x = F.x(c.x0), z = F.z(c.z0), w = (c.x1 - c.x0) * k, d = (c.z1 - c.z0) * k, al = c.door ? c.run === 'x' : w > d; g.fillStyle = c.kind === 'gap' ? '#6fb27c' : c.look === 'exit' ? '#0b7a42' : '#e0f0e2'; if (al) g.fillRect(x + 1, z + d / 2 - 2.5, w - 2, 5); else g.fillRect(x + w / 2 - 2.5, z + 1, 5, d - 2); });
    g.textBaseline = 'middle'; g.fillStyle = '#33363a'; F.list.forEach((r) => { const n = r.id.slice(2); if (/^\d+$/.test(n)) { g.font = '19px Arial'; g.fillText(n, F.x((r.x0 + r.x1) / 2), F.z((r.z0 + r.z1) / 2)); } else if (n === 'DIN') { g.font = '21px Arial'; g.fillText('Jedilnica', F.x((r.x0 + r.x1) / 2), F.z((r.z0 + r.z1) / 2)); } });
    const sq = (x, y, c, t, s) => { g.fillStyle = c; g.fillRect(x - s / 2, y - s / 2, s, s); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.strokeRect(x - s / 2 + 1, y - s / 2 + 1, s - 2, s - 2); g.fillStyle = '#fff'; g.font = 'bold ' + Math.round(s * 0.72) + 'px Arial'; g.fillText(t, x, y + 1); };
    Object.keys(PLACES).forEach((id) => { if (id[0] !== L) return; const r = P.byId[id]; if (!r) return; PLACES[id].forEach(([kind, side, u]) => { if (kind !== 'hyd' && kind !== 'ext') return; const [x, z, rot] = onWall(r, side, u), a = rot * DEG; sq(F.x(r.x0 + x + Math.sin(a) * 0.9), F.z(r.z0 + z + Math.cos(a) * 0.9), '#c02026', kind === 'hyd' ? 'H' : 'G', 17); }); });
    P.cuts.forEach((c) => { if (c.L === L && c.look === 'exit') sq(F.x(c.x), F.z(c.z), '#0b7a42', '\u2192', 24); });
    g.textAlign = 'left'; g.font = '20px Arial'; const y = PH - 50; [['#2440a8', 'Tukaj ste', 60], ['#6fb27c', 'Pot na varno', 215], ['#0b7a42', 'Izhod', 400], ['#c02026', 'H hidrant, G gasilnik', 525]].forEach(([c, t, x]) => { g.fillStyle = c; if (x === 60) { g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); } else g.fillRect(x - 10, y - 10, 20, 20); g.fillStyle = '#333'; g.fillText(t, x + 18, y + 1); }); g.textAlign = 'center'; g.fillStyle = '#333'; g.font = 'bold 26px Arial'; g.fillText('N \u2191', PW - 70, 70);
  });
  let view = null;
  function closeView() { if (!view) return; const v = view; view = null; v.off(); SC.scene.remove(v.g); v.g.children.forEach((m) => m.material.dispose()); SC.sound('paper', { vol: 0.3 }); }
  function showPlan(L, dx, dy, f) {
    if (view) { const same = view.f === f; closeView(); if (same) return; } const g = new THREE.Group(), h = 0.7, w = h * PW / PH, m = new THREE.Mesh(plane(), new THREE.MeshBasicMaterial({ map: levelTex(L), depthTest: false, transparent: true })), d = new THREE.Mesh(new THREE.CircleGeometry(0.0115, 20), new THREE.MeshBasicMaterial({ color: 0x2038b8, depthTest: false, transparent: true })); m.scale.set(w, h, 1); d.position.set(dx * w, dy * h, 0.001); m.renderOrder = 90; d.renderOrder = 91; g.add(m, d); SC.scene.add(g);
    const p0 = pl().pos.clone(); let t = 0; const place = (dt) => { t += dt; if (pl().pos.distanceTo(p0) > 1 || t > 30) { closeView(); return; } const s = 1 + 0.12 * Math.max(0, Math.sin(t * 5)) * 0; d.scale.setScalar(1 + 0.25 * Math.sin(t * 5)); g.position.copy(SC.camera.position).addScaledVector(camDir(), 0.55 * s); g.quaternion.copy(SC.camera.quaternion); };
    view = { g, f, off: SC.tick(place) }; place(0); SC.sound('paper', { vol: 0.4 }); say('The blue dot is you. E or walking on puts it away');
  }
  SC.on('use', (r) => { if (view && r !== view.f) closeView(); }); SC.on('grab', closeView);
  function board(R, r, still, x, z, rot) {
    const s = sub(still, x, 0, z, rot), h = 0.56, w = h * PW / PH, y = 1.3, L = r.L, F = frame(L), a = rot * DEG, dx = F.x(r.x0 + x + Math.sin(a) * 0.5) / PW - 0.5, dy = 0.5 - F.z(r.z0 + z + Math.cos(a) * 0.5) / PH;
    K.box(s, w + 0.04, h + 0.04, 0.016, 0, y - 0.02, 0.008, C('lgrey')); K.cyl(s, 0.0085, 0.002, dx * w, y + h / 2 + dy * h, 0.0185, C('dot'), { axis: 'z', seg: 14 });
    const m = new THREE.Mesh(plane(), K.mat('#ffffff', { map: levelTex(L), rough: 0.35 })); m.scale.set(w, h, 1); m.userData.x = [x, y + h / 2, z, a]; const q = new THREE.Group(); q.position.set(x + Math.sin(a) * 0.018, y + h / 2, z + Math.cos(a) * 0.018); /* 1 mm in front of a notice at the same place */ q.rotation.y = a; q.add(m); still.userData.extra.push(q);
    return R.fixture({ name: 'Evacuation plan', x, y, z, rot, solid: false, pick: [w + 0.04, h + 0.04, 0.04, 0, -0.02, 0.02], tip: (f) => (view && view.f === f ? 'E: put it away' : 'E: look closer'), use: (f) => showPlan(L, dx, dy, f) });
  }

  /* ================= filling the corridors ================= */
  SC.fill(Object.keys(PLACES), (R, r) => {
    const still = new THREE.Group(), glow = new THREE.Group(); still.userData.extra = [];
    const FIX = { hyd: hydrant, ext: extBox, soap, alarm: alarmBox, aid: firstAid };
    PLACES[r.id].forEach(([kind, side, u, o, art1]) => {
      if (kind === 'hang') { // [x, z, rot, art]
        const g0 = sub(still, side - r.x0, 0, u - r.z0, o), g1 = sub(glow, side - r.x0, 0, u - r.z0, o), y = R.h - 0.3, back = { exitR: 'exitL', exitL: 'exitR', exitU: 'exitU' }[art1]; K.box(g0, 0.42, 0.21, 0.03, 0, y - 0.105, 0, C('lgrey')); [-0.15, 0.15].forEach((x) => K.cyl(g0, 0.005, R.h - y - 0.1, x, (R.h + y + 0.1) / 2, 0, C('steel'), { seg: 5 })); art(g1, art1, 0.4, 0.2, 0, y, 0.0165); art(g1, back, 0.4, 0.2, 0, y, -0.0165, [0, PI, 0]); return;
      }
      const [x, z, rot] = onWall(r, side, u);
      if (kind === 'bins') { const a = rot * DEG; R.put('bin_trio', x + Math.sin(a) * 0.21, 0, z + Math.cos(a) * 0.21, rot, { props: { order: o } }); return; }
      if (kind === 'exit') { const g0 = sub(still, x, 0, z, rot), g1 = sub(glow, x, 0, z, rot); K.box(g0, 0.42, 0.21, 0.03, 0, o.y - 0.105, 0.015, C('lgrey')); art(g1, o.art, 0.4, 0.2, 0, o.y, 0.0315); return; }
      if (kind === 'plan') { board(R, r, still, x, z, rot); return; }
      FIX[kind](R, still, x, z, rot, o || {});
    });
    R.scene((g) => { if (still.children.length) g.add(fuse(still)); if (glow.children.length) g.add(fuse(glow, true)); still.userData.extra.forEach((q) => g.add(q)); });
  });
  SC.safety = { alarm, places: PLACES }; // other modules may ring the drill
})();
