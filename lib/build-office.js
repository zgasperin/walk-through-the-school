/* Objects of the container office behind the annex. Front = +Z, y = 0 is the bottom. Units: metres. */
(function () {
  const RE = window.RE, K = RE.kit, PI = Math.PI;
  const { box, cyl, rod, tube, torus, sphere, decal, mat, slab } = K;
  const OFF = 'Office';
  function reg(type, label, category, size, colors, mount, props, fn) {
    RE.catalog[type] = { label, category, size: { w: size[0], h: size[1], d: size[2] }, colors, mount, props: props || {} };
    RE.builders[type] = (item) => {
      const g = new THREE.Group(), s = item.size;
      fn(g, s.w, s.h, s.d, (n, o) => K.slot(item, n, o), Object.assign({}, props, item.props), item);
      return g;
    };
  }
  const rng = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  const BLK = () => mat('#17181b', { rough: 0.7 }), DRK = () => mat('#2a2c2f', { rough: 0.6 }), WHT = () => mat('#ecece8', { rough: 0.5 }), ALU = () => mat('#b9bec0', { rough: 0.35, metal: 0.55 }),
    CLR = () => mat('#dfe8ee', { rough: 0.08, opacity: 0.28 }), PAPER = () => mat('#f1f0ec', { rough: 0.9 }), RED = () => mat('#c9281f', { rough: 0.5 });

  // Box with soft edges; x, y, z = centre.
  function soft(g, w, h, d, r, x, y, z, m, rot) {
    r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    const geo = new THREE.BoxGeometry(2, 2, 2, 6, 6, 6), p = geo.attributes.position, n = geo.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3();
    const map = (t, H) => { const k = Math.round((t + 1) * 3) - 3, a = [0, H - r, H - r * 0.3, H][Math.abs(k)]; return k < 0 ? -a : a; };
    for (let i = 0; i < p.count; i++) {
      v.set(map(p.getX(i), w / 2), map(p.getY(i), h / 2), map(p.getZ(i), d / 2));
      c.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, v.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, v.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, v.z)));
      v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
    }
    const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); if (rot) me.rotation.set(rot[0], rot[1] || 0, rot[2] || 0);
    g.add(me); return me;
  }
  const round = (w, d, r) => { const o = []; [[1, -1, 270], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]].forEach(([a, b, t]) => { for (let i = 0; i <= 4; i++) { const k = (t + i * 22.5) * PI / 180; o.push([a * (w / 2 - r) + Math.cos(k) * r, b * (d / 2 - r) + Math.sin(k) * r]); } }); return o; };
  const sub = (g, x, y, z, rx, ry, rz) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); g.add(o); return o; };
  const open = (g, w, h, d, t, x, y, z, m) => { // open-topped tub
    box(g, w, t, d, x, y, z, m);
    [-1, 1].forEach((s) => { box(g, w, h, t, x, y, z + s * (d / 2 - t / 2), m); box(g, t, h, d - 2 * t, x + s * (w / 2 - t / 2), y, z, m); });
  };
  const text = (c, s, x, y, px, col, font) => { c.fillStyle = col; c.font = (font || '700') + ' ' + Math.round(px) + 'px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); };

  /* ---------- seating and tables ---------- */
  reg('futon_chair', 'Sofa section', 'Seating', [0.8, 0.86, 0.95], { main: '#1f2023' }, 'floor', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.98 }), sh = h * 0.47;
    soft(g, w, sh * 0.62, d * 0.9, 0.05, 0, sh * 0.31, d * 0.05, m);
    soft(g, w * 0.99, sh * 0.5, d * 0.84, 0.08, 0, sh * 0.75, d * 0.08, m);
    soft(g, w * 0.98, h * 0.66, 0.2, 0.085, 0, h - h * 0.33 - 0.012, -d / 2 + 0.19, m, [-0.24]);
    box(g, w * 0.86, 0.004, 0.004, 0, sh * 0.5, d / 2 - 0.002, mat('#000000', { opacity: 0.2 }));
  });

  reg('office_chair', 'High-back office chair', 'Seating', [0.62, 1.28, 0.64], { main: '#1b1c1f' }, 'floor', { jacket: false }, (g, w, h, d, S, p) => {
    const m = S('main', { rough: 0.95 }), k = BLK(), r = Math.min(w, d) / 2 - 0.03, sy = 0.5;
    for (let i = 0; i < 5; i++) {
      const a = PI / 2 + i * PI * 0.4, x = Math.cos(a) * r, z = Math.sin(a) * r;
      rod(g, [0, 0.12, 0], [x, 0.075, z], 0.017, k, 6); cyl(g, 0.028, 0.04, x, 0.028, z, k, { axis: 'x', seg: 12 }); cyl(g, 0.017, 0.043, x, 0.028, z, mat('#8f9294'), { axis: 'x', seg: 10 });
    }
    cyl(g, 0.028, 0.28, 0, 0.25, 0, k); box(g, 0.2, 0.04, 0.22, 0, 0.39, 0, k);
    soft(g, 0.52, 0.09, 0.5, 0.04, 0, sy - 0.03, 0.03, m);
    const b = sub(g, 0, sy - 0.03, -0.2, -0.13);
    soft(b, 0.47, h - sy - 0.18, 0.035, 0.016, 0, (h - sy - 0.18) / 2, -0.01, m);
    [-1, 1].forEach((s) => box(b, 0.022, h - sy - 0.18, 0.04, s * 0.235, 0, -0.01, k));
    soft(b, 0.47, 0.17, 0.07, 0.032, 0, h - sy - 0.09, 0.012, m); box(b, 0.05, h - sy - 0.2, 0.02, 0, -0.05, -0.045, k);
    [-1, 1].forEach((s) => tube(g, [[s * 0.25, sy - 0.05, 0.12], [s * 0.3, sy + 0.05, 0.17], [s * 0.3, sy + 0.18, 0.12], [s * 0.3, sy + 0.2, -0.08], [s * 0.26, sy + 0.17, -0.2]], 0.014, k, { seg: 6, steps: 18 }));
    if (p.jacket) {
      const j = mat('#141518', { rough: 1 }), y = h - 0.02;
      soft(g, 0.55, 0.66, 0.15, 0.07, 0, y - 0.34, -0.3, j, [-0.1]); soft(g, 0.4, 0.13, 0.2, 0.06, 0, y - 0.045, -0.27, j);
      [-1, 1].forEach((s) => soft(g, 0.13, 0.6, 0.15, 0.06, s * 0.27, y - 0.42, -0.22, j, [0.03, 0, s * 0.08]));
      box(g, 0.018, 0.5, 0.05, 0.2, y - 0.66, -0.212, mat('#b8322a', { rough: 0.9 })); box(g, 0.018, 0.5, 0.05, -0.2, y - 0.66, -0.212, mat('#b8322a', { rough: 0.9 }));
    }
  });

  reg('office_desk', 'Office desk', 'Tables', [1.4, 0.75, 0.75], { main: '#efeeea', frame: '#1b1c1e' }, 'floor', { tray: false }, (g, w, h, d, S, p) => {
    const f = S('frame', { rough: 0.6 }), t = 0.022;
    slab(g, round(w, d, 0.02), t, h - t, S('main', { rough: 0.45 }));
    [-1, 1].forEach((s) => { const x = s * (w / 2 - 0.12); box(g, 0.08, h - t - 0.03, 0.055, x, 0.03, 0, f); box(g, 0.075, 0.03, d * 0.92, x, 0, 0, f); box(g, 0.05, 0.035, d * 0.8, x, h - t - 0.035, 0, f); });
    box(g, w - 0.3, 0.05, 0.035, 0, h - t - 0.06, 0, f);
    if (p.tray) { // cable tray with a power strip along the back edge
      box(g, w * 0.86, 0.13, 0.012, 0, h - 0.17, -d / 2 + 0.02, f); box(g, w * 0.86, 0.01, 0.12, 0, h - 0.17, -d / 2 + 0.08, f);
      box(g, w * 0.4, 0.004, 0.07, w * 0.2, h, -d / 2 + 0.05, BLK()); [0, 1, 2, 3].forEach((i) => cyl(g, 0.02, 0.002, w * (0.08 + i * 0.08), h + 0.005, -d / 2 + 0.05, mat('#3a3d40'), { seg: 14 }));
    }
  });

  reg('side_table', 'Height-adjustable side table', 'Tables', [0.7, 0.76, 0.54], { main: '#7b9486', frame: '#6f877a' }, 'floor', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.5 }), f = S('frame', { rough: 0.5 }), t = 0.022;
    slab(g, round(w, d, 0.05), t, h - t, m);
    box(g, 0.09, h - t - 0.02, 0.055, 0, 0.02, -d * 0.2, f); box(g, w * 0.8, 0.02, 0.06, 0, 0, -d * 0.32, f); [-1, 1].forEach((s) => box(g, 0.06, 0.02, d * 0.78, s * w * 0.37, 0, 0, f)); box(g, 0.3, 0.025, 0.3, 0, h - t - 0.025, -d * 0.1, f);
    slab(g, round(0.16, 0.035, 0.016), 0.001, h, mat('#3d4a43')).position.z = d * 0.36;
    cyl(g, 0.046, 0.1, w * 0.4, h - t - 0.06, d * 0.2, f, { seg: 20, open: true }); cyl(g, 0.046, 0.004, w * 0.4, h - t - 0.108, d * 0.2, f, { seg: 20 });
  });

  /* ---------- storage ---------- */
  reg('drawer_tower', 'Chest with six drawers', 'Storage', [0.66, 1.28, 0.5], { main: '#efeeea' }, 'floor', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.45 }), k = mat('#8d8c86'), r = [0.12, 0.115, 0.115, 0.115, 0.265, 0.27];
    box(g, w, h, d - 0.022, 0, 0, -0.011, m); box(g, w - 0.004, h - 0.01, 0.002, 0, 0.003, d / 2 - 0.0215, k);
    let y = 0.004; r.forEach((f) => { const H = f * (h - 0.01); box(g, w, H - 0.006, 0.018, 0, y, d / 2 - 0.009, m); y += H; });
    box(g, 0.05, 0.018, 0.002, -w / 2 + 0.05, h - 0.035, d / 2, mat('#4a4c4e'));
  });

  reg('lockers', 'Steel lockers', 'Storage', [0.92, 1.75, 0.5], { main: '#d9d9d0' }, 'floor', { doors: 3 }, (g, w, h, d, S, p) => {
    const m = S('main', { rough: 0.5 }), n = Math.max(1, Math.min(8, Math.round(p.doors) || 3)), cw = w / n, k = mat('#77776f');
    box(g, w, h, d - 0.02, 0, 0, -0.01, m); box(g, w - 0.01, h - 0.09, 0.002, 0, 0.07, d / 2 - 0.0195, k);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * cw; box(g, cw - 0.012, h - 0.1, 0.016, x, 0.075, d / 2 - 0.01, m);
      [0, 1, 2].forEach((j) => box(g, cw * 0.4, 0.005, 0.002, x, h - 0.12 - j * 0.022, d / 2 - 0.0015, k));
      cyl(g, 0.012, 0.008, x + cw * 0.36, h * 0.55, d / 2 - 0.003, ALU(), { axis: 'z', seg: 12 });
    }
  });

  reg('high_cabinet', 'High cabinet, half open', 'Storage', [0.6, 1.95, 0.6], { main: '#edece7' }, 'floor', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.5 }), t = 0.018, zi = 0, H = h;
    [-1, 1].forEach((s) => box(g, t, H, d, s * (w / 2 - t / 2), 0, zi, m)); box(g, w - 2 * t, H, 0.006, 0, 0, -d / 2 + 0.003, m);
    [0.05, 0.32, 0.5, 0.685, 1 - t / H].forEach((k) => box(g, w - 2 * t, t, d - 0.01, 0, H * k, 0, m));
    box(g, w, H * 0.255, t, 0, H * 0.745, d / 2 + t / 2 - 0.0005 - t, m); // top door
    const f = sub(g, 0, H * 0.03, d / 2 - 0.01, 0.1); box(f, w - 0.004, H * 0.32, t, 0, 0, 0.004, m); // drawer front standing ajar
    [-1, 1].forEach((s) => { for (let i = 0; i < 12; i++) [-0.2, 0.18].forEach((z) => box(g, 0.001, 0.006, 0.006, s * (w / 2 - t - 0.0005), H * 0.36 + i * 0.05, z * d / 0.6, mat('#8a8983'))); });
  });

  reg('coat_rack', 'Clothes rack with coats', 'Storage', [0.82, 1.95, 0.4], { main: '#eeeeea' }, 'floor', { coats: true }, (g, w, h, d, S, p) => {
    const m = S('main', { rough: 0.45 }), r = 0.013, X = w / 2 - r, Z = d / 2 - r;
    [[-X, -Z], [X, -Z], [-X, Z], [X, Z]].forEach(([x, z]) => cyl(g, r, h, x, h / 2, z, m, { seg: 10 }));
    box(g, w, 0.035, d, 0, h - 0.045, 0, m); cyl(g, 0.012, w - 0.02, 0, h - 0.17, 0, m, { axis: 'x', seg: 10 }); box(g, w, 0.03, 0.02, 0, 0.13, Z, m); box(g, w, 0.03, 0.02, 0, 0.13, -Z, m);
    for (let i = 0; i < 14; i++) box(g, 0.004, 0.004, d - 0.04, -w / 2 + 0.03 + i * (w - 0.06) / 13, 0.15, 0, m); for (let i = 0; i < 7; i++) box(g, w - 0.03, 0.004, 0.004, 0, 0.146, -Z + 0.03 + i * (d - 0.09) / 6, m);
    if (!p.coats) return;
    const top = h - 0.22, coat = (x, W, L, col, trim, tilt) => {
      const c = mat(col, { rough: 0.98 }); torus(g, 0.02, 0.003, x, h - 0.17, 0, ALU(), { rot: [0, PI / 2, 0] });
      soft(g, W, L, 0.26, 0.06, x, top - L / 2, 0, c, [0, tilt, 0]); soft(g, W * 0.7, 0.15, 0.17, 0.06, x, top - 0.02, 0.03, c); [-1, 1].forEach((s) => soft(g, 0.1, L * 0.82, 0.12, 0.045, x + s * W * 0.2, top - 0.1 - L * 0.41, s * 0.13, c, [s * 0.05, 0, 0]));
      if (trim) box(g, W * 0.8, 0.014, 0.262, x, top - L * 0.96, 0, mat(trim, { rough: 0.8 }));
    };
    coat(-w * 0.25, 0.32, 0.78, '#2b2e33', null, 0.22); coat(-w * 0.02, 0.2, 0.98, '#1b1c1f', '#c06a35', -0.12); coat(w * 0.24, 0.36, 0.9, '#22252b', '#c06a35', 0.1);
    box(g, 0.02, 0.5, 0.004, -w * 0.42, top - 0.42, 0.02, mat('#2d62b8')); // lanyard
  });

  /* ---------- on the walls and ceiling ---------- */
  reg('air_conditioner', 'Air conditioner', 'Fixtures', [0.95, 0.3, 0.22], { main: '#f1f1ee' }, 'wall', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.35 });
    soft(g, w, h, d, 0.035, 0, h / 2, 0, m); box(g, w * 0.86, 0.008, 0.002, 0, h * 0.25, d / 2, mat('#b9bab6')); box(g, w * 0.84, 0.012, d * 0.45, 0, 0.004, d * 0.18, mat('#6f7375')); box(g, w * 0.84, 0.05, 0.006, 0, 0.014, d / 2 - 0.02, m, { rot: [0.5, 0, 0] });
    box(g, 0.045, 0.006, 0.001, 0, h * 0.55, d / 2 + 0.0008, mat('#8f9394')); box(g, 0.012, 0.012, 0.001, w * 0.42, h * 0.55, d / 2 + 0.0008, mat('#59b06a'));
  });
  reg('blue_poster', 'Blue robot poster', 'Safety and signs', [0.75, 0.5, 0.006], { main: '#12213e' }, 'wall', {}, (g, w, h, d, S) => {
    box(g, w, h, d - 0.001, 0, 0, -0.0005, S('main'));
    decal(g, w, h, 0, h / 2, d / 2, 'office:robotposter', (c, W, H) => {
      const b = c.createRadialGradient(W * 0.6, H * 0.45, 4, W * 0.55, H * 0.5, W * 0.65); b.addColorStop(0, '#2f73c9'); b.addColorStop(0.5, '#153a73'); b.addColorStop(1, '#0a1226'); c.fillStyle = b; c.fillRect(0, 0, W, H); c.fillStyle = '#101319'; c.fillRect(0, 0, W * 0.07, H);
      c.lineCap = c.lineJoin = 'round'; [['#7fb7ee', 34], ['#1a3f78', 26], ['#a9d2f7', 3]].forEach(([k, l]) => { c.strokeStyle = k; c.lineWidth = l; c.beginPath(); c.moveTo(W * 0.24, H * 0.25); c.lineTo(W * 0.52, H * 0.58); c.lineTo(W * 0.74, H * 0.6); c.lineTo(W * 0.86, H * 0.36); c.stroke(); });
      [[0.24, 0.25], [0.52, 0.58], [0.74, 0.6]].forEach(([x, y]) => { c.fillStyle = '#9cc9f3'; c.beginPath(); c.arc(W * x, H * y, 15, 0, 7); c.fill(); c.fillStyle = '#16325e'; c.beginPath(); c.arc(W * x, H * y, 8, 0, 7); c.fill(); });
      c.fillStyle = '#8fb3dc'; for (let i = 0; i < 24; i++) c.fillRect(W * (0.4 + (i % 8) * 0.06), H * (0.8 + Math.floor(i / 8) * 0.05), 9, 3);
    }, { px: 512, rough: 0.35 });
  });
  reg('dome_camera', 'Wall camera', 'Fixtures', [0.1, 0.1, 0.07], { main: '#efefec' }, 'wall', {}, (g, w, h, d, S) => {
    cyl(g, w / 2, d * 0.35, 0, h / 2, -d * 0.32, S('main', { rough: 0.35 }), { axis: 'z', seg: 22 }); sphere(g, w * 0.4, 0, h / 2, 0, S('main', { rough: 0.35 })); cyl(g, w * 0.2, 0.012, 0, h / 2 - 0.004, d * 0.42, BLK(), { axis: 'z', seg: 16 });
  });
  reg('projector', 'Ceiling projector', 'Fixtures', [0.32, 0.42, 0.26], { main: '#e4e4df' }, 'ceiling', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.45 }), H = 0.1; soft(g, w, H, d, 0.02, 0, H / 2, 0, m); cyl(g, 0.018, h - H - 0.01, 0, H + (h - H) / 2, 0, ALU()); box(g, 0.12, 0.012, 0.12, 0, h - 0.012, 0, ALU()); box(g, 0.18, 0.012, 0.16, 0, H, 0, DRK());
    cyl(g, 0.034, 0.03, w * 0.22, H * 0.55, d / 2, BLK(), { axis: 'z', seg: 20 }); cyl(g, 0.026, 0.002, w * 0.22, H * 0.55, d / 2 + 0.016, mat('#8fb5cf', { rough: 0.05 }), { axis: 'z', seg: 20 }); for (let i = 0; i < 7; i++) box(g, 0.004, H * 0.55, 0.001, -w * 0.36 + i * 0.012, H * 0.22, d / 2, DRK());
    tube(g, [[-w * 0.2, H * 0.6, -d / 2], [-w * 0.45, H * 0.4, -d / 2 - 0.02], [-w * 0.35, H + 0.14, -0.05], [-0.03, h - 0.03, 0]], 0.005, BLK());
  });
  reg('smoke_detector', 'Smoke detector', 'Fixtures', [0.12, 0.045, 0.12], { main: '#f1f1ee' }, 'ceiling', {}, (g, w, h, d, S) => { cyl(g, w * 0.38, h, 0, h / 2, 0, S('main', { rough: 0.4 }), { seg: 24, r2: w / 2 }); cyl(g, 0.006, 0.003, w * 0.2, 0.001, 0, RED(), { seg: 8 }); });

  /* ---------- floor ---------- */
  reg('striped_rug', 'Colourful rug', OFF, [1.35, 0.008, 2.3], { main: '#cdbfa0' }, 'floor', {}, (g, w, h, d, S) => {
    box(g, w, h - 0.001, d, 0, 0, 0, S('main', { rough: 1 }));
    decal(g, w, d, 0, h, 0, 'office:rug', (c, W, H) => {
      const col = ['#7f8f3f', '#a8352c', '#d9a23a', '#c9c2b0', '#5c8f92', '#6b2f3a', '#e08a3c', '#8c8878', '#3f5a66', '#b8a13a'], r = rng(41), n = 6, k = 14, q = H / k;
      for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { c.fillStyle = col[Math.floor(r() * col.length)]; const s = (i % 2) * q * 0.5; c.fillRect(i * W / n, j * q - s, W / n + 1, q * (r() < 0.3 ? 2 : 1) + 1); }
      c.fillStyle = 'rgba(255,255,255,.05)'; for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1);
    }, { px: 384, rough: 1, rot: [-PI / 2, 0, 0] });
  });
  reg('floor_strip', 'Metal floor strip', 'Fixtures', [2, 0.005, 0.11], { main: '#a9aeb1' }, 'floor', {}, (g, w, h, d, S) => {
    box(g, w, h, d, 0, 0, 0, S('main', { rough: 0.3, metal: 0.65 })); const n = Math.max(1, Math.round(w / 2)); for (let i = 1; i < n; i++) box(g, 0.003, 0.0008, d, -w / 2 + i * w / n, h, 0, DRK());
  });
  reg('soil_sack', 'Sack of potting soil', OFF, [0.36, 0.55, 0.2], { main: '#d8d4c4' }, 'floor', {}, (g, w, h, d, S) => {
    soft(g, w, h * 0.92, d, 0.07, 0, h * 0.46, 0, S('main', { rough: 0.6 })); soft(g, w * 0.86, 0.09, d * 0.4, 0.03, 0, h - 0.05, 0, S('main', { rough: 0.6 }));
    decal(g, w * 0.76, h * 0.62, 0, h * 0.42, d / 2 + 0.001, 'office:soil', (c, W, H) => { c.fillStyle = '#e9e4d2'; c.fillRect(0, 0, W, H); const r = rng(9); for (let i = 0; i < 90; i++) { c.fillStyle = ['#3f7a35', '#5f9c45', '#2e5a2a', '#85b45c'][i % 4]; c.save(); c.translate(r() * W, H * (0.3 + r() * 0.5)); c.rotate(r() * 6); c.beginPath(); c.ellipse(0, 0, 30, 14, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#6d4a2c'; c.fillRect(0, H * 0.84, W, H * 0.16); }, { alpha: true });
  });
  reg('foam_block', 'Styrofoam block', OFF, [0.62, 0.62, 0.14], { main: '#eeeeea' }, 'floor', {}, (g, w, h, d, S) => { box(g, w, h, d, 0, 0, 0, S('main', { rough: 1, tex: 'speckle' })); box(g, 0.02, h * 0.92, d * 0.9, w / 2 + 0.004, 0, 0, mat('#c9a978', { rough: 0.9 })); });
  reg('flange_box', 'Steel box with green knob', OFF, [0.42, 0.24, 0.36], { main: '#a4a7a8', accent: '#7ec32a' }, 'floor', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.35, metal: 0.6 }), a = S('accent', { rough: 0.55 }); cyl(g, w * 0.34, h * 0.55, 0, h * 0.275, 0, m, { seg: 26 }); box(g, w, 0.008, d, 0, h * 0.55, 0, m); box(g, w * 0.9, 0.008, d * 0.96, 0, h * 0.62, 0, m);
    for (let i = 0; i < 6; i++) [-1, 1].forEach((s) => cyl(g, 0.006, 0.004, -w * 0.41 + i * w * 0.164, h * 0.62 + 0.01, s * d * 0.44, WHT(), { seg: 8 }));
    cyl(g, w * 0.25, 0.014, 0, h * 0.69, 0, m, { seg: 26 }); cyl(g, w * 0.21, 0.02, 0, h * 0.75, 0, a, { seg: 26 }); cyl(g, w * 0.1, h * 0.18, 0, h * 0.9, 0, a, { seg: 18, r2: w * 0.085 });
  });
  reg('hose_tub', 'Tub with compressed-air hose', OFF, [0.5, 0.42, 0.5], { main: '#d8642a' }, 'floor', {}, (g, w, h, d, S) => {
    const r = Math.min(w, d) / 2 - 0.01; cyl(g, r * 0.85, h * 0.86, 0, h * 0.43, 0, mat('#26282a', { rough: 0.7 }), { seg: 26, r2: r * 0.95 }); torus(g, r * 0.96, 0.017, 0, h * 0.86, 0, S('main', { rough: 0.6 }), { rot: [PI / 2, 0, 0] });
    tube(g, [[r * 0.9, h * 0.88, 0], [r * 0.3, h * 0.97, r * 0.5], [-r * 0.5, h * 0.94, r * 0.7], [-r * 0.98, h * 0.6, r * 0.45], [-r * 0.95, 0.02, r * 0.35]], 0.011, mat('#e3b81a', { rough: 0.5 }), { steps: 26 });
    cyl(g, 0.034, 0.02, r * 0.25, h * 0.93, -r * 0.1, ALU(), { axis: 'z', seg: 20 }); cyl(g, 0.029, 0.002, r * 0.25, h * 0.93, -r * 0.1 + 0.011, WHT(), { axis: 'z', seg: 20 }); rod(g, [-r * 0.2, h * 0.88, -r * 0.1], [r * 0.45, h * 0.88, -r * 0.1], 0.016, mat('#b08a46', { metal: 0.6, rough: 0.35 }));
  });

  /* ---------- boxes and bins ---------- */
  reg('tool_case', 'Toolbox', 'Boxes and bins', [0.5, 0.26, 0.27], { main: '#1f2022', accent: '#3aa04a' }, 'floor', { clear: false }, (g, w, h, d, S, p) => {
    const m = S('main', { rough: 0.6 }), a = S('accent', { rough: 0.5 }), H = h * 0.62, lid = p.clear ? mat('#dfe5e6', { rough: 0.15, opacity: 0.5 }) : m;
    soft(g, w * 0.95, H, d * 0.93, 0.018, 0, H / 2, 0, m); soft(g, w, h * 0.2, d, 0.02, 0, H + h * 0.1, 0, lid);
    if (p.clear) { box(g, w * 0.9, 0.004, d * 0.88, 0, H + 0.002, 0, mat('#b9bfc0')); for (let i = 1; i < 6; i++) box(g, 0.003, h * 0.12, d * 0.86, -w / 2 + i * w / 6, H, 0, WHT()); const r = rng(5); for (let i = 0; i < 14; i++) box(g, 0.02 + r() * 0.03, 0.012, 0.015, (r() - 0.5) * w * 0.8, H + 0.005, (r() - 0.5) * d * 0.7, [ALU(), RED(), mat('#caa55c'), DRK()][i % 4]); }
    else for (let i = 0; i < 9; i++) box(g, w * 0.08, 0.004, d * 0.8, -w * 0.42 + i * w * 0.105, h * 0.82, 0, DRK());
    [-1, 1].forEach((s) => box(g, w * 0.12, h * 0.26, 0.014, s * w * 0.3, H - h * 0.08, d / 2 - 0.006, a)); [-1, 1].forEach((s) => box(g, 0.02, h * 0.16, 0.03, s * w * 0.16, h * 0.82, 0, a)); box(g, w * 0.36, 0.022, 0.03, 0, h - 0.022, 0, a);
  });
  reg('lid_tub', 'Grey bin with lid', 'Boxes and bins', [0.52, 0.36, 0.36], { main: '#4c5a62', lid: '#9da6a9' }, 'floor', {}, (g, w, h, d, S) => {
    open(g, w * 0.94, h * 0.86, d * 0.92, 0.006, 0, 0, 0, S('main', { rough: 0.55 })); const l = S('lid', { rough: 0.5 }), y = h * 0.86;
    [-1, 1].forEach((s) => { box(g, w, h * 0.14, d * 0.2, 0, y, s * d * 0.4, l); box(g, w * 0.24, h * 0.14, d * 0.62, s * w * 0.38, y, 0, l); }); box(g, w * 0.54, 0.004, d * 0.6, 0, y - 0.05, 0, BLK());
  });
  reg('clear_bin', 'Clear plastic bin', 'Boxes and bins', [0.28, 0.42, 0.26], { main: '#e6ecec' }, 'floor', {}, (g, w, h, d, S) => { const m = S('main', { rough: 0.2, opacity: 0.42 }); open(g, w * 0.9, h - 0.02, d * 0.9, 0.004, 0, 0, 0, m); open(g, w, 0.025, d, 0.018, 0, h - 0.025, 0, m); box(g, w * 0.8, 0.02, d * 0.78, 0, 0.006, 0, mat('#8f9a9c', { opacity: 0.4 })); });

  /* ---------- electronics ---------- */
  reg('electric_motor', 'Electric motor', 'Electronics', [0.22, 0.24, 0.3], { main: '#25282c' }, 'surface', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.45, metal: 0.2 }), r = w * 0.45, y = r + 0.02; cyl(g, r * 0.88, d * 0.68, 0, y, -d * 0.04, m, { axis: 'z', seg: 24 });
    for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI; box(g, 0.005, 0.014, d * 0.62, Math.cos(a) * r * 0.93, y + Math.sin(a) * r * 0.93 - 0.007, -d * 0.04, m, { rot: [0, 0, a - PI / 2] }); }
    cyl(g, r, 0.016, 0, y, d * 0.31, m, { axis: 'z', seg: 26 }); cyl(g, r * 0.4, 0.02, 0, y, d * 0.36, m, { axis: 'z', seg: 18 }); cyl(g, 0.012, d * 0.16, 0, y, d * 0.42, ALU(), { axis: 'z', seg: 14 }); cyl(g, r * 0.98, d * 0.12, 0, y, -d * 0.43, m, { axis: 'z', seg: 24 });
    soft(g, w * 0.55, h - y - r * 0.8, d * 0.42, 0.012, 0, (h + y + r * 0.8) / 2, -d * 0.04, m); [-1, 1].forEach((s) => box(g, 0.035, 0.03, d * 0.45, s * w * 0.36, 0, -d * 0.04, m));
  });
  reg('plc_board', 'PLC training board', 'Electronics', [0.52, 0.13, 0.4], { main: '#9da2a4' }, 'surface', {}, (g, w, h, d, S) => {
    box(g, w, 0.018, d, 0, 0, 0, S('main', { rough: 0.5, metal: 0.3 })); const y = 0.018, k = BLK(), r = rng(14), gold = mat('#c9a13f', { rough: 0.35, metal: 0.6 });
    [-0.36, 0.02, 0.38].forEach((f) => box(g, w * 0.94, 0.008, 0.035, 0, y, f * d, ALU()));
    box(g, 0.17, h - y - 0.012, 0.11, 0, y + 0.006, 0.01 * d, DRK()); box(g, 0.13, 0.002, 0.06, 0, h - 0.006, 0.01 * d, mat('#50555a')); box(g, 0.11, h * 0.6, 0.1, -w * 0.32, y + 0.006, 0, k); box(g, 0.05, h * 0.62, 0.08, w * 0.27, y + 0.006, 0, WHT()); box(g, 0.05, h * 0.55, 0.08, w * 0.39, y + 0.006, 0.02, mat('#d5d6d2'));
    for (let i = 0; i < 26; i++) { const x = -w * 0.46 + i * w * 0.0368; box(g, w * 0.03, h * 0.32, 0.04, x, y + 0.006, d * 0.38, i % 5 ? mat('#5f6669') : mat('#4f9650')); cyl(g, 0.0035, 0.006, x, y + 0.006 + h * 0.34, d * 0.4, gold, { seg: 6 }); }
    [-0.34, -0.12, 0.08, 0.28].forEach((f, i) => box(g, w * 0.13, h * (0.4 + (i % 2) * 0.2), 0.07, f * w, y + 0.006, -d * 0.36, [WHT(), DRK(), k, WHT()][i]));
    for (let i = 0; i < 13; i++) { const x = (r() - 0.5) * w * 0.85, x2 = x + (r() - 0.5) * 0.18; tube(g, [[x, y + h * 0.3, d * 0.34], [x, h * 0.95 * (0.6 + r() * 0.4), d * 0.2], [x2, h * 0.7, d * 0.08], [x2, y + 0.03, -d * 0.28]], 0.0022, [k, mat('#2f62c9'), RED(), k][i % 4], { seg: 4, steps: 12 }); }
  });
  reg('hmi_stand', 'Touch panel on aluminium stand', 'Electronics', [0.42, 0.5, 0.3], { main: '#c3c7c9' }, 'surface', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.35, metal: 0.5 }), k = DRK(), P = 0.03; const prof = (a, b, c, x, y, z) => { box(g, a, b, c, x, y, z, m); };
    prof(P, P, d, -w * 0.32, 0, 0); prof(P, P, d, w * 0.32, 0, 0); prof(w * 0.64, P, P, 0, P, 0); prof(P, h * 0.7, P, 0, P * 2, 0); prof(w * 0.5, P, P, 0, h * 0.5, 0.0);
    [-1, 1].forEach((s) => box(g, 0.004, h * 0.68, 0.001, s * 0.006, P * 2, 0.0152, k));
    box(g, 0.13, 0.1, 0.08, -w * 0.1, h * 0.25, 0.055, k); for (let i = 0; i < 6; i++) box(g, 0.012, 0.004, 0.002, -w * 0.1 - 0.045 + i * 0.018, h * 0.42, 0.096, i % 2 ? mat('#59b06a') : mat('#e0c31f'));
    box(g, 0.09, 0.05, 0.05, w * 0.12, h * 0.12, 0.04, mat('#3f4649')); soft(g, 0.22, 0.15, 0.045, 0.008, 0, h - 0.078, 0.02, mat('#4a4f53', { rough: 0.5 })); box(g, 0.165, 0.1, 0.001, 0, h - 0.122, 0.0435, mat('#8fa3a8', { rough: 0.15 }));
    tube(g, [[-w * 0.1, h * 0.25, 0.08], [-w * 0.3, 0.05, 0.12], [-w * 0.1, 0.01, d * 0.45], [w * 0.2, 0.012, d * 0.48], [w * 0.45, 0.012, d * 0.2]], 0.005, WHT());
  });
  reg('monitor_arm', 'Two monitors on a desk arm', 'Computers', [1.15, 0.62, 0.3], { main: '#8f959b' }, 'surface', {}, (g, w, h, d, S) => {
    const k = BLK(), m = S('main', { rough: 0.4, metal: 0.3 }), z = d / 2 - 0.05, y = h * 0.52; cyl(g, 0.018, h * 0.62, 0, h * 0.31, -d * 0.25, k); box(g, 0.1, 0.02, 0.09, 0, 0, -d * 0.25, k);
    [-1, 1].forEach((s) => { rod(g, [0, y, -d * 0.25], [s * w * 0.13, y, -d * 0.36], 0.016, k); rod(g, [s * w * 0.13, y, -d * 0.36], [s * w * 0.26, y, z - 0.05], 0.014, k); box(g, 0.11, 0.11, 0.012, s * w * 0.26, y - 0.055, z - 0.032, k); });
    [[-1, m, 0.6, 0.35], [1, k, 0.52, 0.31]].forEach(([s, c, W, H]) => { const x = s * w * 0.255, yb = s < 0 ? h - H : y - H / 2; W = Math.min(W, w * 0.49); box(g, W, H, 0.026, x, yb, z - 0.012, c); box(g, W - 0.02, H - 0.03, 0.002, x, yb + 0.016, z + 0.0015, mat('#0c0d10', { rough: 0.22 })); });
    box(g, 0.07, 0.035, 0.035, -w * 0.255, h - 0.035, z + 0.01, k); // webcam
    [[0.02, 0.16], [-0.12, 0.2], [0.14, 0.14]].forEach(([x, q]) => tube(g, [[x * 2, y - 0.04, z - 0.06], [x, y - q, -d * 0.3], [x * 0.3, 0.02, -d * 0.42]], 0.004, k));
  });
  reg('leaning_screen', 'Screen leaning on something', 'Computers', [0.6, 0.4, 0.16], { main: '#17181b' }, 'floor', { back: false }, (g, w, h, d, S, p) => {
    const t = 0.035, a = Math.asin(Math.min(0.9, (d - t) / h)), s = sub(g, 0, 0.002, d / 2 - t / 2, -a), H = h / Math.cos(a) - Math.sin(a) * t, m = S('main', { rough: 0.5 });
    box(s, w, H, t * 0.6, 0, 0, 0, m); if (!p.back) { box(s, w - 0.03, H - 0.04, 0.003, 0, 0.022, t * 0.3, mat('#0c0d10', { rough: 0.2 })); return; }
    soft(s, w * 0.72, H * 0.62, t * 0.8, 0.012, 0, H * 0.48, t * 0.25, m); box(s, 0.12, 0.08, 0.001, w * 0.16, H * 0.5, t * 0.66, mat('#c9cbc7')); [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, y]) => cyl(s, 0.006, 0.004, x * 0.05, H * 0.45 + y * 0.05, t * 0.66, ALU(), { axis: 'z', seg: 8 })); for (let i = 0; i < 12; i++) box(s, w * 0.4, 0.003, 0.001, 0, H * 0.68 + i * 0.008, t * 0.655, DRK());
  });
  reg('open_pc', 'Opened office PC', 'Computers', [0.32, 0.12, 0.36], { main: '#2a2c2f' }, 'surface', {}, (g, w, h, d, S) => {
    open(g, w, h * 0.8, d, 0.004, 0, 0, 0, S('main', { rough: 0.5 })); box(g, w * 0.9, h * 0.3, d * 0.9, 0, 0.005, 0, mat('#53585b', { metal: 0.3 })); box(g, w * 0.5, h * 0.42, d * 0.4, w * 0.18, h * 0.3, -d * 0.2, ALU());
    [-1, 1].forEach((s) => box(g, w * 0.07, 0.02, d * 0.42, s * w * 0.2, h - 0.02, d * 0.14, mat('#2f62c9', { rough: 0.45 }))); [-1, 1].forEach((s) => box(g, w * 0.46, 0.02, d * 0.07, 0, h - 0.02, d * (0.14 + s * 0.18), mat('#2f62c9', { rough: 0.45 })));
    [RED(), BLK(), mat('#e0c31f')].forEach((c, i) => tube(g, [[-w * 0.3, h * 0.4, -d * 0.3 + i * 0.02], [-w * 0.35, h * 0.95, 0], [-w * 0.1, h * 0.5, d * 0.3 - i * 0.03]], 0.0035, c));
  });
  reg('camera_tripod', '360 camera on a small tripod', 'Electronics', [0.16, 0.42, 0.16], { main: '#1d1f22' }, 'surface', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.5 }), k = h * 0.36; [0, 1, 2].forEach((i) => { const a = i * 2 * PI / 3 + 0.5; rod(g, [0, k, 0], [Math.cos(a) * w * 0.46, 0.008, Math.sin(a) * d * 0.46], 0.008, m); }); cyl(g, 0.013, h * 0.35, 0, k + h * 0.12, 0, m);
    soft(g, 0.045, h * 0.32, 0.03, 0.012, 0, h - h * 0.165, 0, m); cyl(g, 0.014, 0.012, 0, h - 0.03, 0.017, mat('#33383d', { rough: 0.08 }), { axis: 'z', seg: 18 }); box(g, 0.024, 0.032, 0.001, 0, h - 0.09, 0.0155, mat('#0c0d10', { rough: 0.1 }));
  });

  /* ---------- small things ---------- */
  reg('lattice_lamp', 'Blue 3D-printed lamp', 'Small items', [0.22, 0.36, 0.2], { main: '#4fa9d8' }, 'surface', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.5 }), R = w * 0.47; for (let i = 0; i <= 12; i++) { const a = PI * (0.05 + 0.9 * i / 12); if (i < 12) { const b = PI * (0.05 + 0.9 * (i + 1) / 12); [0.007, 0.045].forEach((y) => rod(g, [Math.cos(a) * R, y, Math.sin(a) * R * 0.6 - d * 0.1], [Math.cos(b) * R, y, Math.sin(b) * R * 0.6 - d * 0.1], 0.006, m, 6)); } rod(g, [Math.cos(a) * R, 0.007, Math.sin(a) * R * 0.6 - d * 0.1], [Math.cos(a) * R, 0.045, Math.sin(a) * R * 0.6 - d * 0.1], 0.004, m, 5); }
    box(g, 0.05, h * 0.3, 0.03, 0, 0, d * 0.16, m); cyl(g, 0.03, h * 0.72, 0, h * 0.64, d * 0.16, mat('#2d6f95', { rough: 0.7 }), { seg: 20 });
    for (let i = 0; i < 19; i++) cyl(g, 0.034, h * 0.018, 0, h * 0.29 + i * h * 0.0385, d * 0.16, m, { seg: 20 });
  });
  reg('glass_tubes', 'Glass U-tubes', 'Small items', [0.16, 0.08, 0.42], { main: '#e3eaec' }, 'surface', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.05, opacity: 0.4 }); [-0.3, 0, 0.3].forEach((x) => cyl(g, 0.01, d * 0.72, x * w, 0.014, d * 0.1, m, { axis: 'z', seg: 12 })); box(g, w * 0.8, 0.03, 0.02, 0, 0, -d * 0.26, BLK()); [-0.3, 0.3].forEach((x) => cyl(g, 0.012, 0.03, x * w, 0.016, -d * 0.32, RED(), { axis: 'z', seg: 12 })); sphere(g, h * 0.45, 0, h * 0.46, -d * 0.4, m); torus(g, w * 0.3, 0.01, 0, 0.014, d * 0.44, m, { rot: [PI / 2, 0, 0] });
  });
  reg('book_stack', 'Stack of books and papers', 'Small items', [0.24, 0.24, 0.28], { main: '#e8e5da' }, 'surface', { n: 9 }, (g, w, h, d, S, p) => {
    const n = Math.max(1, Math.min(24, Math.round(p.n) || 9)), r = rng(23), c = [S('main'), mat('#c9d3d8'), mat('#d6c9a8'), mat('#7d8c99'), PAPER(), mat('#a85e4a'), PAPER()], t = h / n; for (let i = 0; i < n; i++) box(g, w * (0.82 + r() * 0.12), t * 0.94, d * (0.84 + r() * 0.1), (r() - 0.5) * w * 0.05, i * t, (r() - 0.5) * d * 0.05, c[Math.floor(r() * c.length)], { rot: [0, (r() - 0.5) * 0.12, 0] });
  });
  reg('blue_books', 'Blue picture books on a stand', 'Small items', [0.46, 0.3, 0.26], { main: '#dfe8ec' }, 'surface', {}, (g, w, h, d, S) => {
    const a = -0.6, art = (c, W, H) => { const b = c.createLinearGradient(0, 0, 0, H); b.addColorStop(0, '#2f9fd6'); b.addColorStop(1, '#1b5f9f'); c.fillStyle = b; c.fillRect(0, 0, W, H); const r = rng(6); for (let i = 0; i < 26; i++) { c.fillStyle = ['#f3d23b', '#ffffff', '#f08b2c', '#8fd0ef'][i % 4]; c.beginPath(); c.arc(r() * W, H * (0.35 + r() * 0.6), 6 + r() * 16, 0, 7); c.fill(); } c.fillStyle = '#f6d63c'; for (let i = 0; i < 6; i++) c.fillRect(W * (0.12 + i * 0.13), H * 0.1 + (i % 2) * 6, W * 0.09, H * 0.13); };
    box(g, w, 0.005, d, 0, 0, 0, S('main', { rough: 0.1, opacity: 0.4 })); [-0.25, 0.25].forEach((k) => { const s = sub(g, k * w, 0.012, d * 0.32, a); box(s, w * 0.46, h * 1.1, 0.012, 0, 0, 0, mat('#e8e6dd')); decal(s, w * 0.46, h * 1.1, 0, h * 0.55, 0.0066, 'office:bluebook', art, { px: 256, rough: 0.35 }); });
    box(g, w, 0.004, h * 0.92, 0, h * 0.4, -d * 0.06, S('main', { rough: 0.1, opacity: 0.4 }), { rot: [PI / 2 + a, 0, 0] });
  });
  reg('glass_teapot', 'Glass teapot', 'Small items', [0.2, 0.15, 0.15], { main: '#dfe8ea' }, 'surface', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.05, opacity: 0.35 }), r = d * 0.45; sphere(g, r, 0, h * 0.42, 0, m, { scale: [1, h * 0.42 / r, 1] }); cyl(g, r * 0.62, h * 0.12, 0, h * 0.8, 0, m, { seg: 18 }); cyl(g, r * 0.66, h * 0.12, 0, h * 0.93, 0, mat('#c9a36a', { rough: 0.7 }), { seg: 18 }); tube(g, [[r * 0.8, h * 0.66, 0], [w * 0.55, h * 0.62, 0], [w * 0.52, h * 0.28, 0], [r * 0.85, h * 0.25, 0]], 0.006, m); rod(g, [-r * 0.85, h * 0.35, 0], [-w * 0.5, h * 0.72, 0], 0.009, m);
  });
  reg('piggy_bank', 'Pink piggy bank', 'Small items', [0.2, 0.13, 0.12], { main: '#d9a9a4' }, 'surface', {}, (g, w, h, d, S) => {
    const m = S('main', { rough: 0.4 }); sphere(g, d / 2, -w * 0.05, h * 0.55, 0, m, { scale: [w * 0.42 / (d / 2), h * 0.42 / (d / 2), 1] }); sphere(g, d * 0.33, w * 0.26, h * 0.62, 0, m); cyl(g, 0.018, 0.025, w * 0.45, h * 0.58, 0, m, { axis: 'x', seg: 14 }); [-1, 1].forEach((s) => { sphere(g, 0.016, w * 0.24, h * 0.92, s * d * 0.2, m, { scale: [0.6, 1, 1] }); [-0.22, 0.12].forEach((x) => cyl(g, 0.014, h * 0.25, x * w, h * 0.125, s * d * 0.25, m, { seg: 10 })); sphere(g, 0.005, w * 0.4, h * 0.72, s * d * 0.12, BLK()); });
  });
  reg('flower_pot', 'Pink flower in a pot', 'Small items', [0.08, 0.16, 0.08], { main: '#d99ab0' }, 'surface', {}, (g, w, h, d, S) => { const m = S('main', { rough: 0.6 }); cyl(g, w * 0.3, h * 0.35, 0, h * 0.175, 0, m, { seg: 14, r2: w * 0.42 }); rod(g, [0, h * 0.3, 0], [0, h * 0.8, 0], 0.003, mat('#3f7a35')); [[0, 0.88, 0], [-0.25, 0.72, 0.1], [0.26, 0.74, -0.08], [0.05, 0.66, 0.26]].forEach(([x, y, z]) => sphere(g, w * 0.2, x * w, y * h, z * d, mat('#d8527f', { rough: 0.8 }))); });
  reg('clogs', 'Black clogs', 'Small items', [0.24, 0.11, 0.28], { main: '#1c1d20' }, 'floor', {}, (g, w, h, d, S) => { const m = S('main', { rough: 0.85 }); [-1, 1].forEach((s) => { const x = s * w * 0.26; soft(g, w * 0.44, h * 0.32, d, 0.015, x, h * 0.16, 0, m); soft(g, w * 0.44, h * 0.8, d * 0.52, 0.04, x, h * 0.45, d * 0.2, m); tube(g, [[x - w * 0.2, h * 0.5, 0], [x - w * 0.14, h * 0.75, -d * 0.4], [x + w * 0.14, h * 0.75, -d * 0.4], [x + w * 0.2, h * 0.5, 0]], 0.008, m); }); });
  reg('umbrella', 'Black umbrella', 'Small items', [0.12, 0.92, 0.12], { main: '#17181b' }, 'floor', {}, (g, w, h, d, S) => { const m = S('main', { rough: 0.85 }); cyl(g, 0.012, h * 0.7, 0, h * 0.4, 0, m, { seg: 12, r2: w * 0.36 }); rod(g, [0, 0, 0], [0, h * 0.88, 0], 0.006, DRK()); tube(g, [[0, h * 0.86, 0], [0, h * 0.97, 0], [w * 0.22, h * 0.99, 0], [w * 0.4, h * 0.93, 0]], 0.01, DRK()); });
  reg('leaning_plank', 'Leaning wooden plank', 'Workshop', [0.22, 1.75, 0.2], { main: '#dbc39a' }, 'floor', { side: 0 }, (g, w, h, d, S, p) => { // side: leans along the wall instead of against it
    const t = Math.min(0.02, d * 0.4), m = S('main', { rough: 0.7, tex: 'wood' }), W = p.side ? p.board || 0.07 : w, reach = p.side ? w - W : d - t, a = Math.asin(Math.min(0.9, reach / h)), L = h / Math.cos(a) * 0.985;
    const s = p.side ? sub(g, (p.side > 0 ? -1 : 1) * reach / 2, 0.004, 0, 0, 0, -Math.sign(p.side) * a) : sub(g, 0, 0.004, d / 2 - t, -a); box(sub(s, 0, L / 2, 0, 0, 0, PI / 2), L, W, t, 0, -W / 2, 0, m); // grain along the plank
  });
})();
