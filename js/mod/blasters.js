/* Blasters and bombs from the secret room (js/mod/secret.js). Toys on purpose: made-up shapes in cartoon colours with thick black outlines, they
   shoot blobs of paint. No real weapon is copied and there is no blood.
   Three blasters: SC.type with fire: true; play.js sets SC.trigger while the button is down, hands.js holds them by grip and fore [y, forward].
   A shot: line from the eye (trace), a blob that flies there, then a dent and a splash of paint on a wall, a push for loose things, broken glass
   (glass.js). A hit takes health (fight.js). Bombs: thrown, a moment later BOOM. Whoever shoots or throws decides what was hit and moves things;
   net.js carries shots ('s') and bangs ('m'), every computer draws them itself and works out its own damage. */
(function () {
  const SC = window.SC, K = SC.K, P = SC.plan, PI = Math.PI, pl = SC.player, clamp = SC.clamp, rnd = Math.random, V = (x, y, z) => new THREE.Vector3(x, y, z), BACK = THREE.BackSide;
  const OR = '#f26a35', OR2 = '#f98a55', GR = '#55585c', DK = '#2b2d31', INK = '#0b0b0d', CY = '#35d6ee', LI = '#9be22d', MA = '#ee3fa6', YE = '#ffd02e';

  /* ---------- drawing: flat pieces cut out of a side view, each with a slightly bigger black one inside out around it ---------- */
  const flat = (c, glow) => K.mat(c, { rough: 0.62, emissive: glow ? c : undefined, glow: glow || undefined }), ink = () => K.mat(INK, { rough: 1, side: BACK });
  function grown(p, o) { const n = p.length; let A = 0; p.forEach((a, i) => { const b = p[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; }); const sg = A > 0 ? 1 : -1; return p.map((v, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], nn = (q, r) => { const x = r[0] - q[0], y = r[1] - q[1], l = Math.hypot(x, y) || 1; return [y / l * sg, -x / l * sg]; }, m = nn(a, v), k = nn(v, b), d = Math.max(0.35, 1 + m[0] * k[0] + m[1] * k[1]); return [v[0] + (m[0] + k[0]) / d * o, v[1] + (m[1] + k[1]) / d * o]; }); }
  const LINE = 0.0055;
  function slab(g, pts, th, m, x) { const s = new THREE.Shape(pts.map((q) => new THREE.Vector2(q[0], q[1]))), e = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }); e.translate(0, 0, -th / 2); e.rotateY(PI / 2); const o = new THREE.Mesh(e, m); o.position.x = x || 0; g.add(o); }
  const part = (g, pts, th, c, x) => { slab(g, pts, th, flat(c), x); slab(g, grown(pts, LINE), th + 2 * LINE, ink(), x); };
  const tube = (g, r, a0, a1, y, c, r2, glow, x) => { const len = a1 - a0, z = -(a0 + a1) / 2, o = { axis: 'z', seg: 20 }, f = r2 == null ? r : r2; K.cyl(g, f, len, x || 0, y, z, flat(c, glow), Object.assign({ r2: r }, o)); K.cyl(g, f + LINE, len + 2 * LINE, x || 0, y, z, ink(), Object.assign({ r2: r + LINE }, o)); }; // r2: radius at the front end
  const ball = (g, r, a, y, c, glow, x) => { K.sphere(g, r, x || 0, y, -a, flat(c, glow)); K.sphere(g, r + LINE, x || 0, y, -a, ink()); };
  const oval = (a, y, ra, ry, n) => Array.from({ length: n || 18 }, (_, i) => { const t = i / (n || 18) * 2 * PI; return [a + Math.cos(t) * ra, y + Math.sin(t) * ry]; });
  const shine = (g, pts, th) => slab(g, pts, th + 0.005, flat(OR2));

  const KINDS = [
    { type: 'bl_zapper', name: 'Zapper', every: 0.26, mag: 12, reload: 0.9, colour: CY, dmg: 12, dent: 0.13, splat: 0.3, sound: 'pew', kick: 0.6, spread: 0.004, push: 3 },
    { type: 'bl_rattler', name: 'Rattler', every: 0.1, mag: 40, reload: 1.4, colour: LI, dmg: 5, dent: 0.1, splat: 0.2, sound: 'pip', kick: 0.35, spread: 0.02, push: 1.6, auto: true },
    { type: 'bl_thumper', name: 'Thumper', every: 0.9, mag: 4, reload: 1.8, colour: MA, dmg: 0, dent: 0.3, splat: 0.8, sound: 'thoop', kick: 1.3, spread: 0.004, push: 0, speed: 24, boom: 3 },
  ];
  const kindOf = (r) => (r ? KINDS.findIndex((k) => k.type === r.type) : -1);
  const base = { fire: true, keep: true, sound: 'plastic', tip: 'click: pick up' };
  SC.type('bl_zapper', Object.assign({ label: 'Zapper', size: [0.1, 0.27, 0.36], colors: { main: OR }, mass: 0.8, grip: [0.06, -0.085], muzzle: [0.155, 0.18], build(g) {
    part(g, oval(-0.01, 0.155, 0.13, 0.052), 0.068, OR); shine(g, [[-0.07, 0.178], [0.05, 0.182], [0.03, 0.194], [-0.05, 0.19]], 0.068);
    part(g, [[-0.055, 0.115], [-0.125, 0.125], [-0.135, 0.01], [-0.12, 0], [-0.065, 0], [-0.055, 0.02]], 0.044, GR); [0.03, 0.055, 0.08].forEach((y) => K.box(g, 0.05, 0.007, 0.045, 0, y, 0.095, flat(DK)));
    K.torus(g, 0.026, 0.0055, 0, 0.088, 0.022, flat(INK), { rot: [0, PI / 2, 0] }); tube(g, 0.022, 0.1, 0.15, 0.155, GR); [0.108, 0.13].forEach((a) => tube(g, 0.036, a, a + 0.009, 0.155, DK)); tube(g, 0.026, 0.147, 0.178, 0.155, GR, 0.044); K.cyl(g, 0.034, 0.004, 0, 0.155, -0.178, flat(CY, 0.8), { axis: 'z', seg: 20 });
    tube(g, 0.016, -0.035, -0.005, 0.212, DK); ball(g, 0.038, -0.02, 0.228, CY, 0.55);
  } }, base));
  SC.type('bl_rattler', Object.assign({ label: 'Rattler', size: [0.12, 0.35, 0.68], colors: { main: OR }, mass: 2.4, grip: [0.085, -0.1], fore: [0.15, 0.2], muzzle: [0.197, 0.335], build(g) {
    part(g, [[-0.15, 0.135], [0.13, 0.135], [0.165, 0.165], [0.165, 0.225], [0.11, 0.258], [-0.1, 0.258], [-0.17, 0.225]], 0.076, GR);
    [[-0.09, 0.02], [-0.06, 0.05], [-0.03, 0.08]].forEach(([a, b], i) => slab(g, [[a, 0.165 + i * 0.024], [b + 0.05, 0.165 + i * 0.024], [b + 0.055, 0.173 + i * 0.024], [a + 0.005, 0.173 + i * 0.024]], 0.078, flat(DK)));
    part(g, [[0.17, 0.15], [0.27, 0.165], [0.285, 0.19], [0.27, 0.218], [0.17, 0.228]], 0.084, OR); shine(g, [[0.18, 0.205], [0.265, 0.2], [0.262, 0.212], [0.18, 0.22]], 0.084);
    [-0.02, 0.02].forEach((x) => { tube(g, 0.013, 0.28, 0.315, 0.195, DK, null, 0, x); tube(g, 0.019, 0.312, 0.335, 0.195, GR, null, 0, x); }); [-0.02, 0.02].forEach((x) => K.cyl(g, 0.012, 0.003, x, 0.195, -0.336, flat(LI, 0.8), { axis: 'z', seg: 14 }));
    K.cyl(g, 0.07, 0.07, 0, 0.09, -0.05, flat(LI, 0.35), { axis: 'x', seg: 26 }); K.cyl(g, 0.07 + LINE, 0.07 + 2 * LINE, 0, 0.09, -0.05, ink(), { axis: 'x', seg: 26 }); K.cyl(g, 0.03, 0.078, 0, 0.09, -0.05, flat(DK), { axis: 'x', seg: 18 });
    part(g, [[-0.065, 0.14], [-0.13, 0.14], [-0.155, 0.035], [-0.1, 0.02], [-0.085, 0.05]], 0.05, OR); K.torus(g, 0.026, 0.0055, 0, 0.112, 0.038, flat(INK), { rot: [0, PI / 2, 0] });
    part(g, [[-0.165, 0.16], [-0.165, 0.222], [-0.24, 0.232], [-0.325, 0.262], [-0.34, 0.12], [-0.3, 0.115], [-0.245, 0.165]], 0.056, OR); shine(g, [[-0.19, 0.205], [-0.25, 0.215], [-0.315, 0.238], [-0.315, 0.225], [-0.25, 0.203]], 0.056);
    K.rod(g, [0, 0.255, 0.05], [0, 0.32, 0.075], 0.0045, flat(INK), 7); ball(g, 0.013, -0.075, 0.328, YE, 0.5);
  } }, base));
  SC.type('bl_thumper', Object.assign({ label: 'Thumper', size: [0.17, 0.34, 0.66], colors: { main: OR }, mass: 4, grip: [0.075, -0.075], fore: [0.115, 0.16], muzzle: [0.21, 0.33], build(g) {
    tube(g, 0.056, -0.06, 0.24, 0.21, GR); [0.09, 0.13, 0.17].forEach((a) => tube(g, 0.066, a, a + 0.016, 0.21, OR)); tube(g, 0.058, 0.235, 0.325, 0.21, GR, 0.08); K.cyl(g, 0.064, 0.004, 0, 0.21, -0.326, flat(MA, 0.7), { axis: 'z', seg: 24 });
    part(g, [[-0.14, 0.14], [0.05, 0.14], [0.075, 0.17], [0.075, 0.25], [0.03, 0.29], [-0.1, 0.29], [-0.14, 0.255]], 0.1, OR); shine(g, [[-0.08, 0.262], [0.02, 0.262], [0.01, 0.276], [-0.075, 0.276]], 0.1);
    tube(g, 0.05, -0.29, -0.15, 0.2, MA, null, 0.35); [-0.3, -0.225, -0.155].forEach((a) => tube(g, 0.056, a, a + 0.014, 0.2, DK));
    part(g, [[-0.04, 0.14], [-0.105, 0.14], [-0.125, 0.02], [-0.07, 0.01], [-0.055, 0.04]], 0.052, GR); K.torus(g, 0.027, 0.0055, 0, 0.11, 0.008, flat(INK), { rot: [0, PI / 2, 0] }); part(g, [[0.135, 0.15], [0.185, 0.15], [0.175, 0.075], [0.145, 0.075]], 0.044, GR);
    ball(g, 0.018, -0.03, 0.308, YE, 0.5);
  } }, base));

  /* ---------- bombs ---------- */
  const BOMBS = { bl_paintbomb: { k: 0, colour: OR }, bl_slimebomb: { k: 1, colour: LI }, bl_confetti: { k: 2, colour: YE } };
  const BOOM = [{ r: 3.4, dmg: 38, push: 9, colour: OR, word: 'BOOM!' }, { r: 3, dmg: 26, push: 5, colour: LI, word: 'SPLAT!' }, { r: 2.6, dmg: 0, push: 3, colour: YE, word: 'POP!' }, { r: 2.4, dmg: 34, push: 8, colour: MA, word: 'THUMP!' }];
  const cap = (g, y) => { K.cyl(g, 0.02, 0.022, 0, y + 0.011, 0, flat(DK), { seg: 14 }); K.cyl(g, 0.02 + LINE, 0.022 + 2 * LINE, 0, y + 0.011, 0, ink(), { seg: 14 }); K.torus(g, 0.014, 0.0035, 0.024, y + 0.02, 0, flat(YE)); };
  const bomb = { sound: 'plastic', mass: 0.35, tip: 'click: pick up', round: 'cyl', keep: true };
  SC.type('bl_paintbomb', Object.assign({ label: 'Paint bomb', size: [0.12, 0.155, 0.12], colors: { main: OR }, build(g) { K.sphere(g, 0.054, 0, 0.06, 0, flat(OR)); K.sphere(g, 0.054 + LINE, 0, 0.06, 0, ink()); K.cyl(g, 0.0555, 0.014, 0, 0.06, 0, flat(DK), { seg: 22 }); cap(g, 0.112); } }, bomb));
  SC.type('bl_slimebomb', Object.assign({ label: 'Slime bomb', size: [0.11, 0.17, 0.11], colors: { main: LI }, build(g) { K.cyl(g, 0.048, 0.1, 0, 0.056, 0, flat(LI, 0.4), { seg: 20 }); K.cyl(g, 0.048 + LINE, 0.1 + 2 * LINE, 0, 0.056, 0, ink(), { seg: 20 }); [0.0105, 0.1015].forEach((y) => K.cyl(g, 0.057, 0.012, 0, y, 0, flat(GR), { seg: 20 })); K.sphere(g, 0.012, 0.03, 0.06, 0.038, flat('#d6ff8a')); K.sphere(g, 0.008, 0.01, 0.075, 0.047, flat('#d6ff8a')); cap(g, 0.112); } }, bomb));
  SC.type('bl_confetti', Object.assign({ label: 'Confetti bomb', size: [0.1, 0.18, 0.1], colors: { main: YE }, build(g) { [MA, YE, CY, YE, MA].forEach((c, i) => K.cyl(g, 0.043, 0.024, 0, 0.018 + i * 0.024, 0, flat(c), { seg: 20 })); K.cyl(g, 0.043 + LINE, 0.12 + 2 * LINE, 0, 0.066, 0, ink(), { seg: 20 }); cap(g, 0.128); } }, bomb));

  /* ---------- dents, paint, drops, blobs, words ---------- */
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), A = V(), B = V(), Z = V(0, 0, 1), C = new THREE.Color(), lin = (c) => new THREE.Color(c).convertSRGBToLinear();
  const ND = 150, NP = 260; let dents = null, splats = null, drops = null, dn = 0, sn = 0, pn = 0; const bits = [], blobs = [], words = [];
  const tex = (key, n, draw) => K.canvasTex(key, n, n, draw);
  function star(g, c, r, w, n, rr) { g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, q = i % 2 ? r * (0.62 + rr() * 0.12) : r * (0.86 + rr() * 0.14); g.lineTo(c + Math.cos(a) * q * w, c + Math.sin(a) * q); } g.closePath(); }
  function layers() {
    if (dents) return; const plane = new THREE.PlaneGeometry(1, 1), layer = (map, n, f) => { const m = new THREE.InstancedMesh(plane, SC.patch(new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -f, polygonOffsetUnits: -4 * f })), n); m.frustumCulled = false; m.visible = false; m.renderOrder = f; for (let i = 0; i < n; i++) m.setMatrixAt(i, ZERO); SC.scene.add(m); return m; };
    splats = layer(tex('bl:splat', 128, (g, w) => { const r = SC.rng(5), c = w / 2; g.clearRect(0, 0, w, w); const blob = (k) => { g.beginPath(); g.arc(c, c, w * 0.27 + k, 0, 7); g.fill(); const q = SC.rng(8); for (let i = 0; i < 13; i++) { const a = i / 13 * 2 * PI + q() * 0.3, d = w * (0.26 + q() * 0.17), s = w * (0.022 + q() * 0.045); g.lineWidth = s * 1.3 + k * 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * d * 0.95, c + Math.sin(a) * d * 0.95); g.stroke(); g.beginPath(); g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, s + k, 0, 7); g.fill(); } }; g.fillStyle = g.strokeStyle = '#1a1a1c'; blob(2.4); g.fillStyle = g.strokeStyle = '#fff'; blob(0); void r; }), ND, 1);
    dents = layer(tex('bl:dent', 128, (g, w) => { // a hollow: dark at the top edge, light at the lower one, thick outline and a few cracks
      const r = SC.rng(11), c = w / 2; g.clearRect(0, 0, w, w); g.strokeStyle = '#1a1816'; g.lineCap = 'round'; for (let i = 0; i < 7; i++) { let a = i / 7 * 2 * PI + r() * 0.5, x = c + Math.cos(a) * w * 0.24, y = c + Math.sin(a) * w * 0.24; g.lineWidth = 4 - r() * 1.5; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * w * 0.065; y += Math.sin(a) * w * 0.065; g.lineTo(x, y); } g.stroke(); }
      star(g, c, w * 0.31, 1, 18, r); g.fillStyle = '#1a1816'; g.fill(); const q = g.createLinearGradient(0, c - w * 0.26, 0, c + w * 0.26); q.addColorStop(0, '#3b3632'); q.addColorStop(0.55, '#7d756c'); q.addColorStop(1, '#c9c1b5'); star(g, c, w * 0.27, 1, 18, SC.rng(12)); g.fillStyle = q; g.fill(); g.fillStyle = 'rgba(30,26,24,.55)'; g.beginPath(); g.ellipse(c, c - w * 0.03, w * 0.13, w * 0.1, 0, 0, 7); g.fill(); }), ND, 2);
    drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), SC.patch(new THREE.MeshStandardMaterial({ roughness: 0.4 })), NP); drops.frustumCulled = false; for (let i = 0; i < NP; i++) { bits.push({ life: 0 }); drops.setMatrixAt(i, ZERO); drops.setColorAt(i, C.set(0xffffff)); } drops.visible = false; SC.scene.add(drops); for (let i = 0; i < ND; i++) splats.setColorAt(i, C.set(0xffffff));
  }
  SC.on('furnished', () => { if (!SC.shot) layers(); }); // js/core/warm.js gets them ready, so that the first shot does not stop the picture
  function stick(layer, i, p, n, size, up) { Q.setFromUnitVectors(Z, n); if (!up) Q.multiply(Q2.setFromAxisAngle(Z, rnd() * 6.28)); layer.setMatrixAt(i, M.compose(A.copy(p).addScaledVector(n, layer === dents ? 0.005 : 0.0035), Q, B.set(size, size, size))); layer.instanceMatrix.needsUpdate = layer.visible = true; }
  function paint(p, n, size, c) { layers(); stick(splats, sn, p, n, size); splats.setColorAt(sn, lin(c)); splats.instanceColor.needsUpdate = true; sn = (sn + 1) % ND; }
  function dent(p, n, size) { layers(); stick(dents, dn, p, n, size, Math.abs(n.y) < 0.5); dn = (dn + 1) % ND; }
  function spray(p, n, count, speed, cols, size, life) { layers(); for (let i = 0; i < count; i++) { const b = bits[pn], a = rnd() * 6.28, u = rnd() * 2 - 1, s = Math.sqrt(1 - u * u), v = speed * (0.3 + rnd() * 0.7); Object.assign(b, { x: p.x, y: p.y, z: p.z, vx: (Math.cos(a) * s * 0.8 + n.x) * v, vy: (u * 0.8 + n.y) * v + 0.8, vz: (Math.sin(a) * s * 0.8 + n.z) * v, r: size * (0.5 + rnd()), life: life * (0.6 + rnd() * 0.6), f: SC.floorAt(p.x, p.z, p.y, 0.3) }); drops.setColorAt(pn, lin(cols[i % cols.length])); pn = (pn + 1) % NP; } drops.instanceColor.needsUpdate = true; drops.visible = true; }
  function word(k, p) {
    const o = BOOM[k], t = tex('bl:word' + k, 256, (g, w) => { const c = w / 2, r = SC.rng(40 + k); g.clearRect(0, 0, w, w); star(g, c, w * 0.49, 1, 26, SC.rng(40 + k)); g.fillStyle = INK; g.fill(); star(g, c, w * 0.45, 1, 26, SC.rng(40 + k)); g.fillStyle = o.colour; g.fill(); star(g, c, w * 0.34, 1, 26, r); g.fillStyle = '#fff6c9'; g.fill(); g.save(); g.translate(c, c); g.rotate(-0.12); g.font = '900 ' + (o.word.length > 5 ? 44 : 54) + 'px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = INK; g.strokeText(o.word, 0, 0); g.fillStyle = o.colour; g.fillText(o.word, 0, 0); g.restore(); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.position.set(p.x, p.y + 0.35, p.z); s.renderOrder = 7; s.scale.setScalar(0.01); SC.scene.add(s); words.push({ s, t: 0, r: o.r });
  }
  const blobGeo = () => (blobGeo.g = blobGeo.g || new THREE.SphereGeometry(1, 10, 8)), blobMat = {};
  function blob(from, to, k, end) { layers(); const o = KINDS[k], g = new THREE.Group(), r = [0.03, 0.022, 0.07][k], m = (blobMat[k] = blobMat[k] || [new THREE.MeshBasicMaterial({ color: lin(o.colour) }), new THREE.MeshBasicMaterial({ color: 0x0b0b0d, side: BACK })]); [r, r + 0.007].forEach((q, i) => { const s = new THREE.Mesh(blobGeo(), m[i]); s.scale.set(q, q, q * (k === 2 ? 1.2 : 3)); g.add(s); }); g.position.copy(from); g.lookAt(to); SC.scene.add(g); blobs.push({ g, from: from.clone(), to: to.clone(), t: 0, len: Math.max(0.02, from.distanceTo(to) / (o.speed || 48)), end }); }

  /* ---------- a shot ---------- */
  const FAR = 45, vec = (q) => (q.isVector3 ? q.clone() : V(q[0], q[1], q[2]));
  function normal(o, p) { const x = p.x - o.x, z = p.z - o.z, l = [x * o.c - z * o.s, p.y - o.y, x * o.s + z * o.c], gap = [o.hx, o.hy, o.hz].map((h, i) => Math.abs(h - Math.abs(l[i]))), k = gap.indexOf(Math.min(...gap)), s = Math.sign(l[k]) || 1; return k === 0 ? V(o.c * s, 0, -o.s * s) : k === 1 ? V(0, s, 0) : V(o.s * s, 0, o.c * s); }
  // through the glass of a door that is broken already
  function solidHit(o, d) { let from = o.clone(), gone = 0; for (let i = 0; i < 5; i++) { const a = SC.pick(FAR - gone, from, d, true); if (!a) return null; a.t += gone; const f = a.ref, l = a.local, zone = f && f.glass && l && l.x > 0.09 && l.x < (f.lw || 0.95) - 0.09 && l.y > 0.13 && l.y < (f.lh || 2) - 0.1; if (zone && !f.glass.broken) a.door = f; if (zone && f.glass.broken) { gone = a.t + 0.07; from = o.clone().addScaledVector(d, gone); continue; } return a; } return null; }
  function friend(o, d, max, but) { let best = null, bt = max; if (SC.net && SC.net.players) SC.net.players.forEach((p) => { if (p.id === but || p.hp === 0 || p.pos.y < -50) return; const x = p.pos.x - o.x, z = p.pos.z - o.z, h = d.x * d.x + d.z * d.z || 1e-6, t = (x * d.x + z * d.z) / h; if (t < 0.1 || t > bt) return; if (Math.hypot(o.x + d.x * t - p.pos.x, o.z + d.z * t - p.pos.z) > 0.3) return; const y = o.y + d.y * t - p.pos.y; if (y < 0 || y > (p.crouch || p.sit ? 1.3 : 1.85)) return; bt = t - 0.2; best = p; }); return best && { player: best, t: bt }; }
  function trace(o, d, max, but) {
    let a = solidHit(o, d), t = a ? a.t : max; const g = SC.glass && SC.glass.ray(o, d, Math.min(max, t + 0.06)), f = friend(o, d, Math.min(t, g ? g.t : 1e9), but); if (f) return { t: f.t, player: f.player, n: d.clone().negate() }; if (g) return { t: g.t, pane: g.pane, n: d.clone().negate() }; if (!a) return { t: max, none: true, n: d.clone().negate() };
    return { t, ref: a.ref, door: a.door, wall: !a.ref && !!a.col, n: a.col ? normal(a.col, o.clone().addScaledVector(d, t)) : d.clone().negate() };
  }
  // the shot arrives. mine: this computer also moves things and breaks glass
  function land(k, o, d, h, p, mine) {
    const K1 = KINDS[k]; if (K1.boom) { if (mine) bang(K1.boom, p.clone().addScaledVector(h.n, 0.05), true); if (h.wall && !SC.glass.hole(p)) { paint(p, h.n, K1.splat, K1.colour); dent(p, h.n, K1.dent); } return; }
    if (h.none) return; if (h.wall && !SC.glass.hole(p)) { paint(p, h.n, K1.splat * (0.8 + rnd() * 0.4), K1.colour); dent(p, h.n, K1.dent * (0.85 + rnd() * 0.3)); }
    spray(p, h.n, k ? 5 : 9, 1.8, [K1.colour], 0.014, 0.6); SC.sound('splat', { at: [p.x, p.y, p.z], vol: k ? 0.35 : 0.5 }); if (!mine) return;
    if (h.pane) SC.glass.smash(h.pane); else if (h.door) SC.glass.door(h.door); else if (h.ref && h.ref.kind === 'thing') shove(h.ref, d, K1.push, p);
  }
  function shove(r, d, v, p) { if (r.gone || r.fixed || r.heldBy || r === SC.held || r.mass > 45) return; SC.promote(r); r.follow = false; const b = SC.bodyOf(r); if (!b) return; b.wakeUp(); const m = v / Math.sqrt(1 + r.mass / 1.5); b.velocity.x += d.x * m; b.velocity.y += d.y * m + m * 0.25; b.velocity.z += d.z * m; if (p) b.angularVelocity.set((rnd() - 0.5) * m * 3, (rnd() - 0.5) * m * 3, (rnd() - 0.5) * m * 3); SC.wakeNear(r); }
  const muzzleOf = (r) => { if (!r || !r.obj || !r.def.muzzle) return null; r.obj.updateMatrixWorld(true); return r.obj.localToWorld(V(0, r.def.muzzle[0], -r.def.muzzle[1])); };
  function shoot(r, k) {
    const q = KINDS[k], o = SC.camera.position.clone(), d = V((rnd() - 0.5) * 2 * q.spread, (rnd() - 0.5) * 2 * q.spread, -1).normalize().applyQuaternion(SC.camera.quaternion), h = trace(o, d, FAR), p = o.clone().addScaledVector(d, h.t), from = muzzleOf(r) || o.clone().addScaledVector(d, 0.4); if (from.distanceTo(o) > h.t) from.copy(o).addScaledVector(d, h.t * 0.5);
    r.kick = Math.min(1.6, (r.kick || 0) + q.kick); SC.sound(q.sound, { vol: 0.55 }); blob(from, p, k, () => land(k, o, d, h, p, true));
    if (SC.net) { SC.net.shot(k, [o.x, o.y, o.z], [p.x, p.y, p.z], h.player && !q.boom ? h.player.id : 0); if (h.player && !q.boom) SC.net.emitHit(h.player); }
  }

  /* ---------- a bang ---------- */
  function bang(k, p, mine, by) {
    if (mine && SC.net) SC.net.boom(k, [p.x, p.y, p.z]); const o = BOOM[k], at = [p.x, p.y, p.z], cols = k === 2 ? [MA, YE, CY, LI, OR] : [o.colour, o.colour, '#ffffff']; SC.sound(k === 2 ? 'cork' : 'kaboom', { at, vol: k === 2 ? 0.9 : 1 }); word(k, p); spray(p, V(0, 0.4, 0), k === 2 ? 70 : 45, k === 2 ? 5 : 6, cols, k === 2 ? 0.016 : 0.03, 1.4);
    if (k !== 2) [V(1, 0, 0), V(-1, 0, 0), V(0, 0, 1), V(0, 0, -1), V(0, -1, 0), V(0, 1, 0)].forEach((d) => { const a = SC.pick(1.7, p, d, true); if (a && !a.ref && a.col && !SC.glass.hole(a.point)) { const n = normal(a.col, a.point); paint(a.point, n, 1.5 - a.t * 0.5, o.colour); if (k === 0 || k === 3) dent(a.point, n, 0.5 - a.t * 0.15); } });
    const dx = pl.pos.x - p.x, dz = pl.pos.z - p.z, dy = pl.pos.y + 0.9 - p.y, l = Math.hypot(dx, dy, dz); if (l < o.r && SC.fight) { const dir = V(dx, dy, dz).normalize(), a = SC.pick(l, p.clone(), dir, true), free = !a || a.t > l - 0.35 || (a.ref && a.ref.kind === 'thing'); if (free) { if (o.dmg) SC.fight.hurt(Math.max(4, Math.round(o.dmg * (1 - l / o.r) + 4)), by); if (!SC.fight.down) { pl.vel.x += dx / l * o.push * 0.4; pl.vel.z += dz / l * o.push * 0.4; } } }
    if (!mine) return; if (k !== 2) SC.glass.near(at, o.r * 0.8).forEach((q) => SC.glass.smash(q)); if (k !== 2) SC.glass.leaves.forEach((q) => { if (Math.hypot(q.f.x - p.x, q.f.z - p.z) < o.r * 0.7 && Math.abs(q.f.y + 1 - p.y) < 2) SC.glass.door(q.f); });
    [...SC.things.values()].forEach((r) => { if (r.gone || r.fixed || r.def.fire) return; const d = V(r.x - p.x, r.y + r.size.h / 2 - p.y, r.z - p.z), q = d.length(); if (q < o.r && q > 0.01) shove(r, d.normalize(), o.push * (1 - q / o.r), p); });
  }
  const armed = new Set();
  SC.on('throw', (r) => { if (BOMBS[r.type] && !r.data.fuse) { r.data.fuse = 1.9; r.data.beep = 0; armed.add(r); } });

  /* ---------- every frame ---------- */
  let cool = 0, down = false;
  function label(r, k) { const q = KINDS[k], d = r.data; r.name = q.name + '  ' + (d.reload > 0 ? 'reloading' : d.ammo + ' / ' + q.mag); }
  function reload(r) { const k = kindOf(r); if (k < 0 || r.data.reload > 0 || r.data.ammo === KINDS[k].mag) return; r.data.reload = 1; SC.sound('switch', { vol: 0.5 }); }
  KINDS.forEach((q) => { SC.types[q.type].useHeld = reload; });
  SC.tick((dt) => {
    cool = Math.max(0, cool - dt); const r = SC.held, k = kindOf(r);
    if (k >= 0) {
      const q = KINDS[k], d = r.data; if (d.ammo == null) d.ammo = q.mag; r.kick = Math.max(0, (r.kick || 0) - dt * (4 + (r.kick || 0) * 5)); if (r.kick < 0.01) r.kick = 0;
      if (d.reload > 0) { d.reload -= dt / q.reload; if (d.reload <= 0) { d.reload = 0; d.ammo = q.mag; SC.sound('click', { vol: 0.6 }); } }
      else if (SC.trigger && !SC.paused && cool <= 0 && (q.auto || !down)) { if (d.ammo > 0) { d.ammo--; cool = q.every; shoot(r, k); } if (!d.ammo) reload(r); }
      label(r, k);
    } down = SC.trigger;
    armed.forEach((b) => { if (b.gone || b.follow || b.heldBy) { armed.delete(b); if (!b.gone) b.data.fuse = 0; return; } const d = b.data, f0 = d.fuse; d.fuse -= dt; d.beep -= dt; if (d.beep <= 0) { d.beep = 0.1 + d.fuse * 0.16; SC.sound('blip', { at: [b.x, b.y, b.z], vol: 0.4, f: 1500 - d.fuse * 300, len: 0.05 }); } if (b.obj && b !== SC.held) b.obj.scale.setScalar(1 + 0.14 * Math.max(0, Math.sin(f0 * f0 * 9))); if (d.fuse > 0) return; armed.delete(b); if (b === SC.held) SC.drop(); const p = V(b.x, b.y + b.size.h / 2, b.z), kk = BOMBS[b.type].k; SC.remove(b); bang(kk, p, true); });
    for (let i = blobs.length - 1; i >= 0; i--) { const b = blobs[i]; b.t += dt / b.len; if (b.t >= 1) { SC.scene.remove(b.g); blobs.splice(i, 1); b.end(); } else b.g.position.lerpVectors(b.from, b.to, b.t); }
    for (let i = words.length - 1; i >= 0; i--) { const w = words[i]; w.t += dt; const u = w.t, s = (u < 0.14 ? u / 0.14 * 1.15 : u < 0.22 ? 1.15 - (u - 0.14) / 0.08 * 0.15 : 1) * Math.min(1.7, w.r * 0.55); if (SC.reduced) w.s.material.opacity = 0.7; w.s.scale.setScalar(Math.max(0.01, s * (u > 0.75 ? Math.max(0, 1 - (u - 0.75) / 0.2) : 1))); if (u > 0.95) { SC.scene.remove(w.s); w.s.material.dispose(); words.splice(i, 1); } }
    if (drops && drops.visible) { let any = false; bits.forEach((b, i) => { if (b.life <= 0) return; b.life -= dt; any = true; b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.f + b.r) { b.y = b.f + b.r * 0.4; b.vx = b.vy = b.vz = 0; } const s = b.life <= 0 ? 0 : b.r * Math.min(1, b.life * 4); drops.setMatrixAt(i, M.makeScale(s, s, s).setPosition(b.x, b.y, b.z)); }); drops.instanceMatrix.needsUpdate = true; if (!any) drops.visible = false; }
  });
  const who = (p) => SC.net.nameOf(p.look, p.id);
  SC.on('net', (e) => {
    if (e.type === 'shot') { const q = KINDS[e.k], o = vec(e.o), p = vec(e.h), d = p.clone().sub(o), l = d.length() || 1; d.divideScalar(l); const gun = e.player.holding || [...SC.things.values()].find((r) => r.heldBy === e.player.id), from = (gun && muzzleOf(gun)) || o.clone().addScaledVector(d, 0.4); let h = e.to ? { t: l, player: true, n: d.clone().negate() } : trace(o, d, l + 0.3, e.player.id); if (!e.to && Math.abs(h.t - l) > 0.5) h = { none: true, n: d.clone().negate() }; if (from.distanceTo(o) > l) from.copy(o); SC.sound(q.sound, { at: [from.x, from.y, from.z], vol: 0.8 }); blob(from, p, e.k, () => land(e.k, o, d, h, p, false)); if (e.me && SC.fight) SC.fight.hurt(q.dmg, who(e.player)); }
    if (e.type === 'boom') bang(e.k, vec(e.at), false, who(e.player));
  });
  const wipe = () => { [dents, splats].forEach((m) => { if (!m) return; for (let i = 0; i < ND; i++) m.setMatrixAt(i, ZERO); m.instanceMatrix.needsUpdate = true; }); }; SC.on('rebuilt', wipe);
  SC.blasters = { KINDS, BOMBS, kindOf, trace, bang, wipe, colours: { OR, GR, DK, INK, CY, LI, MA, YE }, part, tube, ball, flat, ink, get marks() { return [dn, sn]; } };
})();
