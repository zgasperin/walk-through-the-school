/* Dining hall G-DIN: rows of tables, wooden ceiling with the red tube frame, card wall, corner showcases, Christmas things.
   Before the world is built this file also changes plan data (not the file): the hall gets the orange wall style and the two
   northern corners are opened, because the see-through showcase columns built here stand in them. */
(function () {
  const SC = window.SC, RE = window.RE, K = SC.K, P = SC.plan, PI = Math.PI, DEG = PI / 180, Q2 = Math.SQRT1_2;
  const WHITE = '#e6e3db', ORANGE = '#e07a1c', GREEN = '#6b9a35', BLUE = '#2f78c4';

  SC.on('before', () => {
    P.byId['G-DIN'].wall = 'orange';
    [[-0.2, -0.2, 2.2, 0.2], [-0.2, -0.2, 0.2, 2.2], [20.8, -0.2, 23.2, 0.2], [22.8, -0.2, 23.2, 2.2]].forEach((c) => P.cut('G', c[0], c[1], c[2], c[3], 0, 3, 'gap'));
  });

  /* ---------- small helpers ---------- */
  const wallMat = () => K.mat('#ffffff', { map: K.canvasTex('sc:w:orange', 8, 768, (g, W, H) => { g.fillStyle = '#e8e6e0'; g.fillRect(0, 0, W, H); g.fillStyle = ORANGE; g.fillRect(0, H * 0.35, W, H * 0.324); g.fillStyle = '#cfd0cb'; g.fillRect(0, H * 0.674, W, H); }, true), rough: 0.75 });
  const cs = SC.clamp, pick = (a, r) => a[Math.floor(r() * a.length)];
  // Many small three-sided needles in one geometry
  function Needles() { this.p = []; this.n = []; }
  Needles.prototype.add = function (o, d, len, w) {
    const D = new THREE.Vector3(d[0], d[1], d[2]).normalize(), A = new THREE.Vector3(Math.abs(D.y) > 0.9 ? 1 : 0, Math.abs(D.y) > 0.9 ? 0 : 1, 0).cross(D).normalize(), B = D.clone().cross(A), t = [o[0] + D.x * len, o[1] + D.y * len, o[2] + D.z * len], q = [];
    for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3, c = Math.cos(a), s = Math.sin(a); q.push([A.x * c + B.x * s, A.y * c + B.y * s, A.z * c + B.z * s]); }
    for (let i = 0; i < 3; i++) { const a = q[i], b = q[(i + 1) % 3], m = [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; [a, b].forEach((v) => { this.p.push(o[0] + v[0] * w, o[1] + v[1] * w, o[2] + v[2] * w); this.n.push(...m); }); this.p.push(...t); this.n.push(...m); }
  };
  Needles.prototype.mesh = function (m) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(this.p.length / 3 * 2), 2)); return new THREE.Mesh(g, m); };
  const ball = (g, r, x, y, z, m, d) => { const o = new THREE.Mesh(K.geo('ico' + (d || 0), () => new THREE.IcosahedronGeometry(1, d || 0)), m); o.position.set(x, y, z); o.scale.setScalar(r); g.add(o); return o; };
  const octPts = (r) => Array.from({ length: 8 }, (_, i) => { const a = PI / 8 + i * PI / 4; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });

  /* ---------- printed things ---------- */
  function cardsTex() { // 13 x 5 cells of 78 x 108
    return K.canvasTex('din-cards', 1014, 540, (g) => {
      const L = { x: [0.3, 0.5, 0.7], n: { 1: [[1, 0.5]], 2: [[1, 0.24], [1, 0.76]], 3: [[1, 0.24], [1, 0.5], [1, 0.76]] } }, two = (ys) => [].concat(...ys.map((y) => [[0, y], [2, y]]));
      L.n[4] = two([0.24, 0.76]); L.n[5] = L.n[4].concat([[1, 0.5]]); L.n[6] = two([0.24, 0.5, 0.76]); L.n[7] = L.n[6].concat([[1, 0.37]]); L.n[8] = L.n[7].concat([[1, 0.63]]); L.n[9] = two([0.22, 0.41, 0.59, 0.78]).concat([[1, 0.5]]); L.n[10] = two([0.22, 0.41, 0.59, 0.78]).concat([[1, 0.31], [1, 0.69]]);
      const suit = ['\u2665', '\u2666', '\u2663', '\u2660'], col = ['#b3262c', '#b3262c', '#1c1c1e', '#1c1c1e'], name = ['A', 2, 3, 4, 5, 6, 7, 8, 9, 10, 'J', 'Q', 'K'];
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let r = 0; r < 5; r++) for (let c = 0; c < 13; c++) {
        g.save(); g.translate(c * 78, r * 108); g.fillStyle = '#c9a676'; g.fillRect(0, 0, 78, 108); g.fillStyle = '#f1ede1'; g.fillRect(4, 4, 70, 100);
        const S = (t, x, y, px, f) => { g.fillStyle = f; g.font = px + 'px "Segoe UI Symbol","DejaVu Sans",sans-serif'; g.fillText(t, x, y); };
        if (r < 4) {
          S(name[c], 12, 14, 12, col[r]); S(suit[r], 12, 26, 10, col[r]); S(name[c], 66, 94, 12, col[r]); S(suit[r], 66, 82, 10, col[r]);
          if (c < 10) L.n[c + 1].forEach(([i, y]) => S(suit[r], L.x[i] * 78, y * 108, c ? 17 : 44, col[r]));
          else { // court cards: only a crown, a robe pattern and a suit, no face
            g.fillStyle = ['#e8c14a', '#d9d2ea', '#e8c14a'][c - 10]; g.beginPath(); g.moveTo(26, 40); g.lineTo(24, 24); g.lineTo(32, 32); g.lineTo(39, 20); g.lineTo(46, 32); g.lineTo(54, 24); g.lineTo(52, 40); g.fill();
            for (let i = 0; i < 6; i++) { g.fillStyle = [['#2f5fa8', '#e8c14a'], ['#b3262c', '#f1ede1'], ['#26262a', '#c23b3b']][c - 10][i % 2]; g.beginPath(); g.moveTo(39, 44); g.lineTo(18 + i * 7, 92); g.lineTo(25 + i * 7, 92); g.fill(); } S(suit[r], 39, 56, 20, col[r]);
          }
        } else if (c === 0) { S('KARTE', 39, 24, 17, '#1c1c1e'); suit.forEach((s, i) => S(s, 26 + (i % 2) * 26, 52 + (i >> 1) * 26, 26, [col[3], col[0], col[1], col[2]][i])); } else if (c < 4) { g.fillStyle = 'rgba(40,40,44,.55)'; for (let i = 0; i < 14; i++) g.fillRect(14, 16 + i * 5.6, 50 - ((i * 7 + c * 5) % 3) * 9, 1.6); } else if (c < 11) {
          const q = SC.rng(90 + c); for (let i = 0; i < 9; i++) { g.fillStyle = pick(['#b3262c', '#2f5fa8', '#e8c14a', '#3d7f4c', '#1c1c1e'], q); const a = q() * 6.28, s = 6 + q() * 12; g.beginPath(); g.moveTo(39 + Math.cos(a) * s, 54 + Math.sin(a) * s * 1.3); g.lineTo(39 + Math.cos(a + 2) * 26, 54 + Math.sin(a + 2) * 40); g.lineTo(39 + Math.cos(a + 2.6) * 26, 54 + Math.sin(a + 2.6) * 40); g.fill(); }
        } else S(suit[c - 11 ? 3 : 0], 39, 54, 40, c === 11 ? col[0] : col[3]);
        g.restore();
      }
    });
  }
  function artTex() { // 4 x 4 abstract landscapes, 256 x 192 each; row 3 (the last) = upright posters
    return K.canvasTex('din-art', 1024, 768, (g) => {
      const q = SC.rng(77), pal = [['#1b2a49', '#e2683c', '#f6c667', '#33425e'], ['#0f3d3e', '#e2dcc8', '#d0a23a', '#100f0f'], ['#26394f', '#8fb7cf', '#eef1ea', '#4c6b3c'], ['#40243c', '#b3525a', '#f0b56b', '#231a2c'], ['#123a5a', '#56a0c0', '#f2e2a8', '#1e6a72'], ['#2c3a1e', '#a6b04c', '#efe6bd', '#6b4a24']];
      for (let k = 0; k < 16; k++) {
        const X = (k % 4) * 256, Y = (k >> 2) * 192, p = pal[k % 6]; g.save(); g.beginPath(); g.rect(X, Y, 256, 192); g.clip(); g.translate(X, Y);
        const s = g.createLinearGradient(0, 0, 0, 192); s.addColorStop(0, p[0]); s.addColorStop(0.7, p[1]); s.addColorStop(1, p[2]); g.fillStyle = s; g.fillRect(0, 0, 256, 192);
        g.fillStyle = p[2]; g.beginPath(); g.arc(40 + q() * 176, 40 + q() * 50, 10 + q() * 20, 0, 7); g.fill();
        if (k % 3 === 0) for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? p[3] : p[0]; const h = 40 + q() * 80; g.fillRect(i * 20 - 4, 192 - h, 18, h); g.fillStyle = p[2]; for (let j = 0; j < 4; j++) if (q() < 0.6) g.fillRect(i * 20 + 1 + (j % 2) * 7, 200 - h + (j >> 1) * 14, 4, 6); }
        else for (let l = 0; l < 3; l++) { g.fillStyle = l === 2 ? p[3] : `rgba(${20 + l * 20},${40 + l * 18},${60 - l * 10},.55)`; g.beginPath(); g.moveTo(0, 192); let y = 90 + l * 28; for (let x = 0; x <= 256; x += 16) { y += (q() - 0.5) * 22; g.lineTo(x, y); } g.lineTo(256, 192); g.fill(); }
        if (k % 3 === 1) { g.fillStyle = '#f4efe2'; for (let i = 0; i < 3; i++) { const x = 30 + q() * 190, y = 130 + q() * 30; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14, y); g.lineTo(x + 2, y - 28); g.fill(); } }
        g.restore();
      }
    });
  }
  // One printed rectangle on a wall that faces north (-z) or any other side: c = lower left corner seen from the front, e = direction to the right
  const print = (M, m, c, e, w, h, n, uv) => { const b = [c[0] + e[0] * w, c[1], c[2] + e[2] * w]; M.quad(m, c, b, [b[0], b[1] + h, b[2]], [c[0], c[1] + h, c[2]], n, uv); };

  /* ---------- types that only exist here ---------- */
  let goalAt = null; // the goal on the table, set when the hall is filled
  SC.type('show_piece', { label: 'Printed figure', size: [0.13, 0.18, 0.13], colors: { main: '#b3262c' }, props: { k: 0 }, mass: 0.15, build(g, w, h, d, S, p) {
    const m = S('main', { rough: 0.45 }), k = p.k;
    if (k === 0) { K.slab(g, [[-w / 2, 0], [-w * 0.25, -d / 2], [w * 0.28, -d / 2], [w / 2, 0], [w * 0.28, d / 2], [-w * 0.25, d / 2]], h * 0.35, 0, m); K.box(g, w * 0.36, h * 0.28, d * 0.6, -w * 0.05, h * 0.35, 0, m); K.cyl(g, d * 0.16, h * 0.37, 0, h * 0.8, 0, m, { seg: 8 }); } // boat
    else if (k === 1) { K.cyl(g, w * 0.36, h * 0.12, 0, h * 0.06, 0, m, { seg: 12 }); K.cyl(g, w * 0.2, h * 0.24, 0, h * 0.2, 0, m, { seg: 8 }); K.box(g, w * 0.84, h * 0.56, d * 0.8, 0, h * 0.3, 0, m); K.box(g, w, h * 0.16, d * 0.3, 0, h * 0.5, 0, m); K.cyl(g, w * 0.05, h * 0.14, 0, h * 0.93, 0, m, { seg: 6 }); } // robot head
    else if (k === 2) { const e = w / 2 - 0.006; [-1, 1].forEach((i) => [-1, 1].forEach((j) => { K.rod(g, [i * e, 0, j * e], [i * e * 0.4, h * 0.45, j * e * 0.4], 0.005, m, 5); K.rod(g, [i * e * 0.4, h * 0.45, j * e * 0.4], [0, h * 0.98, 0], 0.004, m, 5); })); [[0.2, 0.74], [0.45, 0.42], [0.7, 0.2]].forEach(([y, s]) => K.box(g, w * s, 0.008, d * s, 0, h * y, 0, m)); } // tower
    else if (k === 3) { [[0, 0.3, 0.46], [0.3, 0.46, 0.44], [0.6, 0.44, 0.22], [0.78, 0.22, 0.3]].forEach(([y, a, b], i, l) => { const y1 = i < 3 ? l[i + 1][0] : 1; K.cyl(g, w * a, h * (y1 - y), 0, h * (y + y1) / 2, 0, m, { seg: 12, r2: w * b }); }); } // vase
    else { K.cyl(g, w * 0.12, h * 0.2, 0, h * 0.1, 0, m, { seg: 6 }); [[0.16, 0.5, 0.4], [0.42, 0.4, 0.34], [0.68, 0.28, 0.32]].forEach(([y, r, q]) => K.cyl(g, w * r, h * q, 0, h * (y + q / 2), 0, m, { seg: 8, r2: 0.001 })); } // tree
  } });
  SC.type('xmas_bauble', { label: 'Christmas bauble', size: [0.09, 0.09, 0.09], round: 'ball', bounce: 0.3, mass: 0.06, colors: { main: '#b3262c' }, build(g, w, h, d, S) { ball(g, h * 0.46, 0, h * 0.46, 0, S('main', { rough: 0.15, metal: 0.45 }), 2); K.cyl(g, 0.009, h * 0.12, 0, h * 0.95, 0, K.mat('#d9b24a', { rough: 0.3, metal: 0.7 }), { seg: 6 }); }, heldTip: 'E at the tree: hang it up', useHeld(r) { SC.say('Hang it on the tree, or throw it'); }, hit(r, v) { if (v > 6 && SC.held !== r) { SC.sound('glass', { at: [r.x, r.y, r.z], vol: 0.5 }); SC.remove(r); } } });
  SC.type('paper_football', { label: 'Paper football', size: [0.09, 0.028, 0.08], colors: { main: '#f2f0e8' }, mass: 0.05, build(g, w, h, d, S) { K.slab(g, [[-w / 2, d / 2], [w / 2, d / 2], [0, -d / 2]], h, 0, S('main', { rough: 0.9 })); }, tip: 'E: flick it', use(r) {
    if (!r.b) return; SC.promote(r); const y = SC.player.yaw, b = r.b, s = 0.94 + Math.random() * 0.12; b.wakeUp(); b.position.y += 0.01; b.velocity.set(-Math.sin(y) * 4.9 * s, 1.7 * s, -Math.cos(y) * 4.9 * s); b.angularVelocity.set(3, 9, 0); SC.sound('tick', { at: [r.x, r.y, r.z] });
    let t = 0; const off = SC.tick((dt) => { t += dt; const g = goalAt; if (t > 2 || r.gone || !g || !r.b) { off(); return; } const p = r.b.position; if (Math.abs(p.x - g.x) < g.w / 2 && p.y > g.y && p.y < g.y + g.h && p.z < g.z + g.d / 2 && p.z > g.z - g.d) { off(); r.b.velocity.scale(0.2, r.b.velocity); g.score(); } });
  } });
  SC.type('tv_remote', { label: 'TV remote control', size: [0.05, 0.022, 0.17], colors: { main: '#1a1b1d' }, mass: 0.12, build(g, w, h, d, S) { K.box(g, w, h * 0.8, d, 0, 0, 0, S('main', { rough: 0.5 })); K.box(g, 0.014, h * 0.2, 0.014, 0, h * 0.8, -d * 0.38, K.mat('#c8322c')); for (let i = 0; i < 6; i++) K.box(g, 0.011, h * 0.2, 0.009, (i % 2 - 0.5) * 0.02, h * 0.8, -d * 0.2 + (i >> 1) * 0.026, K.mat('#8d9296')); }, tip: 'E: next channel', heldTip: 'E: next channel', use: () => SC.diningTV && SC.diningTV(), useHeld: () => SC.diningTV && SC.diningTV() });
  SC.type('yellow_bucket', { label: 'Small bucket', size: [0.24, 0.2, 0.24], round: 'cyl', mass: 0.4, colors: { main: '#e8b71c' }, build(g, w, h, d, S) { const m = S('main', { rough: 0.5 }), n = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.08, 0], [0.115, 0.19], [0.12, 0.2], [0.108, 0.2], [0.076, 0.012], [0, 0.012]].map((q) => new THREE.Vector2(q[0], q[1])), 14), m); g.add(n); } });
  SC.type('cleaning_cloth', { label: 'Cleaning cloth', size: [0.24, 0.04, 0.2], mass: 0.05, colors: { main: '#6f9fc8' }, build(g, w, h, d, S) { const m = S('main', { rough: 1 }); [[0, 0, 1, 0.5], [-0.02, 0.4, 0.75, 0.9], [0.04, 0.7, 0.5, 1]].forEach(([x, r, s, y]) => K.box(g, w * 0.76 * s, h * y * 0.6, d * 0.72 * s, x, h * y * 0.4 - h * 0.2, 0, m, { rot: [0, r, 0] })); } });
  SC.type('cleaning_trolley', { label: 'Cleaning trolley', size: [0.86, 1.1, 0.5], mass: 20, roll: true, noGrab: true, colors: { main: '#2459a6' }, build(g, w, h, d, S) {
    const b = S('main', { rough: 0.5 }), k = K.mat('#202225', { rough: 0.6 }), s = K.mat('#b9bec0', { rough: 0.3, metal: 0.7 }), y = K.mat('#e8b71c', { rough: 0.5 });
    K.box(g, w, 0.05, d, 0, 0.1, 0, k); [-1, 1].forEach((i) => [-1, 1].forEach((j) => K.cyl(g, 0.05, 0.03, i * (w / 2 - 0.07), 0.05, j * (d / 2 - 0.06), k, { axis: 'x', seg: 10 })));
    K.box(g, 0.36, 0.3, d * 0.8, -0.2, 0.15, 0, b); K.box(g, 0.3, 0.02, d * 0.7, -0.2, 0.44, 0, k); K.box(g, 0.32, 0.26, d * 0.8, 0.2, 0.15, 0, y); K.box(g, 0.26, 0.02, d * 0.68, 0.2, 0.4, 0, k); K.box(g, 0.24, 0.2, d * 0.5, -0.2, 0.46, 0, b);
    [-1, 1].forEach((j) => K.rod(g, [w / 2 - 0.03, 0.12, j * (d / 2 - 0.04)], [w / 2 - 0.03, 0.96, j * (d / 2 - 0.04)], 0.012, s, 6)); K.rod(g, [w / 2 - 0.03, 0.96, -d / 2 + 0.04], [w / 2 - 0.03, 0.96, d / 2 - 0.04], 0.014, s, 6);
    K.rod(g, [-0.2, 0.42, 0.05], [-0.3, 1.09, 0.12], 0.011, s, 6); K.rod(g, [0.22, 0.4, -0.08], [0.3, 1.08, -0.16], 0.011, b, 6); K.box(g, 0.3, 0.06, 0.1, 0.1, 0.62, d / 2 - 0.06, y);
  }, shapes: (it, w, h, d) => [[w, 0.42, d, 0, 0.02, 0], [0.04, 0.54, d, w / 2 - 0.03, 0.44, 0]], tip: 'E: push it away', use(r) { if (!r.b) return; SC.promote(r); const y = SC.player.yaw; r.b.wakeUp(); r.b.velocity.set(-Math.sin(y) * 2.6, 0.1, -Math.cos(y) * 2.6); SC.sound('swish', { at: [r.x, 0.4, r.z], vol: 0.4 }); } });

  /* ======================================== the hall ======================================== */
  const NODE = { x: (i) => 1.15 + 2.3 * i, z: (j) => 0.95 + 2.35 * j, y: 6.28 }, CROSS = [[1, 2], [4, 1], [8, 2], [6, 3]], SKY = [[6.9, 4.5], [16.1, 6.8]];
  const ROWX = (i) => 20.2 - 2 * i, NZ = [3.9, 2.5, 1.1], SZ = [6.5, 7.9, 9.3], NN = [3, 3, 3, 2, 2, 3, 3, 2, 2], SN = [3, 3, 3, 3, 3, 3, 3, 2, 2], GOALROW = 1, SLIDEROW = 2, TOP = 0.74;

  // Places on a corner column: u = across, v = away from the corner. side -1 = north-west, 1 = north-east. Returns hall coordinates.
  const diag = (side, u, v) => (side < 0 ? [Q2 * (u + v), Q2 * (v - u)] : [23 + Q2 * (u - v), Q2 * (u + v)]);
  const VO = 0.778, VI = 1.379, CY = 1.6, SHELVES = [CY - 0.17, CY + 0.13];

  function column(g, side) { // orange and white corner column with an eight-sided hole through it
    const G = new THREE.Group(), M = new SC.Mesher(), m = wallMat(), k = K.mat('#17181a', { rough: 0.5 }); G.position.set(side < 0 ? 0 : 23, 0, 0); G.rotation.y = -side * 45 * DEG; g.add(G);
    const pts = [[0.919, VO], [1.626, 1.485], [1.414, 1.697], [1.096, VI]];
    [1, -1].forEach((s) => { for (let i = 0; i < 3; i++) { const a = pts[i], b = pts[i + 1], dx = (b[0] - a[0]) * s, dz = b[1] - a[1], L = Math.hypot(dx, dz); let nx = dz / L, nz = -dx / L; if (nx * s < 0 && i < 2) { nx = -nx; nz = -nz; } if (i === 2 && nz < 0) { nx = -nx; nz = -nz; } M.quad(m, [a[0] * s, 0, a[1]], [b[0] * s, 0, b[1]], [b[0] * s, 3, b[1]], [a[0] * s, 3, a[1]], [nx, 0, nz], [[0, 0], [L / 4, 0], [L / 4, 0.995], [0, 0.995]]); } });
    const p = octPts(0.455); for (let i = 0; i < 8; i++) { const a = p[i], b = p[(i + 1) % 8], n = [-(a.x + b.x), -(a.y + b.y), 0], l = Math.hypot(n[0], n[1]); M.quad(k, [a.x, CY + a.y, VO], [b.x, CY + b.y, VO], [b.x, CY + b.y, VI], [a.x, CY + a.y, VI], [n[0] / l, n[1] / l, 0]); }
    M.quad(K.mat('#8a5535', { map: K.canvasTex('sc:c:wood', 8, 8, () => {}, true), rough: 0.55 }), [0, 2.997, 0], [0.8, 2.997, 0.8], [0, 2.997, 0.8], [-0.8, 2.997, 0.8], [0, -1, 0], [[0, 0], [0.33, 0.33], [0, 0.33], [-0.33, 0.33]]);
    G.add(M.build());
    [[-1, 0.919, VO], [1, 1.096, VI]].forEach(([s, hw, v]) => {
      const sh = new THREE.Shape([[-hw, 0], [hw, 0], [hw, 3], [-hw, 3]].map((q) => new THREE.Vector2(q[0], q[1]))); sh.holes.push(new THREE.Path(octPts(0.455).map((q) => new THREE.Vector2(q.x, q.y + CY))));
      const sg = new THREE.ShapeGeometry(sh), ps = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < ps.count; i++) uv.setXY(i, ps.getX(i) / 4, Math.min(0.995, ps.getY(i) / 3)); const f = new THREE.Mesh(sg, m); f.position.z = v; if (s < 0) f.rotation.y = PI; G.add(f);
      const fr = new THREE.Shape(octPts(0.58)); fr.holes.push(new THREE.Path(octPts(0.455))); const e = new THREE.Mesh(new THREE.ExtrudeGeometry(fr, { depth: 0.045, bevelEnabled: false }), k); e.position.set(0, CY, s < 0 ? v - 0.045 : v); G.add(e);
      [[0, 0.5], [0, -0.5], [0.5, 0], [-0.5, 0]].forEach(([x, y]) => K.box(G, 0.05, 0.03, 0.006, x, CY + y - 0.015, v + s * 0.049, K.mat('#b9bec0', { rough: 0.3, metal: 0.7 })));
    });
    SHELVES.forEach((y) => K.box(G, 0.82, 0.01, 0.52, 0, y - 0.01, (VO + VI) / 2, K.mat('#a9cfc6', { rough: 0.05, opacity: 0.32 })));
    const s = side < 0 ? (x) => x : (x) => 23 - x; let c = [[0, 0], [2.2, 0], [2.2, 0.2], [1.75, 0.2], [0.2, 1.75], [0.2, 2.2], [0, 2.2]].map(([x, z]) => [s(x), z]); if (side > 0) c = c.reverse(); K.slab(g, c, 0.6, 3, K.mat(WHITE, { rough: 0.85 }));
  }

  function build(g) { // everything that never moves
    const white = K.mat(WHITE, { rough: 0.85 }), org = K.mat(ORANGE, { rough: 0.75 }), blk = K.mat('#17181a', { rough: 0.5 }), grey = K.mat('#a9aba8', { rough: 0.7 }), green = K.mat(GREEN, { rough: 0.8 }), blue = K.mat(BLUE, { rough: 0.8 }), red = K.mat('#a8322a', { rough: 0.45 }), lite = K.mat('#d3d5d0', { rough: 0.5 }), gold = K.mat('#d9b24a', { rough: 0.3, metal: 0.7 }), beech = K.mat('#c9a676', { rough: 0.6 });
    column(g, -1); column(g, 1);
    const M = new SC.Mesher(), wm = wallMat(), wood = K.mat('#83522f', { map: K.canvasTex('din-ceil', 512, 512, (c, W, H) => { const r = SC.rng(5); c.fillStyle = '#f4eee8'; c.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { const y = r() * H; c.strokeStyle = r() < 0.6 ? `rgba(70,30,10,${0.03 + r() * 0.05})` : `rgba(255,235,210,${0.04 + r() * 0.08})`; c.lineWidth = 1 + r() * 5; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(W * 0.3, y + 9, W * 0.7, y - 9, W, y); c.stroke(); } }, true), rough: 0.5 }), t = 2.3;
    /* ceiling: slopes along the three open sides, flat in the middle, two skylights */
    const lo = 6.56, hi = 6.95, e = 1.3, W = 23, D = 11.3, uz = (x, z) => [x / t, z / t], ux = (x, z) => [z / t, x / t];
    M.quad(wood, [0, lo, 0], [W, lo, 0], [W - e, hi, e], [e, hi, e], [0, -0.96, 0.28], [uz(0, 0), uz(W, 0), uz(W - e, e), uz(e, e)]);
    M.quad(wood, [0, lo, 0], [0, lo, D], [e, hi, D], [e, hi, e], [0.28, -0.96, 0], [ux(0, 0), ux(0, D), ux(e, D), ux(e, e)]);
    M.quad(wood, [W, lo, 0], [W, lo, D], [W - e, hi, D], [W - e, hi, e], [-0.28, -0.96, 0], [ux(W, 0), ux(W, D), ux(W - e, D), ux(W - e, e)]);
    const holes = SKY.map(([x, z]) => [x - 1.15, z - 0.8, x + 1.15, z + 0.8]);
    SC.subtract([e, e, W - e, D], holes).forEach(([a, b, c, d]) => M.quad(wood, [a, hi, b], [c, hi, b], [c, hi, d], [a, hi, d], [0, -1, 0], [uz(a, b), uz(c, b), uz(c, d), uz(a, d)]));
    const shaft = K.mat('#c08a55', { rough: 0.6, tex: 'wood' }), sky = SKY_MAT(); holes.forEach(([a, b, c, d]) => {
      const y = 7.8, i = 0.28, A = a + i, B = b + i, C = c - i, E = d - i, u = [[0, 0], [1, 0], [1, 1], [0, 1]];
      M.quad(shaft, [a, hi, b], [c, hi, b], [C, y, B], [A, y, B], [0, -0.2, 1], u); M.quad(shaft, [a, hi, d], [c, hi, d], [C, y, E], [A, y, E], [0, -0.2, -1], u); M.quad(shaft, [a, hi, b], [a, hi, d], [A, y, E], [A, y, B], [1, -0.2, 0], u); M.quad(shaft, [c, hi, b], [c, hi, d], [C, y, E], [C, y, B], [-1, -0.2, 0], u); M.quad(sky, [A, y, B], [C, y, B], [C, y, E], [A, y, E], [0, -1, 0]);
    });
    const seam = K.mat('#2a1710', { rough: 0.9 }); for (let i = 0; i < 9; i++) K.box(g, 0.012, 0.006, D - e, 2.3 + 2.3 * i, hi - 0.006, e + (D - e) / 2, seam); [3.3, 9.2].forEach((z) => K.box(g, W - 2 * e, 0.006, 0.012, W / 2, hi - 0.006, z, seam));
    K.box(g, W, 0.35, 0.02, W / 2, 6.6, D - 0.01, white); K.box(g, 0.36, 0.42, D, 11.42, 6.55, D / 2, white);
    [[3.4, 0.7, 0], [8.2, 0.7, 0], [14.7, 0.7, 0], [19.4, 0.7, 0], [0.7, 6, 1], [22.3, 6, 1]].forEach(([x, z, r]) => K.box(g, r ? 0.3 : 0.7, 0.02, r ? 0.7 : 0.3, x, 6.74, z, blk, { rot: r ? [0, 0, x < 9 ? 0.29 : -0.29] : [-0.29, 0, 0] }));
    /* red frame with black joints and lamps under the tubes */
    const lamp = LAMP_MAT(), lit = new Set(), X = NODE.x, Z = NODE.z, y = NODE.y; CROSS.forEach(([i, j]) => { lit.add(`x${i - 1},${j}`); lit.add(`x${i},${j}`); lit.add(`z${i},${j - 1}`); lit.add(`z${i},${j}`); });
    for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) {
      if (i < 9) K.rod(g, [X(i), y, Z(j)], [X(i + 1), y, Z(j)], 0.036, red, 8); if (j < 4) K.rod(g, [X(i), y, Z(j)], [X(i), y, Z(j + 1)], 0.036, red, 8);
      ball(g, 0.07, X(i), y, Z(j), blk, 0); K.rod(g, [X(i), y, Z(j)], [X(i), hi - 0.06, Z(j)], 0.007, blk, 4); ball(g, 0.055, X(i), Math.min(hi, lo + Math.min(X(i), W - X(i), Z(j), e) * 0.3) - 0.03, Z(j), blk, 0);
      const l = (k, w, d, x, z) => { const on = lit.has(k); if (!on && (i * 3 + j * 5) % 4 === 0) return; K.box(g, w + (w > d ? 0.12 : 0), 0.02, d + (d > w ? 0.12 : 0), x, y - 0.056, z, grey); if (on) K.box(g, w, 0.032, d, x, y - 0.088, z, lamp); };
      if (i < 9) l(`x${i},${j}`, 1.5, 0.04, X(i) + 1.15, Z(j)); if (j < 4) l(`z${i},${j}`, 0.04, 1.5, X(i), Z(j) + 1.175);
    }
    /* column in the middle of the north side and pillar on the south side, floor to ceiling */
    const face = (a, b, n, x0, y0, y1) => M.quad(wm, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 3, b[1]], [a[0], 3, a[1]], n, [[0, 0], [0.2, 0], [0.2, 0.995], [0, 0.995]]);
    face([11, 0.35], [11.8, 0.35], [0, 0, 1]); face([11, 0], [11, 0.35], [-1, 0, 0]); face([11.8, 0], [11.8, 0.35], [1, 0, 0]); K.box(g, 0.8, 3.95, 0.35, 11.4, 3, 0.177, white); K.box(g, 0.82, 1.0, 0.36, 11.4, 4.6, 0.182, org); K.box(g, 0.014, 1.0, 0.33, 10.988, 5.6, 0.17, blue);
    K.box(g, 0.01, 0.97, 0.3, 10.996, 0.98, 0.18, green); K.box(g, 0.01, 0.72, 0.33, 11.804, 0.26, 0.17, blue); K.box(g, 0.2, 0.72, 0.01, 11.7, 0.26, 0.354, blue);
    face([10.95, 11], [11.6, 11], [0, 0, -1]); face([10.95, 11], [10.95, D], [-1, 0, 0]); face([11.6, 11], [11.6, D], [1, 0, 0]); K.box(g, 0.65, 3.95, 0.3, 11.275, 3, 11.15, white);
    // 2 mm in front of the wall: its other side is the wall of the gallery in the same plane, there the back of the stripes would flicker
    [[0.302, 0.6], [22.698, 0.6]].forEach(([x, w]) => K.box(g, w, 1, 0.012, x, 4.6, 0.008, org)); [0.008, 22.992].forEach((x) => K.box(g, 0.012, 1, 0.6, x, 4.6, 0.302, org));
    /* south wall, west half: library windows, reading room glass, colours */
    const z = D; [[4.45, 4.6], [5.7, 6.3], [7.4, 8], [9.1, 9.25]].forEach(([a, b]) => K.box(g, b - a - 0.004, 0.98, 0.01, (a + b) / 2, 0.98, z - 0.005, white)); [[4.6, 5.7], [6.3, 7.4], [8, 9.1]].forEach(([a, b]) => { K.box(g, b - a + 0.12, 0.06, 0.03, (a + b) / 2, 0.99, z - 0.015, lite); K.box(g, b - a + 0.12, 0.06, 0.03, (a + b) / 2, 2.0, z - 0.015, lite); [a - 0.03, b + 0.03].forEach((x) => K.box(g, 0.06, 0.95, 0.03, x, 1.05, z - 0.015, lite)); });
    K.box(g, 1.1, 1.4, 0.012, 8.55, 2.06, z - 0.006, green); K.box(g, 1.1, 0.9, 0.012, 6.85, 0.09, z - 0.006, blue); K.box(g, 10.9, 0.09, 0.07, 5.45, 3.5, z - 0.035, white);
    [[1.2, 10.6, 4.42, 0.08], [1.2, 10.6, 6.4, 0.08]].forEach(([a, b, q, h]) => K.box(g, b - a, h, 0.06, (a + b) / 2, q, z - 0.03, lite)); for (let i = 0; i <= 14; i++) { const x = 1.2 + 9.4 * i / 14; K.box(g, i % 2 ? 0.045 : 0.07, 1.9, 0.05, x, 4.5, z - 0.03, lite); if (i < 14 && i % 2 === 0) K.box(g, 0.67, 0.045, 0.045, x + 0.335, i % 4 ? 5.0 : 5.75, z - 0.03, lite); }
    [[1.75, blue], [1.88, org], [2.01, green]].forEach(([q, m]) => K.box(g, 0.42, 0.12, 0.014, 3.4, q, z - 0.007, m)); K.box(g, 0.42, 0.26, 0.014, 3.4, 1.47, z - 0.007, blk); K.decal(g, 0.38, 0.09, 3.4, 1.62, z - 0.016, 'din-lib', (c, w, h) => { c.fillStyle = '#17181a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f0f0ee'; c.font = '700 ' + h * 0.62 + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('KNJIŽNICA', w / 2, h / 2); }, { rot: [0, PI, 0] });
    /* south wall, east half: card grid, pictures, cable duct, pipes, radiator */
    const cards = K.mat('#ffffff', { map: cardsTex(), rough: 0.35 }), art = K.mat('#ffffff', { map: artTex(), rough: 0.35 }), N = [0, 0, -1], E = [-1, 0, 0];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 13; c++) { const x = 20.55 - c * 0.555, q = 2.14 + (4 - r) * 0.685; K.box(g, 0.47, 0.63, 0.03, x, q, z - 0.015, beech); print(M, cards, [x + 0.235, q, z - 0.032], E, 0.47, 0.63, N, [[c / 13, 1 - (r + 1) / 5], [(c + 1) / 13, 1 - (r + 1) / 5], [(c + 1) / 13, 1 - r / 5], [c / 13, 1 - r / 5]]); }
    let k = 0; const pic = (x, q, w, h, zz) => { const i = k++ % 16, a = (i % 4) / 4, b = 1 - (i >> 2) / 4, up = h > w, in0 = up ? 0.07 : 0, in1 = up ? 0.25 - 0.07 : 0.25; K.box(g, w, h, 0.035, x, q - h / 2, zz - 0.018, blk); print(M, art, [x + w * 0.33, q - h * 0.31, zz - 0.037], E, w * 0.66, h * 0.62, N, [[a + in0, b - 0.25], [a + in1, b - 0.25], [a + in1, b], [a + in0, b]]); };
    for (let i = 0; i < 11; i++) pic(22.35 - i * 0.95, 1.47, 0.76, 0.56, z); pic(11.27, 1.47, 0.46, 0.6, 11); pic(10.1, 1.47, 0.76, 0.56, z); pic(4.2, 1.47, 0.32, 0.46, z); pic(3.82, 1.47, 0.32, 0.46, z);
    K.box(g, 8.9, 0.13, 0.06, 16.6, 0.84, z - 0.03, grey); [13.4, 16.3, 19.6].forEach((x) => { K.box(g, 0.09, 0.08, 0.02, x, 0.865, z - 0.07, red); K.box(g, 0.16, 0.08, 0.012, x - 0.18, 0.865, z - 0.066, white); });
    [11.72, 11.84, 11.96].forEach((x) => K.cyl(g, 0.036, 6.9, x, 3.45, z - 0.07, lite, { seg: 8 })); K.box(g, 0.24, 0.03, 0.05, 11.84, 2.9, z - 0.1, lite); K.box(g, 0.018, 6.6, 0.02, 21.2, 0.1, z - 0.01, blk);
    K.box(g, 1.2, 0.72, 0.09, 22.05, 0.14, z - 0.09, white); for (let i = 0; i < 17; i++) K.box(g, 0.03, 0.68, 0.012, 21.5 + i * 0.07, 0.16, z - 0.14, lite);
    K.box(g, W - 0.1, 0.09, 0.014, W / 2, 0, z - 0.007, K.mat('#6f7270', { rough: 0.8 }));
    /* floor rails of the folding walls, loudspeakers */
    K.box(g, 18.6, 0.006, 0.09, 11.5, 0, 0, grey); [0, W].forEach((x) => K.box(g, 0.09, 0.006, 8.7, x, 0, 6.55, grey)); [[21.02, 0.27, 0], [11.27, 10.93, 180]].forEach(([x, q, r]) => K.box(g, 0.2, 0.52, 0.16, x, 2.3, q, blk, { rot: [r ? -0.2 : 0.2, 0, 0] }));
    [[1.98, 0.205], [21.05, 0.205]].forEach(([x, q]) => [BLUE, '#c8b23a', '#5c6166'].forEach((c, i) => K.box(g, 0.075, 0.13, 0.008, x - 0.09 + i * 0.09, 1.42, q, i === 0 ? blue : i === 1 ? gold : grey)));
    /* garlands: one across the hall, one along the edge of each side gallery */
    const nd = new Needles(), q = SC.rng(41), hang = [red, gold, green], lights = [[], []]; let li = 0;
    const span = (a, b, sag) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.round(L * 42); for (let i = 0; i < n; i++) { const s = i / n, o = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s - sag * 4 * s * (1 - s), a[2] + (b[2] - a[2]) * s]; for (let j = 0; j < 3; j++) nd.add(o, [q() - 0.5, q() - 0.5, q() - 0.5], 0.07 + q() * 0.06, 0.03); if (i % 13 === 4) lights[li++ % 2].push([o[0] + (q() - 0.5) * 0.14, o[1] - 0.05 - q() * 0.05, o[2] + (q() - 0.5) * 0.14]); } };
    const chain = (p, sag) => p.slice(1).forEach((b, i) => span(p[i], b, sag)); const cx = 11.4; chain([[cx, 3.12, 0.4], [cx, 3.75, 3], [cx, 3.95, 5.6], [cx, 3.85, 8.2], [cx, 3.3, 10.98]], 0.42); chain([[22.82, 3.42, 2], [22.82, 3.42, 4.9], [22.82, 3.42, 7.8], [22.82, 3.42, 10.9]], 0.34); chain([[0.18, 3.42, 2], [0.18, 3.42, 4.9], [0.18, 3.42, 7.8], [0.18, 3.42, 10.9]], 0.34);
    g.add(nd.mesh(K.mat('#1f3b28', { rough: 0.9, side: THREE.DoubleSide }))); [3, 5.6, 8.2].forEach((zz, i) => K.rod(g, [cx, [3.75, 3.95, 3.85][i], zz], [cx, 6.6, zz], 0.004, blk, 3));
    for (let i = 0; i < 9; i++) { const zz = 1.3 + i * 1.12, s = [3.2, 3.42, 3.6, 3.5, 3.6, 3.62, 3.55, 3.5, 3.1][i]; K.rod(g, [cx, s, zz], [cx, s - 0.16, zz], 0.003, blk, 3); if (i % 3 === 0) { K.cyl(g, 0.075, 0.12, cx, s - 0.2, zz, hang[i % 2], { seg: 8, r2: 0.025 }); ball(g, 0.02, cx, s - 0.27, zz, gold); } else if (i % 3 === 1) { K.cyl(g, 0.08, 0.16, cx, s - 0.22, zz, green, { seg: 6, r2: 0.002 }); } else ball(g, 0.055, cx, s - 0.2, zz, hang[(i + 1) % 2], 1); }
    g.add(M.build()); return lights;
  }
  let lampM = null, skyM = null;
  const LAMP_MAT = () => lampM || (lampM = SC.patch(new THREE.MeshStandardMaterial({ color: 0x9a9a98, emissive: 0xf4f8ff, emissiveIntensity: 0.95, roughness: 0.6 })));
  const SKY_MAT = () => skyM || (skyM = new THREE.MeshBasicMaterial({ color: 0xe9f1f8 }));

  // Many tiny bulbs in one mesh, coloured by vertex; the material colour switches them
  function bulbs(list) {
    const p = [], c = [], col = ['#ffd27a', '#ff5a4a', '#6fd86a', '#5aa8ff', '#ffe9b8'].map((h) => new THREE.Color(h).convertSRGBToLinear()), r = 0.02, V = [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r]];
    list.forEach((o, i) => { const q = col[i % 5]; for (let k = 0; k < 4; k++) [1.3 * r, -1.3 * r].forEach((h, s) => { const a = V[s ? k : (k + 1) % 4], b = V[s ? (k + 1) % 4 : k]; [a, b, [0, h, 0]].forEach((v) => { p.push(o[0] + v[0], o[1] + v[1], o[2] + v[2]); c.push(q.r, q.g, q.b); }); }); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  }

  // Keep the shared chair's seat, physics and finish. Sample its curved plywood
  // on a coarser grid for the 192 dining chairs, including the thin edge.
  SC.on('before', () => {
    const chair = SC.types.school_chair; if (!chair) return;
    SC.type('dining_chair', Object.assign({}, chair, { build(g, ...args) {
      chair.build(g, ...args);
      g.children.forEach((m) => {
        const geo = m.geometry, p = geo.parameters;
        if (geo.type === 'CylinderGeometry' && p.openEnded && p.radialSegments === 6) {
          m.geometry = K.geo('din:bar', () => new THREE.CylinderGeometry(1, 1, 1, 5, 1, true)); return;
        }
        // Two 5 x 7 faces followed by 20 pairs of rim vertices.
        if (geo.type !== 'BufferGeometry' || geo.attributes.position.count !== 110 || geo.index?.count !== 408) return;
        const ix = [], rows = [0, 1, 3, 5, 6], rim = [0, 2, 4, 5, 7, 9, 10, 12, 14, 15, 17, 19];
        for (let j = 0; j < 4; j++) for (let x = 0; x < 4; x += 2) {
          const a = rows[j] * 5 + x, b = rows[j + 1] * 5 + x;
          ix.push(a, a + 2, b + 2, a, b + 2, b, a + 35, b + 37, a + 37, a + 35, b + 35, b + 37);
        }
        rim.forEach((v, i) => { const a = 70 + v * 2, b = 70 + rim[(i + 1) % rim.length] * 2; ix.push(a, a + 1, b, b, a + 1, b + 1); });
        m.geometry = geo.clone(); m.geometry.setIndex(ix);
      });
    } }));
  });

  SC.fill('G-DIN', (R, room) => {
    const at = (x, y, z) => [R.x0 + x, R.y0 + y, R.z0 + z], hAt = (t, d) => ((RE.catalog[t] || {}).size || { h: d }).h, near = () => R.r.seen === 2, sayAt = (n, x, y, z, v, o) => SC.sound(n, Object.assign({ at: at(x, y, z), vol: v }, o)), lights = [[], []];
    const G0 = new THREE.Group(), xl = build(G0), still = (o, x, y, z, r) => { o.position.set(x, y, z); if (r) o.rotation.y = r * DEG; G0.add(o); }, walls = [[0, 6.62, 0, 23, 6.8, 1.0], [0, 6.62, 1, 1, 6.8, 11.3], [22, 6.62, 1, 23, 6.8, 11.3], [11.24, 6.55, 1, 11.6, 6.95, 11.3], [11, 0, 0, 11.8, 6.8, 0.35], [10.95, 0, 11, 11.6, 6.8, 11.3], [21.45, 0.1, 11.15, 22.65, 0.88, 11.3], [1.2, 0, -0.1, 2.2, 3, 0.2], [-0.1, 0, 1.2, 0.2, 3, 2.2], [20.8, 0, -0.1, 21.8, 3, 0.2], [22.8, 0, 1.2, 23.1, 3, 2.2]];
    room.lampMat = LAMP_MAT(); if (room.lit === false) room.lampMat.emissiveIntensity = 0; xl.forEach((l, i) => lights[i].push(...l));

    /* ----- tables and chairs ----- */
    const table = (x, z, fixed) => R.put('dining_table', x, 0, z, 90, { size: [1.4, TOP, 0.8], fixed }), T0 = { fixed: true };
    for (let i = 0; i < 9; i++) [[NN, NZ, GOALROW], [SN, SZ, SLIDEROW]].forEach(([n, zs, sp]) => { for (let k = 0; k < n[i]; k++) { const z = zs[k], x = ROWX(i); table(x, z, i === sp ? true : undefined); [-0.34, 0.34].forEach((u) => { [1, -1].forEach((s) => { const j = i === sp ? 0 : (R.rng() - 0.5) * 0.05; R.put('dining_chair', x + s * (0.55 + j), 0, z + u, s > 0 ? 270 : 90); }); }); } });

    /* ----- things on the tables ----- */
    const y = TOP + 0.002, tray = (x, z, r) => { // a tray with a plate, a glass and a fork standing in it
      if (!R.put('lunch_tray', x, y, z, r)) return; const d = SC.types.lunch_tray || {}, s = RE.catalog.lunch_tray.size, sh = typeof d.shapes === 'function' ? d.shapes({ size: s, props: {} }, s.w, s.h, s.d) : d.shapes, b = sh ? Math.min(...sh.map((q) => q[4] + q[1])) : s.h, c = Math.cos(r * DEG), n = Math.sin(r * DEG), on = (t, u, v, q) => R.put(t, x + u * c + v * n, y + b + 0.002, z - u * n + v * c, q == null ? r : q);
      on('plate', -0.05, 0.02); on('glass_cup', s.w / 2 - 0.075, -s.d / 2 + 0.075);
    };
    [[ROWX(0) - 0.12, 3.6, 90], [ROWX(4) + 0.1, 8.0, 270], [ROWX(5) - 0.1, 2.3, 90], [ROWX(7) + 0.12, 7.7, 270]].forEach((q) => tray(...q));
    [[ROWX(0) + 0.24, 3.0], [ROWX(4) - 0.22, 6.4], [ROWX(5) + 0.2, 4.1]].forEach(([x, z], i) => R.put('juice_box', x, y, z, i * 40)); [[ROWX(3) + 0.1, 3.4], [ROWX(3) + 0.02, 3.52], [ROWX(6), 6.6], [ROWX(8) + 0.2, 6.3]].forEach(([x, z]) => R.put('apple', x, y, z, 0)); [[ROWX(6) - 0.2, 6.9], [ROWX(3) - 0.2, 9.2]].forEach(([x, z]) => R.put('fork', x, y, z, 20)); R.put('plate', ROWX(6) - 0.2, y, 6.65, 0);
    R.put('yellow_bucket', ROWX(0) + 0.15, y, 0.62, 0); R.put('cleaning_cloth', ROWX(0) - 0.12, y, 0.8, 25); R.put('tv_remote', ROWX(7) - 0.1, y, 8.35, 20); R.put('cleaning_trolley', 21.62, 0, 1.55, 45);

    /* ----- corner showcases ----- */
    [-1, 1].forEach((side) => {
      const rot = -side * 45, cx = side < 0 ? 0 : 23, O = at(cx, 0, 0), vm = (VO + VI) / 2, box = (b, o) => SC.solidAt(O[0], O[1], O[2], rot, b, o);
      [[1.84, CY - 0.42, VI - VO, 0, 0, vm], [1.84, 3 - CY - 0.42, VI - VO, 0, CY + 0.42, vm], [0.5, 0.84, VI - VO, -0.67, CY - 0.42, vm], [0.5, 0.84, VI - VO, 0.67, CY - 0.42, vm], [0.84, 0.01, 0.52, 0, SHELVES[0] - 0.01, vm], [0.84, 0.01, 0.52, 0, SHELVES[1] - 0.01, vm], [2.6, 0.58, 1.3, 0, 3, 0.75]].forEach((b) => box(b));
      const glass = K.mat('#9fb6c4', { rough: 0.05, metal: 0.1, opacity: 0.16, side: THREE.DoubleSide }), obj = new THREE.Group(), leaf = [VO - 0.02, VI + 0.02].map((v, i) => { const p = new THREE.Group(), m = new THREE.Mesh(K.geo('din-oct', () => new THREE.ShapeGeometry(new THREE.Shape(octPts(0.45)))), glass); m.position.x = 0.42; p.add(m); p.position.set(-0.42, CY, v); obj.add(p); return { p, v, s: i ? 1 : -1, k: 0, open: false }; });
      const boxes = () => leaf.map((l) => (l.k < 0.5 ? [0.84, 0.84, 0.02, 0, CY - 0.42, l.v] : [0.02, 0.84, 0.84, -0.42, CY - 0.42, l.v + l.s * 0.42])), which = (h) => leaf[h && h.local && h.local.z > vm ? 1 : 0];
      R.fixture({ name: 'Showcase', x: cx, y: 0, z: 0, rot, obj, boxes: boxes(), tip: (f, a) => (which(a).open ? 'E: close the glass door' : 'E: open the glass door'), use(f, a) { const l = which(a), k0 = l.k; l.open = !l.open; SC.sound('click', { at: [a.point.x, a.point.y, a.point.z] }); SC.animate(0.5, (k) => { l.k = k0 + ((l.open ? 1 : 0) - k0) * k; l.p.rotation.y = -l.s * l.k * 90 * DEG; }, () => f.setBoxes(boxes())); }, hit: (f, r, v) => sayAt('glass', cx, 1.6, 0.8, cs(v / 9, 0.1, 0.6)) });
      const put = (u, yy, v, k, size, main) => { const [x, z] = diag(side, u, v); R.put('show_piece', x, yy + 0.002, z, rot, { size, colors: { main }, props: { k } }); };
      put(0, CY - 0.42, vm, 0, [0.24, 0.16, 0.12], '#b3262c'); put(0.02, SHELVES[0], vm, 1, [0.13, 0.2, 0.13], '#1d1e20'); put(-0.27, SHELVES[0], vm + 0.05, 2, [0.11, 0.2, 0.11], '#8c2f3a'); put(0.27, SHELVES[0], vm - 0.04, 2, [0.11, 0.2, 0.11], '#8c2f3a'); put(-0.16, SHELVES[1], vm, 4, [0.12, 0.2, 0.12], '#2f7d4a'); put(0.18, SHELVES[1], vm, 3, [0.12, 0.17, 0.12], '#2f62a8');
    });

    /* ----- Christmas tree: baubles come off and go back on ----- */
    const [tx, tz] = diag(-1, 0.42, 2.22), tree = new THREE.Group(), spots = []; {
      const nd = new Needles(), q = SC.rng(19), rad = (h) => 0.74 * (1 - (h - 0.3) / 1.95) + 0.03, tg = new THREE.Group();
      for (let l = 0; l < 13; l++) { const h = 0.34 + l * 0.145, r = rad(h), n = Math.max(5, Math.round(13 - l * 0.6)); for (let b = 0; b < n; b++) { const a = b / n * 2 * PI + l * 0.8, c = Math.cos(a), s = Math.sin(a), dy = -0.28; nd.add([c * 0.03, h + 0.1, s * 0.03], [c, dy, s], r, 0.016); const m = Math.round(4 + r * 13); for (let i = 1; i <= m; i++) { const f = i / m, o = [c * r * f, h + 0.1 + dy * r * f, s * r * f]; [-1, 1].forEach((w) => nd.add(o, [c * 0.6 - s * w, -0.2 + q() * 0.4, s * 0.6 + c * w], 0.11 + q() * 0.05, 0.02)); } if (b % 3 === l % 3) lights[(b + l) % 2].push([tx + c * r * 0.97, h + 0.13 - 0.28 * r, tz + s * r * 0.97]); } }
      for (let i = 0; i < 20; i++) { const h = 0.5 + (i / 20) * 1.45, a = i * 2.4, r = rad(h) * 0.93; spots.push({ p: new THREE.Vector3(Math.cos(a) * r, h - 0.05, Math.sin(a) * r), c: ['#b3262c', '#d9b24a', '#b3262c', '#c9ccd2'][i % 4], on: true }); }
      nd.add([0, 2.05, 0], [0, 1, 0], 0.25, 0.03); tg.add(nd.mesh(K.mat('#1f3b28', { rough: 0.9, side: THREE.DoubleSide }))); K.cyl(tg, 0.035, 2.0, 0, 1.05, 0, K.mat('#4a3424'), { seg: 6, r2: 0.012 }); K.cyl(tg, 0.17, 0.22, 0, 0.11, 0, K.mat('#8c2f3a', { rough: 0.6 }), { seg: 12, r2: 0.2 });
      const st = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = PI / 2 + i * PI / 5, r = i % 2 ? 0.045 : 0.11; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); })), sm = new THREE.Mesh(new THREE.ExtrudeGeometry(st, { depth: 0.02, bevelEnabled: false }), K.mat('#f0c54a', { rough: 0.3, metal: 0.5, emissive: '#7a5a10', glow: 0.6 })); sm.position.set(0, 2.34, -0.01); sm.rotation.y = 0.8; tg.add(sm); tree.add(K.bake(tg));
    }
    const bm = new THREE.InstancedMesh(K.geo('ico1', () => new THREE.IcosahedronGeometry(1, 1)), SC.patch(new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.4 })), spots.length), M4 = new THREE.Matrix4(), hang = (i, on) => { const s = spots[i]; s.on = on; M4.makeScale(on ? 0.042 : 0, on ? 0.042 : 0, on ? 0.042 : 0).setPosition(s.p); bm.setMatrixAt(i, M4); bm.setColorAt(i, new THREE.Color(s.c).convertSRGBToLinear()); bm.instanceMatrix.needsUpdate = bm.instanceColor.needsUpdate = true; }; spots.forEach((s, i) => hang(i, true)); bm.frustumCulled = false; tree.add(bm);
    const closest = (on) => { const c = SC.camera.position, d = new THREE.Vector3(0, 0, -1).applyQuaternion(SC.camera.quaternion), v = new THREE.Vector3(), o = at(tx, 0, tz); let b = -1, bd = 1e9; spots.forEach((s, i) => { if (s.on !== on) return; v.set(s.p.x + o[0], s.p.y + o[1], s.p.z + o[2]).sub(c); const t = v.dot(d), e = Math.sqrt(Math.max(0, v.lengthSq() - t * t)) + t * 0.25; if (e < bd) { bd = e; b = i; } }); return b; };
    const isB = () => SC.held && SC.held.type === 'xmas_bauble';
    R.fixture({ name: 'Christmas tree', x: tx, y: 0, z: tz, obj: tree, boxes: [[0.85, 1.1, 0.85, 0, 0.2, 0], [0.42, 0.95, 0.42, 0, 1.3, 0]], tip: (f, a) => (isB() ? 'E: hang it up' : a && a.local && a.local.y < 0.5 ? 'E: Christmas lights' : 'E: take a bauble'), use(f, a) {
      if (isB()) { const i = closest(false); if (i < 0) { SC.say('The tree is full'); return; } const h = SC.held; spots[i].c = h.it.colors.main; SC.remove(h); hang(i, true); sayAt('tick', tx, 1.2, tz, 0.5); return; }
      if (SC.held) { SC.say('Your hands are full'); return; } if (a.local.y < 0.5) { cycle(); return; }
      const i = closest(true); if (i < 0) { SC.say('No baubles left'); return; } hang(i, false); const s = spots[i], o = at(tx, 0, tz), c = SC.camera.position, k = 0.45, r = SC.spawn('xmas_bauble', o[0] + s.p.x + (c.x - o[0] - s.p.x) * k, o[1] + s.p.y, o[2] + s.p.z + (c.z - o[2] - s.p.z) * k, { colors: { main: s.c } }); if (r) SC.grab(r);
    }, hit: () => sayAt('swish', tx, 1.2, tz, 0.25) });

    /* ----- all Christmas lights ----- */
    const xm = lights.map((l) => { const m = bulbs(l); R.add(m, 0, 0, 0); return m.material; }), names = ['off', 'on', 'twinkling', 'slow glow']; let mode = 2;
    const paint = (a, b) => { xm[0].color.setScalar(a); xm[1].color.setScalar(b); };
    function cycle() { mode = (mode + 1) % 4; SC.say('Christmas lights: ' + names[mode]); sayAt('switch', 11.6, 1.3, 0.4, 0.5); if (mode < 2) paint(mode || 0.12, mode || 0.12); }
    if (SC.friends && SC.friends.sync) SC.friends.sync('xmas', () => [mode, spots.map((s) => (s.on ? s.c : 0))], (v) => { // the lights and the baubles are the same for everybody
      if (!Array.isArray(v) || v.length !== 2 || !Number.isInteger(v[0]) || v[0] < 0 || v[0] > 3 || !Array.isArray(v[1]) || v[1].length !== spots.length || !v[1].every((c) => c === 0 || (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)))) return false;
      if (mode !== v[0]) { mode = v[0]; if (mode < 2) paint(mode || 0.12, mode || 0.12); } v[1].forEach((c, i) => { const s = spots[i]; if (!c) { if (s.on) hang(i, false); } else if (!s.on || s.c !== c) { s.c = c; hang(i, true); } }); return true; });
    { const g = new THREE.Group(); K.box(g, 0.085, 0.085, 0.02, 0, 0, 0.01, K.mat('#efeeea', { rough: 0.4 })); K.box(g, 0.05, 0.05, 0.012, 0, 0.0175, 0.018, K.mat('#efeeea', { rough: 0.4 })); still(g, 11.1, 1.25, 0.352); R.fixture({ name: 'Christmas lights', x: 11.1, y: 1.25, z: 0.352, boxes: [[0.1, 0.1, 0.03, 0, -0.005, 0.015]], tip: 'E: off, on, twinkle, glow', use: cycle }); }

    /* ----- television ----- */
    const cv = document.createElement('canvas'), tv = { ch: 0, t: 0, n: 0 }; cv.width = 512; cv.height = 288; const cx2 = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    const text = (s, x, yy, px, c, al) => { cx2.fillStyle = c; cx2.font = px + 'px sans-serif'; cx2.textAlign = al || 'left'; cx2.fillText(s, x, yy); }, fill = (c) => { cx2.fillStyle = c; cx2.fillRect(0, 0, 512, 288); };
    const CH = [null, ['Menu', () => { fill('#fff7ea'); cx2.fillStyle = ORANGE; cx2.fillRect(0, 0, 512, 62); text('Danes na jedilniku', 24, 43, 34, '#ffffff'); ['Zelenjavna juha', 'Testenine s paradižnikom', 'Zelena solata', 'Jabolko'].forEach((s, i) => { cx2.fillStyle = [ORANGE, '#b3262c', GREEN, '#c8b23a'][i]; cx2.beginPath(); cx2.arc(42, 100 + i * 46, 11, 0, 7); cx2.fill(); text(s, 70, 110 + i * 46, 28, '#33302c'); }); text('Dober tek!', 488, 274, 22, '#8a7f70', 'right'); }],
      ['Aquarium', (t) => { fill('#0f5a86'); for (let i = 0; i < 6; i++) { cx2.fillStyle = `rgba(190,235,255,${0.05 + 0.02 * Math.sin(t + i)})`; cx2.beginPath(); cx2.moveTo(i * 95, 0); cx2.lineTo(i * 95 + 40, 0); cx2.lineTo(i * 95 - 40, 288); cx2.lineTo(i * 95 - 110, 288); cx2.fill(); } cx2.fillStyle = '#c9b27a'; cx2.fillRect(0, 262, 512, 26); for (let i = 0; i < 9; i++) { cx2.strokeStyle = '#2f8f5a'; cx2.lineWidth = 7; cx2.beginPath(); cx2.moveTo(20 + i * 60, 270); cx2.quadraticCurveTo(30 + i * 60 + Math.sin(t + i) * 16, 230, 20 + i * 60 + Math.sin(t * 1.2 + i) * 14, 190); cx2.stroke(); } for (let i = 0; i < 7; i++) { const d = i % 2 ? 1 : -1, x = ((t * (22 + i * 6) + i * 90) % 580) - 34, X = d > 0 ? x : 512 - x, yy = 50 + i * 28 + Math.sin(t * 1.5 + i) * 8, s = 13 + (i % 3) * 5; cx2.fillStyle = ['#ff8a2a', '#ffd23a', '#e8455a', '#9be0ff'][i % 4]; cx2.beginPath(); cx2.ellipse(X, yy, s * 1.5, s * 0.8, 0, 0, 7); cx2.fill(); cx2.beginPath(); cx2.moveTo(X - d * s * 1.2, yy); cx2.lineTo(X - d * s * 2.2, yy - s * 0.8); cx2.lineTo(X - d * s * 2.2, yy + s * 0.8); cx2.fill(); cx2.fillStyle = '#10202c'; cx2.beginPath(); cx2.arc(X + d * s * 0.8, yy - 3, 2.6, 0, 7); cx2.fill(); } }],
      ['Fireplace', (t) => { fill('#1a0d08'); cx2.fillStyle = '#4a2f22'; for (let i = 0; i < 3; i++) cx2.fillRect(120 + i * 30, 236 + (i % 2) * 16, 210, 18); for (let i = 0; i < 26; i++) { const x = 130 + i * 10, h = 60 + 70 * Math.abs(Math.sin(i * 1.7 + t * (3 + i % 4))) * (1 - Math.abs(i - 13) / 17), w = 15; cx2.fillStyle = ['rgba(230,70,20,.55)', 'rgba(255,150,30,.55)', 'rgba(255,225,110,.5)'][i % 3]; cx2.beginPath(); cx2.moveTo(x - w, 250); cx2.quadraticCurveTo(x - w * 0.6, 250 - h * 0.6, x + Math.sin(t * 5 + i) * 7, 250 - h); cx2.quadraticCurveTo(x + w * 0.6, 250 - h * 0.6, x + w, 250); cx2.fill(); } }],
      ['Snow', (t) => { fill('#22355c'); cx2.fillStyle = '#e9eef6'; cx2.beginPath(); cx2.moveTo(0, 288); for (let x = 0; x <= 512; x += 32) cx2.lineTo(x, 225 + Math.sin(x * 0.02) * 16); cx2.lineTo(512, 288); cx2.fill(); for (let i = 0; i < 6; i++) { const x = 40 + i * 88; cx2.fillStyle = '#1d4a35'; for (let k = 0; k < 3; k++) { cx2.beginPath(); cx2.moveTo(x - 30 + k * 6, 236 - k * 26); cx2.lineTo(x + 30 - k * 6, 236 - k * 26); cx2.lineTo(x, 196 - k * 26); cx2.fill(); } } cx2.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { const x = (i * 71 + Math.sin(t + i) * 14 + 512) % 512, yy = (i * 37 + t * (24 + i % 5 * 8)) % 288; cx2.fillRect(x, yy, 3, 3); } text('Vesele praznike', 256, 62, 40, '#fff4d6', 'center'); }]];
    const screen = new THREE.MeshBasicMaterial({ map: tex }), draw = () => { CH[tv.ch][1](tv.t); tex.needsUpdate = true; }, tg = new THREE.Group(), tb = new THREE.Group(); screen.color.set(0x050607);
    K.box(tb, 1.0, 0.59, 0.05, 0, -0.295, 0, K.mat('#0d0e10', { rough: 0.35 })); const tvo = new THREE.Group(), tbh = new THREE.Group(); tvo.rotation.x = tb.rotation.x = 0.22; tbh.add(tb); const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.535), screen); sm.position.z = 0.027; tvo.add(sm); const arm = new THREE.Group(); K.rod(arm, [0, 0.05, -0.2], [0, 0, -0.02], 0.025, K.mat('#0d0e10', { rough: 0.35 }), 6); tbh.add(arm); still(tbh, 5.2, 2.95, 11.08, 180); tg.add(tvo);
    SC.diningTV = () => { tv.ch = (tv.ch + 1) % CH.length; sayAt('beep', 5.2, 2.9, 11, 0.4); if (tv.ch) { screen.color.set(0xffffff); draw(); SC.say('TV: ' + CH[tv.ch][0]); } else { screen.color.set(0x050607); SC.say('TV off'); } };
    R.fixture({ name: 'Television', x: 5.2, y: 2.95, z: 11.08, rot: 180, obj: tg, boxes: [[1.0, 0.6, 0.2, 0, -0.3, 0]], tip: () => (tv.ch ? 'E: next channel' : 'E: switch on'), use: SC.diningTV });

    /* ----- gong, clock and loudspeaker on the north column ----- */
    const brass = K.mat('#c9962e', { rough: 0.28, metal: 0.75 }), dark = K.mat('#17181a', { rough: 0.5 }), gp = new THREE.Group(), gg = new THREE.Group(); K.cyl(gg, 0.2, 0.012, 0, -0.24, 0, brass, { axis: 'z', seg: 24 }); K.cyl(gg, 0.065, 0.03, 0, -0.24, 0.006, brass, { axis: 'z', seg: 14 }); K.torus(gg, 0.2, 0.012, 0, -0.24, 0, brass); gp.add(K.bake(gg)); const go = new THREE.Group(), gf = new THREE.Group(); K.box(gf, 0.03, 0.03, 0.14, 0, 0, -0.03, dark); K.box(gf, 0.1, 0.1, 0.012, 0, -0.035, -0.1, dark); still(gf, 11.45, 1.98, 0.46); go.add(gp); gp.position.y = 0.0; let swing = 0;
    const ring = (v) => { if (swing <= 0) { let k = 0; const off = SC.tick((dt) => { k += dt; swing -= dt * 0.35; gp.rotation.x = Math.max(0, swing) * 0.5 * Math.sin(k * 9); if (swing <= 0) { gp.rotation.x = 0; off(); } }); } swing = Math.max(swing, v); sayAt('bell', 11.4, 1.7, 0.5, cs(v, 0.2, 1)); SC.sound('note', { at: at(11.4, 1.7, 0.5), f: 98, len: 2.5, vol: cs(v, 0.2, 1) * 0.6 }); };
    R.fixture({ name: 'Lunch gong', x: 11.45, y: 1.98, z: 0.46, obj: go, boxes: [[0.42, 0.42, 0.04, 0, -0.45, 0]], tip: 'E: ring it', use: () => ring(1), hit: (f, r, v) => ring(cs(v / 8, 0.25, 1)) });
    const clock = new THREE.Group(), hands = [0.085, 0.125].map((l, i) => { const p = new THREE.Group(); K.box(p, i ? 0.009 : 0.014, l, 0.004, 0, -0.012, 0, dark); const b = K.bake(p); b.position.z = 0.03 + i * 0.005; return b; }), face = new THREE.Group(); K.cyl(face, 0.165, 0.04, 0, 0, 0, dark, { axis: 'z', seg: 24 }); K.decal(face, 0.3, 0.3, 0, 0, 0.022, 'din-clock', (c, w) => { c.clearRect(0, 0, w, w); c.fillStyle = '#f3f2ee'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fill(); c.fillStyle = '#222'; for (let i = 0; i < 12; i++) { const a = i * PI / 6; c.save(); c.translate(w / 2, w / 2); c.rotate(a); c.fillRect(-w * 0.012, -w * 0.46, w * 0.024, i % 3 ? w * 0.06 : w * 0.11); c.restore(); } }, { alpha: true, px: 128 }); still(face, 11.4, 3.3, 0.375); clock.add(...hands); R.add(clock, 11.4, 3.3, 0.375);
    const setClock = () => { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, h = d.getHours() + m / 60; hands[0].rotation.z = -h * PI / 6; hands[1].rotation.z = -m * PI / 30; }; setClock();
    const TUNE = [['E', 1], ['E', 1], ['E', 2], ['E', 1], ['E', 1], ['E', 2], ['E', 1], ['G', 1], ['C', 1.5], ['D', 0.5], ['E', 4], ['F', 1], ['F', 1], ['F', 1.5], ['F', 0.5], ['F', 1], ['E', 1], ['E', 1], ['E', 0.5], ['E', 0.5], ['G', 1], ['G', 1], ['F', 1], ['D', 1], ['C', 4]], HZ = { C: 523, D: 587, E: 659, F: 698, G: 784 }; let song = null;
    const sg = new THREE.Group(); K.box(sg, 0.22, 0.5, 0.18, 0, -0.25, 0, dark, { rot: [0.2, 0, 0] }); still(sg, 11.4, 2.6, 0.5); R.fixture({ name: 'Loudspeaker', x: 11.4, y: 2.6, z: 0.5, boxes: [[0.24, 0.52, 0.24, 0, -0.26, 0]], tip: () => (song ? 'E: stop the music' : 'E: play a Christmas tune'), use() { if (song) { song(); song = null; return; } let i = 0, w = 0; song = SC.tick((dt) => { w -= dt; if (w > 0) return; if (i >= TUNE.length) { song(); song = null; return; } const [n, l] = TUNE[i++]; w = l * 0.26; if (R.r.seen) SC.sound('note', { at: at(11.4, 2.6, 0.6), f: HZ[n], len: l * 0.26, vol: 0.5 }); }); } });

    /* ----- bins with a swinging lid ----- */
    { const pos = [[11.42, 0.62, 0], [3.72, 11.02, 180], [22.42, 1.78, 315]], g = new THREE.Group(), w = K.mat('#eeeeea', { rough: 0.4 }); pos.forEach(([x, z, r]) => { const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = r * DEG; K.box(b, 0.38, 0.27, 0.28, 0, 0.02, 0, w); K.box(b, 0.39, 0.22, 0.29, 0, 0.29, 0, dark); K.box(b, 0.4, 0.13, 0.3, 0, 0.51, 0, w); [-1, 1].forEach((s) => K.box(b, 0.05, 0.17, 0.3, s * 0.175, 0.64, 0, w)); K.box(b, 0.3, 0.05, 0.06, 0, 0.77, 0, w); g.add(b); });
      const fl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.29, 0.15, 0.012).translate(0, -0.07, 0), SC.patch(new THREE.MeshStandardMaterial({ color: 0xc9cac6, roughness: 0.5 })), 3), a = [0, 0, 0], mt = new THREE.Object3D(), flap = (i) => { const [x, z, r] = pos[i]; mt.position.set(x + Math.sin(r * DEG) * 0.13, 0.785, z + Math.cos(r * DEG) * 0.13); mt.rotation.set(a[i] - 0.15, r * DEG, 0, 'YXZ'); mt.updateMatrix(); fl.setMatrixAt(i, mt.matrix); fl.instanceMatrix.needsUpdate = true; }; pos.forEach((p, i) => flap(i)); fl.frustumCulled = false; const o = new THREE.Group(); still(g, 0, 0, 0); o.add(fl);
      const go2 = (i) => { SC.animate(0.9, (k) => { a[i] = Math.sin(k * PI * 3) * (1 - k) * 0.9; flap(i); }); sayAt('swish', pos[i][0], 0.7, pos[i][1], 0.4); };
      R.fixture({ name: 'Bin', x: 0, y: 0, z: 0, obj: o, boxes: pos.map(([x, z]) => [0.4, 0.82, 0.34, x, 0, z]), tip: () => (SC.held ? 'E: throw it away' : 'E: swing the lid'), use(f, h) { let i = 0, d = 1e9; pos.forEach((p, n) => { const q = Math.hypot(p[0] - h.local.x, p[1] - h.local.z); if (q < d) { d = q; i = n; } }); const r = SC.held; if (r) { if (Math.max(r.size.w, r.size.h, r.size.d) > 0.5) { SC.say('That does not fit in the bin'); return; } SC.remove(r); sayAt('drop', pos[i][0], 0.5, pos[i][1], 0.5); } go2(i); } }); }

    /* ----- corner sofa, notice boards, folding wall ----- */
    { const g = new THREE.Group(), [m, c] = RE.tx('mod:dining-sofa', () => [K.mat('#1e2023', { rough: 0.55 }), K.mat('#292b2f', { rough: 0.6 })]); K.box(g, 1.65, 0.3, 0.7, 1.125, 0.08, 10.9, m); K.box(g, 0.7, 0.3, 1.0, 0.65, 0.08, 10.05, m); K.box(g, 1.65, 0.42, 0.18, 1.125, 0.38, 11.16, m); K.box(g, 0.18, 0.42, 1.7, 0.39, 0.38, 10.4, m); [[0.86, 10.8, 0.72, 0.52], [1.6, 10.8, 0.66, 0.52], [0.74, 10.18, 0.52, 0.66]].forEach(([x, z, w, d]) => K.box(g, w, 0.08, d, x, 0.38, z, c)); K.box(g, 0.52, 0.08, 0.26, 0.74, 0.38, 9.69, c);
      const seats = [[1.6, 10.85, 0], [0.85, 10.85, -PI / 4], [0.72, 10.0, -PI / 2]]; still(g, 0, 0, 0); R.fixture({ name: 'Corner sofa', x: 0, y: 0, z: 0, boxes: [[1.65, 0.45, 0.72, 1.125, 0, 10.9], [0.72, 0.45, 1.0, 0.65, 0, 10.05], [1.65, 0.36, 0.18, 1.125, 0.45, 11.16], [0.18, 0.36, 1.7, 0.39, 0.45, 10.4]], tip: 'E: sit down', use(f, h) { let b = seats[0], d = 1e9; seats.forEach((s) => { const q = Math.hypot(s[0] - h.local.x, s[1] - h.local.z); if (q < d) { d = q; b = s; } }); const p = at(b[0], 1.2, b[1]); SC.sit(p[0], p[1], p[2], b[2]); } }); }
    { const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 512; const c = bc.getContext('2d'), bt = new THREE.CanvasTexture(bc); bt.encoding = THREE.sRGBEncoding; c.fillStyle = '#eceae4'; c.fillRect(0, 0, 1024, 512);
      const post = (x, yy, w, h, bg, t, s) => { c.fillStyle = bg; c.fillRect(x, yy, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '700 34px sans-serif'; c.fillText(t, x + w / 2, yy + 52); s(x + w / 2, yy + h * 0.58); }; post(40, 60, 190, 280, '#4a3a5e', 'FILM', (x, yy) => { ['#e8c14a', '#e8455a', '#6fd86a'].forEach((q, i) => { c.fillStyle = q; c.beginPath(); c.arc(x - 40 + i * 40, yy + (i % 2) * 30, 26, 0, 7); c.fill(); }); }); post(275, 90, 190, 270, '#1f5fae', 'ŠPORT', (x, yy) => { c.fillStyle = '#f2f0e8'; c.beginPath(); c.arc(x, yy, 48, 0, 7); c.fill(); c.strokeStyle = '#1f5fae'; c.lineWidth = 6; c.beginPath(); c.arc(x - 50, yy, 48, -0.9, 0.9); c.stroke(); c.beginPath(); c.arc(x + 50, yy, 48, 2.2, 4.1); c.stroke(); }); c.textAlign = 'center'; c.fillStyle = '#3a3a3c'; c.font = '30px sans-serif'; c.fillText('Nariši kaj!', 768, 60);
      const g = new THREE.Group(), al = K.mat('#b4b8ba', { rough: 0.4, metal: 0.5 }), bk = K.mat('#d9d8d2', { rough: 0.7 }), sc = SC.patch(new THREE.MeshStandardMaterial({ map: bt, roughness: 0.4 })); [-0.63, 0.63].forEach((x, i) => { K.box(g, 1.2, 1.2, 0.03, x, 0.8, 0, bk); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.16), sc), u = p.geometry.attributes.uv; for (let k = 0; k < 4; k++) u.setX(k, (u.getX(k) + i) / 2); p.position.set(x, 1.4, 0.017); g.add(p); [-0.61, 0.61].forEach((e) => { K.box(g, 0.03, 1.98, 0.035, x + e, 0.04, 0, al); }); [-0.45, 0.45].forEach((e) => K.box(g, 0.04, 0.03, 0.5, x + e * 1.355, 0.01, 0, al)); }); let nd = 0; still(g, 0.45, 0, 7.7, 90);
      R.fixture({ name: 'Notice boards', x: 0.45, y: 0, z: 7.7, rot: 90, boxes: [[2.5, 1.25, 0.05, 0, 0.78, 0], [0.05, 0.8, 0.4, -1.24, 0, 0], [0.05, 0.8, 0.4, 0, 0, 0], [0.05, 0.8, 0.4, 1.24, 0, 0]], tip: 'E: draw something', use(f, h) { if (h.local.z < 0) { SC.say('Draw on the front'); return; } const X = cs((h.local.x + (h.local.x > 0 ? -0.05 : 0.05)) / 2.42 * 1024 + 512, 30, 994), Y = cs((1.98 - h.local.y) / 1.16 * 512, 30, 482), k = nd++ % 5; c.strokeStyle = ['#c8322c', '#1f5fae', '#2f8f4a', '#1c1c1e', '#e07a1c'][(nd * 3) % 5]; c.lineWidth = 5; c.lineCap = 'round'; const A = (x, yy, r, a, b) => { c.beginPath(); c.arc(X + x, Y + yy, r, a, b); c.stroke(); };
        if (k === 0) { A(0, 0, 26, 0, 7); A(0, 3, 14, 0.3, 2.8); A(-9, -8, 1.5, 0, 7); A(9, -8, 1.5, 0, 7); } else if (k === 1) { c.beginPath(); for (let i = 0; i <= 5; i++) { const a = -PI / 2 + i * 4 * PI / 5; c.lineTo(X + Math.cos(a) * 28, Y + Math.sin(a) * 28); } c.stroke(); } else if (k === 2) { c.beginPath(); c.moveTo(X, Y + 26); c.bezierCurveTo(X - 46, Y - 8, X - 18, Y - 36, X, Y - 10); c.bezierCurveTo(X + 18, Y - 36, X + 46, Y - 8, X, Y + 26); c.stroke(); } else if (k === 3) { A(0, 0, 8, 0, 7); for (let i = 0; i < 6; i++) A(Math.cos(i * PI / 3) * 17, Math.sin(i * PI / 3) * 17, 8, 0, 7); } else { A(0, 16, 16, 0, 7); A(0, -10, 11, 0, 7); c.beginPath(); c.moveTo(X - 8, Y - 21); c.lineTo(X + 8, Y - 21); c.stroke(); } bt.needsUpdate = true; SC.sound('chalk', { at: at(0.5, 1.4, 7.7), vol: 0.4 }); } }); }
    { const n = 4, w = 1.1, m = new THREE.InstancedMesh(new THREE.BoxGeometry(w - 0.012, 2.84, 0.05).translate(0, 1.44, 0), K.mat('#e4e1d9', { rough: 0.6 }), n), o = new THREE.Group(), k = [0], place = () => { for (let i = 0; i < n; i++) { M4.makeTranslation(0.56 + i * w * k[0], 0, -0.09 + i * 0.06); m.setMatrixAt(i, M4); } m.instanceMatrix.needsUpdate = true; }; let open = false; place(); m.frustumCulled = false; o.add(m);
      const boxes = () => (k[0] < 0.02 ? [[w, 2.85, 0.24, 0.56, 0, 0]] : Array.from({ length: n }, (_, i) => [w, 2.85, 0.06, 0.56 + i * w * k[0], 0, -0.09 + i * 0.06])); R.fixture({ name: 'Folding wall', x: 11.82, y: 0, z: 0, obj: o, boxes: boxes(), tip: () => (open ? 'E: push it back' : 'E: pull it out'), use(f) { if (f.busy) return; f.busy = true; open = !open; const a = k[0], b = open ? 1 : 0; sayAt('door', 13, 1.2, 0, 0.7); f.setBoxes([]); SC.animate(1.6, (q) => { k[0] = a + (b - a) * q; place(); }, () => { f.busy = false; f.setBoxes(boxes()); }); }, hit: (f, r, v) => sayAt('knock', 12.4, 1, 0, cs(v / 9, 0.1, 0.8)) }); }

    /* ----- paper football on one table ----- */
    { const g = new THREE.Group(), w = 0.42, h = 0.2, d = 0.12, wm = K.mat('#f2f0e8', { rough: 0.5 }), x = ROWX(GOALROW), z = 0.56; let goals = 0; goalAt = { x: R.x0 + x, y: R.y0 + TOP, z: R.z0 + z, w, h, d, score() { goals++; SC.sound('cheer', { at: at(x, TOP, z), vol: 0.7 }); SC.say('Goal number ' + goals + '!'); } }; [-1, 1].forEach((s) => { K.box(g, 0.016, h, 0.016, s * w / 2, 0, d / 2, wm); K.rod(g, [s * w / 2, h, d / 2], [s * w / 2, 0, -d / 2], 0.004, wm, 5); }); K.box(g, w + 0.016, 0.016, 0.016, 0, h - 0.016, d / 2, wm); K.decal(g, w, 0.23, 0, h / 2, 0, 'din-net', (c, W, H) => { c.clearRect(0, 0, W, H); c.strokeStyle = 'rgba(240,240,235,.9)'; c.lineWidth = 2; for (let i = 0; i <= 14; i++) { c.beginPath(); c.moveTo(i * W / 14, 0); c.lineTo(i * W / 14, H); c.stroke(); } for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(0, i * H / 8); c.lineTo(W, i * H / 8); c.stroke(); } }, { alpha: true, rot: [0.54, 0, 0] });
      still(g, x, TOP, z); R.fixture({ name: 'Paper football goal', x, y: TOP, z, boxes: [[0.016, h, 0.016, -w / 2, 0, d / 2], [0.016, h, 0.016, w / 2, 0, d / 2], [w, 0.016, 0.016, 0, h - 0.016, d / 2], [w, h, 0.01, 0, 0, -d / 2]], tip: () => 'Goals: ' + goals + '. E: put a ball on the spot', use() { const o = at(x, y, z + 2.2); let b = null; SC.things.forEach((r) => { if (r.type === 'paper_football' && r !== SC.held && (!b || r.moved)) b = r; }); if (b) SC.remove(b); SC.spawn('paper_football', o[0], o[1], o[2]); } });
      R.put('paper_football', x, y, z + 2.2, 0); R.put('paper_football', x + 0.2, y, z + 3.3, 30); }

    /* ----- tray slide along a row of three tables ----- */
    { const x = ROWX(SLIDEROW), z0 = 5.84, L = 4.1, goal = 3.05, th = 0.012, g = new THREE.Group(); K.box(g, 0.5, th, L, 0, 0, L / 2, K.mat('#2c5f78', { rough: 0.25 })); K.decal(g, 0.48, L - 0.04, 0, th + 0.002, L / 2, 'din-slide', (c, W, H) => { c.fillStyle = '#2f6b88'; c.fillRect(0, 0, W, H); const Y = (m) => m / L * H; [[0.62, '#3f86a4'], [0.32, '#e8b71c'], [0.13, '#c8322c']].forEach(([r, f]) => { c.fillStyle = f; c.fillRect(0, Y(goal - r), W, Y(2 * r)); }); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 ' + W * 0.42 + 'px sans-serif'; c.save(); c.translate(W / 2, Y(goal)); c.rotate(PI); c.fillText('10', 0, 0); c.restore(); c.fillRect(0, Y(0.52), W, 5); c.font = '700 ' + W * 0.17 + 'px sans-serif'; c.save(); c.translate(W / 2, Y(0.68)); c.rotate(PI); c.fillText('START', 0, 0); c.restore(); for (let m = 1; m < 4; m += 0.5) c.fillRect(0, Y(m), W * 0.1, 3); }, { px: 96, rot: [-PI / 2, 0, 0] });
      const o = new THREE.Group(), mk = new THREE.Mesh(K.geo('box', () => new THREE.BoxGeometry(1, 1, 1)), K.mat('#ffffff', { emissive: '#ff5a2a', glow: 0.8 })); mk.scale.set(0.04, 0.03, 0.05); mk.visible = false; still(g, x, TOP, z0); o.add(mk); let stop = null, pw = 0, best = 0;
      const mine = () => { let b = SC.held && SC.held.type === 'lunch_tray' ? SC.held : null, d = 2.2; if (b) { SC.drop(); return b; } const s = at(x, TOP, z0 + 0.5); SC.things.forEach((r) => { if (r.type !== 'lunch_tray' || r.gone) return; const q = Math.hypot(r.x - s[0], r.z - s[2]) + Math.abs(r.y - s[1]); if (q < d) { d = q; b = r; } }); return b; };
      R.fixture({ name: 'Tray slide', x, y: TOP, z: z0, obj: o, boxes: [[0.5, th, L, 0, 0, L / 2]], tip: () => (stop ? 'E: let go!' : 'E: aim, then E again at the right moment' + (best ? '. Best: ' + best : '')), use(f) {
        if (!stop) { let t = 0; mk.visible = true; stop = SC.tick((dt) => { t += dt; pw = 0.5 - 0.5 * Math.cos(t * 2.6); mk.position.set(0.27, 0.03, 0.55 + pw * (L - 0.7)); if (t > 15) { stop(); stop = null; mk.visible = false; } }); sayAt('tick', x, TOP, z0, 0.6); return; }
        stop(); stop = null; let r = mine(); const s = at(x, TOP + th + 0.004, z0 + 0.25); if (r) SC.remove(r); r = SC.spawn('lunch_tray', s[0], s[1], s[2], { rot: 0 }, [0, 0, 1.2 + 3.2 * pw]); if (!r) return; sayAt('whoosh', x, TOP, z0, 0.6); let t = 0, v = 1.2 + 3.2 * pw, free = false; const off = SC.tick((dt) => { t += dt; if (r.gone || SC.held === r) { off(); mk.visible = false; return; }
          if (!free && r.b) { const b = r.b; if (t > 0.1 && b.velocity.z < v - 1.2 || b.position.z > R.z0 + z0 + L || v <= 0) free = true; else { v -= 2.2 * dt; b.wakeUp(); b.velocity.x = 0; b.velocity.z = Math.max(0, v); b.angularVelocity.set(0, 0, 0); } } // the core stops flat things too fast, so the glide is steered here
          if ((t < 0.4 || (r.b && r.b.velocity.norm() > 0.05)) && t < 6) return; off(); mk.visible = false; const d = r.z - (R.z0 + z0), e = Math.abs(d - goal), p = r.y < TOP - 0.1 + R.y0 ? 0 : e < 0.13 ? 10 : e < 0.32 ? 5 : e < 0.62 ? 2 : 0; best = Math.max(best, p); f.last = { d, p }; SC.say(r.y < TOP - 0.1 + R.y0 ? 'Over the edge!' : d.toFixed(2) + ' m: ' + p + ' points'); SC.sound(p === 10 ? 'cheer' : p ? 'ding' : 'plastic', { at: at(x, 1, z0 + d), vol: 0.6 }); });
      } }); R.put('lunch_tray', x, TOP + th + 0.002, z0 + 0.25, 0); }

    R.scene((g) => { g.add(G0); }, walls);

    /* ----- one clockwork for everything that changes by itself ----- */
    let ct = 0; SC.tick((dt, t) => {
      if (!R.r.seen) return; if (mode === 2) paint(Math.sin(t * 3.2) > -0.2 ? 1 : 0.15, Math.sin(t * 3.2 + 2.6) > -0.2 ? 1 : 0.15); else if (mode === 3) { const a = 0.55 + 0.45 * Math.sin(t * 1.4); paint(a, 1.1 - a); }
      if ((ct -= dt) < 0) { ct = 5; setClock(); const s = SC.uniforms.scSun.value; skyM.color.setRGB(0.06 + 0.78 * s, 0.08 + 0.82 * s, 0.14 + 0.82 * s); }
      if (tv.ch > 1 && near()) { tv.t += dt; if ((tv.n -= dt) < 0) { tv.n = 0.11; draw(); } }
    });
  });
})();
