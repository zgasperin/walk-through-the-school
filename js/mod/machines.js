/* The north wall of the north corridor: the hot drinks machine, the closed doors of the cafeteria and the kitchen and the
   place where plates are returned. The drinks machine was taken out of kitchen.js, which is in school-removed. */
(function () {
  const SC = window.SC, K = SC.K, PI = Math.PI, DEG = PI / 180;
  // Small food items and controls share a lower-resolution sphere.
  function smallRound(g, r, x, y, z, m, o) {
    const q = K.sphere(g, r, x, y, z, m, o);
    q.geometry = K.geo('kt:round', () => new THREE.SphereGeometry(1, 10, 7));
    return q;
  }
  const col = { steel: '#bfc4c6', steelD: '#878d91', dark: '#2b2e32', black: '#141518', white: '#e9e8e3', wood: '#b98748', red: '#b02a22', yellow: '#e3c455' };
  const M = (c, metal) => K.mat(c, metal ? { rough: 0.35, metal: 0.7 } : { rough: 0.6 });
  const steel = () => M(col.steel, 1), steelD = () => M(col.steelD, 1), black = () => M(col.black), dark = () => M(col.dark), white = () => M(col.white), wood = () => M(col.wood);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (l) => l[Math.floor(Math.random() * l.length)];
  const say = (t) => SC.say(t), snd = (n, at, vol) => SC.sound(n, { at, vol: vol == null ? 0.5 : vol });

  /* ---------- one mesh for many colours: the colour goes into the corners of the triangles ---------- */
  let flats = null;
  const flatMats = () => (flats = flats || [new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.7 }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0 })].map((m) => { if (SC.tx && window.RE.surf) m.userData.surf = -1; return SC.patch(m); }));
  function flat(g, one) { // one: 1 = everything matt, 2 = everything metal, otherwise two meshes
    g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), out = new THREE.Group(), rest = new THREE.Group(), l = [[], []], A = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3(), keep = [];
    g.traverse((o) => { if (!o.isMesh) return; const m = o.material; if (m.map || m.transparent || !m.isMeshStandardMaterial || (m.emissive && m.emissive.getHex())) keep.push(o); else l[one ? 2 - one : m.metalness > 0.4 ? 0 : 1].push(o); });
    l.forEach((list, k) => {
      if (!list.length) return; let nv = 0, ni = 0; list.forEach((o) => { nv += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; });
      const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), S = flatMats()[k].userData.surf == null ? null : new Float32Array(nv * 3); let a = 0, b = 0;
      list.forEach((o) => {
        const e = o.geometry, p = e.attributes.position, n = e.attributes.normal, c = o.material.color; A.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(A);
        for (let i = 0; i < p.count; i++) { const j = (a + i) * 3; v.fromBufferAttribute(p, i).applyMatrix4(A).toArray(P, j); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize().toArray(Q, j); C[j] = c.r; C[j + 1] = c.g; C[j + 2] = c.b; }
        if (S) { const t = new THREE.Mesh(e, o.material); t.position.setFromMatrixPosition(A); t.quaternion.copy(o.quaternion); t.scale.copy(o.scale); S.set(window.RE.sfPart(t, o.material.userData.surf).geometry.attributes.sfU.array, a * 3); }
        const q = e.index ? e.index.count : p.count; for (let i = 0; i < q; i++) I[b + i] = a + (e.index ? e.index.getX(i) : i); a += p.count; b += q;
      });
      const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(P, 3)); e.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); e.setAttribute('color', new THREE.BufferAttribute(C, 3)); e.setIndex(new THREE.BufferAttribute(I, 1)); if (S) e.setAttribute('sfU', new THREE.BufferAttribute(S, 3));
      const m = new THREE.Mesh(e, flatMats()[k]); m.userData.noBake = true; out.add(m);
    });
    if (keep.length) { keep.forEach((o) => { const m = A.multiplyMatrices(inv, o.matrixWorld).clone(); o.removeFromParent(); m.decompose(o.position, o.quaternion, o.scale); rest.add(o); }); K.bake(rest).children.slice().forEach((o) => out.add(o)); }
    return out;
  }
  const make = (fn, one) => { const g = new THREE.Group(); fn(g); return flat(g, one); };
  const type = (n, d) => { const b = d.build, one = d.one || 1; if (b) d.build = (g, w, h, dd, S, p, it) => { make((q) => b(q, w, h, dd, S, p, it), one).children.slice().forEach((c) => g.add(c)); }; SC.type(n, d); };

  /* ---------- steam, smoke and splashes: one cloud of points ---------- */
  const NP = 200, puffs = []; let cloud = null;
  function puff(x, y, z, o) { if (puffs.length >= NP) puffs.shift(); puffs.push(Object.assign({ x, y, z, vx: (Math.random() - 0.5) * 0.08, vy: 0.35, vz: (Math.random() - 0.5) * 0.08, s: 0.07, gs: 0.13, t: 0, life: 1.6, c: 0.95, a: 0.3, g: 0 }, o)); }
  const steam = (x, y, z, k) => puff(x, y, z, { a: 0.24 * (k || 1) }), smoke = (x, y, z) => puff(x, y, z, { c: 0.16, a: 0.45, life: 2.4, gs: 0.18, vy: 0.45 });
  function splash(x, y, z, n) { for (let i = 0; i < (n || 8); i++) puff(x, y, z, { vx: (Math.random() - 0.5) * 1.2, vy: 0.6 + Math.random(), vz: (Math.random() - 0.5) * 1.2, g: 6, s: 0.03, gs: 0, life: 0.5, a: 0.6 }); }
  function drawPuffs(dt) {
    if (!cloud) {
      if (!puffs.length) return; const g = new THREE.BufferGeometry(), at = (n, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(NP * k), k)); at('position', 3); at('pc', 4); at('ps', 1);
      cloud = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 700 } }, vertexShader: 'attribute vec4 pc; attribute float ps; uniform float uH; varying vec4 v; void main(){ v = pc; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_PointSize = ps * uH / max(0.1, -m.z); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec4 v; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d) * v.a; if (a < 0.01) discard; gl_FragColor = vec4(v.rgb, a); }' }));
      cloud.frustumCulled = false; SC.scene.add(cloud);
    }
    const p = cloud.geometry.attributes, cam = SC.camera; let n = 0;
    for (let i = puffs.length - 1; i >= 0; i--) { const q = puffs[i]; q.t += dt; if (q.t > q.life) puffs.splice(i, 1); }
    puffs.forEach((q) => { q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const k = q.t / q.life; p.position.setXYZ(n, q.x, q.y, q.z); p.pc.setXYZW(n, q.c, q.c, q.c, q.a * Math.min(1, k * 6) * (1 - k)); p.ps.setX(n, q.s + q.gs * q.t); n++; });
    cloud.visible = n > 0; cloud.geometry.setDrawRange(0, n); p.position.needsUpdate = p.pc.needsUpdate = p.ps.needsUpdate = true; cloud.material.uniforms.uH.value = SC.renderer.domElement.height * cam.projectionMatrix.elements[5] / 2;
  }

  /* ---------- things ---------- */
  const all = {}, reg = (r) => { if (r) (all[r.type] = all[r.type] || []).push(r); return r; }, live = (t) => (all[t] = (all[t] || []).filter((r) => !r.gone));
  const spawn = (t, p, o, v) => reg(SC.spawn(t, p[0], p[1], p[2], o, v || [0, 0, 0]));
  function limited(t, n) { const l = live(t); while (l.length >= n) { const i = l.findIndex((r) => r !== SC.held); if (i < 0) break; SC.remove(l.splice(i, 1)[0]); } }
  // Replace a thing by another one in the same place, in the hand too.
  function swap(rec, t, o) { const h = SC.held === rec, p = [rec.x, rec.y + 0.004, rec.z]; o = Object.assign({ rot: rec.rot }, o); SC.remove(rec); if (!t) return null; const n = spawn(t, p, o); if (n && h) SC.grab(n); return n; }
  const DRINK = [['Coffee', '#2a160c'], ['Coffee with milk', '#a97648'], ['Cocoa', '#5b2f1b'], ['Fruit tea', '#a5321f'], ['Vegetable soup', '#d08a2c']];
  type('kt_cup', { label: 'Paper cup', size: [0.076, 0.095, 0.076], mass: 0.18, round: 'cyl', props: { c: 0, e: 0 }, heldTip: 'E: drink', tip: 'E: drink',
    build(g, w, h, d, S, p) { const c = p.e ? '#cfc9bd' : DRINK[p.c][1]; K.cyl(g, 0.027, h, 0, h / 2, 0, M('#efe9dc'), { r2: 0.037, seg: 14 }); K.cyl(g, 0.0315, 0.034, 0, 0.045, 0, M('#1d1c1e'), { r2: 0.0352, seg: 14 }); K.cyl(g, 0.034, 0.002, 0, h - 0.0005, 0, M(c), { seg: 14 }); },
    use: drink, useHeld: drink });
  function drink(rec) { const p = rec.it.props; if (p.e) { say('The cup is empty.'); return; } snd('gulp', [rec.x, rec.y, rec.z], 0.6); say(DRINK[p.c][0] + '. ' + pick(['That warms you up.', 'Careful, it was hot.', 'Just right.', 'Good!'])); swap(rec, 'kt_cup', { props: { c: 0, e: 1 }, name: 'Empty cup' }); }
  type('kt_coin', { label: 'Coin', size: [0.034, 0.006, 0.034], mass: 0.05, round: 'cyl', heldTip: 'E: toss the coin', build(g, w, h) { K.cyl(g, 0.017, h, 0, h / 2, 0, M('#c9a94e', 1), { seg: 18 }); K.cyl(g, 0.012, h + 0.0006, 0, h / 2, 0, M('#b9bec1', 1), { seg: 18 }); }, one: 2,
    useHeld(rec) { SC.drop(); if (rec.b) { rec.b.velocity.set(0, 3.4, 0); rec.b.angularVelocity.set(22, 0, 0); } snd('coin', [rec.x, rec.y, rec.z], 0.5); SC.after(0.75, () => say(Math.random() < 0.5 ? 'Heads!' : 'Tails!')); }, hit(rec, v) { if (v > 0.8) snd('coin', [rec.x, rec.y, rec.z], clamp(v / 8, 0.08, 0.5)); } });
  // A place in the room for one appliance: its own space has the front at +z.
  function spot(R, x, y, z, rot) {
    const c = Math.cos(rot * DEG), s = Math.sin(rot * DEG), at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
    const P = { R, rot, draw(g, fn) { const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = rot * DEG; g.add(q); fn(q); }, solids(l) { l.forEach((b) => SC.solidAt(R.x0 + x, R.y0 + y, R.z0 + z, rot, b)); },
      world(a, h, b) { const q = at(a, b); return [R.x0 + q[0], R.y0 + y + h, R.z0 + q[1]]; }, vec(a, h, b) { return [a * c + b * s, h, -a * s + b * c]; },
      fix(o) { const q = at(o.x || 0, o.z || 0), f = Object.assign(Object.create(null), o, { x: q[0], y: y + (o.y || 0), z: q[1], rot: rot + (o.rot || 0) }); return R.fixture(f); }, add(obj, a, h, b) { const q = at(a || 0, b || 0); return R.add(obj, q[0], y + (h || 0), q[1], rot); } };
    return P;
  }
  const basic = (o) => new THREE.MeshBasicMaterial(Object.assign({ toneMapped: false }, o));
  const picture = (key, w, h, draw) => basic({ map: K.canvasTex('kt:' + key, w, h, draw) });
  const plane = (w, h, m) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);

  let started = false, slow = 0;
  function start() {
    if (started) return; started = true;
    SC.tick((dt) => {
      if (puffs.length || (cloud && cloud.visible)) drawPuffs(dt);
      slow += dt; if (slow < 0.2) return; const s = slow; slow = 0;
      (all.kt_cup || []).forEach((r) => { if (!r.gone && r.data.hot > 0 && r.room.seen === 2) { r.data.hot -= s; if (Math.random() < 0.35) steam(r.x, r.y + 0.1, r.z, 0.55); } });
    });
  }

  SC.fill('G-CN', (R) => {
    start(); const X = (wx) => wx + 3; // world x -> room x
    R.scene((g0) => {
      const g = new THREE.Group();
      // wooden pillar between the round windows and the hydrant, next to its riser pipe
      K.box(g, 0.24, 3, 0.06, X(7.58), 0, 0.03, M('#a8763a'));
      // socket, cable and white gas bottle between the cafeteria door and the drinks machine
      K.box(g, 0.08, 0.08, 0.02, X(10.94), 0.5, 0.01, white()); K.tube(g, [[X(10.94), 0.54, 0.03], [X(10.95), 0.3, 0.08], [X(11.0), 0.12, 0.1], [X(11.14), 0.2, 0.08]], 0.006, black(), { seg: 5 }); K.cyl(g, 0.05, 0.36, X(11.04), 0.18, 0.12, white(), { seg: 14 }); smallRound(g, 0.05, X(11.04), 0.36, 0.12, white()); K.cyl(g, 0.016, 0.08, X(11.04), 0.43, 0.12, dark(), { seg: 8 });
      // white partition and white pillar block on both sides of the plate return
      K.box(g, 0.18, 3, 0.85, X(11.99), 0, 0.425, white()); K.box(g, 0.24, 3, 0.87, X(14.74), 0, 0.435, white());
      g0.add(flat(g));
    }, [[X(7.46), 0, 0, X(7.7), 3, 0.06], [X(11.9), 0, 0, X(12.08), 3, 0.85], [X(14.62), 0, 0, X(14.86), 3, 0.87]]);
    drinks(R, spot(R, X(11.5), 0, 0.4, 0));
    cafeDoor(R, spot(R, X(9.925), 0, 0, 0));
    plainDoor(R, spot(R, X(18.09), 0, 0, 0), 'Kitchen door', 'KUHINJA', 'The kitchen is closed.');
    plainDoor(R, spot(R, X(21.19), 0, 0, 0), 'Door', null, 'Closed. This is part of the kitchen.');
    plateReturn(R, X);
  });

  /* ---------- closed doors: nothing behind them ---------- */
  const veneer = () => K.mat('#b2702a', { rough: 0.5, tex: 'wood' }), frameW = () => K.mat('#a06a30', { rough: 0.55, tex: 'wood' }), frameD = () => M('#2e2019');
  function handle(q, x, z) { K.box(q, 0.045, 0.22, 0.012, x, 0.9, z, steel()); K.cyl(q, 0.01, 0.05, x, 1.03, z + 0.025, steel(), { axis: 'z', seg: 8 }); K.box(q, 0.12, 0.02, 0.016, x - 0.05, 1.02, z + 0.048, steel()); }
  function shut(P, name, obj, w, h, txt) {
    let shaking = false; const at = () => P.world(0, 1.1, 0.1);
    const rattle = () => { if (shaking) return; shaking = true; const z0 = obj.position.z; SC.animate(0.4, (k) => { obj.position.z = z0 + Math.sin(k * PI * 9) * 0.006 * (1 - k); obj.updateMatrixWorld(true); }, () => { shaking = false; obj.position.z = z0; obj.updateMatrixWorld(true); }); };
    P.fix({ name, obj, boxes: [[w, h, 0.08, 0, 0, 0.04]], tip: 'E: try the door', use() { snd('knock', at(), 0.5); rattle(); say(txt); }, hit(f, r, v) { if (r && r !== SC.held) { snd('knock', at(), clamp(v / 8, 0.1, 0.8)); rattle(); } } });
  }
  // wooden double door of the cafeteria: wide leaf and narrow leaf, grey glass above, boards below
  function cafeDoor(R, P) {
    const g = make((q) => {
      const f = frameW(), w = veneer(), pane = M('#59616a'), gap = M('#1c130c');
      [-0.885, 0.885, 0.295].forEach((x) => K.box(q, 0.08, 2.14, 0.08, x, 0, 0.04, f)); K.box(q, 1.85, 0.09, 0.085, 0, 2.14, 0.0425, f);
      [[-0.845, 0.255], [0.335, 0.845]].forEach(([a, b]) => { const c = (a + b) / 2, l = b - a; K.box(q, l, 2.14, 0.012, c, 0, 0.012, gap);
        [a + 0.05, b - 0.05].forEach((x) => K.box(q, 0.09, 2.12, 0.04, x, 0.008, 0.035, w)); [[0.008, 0.14], [0.98, 0.13], [2.02, 0.108]].forEach(([y, k]) => K.box(q, l - 0.19, k, 0.04, c, y, 0.035, w));
        for (let i = 0; i < 6; i++) K.box(q, l - 0.19, 0.13, 0.028, c, 0.15 + i * 0.139, 0.031, w); K.box(q, l - 0.19, 0.91, 0.01, c, 1.11, 0.03, pane); });
      handle(q, 0.19, 0.061);
    }, 1);
    shut(P, 'Cafeteria door', g, 1.85, 2.23, 'The cafeteria is closed.');
  }
  function plainDoor(R, P, name, label, txt) {
    const g = make((q) => {
      const f = frameD(), w = veneer(); [-0.52, 0.52].forEach((x) => K.box(q, 0.08, 2.1, 0.08, x, 0, 0.04, f)); K.box(q, 1.12, 0.09, 0.085, 0, 2.1, 0.0425, f);
      K.box(q, 0.952, 2.092, 0.04, 0, 0.006, 0.028, w); [0.22, 1.05, 1.8].forEach((y) => K.cyl(q, 0.011, 0.1, -0.47, y, 0.055, steel(), { seg: 8 })); handle(q, 0.39, 0.054);
      if (label) { const s = plane(0.34, 0.085, new THREE.MeshStandardMaterial({ roughness: 0.6, map: K.canvasTex('kt:door:' + label, 256, 64, (c, W, H) => { c.fillStyle = '#f0efea'; c.fillRect(0, 0, W, H); c.fillStyle = '#26282a'; c.font = '600 38px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, W / 2, H / 2 + 2); }) })); s.position.set(0, 1.58, 0.05); q.add(s); }
    }, 1);
    shut(P, name, g, 1.12, 2.19, txt);
  }

  /* ---------- plate return: opening in the wall, two counters with bins under their tops, signs ---------- */
  const DISH = /^(lunch_tray|plate|mug|glass_cup|kt_cup|fork)$/;
  const WASTE = [['BIO', /apple|banana|fruit|food|plant/], ['KRUH', /bread|sandwich/], ['PLASTIKA', /bottle|juice|plastic|cup|snack|can$|packag/], ['PAPIR', /paper|notice|brochure|book|sheet|carton|card|poster/]];
  const small = (r) => r && r.kind === 'thing' && !r.gone && !r.fixed && !r.def.noGrab && r.mass < 3 && Math.max(r.size.w, r.size.h, r.size.d) <= 0.44;
  const fitsHole = (r) => small(r) && (r.type === 'kt_cup' || !DISH.test(r.type)) && Math.max(r.size.w, r.size.h, r.size.d) <= 0.32;
  function label(text, color, w, h, bg) { return plane(w, h, new THREE.MeshStandardMaterial({ roughness: 0.7, map: K.canvasTex('kt:lid:' + text, 256, 80, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.fillStyle = color; c.font = '700 46px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H / 2 + 3); }) })); }
  function sign(text, color) {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.7, transparent: true, alphaTest: 0.5, map: K.canvasTex('kt:sign:' + text, 192, 192, (c) => { c.clearRect(0, 0, 192, 192); c.fillStyle = '#dfe6ee'; c.beginPath(); c.arc(96, 96, 94, 0, 7); c.fill(); c.textAlign = 'center'; c.fillStyle = '#1d1f22'; c.font = '700 32px Arial'; c.fillText(text, 96, 56, 160); c.fillStyle = color; c.beginPath(); c.moveTo(62, 68); c.lineTo(130, 68); c.lineTo(130, 128); c.lineTo(96, 170); c.lineTo(62, 128); c.fill(); c.fillStyle = '#f4f4f0'; c.fillRect(78, 96, 36, 14); }) });
    return plane(0.2, 0.2, m);
  }
  function plateReturn(R, X) {
    const H = 0.82, holes = []; // world places of the four holes
    const gone = (r, at, snds, txt) => { SC.remove(r); snd(snds, at, 0.6); say(txt); };
    const toBin = (r, h) => { const want = WASTE.find((l) => l[1].test(r.type)); gone(r, h.at, 'plastic', r.name + ' into ' + h.name + (!want || want[0] === h.name ? '.' : '. ' + want[0] + ' would be better.')); SC.after(0.2, () => snd('drop', h.at, 0.4)); };
    const toKitchen = (r) => { const at = [R.x0 + X(13.35), R.y0 + 1.15, R.z0 + 0.1]; gone(r, at, r.type === 'lunch_tray' || r.type === 'plate' ? 'metal' : 'plastic', r.name + ' returned. Thank you!'); SC.after(0.3, () => snd('drop', at, 0.4)); };

    // the two counters: side = -1 left (west), 1 right (east)
    [[-1, 12.375, ['BIO', 'KRUH'], ['#e8c95a', '#e8c95a']], [1, 14.345, ['PLASTIKA', 'PAPIR'], ['#e8c95a', '#26272a']]].forEach(([side, wx, names, lids]) => {
      const P = spot(R, X(wx), 0, 0.425, 0), inner = -side * 0.275;
      const obj = make((q) => {
        const body = M('#2a2624'), top = M('#34302e'), slat = M('#b98748');
        K.box(q, 0.53, H - 0.12, 0.82, 0, 0.08, 0, body); K.box(q, 0.55, 0.04, 0.85, 0, H - 0.04, 0, top);
        [-0.23, 0.23].forEach((x) => [-0.38, 0.38].forEach((z) => K.cyl(q, 0.018, 0.08, x, 0.04, z, steel(), { seg: 8 })));
        for (let i = 0; i < 7; i++) K.box(q, 0.55, 0.06, 0.018, 0, 0.1 + i * 0.098, 0.416, slat);
        [-0.05, 0.05].forEach((z) => K.box(q, 0.016, 0.14, 0.016, inner, 0.52, z, steel())); K.box(q, 0.004, 0.64, 0.008, inner - side * 0.01, 0.1, 0, black());
        names.forEach((n, i) => { const z = i ? 0.19 : -0.21; K.box(q, 0.42, 0.022, 0.36, 0, H, z, M(lids[i])); K.cyl(q, 0.105, 0.003, side * 0.05, H + 0.0235, z, black(), { seg: 20 }); });
      }, 1);
      names.forEach((n, i) => {
        const z = i ? 0.19 : -0.21, t = label(n, lids[i] === '#26272a' ? '#f1f1ee' : '#1d1f22', 0.2, 0.062, lids[i]); t.rotation.set(-PI / 2, 0, -side * PI / 2); t.position.set(-side * 0.13, H + 0.0232, z); obj.add(t);
        holes.push({ name: n, x: R.x0 + X(wx), z: R.z0 + 0.425 + z, at: [R.x0 + X(wx), R.y0 + H, R.z0 + 0.425 + z] });
      });
      const mine = holes.slice(-2);
      P.fix({ name: 'Bins: ' + names.join(' and '), obj, boxes: [[0.55, H, 0.85, 0, 0, 0], [0.42, 0.022, 0.76, 0, H, -0.01]], tip: () => 'E: throw it away (' + names.join(', ') + ')',
        use(f, a) { const r = SC.held, h = mine[a && a.local && a.local.z > 0 ? 1 : 0]; if (!r) { snd('plastic', h.at, 0.3); say('Throw rubbish into the holes.'); } else if (fitsHole(r)) toBin(r, h); else say(DISH.test(r.type) ? 'Plates and trays go into the opening in the wall.' : 'That does not fit into the hole.'); } });
    });

    // the opening: wooden frame, dark sill, shutter down behind it
    const P = spot(R, X(13.35), 0, 0, 0);
    const obj = make((q) => {
      const f = frameW(), stone = M('#3a3c3e'); K.box(q, 1.26, 0.05, 0.2, 0, 0.93, 0.1, stone); [-0.59, 0.59].forEach((x) => K.box(q, 0.08, 0.44, 0.13, x, 0.98, 0.065, f)); K.box(q, 1.26, 0.09, 0.13, 0, 1.42, 0.065, f);
      K.box(q, 1.1, 0.44, 0.008, 0, 0.98, 0.004, M('#4b4f52')); for (let i = 0; i < 8; i++) K.box(q, 1.1, 0.008, 0.006, 0, 1.0 + i * 0.053, 0.01, M('#2b2e31'));
    }, 1);
    obj.add(make((q) => K.box(q, 1.04, 0.012, 0.03, 0, 1.406, 0.06, K.mat('#ffe2b0', { emissive: '#ffd9a0', glow: 0.7 }))));
    P.fix({ name: 'Plate return', obj, boxes: [[1.26, 0.05, 0.2, 0, 0.93, 0.1], [1.26, 0.09, 0.13, 0, 1.42, 0.065], [0.08, 0.44, 0.13, -0.59, 0.98, 0.065], [0.08, 0.44, 0.13, 0.59, 0.98, 0.065], [1.1, 0.44, 0.012, 0, 0.98, 0.006]],
      tip: 'E: return plates, trays and cups',
      use() { const r = SC.held; if (!r) { snd('metal', P.world(0, 1.15, 0.1), 0.3); say('Plates, trays and cups go here. The kitchen is closed.'); } else if (small(r) && DISH.test(r.type)) toKitchen(r); else say('Only plates, trays and cups go here.'); } });

    const signs = new THREE.Group(), put = (t, c, y, z) => { const m = sign(t, c); m.position.set(X(14.617), y, z); m.rotation.y = -PI / 2; signs.add(m); };
    put('PLADNJI', '#2a2624', 1.82, 0.45); [['BIO', '#5b3a1e'], ['KRUH', '#b3262b'], ['PAPIR', '#2748b8'], ['PLASTIKA', '#e3b521']].forEach(([t, c], i) => put(t, c, 1.46, 0.13 + i * 0.205)); R.add(signs, 0, 0, 0);

    // what is thrown or put down on a hole or on the sill disappears
    const sx0 = R.x0 + X(12.8), sx1 = R.x0 + X(13.9);
    SC.tick(() => {
      if (!SC.looseThings.size) return;
      SC.looseThings.forEach((r) => {
        if (r === SC.held || r.x < sx0 - 1 || r.x > sx1 + 1 || r.z > R.z0 + 1 || !small(r)) return; const y = r.y - R.y0;
        if (y > 0.95 && y < 1.3 && r.x > sx0 && r.x < sx1 && r.z < R.z0 + 0.22) { if (DISH.test(r.type)) toKitchen(r); return; }
        if (y > H - 0.03 && y < H + 0.16 && fitsHole(r)) { const h = holes.find((o) => Math.abs(r.x - o.x) < 0.19 && Math.abs(r.z - o.z) < 0.17); if (h) toBin(r, h); }
      });
    });
  }

  // Hot drinks: 5 x 4 lit tiles, five kinds of drink
  const TILE = { x: -0.13, y: 1.02, w: 0.068, h: 0.075, nx: 5, ny: 4 }, kindOf = (i) => (i * 3 + Math.floor(i / 5)) % 5;
  function drinks(R, P) {
    P.draw({ add: (o) => { const f = new THREE.Group(); f.add(o); P.shell = f; } }, (q) => { q.position.set(0, 0, 0); q.rotation.y = 0;
      const b = black(), w = 0.7, h = 1.83, d = 0.72, f = d / 2; K.box(q, w, h - 0.06, d - 0.03, 0, 0.05, -0.015, b); [-1, 1].forEach((s) => { K.box(q, 0.02, h - 0.04, 0.03, s * (w / 2 - 0.01), 0.04, f - 0.012, M('#232427')); K.cyl(q, 0.025, 0.05, s * 0.28, 0.025, f - 0.08, dark(), { seg: 8 }); }); K.box(q, w - 0.04, 0.02, d - 0.04, 0, h - 0.02, 0, dark());
      K.box(q, 0.07, 0.055, 0.006, 0.02, 1.585, f - 0.001, white()); K.torus(q, 0.015, 0.004, 0.06, 1.615, f, white(), { rot: [0, 0, 0] }); K.box(q, 0.1, 0.006, 0.006, 0.02, 1.572, f - 0.001, white()); [0.005, 0.035].forEach((x) => K.tube(q, [[x, 1.655, f], [x + 0.008, 1.67, f], [x - 0.004, 1.685, f], [x + 0.004, 1.7, f]], 0.003, white(), { seg: 5 })); // a cup as picture
      K.box(q, 0.07, 0.085, 0.004, -0.23, 1.48, f, M('#b5322d')); K.box(q, 0.05, 0.008, 0.005, -0.23, 1.53, f, white()); K.cyl(q, 0.028, 0.008, 0.25, 1.5, f, M('#2748b8'), { axis: 'z', seg: 16 }); K.cyl(q, 0.012, 0.01, 0.25, 1.5, f, white(), { axis: 'z', seg: 12 });
      [[0.86, 0.3], [0.835, 0.24], [0.81, 0.27]].forEach(([y, l], i) => { K.box(q, l * 0.55, 0.005, 0.003, -0.1, y, f, M('#6b6c70')); K.box(q, l * 0.4, 0.005, 0.003, 0.14, y, f, M('#6b6c70')); });
      K.box(q, 0.24, 0.26, 0.012, 0.03, 0.49, f - 0.004, dark()); K.box(q, 0.2, 0.22, 0.014, 0.03, 0.51, f - 0.002, M('#3a3d42')); K.box(q, 0.2, 0.012, 0.13, 0.03, 0.49, f + 0.055, steelD()); K.box(q, 0.2, 0.02, 0.006, 0.03, 0.5, f + 0.118, dark());
      K.box(q, 0.075, 0.07, 0.03, 0.27, 0.6, f - 0.005, steelD()); K.box(q, 0.055, 0.045, 0.03, 0.27, 0.612, f - 0.002, black()); K.cyl(q, 0.012, 0.01, -0.24, 0.64, f, steel(), { axis: 'z', seg: 10 }); K.box(q, 0.012, 0.03, 0.006, 0.27, 0.72, f - 0.002, steel()); });
    const obj = new THREE.Group(); obj.add(flat(P.shell));
    const scr = plane(0.38, 0.34, picture('drinks', 512, 458, (g, W, H) => {
      const L = g.createLinearGradient(0, 0, 0, H); L.addColorStop(0, '#0b1020'); L.addColorStop(1, '#070a14'); g.fillStyle = L; g.fillRect(0, 0, W, H); const tw = W * 0.068 / 0.38, th = H * 0.075 / 0.34, x0 = W * 0.0526, y0 = H * 0.0588;
      for (let i = 0; i < 20; i++) { const x = x0 + (i % 5) * tw, y = y0 + Math.floor(i / 5) * th, c = DRINK[kindOf(i)][1], m = x + tw / 2; g.fillStyle = i % 3 ? '#1b2a4e' : '#26356a'; g.fillRect(x + 4, y + 4, tw - 8, th - 8); g.fillStyle = '#e9eefc'; g.beginPath(); if (i % 2) { g.moveTo(m - 24, y + 28); g.lineTo(m + 24, y + 28); g.lineTo(m + 16, y + 76); g.lineTo(m - 16, y + 76); } else { g.moveTo(m - 28, y + 36); g.lineTo(m + 24, y + 36); g.quadraticCurveTo(m + 20, y + 74, m - 2, y + 74); g.quadraticCurveTo(m - 24, y + 74, m - 28, y + 36); } g.fill(); if (!(i % 2)) { g.strokeStyle = '#e9eefc'; g.lineWidth = 5; g.beginPath(); g.arc(m + 25, y + 49, 9, -1.4, 1.6); g.stroke(); } g.fillStyle = c; g.fillRect(m - 21, y + (i % 2 ? 34 : 42), i % 2 ? 42 : 40, 9); g.strokeStyle = 'rgba(220,230,255,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(m - 8, y + 24); g.quadraticCurveTo(m - 14, y + 16, m - 8, y + 10); g.moveTo(m + 8, y + 24); g.quadraticCurveTo(m + 2, y + 16, m + 8, y + 10); g.stroke(); }
    })); scr.position.set(TILE.x + 0.17, TILE.y + 0.15, 0.363); obj.add(scr);
    const hi = plane(TILE.w - 0.004, TILE.h - 0.004, basic({ color: 0x9fd0ff, transparent: true, opacity: 0.45, depthWrite: false })); hi.visible = false; hi.position.z = 0.366; obj.add(hi);
    const bar = plane(1, 0.008, basic({ color: 0x59c2ff })); bar.position.set(0.04, 1.005, 0.366); bar.scale.x = 0.001; obj.add(bar);
    const bay = make((g) => { K.box(g, 0.19, 0.2, 0.002, 0.03, 0.515, 0.367, K.mat('#ffe2b0', { emissive: '#ffd9a0', glow: 0.55 })); K.cyl(g, 0.026, 0.09, 0.03, 0.55, 0.385, white(), { r2: 0.036, seg: 12 }); K.cyl(g, 0.004, 0.11, 0.03, 0.65, 0.385, M('#7a4a28'), { seg: 6 }); }, 1); bay.visible = false; obj.add(bay);
    let busy = 0, sel = -1; const tile = (l) => { const i = Math.floor((l.x - TILE.x) / TILE.w + 1e-6), j = Math.floor((TILE.y + 0.3 - l.y) / TILE.h); return l.z > 0.3 && i >= 0 && i < 5 && j >= 0 && j < 4 ? j * 5 + i : -1; }, coin = (l) => l.x > 0.2 && l.y > 0.55 && l.y < 0.76;
    const f = P.fix({ name: 'Hot drinks', obj, boxes: [[0.7, 1.83, 0.72, 0, 0, 0], [0.2, 0.012, 0.13, 0.03, 0.49, 0.42]], tip(r, a) { if (busy) return 'Please wait'; const l = a && a.local; if (!l) return 'E: choose a drink'; const i = tile(l); return coin(l) ? 'E: coin return' : i >= 0 ? 'E: ' + DRINK[kindOf(i)][0] : 'E: touch a tile on the screen'; },
      use(r, a) { const l = a.local, at = P.world(0.03, 0.6, 0.36); if (SC.held && SC.held.type === 'kt_coin') { swap(SC.held, null); snd('coin', at, 0.7); say('Thank you. The drinks are free today.'); return; } if (coin(l)) { coinReturn(P.world(0.27, 0.63, 0.41), P); return; } if (busy) { snd('blip', at, 0.2); return; } const i = tile(l); f.choose(i < 0 ? Math.floor(Math.random() * 20) : i); } });
    f.choose = (i) => {
      busy = 3.4; sel = kindOf(i); const at = P.world(0.03, 0.6, 0.36); snd('beep', at, 0.4); hi.visible = true; hi.position.set(TILE.x + (i % 5 + 0.5) * TILE.w, TILE.y + 0.3 - (Math.floor(i / 5) + 0.5) * TILE.h, 0.366); scr.material.color.setScalar(0.45); say(DRINK[sel][0]);
      SC.after(0.5, () => { snd('plastic', at, 0.3); bay.visible = true; }); SC.after(1, () => snd('water', at, 0.35)); SC.after(2, () => snd('water', at, 0.3));
      SC.animate(3.2, (k) => { bar.scale.x = Math.max(0.001, 0.34 * k); }, () => {
        busy = 0; hi.visible = bay.visible = false; bar.scale.x = 0.001; scr.material.color.setScalar(1); const p = P.world(0.03, 0.507, 0.43);
        live('kt_cup').forEach((c) => { if (c !== SC.held && Math.hypot(c.x - p[0], c.z - p[2]) < 0.09 && Math.abs(c.y - p[1]) < 0.1 && c.b) { c.b.wakeUp(); c.b.velocity.set(...P.vec(0, 0.6, 1.4)); } });
        limited('kt_cup', 10); const c = spawn('kt_cup', p, { props: { c: sel, e: 0 }, name: DRINK[sel][0] }); if (c) { c.data.hot = 45; for (let n = 0; n < 5; n++) steam(p[0], p[1] + 0.1, p[2]); } snd('ding', at, 0.5); });
    }; R.r.ktDrinks = f;
  }
  function coinReturn(p, P) { if (Math.random() < 0.35) { limited('kt_coin', 12); spawn('kt_coin', p, {}, P.vec(0, 0.4, 0.7)); snd('coin', p, 0.6); say('A coin!'); } else { snd('tick', p, 0.4); say('Nothing in the coin return.'); } }

})();
