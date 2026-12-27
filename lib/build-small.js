/* Wall boards, signs, boxes, small items and workshop odds and ends. */
(function () {
  const RE = window.RE, K = RE.kit;
  const { box, cyl, rod, tube, decal, mat, slot } = K;
  const PI = Math.PI;
  const WALL = 'Wall boards', SAFE = 'Safety and signs', BINS = 'Boxes and bins', SMALL = 'Small items', SHOP = 'Workshop';

  // fn(g, w, h, d, item, props)
  function reg(type, label, category, size, colors, mount, props, fn) {
    RE.catalog[type] = { label, category, size: { w: size[0], h: size[1], d: size[2] }, colors, mount, props: props || {} };
    RE.builders[type] = function (item) {
      const g = new THREE.Group(), s = item.size;
      fn(g, s.w, s.h, s.d, item, Object.assign({}, props, item.props));
      return g;
    };
  }

  // ---------- local helpers ----------
  function rng(seed) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
  const cap = (v, a, b) => Math.max(a, Math.min(b, v));
  const count = (v, def, max) => cap(Math.round(+v || def), 1, max);

  function put(parent, geom, m, x, y, z, sx, sy, sz, rot) {
    const me = new THREE.Mesh(geom, m);
    me.position.set(x, y, z);
    me.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
    if (rot) me.rotation.set(rot[0], rot[1], rot[2]);
    parent.add(me);
    return me;
  }
  // low-poly ring (XY plane) and ball
  function ring(p, R, r, x, y, z, m, rot, seg) {
    seg = seg || 14;
    const k = (r / R).toFixed(2);
    return put(p, K.geo('sm_ring' + k + '_' + seg, () => new THREE.TorusGeometry(1, +k, 5, seg)), m, x, y, z, R, R, R, rot);
  }
  function ball(p, rx, ry, rz, x, y, z, m, rot) {
    return put(p, K.geo('sm_ball', () => new THREE.SphereGeometry(1, 12, 8)), m, x, y, z, rx, ry, rz, rot);
  }
  // elliptical cylinder: y = centre
  function ecyl(p, rx, rz, len, x, y, z, m, o) { const me = cyl(p, rx, len, x, y, z, m, o); me.scale.z = rz; return me; }
  // truncated pyramid, y = bottom
  function frust(p, w0, d0, w1, d1, h, x, y, z, m, rot) {
    const g = new THREE.BoxGeometry(1, 1, 1), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const up = a.getY(i) > 0;
      a.setXYZ(i, a.getX(i) * (up ? w1 : w0), a.getY(i) * h, a.getZ(i) * (up ? d1 : d0));
    }
    g.computeVertexNormals();
    return put(p, g, m, x, y + h / 2, z, 1, 1, 1, rot);
  }
  // open-topped box, y = bottom
  function tray(p, w, h, d, t, x, y, z, m) {
    box(p, w, t, d, x, y, z, m);
    box(p, w, h - t, t, x, y + t, z + d / 2 - t / 2, m);
    box(p, w, h - t, t, x, y + t, z - d / 2 + t / 2, m);
    box(p, t, h - t, d - 2 * t, x - w / 2 + t / 2, y + t, z, m);
    box(p, t, h - t, d - 2 * t, x + w / 2 - t / 2, y + t, z, m);
  }
  // path with rounded corners: pts [[x, y, r], ...]
  function trace(path, pts) {
    const n = pts.length;
    pts.forEach((c, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], r = c[2] || 0;
      const la = Math.hypot(a[0] - c[0], a[1] - c[1]) || 1, lb = Math.hypot(b[0] - c[0], b[1] - c[1]) || 1;
      const ra = Math.min(r, la / 2), rb = Math.min(r, lb / 2);
      const x0 = c[0] + (a[0] - c[0]) * ra / la, y0 = c[1] + (a[1] - c[1]) * ra / la;
      const x1 = c[0] + (b[0] - c[0]) * rb / lb, y1 = c[1] + (b[1] - c[1]) * rb / lb;
      if (i) path.lineTo(x0, y0); else path.moveTo(x0, y0);
      if (r) {
        const q = 0.55; // near-circular corner
        path.bezierCurveTo(x0 + (c[0] - x0) * q, y0 + (c[1] - y0) * q, x1 + (c[0] - x1) * q, y1 + (c[1] - y1) * q, x1, y1);
      }
    });
    path.closePath();
    return path;
  }
  function plate(p, pts, holes, depth, x, y, z, m, seg) { // extruded along +Z, z = back face
    const s = trace(new THREE.Shape(), pts);
    (holes || []).forEach((h) => s.holes.push(trace(new THREE.Path(), h)));
    return put(p, new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: seg || 5 }), m, x, y, z);
  }
  // box with rounded corners seen from the front; y = bottom
  function rbox(p, w, h, d, r, x, y, z, m) {
    return plate(p, [[-w / 2, 0, r], [w / 2, 0, r], [w / 2, h, r], [-w / 2, h, r]], null, d, x, y, z - d / 2, m, 3);
  }
  // text for canvas drawings
  function txt(c, s, x, y, px, col, o) {
    o = o || {};
    c.fillStyle = col; c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
    c.font = (o.w || 'bold') + ' ' + Math.max(1, Math.round(px)) + 'px Arial, sans-serif';
    if (o.max) c.fillText(s, x, y, o.max); else c.fillText(s, x, y);
  }
  function print(p, name, w, h, x, y, z, draw, o) { // y = centre; texture key follows the aspect ratio
    return decal(p, w, h, x, y, z, 'sm:' + name + ':' + Math.round((w / h) * 40), draw, o);
  }
  // colour depends on a prop unless the user picked another main colour
  function kindMat(item, def, o) {
    const base = RE.catalog[item.type].colors.main, c = item.colors && item.colors.main;
    const own = c && c.toLowerCase() !== base.toLowerCase();
    return slot(Object.assign({}, item, { colors: { main: own ? c : def } }), 'main', o);
  }

  const M = {
    white: () => mat('#ecebe6', { rough: 0.6 }), black: () => mat('#18191b', { rough: 0.55 }),
    steel: () => mat('#b4b9be', { rough: 0.35, metal: 0.25 }), dark: () => mat('#2c2e32', { rough: 0.6 }),
    red: () => mat('#d4271e', { rough: 0.5 }), yellow: () => mat('#f0be10', { rough: 0.5 }),
    orange: () => mat('#ee6a22', { rough: 0.5 }), blue: () => mat('#2a57b8', { rough: 0.5 }),
    green: () => mat('#2f9a48', { rough: 0.5 }), teal: () => mat('#127983', { rough: 0.5 }),
    wood: () => mat('#c79c66', { rough: 0.75 }), tan: () => mat('#a18a74', { rough: 0.9 }),
    kraft: () => mat('#b98f63', { rough: 0.9 }), clear: () => mat('#dfe8ee', { rough: 0.1, opacity: 0.3 }),
  };

  // ================= WALL BOARDS =================
  const PW = 6.72, PH = 1.12;

  function skadisTex() { // 40 x 40 mm tile, two staggered 5 x 15 mm slots
    return K.canvasTex('sm_skadis', 128, 128, (c) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128);
      [[32, 32], [96, 96]].forEach(([x, y]) => {
        c.lineCap = 'round';
        c.strokeStyle = '#ffffff'; c.lineWidth = 20; c.beginPath(); c.moveTo(x, y - 16); c.lineTo(x, y + 16); c.stroke();
        c.strokeStyle = '#3a3a3a'; c.lineWidth = 16; c.beginPath(); c.moveTo(x, y - 16); c.lineTo(x, y + 16); c.stroke();
      });
    }, true);
  }

  reg('pegboard', 'Tool pegboard', WALL, [PW, PH, 0.10], { main: '#232326' }, 'wall', { tools: true }, (g, w, h, d, item, p) => {
    const cols = Math.max(1, Math.round(w / 0.56)), rows = Math.max(1, Math.round(h / 0.56));
    const pw = w / cols, ph = h / rows, zb = -d / 2 + 0.015, zf = zb + 0.005;
    const board = slot(item, 'main', { map: skadisTex(), rough: 0.75 });
    const back = slot(item, 'main', { rough: 0.8 });
    const wht = M.white(), light = mat('#a9a9a5', { rough: 0.9 });
    const front = new THREE.PlaneGeometry(pw - 0.002, ph - 0.002), uv = front.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * pw / 0.04, uv.getY(i) * ph / 0.04);
    const flat = K.geo('plane', () => new THREE.PlaneGeometry(1, 1));
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const x = -w / 2 + pw * (c + 0.5), y = ph * r;
      box(g, pw - 0.002, ph - 0.002, 0.0035, x, y + 0.001, zb + 0.00175, back);
      put(g, front, board, x, y + ph / 2, zf);
      // light slots along the panel edges, where the white wall shows through
      const n = Math.floor(pw / 0.04);
      for (let i = 0; i < n; i++) {
        const sx = x - pw / 2 + (i + 0.5) * pw / n;
        put(g, flat, light, sx, y + ph - 0.017, zf + 0.0006, 0.0045, 0.014, 1);
        if (r === rows - 1 && r > 0) put(g, flat, light, sx, y + 0.017, zf + 0.0006, 0.0045, 0.014, 1);
      }
      box(g, 0.011, 0.011, 0.003, x - pw / 2 + 0.02, y + ph - 0.045, zf + 0.0015, wht);
    }
    // spacers to the wall
    [0.06, 0.5, 0.94].forEach((f) => [0.05, 0.95].forEach((v) => box(g, 0.03, 0.03, 0.015, (f - 0.5) * w, v * h - 0.015, -d / 2 + 0.0075, back)));
    if (p.tools === false) return;

    // ---- tools: x in metres from the left edge and v above the bottom edge of the 6.72 x 1.12 original ----
    const X = (x) => -w / 2 + (x * w) / PW, Y = (v) => (v * h) / PH;
    const stl = M.steel(), blk = M.black(), red = M.red(), yel = M.yellow(), org = M.orange(), blu = M.blue(), grn = M.green(), teal = M.teal(), wood = M.wood(), tan = M.tan();
    // centred box, dx/dy = offset from the tool anchor, z = centre in front of the board
    let ax = 0, ay = 0;
    const at = (x, v) => { ax = X(x); ay = Y(v); };
    const b = (bw, bh, bd, dx, dy, z, m, rz) => box(g, bw, bh, bd, ax + dx, ay + dy - bh / 2, zf + z, m, rz ? { rot: [0, 0, rz] } : null);
    const hook = (x, v) => { at(x, v); b(0.009, 0.026, 0.005, 0, 0, 0.0025, wht); b(0.007, 0.007, 0.04, 0, -0.008, 0.024, wht); };
    const shelf = (x, v, sw) => { at(x, v); b(sw, 0.016, 0.03, 0, 0, 0.015, wht); };

    const clamp = (x, v, L, hc, slide) => {
      at(x, v); b(0.013, L, 0.007, 0, -L / 2, 0.03, stl); b(0.017, 0.022, 0.055, 0, -0.012, 0.03, blk);
      b(0.02, 0.03, 0.06, 0, -L * slide, 0.032, blk); b(0.024, 0.085, 0.024, 0.004, -L * slide - 0.06, 0.055, hc);
    };
    clamp(0.045, 1.04, 0.30, red, 0.35); clamp(0.105, 1.05, 0.34, red, 0.3); clamp(0.175, 1.05, 0.30, red, 0.3); clamp(0.26, 1.05, 0.34, blk, 0.12); clamp(0.43, 1.06, 0.36, blk, 0.1);
    clamp(0.045, 0.62, 0.42, blk, 0.75); clamp(0.13, 0.62, 0.2, red, 0.3); clamp(0.19, 0.62, 0.2, red, 0.3); clamp(0.275, 0.62, 0.34, org, 0.2);
    clamp(0.61, 1.08, 0.62, blk, 0.08);
    [[0.34, 0.60], [0.40, 0.56], [0.47, 0.60], [0.36, 0.42]].forEach(([x, v]) => { // spring clamps
      at(x, v); b(0.016, 0.075, 0.02, -0.014, 0, 0.02, blk, 0.3); b(0.016, 0.075, 0.02, 0.014, 0, 0.02, blk, -0.3); b(0.026, 0.022, 0.024, 0, 0.03, 0.02, red);
    });
    ring(g, 0.03, 0.009, X(0.34), Y(0.29), zf + 0.02, red); // round clamp
    at(0.49, 0.2); b(0.11, 0.15, 0.012, 0, 0, 0.01, tan); b(0.008, 0.26, 0.012, -0.05, -0.03, 0.03, blu); b(0.008, 0.26, 0.012, 0.05, -0.03, 0.03, blu); b(0.108, 0.01, 0.012, 0, 0.1, 0.03, blu);
    b(0.03, 0.02, 0.012, 0.07, -0.16, 0.03, blu, -0.3);
    at(0.7, 0.04); b(0.24, 0.012, 0.02, 0, 0, 0.02, red); // hacksaw at the bottom edge
    at(0.80, 1.02); b(0.085, 0.03, 0.035, 0, 0, 0.018, wht); b(0.02, 0.03, 0.03, -0.03, 0.02, 0.018, wht); b(0.02, 0.03, 0.03, 0.03, 0.02, 0.018, wht);
    // hammer
    at(1.0, 1.02); b(0.10, 0.028, 0.028, 0.005, 0, 0.032, stl); b(0.05, 0.016, 0.02, -0.06, -0.008, 0.032, stl, 0.35); b(0.02, 0.24, 0.014, 0.01, -0.13, 0.032, stl); b(0.03, 0.13, 0.022, 0.012, -0.30, 0.032, wood);
    hook(0.985, 0.985);
    // blue T-handle keys and hex key set
    shelf(0.905, 0.40, 0.09); at(0.905, 0.43); b(0.075, 0.02, 0.02, 0, 0, 0.03, blu); b(0.005, 0.15, 0.005, -0.012, -0.07, 0.03, stl); b(0.005, 0.11, 0.005, 0.014, -0.05, 0.03, stl);
    const hexset = (x, v, n, L) => {
      for (let i = 0; i < n; i++) { at(x + i * 0.026, v); const l = L * (0.55 + 0.45 * i / (n - 1)); b(0.006, l, 0.006, 0, l / 2 - 0.05, 0.03, stl); b(0.035, 0.014, 0.014, -0.006, l - 0.05, 0.03, stl, 0.25); }
    };
    hexset(1.30, 0.56, 8, 0.27); at(1.39, 0.545); b(0.22, 0.04, 0.05, 0, 0, 0.026, wht); b(0.13, 0.02, 0.003, 0, 0.006, 0.053, red); b(0.24, 0.01, 0.055, 0, -0.03, 0.028, wht);
    // stapler
    at(1.40, 0.36); b(0.03, 0.15, 0.022, -0.035, 0, 0.02, stl, 0.12); b(0.13, 0.018, 0.02, 0.01, -0.05, 0.02, stl); b(0.1, 0.014, 0.018, 0.045, -0.01, 0.02, stl, 0.8); shelf(1.40, 0.285, 0.11);
    // hooks and U holders
    [[1.785, 0.77], [1.90, 0.77]].forEach((q) => hook(q[0], q[1]));
    [0.42, 0.27, 0.12].forEach((v) => { at(1.77, v); b(0.055, 0.016, 0.045, 0, -0.022, 0.024, wht); b(0.014, 0.05, 0.045, -0.021, 0.005, 0.024, wht); b(0.014, 0.05, 0.045, 0.021, 0.005, 0.024, wht); });
    // cordless drill
    at(2.10, 0.78); b(0.13, 0.055, 0.052, -0.005, 0, 0.035, teal); b(0.045, 0.038, 0.038, -0.09, 0, 0.035, blk); b(0.03, 0.05, 0.045, 0.07, 0, 0.035, blk); b(0.036, 0.11, 0.036, 0.035, -0.07, 0.035, teal, 0.12); b(0.085, 0.05, 0.06, 0.03, -0.15, 0.035, blk); b(0.08, 0.012, 0.055, 0.03, -0.125, 0.035, wht);
    // angle grinder on a shelf
    shelf(2.0, 0.425, 0.19); at(2.02, 0.475); b(0.15, 0.055, 0.055, 0.0, 0, 0.035, teal); b(0.055, 0.07, 0.06, -0.085, -0.005, 0.035, teal); b(0.13, 0.045, 0.05, 0.13, 0.0, 0.035, blk, -0.15); b(0.012, 0.09, 0.07, -0.12, -0.01, 0.04, stl);
    // charger
    at(1.985, 0.17); b(0.17, 0.13, 0.055, 0, 0, 0.03, blk); b(0.17, 0.02, 0.05, 0, 0.075, 0.028, wht); b(0.1, 0.02, 0.003, 0, 0.02, 0.059, teal); b(0.05, 0.03, 0.003, 0.04, -0.025, 0.059, wht);
    tube(g, [[X(2.07), Y(0.12), zf + 0.03], [X(2.1), Y(0.04), zf + 0.03], [X(2.13), Y(0.0), zf + 0.02]], 0.0035, blk, { steps: 5, seg: 4 });
    at(2.225, 0.05); b(0.13, 0.035, 0.05, 0, 0, 0.03, grn); // green tray at the bottom edge
    // caulking gun
    at(2.30, 0.62); b(0.012, 0.20, 0.012, -0.005, -0.03, 0.035, stl); b(0.05, 0.012, 0.012, 0.015, 0.07, 0.035, stl, 0.2); b(0.07, 0.03, 0.04, 0, -0.15, 0.035, red); b(0.1, 0.02, 0.02, -0.055, -0.14, 0.035, red, 0.2); b(0.09, 0.018, 0.018, -0.045, -0.19, 0.035, red, 0.8);
    cyl(g, 0.026, 0.24, X(2.30) + 0.012, Y(0.62) - 0.31, zf + 0.035, blk, { seg: 10 }); b(0.03, 0.09, 0.002, 0.012, -0.32, 0.062, red); b(0.012, 0.09, 0.012, 0.012, -0.47, 0.035, red);
    // drill-bit pouch
    at(2.43, 0.10); b(0.13, 0.16, 0.03, 0, 0, 0.02, stl); [-0.045, -0.015, 0.015, 0.045].forEach((x, i) => b(0.012, 0.09, 0.012, x, 0.09 + i * 0.008, 0.02, blk));
    // set squares
    const tri = (x, v, W, H, m, flip) => {
      const s = flip ? -1 : 1, o = [[0, 0], [s * W, 0], [0, H]], k = [[s * W * 0.16, H * 0.14], [s * W * 0.55, H * 0.14], [s * W * 0.16, H * 0.55]];
      if (flip) { o.reverse(); k.reverse(); }
      plate(g, o, [k], 0.006, X(x), Y(v), zf + 0.012, m, 1);
    };
    at(2.39, 0.945); b(0.21, 0.018, 0.018, 0, 0, 0.02, blk);
    plate(g, [[-0.1, 0], [0.1, 0], [0, 0.115]], [[[-0.055, 0.02], [0.055, 0.02], [0, 0.085]]], 0.006, X(2.39), Y(0.95), zf + 0.012, blk, 1);
    shelf(2.39, 1.10, 0.16); tri(2.275, 0.65, 0.13, 0.09, M.dark());
    const L = (x, v, W, H, tw, th, m, z) => { at(x, v); b(W, th, 0.005, -W / 2, -th / 2, z, m); b(tw, H - th, 0.005, -tw / 2, -th - (H - th) / 2, z, m); };
    L(2.565, 0.915, 0.155, 0.32, 0.034, 0.03, stl, 0.012); L(2.515, 0.86, 0.06, 0.26, 0.036, 0.02, yel, 0.02); L(2.465, 0.82, 0.13, 0.26, 0.036, 0.03, M.dark(), 0.014);
    // big yellow framing square, hung over hooks
    L(2.855, 1.095, 0.33, 0.83, 0.036, 0.042, yel, 0.02); [2.60, 2.70, 2.82].forEach((x) => hook(x, 1.075));
    // long aluminium ruler
    at(2.955, 0.555); b(0.066, 1.02, 0.012, 0, 0, 0.016, mat('#d3d6d9', { rough: 0.35, metal: 0.15 })); b(0.005, 0.98, 0.002, -0.028, 0, 0.023, blk);
    [0.10, 0.04, -0.02, -0.08].forEach((y) => cyl(g, 0.02, 0.003, ax + 0.004, ay + y * 1.3 + 0.05, zf + 0.0235, blu, { axis: 'z', seg: 8 }));
    [2.885, 3.03].forEach((x) => cyl(g, 0.021, 0.11, X(x), Y(0.10), zf + 0.022, wht, { seg: 8 }));
    // sealant tube
    at(3.16, 0.70); b(0.045, 0.17, 0.035, 0, 0, 0.02, wht); b(0.046, 0.06, 0.036, 0, -0.05, 0.02, org); b(0.014, 0.05, 0.014, 0, 0.11, 0.02, org);
    // two long hex-key racks
    [[3.27, 4], [3.42, 5]].forEach(([x, n]) => {
      at(x + 0.03, 0.75); b(0.12, 0.022, 0.03, 0, 0, 0.018, blk);
      for (let i = 0; i < n; i++) b(0.006, 0.15 + i * 0.022, 0.006, -0.045 + i * 0.026, -0.06 - i * 0.01, 0.035, i === n - 1 ? stl : blk);
      b(0.05, 0.007, 0.007, 0.055, 0.075, 0.035, blk, 0.25);
    });
    // files and chisels in a black rack
    at(3.14, 0.38); b(0.18, 0.016, 0.04, 0, 0, 0.022, blk);
    [[-0.07, wood], [-0.035, wood], [0, wood], [0.035, org], [0.07, wood]].forEach(([x, m], i) => { b(0.022, 0.095, 0.02, x, 0.045, 0.026, m); b(0.014, 0.13 + (i % 3) * 0.04, 0.006, x, -0.08 - (i % 3) * 0.02, 0.026, i % 2 ? stl : blk); });
    // blue screwdrivers on a small shelf
    shelf(3.53, 0.46, 0.09); [3.51, 3.545].forEach((x) => { at(x, 0.50); b(0.013, 0.08, 0.013, 0, 0, 0.016, blu); b(0.004, 0.07, 0.004, 0, -0.07, 0.016, stl); });
    // glue gun
    at(3.34, 0.27); b(0.12, 0.036, 0.03, 0.02, 0.055, 0.025, stl, 0.5); b(0.03, 0.12, 0.026, -0.01, -0.02, 0.025, stl, -0.45); b(0.05, 0.014, 0.014, 0.085, 0.09, 0.025, stl, 0.5);
    // cutters with red and orange handles in white clips
    [[3.41, red], [3.46, red], [3.51, org], [3.56, red], [3.63, org], [3.68, org], [3.75, red]].forEach(([x, m], i) => {
      at(x, 0.19 - (i % 2) * 0.02); b(0.018, 0.12, 0.018, -0.008, -0.02, 0.03, m, 0.08); b(0.018, 0.11, 0.018, 0.012, -0.02, 0.03, i % 3 ? m : blk, -0.12); b(0.016, 0.06, 0.012, 0, 0.065, 0.03, stl);
    });
    [3.44, 3.57, 3.72].forEach((x) => { at(x, 0.155); b(0.05, 0.045, 0.02, 0, 0, 0.012, wht); });
    // paint brushes with blue handles
    [[3.45, 0.05], [3.60, 0.032], [3.68, 0.032], [3.76, 0.036], [3.83, 0.045]].forEach(([x, bw], i) => {
      at(x, 1.045 - (i === 3 ? -0.015 : 0)); b(bw, 0.04, 0.012, 0, 0.035, 0.03, i === 3 ? blk : tan); b(bw * 1.05, 0.024, 0.016, 0, 0.003, 0.03, stl); b(0.016, 0.12, 0.012, 0, -0.07, 0.03, blu);
    });
    [3.51, 3.64, 3.72, 3.80].forEach((x) => { at(x, 1.03); b(0.04, 0.024, 0.024, 0, 0, 0.012, wht); });
    // bits on a white shelf, small black shelf above
    shelf(3.74, 0.50, 0.19); for (let i = 0; i < 9; i++) { at(3.665 + i * 0.019, 0.525); b(0.01, 0.035, 0.01, 0, 0, 0.016, stl); }
    at(3.76, 0.80); b(0.20, 0.03, 0.04, 0, 0, 0.022, blk);

    // spanner sets
    const spanner = (x, v, len, tk, rz) => { at(x, v); b(len, tk, 0.006, 0, 0, 0.03, stl, rz); b(tk * 2, tk * 1.9, 0.008, -len / 2, 0, 0.03, stl, rz); b(tk * 2, tk * 1.9, 0.008, len / 2, 0, 0.03, stl, rz); };
    for (let i = 0; i < 9; i++) spanner(4.14, 1.05 - i * 0.022, 0.15 + i * 0.012, 0.008, i % 2 ? 0.06 : -0.03);
    for (let i = 0; i < 5; i++) spanner(4.15, 0.81 - i * 0.026, 0.17, 0.007, i % 2 ? -0.05 : 0.04);
    [-0.045, 0.045].forEach((x) => { at(4.14, 0.88); b(0.008, 0.38, 0.012, x, 0, 0.038, grn); });
    at(4.40, 1.06); b(0.09, 0.04, 0.02, 0, 0, 0.025, stl); b(0.03, 0.26, 0.01, 0, -0.14, 0.022, blk);
    for (let i = 0; i < 9; i++) spanner(4.40, 1.02 - i * 0.027, 0.26 - i * 0.014, 0.009, 0.04);
    at(4.29, 0.73); b(0.016, 0.17, 0.008, 0, 0, 0.022, stl); b(0.032, 0.03, 0.01, 0, 0.085, 0.022, stl); b(0.03, 0.028, 0.01, 0, -0.085, 0.022, stl);
    at(4.41, 0.60); b(0.05, 0.05, 0.03, 0, 0, 0.02, yel); b(0.026, 0.026, 0.003, 0, 0, 0.036, blk); // tape measure

    // pliers, two rows, jaws up
    const pliers = (x, v, a, c2) => {
      hook(x, v + 0.03); at(x, v); b(0.012, 0.055, 0.012, -0.007, 0.032, 0.03, stl, -0.1); b(0.012, 0.055, 0.012, 0.007, 0.032, 0.03, stl, 0.1); b(0.028, 0.022, 0.016, 0, 0, 0.03, stl);
      [-1, 1].forEach((s) => { b(0.015, 0.06, 0.014, s * 0.021, -0.033, 0.03, a, s * 0.5); b(0.016, 0.065, 0.014, s * 0.038, -0.088, 0.03, c2 || a, s * 0.12); });
    };
    pliers(3.96, 0.46, blu, red); pliers(4.10, 0.46, grn); pliers(4.245, 0.46, red); pliers(4.38, 0.46, org, red);
    pliers(3.95, 0.29, org, yel); pliers(4.10, 0.30, red, yel); pliers(4.31, 0.29, yel); pliers(4.45, 0.30, org);

    // goggles, spatula
    at(4.67, 0.95); [-1, 1].forEach((s) => b(0.085, 0.075, 0.03, s * 0.045, 0, 0.03, stl, s * -0.08)); b(0.2, 0.016, 0.03, 0, 0.045, 0.025, stl); b(0.03, 0.03, 0.03, 0, 0, 0.033, stl); hook(4.67, 1.02);
    at(4.91, 1.0); b(0.14, 0.075, 0.004, 0, 0.075, 0.03, stl); b(0.06, 0.04, 0.005, 0, 0.02, 0.03, stl, 0.3); b(0.026, 0.13, 0.02, 0.005, -0.075, 0.03, yel, -0.05); b(0.027, 0.04, 0.021, 0.008, -0.13, 0.03, wht);
    // white bit strips
    [[4.68, 0.73], [4.95, 0.73], [4.95, 0.58]].forEach(([x, v]) => shelf(x, v, 0.18)); at(4.72, 0.74); b(0.005, 0.10, 0.005, 0, 0, 0.018, blk); at(5.0, 0.60); b(0.008, 0.05, 0.008, 0, 0, 0.018, yel);

    // screwdrivers
    const driver = (x, v, m, s) => { s = s || 1; cyl(g, 0.0125 * s, 0.085 * s, X(x), Y(v) + 0.045 * s, zf + 0.022, m, { seg: 6 }); at(x, v); b(0.005, 0.10 * s, 0.005, 0, -0.048 * s, 0.022, stl); };
    shelf(4.685, 0.44, 0.13); [4.64, 4.685, 4.73].forEach((x, i) => driver(x, 0.455, yel, i === 1 ? 1.1 : 1));
    shelf(4.88, 0.38, 0.14); [4.83, 4.88, 4.93].forEach((x) => driver(x, 0.395, red, 1.1));
    shelf(4.69, 0.155, 0.16); shelf(4.945, 0.155, 0.20);
    [[4.625, red], [4.68, red], [4.735, yel], [4.86, yel], [4.90, yel], [4.94, grn], [4.985, red], [5.03, red]].forEach(([x, m], i) => driver(x, 0.17, m, i === 2 ? 1.35 : i > 2 ? 0.95 : 1.1));

    // tape rolls on hooks
    const roll = (x, v, R, m, r) => { ring(g, R, r || R * 0.28, X(x), Y(v), zf + 0.024, m, null, 10); hook(x, v + R * 0.75); };
    roll(5.12, 0.92, 0.043, yel); roll(5.24, 0.94, 0.028, blk); roll(5.48, 0.92, 0.046, wht);
    roll(5.12, 0.77, 0.024, tan); roll(5.245, 0.745, 0.042, tan, 0.006); roll(5.365, 0.745, 0.044, wood, 0.006);
    roll(5.20, 0.655, 0.024, blu); roll(5.43, 0.65, 0.026, tan); roll(5.56, 0.65, 0.025, blk);
    roll(5.20, 0.575, 0.024, blu); roll(5.285, 0.545, 0.038, tan, 0.007); roll(5.365, 0.57, 0.028, yel); roll(5.48, 0.56, 0.028, grn); roll(5.56, 0.56, 0.022, blk);
    [[5.36, 0.99], [5.36, 0.88], [5.58, 1.05], [5.58, 0.93], [5.58, 0.78], [5.46, 0.77], [5.30, 0.83]].forEach((q) => hook(q[0], q[1]));
    at(5.51, 0.475); b(0.20, 0.018, 0.02, 0, 0, 0.02, yel); hook(5.46, 0.48); hook(5.56, 0.48);
    [[5.12, 0.46], [5.66, 0.23], [5.75, 0.24]].forEach((q) => hook(q[0], q[1]));

    // white brackets, cardboard and sheet offcuts
    at(5.70, 0.80); b(0.085, 0.055, 0.03, 0, 0, 0.016, wht); at(5.745, 0.675); b(0.12, 0.022, 0.035, 0, 0.01, 0.018, wht); b(0.025, 0.045, 0.035, -0.045, 0, 0.018, wht); b(0.025, 0.045, 0.035, 0.045, 0, 0.018, wht);
    at(5.965, 0.92); b(0.25, 0.27, 0.004, 0.02, 0.012, 0.008, blu); b(0.24, 0.27, 0.004, 0.005, 0.014, 0.014, tan, 0.02); b(0.25, 0.26, 0.005, 0, 0, 0.022, tan);
    [-1, 1].forEach((s) => { b(0.045, 0.035, 0.04, s * 0.12, -0.13, 0.021, wht); b(0.014, 0.05, 0.04, s * 0.135, -0.11, 0.021, wht); });
    at(6.05, 0.62); b(0.13, 0.009, 0.012, 0, 0, 0.036, red); b(0.07, 0.01, 0.013, 0.01, 0, 0.036, wht); hook(6.01, 0.63); hook(6.09, 0.63);
    cyl(g, 0.056, 0.006, X(5.94), Y(0.335), zf + 0.02, M.dark(), { axis: 'z', seg: 18 }); cyl(g, 0.01, 0.006, X(5.94), Y(0.335), zf + 0.024, stl, { axis: 'z', seg: 6 });
    [[6.10, 0.285], [6.235, 0.225]].forEach(([x, v]) => { at(x, v); b(0.08, 0.036, 0.03, 0, 0, 0.018, wht); b(0.055, 0.008, 0.003, 0, 0.004, 0.034, red); });

    // filament spools on white holders (these stand proud of the board like the real ones)
    ring(g, 0.05, 0.011, X(6.40), Y(0.975), zf + 0.022, wht, null, 18); hook(6.40, 1.03); hook(6.64, 1.02);
    const holder = (x, v, sw) => {
      at(x, v); b(sw, 0.008, 0.14, 0, 0, 0.072, wht); b(sw, 0.09, 0.005, 0, 0.045, 0.004, wht); b(sw, 0.022, 0.006, 0, 0.012, 0.14, wht);
      [-1, 1].forEach((s) => { b(0.005, 0.022, 0.13, s * (sw / 2 - 0.003), 0.012, 0.072, wht); b(0.005, 0.05, 0.07, s * (sw / 2 - 0.003), 0.035, 0.037, wht); });
    };
    const spool = (x, v, m, R, tw) => {
      const cx = X(x), cy = Y(v) + 0.006 + R, cz = zf + 0.012 + R;
      [-1, 1].forEach((s) => cyl(g, R, 0.004, cx + s * tw / 2, cy, cz, blk, { axis: 'x', seg: 14 }));
      cyl(g, R * 0.78, tw - 0.004, cx, cy, cz, m, { axis: 'x', seg: 10 }); cyl(g, R * 0.26, tw + 0.008, cx, cy, cz, stl, { axis: 'x', seg: 6 });
    };
    holder(6.415, 0.615, 0.105); holder(6.52, 0.615, 0.09); holder(6.63, 0.615, 0.115);
    spool(6.41, 0.615, stl, 0.075, 0.055); spool(6.495, 0.615, blk, 0.08, 0.055); spool(6.57, 0.615, mat('#c01c62', { rough: 0.6 }), 0.08, 0.045); spool(6.645, 0.615, mat('#ee2f4e', { rough: 0.6 }), 0.075, 0.05);
    holder(6.27, 0.35, 0.09); holder(6.41, 0.35, 0.085); holder(6.60, 0.35, 0.16);
    spool(6.27, 0.35, wht, 0.08, 0.055); spool(6.645, 0.35, org, 0.075, 0.045);
    [6.27, 6.38, 6.49, 6.60].forEach((x) => hook(x, 0.27));
  });

  // honeycomb board
  reg('hex_pegboard', 'Honeycomb pegboard', WALL, [1.05, 0.62, 0.03], { main: '#141517', accent: '#23a455' }, 'wall', {}, (g, w, h, d, item) => {
    const a = 0.036, tv = a * Math.sqrt(3);
    const t = K.canvasTex('sm_hex', 128, 222, (c, W, H) => {
      c.strokeStyle = '#fff'; c.lineWidth = 24; c.lineJoin = 'round';
      const R = W / Math.sqrt(3);
      [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]].forEach(([u, v]) => {
        c.beginPath();
        for (let i = 0; i <= 6; i++) { const q = PI / 6 + i * PI / 3; c.lineTo(u * W + R * Math.cos(q), v * H + R * Math.sin(q)); }
        c.stroke();
      });
    }, true);
    const m = slot(item, 'main', { map: t, opacity: 0.999, rough: 0.6 }), pg = new THREE.PlaneGeometry(w, h), uv = pg.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / a, uv.getY(i) * h / tv);
    const z0 = -d / 2;
    [0.002, 0.005, 0.008].forEach((z) => put(g, pg, m, 0, h / 2, z0 + z));
    const G = slot(item, 'accent', { rough: 0.55 }), st = M.steel(), blk = M.black(), blu = M.blue(), red = M.red(), zf = z0 + 0.009;
    const X = (f) => (f - 0.5) * w, Y = (f) => f * h;
    [[0.02, 0.97], [0.27, 0.97], [0.55, 0.95], [0.66, 0.93], [0.93, 0.95], [0.9, 0.7], [0.86, 0.42], [0.97, 0.43], [0.84, 0.2], [0.96, 0.18], [0.5, 0.05], [0.84, 0.03], [0.4, 0.56], [0.48, 0.55]].forEach(([x, y], i) => {
      cyl(g, 0.019, 0.008, cap(X(x), -w / 2 + 0.019, w / 2 - 0.019), cap(Y(y), 0.019, h - 0.019), zf + 0.004, G, { axis: 'z', seg: 6 });
      cyl(g, 0.017, 0.008, cap(X(x) + (i % 2 ? 0.032 : -0.03), -w / 2 + 0.017, w / 2 - 0.017), cap(Y(y) + (i % 3 - 1) * 0.018, 0.017, h - 0.017), zf + 0.004, G, { axis: 'z', seg: 6 });
    });
    box(g, 0.09, 0.13, 0.02, X(0.05), Y(0.72), zf + 0.01, G); box(g, 0.10, 0.012, 0.021, X(0.05), Y(0.76), zf + 0.0105, G);
    box(g, 0.15, 0.022, 0.021, X(0.22), Y(0.36), zf + 0.0105, G); // tool holder
    [[-0.055, st], [-0.03, st], [0, blu], [0.03, blu], [0.06, st]].forEach(([x, m2], i) => box(g, i === 2 || i === 3 ? 0.018 : 0.01, 0.15 + (i % 2) * 0.02, 0.014, X(0.22) + x, Y(0.38), zf + 0.01, m2, i === 4 ? { rot: [0, 0, -0.25] } : null));
    box(g, 0.13, 0.06, 0.021, X(0.6), Y(0.4), zf + 0.0105, G); box(g, 0.24, 0.01, 0.021, X(0.52), Y(0.27), zf + 0.0105, G);
    [0.5, 0.63, 0.75].forEach((v) => { cyl(g, 0.024, 0.062, X(0.6), Y(v) + 0.03, zf + 0.022, mat('#8e9296', { rough: 0.4, metal: 0.2 }), { seg: 12 }); cyl(g, 0.028, 0.004, X(0.6), Y(v) + 0.063, zf + 0.026, blk, { seg: 12 }); });
    cyl(g, 0.026, 0.05, X(0.6), Y(0.89), zf + 0.024, M.white(), { seg: 12 });
    cyl(g, 0.026, 0.03, X(0.49), Y(0.31), zf + 0.024, mat('#c06a35', { rough: 0.4 }), { seg: 12 }); cyl(g, 0.03, 0.026, X(0.59), Y(0.3), zf + 0.026, M.white(), { seg: 12 });
    box(g, 0.012, 0.09, 0.012, X(0.44), Y(0.3), zf + 0.012, red, { rot: [0, 0, -0.3] }); box(g, 0.012, 0.09, 0.012, X(0.47), Y(0.31), zf + 0.012, blu, { rot: [0, 0, 0.2] });
    [0, 1, 2].forEach((i) => ring(g, 0.062 + i * 0.006, 0.0035, X(0.09), Y(0.36), zf + 0.006 + i * 0.006, blk, null, 18));
    [[0.02, blu], [0.075, red]].forEach(([f, c]) => [-1, 1].forEach((s) => box(g, 0.014, 0.10, 0.014, cap(X(f) + s * 0.014, -w / 2 + 0.02, w), 0.012, zf + 0.012, s > 0 ? blu : c, { rot: [0, 0, s * 0.14] })));
    box(g, 0.20, 0.01, 0.02, X(0.2), Y(0.05), zf + 0.01, G);
    [0.94, 0.97].forEach((f) => box(g, 0.007, 0.12, 0.006, X(f), 0.005, zf + 0.008, st));
    tube(g, [[X(0.49), Y(0.27), zf + 0.02], [X(0.47), Y(0.12), zf + 0.014], [X(0.5), Y(0.01), zf + 0.018]], 0.0015, mat('#c06a35', { rough: 0.4 }), { steps: 6, seg: 4 });
  });

  // ---- plywood letters ----
  // outlines in units of the letter height; k = stroke
  const GLYPH = {
    M: (k) => ({ w: 1.05, o: [[0, 0, 0.04], [0, 1, 0.07], [0.21, 1, 0.07], [0.525, 0.27, 0.02], [0.84, 1, 0.07], [1.05, 1, 0.07], [1.05, 0, 0.04], [1.05 - k, 0, 0.04], [1.05 - k, 0.57, 0], [0.625, 0, 0.06], [0.425, 0, 0.06], [k, 0.57, 0]] }),
    L: (k) => ({ w: 0.82, o: [[0, 0, 0.1], [0, 1, 0.04], [k, 1, 0.04], [k, k, 0.03], [0.82, k, 0.04], [0.82, 0, 0.04]] }),
    A: (k) => ({ w: 0.9, o: [[0, 0, 0.03], [0, 1, 0.1], [0.9, 1, 0.46], [0.9, 0, 0.03], [0.9 - k, 0, 0.03], [0.9 - k, 0.26, 0.02], [k, 0.26, 0.02], [k, 0, 0.03]], i: [[[k, 0.26 + k, 0.02], [k, 1 - k, 0.02], [0.9 - k, 1 - k, 0.28], [0.9 - k, 0.26 + k, 0.02]]] }),
    D: (k) => ({ w: 0.93, o: [[0, 0, 0.1], [0, 1, 0.1], [0.93, 1, 0.46], [0.93, 0, 0.46]], i: [[[k, k, 0.03], [k, 1 - k, 0.03], [0.93 - k, 1 - k, 0.28], [0.93 - k, k, 0.28]]] }),
    B: (k) => ({ w: 0.87, o: [[0, 0, 0.1], [0, 1, 0.1], [0.82, 1, 0.26], [0.82, 0.62, 0.08], [0.76, 0.525, 0.05], [0.87, 0.43, 0.1], [0.87, 0, 0.28]], i: [[[k, 0.525 + k / 2, 0.02], [k, 1 - k, 0.02], [0.82 - k, 1 - k, 0.09], [0.82 - k, 0.525 + k / 2, 0.09]], [[k, k, 0.02], [k, 0.525 - k / 2, 0.02], [0.87 - k, 0.525 - k / 2, 0.1], [0.87 - k, k, 0.1]]] }),
  };
  // fallback strokes on a 0..2 by 0..4 grid, "x0y0x1y1 ..."
  const STROKES = {
    C: '2404 0400 0020', E: '2404 0400 0020 0212', F: '2404 0400 0212', G: '2404 0400 0020 2022 2212', H: '0400 2420 0222', I: '1410', J: '2420 2000 0001', K: '0400 0224 0220', N: '0004 0420 2024', O: '0004 0424 2420 2000', P: '0004 0424 2422 2202', Q: '0004 0424 2420 2000 1120', R: '0004 0424 2422 2202 1220', S: '2404 0402 0222 2220 2000', T: '0424 1410', U: '0400 0020 2024', V: '0410 1024', W: '0400 0012 1220 2024', X: '0420 2400', Y: '0412 2412 1210', Z: '0424 2400 0020',
    0: '0004 0424 2420 2000', 1: '1410 0314', 2: '0424 2422 2202 0200 0020', 3: '0424 2420 2000 0222', 4: '0402 0222 2420', 5: '2404 0402 0222 2220 2000', 6: '2404 0400 0020 2022 2202', 7: '0424 2410', 8: '0004 0424 2420 2000 0222', 9: '2202 0204 0424 2420 2000', '-': '0222', '.': '1010', '+': '0222 1311',
  };
  reg('letters', 'Plywood letters', WALL, [4.9, 0.47, 0.018], { main: '#dccbb0' }, 'wall', { text: 'MLAD LAB' }, (g, w, h, d, item, p) => {
    const m = slot(item, 'main', { rough: 0.75 }), k = 0.19;
    const text = String(p.text == null ? '' : p.text).toUpperCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
    const list = [];
    let sum = 0, gaps = 0;
    text.split('').forEach((c, i) => {
      if (c === ' ') { gaps += 1.4; list.push({ sp: 1.4 }); return; }
      const gl = GLYPH[c] ? GLYPH[c](k) : { w: c === 'I' || c === '.' ? k : 0.78, s: STROKES[c] || STROKES[0] };
      const first = i === 0; if (!first) gaps += 1;
      list.push({ gl, sp: first ? 0 : 1 }); sum += gl.w * h;
    });
    if (!sum) return;
    let sx = 1, gap = gaps ? (w - sum) / gaps : 0;
    if (gap < 0.1 * h) { gap = gaps ? Math.min(0.1 * h, w * 0.2 / gaps) : 0; sx = (w - gap * gaps) / sum; }
    let x = -w / 2;
    if (!gaps) { x = -Math.min(w, sum * sx) / 2; }
    list.forEach((q) => {
      x += q.sp * gap;
      if (!q.gl) return;
      const W = q.gl.w * h * sx, S = (a) => a.map((v) => [v[0] * h * sx, v[1] * h, (v[2] || 0) * h]);
      if (q.gl.o) plate(g, S(q.gl.o), (q.gl.i || []).map(S), d, x, 0, -d / 2, m, 6);
      else {
        const t = k * h, px = (v) => W <= t * 1.01 ? x + W / 2 : x + t / 2 + (v / 2) * (W - t), py = (v) => t / 2 + (v / 4) * (h - t);
        q.gl.s.split(' ').forEach((s, i) => {
          const x0 = px(+s[0]), y0 = py(+s[1]), x1 = px(+s[2]), y1 = py(+s[3]), diag = x0 !== x1 && y0 !== y1;
          const len = Math.hypot(x1 - x0, y1 - y0) + (diag ? t * 0.3 : t), dz = d * (1 - i * 0.004);
          box(g, len, t, dz, (x0 + x1) / 2, (y0 + y1) / 2 - t / 2, -(d - dz) / 2, m, { rot: [0, 0, Math.atan2(y1 - y0, x1 - x0)] });
        });
      }
      x += W;
    });
  });

  reg('cable_board', 'Lab cable board', WALL, [0.75, 1.35, 0.10], { main: '#e9e7e0' }, 'wall', {}, (g, w, h, d, item) => {
    const bh = Math.min(h, h * 0.95 / 1.35), y0 = h - bh, z0 = -d / 2, zf = z0 + 0.012;
    const holes = K.canvasTex('sm_holes', 64, 64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#6d6a64'; c.beginPath(); c.arc(32, 32, 6, 0, 7); c.fill(); }, true);
    box(g, w, bh, 0.0105, 0, y0, z0 + 0.00525, slot(item, 'main', { rough: 0.7 }));
    const pg = new THREE.PlaneGeometry(w, bh), uv = pg.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 0.03, uv.getY(i) * bh / 0.03);
    put(g, pg, slot(item, 'main', { map: holes, rough: 0.7 }), 0, y0 + bh / 2, zf);
    const C = { g: mat('#3f9b3c', { rough: 0.5 }), y: mat('#e3c81e', { rough: 0.5 }), r: mat('#c5262b', { rough: 0.5 }), b: mat('#2459b5', { rough: 0.5 }), k: M.black() };
    const R = rng(8);
    // [fraction of the width, colour, plug colour, lengths as fractions of h]
    [[0.09, 'g', 'y', [0.99, 0.9, 0.94]], [0.17, 'g', 'y', [0.8, 0.86]], [0.25, 'g', 'y', [0.78, 0.8, 0.74]], [0.32, 'r', 'r', [0.97, 0.85, 0.9]], [0.40, 'r', 'r', [0.8, 0.88]], [0.48, 'b', 'b', [0.99, 0.9, 0.94]], [0.555, 'b', 'b', [0.92, 0.86]], [0.635, 'b', 'b', [0.86, 0.9]], [0.71, 'k', 'r', [0.93, 0.84]], [0.85, 'k', 'k', [0.72, 0.68]], [0.915, 'k', 'k', [0.75, 0.7]]].forEach(([f, c, pl, ls]) => {
      const x = (f - 0.5) * w;
      ls.forEach((l, i) => {
        const top = h - 0.045 - i * 0.055, bot = Math.max(0.03, h * (1 - l)), j = () => (R() - 0.5) * 0.026, z = zf + 0.02 + i * 0.014, xb = cap(x + (i - 1) * 0.012 + j(), -w / 2 + 0.02, w / 2 - 0.02);
        tube(g, [[x, top, zf + 0.004], [x + 0.004, top - 0.012, z + 0.006], [x + j(), top - (top - bot) * 0.35, z], [x + j(), top - (top - bot) * 0.7, z + 0.006], [xb, bot, z]], 0.0036, C[c], { steps: 11, seg: 5 });
        box(g, 0.011, 0.034, 0.011, xb, bot - 0.03, z, C[pl]); box(g, 0.012, 0.02, 0.016, x, top - 0.008, zf + 0.008, C[pl]);
        if (R() > 0.35) box(g, 0.01, 0.03, 0.01, x + 0.008, bot + (top - bot) * (0.1 + R() * 0.25), z + 0.006, C[pl]);
      });
    });
  });

  reg('coat_hook_tree', 'Branch coat rack', WALL, [0.22, 0.85, 0.08], { main: '#17181a' }, 'wall', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.6 }), t = 0.034;
    box(g, t, h, t, 0, 0, -d / 2 + t / 2, m);
    const reach = w / 2, z = -d / 2 + t + 0.0125;
    [[0.9, 1], [0.76, -1], [0.58, 1], [0.42, -1], [0.27, 1], [0.1, -1]].forEach(([f, s]) => {
      const L = (reach - 0.011) / Math.cos(0.72) + 0.012, y = Math.min(f * h, h - 0.75 * L);
      box(g, L, 0.026, 0.025, s * (reach - 0.01) / 2 * 0.98, y - 0.013 + (L / 2) * Math.sin(0.72) * 0.9, z, m, { rot: [0, 0, s * 0.72] });
    });
    cyl(g, 0.012, d - t, 0, h * 0.95, t / 2, m, { axis: 'z', seg: 8 }); cyl(g, 0.012, d - t, 0, h * 0.05, t / 2, m, { axis: 'z', seg: 8 });
  });

  reg('paper_roll_holder', 'Paper roll holder', WALL, [0.40, 0.45, 0.16], { main: '#4b2e83', accent: '#f1f0ec' }, 'wall', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.5 }), pap = slot(item, 'accent', { rough: 0.95 }), R = Math.min(0.055, d * 0.35), yc = h - 0.075, zc = d / 2 - R - 0.004;
    [-1, 1].forEach((s) => {
      const x = s * (w / 2 - 0.013);
      box(g, 0.026, 0.15, 0.008, x, h - 0.15, -d / 2 + 0.004, m);
      box(g, 0.012, 0.055, zc + d / 2, x, yc - 0.0275, (zc - d / 2) / 2, m);
      cyl(g, 0.042, 0.02, x, yc, zc, m, { axis: 'x', seg: 16 });
    });
    const rw = w - 0.08;
    cyl(g, R, rw, 0, yc, zc, pap, { axis: 'x', seg: 20 }); cyl(g, 0.016, rw + 0.05, 0, yc, zc, M.black(), { axis: 'x', seg: 8 });
    const y1 = yc * 0.45;
    box(g, rw, yc - y1, 0.0015, 0, y1, zc + R, pap); // hanging sheet, curling at the end
    const a = 0.25, L = y1 / Math.cos(a);
    box(g, rw, L, 0.0015, 0, y1 / 2 - L / 2, zc + R - Math.sin(a) * L / 2, pap, { rot: [a, 0, 0] });
  });

  reg('cable_duct_v', 'Vertical cable duct', WALL, [0.14, 1.10, 0.06], { main: '#eeede8' }, 'wall', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.5 });
    box(g, w, h, d - 0.006, 0, 0, -0.003, m); box(g, w * 0.82, h - 0.004, 0.006, 0, 0.002, d / 2 - 0.003, m);
    [-1, 1].forEach((s) => box(g, 0.0025, h, 0.001, s * w * 0.42, 0, d / 2 - 0.0055, mat('#aaa9a4')));
  });

  // ================= SAFETY, SWITCHES, SIGNS =================
  reg('first_aid', 'First aid box', SAFE, [0.30, 0.36, 0.12], { main: '#efede6' }, 'wall', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.45 }), grey = mat('#c9c7c0', { rough: 0.5 });
    rbox(g, w - 0.024, h, d * 0.55, 0.015, 0, 0, -d / 2 + d * 0.275, m); rbox(g, w - 0.034, h - 0.012, d * 0.45 - 0.002, 0.015, 0, 0.006, d * 0.275, m);
    [-1, 1].forEach((s) => [0.22, 0.78].forEach((f) => box(g, 0.014, 0.045, 0.03, s * (w / 2 - 0.007), f * h - 0.022, 0, grey)));
    print(g, 'aid', w * 0.76, h * 0.86, 0.004, h / 2, d / 2 - 0.0005, (c, W, H) => {
      c.fillStyle = '#efede6'; c.fillRect(0, 0, W, H); c.fillStyle = '#c4262b';
      const s = W * 0.32, x = W * 0.22, y = H * 0.8; c.fillRect(x - s / 2, y - s / 6, s, s / 3); c.fillRect(x - s / 6, y - s / 2, s / 3, s);
      c.save(); c.translate(W * 0.6, H * 0.5); c.rotate(-PI / 2); txt(c, 'PRVA POMOČ', 0, 0, W * 0.2, '#c4262b', { max: H * 0.92 }); txt(c, 'MEDICOPHARMACIA LJUBLJANA', 0, W * 0.2, W * 0.07, '#c4262b', { w: 'normal', max: H * 0.9 }); c.restore();
    }, { rough: 0.5 });
  });

  reg('key_box', 'Key box', SAFE, [0.22, 0.28, 0.08], { main: '#d3d4d2' }, 'wall', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.45 });
    rbox(g, w, h, d - 0.012, 0.008, 0, 0, -0.006, m); rbox(g, w - 0.008, h - 0.008, 0.01, 0.008, 0, 0.004, d / 2 - 0.007, m);
    cyl(g, 0.013, 0.004, -w * 0.36, h * 0.5, d / 2 - 0.002, M.steel(), { axis: 'z', seg: 12 }); box(g, 0.002, 0.011, 0.001, -w * 0.36, h * 0.5 - 0.0055, d / 2 - 0.0002, M.black());
    print(g, 'keybox', w * 0.36, 0.022, -w * 0.24, h - 0.035, d / 2 - 0.0014, (c, W, H) => { c.fillStyle = '#d3d4d2'; c.fillRect(0, 0, W, H); txt(c, 'ROTTNER', W * 0.04, H * 0.5, H * 0.7, '#333', { align: 'left', max: W * 0.9 }); });
  });

  reg('emergency_button', 'Emergency stop button', SAFE, [0.09, 0.09, 0.08], { main: '#e9e8e2', accent: '#d01f1f' }, 'wall', {}, (g, w, h, d, item) => {
    const b = d * 0.42, r = Math.min(w, h) * 0.27, zf = -d / 2 + b, m = slot(item, 'main', { rough: 0.5 }), red = slot(item, 'accent', { rough: 0.35 });
    rbox(g, w, h, b, 0.006, 0, 0, -d / 2 + b / 2, m);
    box(g, w * 0.86, h * 0.17, 0.001, 0, h * 0.78, zf + 0.0005, M.yellow());
    cyl(g, r * 1.2, 0.004, 0, h * 0.42, zf + 0.002, M.yellow(), { axis: 'z', seg: 18 }); cyl(g, r * 0.6, d - b - 0.012, 0, h * 0.42, zf + (d - b - 0.012) / 2, red, { axis: 'z', seg: 12 });
    cyl(g, r, 0.016, 0, h * 0.42, d / 2 - 0.012, red, { axis: 'z', seg: 18 }); cyl(g, r, 0.004, 0, h * 0.42, d / 2 - 0.002, red, { axis: 'z', seg: 18, r2: r * 0.8 });
  });

  reg('light_switch', 'Light switch', SAFE, [0.22, 0.08, 0.012], { main: '#f0efea' }, 'wall', { gangs: 3 }, (g, w, h, d, item, p) => {
    const m = slot(item, 'main', { rough: 0.4 }), n = count(p.gangs, 3, 12), iw = w - 0.03, ih = h - 0.026, e = iw / n;
    rbox(g, w, h, d * 0.6, 0.005, 0, 0, -d * 0.2, m); box(g, iw + 0.003, ih + 0.003, 0.001, 0, 0.0115, d * 0.1 + 0.0003, mat('#8f8e8a'));
    for (let i = 0; i < n; i++) box(g, e - 0.0025, ih, d * 0.4, -iw / 2 + e * (i + 0.5), 0.013, d * 0.3, m, { rot: [-0.03, 0, 0] });
  });

  reg('wall_socket', 'Wall socket', SAFE, [0.085, 0.085, 0.012], { main: '#f0efea' }, 'wall', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.4 }), r = Math.min(w, h) * 0.26;
    rbox(g, w, h, d * 0.7, 0.006, 0, 0, -d * 0.15, m); rbox(g, w * 0.7, h * 0.7, d * 0.3, 0.004, 0, h * 0.15, d * 0.349, m);
    cyl(g, r, 0.001, 0, h / 2, d / 2 - 0.0002, mat('#cfcec8', { rough: 0.5 }), { axis: 'z', seg: 20 });
    [-1, 1].forEach((s) => { cyl(g, 0.0028, 0.001, s * 0.0095, h / 2, d / 2 + 0.0002, M.black(), { axis: 'z', seg: 8 }); box(g, 0.006, 0.004, 0.001, 0, h / 2 + s * r * 0.88 - 0.002, d / 2 + 0.0002, M.steel()); });
  });

  reg('wall_box', 'Small wall box', SAFE, [0.10, 0.14, 0.06], { main: '#d9dad7' }, 'wall', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.5 });
    rbox(g, w, h, d * 0.7, 0.008, 0, 0, -d * 0.15, m); rbox(g, w * 0.92, h * 0.94, d * 0.3, 0.008, 0, h * 0.03, d * 0.349, m);
    box(g, w * 0.5, h * 0.14, 0.001, 0, h * 0.68, d / 2, mat('#5a6068')); cyl(g, 0.006, 0.002, w * 0.25, h * 0.25, d / 2, M.green(), { axis: 'z', seg: 8 });
  });

  // printed signs
  const lines = (c, x, y, w, n, dy, col, seed) => { const R = rng(seed || 3); c.fillStyle = col; for (let i = 0; i < n; i++) c.fillRect(x, y + i * dy, w * (0.55 + 0.45 * R()), Math.max(1, dy * 0.3)); };
  const woodBg = (c, W, H, a) => {
    c.fillStyle = a; c.fillRect(0, 0, W, H); const R = rng(5); c.strokeStyle = 'rgba(120,80,35,.13)'; c.lineWidth = 1.4;
    for (let i = 0; i < 40; i++) { const y = R() * H; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(W * 0.3, y + 7, W * 0.6, y - 7, W, y + 2); c.stroke(); }
  };
  const paperBg = (c, W, H, col) => { c.fillStyle = col || '#f3f2ed'; c.fillRect(0, 0, W, H); };
  function isoBox(c, x, y, s, a, b, e) { // wireframe box
    const p = (i, j, k) => [x + (i - j) * s * 0.87, y + (i + j) * s * 0.5 - k * s];
    [[[0, 0, 0], [a, 0, 0], [a, b, 0], [0, b, 0]], [[0, 0, e], [a, 0, e], [a, b, e], [0, b, e]]].forEach((q) => { c.beginPath(); q.forEach((v) => c.lineTo(...p(...v))); c.closePath(); c.stroke(); });
    [[0, 0], [a, 0], [a, b], [0, b]].forEach((q) => { c.beginPath(); c.moveTo(...p(q[0], q[1], 0)); c.lineTo(...p(q[0], q[1], e)); c.stroke(); });
  }
  const BURN = '#5b3a1c';
  const SIGNS = {
    qr: { wood: '#dcc59c', draw(c, W, H) {
      woodBg(c, W, H, '#dcc59c'); c.strokeStyle = BURN; c.lineWidth = W * 0.008; c.strokeRect(W * 0.04, H * 0.03, W * 0.92, H * 0.94);
      txt(c, 'Link to website', W / 2, H * 0.12, W * 0.095, BURN, { w: 'normal' });
      const s = Math.min(W * 0.72, H * 0.6), x0 = (W - s) / 2, y0 = H * 0.5 - s / 2 + H * 0.01, n = 25, e = s / n, R = rng(77);
      c.fillStyle = BURN;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if ((i < 8 && j < 8) || (i < 8 && j > 16) || (i > 16 && j < 8)) continue; if (R() < 0.5) c.fillRect(x0 + j * e, y0 + i * e, e * 1.05, e * 1.05); }
      [[0, 0], [18, 0], [0, 18]].forEach(([a, b]) => { c.lineWidth = e; c.strokeRect(x0 + (a + 0.5) * e, y0 + (b + 0.5) * e, 6 * e, 6 * e); c.fillRect(x0 + (a + 2) * e, y0 + (b + 2) * e, 3 * e, 3 * e); });
      txt(c, 'SKENIRAJ ME', W / 2, H * 0.89, W * 0.09, BURN);
    } },
    private: { wood: '#c9a878', draw(c, W, H) {
      woodBg(c, W, H, '#c9a878'); c.fillStyle = '#6b4523'; c.fillRect(0, 0, W, H * 0.09); txt(c, 'MladLab', W / 2, H * 0.048, W * 0.085, '#e2c79b', { w: 'normal' });
      const r = W * 0.09, y = H * 0.19; c.strokeStyle = BURN; c.lineWidth = W * 0.022; c.beginPath(); c.arc(W / 2, y, r, 0, 7); c.stroke(); c.beginPath(); c.moveTo(W / 2 - r * 0.7, y - r * 0.7); c.lineTo(W / 2 + r * 0.7, y + r * 0.7); c.stroke();
      c.fillStyle = BURN; c.fillRect(W / 2 - r * 0.18, y - r * 0.55, r * 0.36, r * 1.1);
      txt(c, 'DO TU NAPREJ', W / 2, H * 0.3, W * 0.065, BURN); txt(c, 'PRIVATNO', W / 2, H * 0.375, W * 0.15, BURN, { max: W * 0.86 }); txt(c, 'OBMOČJE', W / 2, H * 0.465, W * 0.15, BURN, { max: W * 0.86 });
      lines(c, W * 0.12, H * 0.535, W * 0.76, 1, H * 0.03, BURN); txt(c, 'VSTOP IMAJO:', W * 0.06, H * 0.595, W * 0.085, BURN, { align: 'left' });
      c.lineWidth = 2; for (let i = 0; i < 8; i++) { const x = W * (0.07 + (i % 4) * 0.22), yy = H * (0.65 + (i > 3 ? 0.13 : 0)); if (i === 7) continue; c.fillStyle = '#dcc094'; c.fillRect(x, yy, W * 0.2, H * 0.105); c.strokeRect(x, yy, W * 0.2, H * 0.105); if (i < 4) lines(c, x + W * 0.03, yy + H * 0.03, W * 0.14, 2, H * 0.035, BURN, i + 2); }
    } },
    nfc: { wood: '#c9a878', draw(c, W, H) {
      woodBg(c, W, H, '#c9a878'); const r = Math.min(W, H) * 0.34, x = W / 2, y = H * 0.45; c.strokeStyle = BURN; c.lineCap = 'round';
      c.lineWidth = r * 0.09; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.lineWidth = r * 0.13; [0.25, 0.48, 0.71].forEach((k) => { c.beginPath(); c.arc(x, y + r * 0.18, r * k, -PI * 0.78, -PI * 0.22); c.stroke(); });
      txt(c, 'NFC', x, y + r * 0.52, r * 0.42, BURN); txt(c, 'MladLab', x, H * 0.9, W * 0.08, BURN, { w: 'normal' });
    } },
    cona2: { wood: '#e0c794', draw(c, W, H) { woodBg(c, W, H, '#e0c794'); txt(c, 'CONA 2', W / 2, H * 0.52, Math.min(W * 0.23, H * 0.5), '#8a5a24', { max: W * 0.86, w: 'normal' }); c.strokeStyle = '#8a5a24'; } },
    exit: { paper: '#12884a', draw(c, W, H) {
      paperBg(c, W, H, '#12884a'); const s = Math.min(W, H), x = W * 0.5, y = H * 0.42; c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = s * 0.055; c.lineCap = c.lineJoin = 'round';
      c.beginPath(); c.arc(x + s * 0.06, y - s * 0.24, s * 0.06, 0, 7); c.fill();
      [[[0.02, -0.14], [-0.05, 0.08], [0.08, 0.17], [0.04, 0.32]], [[-0.05, 0.08], [-0.14, 0.18], [-0.27, 0.17]], [[0.02, -0.13], [0.13, -0.03], [0.22, -0.07]], [[0.02, -0.13], [-0.12, -0.1], [-0.17, 0.02]]].forEach((q) => { c.beginPath(); q.forEach((v) => c.lineTo(x + v[0] * s, y + v[1] * s)); c.stroke(); });
      txt(c, 'IZHOD', W / 2, H * 0.88, Math.min(H * 0.14, W * 0.2), '#fff');
    } },
    paper: { paper: '#f3f2ed', draw(c, W, H) { paperBg(c, W, H); lines(c, W * 0.12, H * 0.09, W * 0.5, 1, H * 0.06, '#333'); lines(c, W * 0.12, H * 0.2, W * 0.76, 18, H * 0.04, '#8b8b88', 9); c.fillStyle = 'rgba(230,205,90,.75)'; c.fillRect(W * 0.03, 0, W * 0.94, H * 0.035); } },
    rules: { paper: '#f3f2ed', draw(c, W, H) {
      paperBg(c, W, H); c.fillStyle = '#1b1b1b'; c.fillRect(W * 0.08, H * 0.07, W * 0.84, H * 0.03); c.fillRect(W * 0.08, H * 0.89, W * 0.84, H * 0.03);
      txt(c, 'GLASBENA', W * 0.1, H * 0.16, W * 0.1, '#111', { align: 'left' }); txt(c, 'PRAVILA', W * 0.1, H * 0.22, W * 0.1, '#111', { align: 'left' });
      for (let i = 0; i < 11; i++) { const y = H * (0.3 + i * 0.05); c.fillStyle = '#999'; c.fillRect(W * 0.1, y + H * 0.028, W * 0.8, 1.5); c.fillStyle = '#555'; c.fillRect(W * 0.1, y, W * (0.18 + (i % 3) * 0.05), H * 0.012); c.fillRect(W * 0.56, y, W * (0.12 + (i % 4) * 0.05), H * 0.012); }
      c.fillStyle = '#1f55c4'; c.fillRect(0, 0, W, H * 0.035); c.fillRect(0, H * 0.965, W, H * 0.035);
    } },
    yellowposter: { paper: '#e9b52a', draw(c, W, H) {
      paperBg(c, W, H, '#e9b52a'); c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
      const R = Math.max(W, H * 1.2) * 0.95, x = W * 0.36, y = H * 0.12 + R; c.strokeStyle = '#3c2a86'; c.lineWidth = H * 0.2; c.beginPath(); c.arc(x, y, R - H * 0.02, -PI * 0.8, -PI * 0.27); c.stroke();
      const s = 'USTVARJAJ Z NAMI!', a0 = -PI * 0.76, da = (PI * 0.46) / s.length; for (let i = 0; i < s.length; i++) { const a = a0 + (i + 0.5) * da; c.save(); c.translate(x + Math.cos(a) * (R - H * 0.02), y + Math.sin(a) * (R - H * 0.02)); c.rotate(a + PI / 2); txt(c, s[i], 0, 0, H * 0.13, '#fff'); c.restore(); }
      c.restore(); lines(c, W * 0.08, H * 0.6, W * 0.38, 6, H * 0.055, '#3c2a86', 4);
      c.fillStyle = '#f4f1e8'; [0.56, 0.7, 0.84].forEach((f, i) => { c.fillRect(W * f, H * (0.8 - (i % 2) * 0.05), W * 0.1, H * 0.12); }); c.fillStyle = '#3c2a86'; c.fillRect(W * 0.72, H * 0.68, W * 0.07, H * 0.06); txt(c, 'UX', W * 0.89, H * 0.86, H * 0.08, '#222');
    } },
    drawing1: { paper: '#efeeea', draw(c, W, H) { paperBg(c, W, H, '#efeeea'); c.strokeStyle = '#b3b3b1'; c.lineWidth = 1.6; const s = Math.min(W, H) * 0.16; isoBox(c, W * 0.42, H * 0.3, s, 2.2, 1.1, 0.8); isoBox(c, W * 0.6, H * 0.5, s, 1.2, 1.6, 0.5); c.beginPath(); c.arc(W * 0.3, H * 0.65, s * 0.9, 0, 7); c.stroke(); } },
    drawing2: { paper: '#efeeea', draw(c, W, H) { paperBg(c, W, H, '#efeeea'); c.fillStyle = '#2b2524'; c.fillRect(W * 0.12, H * 0.16, W * 0.76, H * 0.6); c.strokeStyle = '#6b5a52'; c.lineWidth = 2; c.strokeRect(W * 0.2, H * 0.25, W * 0.6, H * 0.42); lines(c, W * 0.12, H * 0.84, W * 0.5, 2, H * 0.05, '#aaa'); } },
    drawing3: { paper: '#efeeea', draw(c, W, H) { // rendered purple profile part
      paperBg(c, W, H, '#f2f1ee'); c.save(); c.translate(W * 0.5, H * 0.48); c.rotate(0.5); const L = W * 0.78, t = H * 0.17; c.fillStyle = '#5a5478'; c.fillRect(-L / 2, -t / 2, L, t); c.fillStyle = '#837da4'; c.fillRect(-L / 2, -t / 2 - t * 0.35, L, t * 0.4); c.fillStyle = '#2f2b45'; for (let i = 0; i < 9; i++) c.fillRect(-L / 2 + (i + 0.35) * L / 9, -t * 0.1, L / 20, t * 0.45); c.restore();
    } },
    drawing4: { paper: '#efeeea', draw(c, W, H) {
      paperBg(c, W, H, '#f2f1ee'); c.strokeStyle = '#3d3d3d'; c.lineWidth = 1.6; c.strokeRect(W * 0.05, H * 0.05, W * 0.9, H * 0.9); c.strokeRect(W * 0.6, H * 0.83, W * 0.35, H * 0.12);
      const s = Math.min(W, H) * 0.1; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) isoBox(c, W * 0.28 + j * s, H * (0.25 + i * 0.17), s, 1, 1, 0.8);
      const x = W * 0.62, y = H * 0.18, a = W * 0.22, b = H * 0.55; c.strokeRect(x, y, a, b); c.beginPath(); c.moveTo(x, y + b * 0.35); c.lineTo(x + a, y + b * 0.35); c.moveTo(x, y + b * 0.65); c.lineTo(x + a, y + b * 0.65); c.stroke(); [0.17, 0.5, 0.82].forEach((f) => { c.beginPath(); c.arc(x + a / 2, y + b * f, a * 0.24, 0, 7); c.stroke(); }); c.beginPath(); c.moveTo(x + a * 1.2, y); c.lineTo(x + a * 1.2, y + b); c.stroke();
    } },
  };
  reg('sign', 'Sign or poster', SAFE, [0.30, 0.45, 0.008], { main: '#dcc59c' }, 'wall', { kind: 'paper' }, (g, w, h, d, item, p) => {
    const s = SIGNS[p.kind] || SIGNS.paper;
    box(g, w, h, d - 0.0006, 0, 0, -0.0003, kindMat(item, s.wood || s.paper, { rough: 0.8 }));
    print(g, 'sign-' + (SIGNS[p.kind] ? p.kind : 'paper'), w, h, 0, h / 2, d / 2, s.draw, { px: 512, rough: 0.85 });
  });

  // ================= BOXES AND BINS =================
  function drawers(g, w, h, d, item, cols, rows, o) {
    const m = slot(item, 'main', { rough: 0.6 }), t = 0.008, z0 = -d / 2;
    box(g, w, h, 0.006, 0, 0, z0 + 0.003, m); box(g, w, t, d, 0, 0, 0, m); box(g, w, t, d, 0, h - t, 0, m);
    [-1, 1].forEach((s) => box(g, t, h, d, s * (w / 2 - t / 2), 0, 0, m));
    const iw = w - 2 * t, ih = h - 2 * t, cw = iw / cols, rh = ih / rows, fd = 0.012;
    for (let r = 1; r < rows; r++) box(g, iw, 0.004, d - 0.004, 0, t + r * rh - 0.002, -0.002, m);
    if (o.posts) for (let c = 1; c < cols; c++) box(g, 0.003, ih, d - 0.004, -iw / 2 + c * cw, t, -0.002, m);
    box(g, iw, ih, 0.004, 0, t, d / 2 - 0.05, o.inner); // contents seen through the fronts
    const lab = M.white(), R = rng(o.seed || 4), flat = K.geo('plane', () => new THREE.PlaneGeometry(1, 1));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = -iw / 2 + (c + 0.5) * cw, y = t + r * rh + 0.004, dw = cw - 0.004, dh = rh - 0.011;
      box(g, dw, dh, 0.003, x, y, d / 2 - fd, o.front);
      box(g, dw, 0.004, 0.03, x, y, d / 2 - fd - 0.016, o.front);
      if (o.stuff) box(g, dw * (0.5 + 0.4 * R()), dh * (0.25 + 0.4 * R()), 0.02, x, y + 0.004, d / 2 - fd - 0.016, o.stuff[Math.floor(R() * o.stuff.length)]);
      box(g, dw * 0.55, dh * 0.2, fd - 0.004, x, y + dh * 0.12, d / 2 - (fd - 0.004) / 2, o.front); // handle lip
      if (R() < o.label) put(g, flat, lab, x, y + dh * 0.68, d / 2 - fd + 0.0022, Math.min(dw * 0.5, 0.04), Math.min(dh * 0.34, 0.012), 1);
    }
  }
  reg('drawer_organizer', 'Small-parts cabinet', BINS, [0.31, 0.60, 0.17], { main: '#1f2740' }, 'surface', { cols: 3, rows: 10 }, (g, w, h, d, item, p) =>
    drawers(g, w, h, d, item, count(p.cols, 3, 12), count(p.rows, 10, 20), { front: mat('#cbd4db', { rough: 0.25, opacity: 0.5 }), inner: mat('#5a626d', { rough: 0.9 }), stuff: [mat('#9a9da0'), mat('#7b7469'), mat('#b0b4b6')], label: 1 }));
  reg('drawer_organizer_black', 'Black drawer cabinet', BINS, [0.75, 0.42, 0.16], { main: '#141518' }, 'surface', { cols: 9, rows: 8 }, (g, w, h, d, item, p) =>
    drawers(g, w, h, d, item, count(p.cols, 9, 16), count(p.rows, 8, 16), { posts: true, front: mat('#6f757b', { rough: 0.25, opacity: 0.55 }), inner: mat('#26282b', { rough: 0.9 }), label: 0.35, seed: 11 }));

  reg('carton', 'Cardboard box', BINS, [0.45, 0.35, 0.35], { main: '#b48a5e' }, 'floor', { open: false, label: '' }, (g, w, h, d, item, p) => {
    const m = slot(item, 'main', { rough: 0.95 }), tape = mat('#cdb48c', { rough: 0.5 }), t = 0.004;
    const label = (bw, bh, zf) => {
      if (!p.label) return;
      const s = String(p.label).slice(0, 40), lw = bw * 0.62, lh = Math.min(bh * 0.3, lw * 0.4);
      print(g, 'carton:' + s, lw, lh, 0, bh * 0.55, zf + 0.001, (c, W, H) => { txt(c, s, W / 2, H * 0.5, Math.min(H * 0.6, W * 1.5 / Math.max(3, s.length)), '#3c2a1a', { max: W * 0.95 }); }, { alpha: true, rough: 0.95 });
    };
    if (!p.open) {
      box(g, w, h - 0.003, d, 0, 0, 0, m); box(g, w * 0.998, 0.0015, 0.05, 0, h - 0.003, 0, tape);
      [-1, 1].forEach((s) => box(g, 0.003, h * 0.18 - 0.003, 0.05, s * w / 2, h * 0.82, 0, tape));
      box(g, w, 0.0015, 0.002, 0, h - 0.0015, 0, mat('#6e5236')); label(w, h, d / 2); return;
    }
    const e = Math.min(0.05, w * 0.12, d * 0.12), bw = w - 2 * e, bd = d - 2 * e, v = Math.min(h * 0.22, 0.12), bh = h - v, L = Math.hypot(e, v), a = Math.atan2(e, v);
    tray(g, bw, bh, bd, t, 0, 0, 0, m);
    [-1, 1].forEach((s) => {
      box(g, bw, L, t, 0, bh + v / 2 - L / 2, s * (bd / 2 + e / 2 - t / 2), m, { rot: [s * a, 0, 0] });
      box(g, t, L, bd, s * (bw / 2 + e / 2 - t / 2), bh + v / 2 - L / 2, 0, m, { rot: [0, 0, -s * a] });
    });
    const R = rng(21), c = [mat('#8f7455', { rough: 0.95 }), mat('#d9d5cc', { rough: 0.9 }), mat('#a9845a', { rough: 0.95 }), M.dark()];
    for (let i = 0; i < 5; i++) box(g, bw * (0.3 + 0.2 * R()), bh * (0.3 + 0.5 * R()), bd * (0.25 + 0.2 * R()), (R() - 0.5) * bw * 0.42, t, (R() - 0.5) * bd * 0.42, c[i % 4], { rot: [0, (R() - 0.5) * 0.3, 0] });
    box(g, 0.05, bh * 0.35, 0.0006, bw * 0.28, 0, bd / 2 + 0.0002, tape); label(bw, bh, bd / 2);
  });

  reg('fabric_bin', 'Fabric storage cube', BINS, [0.33, 0.33, 0.38], { main: '#1c1d22' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.98 }), hem = Math.min(0.06, h * 0.2);
    tray(g, w - 0.006, h - 0.002, d - 0.006, 0.006, 0, 0, 0, m);
    [-1, 1].forEach((s) => { box(g, w, hem, 0.004, 0, h - hem, s * (d / 2 - 0.002), m); box(g, 0.004, hem, d - 0.008, s * (w / 2 - 0.002), h - hem, 0, m); }); // folded hem
    box(g, w * 0.16, 0.012, 0.0012, 0, h - hem - 0.02, d / 2 - 0.0022, m);
  });

  reg('parts_bin', 'Open parts bin', BINS, [0.14, 0.08, 0.20], { main: '#1b1c1f' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.45 }), t = 0.003, fh = h * 0.5, cut = d * 0.3;
    box(g, w * 0.94, t, d * 0.96, 0, 0, 0, m); box(g, w, h, t, 0, 0, -d / 2 + t / 2, m); box(g, w * 0.94, fh, t, 0, 0, d / 2 - t / 2, m);
    [-1, 1].forEach((s) => { // stepped side walls
      const x = s * (w / 2 - t / 2) * 0.97; box(g, t, h, d - cut, x, 0, -cut / 2, m);
      const me = put(g, new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(cut, 0), new THREE.Vector2(cut, fh), new THREE.Vector2(0, h)]), { depth: t, bevelEnabled: false }), m, x + t / 2, 0, d / 2 - cut); me.rotation.y = -PI / 2;
      box(g, 0.006, 0.004, d - cut, s * (w / 2 - 0.003), h - 0.004, -cut / 2, m);
    });
    const R = rng(6), c = [M.steel(), mat('#8b8f93'), M.tan()];
    for (let i = 0; i < 7; i++) box(g, 0.03 + R() * 0.03, 0.012, 0.012 + R() * 0.02, (R() - 0.5) * w * 0.5, t + R() * h * 0.25, (R() - 0.5) * d * 0.6, c[i % 3], { rot: [0, R() * 3, 0] });
  });

  reg('box_stack', 'Stack of small boxes', BINS, [0.30, 0.30, 0.25], { main: '#e6e1d4' }, 'surface', { n: 6 }, (g, w, h, d, item, p) => {
    const m = slot(item, 'main', { rough: 0.9 }), n = count(p.n, 6, 20), e = h / n, R = rng(14), tape = mat('#cbb68d', { rough: 0.5 }), line = mat('#8d877a');
    for (let i = 0; i < n; i++) {
      const bw = w * (0.9 + 0.05 * R()), bd = d * (0.9 + 0.05 * R()), x = (R() - 0.5) * (w - bw), z = (R() - 0.5) * (d - bd), y = i * e;
      box(g, bw, e - 0.002, bd, x, y, z, m); box(g, bw + 0.001, 0.0015, bd + 0.001, x, y + e * 0.62, z, line);
      box(g, 0.035, e * 0.75, 0.001, x + bw * (R() - 0.5) * 0.5, y + e * 0.2, z + bd / 2 + 0.0006, tape); box(g, bw * 0.24, e * 0.28, 0.001, x - bw * 0.25, y + e * 0.18, z + bd / 2 + 0.0006, M.white());
    }
  });

  reg('crate', 'Low crate with cables', BINS, [0.38, 0.12, 0.25], { main: '#161718' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.7 }), ch = h * 0.72; tray(g, w, ch, d, 0.006, 0, 0, 0, m);
    print(g, 'crate', w * 0.62, ch * 0.8, w * 0.02, ch * 0.5, d / 2 + 0.0008, (c, W, H) => { txt(c, 'KABLI', W * 0.55, H * 0.5, H * 0.46, '#e8e6e0', { max: W * 0.8 }); }, { alpha: true });
    const R = rng(31), c = [M.white(), M.steel(), M.black(), mat('#c9c5bb')];
    for (let i = 0; i < 9; i++) box(g, 0.05 + 0.05 * R(), 0.03, 0.03 + 0.04 * R(), (R() - 0.5) * w * 0.65, h * 0.35 + R() * h * 0.2, (R() - 0.5) * d * 0.5, c[i % 4], { rot: [R() * 0.5, R() * 3, R() * 0.4] });
    for (let i = 0; i < 3; i++) ring(g, 0.05, 0.004, (i - 0.7) * w * 0.2, h * 0.7, (R() - 0.5) * 0.05, i % 2 ? M.white() : M.black(), [PI / 2 - 0.25, 0, 0], 14);
    cyl(g, 0.026, h * 0.8, -w * 0.33, h * 0.5, 0, M.red(), { seg: 12 }); cyl(g, 0.016, h * 0.1, -w * 0.33, h * 0.95, 0, M.white(), { seg: 10 });
  });

  reg('organizer_cases', 'Assortment cases', BINS, [0.35, 0.14, 0.22], { main: '#cfd8de' }, 'surface', { n: 3 }, (g, w, h, d, item, p) => {
    const n = count(p.n, 3, 8), e = h / n, m = slot(item, 'main', { rough: 0.15, opacity: 0.42 }), R = rng(17), c = [mat('#7f858b'), mat('#4b4f55'), mat('#a98a4e'), mat('#54779c')], edge = mat('#9aa4ab', { rough: 0.3 });
    for (let i = 0; i < n; i++) {
      const bw = w * (1 - (i % 2) * 0.08), bd = d * (1 - (i % 2) * 0.05), y = i * e;
      box(g, bw, e - 0.004, bd, 0, y + 0.001, 0, m); box(g, bw, 0.002, bd, 0, y, 0, edge); box(g, bw, 0.003, bd, 0, y + e * 0.68, 0, m);
      [-0.3, 0.3].forEach((f) => box(g, 0.03, e * 0.5, 0.004, f * bw, y + e * 0.35, d / 2 * (bd / d) - 0.0018, edge));
      for (let k = 0; k < 10; k++) box(g, bw * 0.15, e * (0.15 + 0.35 * R()), bd * 0.36, (-0.4 + (k % 5) * 0.2) * bw, y + 0.003, (k < 5 ? -0.24 : 0.24) * bd, c[Math.floor(R() * 4)]);
    }
  });

  // ================= SMALL ITEMS =================
  reg('bottle', 'Bottle', SMALL, [0.075, 0.27, 0.075], { main: '#dbe6ea' }, 'surface', { kind: 'water' }, (g, w, h, d, item, p) => {
    const rx = w / 2, rz = d / 2, k = p.kind, e = (r, len, y, m, r2) => { const c = ecyl(g, rx * r, rz * r, len, 0, y + len / 2, 0, m, { seg: 16, r2: r2 == null ? null : rx * r2 }); return c; };
    if (k === 'canister') {
      const m = kindMat(item, '#d9dde6', { rough: 0.35, opacity: 0.8 }), bh = h * 0.8;
      box(g, w * 0.9, bh * 0.55, d * 0.9, 0, h * 0.02, 0, mat('#8f8fb4', { rough: 0.3 })); rbox(g, w, bh, d, Math.min(w, h) * 0.08, 0, 0, 0, m);
      box(g, w * 0.12, h * 0.1, d * 0.3, -w * 0.32, bh, 0, m); box(g, w * 0.12, h * 0.1, d * 0.3, w * 0.12, bh, 0, m); box(g, w * 0.56, h * 0.05, d * 0.3, -w * 0.1, bh + h * 0.1, 0, m);
      cyl(g, Math.min(w, d) * 0.15, h * 0.2, w * 0.33, bh + h * 0.1, 0, M.white(), { seg: 14 }); box(g, w * 0.6, bh * 0.5, 0.001, 0, bh * 0.2, d / 2 + 0.0006, M.dark()); box(g, w * 0.45, bh * 0.06, 0.001, 0, bh * 0.52, d / 2 + 0.0012, M.white());
      return;
    }
    if (k === 'spray') {
      const m = kindMat(item, '#c8322b', { rough: 0.35 }); e(0.98, 0.006, 0, M.steel()); e(1, h * 0.74, 0.006, m); e(1, h * 0.06, h * 0.74 + 0.006, M.steel(), 0.62);
      e(0.72, h * 0.2 - 0.006, h * 0.8 + 0.006, M.white()); ecyl(g, rx * 1.004, rz * 1.004, h * 0.3, 0, h * 0.4, 0, M.white(), { seg: 16, open: true }); return;
    }
    if (k === 'clean') {
      const m = kindMat(item, '#eceae4', { rough: 0.4 }); e(1, h * 0.55, 0, m); e(1, h * 0.25, h * 0.55, m, 0.42); e(0.45, h * 0.2, h * 0.8, M.red(), 0.36);
      ecyl(g, rx * 1.006, rz * 1.006, h * 0.32, 0, h * 0.3, 0, M.green(), { seg: 16, open: true }); ecyl(g, rx * 1.01, rz * 1.01, h * 0.1, 0, h * 0.32, 0, M.white(), { seg: 16, open: true }); return;
    }
    const green = k === 'green', m = kindMat(item, green ? '#d6ecc0' : '#dbe6ea', { rough: 0.1, opacity: 0.45 });
    e(0.93, h * (green ? 0.6 : 0.28), h * 0.01, green ? mat('#93c52f', { rough: 0.25 }) : mat('#b9d3de', { rough: 0.15, opacity: 0.55 }));
    e(1, h * 0.66, 0, m); e(1, h * 0.2, h * 0.66, m, 0.36); e(0.36, h * 0.07, h * 0.86, m); e(0.42, h * 0.07, h * 0.93, green ? M.white() : M.blue());
    ecyl(g, rx * 1.006, rz * 1.006, h * 0.2, 0, h * 0.34, 0, green ? M.black() : mat('#7d3f78', { rough: 0.6 }), { seg: 16, open: true }); box(g, rx * 0.8, h * 0.05, 0.001, 0, h * 0.32, rz * 1.01, M.white());
  });

  reg('can_stack', 'Energy drink cans', SMALL, [0.21, 0.32, 0.07], { main: '#d98aa0' }, 'surface', {}, (g, w, h, d, item) => {
    const r = Math.min(w / 6, d / 2), ch = h / 2, al = mat('#c6cacd', { rough: 0.3, metal: 0.25 }), pink = slot(item, 'main', { rough: 0.3, metal: 0.1 });
    const can = (x, y, m, band) => {
      cyl(g, r * 0.8, ch * 0.05, x, y + ch * 0.025, 0, al, { seg: 16, r2: r }); cyl(g, r, ch * 0.85, x, y + ch * 0.475, 0, m, { seg: 16, }); cyl(g, r, ch * 0.08, x, y + ch * 0.94, 0, al, { seg: 16, r2: r * 0.82 }); cyl(g, r * 0.84, ch * 0.02, x, y + ch * 0.99, 0, al, { seg: 16 });
      box(g, r * 0.7, ch * 0.42, 0.002, x, y + ch * 0.4, r * 0.985, band);
      [-0.3, 0, 0.3].forEach((f) => box(g, r * 0.1, ch * 0.24, 0.002, x + f * r, y + ch * 0.52, r * 0.995, M.white()));
    };
    const step = w / 2 - r;
    can(-step, 0, mat('#e6e7e6', { rough: 0.3 }), M.dark()); can(0, 0, pink, mat('#8a3f58')); can(step, 0, mat('#1f7d86', { rough: 0.3 }), mat('#2f4b9c')); can(0, ch, pink, mat('#8a3f58'));
  });

  function reel(g, R, len, x, y, z, flange, wind, k) { // vertical-axis reel, y = bottom
    const t = Math.min(0.006, len * 0.12);
    cyl(g, R, t, x, y + t / 2, z, flange, { seg: 20 }); cyl(g, R, t, x, y + len - t / 2, z, flange, { seg: 20 }); cyl(g, R * (k || 0.86), len - 2 * t, x, y + len / 2, z, wind, { seg: 18 });
    cyl(g, R * 0.18, 0.001, x, y + len + 0.0003, z, M.black(), { seg: 10 });
  }
  reg('wire_spools', 'Wire reels', SMALL, [0.30, 0.18, 0.20], { main: '#1a1b1d' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.55 }), R = Math.min(w * 0.27, d / 2), n = 4, e = h / n, wm = [mat('#d8d43a'), M.white(), M.white(), M.black()], gr = [M.green(), M.black(), mat('#7a7d80'), M.black()];
    for (let i = 0; i < n; i++) { reel(g, R * (i === 3 ? 0.85 : 1), e, w / 2 - R, i * e, 0, i === 2 ? M.white() : m, wm[i], 0.9); if (i < 3) reel(g, R * 0.86, e * 0.95, -w / 2 + R * 0.86, i * e * 0.95, 0, m, gr[i], 0.9); }
  });
  reg('copper_spool', 'Copper wire spool', SMALL, [0.12, 0.16, 0.12], { main: '#b8693c' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.32, metal: 0.3 }), R = Math.min(w, d) / 2, fl = mat('#d6c9ae', { rough: 0.7 });
    reel(g, R, h, 0, 0, 0, fl, m, 0.88); for (let i = 1; i < 6; i++) cyl(g, R * 0.89, 0.0015, 0, h * i / 6, 0, mat('#8f4c28', { rough: 0.4 }), { seg: 18, open: true });
  });
  reg('filament_spool', 'Filament spool', SMALL, [0.20, 0.20, 0.07], { main: '#e4572e', accent: '#1b1c1e' }, 'surface', {}, (g, w, h, d, item) => {
    const R = Math.min(w, h) / 2, m = slot(item, 'main', { rough: 0.5 }), f = slot(item, 'accent', { rough: 0.5 }), y = h / 2;
    [-1, 1].forEach((s) => {
      cyl(g, R, 0.004, 0, y, s * (d / 2 - 0.0025), f, { axis: 'z', seg: 28 }); cyl(g, R * 0.3, 0.001, 0, y, s * (d / 2 - 0.0003), mat('#050506'), { axis: 'z', seg: 16 });
      for (let i = 0; i < 6; i++) { const a = i * PI / 3 + 0.4; cyl(g, R * 0.14, 0.001, Math.cos(a) * R * 0.62, y + Math.sin(a) * R * 0.62, s * (d / 2 - 0.0003), m, { axis: 'z', seg: 10 }); }
    });
    cyl(g, R * 0.86, d - 0.01, 0, y, 0, m, { axis: 'z', seg: 26 });
  });
  reg('speaker_cone', 'Loudspeaker driver', SMALL, [0.20, 0.10, 0.20], { main: '#17181a' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.6 }), rx = w / 2, rz = d / 2;
    ecyl(g, rx * 0.42, rz * 0.42, h * 0.22, 0, h * 0.11, 0, M.dark(), { seg: 18 }); ecyl(g, rx * 0.4, rz * 0.4, h * 0.26, 0, h * 0.35, 0, m, { seg: 20, r2: rx * 0.94 });
    ecyl(g, rx, rz, h * 0.07, 0, h * 0.515, 0, m, { seg: 26 }); ecyl(g, rx * 0.84, rz * 0.84, h * 0.02, 0, h * 0.56, 0, M.dark(), { seg: 24 });
    ecyl(g, rx * 0.34, rz * 0.34, h * 0.43, 0, h * 0.785, 0, M.white(), { seg: 18 });
  });
  reg('cup', 'Cup', SMALL, [0.09, 0.10, 0.09], { main: '#efeee9' }, 'surface', {}, (g, w, h, d, item) => {
    const r = Math.min(w * 0.38, d / 2), x = w / 2 - r, m = slot(item, 'main', { rough: 0.35, side: THREE.DoubleSide });
    cyl(g, r * 0.72, h, -x, h / 2, 0, m, { seg: 20, r2: r, open: true }); cyl(g, r * 0.72, 0.003, -x, 0.0015, 0, m, { seg: 20 }); cyl(g, r * 0.9, 0.001, -x, h * 0.72, 0, mat('#3b2417', { rough: 0.2 }), { seg: 20 });
    tube(g, [[-x + r * 0.9, h * 0.8, 0], [w / 2 - 0.004, h * 0.72, 0], [w / 2 - 0.006, h * 0.42, 0], [-x + r * 0.8, h * 0.28, 0]], 0.0035, m, { steps: 9, seg: 6 });
  });
  reg('headphones', 'Headphones', SMALL, [0.18, 0.06, 0.18], { main: '#17181a' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.6 }), r = Math.min(0.034, h * 0.5), y = h * 0.5, x = w / 2 - 0.016, pts = [];
    for (let i = 0; i <= 8; i++) { const a = PI * i / 8; pts.push([Math.cos(a) * (w / 2 - 0.007), y, -Math.sin(a) * (d * 0.62) + d * 0.12 + 0.007]); }
    tube(g, pts, 0.007, m, { steps: 18, seg: 6 });
    [-1, 1].forEach((s) => { const c = cyl(g, r, 0.024, s * (x - 0.002), y, d / 2 - r * 1.3, m, { axis: 'x', seg: 16 }); c.scale.z = r * 1.25; const c2 = cyl(g, r * 0.85, 0.014, s * (x - 0.02), y, d / 2 - r * 1.3, M.dark(), { axis: 'x', seg: 16 }); c2.scale.z = r * 1.05; });
  });
  reg('bucket', 'Cleaning bucket', SMALL, [0.32, 0.26, 0.24], { main: '#1f4fae' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.45 }), bh = h * 0.78, W = w - 0.012, D = d - 0.012, t = 0.014;
    frust(g, W * 0.82, D * 0.82, W * 0.96, D * 0.96, bh - 0.02, 0, 0, 0, m);
    [-1, 1].forEach((s) => { box(g, w, 0.03, t, 0, bh - 0.03, s * (d / 2 - t / 2), m); box(g, t, 0.03, d - 2 * t, s * (w / 2 - t / 2), bh - 0.03, 0, m); });
    box(g, W * 0.9, 0.002, D * 0.9, 0, bh - 0.02, 0, mat('#122c63', { rough: 0.8 }));
    const cl = mat('#8b7b6c', { rough: 1 }); ball(g, w * 0.2, h * 0.2, d * 0.24, -w * 0.08, h * 0.8, 0, cl, [0.3, 0.4, 0.3]); ball(g, w * 0.17, h * 0.14, d * 0.2, w * 0.12, h * 0.79, d * 0.06, cl, [0.2, 0.9, -0.4]); box(g, w * 0.24, h * 0.13, d * 0.3, 0, h * 0.74, -d * 0.1, cl, { rot: [0.4, 0.5, 0.35] });
    tube(g, [[-w / 2 + 0.006, bh - 0.02, d * 0.3], [-w * 0.3, bh * 0.55, d / 2 - 0.004], [w * 0.3, bh * 0.55, d / 2 - 0.004], [w / 2 - 0.006, bh - 0.02, d * 0.3]], 0.004, M.steel(), { steps: 12, seg: 5 });
  });
  reg('metal_case', 'Hard case on laptop', SMALL, [0.36, 0.12, 0.26], { main: '#77707d' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.5, metal: 0.1 }), b = Math.min(0.03, h * 0.28), cw = w * 0.9, cd = d * 0.88, ch = h - b;
    box(g, w, b * 0.55, d, 0, 0, 0, M.black()); box(g, w * 0.99, b * 0.38, d * 0.98, 0, b * 0.62, -d * 0.005, M.dark());
    box(g, cw, ch * 0.6, cd, 0, b, 0, m); box(g, cw - 0.004, 0.003, cd - 0.004, 0, b + ch * 0.6, 0, M.black()); frust(g, cw, cd, cw * 0.97, cd * 0.96, ch * 0.4 - 0.003, 0, b + ch * 0.6 + 0.003, 0, m);
    [-0.28, 0.28].forEach((f) => box(g, 0.03, ch * 0.32, 0.006, f * cw, b + ch * 0.42, cd / 2 + 0.002, M.steel())); box(g, cw * 0.26, 0.012, 0.012, 0, b + ch * 0.35, cd / 2 + 0.006, M.black());
  });
  reg('black_pipe', 'Black tube container', SMALL, [0.22, 0.28, 0.22], { main: '#17181a' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.45, side: THREE.DoubleSide }), rx = w / 2, rz = d / 2, o = { seg: 28, open: true };
    ecyl(g, rx * 0.96, rz * 0.96, h * 0.99, 0, h * 0.495, 0, m, o); ecyl(g, rx * 0.88, rz * 0.88, h * 0.98, 0, h * 0.5, 0, m, o); ecyl(g, rx * 0.95, rz * 0.95, 0.004, 0, 0.002, 0, m, { seg: 28 });
    const rg = put(g, K.geo('sm_rim', () => new THREE.RingGeometry(0.88, 0.96, 28, 1)), m, 0, h * 0.99, 0, rx, rz, 1, [-PI / 2, 0, 0]); rg.userData.rim = 1;
    [0.02, 0.5, 0.95].forEach((f) => ecyl(g, rx, rz, h * 0.05, 0, f * h + h * 0.025, 0, m, o));
    box(g, 0.012, 0.03, 0.002, 0, 0.005, rz * 0.995, M.yellow());
  });
  reg('white_device', 'White plastic device', SMALL, [0.30, 0.22, 0.30], { main: '#eceae4' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.4 }), gr = mat('#a5a49f');
    rbox(g, w, h * 0.72, d * 0.94, 0.02, 0, 0, 0, m); frust(g, w * 0.97, d * 0.92, w * 0.86, d * 0.78, h * 0.22, 0, h * 0.73, 0, m); box(g, w * 0.96, h * 0.012, d * 0.93, 0, h * 0.72, 0, gr);
    box(g, w * 0.3, h * 0.05, d * 0.16, 0, h * 0.95, 0, m); for (let i = 0; i < 5; i++) box(g, w * 0.3, 0.003, 0.001, w * 0.22, h * (0.2 + i * 0.05), d * 0.471, gr);
    box(g, w * 0.92, h * 0.6, d * 0.03, 0, h * 0.04, d * 0.485, m); box(g, w * 0.14, h * 0.05, 0.001, -w * 0.28, h * 0.5, d * 0.5, M.dark());
  });
  reg('plush_yellow', 'Yellow plush toy', SMALL, [0.22, 0.12, 0.14], { main: '#f3d21f' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 1 }), k = M.black(), r = M.red();
    ball(g, w * 0.24, h * 0.4, d * 0.34, -w * 0.12, h * 0.4, 0, m); ball(g, w * 0.17, h * 0.42, d * 0.33, w * 0.13, h * 0.44, d * 0.02, m); // body, head
    [[1, 0.24], [-1, 0.12]].forEach(([s, y]) => { rod(g, [w * 0.2, h * (0.5 + y), s * d * 0.16], [w * 0.4, h * (0.62 + y), s * d * 0.32], h * 0.075, m, 8); rod(g, [w * 0.38, h * (0.61 + y), s * d * 0.305], [w * 0.47, h * (0.65 + y), s * d * 0.37], h * 0.07, k, 8); });
    [[-0.3, 1], [-0.34, -1], [-0.02, 1]].forEach(([x, s]) => ball(g, w * 0.09, h * 0.16, d * 0.11, x * w, h * 0.17, s * d * 0.33, m));
    [[-0.39, 0.62, 0.5], [-0.44, 0.8, -0.3]].forEach(([x, y, a]) => box(g, w * 0.11, h * 0.22, d * 0.1, x * w, y * h - h * 0.11, -d * 0.1, m, { rot: [0, 0, a] }));
    [-1, 1].forEach((s) => { ball(g, 0.005, 0.006, 0.006, w * 0.275, h * 0.58, s * d * 0.14 + d * 0.02, k); ball(g, 0.005, 0.009, 0.009, w * 0.265, h * 0.36, s * d * 0.2 + d * 0.02, r); });
  });
  reg('backpack', 'Backpack', SMALL, [0.36, 0.55, 0.24], { main: '#1a1b1e' }, 'floor', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.95 }), s = mat('#2d2f33', { rough: 0.9 }), H = h * 0.95, W = w * 0.9;
    const arch = (aw, ah, r0, r1) => [[-aw / 2, 0, r0], [aw / 2, 0, r0], [aw / 2 * 0.94, ah, r1], [-aw / 2 * 0.94, ah, r1]];
    plate(g, arch(W, H, 0.04, w * 0.32), null, d * 0.62, 0, 0, -d * 0.36, m, 5); plate(g, arch(W * 0.9, H * 0.62, 0.05, w * 0.18), null, d * 0.14, 0, h * 0.02, -d * 0.5, m, 4); plate(g, arch(W * 0.72, H * 0.8, 0.03, w * 0.2), null, d * 0.05, 0, h * 0.05, d * 0.25, s, 4);
    [-1, 1].forEach((q) => { // shoulder straps on the front (+Z), as it leans in the photo
      [[0.09, 0.9, 0.28, 0.16, 0.6, 0.42], [0.16, 0.6, 0.42, 0.18, 0.3, 0.42], [0.18, 0.3, 0.42, 0.27, 0.08, 0.27]].forEach((v) => {
        const a = [q * v[0] * w, v[1] * h, v[2] * d], b = [q * v[3] * w, v[4] * h, v[5] * d], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const me = box(g, w * 0.15, L + 0.02, 0.014, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - (L + 0.02) / 2, (a[2] + b[2]) / 2, m); me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize());
      });
      box(g, w * 0.05, h * 0.36, d * 0.36, q * (w / 2 - w * 0.025), h * 0.04, -d * 0.05, s);
    });
    tube(g, [[-w * 0.1, h * 0.94, 0], [-w * 0.07, h - 0.007, 0], [w * 0.07, h - 0.007, 0], [w * 0.1, h * 0.94, 0]], 0.007, s, { steps: 9, seg: 6 });
    cyl(g, 0.008, 0.002, w * 0.17, h * 0.5, d * 0.46, M.orange(), { axis: 'z', seg: 10 });
  });
  reg('binder', 'Ring binder', SMALL, [0.08, 0.32, 0.29], { main: '#c8242b' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.55 }), t = 0.003;
    [-1, 1].forEach((s) => box(g, t, h, d - t, s * (w / 2 - t / 2), 0, -t / 2, m)); box(g, w, h, t, 0, 0, d / 2 - t / 2, m); box(g, w * 0.7, h * 0.94, d * 0.86, -w * 0.08, h * 0.03, -d * 0.02, M.white());
    box(g, w * 0.7, h * 0.42, 0.001, 0, h * 0.48, d / 2 + 0.0004, M.white()); lines3(g, w, h, d); cyl(g, w * 0.16, 0.001, 0, h * 0.18, d / 2 + 0.0004, M.black(), { axis: 'z', seg: 14 });
  });
  function lines3(g, w, h, d) { [0.82, 0.76, 0.6].forEach((f, i) => box(g, w * (0.5 - i * 0.08), h * 0.02, 0.001, 0, h * f, d / 2 + 0.001, M.dark())); }
  reg('papers', 'Papers', SMALL, [0.35, 0.01, 0.25], { main: '#f1f0ec' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.95 }), sh = mat('#dcdad3', { rough: 0.95 }), n = 5, R = rng(9);
    for (let i = 0; i < n; i++) box(g, w * 0.84, h / n * 0.9, d * 0.84, (R() - 0.5) * w * 0.05, i * h / n, (R() - 0.5) * d * 0.05, i % 2 ? sh : m, { rot: [0, (R() - 0.5) * 0.14, 0] });
  });
  reg('acrylic_stand', 'Acrylic stand', SMALL, [0.32, 0.26, 0.20], { main: '#dde8ec' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.06, opacity: 0.22 }), e = slot(item, 'main', { rough: 0.2, opacity: 0.6 }), t = 0.003;
    [-1, 0.1, 1].forEach((s) => { const x = s * (w / 2 - t / 2), hh = s === 1 ? h * 0.92 : h; box(g, t, hh, d, x, 0, 0, m); box(g, t, hh, t, x, 0, d / 2 - t / 2, e); box(g, t, t, d, x, hh - t, 0, e); });
    [0, 0.33, 0.66].forEach((f, i) => { const sw = i ? w / 2 * 1.1 : w - 0.006, x = i ? -w / 2 + sw / 2 : 0; box(g, sw, t, d - 0.004, x, f * h, 0, m); box(g, sw, t, t, x, f * h, d / 2 - t, e); });
    box(g, w - 0.006, h * 0.9, t, 0, 0, -d / 2 + t / 2, m);
  });

  function tree(g, x, r, H, z, m, tiers, seg) { for (let i = 0; i < tiers; i++) { const f = i / tiers, rr = r * (1 - f * 0.72), th = H / tiers, tl = tiers > 1 ? th * 1.25 : th; cyl(g, rr, tl, x, Math.min(H - tl / 2, f * H + tl / 2), z, m, { seg: seg || 10, r2: rr * (i === tiers - 1 ? 0.02 : 0.5) }); } }
  reg('trophy_row', 'Trophies and 3D prints', SMALL, [1.60, 0.38, 0.16], { main: '#eceae2' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.6 }), k = Math.min(w / 1.6, d / 0.16), y = h / 0.38, X = (f) => (f - 0.5) * w, st = mat('#a3a7ab', { rough: 0.3, metal: 0.35 }), br = mat('#5f4a34', { rough: 0.5 }), te = mat('#1f6068', { rough: 0.5 }), bl = M.blue(), pu = mat('#4b2e83', { rough: 0.5 });
    box(g, 0.13 * k, 0.17 * y, 0.05 * k, X(0.045), 0, 0, bl); box(g, 0.13 * k, 0.05 * y, 0.052 * k, X(0.045), 0.12 * y, 0, M.orange()); box(g, 0.06 * k, 0.06 * y, 0.053 * k, X(0.045), 0.035 * y, 0, M.white());
    cyl(g, 0.034 * k, 0.12 * y, X(0.145), 0.06 * y, 0, m, { seg: 14 }); tree(g, X(0.22), 0.05 * k, 0.18 * y, 0, m, 3); tree(g, X(0.3), 0.055 * k, 0.16 * y, 0, m, 1, 14);
    // trophy cup
    const tx = X(0.41); box(g, 0.08 * k, 0.03 * y, 0.08 * k, tx, 0, 0, M.black()); cyl(g, 0.03 * k, 0.03 * y, tx, 0.045 * y, 0, st, { seg: 12, r2: 0.01 * k }); cyl(g, 0.009 * k, 0.05 * y, tx, 0.085 * y, 0, st, { seg: 8 }); cyl(g, 0.02 * k, 0.05 * y, tx, 0.13 * y, 0, st, { seg: 14, r2: 0.05 * k }); cyl(g, 0.05 * k, 0.09 * y, tx, 0.2 * y, 0, st, { seg: 14, r2: 0.056 * k });
    [-1, 1].forEach((s) => ring(g, 0.03 * k, 0.006 * k, tx + s * 0.062 * k, 0.19 * y, 0, st, null, 10));
    // large printed tree with a blue star
    tree(g, X(0.55), 0.079 * k, 0.33 * y, 0, mat('#dfe1de', { rough: 0.35 }), 5, 8); cyl(g, 0.022 * k, 0.008, X(0.55), 0.358 * y, 0, bl, { axis: 'z', seg: 5 }); box(g, 0.014 * k, 0.04 * y, 0.008, X(0.55), 0.325 * y, 0, bl);
    // figurine
    const fx = X(0.67); ball(g, 0.045 * k, 0.05 * y, 0.04 * k, fx, 0.05 * y, 0, br); ball(g, 0.034 * k, 0.045 * y, 0.032 * k, fx, 0.115 * y, 0, br); ball(g, 0.023 * k, 0.026 * y, 0.023 * k, fx, 0.172 * y, 0.004, br);
    // teal box with a printed purple figure, blue figure on a card
    box(g, 0.2 * k, 0.1 * y, 0.12 * k, X(0.81), 0, 0, te); [-0.06, -0.02].forEach((o) => cyl(g, 0.012 * k, 0.004, X(0.81) + o * k, 0.05 * y, 0.062 * k, M.black(), { axis: 'z', seg: 10 })); box(g, 0.06 * k, 0.03 * y, 0.002, X(0.81) + 0.05 * k, 0.04 * y, 0.061 * k, M.dark());
    ball(g, 0.04 * k, 0.03 * y, 0.03 * k, X(0.81), 0.125 * y, 0, pu); ball(g, 0.02 * k, 0.02 * y, 0.02 * k, X(0.81) - 0.03 * k, 0.16 * y, 0, pu); ball(g, 0.018 * k, 0.018 * y, 0.018 * k, X(0.81) + 0.03 * k, 0.155 * y, 0, pu);
    box(g, 0.13 * k, 0.006, 0.1 * k, X(0.95), 0, 0, M.white()); tree(g, X(0.965), 0.025 * k, 0.1 * y, 0, bl, 1, 10); ball(g, 0.016 * k, 0.018 * y, 0.016 * k, X(0.965), 0.11 * y, 0, bl);
  });

  reg('shelf_robots', 'Robot parts', SMALL, [1.60, 0.40, 0.25], { main: '#1b1c1f', accent: '#49b83a' }, 'surface', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.55 }), G = slot(item, 'accent', { rough: 0.4 }), y = h / 0.4, k = Math.min(w / 1.6, d / 0.25), X = (f) => (f - 0.5) * w, st = M.steel(), br = mat('#8a6a44', { rough: 0.6 }), red = M.red(), dk = M.dark();
    // green drum robot on a clear plate
    box(g, 0.28 * k, 0.005, 0.2 * k, X(0.09), 0, 0, M.clear()); cyl(g, 0.055 * k, 0.09 * k, X(0.045), 0.062 * y, 0, G, { axis: 'x', seg: 18 }); box(g, 0.13 * k, 0.07 * y, 0.1 * k, X(0.12), 0.01 * y, 0, dk); box(g, 0.1 * k, 0.02 * y, 0.12 * k, X(0.12), 0.08 * y, 0, st); [-1, 1].forEach((s) => cyl(g, 0.03 * k, 0.02, X(0.13), 0.035 * y, s * 0.07 * k, m, { axis: 'z', seg: 12 }));
    // black robot arm with a red gripper
    box(g, 0.1 * k, 0.05 * y, 0.1 * k, X(0.21), 0, 0, red); cyl(g, 0.045 * k, 0.05 * y, X(0.23), 0.075 * y, 0, m, { seg: 14 });
    const arm = (a, b, t, mm) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); box(g, t, L, t, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - L / 2, 0, mm, { rot: [0, 0, -Math.atan2(b[0] - a[0], b[1] - a[1])] }); };
    arm([X(0.225), 0.08 * y], [X(0.265), 0.35 * y], 0.045 * k, m); arm([X(0.24), 0.09 * y], [X(0.3), 0.15 * y], 0.05 * k, dk); [[0, 0.385], [0, 0.335]].forEach((q) => box(g, 0.09 * k, 0.014 * y, 0.03 * k, X(0.272), q[1] * y, 0, red)); [-1, 1].forEach((s) => box(g, 0.014 * k, 0.06 * y, 0.03 * k, X(0.272) + s * 0.04 * k, 0.337 * y, 0, red));
    box(g, 0.08 * k, 0.07 * y, 0.07 * k, X(0.335), 0, 0.02 * k, mat('#cfd2d3', { rough: 0.5 })); box(g, 0.05 * k, 0.015 * y, 0.002, X(0.335), 0.04 * y, 0.0565 * k, M.blue()); box(g, 0.2 * k, 0.14 * y, 0.17 * k, X(0.415), 0, -0.02 * k, m); box(g, 0.17 * k, 0.1 * y, 0.002, X(0.415), 0.02 * y, 0.066 * k, dk);
    // green helmet over a brass-coloured jar
    cyl(g, 0.075 * k, 0.15 * y, X(0.56), 0.075 * y, 0, br, { seg: 16, r2: 0.06 * k }); box(g, 0.14 * k, 0.09 * y, 0.12 * k, X(0.575), 0, 0.04 * k, M.clear()); box(g, 0.1 * k, 0.05 * y, 0.08 * k, X(0.575), 0, 0.04 * k, st);
    const he = [0, 0, 0.18]; put(g, K.geo('sm_dome', () => new THREE.SphereGeometry(1, 16, 7, 0, PI * 2, 0, PI / 2)), G, X(0.57), 0.16 * y, 0, 0.1 * k, 0.12 * y, 0.115 * k, he); cyl(g, 0.105 * k, 0.012 * y, X(0.57), 0.16 * y, 0, G, { seg: 18, rot: he }); box(g, 0.09 * k, 0.01 * y, 0.14 * k, X(0.57) + 0.075 * k, 0.17 * y, 0, G, { rot: he }); box(g, 0.13 * k, 0.012 * y, 0.02 * k, X(0.57), 0.272 * y, 0, G, { rot: he });
    // plywood boxes and small parts
    box(g, 0.15 * k, 0.05 * y, 0.12 * k, X(0.72), 0, 0.02 * k, M.wood()); box(g, 0.12 * k, 0.035 * y, 0.09 * k, X(0.73), 0.05 * y, 0.01 * k, M.kraft(), { rot: [0, 0.2, 0] }); box(g, 0.05 * k, 0.09 * y, 0.05 * k, X(0.66), 0, -0.07 * k, dk); cyl(g, 0.012 * k, 0.12 * y, X(0.69), 0.1 * y, -0.05 * k, st, { seg: 8 });
    ring(g, 0.05 * k, 0.005, X(0.79), 0.01 * y, 0.05 * k, red, [PI / 2, 0, 0], 14);
    // dark box
    box(g, 0.26 * k, 0.16 * y, 0.22 * k, X(0.91), 0, 0, m); box(g, 0.22 * k, 0.11 * y, 0.002, X(0.91), 0.025 * y, 0.1105 * k, dk); box(g, 0.02 * k, 0.02 * y, 0.003, X(0.97), 0.03 * y, 0.112 * k, red);
  });

  // ================= WORKSHOP / FLOOR =================
  reg('trash_bin', 'Waste bin', SHOP, [0.34, 0.72, 0.30], { main: '#e8e6e0' }, 'floor', { bag: true }, (g, w, h, d, item, p) => {
    const m = slot(item, 'main', { rough: 0.55 });
    if (p.bag === false) {
      frust(g, w * 0.78, d * 0.78, w * 0.97, d * 0.97, h - 0.03, 0, 0, 0, m); box(g, w * 0.9, 0.001, d * 0.9, 0, h - 0.03, 0, mat('#55544f', { rough: 1 }));
      [-1, 1].forEach((s) => { box(g, w, 0.035, 0.014, 0, h - 0.035, s * (d / 2 - 0.007), m); box(g, 0.014, 0.035, d - 0.028, s * (w / 2 - 0.007), h - 0.035, 0, m); }); return;
    }
    const bag = mat('#1a1b1d', { rough: 0.35 }), kr = M.kraft(), top = h * 0.8;
    frust(g, w * 0.72, d * 0.72, w * 0.88, d * 0.88, h * 0.62, 0, 0, 0, m); frust(g, w * 0.84, d * 0.84, w * 0.98, d * 0.98, h * 0.14, 0, h * 0.5, 0, bag); frust(g, w, d, w * 0.9, d * 0.9, h * 0.16, 0, h * 0.64, 0, bag);
    const R = rng(12); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; ball(g, 0.03, 0.05, 0.03, Math.cos(a) * (w / 2 - 0.03), h * (0.62 + 0.08 * R()), Math.sin(a) * (d / 2 - 0.03), bag); }
    [[-0.16, -0.1, 0.22, 0.2, 0.3], [0.1, -0.2, 0.2, 0.25, -0.25], [0.18, -0.12, 0.14, 0.21, -0.5]].forEach(([x, z, bw, bh, a]) => box(g, bw * w / 0.34, Math.min(bh, h - top - 0.02 + 0.06), 0.004, x * w, top - 0.06, z * d, kr, { rot: [0.15, a, a * 0.25] }));
    ball(g, w * 0.16, h * 0.05, d * 0.18, w * 0.12, top + h * 0.02, d * 0.18, M.white(), [0.3, 0.4, 0.2]); ball(g, w * 0.13, h * 0.045, d * 0.15, -w * 0.15, top + h * 0.02, d * 0.2, mat('#cfd6da', { rough: 0.3 }), [0.1, 1, 0.4]); rod(g, [-w * 0.05, top, d * 0.05], [w * 0.1, top + h * 0.09, d * 0.1], 0.026, M.clear(), 10); cyl(g, 0.014, 0.018, w * 0.115, top + h * 0.1, d * 0.105, M.blue(), { seg: 10 });
  });

  reg('fire_extinguisher', 'Fire extinguisher', SHOP, [0.18, 0.62, 0.22], { main: '#c9201f' }, 'floor', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.3 }), k = M.black(), r = Math.min(w * 0.36, d * 0.36), x = w / 2 - r, bh = h * 0.7;
    cyl(g, r, bh, x, bh / 2 + 0.004, 0, m, { seg: 22 }); cyl(g, r * 1.01, 0.012, x, 0.006, 0, k, { seg: 22 }); put(g, K.geo('sm_dome', () => new THREE.SphereGeometry(1, 16, 7, 0, PI * 2, 0, PI / 2)), m, x, bh, 0, r, r * 0.75, r);
    cyl(g, 0.018, h * 0.09, x, bh + r * 0.75, 0, M.steel(), { seg: 10 }); box(g, 0.035, 0.035, 0.05, x, h * 0.86, 0, M.steel());
    box(g, 0.02, 0.012, d * 0.55, x, h * 0.9, d * 0.18, m, { rot: [0.12, 0, 0] }); box(g, 0.02, 0.012, d * 0.5, x, h * 0.955, d * 0.16, m, { rot: [-0.18, 0, 0] });
    box(g, r * 1.1, bh * 0.3, 0.002, x, bh * 0.45, r * 0.93, M.white()); box(g, r * 1.1, bh * 0.05, 0.003, x, bh * 0.68, r * 0.93, m);
    // hose and discharge horn
    const hx = -w / 2 + 0.024;
    tube(g, [[x - 0.015, h * 0.88, 0], [x - r * 0.9, h - 0.014, 0], [hx + 0.004, h * 0.9, 0], [hx, h * 0.55, 0]], 0.011, k, { steps: 14, seg: 7 }); cyl(g, 0.023, h * 0.5, hx, h * 0.3, 0, k, { seg: 12, r2: 0.014 });
  });

  function handleBroom(g, w, h, d, stick, head, bristle, thread) {
    const hh = Math.min(0.045, h * 0.05), br = Math.min(0.075, h * 0.08);
    for (let i = 0; i < 9; i++) { const f = (i - 4) / 4.5; box(g, w * 0.112, br + 0.01, d * (0.66 + 0.1 * (i % 2)), f * w * 0.47, 0, 0, bristle[i % bristle.length], { rot: [0, 0, -f * 0.12] }); }
    box(g, w, hh * 0.7, d * 0.6, 0, br, 0, head); frust(g, w * 0.3, d * 0.5, 0.045, 0.045, hh, 0, br + hh * 0.6, 0, head);
    cyl(g, 0.0125, h - br - hh, 0, (h + br + hh) / 2, 0, stick, { seg: 10 }); cyl(g, 0.0135, 0.09, 0, h - 0.045, 0, thread || stick, { seg: 10 });
  }
  reg('broom', 'Broom', SHOP, [0.40, 1.35, 0.12], { main: '#c69a63' }, 'floor', {}, (g, w, h, d, item) => { const m = slot(item, 'main', { rough: 0.75 }); handleBroom(g, w, h, d, m, m, [mat('#c9bda6', { rough: 1 }), mat('#4a4038', { rough: 1 }), mat('#a79a85', { rough: 1 })]); });
  reg('red_broom', 'Red broom', SHOP, [0.25, 1.30, 0.10], { main: '#cf2424' }, 'floor', {}, (g, w, h, d, item) => { const m = slot(item, 'main', { rough: 0.45 }); handleBroom(g, w, h, d, m, m, [M.black(), M.dark()], M.black()); });
  reg('dustpan', 'Long-handled dustpan', SHOP, [0.30, 0.95, 0.25], { main: '#b3b8bb' }, 'floor', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.35, metal: 0.3 }), k = M.black(), t = 0.002, ph = Math.min(0.12, h * 0.15), zb = -d / 2 + 0.02;
    box(g, w, t, d - 0.02, 0, 0, 0.01, m); box(g, w * 0.86, ph, t, 0, 0, zb, m);
    [-1, 1].forEach((s) => { const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(d - 0.03, 0), new THREE.Vector2(0, ph)]); const me = put(g, new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }), m, s * (w / 2 - 0.002) + 0.001, 0, zb); me.rotation.y = -PI / 2; });
    box(g, w * 0.86, t, d * 0.3, 0, ph - t, zb + d * 0.15, m); // rear hood
    cyl(g, 0.011, h - ph - 0.12, 0, ph + (h - ph - 0.12) / 2, zb, m, { seg: 10 }); cyl(g, 0.014, 0.13, 0, h - 0.065, zb, k, { seg: 10 }); box(g, 0.05, 0.03, 0.03, 0, ph - 0.01, zb, m);
  });
  reg('paper_roll', 'Kraft paper roll', SHOP, [0.20, 1.00, 0.20], { main: '#b58a5c' }, 'floor', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.9 }), rx = w / 2, rz = d / 2;
    ecyl(g, rx * 0.985, rz * 0.985, h, 0, h / 2, 0, m, { seg: 26 }); box(g, 0.004, h * 0.995, rz * 0.7, rx * 0.88, 0, rz * 0.38, m, { rot: [0, -0.45, 0] });
    ecyl(g, rx * 0.36, rz * 0.36, 0.002, 0, h + 0.0002, 0, mat('#3a2a1b', { rough: 1 }), { seg: 16 }); [0.55, 0.75].forEach((f) => put(g, K.geo('sm_thinring', () => new THREE.RingGeometry(0.97, 1, 24, 1)), mat('#8a6540', { rough: 1 }), 0, h + 0.0008, 0, rx * f, rz * f, 1, [-PI / 2, 0, 0]));
  });
  reg('foam_panel', 'Insulation foam panel', SHOP, [0.05, 0.70, 0.60], { main: '#7fd0d2' }, 'floor', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.95 }), me = plate(g, [[-d / 2, 0, 0.004], [d / 2, 0, 0.004], [d / 2, h * 0.94, 0.03], [d * 0.36, h, 0.02], [-d / 2, h, 0.004]], null, w, 0, 0, 0, m, 2);
    me.rotation.y = -PI / 2; me.position.x = w / 2; box(g, w * 0.4, 0.004, d * 0.5, 0, h * 0.5, 0, m);
  });
  reg('scrap_pile', 'Pile of offcuts', SHOP, [1.20, 0.42, 0.55], { main: '#c9a877', accent: '#4c78b4' }, 'floor', {}, (g, w, h, d, item) => {
    const wd = slot(item, 'main', { rough: 0.85 }), bl = slot(item, 'accent', { rough: 0.25 });
    const P = [wd, wd, mat('#a88058', { rough: 0.9 }), mat('#a88058', { rough: 0.9 }), mat('#e0d2b4', { rough: 0.85 }), mat('#8c8780', { rough: 0.8 }), bl, mat('#1c1d20', { rough: 0.35 }), mat('#dad8d2', { rough: 0.8 })];
    const R = rng(1516), n = cap(Math.round(115 * w * d / 0.66), 30, 200);
    for (let i = 0; i < n; i++) {
      const long = R() < 0.45, L = (long ? 0.22 + R() * 0.26 : 0.1 + R() * 0.2), B = long ? 0.02 + R() * 0.05 : 0.08 + R() * 0.16, t = 0.003 + R() * 0.004;
      const ry = (R() - 0.5) * (long ? 1.3 : 3), rx = (R() - 0.5) * 0.5, rz = (R() - 0.5) * 0.42, r = Math.min(Math.hypot(L, B) / 2, Math.min(w, d) * 0.48);
      const s = Math.min(1, r / (Math.hypot(L, B) / 2)), hx = (Math.abs(Math.cos(ry)) * L + Math.abs(Math.sin(ry)) * B) / 2 * s, hz = (Math.abs(Math.sin(ry)) * L + Math.abs(Math.cos(ry)) * B) / 2 * s;
      const x = (R() * 2 - 1) * Math.max(0, w / 2 - hx), z = (R() * 2 - 1) * Math.max(0, d / 2 - hz), up = (Math.sin(Math.abs(rz)) * L + Math.sin(Math.abs(rx)) * B) / 2 * s + t;
      const crest = h * (1 - 0.55 * Math.pow(Math.abs(2 * x / w), 2)) * (1 - 0.3 * Math.pow(Math.abs(2 * z / d), 2)), y = up + Math.pow(i / n, 0.8) * Math.max(0, crest - 2 * up);
      box(g, L * s, t, B * s, x, y, z, P[Math.floor(R() * P.length)], { rot: [rx, ry, rz] });
    }
    // laser-cut frame with openings leaning at the front, as in the photo
    const fw = Math.min(0.34, w * 0.4), fh = Math.min(0.4, h * 0.95), sl = mat('#e0d2b4', { rough: 0.85 }), cells = [];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { const x0 = -fw / 2 + 0.03 + i * (fw - 0.04) / 2, y0 = 0.03 + j * (fh - 0.04) / 3; cells.push([[x0, y0], [x0 + (fw - 0.1) / 2, y0], [x0 + (fw - 0.1) / 2, y0 + (fh - 0.13) / 3], [x0, y0 + (fh - 0.13) / 3]]); }
    const fr = plate(g, [[-fw / 2, 0], [fw / 2, 0], [fw / 2, fh], [-fw / 2, fh]], cells, 0.004, -w / 2 + fw / 2 + 0.04, 0.002, d / 2 - 0.02, sl, 1); fr.rotation.x = -0.6;
  });
  reg('plywood_sheet', 'Plywood offcut', SHOP, [0.45, 0.006, 0.35], { main: '#dcc8a4' }, 'floor', { cutout: true }, (g, w, h, d, item, p) => {
    const m = slot(item, 'main', { rough: 0.8, tex: 'wood' });
    const hole = p.cutout === false ? null : [[[-w * 0.05, -d * 0.32], [w * 0.38, -d * 0.32], [w * 0.38, d * 0.2], [-w * 0.05, d * 0.2]]];
    const me = plate(g, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], hole, h, 0, 0, 0, m, 1); me.rotation.x = -PI / 2;
  });
  reg('panel_leaning', 'Leaning board', SHOP, [0.80, 1.60, 0.12], { main: '#c4c5c3' }, 'floor', {}, (g, w, h, d, item) => {
    const t = Math.min(0.02, d * 0.4), a = Math.asin(cap((d - t) / h, 0, 0.9)), L = (h - t * Math.sin(a)) / Math.cos(a), m = slot(item, 'main', { rough: 0.6 }), r = [-a, 0, 0];
    box(g, w, L, t, 0, h / 2 - L / 2, 0, m, { rot: r }); // foot forward (+Z), head against the wall (-Z)
    const o = t / 2 + 0.0004; [-1, 1].forEach((s) => box(g, 0.012, L * 0.995, 0.0008, s * (w / 2 - 0.006), h / 2 - L * 0.4975 + Math.sin(a) * o, Math.cos(a) * o, mat('#8d8e8c'), { rot: r }));
  });
  reg('smd_reel', 'SMD component reel', SHOP, [0.38, 0.38, 0.05], { main: '#2563b8' }, 'floor', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.45 }), R = Math.min(w, h) / 2, y = h / 2, k = M.black(), t = 0.0025;
    [-1, 1].forEach((s) => {
      const z = s * (d / 2 - t / 2 - 0.001), zo = s * (d / 2 - 0.0006), rot = s > 0 ? [0, 0, 0] : [0, PI, 0];
      cyl(g, R, t, 0, y, z, m, { axis: 'z', seg: 40 });
      for (let i = 0; i < 3; i++) { const sec = K.geo('sm_sector' + i, () => new THREE.RingGeometry(0.42, 0.78, 10, 1, i * PI * 2 / 3 + 0.35, 1.25)); put(g, sec, k, 0, y, zo, R, R, 1, rot);
        for (let j = 1; j < 5; j++) { const a = i * PI * 2 / 3 + 0.35 + j * 0.25; box(g, R * 0.34, 0.002, 0.0004, s * Math.cos(a) * R * 0.6, y + Math.sin(a) * R * 0.6 - 0.001, s * (d / 2 - 0.0004), mat('#60656b'), { rot: [0, 0, s * a] }); } }
      cyl(g, R * 0.075, 0.0004, 0, y, s * (d / 2 - 0.0004), k, { axis: 'z', seg: 14 });
    });
    cyl(g, R * 0.86, d - 0.008, 0, y, 0, k, { axis: 'z', seg: 32 }); box(g, R * 0.5, R * 0.3, 0.0004, -R * 0.42, y + R * 0.4, d / 2 - 0.0002, M.white(), { rot: [0, 0, 0.75] });
  });
  reg('metal_poles', 'Leaning aluminium tubes', SHOP, [0.10, 2.20, 0.10], { main: '#b9bdc0' }, 'floor', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.3, metal: 0.35 }), a = w / 2, b = d / 2;
    [[-0.6, 0.6, 0.0, -0.75, 0.0165, 1], [0.2, 0.7, 0.62, -0.7, 0.0165, 0.96], [0.66, 0.1, -0.62, -0.72, 0.012, 0.9]].forEach(([x0, z0, x1, z1, r, f]) => { rod(g, [x0 * a, 0.003, z0 * b], [x1 * a, h * f - 0.002, z1 * b], Math.min(r, w * 0.17), m, 12); });
  });
  reg('cable_coil', 'Coiled cable', SHOP, [0.35, 0.05, 0.35], { main: '#17181a' }, 'floor', {}, (g, w, h, d, item) => {
    const m = slot(item, 'main', { rough: 0.55 }), r = Math.min(0.0045, h * 0.2), R = rng(3), pts = [], n = 44;
    for (let i = 0; i <= n; i++) { const a = i / 11 * PI * 2, k = 0.88 + 0.12 * Math.sin(i * 0.9 + 1) * R(); pts.push([Math.cos(a) * (w / 2 - r) * k, r + (h - 3 * r) * (i / n) * (0.6 + 0.4 * R()), Math.sin(a) * (d / 2 - r) * k]); }
    pts.push([w * 0.47, r * 1.2, d * 0.2], [w * 0.46, r * 1.2, d * 0.44]);
    tube(g, pts, r, m, { steps: 130, seg: 5 }); box(g, 0.02, Math.min(0.018, h), 0.035, w / 2 - 0.02, 0, d / 2 - 0.0175, m);
  });
})();
