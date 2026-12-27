/* Machines, computers, electronics and audio: procedural builders + catalog entries. Units: metres, front = +Z. */
(function () {
  const RE = window.RE, K = RE.kit, PI = Math.PI;
  const { box, cyl, sphere, torus, rod, tube, slab, decal } = K;

  // ---- shared fixed materials (cached by K.mat) ----
  const mt = (hex, rough, metal, opacity) => K.mat(hex, { rough, metal, opacity });
  const BLK = () => mt('#1d1e21', 0.6), DRK = () => mt('#303236', 0.6), GLO = () => mt('#0d0e11', 0.15);
  const ALU = () => mt('#b9bcbf', 0.4, 0.6), STL = () => mt('#d3d5d6', 0.3, 0.8), WHT = () => mt('#eceae5', 0.6);
  const GRY = () => mt('#9b9ea1', 0.6), RED = () => mt('#c8262b', 0.5), CLR = () => mt('#dfeaec', 0.05, 0, 0.12);
  const WOOD = () => K.mat('#c79a63', { rough: 0.7, tex: 'wood' }), CARD = () => mt('#a97f55', 0.9);

  // ---- helpers ----
  function D(type, label, category, s, colors, props, fn, mount) {
    RE.catalog[type] = { label, category, size: { w: s[0], h: s[1], d: s[2] }, colors, mount: mount || 'surface', props: props || {} };
    RE.builders[type] = function (item) {
      const g = new THREE.Group(), z = item.size;
      fn(g, z.w, z.h, z.d, (n, o) => K.slot(item, n, o || { rough: 0.6 }), Object.assign({}, props, item.props), item);
      return g;
    };
  }
  function sub(parent, x, y, z, rx, ry, rz) {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.set(rx || 0, ry || 0, rz || 0);
    parent.add(g);
    return g;
  }
  function nest(parent, type, w, h, d, props, x, y, z, ry) {
    const g = RE.builders[type]({ type, size: { w, h, d }, props, colors: {} }, K);
    g.position.set(x, y, z); g.rotation.y = ry || 0;
    parent.add(g);
  }
  // side outline [[z,y],...] extruded along X, centred on x
  function prof(parent, pts, width, x, m) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(-p[0], p[1]))), { depth: width, bevelEnabled: false });
    g.rotateY(PI / 2);
    const me = new THREE.Mesh(g, m);
    me.position.x = x - width / 2;
    parent.add(me);
    return me;
  }
  // front outline [[x,y],...] extruded along Z from z0 to z0+depth
  function face(parent, pts, depth, z0, m) {
    const me = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), { depth, bevelEnabled: false }), m);
    me.position.z = z0;
    parent.add(me);
    return me;
  }
  function round(w, h, r, cx, cy) {
    const out = [], q = 4;
    r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4);
    [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sy, k]) => {
      for (let i = 0; i <= q; i++) {
        const a = (k + i / q) * PI / 2;
        out.push([(cx || 0) + sx * (w / 2 - r) + Math.cos(a) * r, (cy || 0) + sy * (h / 2 - r) + Math.sin(a) * r]);
      }
    });
    return out;
  }
  // box with rounded vertical edges / rounded front outline
  const rbox = (g, w, h, d, x, y, z, r, m) => slab(g, round(w, d, r, x, z), h, y, m);
  const rface = (g, w, h, d, x, y, z, r, m) => face(g, round(w, h, r, x, y + h / 2), d, z - d / 2, m);
  // smooth sheet: side curve [[z,y],...] stretched from x0 to x1
  function skin(parent, pts, x0, x1, m) {
    const P = [], I = [];
    pts.forEach((p, i) => {
      P.push(x0, p[1], p[0], x1, p[1], p[0]);
      if (i) { const a = i * 2 - 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I); g.computeVertexNormals();
    const me = new THREE.Mesh(g, m);
    parent.add(me);
    return me;
  }
  // group lying on a sloped front: local XY = the slope, local Z = outward. lo/hi = [z,y]
  function slope(parent, lo, hi, x) {
    const g = sub(parent, x || 0, (lo[1] + hi[1]) / 2, (lo[0] + hi[0]) / 2, -Math.atan2(lo[0] - hi[0], hi[1] - lo[1]));
    g.len = Math.hypot(lo[0] - hi[0], hi[1] - lo[1]);
    return g;
  }
  // ribbed hose
  function hose(parent, pts, r, m, ribs) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = ribs * 2, seg = 9;
    const g = new THREE.TubeGeometry(c, n, r, seg, false), P = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const o = c.getPointAt(i / n), k = i % 2 ? 0.84 : 1;
      for (let j = 0; j <= seg; j++) { const q = i * (seg + 1) + j; v.fromBufferAttribute(P, q).sub(o).multiplyScalar(k).add(o); P.setXYZ(q, v.x, v.y, v.z); }
    }
    g.computeVertexNormals();
    const me = new THREE.Mesh(g, m);
    parent.add(me);
    return me;
  }
  // self-lit display
  const lit = new Map();
  function screen(parent, w, h, x, y, z, key, draw, o) {
    const me = decal(parent, w, h, x, y, z, key, draw, o);
    if (!lit.has(key)) {
      const t = me.material.map;
      lit.set(key, new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.25, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.9 }));
    }
    me.material = lit.get(key);
    return me;
  }
  function T(c, s, x, y, px, col, o) {
    o = o || {};
    c.font = (o.w || 'bold') + ' ' + px + 'px Arial, sans-serif';
    c.textAlign = o.a || 'center'; c.textBaseline = 'middle'; c.fillStyle = col;
    c.fillText(s, x, y);
  }
  const fill = (c, w, h, col) => { c.fillStyle = col; c.fillRect(0, 0, w, h); };
  function spool(g, r, w, x, y, z, axis, fil, flange) {
    const o = { axis, seg: 24 }, off = (s) => (axis === 'x' ? [x + s, y, z] : axis === 'z' ? [x, y, z + s] : [x, y + s, z]);
    [-1, 1].forEach((s) => cyl(g, r, 0.004, ...off(s * (w / 2 - 0.002)), flange, o));
    cyl(g, r * 0.82, w - 0.008, x, y, z, fil, o);
    cyl(g, r * 0.3, w + 0.001, x, y, z, BLK(), { axis, seg: 12 });
  }

  // ---- drawings ----
  function drawUI(c, w, h) {
    fill(c, w, h, '#14161b');
    c.fillStyle = '#23262e'; c.fillRect(0, 0, w, h * 0.09);
    c.fillStyle = '#1b1e25'; c.fillRect(0, h * 0.09, w * 0.2, h);
    for (let i = 0; i < 9; i++) { c.fillStyle = i % 3 ? '#5b6270' : '#6fa8dc'; c.fillRect(w * 0.025, h * (0.15 + i * 0.075), w * (0.08 + (i * 37 % 7) / 100), h * 0.018); }
    [[0.13, 0.33], [0.52, 0.33]].forEach(([y, hh], k) => {
      c.fillStyle = '#4a4e55'; c.fillRect(w * 0.26, h * y, w * 0.62, h * hh);
      for (let i = 0; i < 26; i++) {
        c.fillStyle = ['#8d9198', '#c9ccd1', '#2a2d33', '#6b6f77'][(i + k) % 4];
        c.fillRect(w * (0.26 + (i * 53 % 56) / 100), h * (y + (i * 29 % 26) / 100), w * 0.06, h * 0.06);
      }
    });
    fill2(c, 0, h * 0.93, w, h * 0.07, '#0d0f13');
    ['#e05a4e', '#4e9be0', '#e0b04e', '#5cc27a', '#b07ae0'].forEach((k, i) => fill2(c, w * (0.36 + i * 0.05), h * 0.945, w * 0.025, h * 0.035, k));
  }
  function fill2(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
  function drawKeys(cols, rows, bg, key, spaceRow) {
    return (c, w, h) => {
      fill(c, w, h, bg);
      const kw = w / cols, kh = h / rows;
      for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
        if (spaceRow && r === rows - 1 && i > 2 && i < 9) continue;
        fill2(c, i * kw + kw * 0.09, r * kh + kh * 0.1, kw * 0.82, kh * 0.76, key);
        fill2(c, i * kw + kw * 0.38, r * kh + kh * 0.36, kw * 0.18, kh * 0.18, '#a9adb3');
      }
      if (spaceRow) fill2(c, 3.1 * kw, (rows - 1) * kh + kh * 0.1, 5.8 * kw, kh * 0.76, key);
    };
  }
  function drawVent(c, w, h) {
    fill(c, w, h, '#17181a');
    c.fillStyle = '#050506';
    const s = w / 22;
    for (let y = s / 2, r = 0; y < h; y += s * 0.87, r++) for (let x = (r % 2) * s / 2; x < w; x += s) { c.beginPath(); c.arc(x, y, s * 0.36, 0, 7); c.fill(); }
  }
  function drawNotice(c, w, h) {
    fill(c, w, h, '#f7f7f5');
    fill2(c, w * 0.03, h * 0.04, w * 0.94, h * 0.2, '#c9302f');
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w * 0.09, h * 0.2); c.lineTo(w * 0.13, h * 0.07); c.lineTo(w * 0.17, h * 0.2); c.fill();
    T(c, 'OPOZORILO', w * 0.55, h * 0.145, h * 0.12, '#fff');
    T(c, 'UPORABA JE DOVOLJENA LE', w / 2, h * 0.36, h * 0.07, '#333');
    T(c, 'S PREDHODNO ODOBRITVIJO', w / 2, h * 0.46, h * 0.07, '#333');
    fill2(c, w * 0.27, h * 0.56, w * 0.46, h * 0.07, '#444');
    [0.76, 0.85].forEach((y, i) => fill2(c, w * (0.2 + i * 0.03), h * y, w * (0.6 - i * 0.06), h * 0.025, '#9a9a9a'));
  }
  function drawWarn(c, w, h) {
    c.clearRect(0, 0, w, h);
    c.lineJoin = 'round'; c.lineWidth = w * 0.07; c.strokeStyle = '#1a1a1a'; c.fillStyle = '#f2c514';
    c.beginPath(); c.moveTo(w / 2, h * 0.1); c.lineTo(w * 0.93, h * 0.88); c.lineTo(w * 0.07, h * 0.88); c.closePath(); c.fill(); c.stroke();
    T(c, '!', w / 2, h * 0.62, h * 0.5, '#1a1a1a');
  }
  const lpkf = (col) => (c, w, h) => {
    c.clearRect(0, 0, w, h);
    T(c, 'LPKF', w * 0.4, h * 0.3, h * 0.5, col, { w: 'italic bold' });
    fill2(c, w * 0.02, h * 0.57, w * 0.96, h * 0.03, col);
    T(c, 'Laser & Electronics', w * 0.5, h * 0.8, h * 0.23, col, { w: 'normal' });
  };
  const drawTouch = (c, w, h) => {
    fill(c, w, h, '#101418');
    fill2(c, w * 0.06, h * 0.1, w * 0.42, h * 0.8, '#26313a'); fill2(c, w * 0.54, h * 0.1, w * 0.4, h * 0.34, '#2c7a5a'); fill2(c, w * 0.54, h * 0.54, w * 0.4, h * 0.36, '#2b3036');
  };

  // ================= 3D printing =================
  D('printer_enclosed', 'Enclosed 3D printer', '3D printing', [0.389, 0.458, 0.389], { main: '#232427' }, { notice: false }, (g, w, h, d, S, p) => {
    const m = S('main'), t = 0.028, z = d / 2, D0 = d - 0.012, zc = -0.006;
    box(g, w * 0.92, 0.014, D0 * 0.92, 0, 0, zc, BLK());
    box(g, w, 0.055, D0, 0, 0.012, zc, m);
    [-1, 1].forEach((s) => box(g, t, h - 0.075, D0, s * (w / 2 - t / 2), 0.067, zc, m));
    box(g, w - 2 * t, h - 0.075, t, 0, 0.067, -z + t / 2, m);
    box(g, w, 0.045, t, 0, h - 0.053, z - 0.012 - t / 2, m);
    [-1, 1].forEach((s) => box(g, t, 0.045, D0, s * (w / 2 - t / 2), h - 0.053, zc, m));
    box(g, w, 0.008, D0, 0, h - 0.008, zc, mt('#14161a', 0.08, 0, 0.72)); // glass top
    // inside: bed, rods, head, back vent
    box(g, w * 0.68, 0.01, d * 0.66, 0, h * 0.34, 0, DRK());
    [-1, 1].forEach((s) => cyl(g, 0.005, h * 0.72, s * w * 0.36, h * 0.5, -d * 0.34, ALU(), { seg: 6 }));
    box(g, w * 0.84, 0.014, 0.02, 0, h * 0.78, 0, ALU());
    box(g, 0.06, 0.08, 0.05, w * 0.12, h * 0.69, 0.02, GRY());
    decal(g, w * 0.6, h * 0.3, 0, h * 0.55, -z + t + 0.001, 'eqVent', drawVent);
    // door
    box(g, w * 0.93, h - 0.13, 0.005, 0, 0.068, z - 0.009, mt('#0a0b0d', 0.08, 0, 0.68));
    box(g, 0.012, 0.035, 0.01, w * 0.44, h * 0.55, z - 0.005, WHT());
    screen(g, 0.075, 0.032, -w * 0.32, h - 0.03, z - 0.0112, 'eqLcd', (c, a, b) => { fill(c, a, b, '#16202a'); T(c, 'READY', a / 2, b / 2, b * 0.4, '#8fd0ff'); });
    if (p.notice) decal(g, 0.21, 0.148, w * 0.09, 0.15, z - 0.004, 'eqNotice', drawNotice, { px: 420 });
    decal(g, w * 0.36, 0.015, -w * 0.1, h - 0.075, z - 0.004, 'eqLabel', (c, a, b) => { fill(c, a, b, '#f1f1ee'); fill2(c, a * 0.06, b * 0.35, a * 0.86, b * 0.3, '#444'); });
  });

  D('printer_large', 'Large enclosed 3D printer', '3D printing', [0.49, 0.63, 0.51], { main: '#b9bbbd', accent: '#1b1c1f' }, {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.4, metal: 0.45 }), a = S('accent'), z = d / 2 - 0.02, D0 = d - 0.02, zc = -0.01, t = 0.032;
    box(g, w * 0.9, 0.02, D0 * 0.9, 0, 0, zc, BLK());
    box(g, w, 0.04, D0, 0, 0.018, zc, m);
    [-1, 1].forEach((s) => { box(g, t, h - 0.098, D0 - 0.02, s * (w / 2 - t / 2), 0.058, zc - 0.01, m); cyl(g, 0.02, h - 0.098, s * (w / 2 - 0.02), 0.058 + (h - 0.098) / 2, z - 0.02, m, { seg: 12 }); });
    box(g, w - 2 * t, h - 0.098, 0.03, 0, 0.058, -d / 2 + 0.015, a);
    box(g, w, 0.04, D0, 0, h - 0.04, zc, m);
    box(g, w * 0.86, 0.0045, D0 * 0.8, 0, h - 0.003, zc - 0.02, GLO());
    box(g, w * 0.74, 0.012, d * 0.66, 0, h * 0.4, -0.02, DRK());
    box(g, w * 0.84, 0.022, 0.03, 0, h * 0.8, -0.03, ALU());
    box(g, 0.11, 0.12, 0.08, -0.03, h * 0.7, 0, GRY());
    for (let i = 0; i < 5; i++) box(g, w * 0.7, 0.006, 0.004, 0, h * (0.5 + i * 0.05), -d / 2 + 0.034, mt('#3d5a66', 0.6));
    box(g, w * 0.86, h - 0.1, 0.008, 0, 0.055, z - 0.001, mt('#0b0c0f', 0.08, 0, 0.72));
    box(g, 0.05, 0.02, 0.014, w * 0.41, h * 0.47, z + 0.008, mt('#e8439a', 0.6)); // pink tag
    box(g, 0.012, 0.05, 0.016, w * 0.45, h * 0.47 - 0.015, z + 0.006, mt('#e8439a', 0.6));
    const s = sub(g, w * 0.3, h - 0.052, z + 0.008, -0.12);
    box(s, 0.12, 0.085, 0.012, 0, -0.04, 0, BLK());
    screen(s, 0.108, 0.07, 0, 0.0025, 0.0065, 'eqTouch', drawTouch);
  });

  D('ams', 'Filament changer (AMS)', '3D printing', [0.37, 0.22, 0.28], { main: '#222326' }, {}, (g, w, h, d, S) => {
    const m = S('main'), b = h * 0.46, arc = [], n = 16;
    for (let i = 0; i <= n; i++) { const a = PI * i / n; arc.push([-Math.cos(a) * (d / 2 - 0.004), b + Math.sin(a) * (h - b)]); }
    rbox(g, w, b, d, 0, 0, 0, 0.012, m);
    box(g, w * 0.94, 0.006, 0.006, 0, b * 0.55, d / 2 - 0.0045, GRY());
    const cols = ['#d8d8d2', '#2f7f86', '#d1452f', '#3a3b3f'];
    cols.forEach((c, i) => spool(g, h * 0.36, w * 0.16, (i - 1.5) * w * 0.215, h * 0.56, 0, 'x', mt(c, 0.6), DRK()));
    [-1, 1].forEach((s) => prof(g, arc, 0.012, s * (w / 2 - 0.006), m));
    box(g, w, 0.008, 0.012, 0, b, d / 2 - 0.008, m);
    skin(g, arc, -w / 2 + 0.012, w / 2 - 0.012, K.mat('#17191c', { rough: 0.08, opacity: 0.6, side: THREE.DoubleSide }));
    screen(g, 0.05, 0.012, w * 0.36, b * 0.8, d / 2 + 0.0005, 'eqAms', (c, a, e) => { fill(c, a, e, '#0c0d10'); ['#8f8', '#8f8', '#888', '#888'].forEach((k, i) => fill2(c, a * (0.12 + i * 0.22), e * 0.35, a * 0.1, e * 0.3, k)); });
  });

  D('filament_dryer', 'Filament dry box', '3D printing', [0.45, 0.4, 0.4], { main: '#1f2023' }, {}, (g, w, h, d, S) => {
    const m = S('main'), t = 0.022, z = d / 2, sw = w * 0.27, zf = z - 0.012;
    box(g, w * 0.9, 0.012, d * 0.9, 0, 0, 0, BLK());
    box(g, w, t, d - 0.012, 0, 0.01, -0.006, m); box(g, w, t, d - 0.012, 0, h - t, -0.006, m);
    box(g, t, h - 2 * t - 0.01, d - 0.012, -w / 2 + t / 2, t + 0.01, -0.006, m);
    box(g, sw, h - 2 * t - 0.01, d - 0.012, w / 2 - sw / 2, t + 0.01, -0.006, m);
    box(g, w - sw - t, h - 2 * t - 0.01, t, (t - sw) / 2, t + 0.01, -z + t / 2, m);
    const cx = (t - sw) / 2;
    spool(g, h * 0.36, 0.075, cx - 0.075, h * 0.47, -0.02, 'x', mt('#e9e8e4', 0.6), mt('#d9dadb', 0.3, 0, 0.6));
    spool(g, h * 0.36, 0.075, cx + 0.03, h * 0.47, -0.02, 'x', mt('#2b2c30', 0.6), DRK());
    // framed window
    const W = w - sw - 0.008, x0 = -w / 2 + 0.004 + W / 2;
    [[W, 0.02, 0.01], [W, 0.02, h - 0.03]].forEach((q) => box(g, q[0], q[1], 0.012, x0, q[2], z - 0.007, BLK()));
    [-1, 1].forEach((s) => box(g, 0.02, h - 0.04, 0.012, x0 + s * (W / 2 - 0.01), 0.02, z - 0.007, BLK()));
    box(g, W - 0.036, h - 0.05, 0.004, x0, 0.025, z - 0.01, mt('#101215', 0.06, 0, 0.45));
    rface(g, 0.1, 0.062, 0.01, x0 - W * 0.12, h * 0.14, z - 0.004, 0.016, GRY());
    rface(g, 0.088, 0.05, 0.002, x0 - W * 0.12, h * 0.14 + 0.006, z + 0.0012, 0.012, GLO());
    screen(g, 0.066, 0.03, x0 - W * 0.12, h * 0.14 + 0.031, z + 0.0025, 'eqDry', (c, a, b) => { fill(c, a, b, '#0d0e11'); T(c, '45° 18%', a / 2, b / 2, b * 0.55, '#bfe6ff'); });
    // right section
    for (let i = 0; i < 5; i++) box(g, sw * 0.62, 0.004, 0.003, w / 2 - sw / 2, h * (0.55 + i * 0.05), zf + 0.001, GLO());
    decal(g, 0.042, 0.038, w / 2 - sw * 0.42, h * 0.17, zf + 0.002, 'eqWarn', drawWarn, { alpha: true, px: 128 });
  });

  // The open printer (both in the tower, one on the shelf, one in the annex): fixed measures in its own space, front = +Z.
  // With props.live the rail and the print head are left out here: the game draws them and moves them while it prints.
  const A1 = { bx: -0.02, bz: 0.01, bed: 0.082, rest: 0.245, park: -0.09, clip: [-0.02, 0.418, -0.04] };
  A1.rail = (g) => { // y 0 = middle of the rail
    const m = mt('#dededb', 0.55);
    box(g, 0.37, 0.022, 0.022, A1.bx - 0.012, -0.011, -0.035, ALU());
    box(g, 0.33, 0.005, 0.002, A1.bx - 0.012, -0.0025, -0.023, DRK());
    [-1, 1].forEach((s) => box(g, 0.042, 0.05, 0.02, A1.bx + s * 0.14, -0.025, -0.044, m));
    rbox(g, 0.045, 0.062, 0.05, A1.bx + 0.174, -0.031, -0.038, 0.008, m);
  };
  A1.head = (g) => { // x 0 = middle of the head, y 0 = middle of the rail, the nozzle tip is at y -0.055
    const m = mt('#e6e5e1', 0.5);
    rface(g, 0.056, 0.084, 0.05, 0, -0.034, 0.026, 0.01, m);
    cyl(g, 0.02, 0.003, 0, 0.008, 0.026, DRK(), { axis: 'z', seg: 18 });
    torus(g, 0.013, 0.0012, 0, 0.008, 0.028, GRY());
    cyl(g, 0.006, 0.004, 0, 0.008, 0.028, GRY(), { axis: 'z', seg: 10 });
    box(g, 0.03, 0.013, 0.026, 0, -0.047, 0.006, DRK());
    cyl(g, 0.0015, 0.008, 0, -0.055, 0.01, ALU(), { seg: 6, r2: 0.005 });
  };
  RE.a1 = A1;

  D('printer_open', '3D printer A1', '3D printing', [0.47, 0.43, 0.41], { main: '#dcdcd9', accent: '#b4b7ba' }, { spool: false, bed: '#26272a', live: false }, (g, w, h, d, S, p) => {
    const m = S('main'), a = S('accent', { rough: 0.4, metal: 0.5 }), { bx, bz } = A1, mint = mt('#59c9a5', 0.55);
    // wide low base on dark feet, carriage and the square plate
    box(g, 0.27, 0.006, 0.31, bx, 0, bz, DRK());
    rbox(g, 0.3, 0.059, 0.34, bx, 0.006, bz, 0.035, m);
    box(g, 0.12, 0.007, 0.26, bx, 0.065, bz, DRK());
    box(g, 0.232, 0.006, 0.258, bx, 0.072, bz, GRY());
    box(g, 0.226, 0.004, 0.25, bx, 0.078, bz, K.mat(p.bed || '#26272a', { rough: 0.75 }));
    // two uprights and the top beam
    [-1, 1].forEach((s) => { box(g, 0.034, 0.394, 0.044, bx + s * 0.14, 0.006, -0.07, a); box(g, 0.006, 0.33, 0.002, bx + s * 0.14, 0.068, -0.0475, DRK()); });
    rbox(g, 0.316, 0.032, 0.048, bx, 0.398, -0.07, 0.01, m);
    box(g, 0.03, 0.018, 0.02, A1.clip[0], 0.409, -0.04, m);
    // turquoise waste box at the front left
    const tx = bx - 0.182;
    box(g, 0.06, 0.005, 0.11, tx, 0, 0.035, mint);
    [-1, 1].forEach((s) => { box(g, 0.004, 0.055, 0.11, tx + s * 0.028, 0, 0.035, mint); box(g, 0.06, 0.055, 0.004, tx, 0, 0.035 + s * 0.053, mint); });
    // small dark touch screen on an arm at the front right
    box(g, 0.045, 0.016, 0.03, bx + 0.162, 0.02, 0.155, m);
    const s = sub(g, 0.163, 0.047, 0.185, -0.7);
    rbox(s, 0.09, 0.07, 0.01, 0, -0.035, 0, 0.004, m);
    screen(s, 0.082, 0.062, 0, 0, 0.0056, 'eqTouch', drawTouch);
    if (p.spool) {
      const x = bx + 0.07, y = 0.51, z = -0.085;
      box(g, 0.022, 0.085, 0.022, bx + 0.02, 0.428, z, m);
      rod(g, [bx + 0.02, y, z], [x + 0.03, y, z], 0.008, m);
      spool(g, 0.08, 0.055, x, y, z, 'x', mt('#2a2b2e', 0.6), mt('#c9cbcc', 0.4));
      tube(g, [[x, y + 0.02, z + 0.068], [x - 0.01, y + 0.06, z + 0.06], [bx + 0.02, y + 0.03, -0.03], A1.clip], 0.003, BLK(), { seg: 5 });
    } else tube(g, [A1.clip, [bx + 0.05, 0.45, -0.07], [bx + 0.1, 0.35, -0.11], [bx + 0.11, 0.06, -0.165]], 0.003, BLK(), { seg: 5 });
    if (!p.live) {
      const q = sub(g, 0, A1.rest, 0); A1.rail(q);
      const hd = sub(q, A1.park, 0, 0); A1.head(hd);
      tube(g, [A1.clip, [(A1.clip[0] + A1.park) / 2, 0.39, -0.02], [A1.park, A1.rest + 0.05, 0]], 0.003, BLK(), { seg: 5 });
    }
  });

  // The small open printer on the shelf: low base front to back, one upright at the right behind the plate, the arm sticks out to the left.
  const MI = { bx: -0.035, bz: 0.01, bed: 0.082, rest: 0.245, park: -0.075, ux: 0.085, seg: 8 };
  MI.hose = (x, y) => [[MI.ux + 0.045, y + 0.035, -0.035], [(x + MI.ux) / 2, y + 0.17, -0.02], [x, y + 0.075, 0]]; // bow from the arm's end box to the head
  MI.rail = (g) => { // y 0 = middle of the arm
    const m = mt('#e2e1dd', 0.55), ux = MI.ux;
    box(g, 0.2, 0.022, 0.016, ux - 0.095, -0.011, -0.035, ALU());
    for (let i = 0; i < 8; i++) cyl(g, 0.0028, 0.002, ux - 0.175 + i * 0.022, 0, -0.027, DRK(), { axis: 'z', seg: 8 });
    box(g, 0.048, 0.056, 0.014, ux, -0.028, -0.046, m);
    rbox(g, 0.052, 0.06, 0.048, ux + 0.045, -0.03, -0.036, 0.008, m);
    box(g, 0.016, 0.006, 0.014, ux + 0.045, 0.03, -0.035, WHT());
  };
  MI.head = (g) => { // the same head as the big one, with the white tube socket on top
    A1.head(g);
    cyl(g, 0.007, 0.026, 0, 0.05, 0, WHT(), { seg: 10 });
  };
  RE.mini = MI;

  D('printer_mini', '3D printer A1 mini', '3D printing', [0.35, 0.37, 0.32], { main: '#dcdcd9', accent: '#b4b7ba' }, { bed: '#2b2a29', live: false }, (g, w, h, d, S, p) => {
    const m = S('main'), a = S('accent', { rough: 0.4, metal: 0.5 }), { bx, bz, ux } = MI;
    // long light base, front to back, with its rail; carriage and the 18 cm plate
    box(g, 0.07, 0.006, 0.24, bx, 0, 0.02, DRK());
    rbox(g, 0.085, 0.05, 0.26, bx, 0.006, 0.02, 0.014, m);
    box(g, 0.026, 0.005, 0.22, bx, 0.056, 0.02, ALU());
    box(g, 0.1, 0.015, 0.11, bx, 0.061, bz, DRK());
    box(g, 0.18, 0.006, 0.18, bx, 0.076, bz, K.mat(p.bed || '#2b2a29', { rough: 0.75 }));
    // foot to the right and the one upright with its black grip
    box(g, 0.1, 0.044, 0.035, bx + 0.075, 0, -0.07, m);
    rbox(g, 0.06, 0.05, 0.05, ux, 0, -0.07, 0.008, m);
    box(g, 0.04, 0.27, 0.035, ux, 0.05, -0.07, a);
    box(g, 0.006, 0.25, 0.002, ux, 0.06, -0.0525, DRK());
    [-1, 1].forEach((s) => box(g, 0.012, 0.05, 0.022, ux + s * 0.027, 0.317, -0.07, BLK()));
    box(g, 0.066, 0.012, 0.022, ux, 0.317, -0.07, BLK()); box(g, 0.066, 0.012, 0.022, ux, 0.358, -0.07, BLK());
    // white spool standing behind the foot of the upright
    spool(g, 0.08, 0.045, 0.055, 0.092, -0.133, 'z', mt('#eeede8', 0.6), mt('#232427', 0.5));
    rod(g, [ux, 0.092, -0.08], [0.055, 0.092, -0.133], 0.008, m);
    tube(g, [[0.055, 0.155, -0.125], [0.05, 0.215, -0.115], [ux, 0.23, -0.085]], 0.003, BLK(), { seg: 5 });
    // small touch screen, tilted, at the front right of the base
    rbox(g, 0.075, 0.032, 0.075, 0.035, 0, 0.11, 0.008, m);
    const s = sub(g, 0.037, 0.043, 0.128, -0.85);
    rbox(s, 0.07, 0.052, 0.012, 0, -0.026, 0, 0.004, m);
    screen(s, 0.06, 0.044, 0, 0, 0.0066, 'eqTouch', drawTouch);
    if (!p.live) {
      const q = sub(g, 0, MI.rest, 0); MI.rail(q);
      const hd = sub(q, MI.park, 0, 0); MI.head(hd);
      tube(g, MI.hose(MI.park, MI.rest), 0.003, BLK(), { seg: 5 });
    }
  });

  D('printer_tower', 'Printer enclosure tower', '3D printing', [0.66, 2.65, 0.66], { main: '#b7babc', accent: '#59c9a5' }, { live: false }, (g, w, h, d, S, p) => {
    const m = S('main', { rough: 0.4, metal: 0.55 }), mint = S('accent'), P = 0.04, e = 0.001, gl = CLR(), dk = DRK(), shelf = mt('#8d9092', 0.6, 0.2);
    const frac = [0.325, 0.315, 0.36];
    let y0 = 0;
    const X = w / 2 - P / 2 - e, Z = d / 2 - P / 2 - e, dp = 0.025;
    const bin = (x, y, z) => {
      const bw = 0.13, bd = 0.07, bh = 0.065;
      box(g, bw, 0.004, bd, x, y, z, mint);
      [-1, 1].forEach((s) => { box(g, bw, bh, 0.004, x, y, z + s * bd / 2, mint); box(g, 0.004, bh, bd, x + s * bw / 2, y, z, mint); });
    };
    frac.forEach((f, i) => {
      const H = f * h, y1 = y0 + H, zp = Z - dp; // front posts set back so the door fits in front
      [[-X, -Z], [X, -Z], [-X, zp], [X, zp]].forEach(([x, z]) => {
        box(g, P, H - e, P, x, y0, z, m);
        box(g, e * 2, H - 0.02, 0.008, x + Math.sign(x) * (P / 2 + e * 0.2), y0 + 0.01, z, dk);
        if (z < 0) box(g, 0.008, H - 0.02, e * 2, x, y0 + 0.01, z - P / 2, dk);
      });
      [y0, y1 - P - e].forEach((y) => {
        [-Z, zp].forEach((z) => box(g, w - 2 * P, P, P, 0, y, z, m));
        [-X, X].forEach((x) => { box(g, P, P, Z + zp - P, x, y, (zp - Z) / 2, m); box(g, e * 2, 0.008, Z + zp - P, x + Math.sign(x) * (P / 2 + e * 0.2), y + 0.016, (zp - Z) / 2, dk); });
      });
      box(g, w - 0.05, 0.008, d - 0.07, 0, y0 + P, -dp / 2, shelf);
      // clear panels: sides, back, top
      [-X, X].forEach((x) => box(g, 0.004, H - 2 * P, Z + zp - P, x, y0 + P, (zp - Z) / 2, gl));
      box(g, w - 2 * P, H - 2 * P, 0.004, 0, y0 + P, -Z, gl);
      if (i === 2) box(g, w - 2 * P, 0.004, Z + zp - P, 0, y1 - 0.02, (zp - Z) / 2, gl);
      // framed door
      const dz = d / 2 - dp / 2, dw = w - 0.03, dh = H - 0.024, q = 0.03;
      [-1, 1].forEach((s) => { box(g, q, dh, dp - 0.004, s * (dw - q) / 2, y0 + 0.012, dz, m); box(g, 0.007, dh - 0.03, 0.002, s * (dw - q) / 2, y0 + 0.027, dz + dp / 2 - 0.002, dk); });
      [y0 + 0.012, y0 + 0.012 + dh - q].forEach((y) => box(g, dw - 2 * q, q, dp - 0.004, 0, y, dz, m));
      box(g, dw - 2 * q, dh - 2 * q, 0.004, 0, y0 + 0.012 + q, dz, gl);
      // black D handle on the inner side of the left stile + hinges right
      const hx = -dw / 2 + q + 0.02, hy = y0 + H * 0.5;
      box(g, 0.014, 0.12, 0.01, hx, hy - 0.06, d / 2 - 0.006, BLK());
      [-1, 1].forEach((s) => { box(g, 0.03, 0.016, 0.014, hx - 0.008, hy + s * 0.056 - 0.008, d / 2 - 0.01, BLK()); box(g, 0.03, 0.05, 0.004, dw / 2 - 0.012, y0 + H * (0.5 + s * 0.36), d / 2 - 0.002, BLK()); });
      const f0 = y0 + P + 0.008;
      if (i < 2) {
        nest(g, 'printer_open', 0.47, 0.43, 0.41, { spool: true, live: !!p.live, bed: i ? '#26272a' : '#2f8fd0' }, 0.03, f0, -0.02, 0);
        decal(g, 0.13, 0.022, 0, y0 + 0.027, d / 2 + 0.0004, 'towerlabel' + i, (c, a, b) => { fill(c, a, b, '#f2f2ee'); T(c, 'DIJAK ' + (i + 1), a / 2, b / 2, b * 0.8, '#202224'); });
      }
      y0 = y1;
    });
  }, 'floor');

  D('resin_printer', 'Resin 3D printer', '3D printing', [0.28, 0.45, 0.24], { main: '#1c1c1e', accent: '#3b1f10' }, {}, (g, w, h, d, S) => {
    const m = S('main'), b = h * 0.27, z = d / 2;
    box(g, w * 0.9, 0.01, d * 0.9, 0, 0, 0, BLK());
    rbox(g, w, b - 0.008, d - 0.002, 0, 0.008, -0.001, 0.012, m);
    box(g, 0.05, h * 0.6, 0.03, 0, b, -d * 0.3, ALU());
    box(g, w * 0.55, 0.03, d * 0.5, 0, h * 0.62, 0.01, GRY());
    box(g, 0.03, 0.05, d * 0.3, 0, h * 0.68, -d * 0.12, DRK());
    box(g, w * 0.7, 0.03, d * 0.7, 0, b, 0.01, DRK());
    rbox(g, w - 0.006, h - b, d - 0.006, 0, b, 0, 0.014, S('accent', { rough: 0.1, opacity: 0.8 }));
    rface(g, 0.088, 0.062, 0.002, -w * 0.28, b * 0.26, z, 0.006, GLO());
    screen(g, 0.074, 0.048, -w * 0.28, b * 0.26 + 0.031, z + 0.0015, 'eqResin', (c, a, e) => { fill(c, a, e, '#23282e'); fill2(c, a * 0.1, e * 0.2, a * 0.35, e * 0.6, '#39434d'); fill2(c, a * 0.55, e * 0.2, a * 0.35, e * 0.25, '#4d5a66'); });
    decal(g, 0.07, 0.022, w * 0.3, b * 0.32, z + 0.0005, 'eqResinL', (c, a, e) => { c.clearRect(0, 0, a, e); T(c, 'PHOTON', a * 0.42, e * 0.3, e * 0.42, '#ddd'); T(c, 'MONO', a * 0.36, e * 0.75, e * 0.42, '#ddd'); c.strokeStyle = '#ddd'; c.lineWidth = 4; c.strokeRect(a * 0.8, e * 0.2, a * 0.17, e * 0.6); }, { alpha: true });
  });

  D('wash_cure', 'Wash & cure station', '3D printing', [0.26, 0.42, 0.26], { main: '#1c1c1e', accent: '#e08a0c' }, {}, (g, w, h, d, S) => {
    const m = S('main'), b = h * 0.21, z = d / 2, y = mt('#e2b10e', 0.5), W = w * 0.2, bh = (h - b) * 0.72;
    box(g, w * 0.9, 0.01, d * 0.9, 0, 0, 0, BLK());
    rbox(g, w, b - 0.008, d - 0.004, 0, 0.008, -0.002, 0.01, m);
    cyl(g, w * 0.34, 0.012, 0, b + 0.006, 0.01, DRK(), { seg: 24 });
    // perforated bracket
    box(g, W, bh, 0.004, w * 0.08, b, -d * 0.2, y); box(g, W, 0.004, 0.05, w * 0.08, b + bh, -d * 0.2 + 0.023, y);
    for (let i = 0; i < 8; i++) [-1, 1].forEach((s) => cyl(g, 0.0065, 0.002, w * 0.08 + s * W * 0.24, b + bh * (0.08 + i * 0.12), -d * 0.2 + 0.0025, BLK(), { axis: 'z', seg: 10 }));
    rbox(g, w - 0.006, h - b, d - 0.008, 0, b, -0.001, 0.012, S('accent', { rough: 0.08, opacity: 0.5 }));
    // panel
    screen(g, w * 0.26, b * 0.24, -w * 0.02, b * 0.36, z + 0.0005, 'eqWash', (c, a, e) => { fill(c, a, e, '#0b0b0d'); T(c, '8.8.8.8', a / 2, e / 2, e * 0.75, '#e8f2ff', { w: 'italic bold' }); });
    cyl(g, b * 0.21, 0.004, w * 0.27, b * 0.42, z - 0.001, ALU(), { axis: 'z', seg: 24 });
    cyl(g, b * 0.17, 0.012, w * 0.27, b * 0.42, z - 0.002, GLO(), { axis: 'z', seg: 24 });
    decal(g, w * 0.44, b * 0.16, 0, b * 0.76, z + 0.0005, 'eqWashL', (c, a, e) => { c.clearRect(0, 0, a, e); T(c, 'Wash & Cure', a * 0.4, e / 2, e * 0.72, '#eee'); fill2(c, a * 0.8, e * 0.15, a * 0.18, e * 0.7, '#eee'); T(c, 'Plus', a * 0.89, e / 2, e * 0.5, '#111'); }, { alpha: true });
    decal(g, w * 0.72, h * 0.075, -w * 0.05, h * 0.9, z - 0.003, 'eqAnyc', (c, a, e) => { c.clearRect(0, 0, a, e); T(c, 'ANYCUBIC', a / 2, e / 2, e * 0.8, '#fbf6ea'); }, { alpha: true });
  });

  // ================= Computers =================
  D('monitor', 'Monitor', 'Computers', [0.54, 0.46, 0.2], { main: '#1b1c1e' }, { on: false, wallArm: false }, (g, w, h, d, S, p) => {
    const m = S('main'), ph = p.wallArm ? Math.min(h, w * 0.66) : Math.min(h * 0.8, w * 0.62), t = 0.02, bz = 0.012, z = p.wallArm ? d / 2 - t / 2 : d * 0.08;
    const y = h - ph;
    box(g, w, ph, t, 0, y, z, m);
    box(g, w * 0.6, ph * 0.6, 0.022, 0, y + ph * 0.18, z - t / 2 - 0.01, m);
    if (p.on) screen(g, w - 2 * bz, ph - 2.6 * bz, 0, y + ph / 2 + bz * 0.3, z + t / 2 + 0.0006, 'eqUI', drawUI, { px: 512 });
    else box(g, w - 2 * bz, ph - 2.6 * bz, 0.004, 0, y + 1.6 * bz, z + t / 2, mt('#0c0d10', 0.22));
    box(g, 0.04, 0.004, 0.001, 0, y + 0.007, z + t / 2, GRY());
    if (p.wallArm) {
      const cy = y + ph * 0.48;
      box(g, 0.1, 0.1, 0.012, 0, cy - 0.05, z - 0.036, DRK());
      rod(g, [0, cy, z - 0.04], [0, cy, -d / 2 + 0.012], 0.018, DRK());
      box(g, 0.07, h, 0.012, 0, 0, -d / 2 + 0.006, DRK());
    } else {
      box(g, 0.055, y + ph * 0.45, 0.022, 0, 0.012, z - 0.045, m);
      rbox(g, w * 0.44, 0.014, d, 0, 0, 0, 0.03, m);
    }
  });

  D('pc_desktop', 'Desktop PC (small form)', 'Computers', [0.36, 0.1, 0.3], { main: '#212225' }, {}, (g, w, h, d, S) => {
    const m = S('main'), z = d / 2 - 0.004;
    [-1, 1].forEach((s) => box(g, 0.02, 0.006, d * 0.8, s * w * 0.4, 0, 0, BLK()));
    box(g, w, h - 0.006, d - 0.012, 0, 0.006, -0.006, m);
    box(g, w - 0.004, h - 0.012, 0.01, 0, 0.008, z - 0.002, BLK());
    decal(g, w * 0.52, h * 0.62, w * 0.02, h * 0.5, d / 2 - 0.0005, 'eqVent', drawVent);
    cyl(g, h * 0.19, 0.003, w * 0.24, h * 0.52, d / 2 - 0.0005, GRY(), { axis: 'z', seg: 20 });
    cyl(g, h * 0.16, 0.003, w * 0.24, h * 0.52, d / 2, GLO(), { axis: 'z', seg: 20 });
    [0, 1, 2].forEach((i) => box(g, 0.014, 0.006, 0.001, w * 0.38, h * (0.28 + i * 0.14), d / 2 - 0.001, GRY()));
    box(g, 0.012, 0.012, 0.001, w * 0.44, h * 0.72, d / 2 - 0.001, WHT());
    box(g, 0.018, 0.018, 0.001, -w * 0.42, h * 0.2, d / 2 - 0.001, mt('#2f7fc4', 0.5));
    for (let i = 0; i < 8; i++) box(g, w * 0.5, 0.001, 0.004, 0, h - 0.0008, -d * 0.36 + i * 0.012, GLO());
  });

  D('pc_tower', 'Tower PC', 'Computers', [0.2, 0.45, 0.45], { main: '#1d1e21' }, {}, (g, w, h, d, S) => {
    const m = S('main'), z = d / 2;
    [-1, 1].forEach((s) => box(g, 0.02, 0.012, d * 0.85, s * w * 0.38, 0, 0, BLK()));
    box(g, w, h - 0.012, d - 0.015, 0, 0.012, -0.0075, m);
    rbox(g, w * 0.98, h - 0.016, 0.03, 0, 0.012, z - 0.015, 0.01, GLO());
    [0.8, 0.71].forEach((k) => box(g, w * 0.76, 0.036, 0.002, 0, h * k, z, DRK()));
    tube(g, [[-w * 0.48, h * 0.56, z - 0.004], [-w * 0.2, h * 0.525, z], [w * 0.2, h * 0.525, z], [w * 0.48, h * 0.56, z - 0.004]], 0.0025, STL(), { seg: 5, steps: 10 });
    decal(g, w * 0.72, h * 0.34, 0, h * 0.28, z + 0.0008, 'eqVentT', drawVent);
    cyl(g, 0.012, 0.004, w * 0.28, h * 0.64, z, STL(), { axis: 'z', seg: 16 });
    [-1, 0].forEach((i) => box(g, 0.014, 0.006, 0.002, -w * 0.18 + i * 0.022, h * 0.635, z, GRY()));
  }, 'floor');

  function clam(g, w, h, d, m, on, bt, keys, lean) {
    const zh = -d / 2 + lean, bd = d / 2 - zh, a = Math.atan2(lean, h - bt), L = Math.hypot(lean, h - bt) - 0.003;
    rbox(g, w, bt, bd, 0, 0, zh + bd / 2, 0.01, m);
    decal(g, w * 0.9, bd * (bt > 0.01 ? 0.52 : 0.84), 0, bt + 0.0015, zh + bd * (bt > 0.01 ? 0.33 : 0.52), keys[0], keys[1], { rot: [-PI / 2, 0, 0], px: 512 });
    if (bt > 0.01) box(g, w * 0.3, 0.001, bd * 0.3, 0, bt, zh + bd * 0.8, DRK());
    const s = sub(g, 0, bt * 0.9, zh, -a);
    rface(s, w, L, 0.007, 0, 0.001, -0.0035, 0.008, m);
    if (on) screen(s, w * 0.95, L * 0.9, 0, L * 0.52, 0.0015, 'eqUI', drawUI, { px: 512 });
    else box(s, w * 0.95, L * 0.9, 0.001, 0, L * 0.07, 0.001, GLO());
    cyl(g, bt * 0.35, w * 0.8, 0, bt * 0.9, zh, BLK(), { axis: 'x', seg: 8 });
  }
  D('laptop', 'Laptop', 'Computers', [0.36, 0.25, 0.26], { main: '#3a3c41' }, { on: true }, (g, w, h, d, S, p) => {
    clam(g, w, h, d, S('main', { rough: 0.45, metal: 0.2 }), p.on, 0.018, ['eqKeysL', drawKeys(16, 6, '#24262a', '#141518', true)], d * 0.17);
  });
  D('tablet_keyboard', 'Tablet with keyboard', 'Computers', [0.27, 0.19, 0.22], { main: '#26272a' }, { on: true }, (g, w, h, d, S, p) => {
    clam(g, w, h, d, S('main'), p.on, 0.007, ['eqKeysT', drawKeys(14, 5, '#1d1e21', '#34363a', true)], d * 0.3);
  });
  D('keyboard', 'Keyboard', 'Computers', [0.44, 0.025, 0.14], { main: '#202124' }, {}, (g, w, h, d, S) => {
    const m = S('main'), f = 0.55;
    prof(g, [[-d / 2, 0], [d / 2, 0], [d / 2, h * f * 0.8], [-d / 2, h * 0.85]], w, 0, m);
    const s = slope(g, [d / 2, h * f * 0.8], [-d / 2, h * 0.85]);
    box(s, w * 0.95, d * 0.86, h * 0.12, 0, -d * 0.43, h * 0.06, BLK());
    decal(s, w * 0.945, d * 0.85, 0, 0, h * 0.125, 'eqKeys', drawKeys(21, 6, '#0c0d0f', '#2d2f33', true), { px: 512 });
  });
  D('mouse', 'Mouse', 'Computers', [0.065, 0.035, 0.11], { main: '#202124' }, {}, (g, w, h, d, S) => {
    sphere(g, 1, 0, h / 2, 0, S('main'), { scale: [w / 2, h / 2, d / 2] });
    cyl(g, w * 0.46, h * 0.3, 0, h * 0.15, 0, BLK(), { seg: 16 }).scale.z = d * 0.46;
    cyl(g, h * 0.22, 0.007, 0, h * 0.78, -d * 0.24, GRY(), { axis: 'x', seg: 12 });
  });

  // ================= Electronics =================
  D('reflow_oven', 'Reflow oven', 'Electronics', [0.5, 0.24, 0.36], { main: '#b3b2a6', accent: '#4f7391' }, { hotplate: true }, (g, w, h, d, S, p) => {
    const m = S('main'), H = p.hotplate ? h * 0.66 : h, z = d / 2 - 0.012, lo = [z, H * 0.56], hi = [z - d * 0.2, H];
    [-1, 1].forEach((s) => [-1, 1].forEach((q) => cyl(g, 0.012, 0.01, s * w * 0.42, 0.005, q * d * 0.4, BLK(), { seg: 10 })));
    prof(g, [[-d / 2, 0.008], [z, 0.008], lo, hi, [-d / 2, H]], w, 0, m);
    const s = slope(g, lo, hi);
    decal(s, w * 0.6, s.len * 0.84, -w * 0.15, 0, 0.001, 'eqReflow', (c, a, b) => {
      fill(c, a, b, '#a9b3b5'); fill2(c, a * 0.02, b * 0.06, a * 0.96, b * 0.88, '#56799a');
      fill2(c, a * 0.36, b * 0.16, a * 0.28, b * 0.66, '#1d2b33'); fill2(c, a * 0.385, b * 0.24, a * 0.23, b * 0.5, '#6f9a9c');
      T(c, 'INFRARED IC HEATER', a * 0.19, b * 0.3, b * 0.12, '#eef'); T(c, 'T-962', a * 0.17, b * 0.62, b * 0.24, '#fff');
      for (let i = 0; i < 5; i++) fill2(c, a * (0.68 + i * 0.056), b * 0.4, a * 0.042, b * 0.28, i ? '#d9dcdc' : '#c0392b');
    }, { px: 512 });
    // drawer with handle, side vents
    box(g, w * 0.62, H * 0.4, 0.006, -w * 0.12, H * 0.09, z + 0.002, m);
    box(g, w * 0.6, 0.003, 0.002, -w * 0.12, H * 0.485, z + 0.0045, DRK());
    box(g, w * 0.3, 0.014, 0.012, -w * 0.12, H * 0.27, d / 2 - 0.006, ALU());
    [[w * 0.36, 0.032]].forEach(([x, r]) => { cyl(g, r, 0.002, x, H * 0.29, z + 0.001, BLK(), { axis: 'z', seg: 20 }); torus(g, r * 0.6, 0.003, x, H * 0.29, z + 0.002, m); });
    for (let i = 0; i < 6; i++) box(g, 0.002, 0.004, d * 0.3, w / 2 + 0.0002, H * (0.3 + i * 0.07), -d * 0.12, DRK());
    if (p.hotplate) {
      const bw = w * 0.52, bd = d * 0.62, bh = h - H - 0.012, bx = -w * 0.06, bz = -d * 0.14, wd = K.mat('#d2a67c', { rough: 0.75, tex: 'wood' });
      box(g, bw, bh, bd, bx, H, bz, wd);
      for (let i = 0; i < 6; i++) box(g, bw * 0.08, 0.006, 0.002, bx + (i - 2.5) * bw * 0.16, H + bh - 0.006, bz + bd / 2, CARD());
      rface(g, bw * 0.34, bh * 0.55, 0.004, bx, H + bh * 0.2, bz + bd / 2 + 0.002, 0.004, BLK());
      [-1, 0, 1].forEach((i) => cyl(g, 0.004, 0.003, bx + i * 0.018, H + bh * 0.46, bz + bd / 2 + 0.005, GRY(), { axis: 'z', seg: 8 }));
      box(g, bw * 1.02, 0.01, bd * 1.02, bx, h - 0.01, bz, DRK());
      box(g, w * 0.2, bh * 0.9, d * 0.3, w * 0.34, H, -d * 0.2, BLK());
    }
  });

  D('magnifier_lamp', 'Magnifier ring lamp', 'Electronics', [0.45, 0.55, 0.25], { main: '#1e1f22' }, {}, (g, w, h, d, S) => {
    const m = S('main'), R = Math.min(d / 2 - 0.004, w * 0.2), bx = w / 2 - 0.045, e1 = [bx - w * 0.1, h * 0.52, 0], e2 = [bx - w * 0.36, h * 0.96, 0], rc = [-w / 2 + R + 0.004, h * 0.86, 0];
    cyl(g, 0.045, 0.014, bx, 0.007, 0, m, { seg: 20 }); cyl(g, 0.014, 0.05, bx, 0.035, 0, m, { seg: 12 });
    [-1, 1].forEach((s) => {
      const o = s * 0.011;
      rod(g, [bx, 0.05, o], [e1[0], e1[1], o], 0.0055, m, 6);
      rod(g, [e1[0], e1[1], o], [e2[0], e2[1], o], 0.0055, m, 6);
    });
    rod(g, [bx - 0.012, 0.09, 0], [e1[0] - 0.008, e1[1] - 0.04, 0], 0.0045, STL(), 6);
    rod(g, [e1[0] - 0.01, e1[1] + 0.05, 0], [e2[0] + 0.02, e2[1] - 0.06, 0], 0.0045, STL(), 6);
    [e1, e2].forEach((q) => cyl(g, 0.016, 0.034, q[0], q[1], 0, m, { axis: 'z', seg: 12 }));
    const n = sub(g, rc[0], rc[1], rc[2], PI / 2, 0.32);
    torus(n, R - 0.014, 0.014, 0, 0, 0, m);
    cyl(n, R - 0.024, 0.006, 0, 0, 0, mt('#cfe3ea', 0.04, 0, 0.3), { axis: 'z', seg: 24 });
    torus(n, R - 0.016, 0.0065, 0, 0, 0.011, K.mat('#f4f4ee', { rough: 0.5, emissive: '#fff8e8', glow: 0.35 }));
    rod(g, [rc[0] + R * 0.9, rc[1] + R * 0.28, 0], [e2[0], e2[1], 0], 0.009, m);
    tube(g, [[e2[0], e2[1], 0.01], [e2[0] + 0.05, h * 0.78, 0.022], [e1[0], e1[1], 0.024], [bx - 0.01, h * 0.25, 0.02], [bx + 0.02, 0.02, 0.02]], 0.0025, BLK(), { seg: 5 });
  });

  D('microscope', 'Digital microscope', 'Electronics', [0.24, 0.28, 0.2], { main: '#1d1e21', accent: '#cfd1d1' }, { on: false }, (g, w, h, d, S, p) => {
    const m = S('main'), bd = d * 0.82, px = 0.0, pz = -d * 0.42, sh = h * 0.5;
    rbox(g, w * 0.62, 0.01, bd, 0, 0, (d - bd) / 2, 0.008, S('accent', { rough: 0.35, metal: 0.5 }));
    cyl(g, 0.008, h * 0.62, px, h * 0.31 + 0.008, pz, STL(), { seg: 10 });
    box(g, 0.04, 0.03, 0.05, px, h * 0.34, pz + 0.01, m);
    rod(g, [-w * 0.24, h * 0.36, pz + 0.01], [w * 0.24, h * 0.36, pz + 0.01], 0.005, m);
    [-1, 1].forEach((s) => cyl(g, 0.012, 0.016, s * w * 0.24, h * 0.36, pz + 0.01, DRK(), { axis: 'x', seg: 12 }));
    cyl(g, 0.018, h * 0.24, px, h * 0.36, pz + 0.055, m, { seg: 16 });
    cyl(g, 0.012, h * 0.1, px, h * 0.2, pz + 0.055, GRY(), { seg: 14, r2: 0.017 });
    const s = sub(g, 0, h - sh / 2 - 0.004, pz + 0.045, -0.2);
    rface(s, w, sh, 0.018, 0, -sh / 2, 0, 0.012, m);
    if (p.on) screen(s, w * 0.9, sh * 0.82, 0, 0, 0.0096, 'eqMic', (c, a, b) => { fill(c, a, b, '#2f6b45'); for (let i = 0; i < 18; i++) fill2(c, a * ((i * 41 % 90) / 100), b * ((i * 67 % 88) / 100), a * 0.07, b * 0.06, i % 3 ? '#c9b46a' : '#1c1f22'); });
    else box(s, w * 0.9, sh * 0.82, 0.001, 0, -sh * 0.41, 0.0092, GLO());
    // gooseneck LEDs
    [-1, 1].forEach((q) => { tube(g, [[q * w * 0.27, 0.01, pz + 0.02], [q * w * 0.4, h * 0.16, pz + 0.03], [q * w * 0.3, h * 0.27, pz + 0.07]], 0.004, BLK(), { seg: 5 }); cyl(g, 0.008, 0.02, q * w * 0.29, h * 0.25, pz + 0.074, DRK(), { seg: 10 }); });
  });

  D('helping_hands', 'Helping hands', 'Electronics', [0.3, 0.2, 0.2], { main: '#1c1d20' }, {}, (g, w, h, d, S) => {
    const m = S('main');
    rbox(g, w, 0.008, d, 0, 0, 0, 0.01, m);
    [[-0.42, 0.3, -0.36, 0.8, 0.25], [-0.25, -0.3, -0.12, 0.97, -0.1], [0.08, -0.35, 0.02, 0.9, 0.1], [0.32, -0.3, 0.3, 0.86, 0.05], [0.4, 0.28, 0.24, 0.62, 0.34]].forEach((q, i) => {
      const x = q[0] * w, z = q[1] * d, X = q[2] * w, Y = q[3] * h, Z = q[4] * d;
      cyl(g, 0.011, 0.014, x, 0.015, z, DRK(), { seg: 10 });
      tube(g, [[x, 0.02, z], [x * 1.05, Y * 0.5, z * 1.1], [(x + X) / 2, Y * 0.88, (z + Z) / 2], [X, Y * 0.92, Z]], 0.0045, m, { seg: 6 });
      box(g, 0.008, 0.026, 0.006, X, Y * 0.92 - 0.004, Z + 0.004, STL(), { rot: [0.9, 0, 0.3] });
      cyl(g, 0.006, 0.012, X, Y * 0.9, Z, i % 2 ? RED() : mt('#2d5fb0', 0.5), { seg: 8 });
    });
    for (let i = 0; i < 8; i++) { const x = (i - 3.5) * w * 0.085, z = d * (i % 2 ? 0.12 : 0.22); cyl(g, 0.0025, 0.05, x, 0.033, z, STL(), { seg: 6 }); cyl(g, 0.004, 0.008, x, 0.06, z, i % 3 ? BLK() : RED(), { seg: 8 }); }
  });

  D('solder_mat', 'Soldering mat', 'Electronics', [0.55, 0.012, 0.35], { main: '#1f2022' }, {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.9 }), b = h * 0.45, r = 0.005, bar = (x0, z0, x1, z1) => box(g, Math.abs(x1 - x0) + r, h - b, Math.abs(z1 - z0) + r, (x0 + x1) / 2, b, (z0 + z1) / 2, m);
    rbox(g, w, b, d, 0, 0, 0, 0.012, m);
    const X = w / 2 - 0.006, Z = d / 2 - 0.006, zt = -Z + d * 0.22, xr = X - w * 0.13;
    bar(-X, -Z, X, -Z); bar(-X, zt, X, zt); bar(-X, Z, X, Z); bar(-X, -Z, -X, Z); bar(X, -Z, X, Z); bar(xr, zt, xr, Z);
    for (let i = 1; i < 7; i++) bar(-X + i * 2 * X / 7, -Z, -X + i * 2 * X / 7, zt);
    bar(-X, (-Z + zt) / 2, -X + 8 * X / 7, (-Z + zt) / 2);
    for (let i = 1; i < 5; i++) { const z = zt + i * (Z - zt) / 5; bar(xr, z, X, z); }
    decal(g, xr + X - 0.03, Z - zt - 0.03, (xr - X) / 2, b + 0.0006, (Z + zt) / 2, 'eqMat', (c, a, e) => {
      fill(c, a, e, '#232426'); c.strokeStyle = '#34363a'; c.lineWidth = 1;
      for (let i = 0; i < 26; i++) { c.beginPath(); c.moveTo(i * a / 26, 0); c.lineTo(i * a / 26, e); c.moveTo(0, i * a / 26); c.lineTo(a, i * a / 26); c.stroke(); }
      T(c, 'WORK MAT', a * 0.12, e * 0.93, e * 0.045, '#9a9da2');
    }, { rot: [-PI / 2, 0, 0], px: 512, rough: 0.95 });
  });

  D('solder_station', 'Soldering / hot-air station', 'Electronics', [0.26, 0.17, 0.28], { main: '#2e3f9e', accent: '#d5d8da' }, {}, (g, w, h, d, S) => {
    const m = S('main'), a = S('accent'), bw = w * 0.7, bx = w / 2 - bw / 2, z = d / 2 - 0.035, bh = h - 0.022;
    [-1, 1].forEach((s) => box(g, 0.02, 0.006, d * 0.7, bx + s * bw * 0.36, 0, -0.02, BLK()));
    box(g, bw, bh - 0.006, d - 0.06, bx, 0.006, -0.03, m);
    box(g, bw, bh - 0.006, 0.026, bx, 0.006, z - 0.012, a);
    decal(g, bw * 0.96, bh * 0.92, bx, bh * 0.52, z + 0.0015, 'eqSolder', (c, x, y) => {
      fill(c, x, y, '#d5d8da'); fill2(c, x * 0.32, y * 0.1, x * 0.6, y * 0.36, '#15181c');
      T(c, '320', x * 0.5, y * 0.28, y * 0.2, '#8d9aa5'); T(c, '350', x * 0.76, y * 0.28, y * 0.2, '#8d9aa5');
      for (let i = 0; i < 5; i++) { c.fillStyle = '#2c3a80'; c.beginPath(); c.arc(x * (0.36 + i * 0.125), y * 0.58, y * 0.045, 0, 7); c.fill(); }
      T(c, 'HOT AIR', x * 0.15, y * 0.1, y * 0.07, '#2c3a80');
    });
    cyl(g, 0.013, 0.014, bx - bw * 0.36, bh * 0.68, z + 0.006, STL(), { axis: 'z', seg: 16 });
    [-0.32, -0.02, 0.24].forEach((k, i) => cyl(g, 0.011, 0.02, bx + k * bw, bh * 0.2, z + 0.008, i ? BLK() : RED(), { axis: 'z', seg: 12 }));
    // top handle
    box(g, bw * 0.6, 0.012, 0.024, bx, h - 0.012, -0.03, BLK()); [-1, 1].forEach((s) => box(g, 0.02, 0.012, 0.024, bx + s * bw * 0.28, h - 0.024, -0.03, BLK()));
    // hot-air handpiece in a side holder, hose to the front
    const x = -w / 2 + 0.03;
    box(g, 0.036, h * 0.42, 0.05, x + 0.012, 0, 0.0, BLK());
    const hp = sub(g, x, h * 0.45, 0.0, -0.62);
    cyl(hp, 0.018, 0.12, 0, 0, 0, BLK(), { seg: 14, r2: 0.022 }); cyl(hp, 0.017, 0.03, 0, 0.072, 0, DRK(), { seg: 14 }); cyl(hp, 0.012, 0.03, 0, 0.09, 0, mt('#a58c6c', 0.4, 0.6), { seg: 12 });
    tube(g, [[x, h * 0.26, 0.042], [x, 0.03, 0.08], [x + 0.03, 0.012, d / 2 - 0.02], [bx - bw * 0.1, 0.02, d / 2 - 0.012], [bx - bw * 0.02, bh * 0.2, z + 0.016]], 0.0065, BLK(), { seg: 7 });
    tube(g, [[bx + bw * 0.24, bh * 0.2, z + 0.016], [bx + bw * 0.3, 0.02, d / 2 - 0.01], [bx + bw * 0.05, 0.006, d / 2 - 0.006], [bx - bw * 0.2, 0.006, d / 2 - 0.016]], 0.004, BLK(), { seg: 6 });
  });

  D('solder_iron_stand', 'Soldering iron stand', 'Electronics', [0.14, 0.18, 0.18], { main: '#cfd2d3' }, {}, (g, w, h, d, S) => {
    const m = S('main'), z = d / 2;
    prof(g, [[-z, 0], [z, 0], [z, 0.014], [z - 0.06, 0.02], [-z * 0.2, h * 0.42], [-z, h * 0.42]], w * 0.72, 0, m);
    box(g, w * 0.6, 0.008, 0.05, 0, 0.014, z - 0.032, DRK()); box(g, w * 0.4, 0.006, 0.034, 0, 0.018, z - 0.032, mt('#d8b04a', 0.95));
    const s = sub(g, 0, h * 0.52, -d * 0.1, 0.72);
    cyl(s, 0.018, 0.06, 0, -0.02, 0, BLK(), { seg: 14, r2: 0.028, open: false });
    cyl(s, 0.011, 0.1, 0, 0.05, 0, BLK(), { seg: 12, r2: 0.014 }); cyl(s, 0.015, 0.014, 0, 0.026, 0, mt('#2d5fb0', 0.5), { seg: 12 });
    tube(g, [[0, h * 0.88, d * 0.24], [0.02, h * 0.99, d * 0.36], [w * 0.4, h * 0.6, d * 0.3], [w * 0.46, 0.01, 0], [w * 0.3, 0.005, -d * 0.4]], 0.004, BLK(), { seg: 6 });
    cyl(g, w * 0.13, 0.03, -w * 0.36, 0.015, z - 0.03, GRY(), { seg: 16 }); cyl(g, w * 0.115, 0.006, -w * 0.36, 0.03, z - 0.03, mt('#b87333', 0.5, 0.6), { seg: 16 });
  });

  D('power_adapter_box', 'Fume extractor', 'Electronics', [0.22, 0.18, 0.18], { main: '#1d1e20' }, {}, (g, w, h, d, S) => {
    const m = S('main'), z = d / 2;
    box(g, w * 0.86, 0.01, d * 0.8, 0, 0, 0, BLK());
    rface(g, w, h - 0.008, d - 0.02, 0, 0.008, -0.004, 0.022, m);
    rface(g, w * 0.82, h * 0.76, 0.008, 0, h * 0.13, z - 0.012, 0.016, DRK());
    decal(g, w * 0.7, h * 0.6, 0, h * 0.5, z - 0.007, 'eqVent', drawVent);
    [-1, 1].forEach((s) => box(g, 0.01, h * 0.5, 0.01, s * w * 0.42, h * 0.26, z - 0.006, BLK()));
    cyl(g, 0.009, 0.006, w * 0.36, h * 0.1, z - 0.012, GRY(), { axis: 'z', seg: 12 });
    [-1, 1].forEach((s) => box(g, 0.003, h * 0.05, d * 0.5, s * (w / 2 - 0.001), h * 0.6, 0, DRK()));
  });

  D('ups_box', 'Electronics case', 'Electronics', [0.35, 0.35, 0.4], { main: '#1c1d1f' }, {}, (g, w, h, d, S) => {
    const m = S('main'), z = d / 2;
    [-1, 1].forEach((s) => [-1, 1].forEach((q) => cyl(g, 0.014, 0.012, s * w * 0.42, 0.006, q * d * 0.42, BLK(), { seg: 10 })));
    box(g, w, h - 0.01, d - 0.012, 0, 0.01, -0.006, m);
    box(g, w * 0.96, h - 0.03, 0.008, 0, 0.02, z - 0.006, DRK());
    decal(g, w * 0.8, h * 0.3, 0, h * 0.26, z - 0.0012, 'eqVentU', drawVent);
    rface(g, w * 0.36, h * 0.17, 0.003, -w * 0.2, h * 0.66, z - 0.001, 0.006, GLO());
    cyl(g, 0.014, 0.004, w * 0.32, h * 0.75, z - 0.001, GRY(), { axis: 'z', seg: 16 });
    [0, 1, 2].forEach((i) => cyl(g, 0.004, 0.003, w * (0.12 + i * 0.05), h * 0.75, z - 0.001, i ? DRK() : mt('#4fbf6a', 0.4), { axis: 'z', seg: 8 }));
    for (let i = 0; i < 9; i++) [-1, 1].forEach((s) => box(g, 0.003, 0.005, d * 0.4, s * w / 2, h * (0.35 + i * 0.05), 0, GLO()));
  });

  D('power_strip', 'Power strip', 'Electronics', [0.35, 0.045, 0.06], { main: '#e9e8e4' }, {}, (g, w, h, d, S) => {
    const m = S('main'), n = Math.max(1, Math.floor((w - 0.05) / 0.058)), st = (w - 0.05) / n;
    rbox(g, w, h - 0.004, d, 0, 0, 0, 0.012, m);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.01 + st * (i + 0.5);
      cyl(g, 0.0225, 0.004, x, h - 0.002, 0, m, { seg: 20 }); cyl(g, 0.0195, 0.0044, x, h - 0.0021, 0, GRY(), { seg: 20 });
      [-1, 1].forEach((s) => cyl(g, 0.0028, 0.005, x + s * 0.0095, h - 0.0023, 0, BLK(), { seg: 6 }));
    }
    box(g, 0.018, 0.006, 0.026, w / 2 - 0.02, h - 0.006, 0, RED());
    cyl(g, 0.004, 0.012, -w / 2 + 0.004, h * 0.4, 0, m, { axis: 'x', seg: 8 });
  }, 'floor');

  D('boombox_case', 'Printed device with orange ring', 'Electronics', [0.46, 0.14, 0.14], { main: '#eeece8', accent: '#e2702a' }, {}, (g, w, h, d, S) => {
    const m = S('main'), z = d / 2 - 0.004, x0 = -w / 2, x1 = w / 2, b = h * 0.2, k = BLK(), D0 = d - 0.008;
    // black tray with slanted ends, pointed left end
    face(g, [[x0 + 0.03, 0], [x1 - 0.035, 0], [x1, h * 0.26], [x1, h * 0.3], [x0 + 0.02, h * 0.3], [x0, h * 0.5], [x0, h * 0.42]], D0, -D0 / 2, k);
    // white left module (hexagonal outline) with black perforated cheek
    face(g, [[x0, h * 0.45], [x0 + 0.03, b], [x0 + w * 0.29, b], [x0 + w * 0.29, h], [x0 + 0.05, h]], D0 - 0.004, -D0 / 2 + 0.002, k);
    face(g, [[x0 + 0.03, h * 0.42], [x0 + 0.055, b], [x0 + w * 0.285, b], [x0 + w * 0.285, h * 0.985], [x0 + 0.065, h * 0.985]], D0, -D0 / 2 + 0.003, m);
    // white right module
    face(g, [[x1 - w * 0.18, h * 0.24], [x1, h * 0.24], [x1, h * 0.9], [x1 - 0.012, h * 0.97], [x1 - w * 0.18, h * 0.97]], D0, -D0 / 2 + 0.001, m);
    // glass middle with electronics
    const mw = w * 0.53, mx = x0 + w * 0.285 + mw / 2;
    box(g, mw, h * 0.78, 0.01, mx, b, -D0 / 2 + 0.005, k); box(g, mw, 0.008, D0, mx, h * 0.96 - 0.008, 0, DRK());
    [0.18, 0.42, 0.62, 0.8].forEach((q, i) => box(g, mw * 0.16, h * (0.2 + (i % 2) * 0.14), d * 0.3, mx - mw / 2 + q * mw, h * 0.3, -0.01, i % 2 ? GRY() : mt('#2f5e46', 0.6)));
    [0, 1, 2].forEach((i) => tube(g, [[mx - mw * 0.38, h * 0.4, 0.01 + i * 0.008], [mx - mw * 0.05, h * (0.62 + i * 0.06), 0.02], [mx + mw * 0.3, h * 0.42, 0.012 + i * 0.006]], 0.002, i ? S('accent') : RED(), { seg: 4 }));
    box(g, mw, h * 0.66, 0.003, mx, h * 0.3, z - 0.004, mt('#121317', 0.06, 0, 0.5));
    // orange ring
    const rx = x0 + w * 0.185, ry = h * 0.56;
    cyl(g, h * 0.2, 0.004, rx, ry, z + 0.001, k, { axis: 'z', seg: 24 }); torus(g, h * 0.155, h * 0.036, rx, ry, z, S('accent'));
    cyl(g, h * 0.1, 0.006, rx, ry, z + 0.001, DRK(), { axis: 'z', seg: 16 });
  });

  // ================= Machines =================
  D('glovebox', 'Blasting / glove cabinet', 'Machines', [0.8, 0.66, 0.62], { main: '#eceae6' }, { sign: true }, (g, w, h, d, S, p) => {
    const m = S('main'), H = p.sign ? h - 0.085 : h, z = d / 2 - 0.012, lo = [z, H * 0.42], hi = [z - d * 0.38, H], bw = w - 0.03, bx = 0.015;
    prof(g, [[-d / 2, 0], [z, 0], lo, hi, [-d / 2, H]], bw, bx, m);
    // black gasket on the side edges
    [-1, 1].forEach((s) => rod(g, [bx + s * (bw / 2 - 0.004), lo[1], lo[0]], [bx + s * (bw / 2 - 0.004), hi[1], hi[0]], 0.005, BLK(), 6));
    box(g, bw * 0.98, 0.006, 0.006, bx, H * 0.415, z, GRY());
    box(g, bw * 1.0, 0.01, d - 0.01, bx, 0, -0.004, GRY());
    const s = slope(g, lo, hi, bx), L = s.len, W = bw * 0.78, V = L * 0.66;
    box(s, bw * 0.94, L * 0.94, 0.01, 0, -L * 0.47, 0.005, m);
    decal(s, W, V, 0, 0.012, 0.0106, 'eqGlove', (c, a, b) => {
      const q = c.createLinearGradient(0, 0, a, b); q.addColorStop(0, '#6f7274'); q.addColorStop(1, '#8f9190'); c.fillStyle = q; c.fillRect(0, 0, a, b);
      c.strokeStyle = '#3a3c3f'; c.lineWidth = b * 0.13; c.beginPath(); c.arc(a * 0.35, b * 1.05, b * 0.85, -PI * 0.5, -PI * 0.02); c.stroke();
      c.fillStyle = '#d5552e'; c.beginPath(); c.ellipse(a * 0.24, b * 0.8, a * 0.06, b * 0.2, 0.1, 0, 7); c.fill(); c.beginPath(); c.ellipse(a * 0.55, b * 0.9, a * 0.05, b * 0.12, -0.3, 0, 7); c.fill();
    }, { rough: 0.12, px: 512 });
    [[W + 0.02, 0.01, 0, V / 2 + 0.012], [W + 0.02, 0.01, 0, -V / 2 + 0.002]].forEach((q) => box(s, q[0], q[1], 0.006, 0, q[3], 0.012, m));
    [-1, 1].forEach((k) => box(s, 0.01, V, 0.006, k * (W / 2 + 0.005), 0.012 - V / 2, 0.012, m));
    // glove ports
    const r = Math.min(H * 0.165, w * 0.125);
    [-1, 1].forEach((k) => {
      const x = bx + k * bw * 0.255, y = H * 0.21;
      cyl(g, r, 0.012, x, y, z + 0.004, BLK(), { axis: 'z', seg: 28 }); torus(g, r * 0.86, r * 0.12, x, y, z + 0.004, BLK());
      cyl(g, r * 0.74, 0.002, x, y, z + 0.0108, mt('#08090a', 0.9), { axis: 'z', seg: 24 });
      [-0.4, 0, 0.4].forEach((q) => box(g, r * 1.3 * Math.cos(q), 0.004, 0.002, x, y + q * r, z + 0.0115, DRK(), { rot: [0, 0, 0.35] }));
    });
    // side hatch (left)
    box(g, 0.014, H * 0.62, d * 0.44, -w / 2 + 0.022, H * 0.06, -d * 0.2, m); box(g, 0.012, 0.05, 0.014, -w / 2 + 0.009, H * 0.34, -d * 0.02, GRY());
    if (p.sign) {
      const sw = w * 0.32, sz = -d * 0.24, a = [sz + 0.075, H], t = [sz, h];
      prof(g, [[sz - 0.075, H], a, t], sw, bx, WHT());
      decal(slope(g, a, t, bx), sw * 0.9, 0.095, 0, -0.004, 0.001, 'eqFan', (c, x, y) => {
        fill(c, x, y, '#f4f3ef');
        ['FAN', 'LIGHT', 'FILTER'].forEach((q, i) => { T(c, q, x * 0.44, y * (0.24 + i * 0.27), y * 0.19, '#222', { a: 'left' }); c.fillStyle = '#222'; c.beginPath(); c.arc(x * 0.36, y * (0.24 + i * 0.27), y * 0.07, 0, 7); c.fill(); });
      });
    }
  });

  D('filter_unit', 'Dust filter unit', 'Machines', [0.4, 0.7, 0.4], { main: '#eae9e5' }, {}, (g, w, h, d, S) => {
    const m = S('main'), bw = w * 0.78, bx = w / 2 - bw / 2, y0 = 0.11, y1 = h - 0.05, z = d / 2 - 0.004;
    box(g, bw, y1 - y0, d - 0.008, bx, y0, 0, m);
    box(g, bw - 0.012, 0.004, d - 0.02, bx, y1, 0, m);
    [-1, 1].forEach((s) => [-1, 1].forEach((q) => {
      const x = bx + s * (bw / 2 - 0.025), zz = q * (d / 2 - 0.035);
      box(g, 0.03, y0 - 0.05, 0.03, x, 0.05, zz, m); box(g, 0.026, 0.02, 0.04, x, 0.035, zz, GRY()); cyl(g, 0.022, 0.02, x, 0.022, zz, BLK(), { axis: 'x', seg: 14 });
    }));
    rface(g, bw * 0.36, bw * 0.38, 0.006, bx + bw * 0.14, y0 + (y1 - y0) * 0.5, z + 0.001, 0.014, BLK());
    [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0]].forEach(([s, q]) => cyl(g, 0.004, 0.002, bx + s * bw * 0.46, (y0 + y1) / 2 + q * (y1 - y0) * 0.46, z + 0.001, GRY(), { axis: 'z', seg: 8 }));
    // top: emergency stop and switch
    box(g, 0.055, 0.02, 0.055, bx + bw * 0.26, y1 + 0.002, d * 0.25, mt('#e0b820', 0.6)); cyl(g, 0.011, 0.018, bx + bw * 0.26, y1 + 0.029, d * 0.25, DRK(), { seg: 12 }); cyl(g, 0.021, 0.014, bx + bw * 0.26, h - 0.007, d * 0.25, RED(), { seg: 20 });
    box(g, 0.085, 0.012, 0.035, bx - bw * 0.12, y1 + 0.002, d * 0.28, BLK()); box(g, 0.02, 0.006, 0.016, bx - bw * 0.04, y1 + 0.012, d * 0.28, GRY());
    // two metal hoses on the left
    const hz = mt('#c9c8c1', 0.45, 0.4), xl = bx - bw / 2;
    [0, 1].forEach((i) => {
      const a = d * (0.12 - i * 0.22), y = y1 - 0.05 - i * 0.07;
      tube(g, [[xl, y, a], [xl - w * 0.1, y - 0.03, a], [-w / 2 + 0.018 + i * 0.012, h * 0.45, a + 0.02], [-w / 2 + 0.024 + i * 0.03, h * 0.16, a + 0.03]], 0.0105, hz, { seg: 8 });
      cyl(g, 0.016, 0.02, xl - 0.008, y, a, STL(), { axis: 'x', seg: 10 }); cyl(g, 0.013, 0.045, -w / 2 + 0.024 + i * 0.03, h * 0.14, a + 0.03, i ? RED() : WHT(), { seg: 10 });
    });
  }, 'floor');

  D('lpkf_e33', 'LPKF ProtoMat E33', 'Machines', [0.44, 0.32, 0.48], { main: '#e3e4e2', accent: '#b9bcbe' }, {}, (g, w, h, d, S) => {
    const m = S('main'), a = S('accent', { rough: 0.4, metal: 0.5 }), z = d / 2, by = h * 0.24, bh = h * 0.2, tw = w * 0.76;
    // base plate, rails and feet
    box(g, w, 0.022, d * 0.96, 0, 0.014, -d * 0.02, a);
    [-1, 1].forEach((s) => { [-1, 1].forEach((q) => cyl(g, 0.014, 0.014, s * w * 0.44, 0.007, q * d * 0.4, BLK(), { seg: 10 })); box(g, 0.03, by - 0.036, d * 0.86, s * w * 0.38, 0.036, 0, a); });
    box(g, w * 0.94, 0.026, 0.022, 0, h * 0.13, z - 0.013, a); [-1, 1].forEach((s) => cyl(g, 0.012, 0.024, s * w * 0.2, h * 0.1, z - 0.02, WHT(), { axis: 'z', seg: 12 }));
    // table body with PCB
    box(g, tw, bh, d * 0.78, 0, by, d * 0.09, m);
    box(g, tw * 0.94, 0.006, d * 0.7, 0, by + bh, d * 0.09, GRY());
    decal(g, tw * 0.82, d * 0.56, 0, by + bh + 0.0068, d * 0.08, 'eqPcb', (c, x, y) => {
      fill(c, x, y, '#b9ad3f');
      for (let i = 0; i < 60; i++) { c.fillStyle = ['rgba(120,140,50,.45)', 'rgba(210,190,80,.45)', 'rgba(150,110,40,.3)'][i % 3]; c.beginPath(); c.ellipse((i * 97 % 100) / 100 * x, (i * 61 % 100) / 100 * y, x * 0.09, y * 0.06, i, 0, 7); c.fill(); }
      c.strokeStyle = '#8a6a2a'; c.lineWidth = 6; c.strokeRect(3, 3, x - 6, y - 6);
    }, { rot: [-PI / 2, 0, 0], rough: 0.45 });
    decal(g, tw * 0.4, bh * 0.72, 0, by + bh * 0.46, d * 0.48 + 0.001, 'eqLpkfD', lpkf('#4a4d52'), { alpha: true });
    decal(g, tw * 0.22, bh * 0.16, tw * 0.35, by + bh * 0.8, d * 0.48 + 0.001, 'eqE33', (c, x, y) => { c.clearRect(0, 0, x, y); T(c, 'ProtoMat E33', x / 2, y / 2, y * 0.8, '#333'); }, { alpha: true });
    // gantry
    const gz = -d * 0.2, gy = h * 0.62;
    [-1, 1].forEach((s) => { box(g, 0.02, h * 0.62, 0.07, s * (w / 2 - 0.02), h * 0.12, gz, a); box(g, 0.012, h * 0.2, 0.05, s * (w / 2 - 0.036), h * 0.44, gz, mt('#2f6fb0', 0.5)); });
    box(g, w - 0.06, h * 0.12, 0.03, 0, gy, gz - 0.02, a); [0, 1].forEach((i) => cyl(g, 0.006, w - 0.06, 0, gy + 0.004 + i * h * 0.1, gz + 0.012, STL(), { axis: 'x', seg: 8 }));
    const sx = w * 0.26;
    box(g, 0.065, h * 0.24, 0.045, sx, gy - h * 0.06, gz + 0.03, m); cyl(g, 0.018, h * 0.3, sx, h * 0.82, gz + 0.066, BLK(), { seg: 14 }); cyl(g, 0.012, h * 0.12, sx, h * 0.61, gz + 0.066, STL(), { seg: 12, r2: 0.016 });
    cyl(g, 0.008, h * 0.07, sx + 0.03, h * 0.965, gz + 0.03, BLK(), { seg: 8 });
    hose(g, [[sx - 0.03, gy + 0.02, gz + 0.04], [sx - 0.05, h * 0.92, gz - 0.02], [0, h * 0.88, -d * 0.38], [-w * 0.2, h * 0.5, -d * 0.45]], 0.013, WHT(), 26);
  });

  D('lpkf_s63', 'LPKF ProtoMat S63', 'Machines', [0.67, 0.54, 0.8], { main: '#1c2238', accent: '#d4d6d8' }, {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.45 }), a = S('accent'), y0 = h * 0.17, z = d / 2 - 0.014, cz = -d * 0.14, rz = z - cz, ry = h - y0, B = -d / 2;
    const curve = (k) => {
      const o = [];
      for (let i = 0; i <= 16; i++) { const t = PI / 2 * i / 16; o.push([cz + rz * k * Math.cos(t), y0 + ry * k * Math.sin(t)]); }
      for (let i = 1; i <= 6; i++) { const t = PI / 2 * i / 6; o.push([cz - (cz - B) * Math.sin(t), y0 + ry * k * (0.8 + 0.2 * Math.cos(t))]); }
      o.push([B, y0]);
      return o;
    };
    // navy base with a rounded nose
    [-1, 1].forEach((s) => box(g, 0.05, 0.012, d * 0.8, s * w * 0.4, 0, 0, BLK()));
    prof(g, [[B, 0.01], [z - 0.05, 0.01], [z - 0.012, 0.022], [z, 0.05], [z, y0], [B, y0]], w, 0, m);
    // grey quarter-round cheeks
    const T0 = 0.03;
    [-1, 1].forEach((s) => prof(g, curve(0.985), T0, s * (w / 2 - T0 / 2), a));
    // machine under the hood
    box(g, w * 0.8, 0.025, d * 0.6, 0, y0, -d * 0.02, a); box(g, w * 0.6, 0.006, d * 0.42, 0, y0 + 0.025, 0.02, mt('#4c5054', 0.6));
    box(g, w * 0.86, h * 0.14, 0.09, 0, h * 0.52, -d * 0.2, a); [-1, 1].forEach((s) => box(g, 0.05, h * 0.36, 0.12, s * w * 0.38, y0, -d * 0.2, GRY()));
    box(g, 0.13, h * 0.32, 0.12, -w * 0.12, h * 0.44, -d * 0.08, a); cyl(g, 0.026, h * 0.2, -w * 0.12, h * 0.37, -d * 0.02 + 0.03, STL(), { seg: 14 });
    decal(g, 0.1, 0.045, -w * 0.12, h * 0.68, -d * 0.08 + 0.0608, 'eqS63', (c, x, y) => { fill(c, x, y, '#dfe1e2'); T(c, 'S63', x / 2, y / 2, y * 0.7, '#445'); });
    box(g, w * 0.5, h * 0.3, 0.1, w * 0.12, h * 0.42, -d * 0.36, GRY());
    // smoked hood, front lip and handle
    skin(g, curve(1), -w / 2 + T0, w / 2 - T0, K.mat('#0d0f14', { rough: 0.06, opacity: 0.8, side: THREE.DoubleSide }));
    box(g, w - 2 * T0, 0.02, 0.012, 0, y0 - 0.01, z + 0.001, BLK());
    box(g, w * 0.34, 0.012, 0.014, 0, y0 * 0.62, d / 2 - 0.007, STL()); box(g, w * 0.36, 0.028, 0.004, 0, y0 * 0.55, z + 0.001, BLK());
    const t = 0.62, nz = Math.cos(t) / rz, ny = Math.sin(t) / ry;
    const s = sub(g, w * 0.02, y0 + ry * Math.sin(t), cz + rz * Math.cos(t), -Math.atan2(ny, nz));
    decal(s, w * 0.44, w * 0.44 * 0.36, 0, 0, 0.005, 'eqLpkfW', lpkf('#ffffff'), { alpha: true, px: 512 });
  });

  D('xtool_p2s', 'xTool P2S laser cutter', 'Machines', [1.0, 0.268, 0.639], { main: '#34363b' }, { riser: false }, (g, w, h, d, S, p) => {
    const m = S('main', { rough: 0.5, metal: 0.15 }), bk = BLK(), R = 0.035, z = d / 2 - 0.004, D0 = d - 0.008, y0 = p.riser ? h * 0.405 : 0.0, H = h - y0, xs = w * 0.3; // xs = seam of the right section
    const top = y0 + H;
    if (p.riser) {
      rbox(g, w * 0.985, y0 - 0.006, D0 * 0.985, 0, 0, 0, R, m);
      box(g, w * 0.97, 0.008, D0 * 0.97, 0, y0 - 0.007, 0, bk);
      box(g, xs + w * 0.4, y0 * 0.84, 0.005, (xs - w * 0.4) / 2, y0 * 0.06, z - 0.002, mt('#2b2d31', 0.55));
      box(g, xs + w * 0.4, 0.006, 0.006, (xs - w * 0.4) / 2, y0 * 0.9, z - 0.002, bk);
      [-w * 0.4, xs].forEach((x) => box(g, 0.003, y0 * 0.9, 0.006, x, y0 * 0.04, z - 0.002, bk));
    } else [-1, 1].forEach((s) => [-1, 1].forEach((q) => cyl(g, 0.02, 0.012, s * w * 0.42, 0.006, q * d * 0.38, bk, { seg: 12 })));
    const yb = p.riser ? y0 : 0.01;
    rbox(g, w, top - yb - 0.016, D0, 0, yb, 0, R, m);
    rbox(g, w - 0.008, 0.008, D0 - 0.008, 0, top - 0.016, 0, R - 0.003, m); rbox(g, w - 0.024, 0.008, D0 - 0.024, 0, top - 0.008, 0, R - 0.008, m);
    // front: seam, silver line, drop door shade, handle notch
    const ly = y0 + H * 0.56, L = -w / 2 + R * 0.4;
    box(g, xs + w / 2 - R, H * 0.44, 0.002, (xs - w / 2 + R) / 2, y0 + H * 0.06, z, mt('#2b2d31', 0.55));
    tube(g, [[L, ly + 0.012, z - 0.006], [-w * 0.42, ly + 0.01, z + 0.0005], [-w * 0.15, ly, z + 0.001], [xs * 0.4, ly - 0.007, z + 0.001], [xs, ly - 0.006, z + 0.001]], 0.0032, STL(), { seg: 6, steps: 24 });
    box(g, 0.004, H * 0.9, 0.003, xs, y0 + H * 0.05, z, bk); box(g, 0.004, 0.002, D0 * 0.94, xs, top - 0.001, 0, bk);
    box(g, w * 0.11, 0.026, 0.004, xs + w * 0.07, y0 + H * 0.1, z, bk); box(g, w * 0.012, H * 0.12, 0.003, xs - w * 0.012, y0 + H * 0.36, z + 0.001, bk);
    // dark glass lid, start button
    box(g, xs + w / 2 - 0.05, 0.003, D0 * 0.82, (xs - w / 2 + 0.03) / 2, top - 0.0015, -0.01, GLO());
    cyl(g, 0.019, 0.004, w * 0.41, top - 0.0015, d * 0.36, STL(), { seg: 24 }); cyl(g, 0.013, 0.004, w * 0.41, top - 0.001, d * 0.36, ALU(), { seg: 24 });
    decal(g, w * 0.09, 0.016, -w * 0.1, y0 + H * 0.8, z + 0.001, 'eqXtool', (c, a, b) => { c.clearRect(0, 0, a, b); T(c, 'XTOOL', a / 2, b / 2, b * 0.95, '#0d0e10'); }, { alpha: true });
    decal(g, 0.045, 0.024, -w / 2 + R + 0.02, y0 + H * 0.68, z + 0.001, 'eqLaser', (c, a, b) => { fill(c, a, b, '#d7b51c'); c.strokeStyle = '#222'; c.lineWidth = 6; c.strokeRect(6, 6, a - 12, b - 12); for (let i = 0; i < 4; i++) fill2(c, a * 0.32, b * (0.22 + i * 0.16), a * 0.55, b * 0.06, '#333'); fill2(c, a * 0.1, b * 0.3, a * 0.15, b * 0.4, '#333'); });
    cyl(g, 0.05, 0.004, w * 0.36, y0 + H * 0.5, -d / 2 + 0.002, bk, { axis: 'z', seg: 20 });
  });

  D('extraction_duct', 'Extraction duct', 'Machines', [0.3, 1.6, 0.3], { main: '#b4b8ba', accent: '#1a1b1d' }, {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.35, metal: 0.75 }), r = Math.min(0.0625, w * 0.24, d * 0.3), x = w / 2 - r - 0.012, z = -d / 2 + r + 0.012, y = h * 0.46;
    cyl(g, r, h - y, x, (h + y) / 2, z, m, { seg: 20 });
    // spiral seams
    for (let q = y + 0.16; q < h - 0.02; q += 0.1) cyl(g, r + 0.0015, 0.006, x, q, z, m, { seg: 20, rot: [0, 0, 0.16] });
    [y + 0.012, y + 0.12, h - 0.02].forEach((q) => cyl(g, r + 0.006, 0.02, x, q, z, GRY(), { seg: 20 }));
    // valve: side outlet ring with damper disc, clamp lever
    const o = z + r;
    cyl(g, r * 0.62, 0.05, x, y + 0.065, o, m, { axis: 'z', seg: 18 }); torus(g, r * 0.6, r * 0.1, x, y + 0.065, o + 0.026, STL()); cyl(g, r * 0.5, 0.003, x, y + 0.065, o + 0.026, DRK(), { axis: 'z', seg: 16 });
    box(g, 0.012, 0.05, 0.012, x - r - 0.004, y + 0.1, z, GRY());
    [h * 0.72, h * 0.93].forEach((q) => { cyl(g, r + 0.004, 0.018, x, q, z, STL(), { seg: 20 }); box(g, 0.03, 0.018, 0.02, x, q - 0.009, -d / 2 + 0.008, STL()); });
    // corrugated hose bending down to the left and forward
    const k = r * 0.92, e = -w / 2 + k;
    hose(g, [[x, y + 0.01, z], [x, y * 0.78, z + 0.004], [x - (x - e) * 0.3, y * 0.5, z + d * 0.08], [x - (x - e) * 0.72, y * 0.26, z + d * 0.18], [e, k * 1.02, d / 2 - k - 0.005]], k, S('accent', { rough: 0.75 }), Math.max(20, Math.round(h * 20)));
    cyl(g, r + 0.004, 0.03, x, y, z, STL(), { seg: 20 });
  }, 'wall');

  D('air_purifier', 'Air purifier', 'Machines', [0.24, 0.74, 0.24], { main: '#efeeeb' }, {}, (g, w, h, d, S) => {
    const m = S('main'), r = 0.022, ph = h * 0.66, y = 0.025 + ph / 2;
    rbox(g, w * 0.92, 0.014, d * 0.92, 0, 0, 0, r, DRK());
    rbox(g, w, h - 0.018, d, 0, 0.014, 0, r, m); rbox(g, w - 0.014, 0.004, d - 0.014, 0, h - 0.004, 0, r, GRY());
    const dots = (c, a, b) => { fill(c, a, b, '#efeeeb'); c.fillStyle = '#74777a'; const s = a / 24; for (let v = s / 2, i = 0; v < b; v += s * 0.87, i++) for (let u = s / 2 + (i % 2) * s / 2; u < a; u += s) { c.beginPath(); c.arc(u, v, s * 0.25, 0, 7); c.fill(); } };
    [[0, d / 2 + 0.0006, 0, w], [0, -d / 2 - 0.0006, PI, w], [w / 2 + 0.0006, 0, PI / 2, d], [-w / 2 - 0.0006, 0, -PI / 2, d]].forEach((q) => decal(g, q[3] - 2 * r, ph, q[0], y, q[1], 'eqDots', dots, { rot: [0, q[2], 0], px: 384 }));
    cyl(g, 0.031, 0.003, 0, h * 0.88, d / 2 + 0.0005, GRY(), { axis: 'z', seg: 28 }); cyl(g, 0.028, 0.003, 0, h * 0.88, d / 2 + 0.0012, GLO(), { axis: 'z', seg: 28 });
    screen(g, 0.03, 0.03, 0, h * 0.88, d / 2 + 0.0032, 'eqAir', (c, a, b) => { fill(c, a, b, '#0c0d10'); T(c, '012', a / 2, b * 0.42, b * 0.42, '#dff3ff'); fill2(c, a * 0.2, b * 0.74, a * 0.6, b * 0.06, '#59c97a'); });
  });

  D('vacuum', 'Workshop vacuum', 'Machines', [0.42, 0.5, 0.42], { main: '#f0c419', accent: '#222326' }, {}, (g, w, h, d, S) => {
    const y = S('main'), k = S('accent'), R = Math.min(w, d) / 2 - 0.045, x = 0.02, z = -0.02;
    for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, X = x + Math.cos(a) * R * 0.95, Z = z + Math.sin(a) * R * 0.95; box(g, 0.05, 0.03, 0.05, X, 0.035, Z, k); cyl(g, 0.02, 0.02, X, 0.021, Z, GRY(), { axis: 'x', seg: 12 }); }
    cyl(g, R * 0.92, h * 0.5, x, 0.05 + h * 0.25, z, y, { seg: 28, r2: R });
    cyl(g, R + 0.008, 0.03, x, 0.06 + h * 0.5, z, k, { seg: 28 });
    cyl(g, R * 0.97, h * 0.2, x, 0.075 + h * 0.6, z, y, { seg: 28, r2: R * 0.72 });
    cyl(g, R * 0.7, h * 0.05, x, 0.075 + h * 0.725, z, k, { seg: 24, r2: R * 0.62 });
    tube(g, [[x - R * 0.55, h * 0.88, z], [x - R * 0.42, h - 0.012, z], [x + R * 0.42, h - 0.012, z], [x + R * 0.55, h * 0.88, z]], 0.012, k, { seg: 8, tension: 0.2 });
    box(g, 0.05, 0.012, 0.03, x, h * 0.9, z + R * 0.42, RED()); box(g, 0.075, 0.01, 0.05, x, h * 0.89, z + R * 0.42, k);
    [-1, 1].forEach((s) => box(g, 0.016, 0.08, 0.03, x + s * (R + 0.008), h * 0.5, z, k));
    decal(g, R * 0.7, h * 0.13, x, h * 0.4, z + R + 0.001, 'eqVac', (c, a, b) => { fill(c, a, b, '#222326'); T(c, 'WET & DRY', a / 2, b * 0.42, b * 0.32, '#f0c419'); fill2(c, a * 0.2, b * 0.7, a * 0.6, b * 0.08, '#ddd'); });
    // hose: from the inlet around the front, lying on the floor
    cyl(g, 0.026, 0.04, x - R * 0.75, h * 0.42, z + R * 0.75, k, { seg: 14, rot: [PI / 2, 0, PI / 4] });
    const r = 0.021, X = w / 2 - r, Z = d / 2 - r;
    hose(g, [[x - R * 0.78, h * 0.42, z + R * 0.78], [-X, h * 0.33, Z * 0.7], [-X * 0.9, 0.06, Z], [0, r, Z], [X * 0.88, r, Z * 0.86], [X, r, 0], [X * 0.92, r * 1.4, -Z * 0.8]], r, k, 48);
  }, 'floor');

  D('vise', 'Bench vise', 'Machines', [0.16, 0.18, 0.3], { main: '#1f6b4a' }, {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.45 }), st = STL(), jw = w * 0.82, y = h * 0.42, jy = h - 0.012;
    cyl(g, w * 0.42, 0.018, 0, 0.009, -d * 0.18, m, { seg: 20 }); [-1, 1].forEach((s) => box(g, 0.035, 0.016, 0.05, s * (w / 2 - 0.0175), 0, -d * 0.18, m));
    cyl(g, w * 0.3, h * 0.3, 0, 0.018 + h * 0.15, -d * 0.18, m, { seg: 16, r2: w * 0.24 });
    box(g, w * 0.5, h * 0.24, d * 0.5, 0, y - h * 0.06, -d * 0.25, m);                   // fixed body
    prof(g, [[-d * 0.5, y], [-d * 0.02, y], [-d * 0.02, jy], [-d * 0.12, jy], [-d * 0.36, y + h * 0.3]], jw * 0.8, 0, m);
    box(g, jw, h * 0.22, 0.03, 0, jy - h * 0.22 + 0.012, -d * 0.06, m); box(g, jw, h * 0.12, 0.008, 0, h - h * 0.12, 0, st);
    box(g, w * 0.34, h * 0.17, d * 0.48, 0, y - h * 0.02, d * 0.14, m);                  // sliding bar
    prof(g, [[d * 0.06, y - h * 0.08], [d * 0.36, y - h * 0.08], [d * 0.36, y + h * 0.2], [d * 0.16, jy], [d * 0.06, jy]], jw * 0.72, 0, m);
    box(g, jw, h * 0.22, 0.03, 0, jy - h * 0.22 + 0.012, d * 0.1, m); box(g, jw, h * 0.12, 0.008, 0, h - h * 0.12, d * 0.05, st);
    cyl(g, 0.016, d * 0.1, 0, y + h * 0.05, d * 0.41, st, { axis: 'z', seg: 14 });
    rod(g, [-w * 0.44, y + h * 0.05 - 0.02, d / 2 - 0.012], [w * 0.44, y + h * 0.05 + 0.02, d / 2 - 0.012], 0.0055, st);
    [-1, 1].forEach((s) => sphere(g, 0.01, s * w * 0.44, y + h * 0.05 + s * 0.02, d / 2 - 0.012, BLK()));
    box(g, w * 0.4, h * 0.06, d * 0.14, 0, jy - h * 0.06, -d * 0.24, DRK());
  });

  D('jigsaw', 'Jigsaw', 'Machines', [0.25, 0.16, 0.09], { main: '#1f7f8c' }, {}, (g, w, h, d, S) => {
    const m = S('main'), k = BLK(), fx = -w / 2;
    box(g, w * 0.56, 0.005, d * 0.82, fx + w * 0.28, h * 0.16, 0, ALU());
    box(g, 0.006, h * 0.16, 0.002, fx + w * 0.14, 0, 0, STL());
    face(g, [[fx + w * 0.02, h * 0.3], [fx + w * 0.5, h * 0.22], [fx + w * 0.86, h * 0.3], [fx + w * 0.92, h * 0.52], [fx + w * 0.3, h * 0.62], [fx + w * 0.02, h * 0.6]], d * 0.62, -d * 0.31, m);
    face(g, [[fx + w * 0.02, h * 0.56], [fx + w * 0.2, h * 0.56], [fx + w * 0.34, h * 0.8], [fx + w * 0.8, h * 0.72], [fx + w * 0.78, h * 0.5], [fx + w * 0.95, h * 0.5], [fx + w * 0.97, h * 0.86], [fx + w * 0.8, h], [fx + w * 0.2, h * 0.99], [fx + w * 0.02, h * 0.82]], d * 0.44, -d * 0.22, m);
    box(g, w * 0.42, 0.012, d * 0.46, fx + w * 0.54, h * 0.92, 0, k, { rot: [0, 0, 0] });
    box(g, w * 0.2, h * 0.34, d * 0.72, w / 2 - w * 0.1, h * 0.24, 0, k);                       // battery
    box(g, 0.02, h * 0.36, d * 0.36, fx + w * 0.12, h * 0.16, 0, DRK()); cyl(g, 0.017, d, fx + w * 0.34, h * 0.42, 0, k, { axis: 'z', seg: 16 });
    decal(g, w * 0.3, h * 0.13, fx + w * 0.6, h * 0.44, d * 0.31 + 0.0008, 'eqSaw', (c, a, b) => { fill(c, a, b, '#1f7f8c'); T(c, '18V LXT', a / 2, b / 2, b * 0.62, '#fff'); });
  });

  D('robot_arm', 'Desktop robot arm', 'Machines', [0.3, 0.45, 0.2], { main: '#eeedea', accent: '#d12c76' }, {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.35 }), a = S('accent'), r = Math.min(0.036, d * 0.2), x0 = -w * 0.2, x1 = w * 0.12;
    rbox(g, w * 0.5, 0.012, d, x0 + w * 0.0, 0, 0, 0.02, DRK()); cyl(g, r * 1.35, h * 0.1, x0, 0.012 + h * 0.05, 0, m, { seg: 24 });
    cyl(g, r * 1.05, h * 0.04, x0, 0.012 + h * 0.12, 0, a, { seg: 24 });
    // lower arm (white capsule), leaning
    const y1 = h * 0.24, y2 = h * 0.66;
    cyl(g, r * 1.1, r * 2.5, x0, y1, 0, m, { axis: 'z', seg: 22 }); cyl(g, r * 0.85, r * 2.54, x0, y1, 0, a, { axis: 'z', seg: 22 });
    rod(g, [x0, y1, r * 0.4], [x0 + w * 0.06, y2, r * 0.4], r * 0.92, m, 18);
    cyl(g, r * 1.12, r * 2.6, x0 + w * 0.06, y2, 0, a, { axis: 'z', seg: 22 }); cyl(g, r * 0.8, r * 2.66, x0 + w * 0.06, y2, 0, m, { axis: 'z', seg: 20 });
    // upper arm to the head joint
    rod(g, [x0 + w * 0.06, y2, -r * 0.3], [x1, h * 0.82, -r * 0.3], r * 0.85, a, 18);
    cyl(g, r, r * 2.4, x1, h * 0.82, 0, a, { axis: 'z', seg: 22 }); cyl(g, r * 0.7, r * 2.46, x1, h * 0.82, 0, m, { axis: 'z', seg: 18 });
    cyl(g, r * 0.95, h * 0.16, x1, h * 0.92, 0, m, { seg: 22 }); cyl(g, r * 0.98, 0.006, x1, h * 0.88, 0, GRY(), { seg: 22 });
    // tool side
    rod(g, [x1, h * 0.82, 0], [w / 2 - r * 0.8, h * 0.7, 0], r * 0.6, m, 14); cyl(g, r * 0.75, h * 0.09, w / 2 - r * 0.8, h * 0.67, 0, m, { seg: 18 }); cyl(g, r * 0.5, h * 0.03, w / 2 - r * 0.8, h * 0.61, 0, DRK(), { seg: 14 });
    [-1, 1].forEach((s) => box(g, 0.006, h * 0.06, 0.014, w / 2 - r * 0.8 + s * 0.012, h * 0.54, 0, DRK()));
    tube(g, [[x0 - r, h * 0.12, -r], [x0 - r * 1.6, h * 0.4, -r * 1.2], [x0, h * 0.64, -r * 1.5]], 0.003, BLK(), { seg: 5 });
  });

  D('small_press', 'Small metal frame press', 'Machines', [0.3, 0.28, 0.3], { main: '#a9acae', accent: '#c08d58' }, {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.4, metal: 0.6 }), b = 0.022, X = w * 0.36, Z = d * 0.36;
    box(g, w, b, d, 0, 0, 0, S('accent', { rough: 0.8, tex: 'wood' }));
    [-1, 1].forEach((s) => {
      [-1, 1].forEach((q) => box(g, 0.018, h - b, 0.018, s * X, b, q * Z, m));
      [b, h * 0.52, h - 0.016].forEach((y) => box(g, 0.014, 0.014, 2 * Z, s * X, y, 0, m));
      rod(g, [s * X, b + 0.02, Z], [s * X, h * 0.9, -Z], 0.005, m, 6);
    });
    [-Z, 0, Z].forEach((z, i) => { rod(g, [-X, h - 0.01 - (i % 2) * 0.04, z], [X, h - 0.01 - (i % 2) * 0.04, z], 0.0075, STL()); });
    [0.36, 0.52].forEach((k, i) => { cyl(g, 0.02, 2 * X - 0.03, 0, h * k, 0.01 + i * 0.02, i ? STL() : DRK(), { axis: 'x', seg: 16 }); });
    box(g, 2 * X - 0.02, 0.006, d * 0.4, 0, h * 0.66, -0.01, m); box(g, 0.07, 0.07, 0.08, -X * 0.45, b, -Z * 0.4, DRK()); cyl(g, 0.024, 0.08, X * 0.35, b + 0.026, -Z * 0.4, GRY(), { axis: 'x', seg: 14 });
    cyl(g, 0.016, 0.012, -X - 0.014, h * 0.6, Z * 0.7, WHT(), { axis: 'x', seg: 12 });
    tube(g, [[-X * 0.45, b + 0.05, -Z * 0.7], [0, b + 0.02, -Z * 1.1], [w * 0.4, b + 0.005, -Z], [w * 0.46, b + 0.005, 0]], 0.0035, BLK(), { seg: 5 });
  }, 'floor');

  // ================= Audio =================
  function cone(g, r, x, y, z, front) {
    torus(g, r * 0.92, r * 0.08, x, y, z, DRK()); cyl(g, r * 0.86, 0.002, x, y, z + 0.001, GLO(), { axis: 'z', seg: 24 }); cyl(g, r * 0.7, 0.003, x, y, z + 0.0015, front || BLK(), { axis: 'z', seg: 24 }); sphere(g, r * 0.26, x, y, z + 0.001, DRK(), { scale: [1, 1, 0.5] });
  }
  D('speaker', 'Wall speaker', 'Audio', [0.17, 0.24, 0.17], { main: '#1b1c1e' }, { tilt: 12 }, (g, w, h, d, S, p) => {
    const m = S('main'), a = (p.tilt || 0) * PI / 180, D1 = d * 0.62, H = h * 0.88;
    box(g, 0.06, 0.07, 0.008, 0, h * 0.62, -d / 2 + 0.004, m); rod(g, [0, h * 0.68, -d / 2], [0, h * 0.62, -d * 0.12], 0.011, m); sphere(g, 0.018, 0, h * 0.68, -d / 2 + 0.03, DRK());
    const s = sub(g, 0, h / 2, d / 2 - D1 / 2 - 0.018, a);
    slab(s, [[-w * 0.36, -D1 / 2], [w * 0.36, -D1 / 2], [w / 2, D1 / 2 - 0.02], [w / 2 - 0.012, D1 / 2], [-w / 2 + 0.012, D1 / 2], [-w / 2, D1 / 2 - 0.02]], H, -H / 2, m);
    rface(s, w * 0.84, H * 0.92, 0.004, 0, -H * 0.46, D1 / 2 + 0.001, 0.012, DRK());
    cone(s, w * 0.31, 0, -H * 0.17, D1 / 2 + 0.003); cyl(s, w * 0.12, 0.004, 0, H * 0.28, D1 / 2 + 0.003, BLK(), { axis: 'z', seg: 18 }); sphere(s, w * 0.05, 0, H * 0.28, D1 / 2 + 0.003, GRY());
  }, 'wall');
  D('subwoofer', 'Subwoofer', 'Audio', [0.32, 0.36, 0.34], { main: '#1c1c1e' }, {}, (g, w, h, d, S) => {
    const m = S('main'), z = d / 2 - 0.012;
    [-1, 1].forEach((s) => [-1, 1].forEach((q) => cyl(g, 0.016, 0.015, s * w * 0.4, 0.0075, q * d * 0.4, BLK(), { seg: 10 })));
    box(g, w, h - 0.014, d - 0.012, 0, 0.014, -0.006, m);
    cyl(g, w * 0.43, 0.004, 0, h * 0.54, z + 0.001, DRK(), { axis: 'z', seg: 32 }); cone(g, w * 0.4, 0, h * 0.54, z);
    cyl(g, 0.022, 0.003, w * 0.36, h * 0.12, z + 0.001, GLO(), { axis: 'z', seg: 16 });
    box(g, 0.05, 0.012, 0.002, -w * 0.32, h * 0.08, z, GRY());
  }, 'floor');
  D('sound_speaker_small', 'Small desktop speaker', 'Audio', [0.16, 0.17, 0.12], { main: '#1f2023' }, {}, (g, w, h, d, S) => {
    const m = S('main'), a = -0.2, R = Math.min(w, h) / 2 - 0.004;
    rbox(g, w * 0.7, 0.014, d * 0.86, 0, 0, 0, 0.02, m);
    const s = sub(g, 0, h * 0.52, 0, a);
    cyl(s, R * 0.7, d * 0.62, 0, 0, -d * 0.08, m, { seg: 24, axis: 'z', r2: R * 0.94 });
    torus(s, R * 0.88, R * 0.1, 0, 0, d * 0.24, GRY()); cone(s, R * 0.74, 0, 0, d * 0.24);
    cyl(g, 0.007, 0.012, w * 0.24, 0.018, d * 0.32, GRY(), { seg: 12 });
  });
  D('amplifier', 'Combo amplifier', 'Audio', [0.3, 0.4, 0.4], { main: '#1e1f21', accent: '#3a3b3e' }, {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.85 }), z = d / 2, ph = h * 0.16;
    [-1, 1].forEach((s) => [-1, 1].forEach((q) => cyl(g, 0.015, 0.014, s * w * 0.4, 0.007, q * d * 0.4, BLK(), { seg: 10 })));
    box(g, w, h - 0.034, d - 0.016, 0, 0.012, -0.008, m);
    box(g, w * 0.9, h * 0.66, 0.006, 0, h * 0.08, z - 0.006, S('accent', { rough: 0.95 })); decal(g, w * 0.86, h * 0.62, 0, h * 0.41, z - 0.0024, 'eqVentA', drawVent);
    [[0, -1], [0, 1]].forEach(([, s]) => box(g, w * 0.92, 0.005, 0.008, 0, h * (0.41 + s * 0.335), z - 0.005, STL()));
    box(g, w * 0.92, ph * 0.7, 0.006, 0, h * 0.78, z - 0.006, GRY());
    for (let i = 0; i < 6; i++) { const x = (i - 2.8) * w * 0.135; cyl(g, 0.011, 0.012, x, h * 0.835, z - 0.0065, BLK(), { axis: 'z', seg: 12 }); }
    cyl(g, 0.004, 0.004, w * 0.42, h * 0.835, z - 0.002, RED(), { axis: 'z', seg: 8 });
    [-1, 1].forEach((s) => { box(g, 0.02, 0.022, 0.03, s * w * 0.3, h - 0.024, 0, STL()); [-1, 1].forEach((q) => [0.012, h - 0.05].forEach((y) => box(g, 0.026, 0.028, 0.026, s * (w / 2 - 0.0125), y, q * (d / 2 - 0.0135) - (q > 0 ? 0.015 : 0), BLK()))); });
    tube(g, [[-w * 0.3, h - 0.012, 0], [-w * 0.15, h - 0.009, 0], [w * 0.15, h - 0.009, 0], [w * 0.3, h - 0.012, 0]], 0.009, BLK(), { seg: 6 });
  });
})();
