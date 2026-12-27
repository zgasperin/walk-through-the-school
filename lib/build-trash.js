/* Litter seen in the photos, sorting bins and the mop bucket. Also available in the editor's catalog. */
(function () {
  const RE = window.RE, K = RE.kit, PI = Math.PI;
  const reg = (type, label, size, colors, props, fn) => {
    RE.catalog[type] = { label, category: 'Litter and cleaning', size: { w: size[0], h: size[1], d: size[2] }, colors, mount: 'floor', props };
    RE.builders[type] = (item) => { const g = new THREE.Group(), s = item.size; fn(g, s.w, s.h, s.d, item, Object.assign({}, props, item.props)); return g; };
  };
  const rng = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };

  reg('drink_can', 'Energy drink can', [0.066, 0.165, 0.066], { main: '#e58fae' }, {}, (g, w, h, d, it) => {
    const r = Math.min(w, d) / 2, m = K.slot(it, 'main', { rough: 0.3, metal: 0.4 }), a = K.mat('#c9ccce', { rough: 0.3, metal: 0.8 });
    K.cyl(g, r, h * 0.88, 0, h * 0.5, 0, m, { seg: 16 }); K.cyl(g, r, h * 0.06, 0, h * 0.97, 0, a, { seg: 16, r2: r * 0.8 }); K.cyl(g, r * 0.82, h * 0.06, 0, h * 0.03, 0, a, { seg: 16, r2: r });
    [-0.35, 0, 0.35].forEach((x) => K.box(g, r * 0.16, h * 0.4, 0.002, x * r, h * 0.36, r * Math.sqrt(1 - x * x) * 0.995, K.mat('#1b1c1e')));
  });
  reg('paper_ball', 'Crumpled paper', [0.1, 0.09, 0.1], { main: '#f0efea' }, {}, (g, w, h, d, it) => {
    const geo = K.geo('crumple', () => {
      const b = new THREE.IcosahedronGeometry(0.5, 2), p = b.attributes.position, seen = {}, r = rng(77);
      for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); const f = seen[k] || (seen[k] = 0.74 + r() * 0.26); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); }
      b.computeVertexNormals(); return b;
    });
    const m = new THREE.Mesh(geo, K.slot(it, 'main', { rough: 0.95 })); m.position.y = h / 2; m.scale.set(w, h, d); g.add(m);
  });
  reg('card_piece', 'Cardboard piece', [0.36, 0.012, 0.26], { main: '#b98b5c' }, {}, (g, w, h, d, it) => {
    const m = K.slot(it, 'main', { rough: 0.95 }), e = K.mat('#97703f', { rough: 1 });
    K.slab(g, [[-w / 2, -d / 2], [w * 0.34, -d / 2], [w / 2, -d * 0.3], [w / 2, d * 0.36], [w * 0.1, d / 2], [-w * 0.42, d * 0.42]], h, 0, m);
    K.box(g, 0.004, 0.001, d * 0.7, w * 0.08, h, 0, e); K.box(g, w * 0.22, 0.0012, 0.045, -w * 0.2, h, -d * 0.2, K.mat('#d9c08f'));
  });
  reg('offcut', 'Laser-cut offcut', [0.34, 0.006, 0.12], { main: '#d8b884' }, { teeth: true }, (g, w, h, d, it, p) => {
    const m = K.slot(it, 'main', { rough: 0.6 }), t = d * 0.3;
    if (!p.teeth) { K.box(g, w, h, d, 0, 0, 0, m); return; }
    K.box(g, w, h, t, 0, 0, -d / 2 + t / 2, m); K.box(g, w, h, t, 0, 0, d / 2 - t / 2, m); // the frame left over around the parts
    for (let i = 0; i < 4; i++) K.box(g, w * 0.07, h, d - 2 * t, -w / 2 + w * (0.035 + i * 0.31), 0, 0, m);
  });
  reg('plastic_bag', 'Plastic bag', [0.26, 0.15, 0.2], { main: '#f0cf1c' }, {}, (g, w, h, d, it) => {
    const m = K.slot(it, 'main', { rough: 0.35, side: THREE.DoubleSide }), r = rng(31);
    const geo = K.geo('bagblob', () => {
      const b = new THREE.SphereGeometry(0.5, 14, 9), p = b.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.86 + 0.14 * Math.sin(x * 17 + y * 11) * Math.cos(z * 15 - y * 7); p.setXYZ(i, x * f, y * f, z * f); }
      b.computeVertexNormals(); return b;
    });
    const b = new THREE.Mesh(geo, m); b.position.y = h * 0.4; b.scale.set(w, h * 0.8, d); g.add(b);
    [-1, 1].forEach((s) => K.box(g, w * 0.13, h * 0.4, 0.004, s * w * 0.18, h * 0.6, (r() - 0.5) * d * 0.2, m, { rot: [0.2, 0.3 * s, 0.35 * s] }));
  });
  reg('paper_cup', 'Paper cup', [0.075, 0.095, 0.075], { main: '#f1ede6' }, {}, (g, w, h, d, it) => {
    const r = w / 2, m = K.slot(it, 'main', { rough: 0.8 });
    K.cyl(g, r * 0.72, h, 0, h / 2, 0, m, { seg: 16, r2: r }); K.cyl(g, r * 0.93, 0.002, 0, h - 0.001, 0, K.mat('#4a2f1f'), { seg: 16 });
    K.cyl(g, r * 0.88, h * 0.3, 0, h * 0.5, 0, K.mat('#a13b2f', { rough: 0.8 }), { seg: 16 });
  });

  reg('recycling_bin', 'Sorting bin', [0.42, 0.78, 0.42], { main: '#2f6fb5' }, { label: 'PAPER' }, (g, w, h, d, it, p) => {
    const m = K.slot(it, 'main', { rough: 0.5 }), k = K.mat('#1c1f21', { rough: 0.9 }), t = 0.018;
    [-1, 1].forEach((s) => { K.box(g, w * 0.96, h - 0.03, t, 0, 0.02, s * (d * 0.48 - t / 2), m); K.box(g, t, h - 0.03, d * 0.96 - 2 * t, s * (w * 0.48 - t / 2), 0.02, 0, m); });
    [-1, 1].forEach((s) => { K.box(g, w, 0.035, 0.03, 0, h - 0.035, s * (d / 2 - 0.015), m); K.box(g, 0.03, 0.035, d - 0.06, s * (w / 2 - 0.015), h - 0.035, 0, m); });
    K.box(g, w * 0.92, 0.02, d * 0.92, 0, 0, 0, k); K.box(g, w * 0.9, 0.01, d * 0.9, 0, h * 0.3, 0, k);
    const label = String(p.label || '').slice(0, 14);
    const draw = (c, W, H) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.fillStyle = '#15191a'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let f = H * 0.5; do { c.font = '700 ' + f + 'px "Public Sans", Arial, sans-serif'; f -= 2; } while (c.measureText(label).width > W * 0.88 && f > 8);
      c.fillText(label, W / 2, H * 0.53);
    };
    K.decal(g, w * 0.76, 0.12, 0, h * 0.72, d * 0.48 + 0.002, 'bin:' + label, draw);
    K.decal(g, w * 0.76, 0.12, 0, h * 0.72, -d * 0.48 - 0.002, 'bin:' + label, draw, { rot: [0, PI, 0] });
    K.decal(g, d * 0.76, 0.12, w * 0.48 + 0.002, h * 0.72, 0, 'bin:' + label, draw, { rot: [0, PI / 2, 0] });
    K.decal(g, d * 0.76, 0.12, -w * 0.48 - 0.002, h * 0.72, 0, 'bin:' + label, draw, { rot: [0, -PI / 2, 0] });
  });
  reg('mop_bucket', 'Mop bucket', [0.32, 0.42, 0.42], { main: '#e8b70c' }, {}, (g, w, h, d, it) => {
    const m = K.slot(it, 'main', { rough: 0.45 }), k = K.mat('#2a2d2f', { rough: 0.7 }), H = h * 0.66, y = 0.05, t = 0.014;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => K.cyl(g, 0.024, 0.02, a * w * 0.38, 0.025, b * d * 0.38, k, { axis: 'x', seg: 12 }));
    K.box(g, w * 0.92, 0.02, d * 0.92, 0, y - 0.01, 0, m);
    [-1, 1].forEach((s) => { K.box(g, w * 0.96, H - y, t, 0, y, s * (d * 0.48 - t / 2), m); K.box(g, t, H - y, d * 0.96, s * (w * 0.48 - t / 2), y, 0, m); });
    K.box(g, w * 0.9, 0.004, d * 0.9, 0, H * 0.72, 0, K.mat('#7fb7c9', { rough: 0.08 }));
    // wringer at the back with its lever
    K.box(g, w * 0.8, h * 0.2, 0.02, 0, H - 0.02, -d * 0.12, m); K.box(g, w * 0.8, h * 0.2, 0.02, 0, H - 0.02, -d * 0.4, m); [-1, 1].forEach((s) => K.box(g, 0.02, h * 0.2, d * 0.28, s * w * 0.39, H - 0.02, -d * 0.26, m));
    K.rod(g, [w * 0.42, H, -d * 0.26], [w * 0.42, h - 0.015, -d * 0.44], 0.011, k); K.box(g, 0.03, 0.03, 0.08, w * 0.42, h - 0.03, -d * 0.4, k);
  });
})();
