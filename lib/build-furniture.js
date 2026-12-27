/* Furniture builders: tables, seating, storage, boards, fixtures. Front = +Z, back = -Z. Units: metres. */
(function () {
  const RE = window.RE, K = RE.kit, B = RE.builders, PI = Math.PI;
  const R90 = PI / 2, rad = (a) => (a * PI) / 180;

  // ---------------------------------------------------------------- helpers
  function def(type, label, category, w, h, d, colors, build, props, mount) {
    RE.catalog[type] = { label, category, size: { w, h, d }, colors, mount: mount || 'floor', props: props || {} };
    B[type] = function (item) {
      const g = new THREE.Group(), s = item.size;
      build(g, item, s.w, s.h, s.d, Object.assign({}, RE.catalog[type].props, item.props), (n, o) => K.slot(item, n, o));
      return g;
    };
  }
  const chrome = () => K.mat('#c9ccd0', { rough: 0.22, metal: 0.8 });
  const steel = () => K.mat('#a3a5a6', { rough: 0.35, metal: 0.7 });
  const alu = () => K.mat('#b9bec0', { rough: 0.4, metal: 0.55 });
  const black = () => K.mat('#1b1c1e', { rough: 0.75 });
  const red = () => K.mat('#c3202a', { rough: 0.45 });

  // Rounded-rectangle outline in plan; radii per corner: bl, br (back), fr, fl (front), left/right seen from the front
  function rr(x0, x1, z0, z1, r) {
    const out = [];
    const c = (cx, cz, q, a0, px, pz) => {
      if (!q) { out.push([px, pz]); return; }
      const n = q > 0.05 ? 10 : 4;
      for (let i = 0; i <= n; i++) { const a = rad(a0 + (90 * i) / n); out.push([cx + q * Math.cos(a), cz + q * Math.sin(a)]); }
    };
    const bl = r.bl || 0, br = r.br || 0, fr = r.fr || 0, fl = r.fl || 0;
    c(x0 + bl, z0 + bl, bl, 180, x0, z0);
    c(x1 - br, z0 + br, br, 270, x1, z0);
    c(x1 - fr, z1 - fr, fr, 0, x1, z1);
    c(x0 + fl, z1 - fl, fl, 90, x0, z1);
    return out;
  }
  // Slab with texture scale k (repeats per metre)
  function slabT(g, pts, t, y, m, k) {
    const me = K.slab(g, pts, t, y, m), u = me.geometry.attributes.uv;
    if (k && u) for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k, u.getY(i) * k);
    return me;
  }
  // Table top: thin laminate face over a coloured edge band
  function laminate(g, w, d, t, y, face, edge, round, speckled) {
    const r = Math.min(0.3, d * 0.42, w * 0.4);
    const pts = rr(-w / 2, w / 2, -d / 2, d / 2, { fr: round === 'right' ? r : 0.006, fl: round === 'left' ? r : 0.006 });
    K.slab(g, pts, t - 0.0015, y - t, edge);
    slabT(g, pts, 0.0015, y - 0.0015, face, speckled ? 2.2 : 1);
  }
  // Profile [[z,y],...] extruded along X from x0 to x1
  function prism(g, pts, x0, x1, m) {
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(-p[0], p[1])));
    const e = new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false });
    e.rotateY(R90);
    const me = new THREE.Mesh(e, m);
    me.position.x = x0; g.add(me);
    return me;
  }
  // Pipe along a polyline with rounded corners (exact, no spline overshoot)
  function pipe(g, pts, r, m, bend, seg) {
    seg = seg || 7; bend = bend || 0;
    const V = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), P = [V[0]];
    for (let i = 1; i < V.length - 1; i++) {
      const p = V[i], a = V[i - 1].clone().sub(p), b = V[i + 1].clone().sub(p);
      const la = a.length(), lb = b.length(), q = Math.min(bend, la * 0.49, lb * 0.49);
      if (q < 1e-4) { P.push(p); continue; }
      const A = p.clone().addScaledVector(a, q / la), C = p.clone().addScaledVector(b, q / lb);
      for (let k = 0; k <= 4; k++) {
        const t = k / 4, s = 1 - t;
        P.push(new THREE.Vector3(s * s * A.x + 2 * s * t * p.x + t * t * C.x, s * s * A.y + 2 * s * t * p.y + t * t * C.y, s * s * A.z + 2 * s * t * p.z + t * t * C.z));
      }
    }
    P.push(V[V.length - 1]);
    const n = P.length, pos = [], nor = [], uv = [], idx = [];
    let N = null;
    for (let i = 0; i < n; i++) {
      const T = P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize();
      if (!N) N = Math.abs(T.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      N = N.clone().addScaledVector(T, -N.dot(T)).normalize();
      const Q = new THREE.Vector3().crossVectors(T, N);
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * 2 * PI, c = Math.cos(a), s = Math.sin(a);
        const x = N.x * c + Q.x * s, y = N.y * c + Q.y * s, z = N.z * c + Q.z * s;
        nor.push(x, y, z); pos.push(P[i].x + x * r, P[i].y + y * r, P[i].z + z * r); uv.push(j / seg, i / n);
        if (i < n - 1 && j < seg) { const o = i * (seg + 1) + j, u = o + seg + 1; idx.push(o, o + 1, u, o + 1, u + 1, u); }
      }
    }
    return meshOf(g, pos, nor, uv, idx, m);
  }
  function meshOf(g, pos, nor, uv, idx, m) {
    const e = new THREE.BufferGeometry();
    e.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    if (nor) e.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
    e.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    e.setIndex(idx);
    if (!nor) e.computeVertexNormals();
    const me = new THREE.Mesh(e, m); g.add(me);
    return me;
  }
  // Upholstery pad in the XY plane facing +Z: rounded outline, soft edge. o: x,y,z,rot,bx,by (bend), e (squareness), lo
  function pad(g, w, h, t, m, o) {
    const pr = o.lo ? [[0, 1], [0.6, 1], [0.96, 0.9], [1, 0]] : [[0, 1], [0.5, 1], [0.86, 0.85], [0.97, 0.45], [1, 0]];
    const rings = pr.concat(pr.slice(0, -1).reverse().map((q) => [q[0], -q[1]])), S = 20, e = o.e || 0.5;
    const pos = [], uv = [], idx = [];
    rings.forEach((q, k) => {
      for (let i = 0; i <= S; i++) {
        const a = ((i % S) / S) * 2 * PI, c = Math.cos(a), s = Math.sin(a);
        const x = Math.sign(c) * Math.pow(Math.abs(c), e) * q[0], y = Math.sign(s) * Math.pow(Math.abs(s), e) * q[0];
        pos.push((x * w) / 2, (y * h) / 2, (q[1] * t) / 2 + (o.bx || 0) * x * x + (o.by || 0) * y * y);
        uv.push(x, y);
        if (k < rings.length - 1 && i < S) { const p = k * (S + 1) + i, u = p + S + 1; idx.push(p, u, u + 1, p, u + 1, p + 1); }
      }
    });
    const me = meshOf(g, pos, null, uv, idx, m), n = me.geometry.attributes.normal;
    for (let k = 0; k < rings.length; k++) {
      const a = k * (S + 1), b = a + S, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1;
      n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
    }
    me.position.set(o.x || 0, o.y || 0, o.z || 0);
    if (o.rot) me.rotation.set(o.rot[0], o.rot[1] || 0, o.rot[2] || 0);
    return me;
  }
  // Move a mesh vertically so its highest point is exactly y
  function topAt(me, y) {
    me.updateMatrix();
    const p = me.geometry.attributes.position, v = new THREE.Vector3();
    let hi = -1e9;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(me.matrix); if (v.y > hi) hi = v.y; }
    me.position.y += y - hi;
    return me;
  }
  // n points around a star that exactly touches a W x D rectangle; one point at the front
  function star(n, W, D) {
    const p = [];
    for (let i = 0; i < n; i++) { const a = R90 + (i * 2 * PI) / n; p.push([Math.cos(a), Math.sin(a)]); }
    const mx = Math.max(...p.map((q) => q[0])), mz = Math.min(...p.map((q) => q[1])), sz = D / (1 - mz);
    return { pts: p.map((q) => [(q[0] / mx) * (W / 2), -D / 2 + (q[1] - mz) * sz]), cz: -D / 2 - mz * sz };
  }
  // Arched steel pull handle, total projection 0.028
  function handle(g, x, y, z, l, m) {
    pipe(g, [[x, y - l / 2, z], [x, y - l * 0.28, z + 0.022], [x, y + l * 0.28, z + 0.022], [x, y + l / 2, z]], 0.006, m, 0.04, 6);
  }
  function txt(g, s, x, y, mm, col, font, align) { // ctx is scaled to metres
    g.save(); g.translate(x, y); g.scale(0.001, 0.001);
    g.fillStyle = col; g.font = (font || 'bold') + ' ' + mm + 'px Arial, sans-serif'; g.textAlign = align || 'center'; g.textBaseline = 'middle';
    g.fillText(s, 0, 0); g.restore();
  }
  function disc(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 2 * PI); g.fill(); }
  function perforation(g, w, h, x, y, z, ry) {
    K.decal(g, w, h, x, y, z, 'perforated', (c, W, H) => {
      c.fillStyle = 'rgba(38,40,42,.85)';
      const p = W / 20;
      for (let j = 1; j * p < H - p / 2; j++) for (let i = 1; i < 20; i++) { c.beginPath(); c.arc(i * p, j * p, p * 0.24, 0, 2 * PI); c.fill(); }
    }, { px: 512, alpha: true, rot: [0, ry, 0] });
  }

  // ---------------------------------------------------------------- steel underframe shared by benches and desks
  function underframe(g, w, T, d, m, drawer, light) {
    const off = Math.min(0.2, w * 0.2), dk = black();
    const tx = Math.min(0.2, w * 0.18), ph = Math.min(0.38, T * 0.6), pd = Math.min(0.46, d * 0.58), pz = -d * 0.08;
    [-1, 1].forEach((s) => {
      const x = s * (w / 2 - off), fl = d * 0.84 - 0.06;
      K.box(g, 0.06, 0.035, fl, x, 0, 0, m);
      [-1, 1].forEach((e) => K.cyl(g, 0.03, 0.035, x, 0.0175, (e * fl) / 2, dk, { seg: 12 }));
      K.cyl(g, 0.021, T - 0.035, x, 0.035 + (T - 0.035) / 2, -d * 0.1, m, { seg: 12 });
      K.cyl(g, 0.021, T - 0.035, x, 0.035 + (T - 0.035) / 2, -d * 0.1 - 0.06, m, { seg: 12 });
      K.box(g, 0.05, 0.03, d * 0.72, x, T - 0.03, 0, m);
      // perforated side pedestal (PC holder)
      const xa = x + s * 0.035, xb = x - s * tx, y0 = T - 0.03 - ph;
      [[xa, s], [xb, -s]].forEach((q) => {
        K.box(g, 0.002, ph, pd, q[0], y0, pz, m);
        perforation(g, pd, ph, q[0] + 0.002, y0 + ph / 2, pz, R90);
        perforation(g, pd, ph, q[0] - 0.002, y0 + ph / 2, pz, -R90);
      });
      K.box(g, Math.abs(xa - xb), 0.012, pd, (xa + xb) / 2, y0, pz, m);
      K.box(g, Math.abs(xa - xb), ph * 0.9, 0.002, (xa + xb) / 2, y0, pz - pd / 2 + 0.001, m);
    });
    K.box(g, w - 2 * off, 0.05, 0.025, 0, T - 0.06, -d * 0.36, m);
    if (drawer && w > 0.9) {
      const dw = Math.min(0.62, w - 0.85), dd = Math.min(0.42, d * 0.55), z1 = d / 2 - 0.03, dx = 0;
      K.box(g, dw, 0.004, dd, dx, T - 0.055, z1 - dd / 2, m);
      [-1, 1].forEach((s) => K.box(g, 0.012, 0.05, dd, dx + s * (dw / 2 - 0.006), T - 0.055, z1 - dd / 2, m));
      K.box(g, dw + 0.02, 0.055, 0.014, dx, T - 0.058, z1 - 0.007, light);
      K.box(g, 0.09, 0.022, 0.002, dx, T - 0.042, z1 + 0.001, dk);
    }
  }

  // ---------------------------------------------------------------- lab bench console panels
  // element: [type, x, y, colour]; x in native panel metres, y metres from the top of the panel strip (strip is about 0.25 high)
  const Y = '#e0c31f', RD = '#c3202a', BU = '#2a55a5', BK = '#1c1c1e';
  const NATIVE = { power: 0.42, blank: 0.2, psu: 0.32, meters: 0.34, sockets: 0.22, gen: 0.24, counter: 0.28, cee: 0.13, amp: 0.38 };
  const PARTS = {
    power: [
      ...[0, 1, 2].flatMap((r) => [0, 1].map((c) => ['brass', 0.03 + c * 0.03, 0.065 + r * 0.043])),
      ['jk', 0.024, 0.2, BU], ['jk', 0.042, 0.2, Y], ['jk', 0.06, 0.2, BU], ['jk', 0.024, 0.22, BU], ['jk', 0.042, 0.22, BK], ['jk', 0.06, 0.22, BU],
      ['estop', 0.105, 0.07], ['sw', 0.105, 0.115], ['brk', 0.175, 0.062], ['led', 0.21, 0.034], ['led', 0.223, 0.034],
      ['sock', 0.155, 0.13], ['sock', 0.21, 0.13], ['sock', 0.155, 0.19], ['sock', 0.21, 0.19],
      ['jk', 0.09, 0.17, BU], ['jk', 0.105, 0.17, Y], ['jk', 0.09, 0.19, BU], ['jk', 0.105, 0.19, Y], ['jk', 0.09, 0.21, BK], ['jk', 0.105, 0.21, BU],
      ['sw', 0.28, 0.035], ['sock', 0.28, 0.077], ['sock', 0.28, 0.132], ['sock', 0.28, 0.19],
      ['sw', 0.385, 0.035], ['jk', 0.345, 0.035, BK],
      ...[0, 1, 2, 3].flatMap((r) => [['jk', 0.34, 0.08 + r * 0.04, r % 2 ? Y : BK], ['jk', 0.365, 0.08 + r * 0.04, Y], ['jk', 0.39, 0.08 + r * 0.04, r % 2 ? RD : BK]]),
    ],
    sockets: [
      ['sw', 0.03, 0.035], ['sw', 0.1, 0.035],
      ...[0, 1, 2, 3].flatMap((r) => [['jk', 0.02, 0.08 + r * 0.04, r % 2 ? BK : Y], ['jk', 0.045, 0.08 + r * 0.04, r % 2 ? RD : Y]]),
      ['sock', 0.1, 0.077], ['sock', 0.1, 0.132], ['sock', 0.1, 0.19],
      ...[0, 1, 2].flatMap((r) => [0, 1].map((c) => ['brass', 0.16 + c * 0.03, 0.065 + r * 0.043])),
      ['jk', 0.16, 0.2, BU], ['jk', 0.18, 0.2, Y], ['jk', 0.16, 0.22, BK], ['jk', 0.18, 0.22, BU],
    ],
    meters: [
      ['meter', 0.05, 0.055], ['meter', 0.115, 0.055], ['meter', 0.18, 0.055], ['meter', 0.245, 0.055],
      ['knob', 0.17, 0.155], ['jk', 0.03, 0.19, BK], ['jk', 0.05, 0.19, RD], ['jk', 0.07, 0.19, RD], ['jk', 0.09, 0.19, BU],
      ['jk', 0.27, 0.13, Y], ['jk', 0.295, 0.13, BK], ['jk', 0.27, 0.165, Y], ['jk', 0.295, 0.165, BK], ['jk', 0.27, 0.2, RD], ['jk', 0.295, 0.2, BK],
    ],
    cee: [['led', 0.045, 0.025], ['led', 0.065, 0.025], ['led', 0.085, 0.025], ['brk', 0.065, 0.06], ['cee', 0.065, 0.135], ...[BK, BK, BK, BU, Y].map((c, i) => ['jk', 0.025 + i * 0.02, 0.215, c])],
    psu: [], gen: [], counter: [], blank: [], amp: [],
  };
  const FACE = { // whole-panel artwork; ctx in metres, pw = drawn panel width, ph = height
    psu(g, pw) {
      const x = 0.022, w = pw - 0.044;
      g.fillStyle = '#d8d9d5'; g.fillRect(x, 0.06, w, 0.135); g.strokeStyle = '#74787a'; g.lineWidth = 0.002; g.strokeRect(x, 0.06, w, 0.135);
      g.fillStyle = '#14161c'; g.fillRect(x + 0.012, 0.068, w - 0.024, 0.05); g.fillStyle = '#262b38'; g.fillRect(x + 0.02, 0.076, w - 0.04, 0.03);
      txt(g, 'DC POWER SUPPLY', x + w / 2, 0.125, 6, '#33363a');
      for (let i = 0; i < 4; i++) { disc(g, x + w * (0.24 + i * 0.18), 0.147, 0.011, '#9a9d9c'); disc(g, x + w * (0.24 + i * 0.18), 0.147, 0.008, '#eceded'); }
      for (let i = 0; i < 6; i++) disc(g, x + w * (0.22 + i * 0.12), 0.18, 0.0042, i % 3 === 1 ? '#c3202a' : '#202124');
      g.fillStyle = '#eee'; g.fillRect(x + 0.008, 0.14, 0.016, 0.01); g.fillRect(x + 0.008, 0.165, 0.016, 0.01);
    },
    counter(g, pw) {
      const x = 0.022, w = pw - 0.044;
      g.fillStyle = '#7d8083'; g.fillRect(x, 0.09, w, 0.08); g.fillStyle = '#c2c4c2'; g.fillRect(x + 0.004, 0.13, w - 0.008, 0.036);
      g.fillStyle = '#1a0708'; g.fillRect(x + 0.01, 0.096, w * 0.62, 0.028); txt(g, '8.8.8 0', x + w * 0.27, 0.111, 20, '#ff3b30', 'bold');
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 3 ? '#efefec' : '#555a5e'; g.fillRect(x + 0.012 + (i * (w - 0.05)) / 9, 0.142, 0.012, 0.008); }
      disc(g, x + w - 0.018, 0.112, 0.008, '#c9c9c5'); disc(g, x + w - 0.018, 0.15, 0.008, '#c9c9c5');
    },
    gen(g, pw) {
      const x = 0.016, w = pw - 0.032;
      g.fillStyle = '#d5d7d3'; g.fillRect(x, 0.07, w, 0.115); g.strokeStyle = '#777'; g.lineWidth = 0.0016; g.strokeRect(x, 0.07, w, 0.115);
      g.fillStyle = '#0f1a2c'; g.fillRect(x + 0.008, 0.08, w * 0.42, 0.055); g.strokeStyle = '#46a5d8'; g.lineWidth = 0.0016; g.beginPath();
      for (let i = 0; i <= 24; i++) { const a = x + 0.012 + (i / 24) * (w * 0.42 - 0.008), b = 0.108 + 0.014 * Math.sin(i * 0.8); i ? g.lineTo(a, b) : g.moveTo(a, b); }
      g.stroke();
      for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { g.fillStyle = (r + c) % 4 ? '#f2f2ee' : '#7f91a3'; g.fillRect(x + w * 0.5 + c * w * 0.075, 0.085 + r * 0.018, w * 0.055, 0.01); }
      disc(g, x + w * 0.93, 0.1, 0.009, '#83878a');
      for (let i = 0; i < 4; i++) disc(g, x + w * (0.12 + i * 0.12), 0.163, 0.005, '#c9a552');
      txt(g, 'DIGITAL SIGNAL', pw / 2, 0.04, 7, '#44484a');
    },
    amp(g, pw, ph) {
      g.fillStyle = '#2f333b'; g.fillRect(0.004, 0.004, pw - 0.008, ph - 0.008);
      g.fillStyle = '#15161a'; g.fillRect(pw * 0.32, 0.07, pw * 0.6, 0.055); g.fillStyle = '#30343d'; g.fillRect(pw * 0.52, 0.08, pw * 0.2, 0.03);
      disc(g, pw * 0.37, 0.097, 0.004, '#ff4030'); txt(g, 'AMPLIFIER', pw * 0.62, 0.06, 7, '#8d9299');
    },
    blank() {},
  };
  function drawPart(g, e, x, q) {
    const y = e[2];
    switch (e[0]) {
      case 'sock': {
        const s = 0.05 * q;
        g.fillStyle = '#8f9292'; g.fillRect(x - s / 2 - 0.001, y - s / 2 - 0.001, s + 0.003, s + 0.003);
        g.fillStyle = '#f2f1ea'; g.fillRect(x - s / 2, y - s / 2, s, s);
        disc(g, x, y, 0.0205 * q, '#c9c8c0'); disc(g, x, y, 0.0185 * q, '#e2e1d9');
        disc(g, x - 0.009 * q, y, 0.003 * q, '#2a2a2a'); disc(g, x + 0.009 * q, y, 0.003 * q, '#2a2a2a');
        g.fillStyle = '#8c8c86'; g.fillRect(x - 0.003, y - 0.0195 * q, 0.006, 0.005); g.fillRect(x - 0.003, y + 0.0145 * q, 0.006, 0.005);
        break;
      }
      case 'jk': disc(g, x, y, 0.0068, '#6f7374'); disc(g, x, y, 0.0056, e[3]); disc(g, x, y, 0.002, '#0b0b0b'); break;
      case 'led': disc(g, x, y, 0.004, '#ff4a3a'); break;
      case 'brk':
        g.fillStyle = '#eeeeea'; g.fillRect(x - 0.04 * q, y - 0.017, 0.08 * q, 0.034); g.strokeStyle = '#8a8d8d'; g.lineWidth = 0.001; g.strokeRect(x - 0.04 * q, y - 0.017, 0.08 * q, 0.034);
        for (let i = 0; i < 4; i++) { g.fillStyle = i < 3 ? '#d86a3a' : '#23272b'; g.fillRect(x + (-0.033 + i * 0.018) * q, y - 0.004, 0.01 * q, 0.009); }
        break;
      case 'meter':
        g.fillStyle = '#17181a'; g.fillRect(x - 0.021 * q, y - 0.021, 0.042 * q, 0.042); g.fillStyle = '#f6f5ee'; g.fillRect(x - 0.018 * q, y - 0.018, 0.036 * q, 0.027);
        g.strokeStyle = '#222'; g.lineWidth = 0.0012; g.beginPath(); g.arc(x, y + 0.016, 0.022 * q, PI * 1.25, PI * 1.75); g.stroke();
        g.beginPath(); g.moveTo(x, y + 0.009); g.lineTo(x - 0.01 * q, y - 0.01); g.stroke();
        break;
      case 'knob': disc(g, x, y, 0.046 * q, '#9da1a2'); for (let i = 0; i < 24; i++) { const a = rad(130 + i * 12.2); disc(g, x + Math.cos(a) * 0.05 * q, y + Math.sin(a) * 0.05 * q, 0.0013, '#303335'); } break;
      default: disc(g, x, y, 0.011, '#8b8f90');
    }
  }
  function consolePanels(sub, W, H, list, bg) { // sub: group centred on the panel face, facing +Z
    const tot = list.reduce((a, k) => a + (NATIVE[k] || 0.2), 0) || 1, k = W / tot, q = Math.min(1, k);
    const X = []; let x = 0;
    list.forEach((n) => { const pw = (NATIVE[n] || 0.2) * k; X.push([n, x, pw]); x += pw; });
    K.decal(sub, W, H, 0, 0, 0.0015, ['bench', list.join('.'), Math.round(W * 20), bg].join(':'), (g, cw) => {
      const S = cw / W; g.scale(S, S);
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      X.forEach(([n, x0, pw]) => {
        g.save(); g.translate(x0, 0);
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0.003, 0.003, pw - 0.006, H - 0.006);
        g.strokeStyle = '#6c7071'; g.lineWidth = 0.0018; g.strokeRect(0.002, 0.002, pw - 0.004, H - 0.004);
        [0.009, pw - 0.009].forEach((a) => [0.009, H - 0.009].forEach((b) => disc(g, a, b, 0.0028, '#5f6364')));
        if (n !== 'amp') txt(g, 'iskra', pw / 2, 0.011, 8, '#3c4042');
        (FACE[n] || FACE.blank)(g, pw, H);
        (PARTS[n] || []).forEach((e) => drawPart(g, e, e[1] * k, q));
        g.restore();
      });
    }, { px: 2048, rough: 0.6 });
    const brass = K.mat('#b8904a', { rough: 0.35, metal: 0.7 }), rd = red(), lit = K.mat('#e23a2c', { emissive: '#ff2a18', glow: 0.7 }), grey = K.mat('#c9cbc9', { rough: 0.5 });
    X.forEach(([n, x0]) => (PARTS[n] || []).forEach((e) => {
      const px = -W / 2 + x0 + e[1] * k, py = H / 2 - e[2];
      if (e[0] === 'brass') { K.cyl(sub, 0.0085, 0.026, px, py, 0.013, brass, { axis: 'z', seg: 8 }); K.cyl(sub, 0.0055, 0.01, px, py, 0.031, brass, { axis: 'z', seg: 8 }); }
      else if (e[0] === 'estop') { K.cyl(sub, 0.009, 0.014, px, py, 0.007, grey, { axis: 'z', seg: 10 }); K.cyl(sub, 0.016, 0.012, px, py, 0.02, rd, { axis: 'z', seg: 12 }); }
      else if (e[0] === 'sw') K.box(sub, 0.016, 0.02, 0.008, px, py - 0.01, 0.004, lit);
      else if (e[0] === 'knob') { K.cyl(sub, 0.036 * q, 0.008, px, py, 0.004, grey, { axis: 'z', seg: 20 }); K.cyl(sub, 0.027 * q, 0.024, px, py, 0.02, grey, { axis: 'z', seg: 16, r2: 0.024 * q }); }
      else if (e[0] === 'cee') {
        K.box(sub, 0.068 * q, 0.072, 0.018, px, py - 0.036, 0.009, rd);
        K.cyl(sub, 0.03 * q, 0.02, px, py, 0.027, rd, { axis: 'z', seg: 14 });
        K.box(sub, 0.044 * q, 0.012, 0.024, px, py + 0.026, 0.026, rd);
      }
    }));
  }

  // ---------------------------------------------------------------- tables
  def('lab_bench', 'Lab bench (Iskra)', 'Tables', 1.8, 1.05, 0.85, { main: '#d3d2d6', console: '#b9bdbd', edge: '#2e2f31', legs: '#a9adaf' }, (g, it, w, h, d, p, S) => {
    const con = p.console !== false && h > 0.5, ch = con ? 0.3 : 0, T = h - ch, cd = Math.min(0.28, d * 0.5), t = 0.03;
    const edge = S('edge', { rough: 0.6 }), body = S('console', { rough: 0.55 }), legs = S('legs', { rough: 0.5, metal: 0.25 });
    laminate(g, w, d, t, T, S('main', { rough: 0.55, tex: 'speckle' }), edge, p.roundEnd, true);
    underframe(g, w, T - t, d, legs, p.drawer !== false, body);
    if (!con) return;
    const zb = -d / 2, zf = zb + cd, y0 = T + 0.028, y1 = h - 0.02, lean = 0.028;
    prism(g, [[zb, T], [zf, T], [zf, y0], [zf - 0.006, y0], [zf - lean, y1], [zb, y1]], -w / 2 + 0.002, w / 2 - 0.002, body);
    K.box(g, w, 0.02, cd - 0.012, 0, y1, zb + (cd - 0.012) / 2, body);
    const dy = y1 - y0, dz = lean - 0.006, sub = new THREE.Group();
    sub.position.set(0, (y0 + y1) / 2, zf - 0.006 - dz / 2); sub.rotation.x = -Math.atan2(dz, dy);
    g.add(sub);
    const list = Array.isArray(p.panels) && p.panels.length ? p.panels : ['blank'];
    consolePanels(sub, w - 0.02, Math.hypot(dy, dz) - 0.004, list, (it.colors && it.colors.console) || '#b9bdbd');
  }, { roundEnd: null, panels: ['power', 'blank', 'meters', 'cee', 'psu', 'sockets'], console: true, drawer: true });

  def('desk', 'Desk', 'Tables', 1.8, 0.75, 0.8, { main: '#d3d2d6', edge: '#2e2f31', legs: '#a9adaf' }, (g, it, w, h, d, p, S) => {
    const t = 0.028;
    laminate(g, w, d, t, h, S('main', { rough: 0.6, tex: p.speckled ? 'speckle' : undefined }), S('edge', { rough: 0.6 }), p.roundEnd, p.speckled);
    underframe(g, w, h - t, d, S('legs', { rough: 0.5, metal: 0.25 }), p.drawer, K.mat('#c6c9c9', { rough: 0.5 }));
  }, { speckled: true, drawer: true, roundEnd: null });

  def('workbench', 'Workbench', 'Tables', 1.5, 0.85, 0.75, { main: '#b9854c', frame: '#d8d3bd' }, (g, it, w, h, d, p, S) => {
    const t = 0.03, a = 0.04, fr = S('frame', { rough: 0.55 }), x = w / 2 - a / 2, z = d / 2 - a / 2 - 0.01, H = h - t;
    slabT(g, rr(-w / 2, w / 2, -d / 2, d / 2, {}), t, H, S('main', { rough: 0.6, tex: 'wood' }), 1.3);
    [-1, 1].forEach((s) => {
      [-1, 1].forEach((e) => { K.box(g, a, H - 0.008, a, s * x, 0.008, e * z, fr); K.box(g, a + 0.004, 0.008, a + 0.004, s * (x - 0.002), 0, e * z, black()); });
      K.box(g, a, a, 2 * z - a, s * x, H - a, 0, fr);
      K.box(g, a * 0.7, a * 0.7, 2 * z - a, s * x, 0.12, 0, fr);
      K.box(g, 2 * x - a, a, a * 0.7, 0, H - a, s * z, fr);
    });
    K.box(g, 2 * x - a, a * 0.7, a * 0.7, 0, 0.12, -z, fr);
    K.box(g, 0.03, 0.012, 0.0015, 0, H - 0.026, z + a * 0.35 + 0.001, K.mat('#f4f3ee'));
  });

  def('flip_table', 'Folding mobile table', 'Tables', 1.4, 0.74, 0.7, { main: '#f1f0ea', frame: '#e6e4da' }, (g, it, w, h, d, p, S) => {
    const a = rad(Math.max(0, Math.min(90, +p.tilt || 0))), c = Math.cos(a), s = Math.sin(a), th = 0.024, off = th / 2 + 0.034;
    const fr = S('frame', { rough: 0.5 }), main = S('main', { rough: 0.45 }), dk = K.mat('#6d6f70', { rough: 0.6 });
    let D = 9;
    if (c > 0.02) D = Math.min(D, (d - th * s) / c);
    if (s > 0.02) D = Math.min(D, (h - 0.15 - th * c) / s, p.topDepth || 0.7);
    D = Math.max(0.15, D);
    const cy = h - (D * s + th * c) / 2, cz = Math.max(-s * off, -d / 2 + (D * c + th * s) / 2);
    const ay = cy - c * off, az = cz + s * off; // axle
    const top = new THREE.Group(); top.position.set(0, cy, cz); top.rotation.x = -a; g.add(top);
    K.slab(top, rr(-w / 2, w / 2, -D / 2, D / 2, { bl: 0.035, br: 0.035, fr: 0.035, fl: 0.035 }), th, -th / 2, main);
    const ux = w / 2 - Math.min(0.15, w * 0.12);
    [-1, 1].forEach((k) => {
      K.box(top, 0.04, 0.018, D * 0.78, k * (ux - 0.055), -th / 2 - 0.018, 0, fr);
      K.box(g, 0.045, ay - 0.075, 0.06, k * ux, 0.075, az, fr);
      K.cyl(g, 0.034, 0.075, k * ux, ay, az, fr, { axis: 'x', seg: 16 });
      K.cyl(g, 0.02, 0.012, k * (ux + 0.043), ay, az, dk, { axis: 'x', seg: 10 });
      const fl = a > 0.05 ? d : Math.min(d, Math.max(0.3, d * 0.9)), zc = 0;
      K.box(g, 0.05, 0.045, fl - 0.012, k * ux, 0.068, zc, fr);
      [-1, 1].forEach((e) => {
        const z = zc + e * (fl / 2 - 0.03);
        K.cyl(g, 0.011, 0.016, k * ux, 0.062, z, dk, { seg: 8 });
        K.box(g, 0.036, 0.022, 0.036, k * ux, 0.036, z, fr);
        [-1, 1].forEach((q) => K.cyl(g, 0.03, 0.014, k * ux + q * 0.013, 0.03, z, K.mat('#cfd0cd', { rough: 0.5 }), { axis: 'x', seg: 14 }));
      });
    });
    K.cyl(g, 0.027, 2 * ux, 0, ay, az, fr, { axis: 'x', seg: 16 });
    K.box(g, 2 * ux - 0.045, 0.05, 0.03, 0, Math.min(0.24, ay * 0.4), az, fr);
  }, { tilt: 0 });

  // ---------------------------------------------------------------- seating
  function visitorChair(g, w, h, d, y, z, cloth) {
    const cr = chrome(), bk = black(), X = w / 2 - 0.013, F = d / 2 - 0.013, sy = h * 0.54, sw = w - 0.07;
    [-1, 1].forEach((s) => {
      pipe(g, [[s * X, y + 0.014, z + F], [s * X, y + sy - 0.03, z + F - 0.075], [s * X, y + sy - 0.035, z - F * 0.35], [s * X, y + 0.014, z - F]], 0.011, cr, 0.07, 7);
      K.cyl(g, 0.013, 0.025, s * X, y + 0.0125, z + F, bk, { seg: 8 });
      K.cyl(g, 0.013, 0.025, s * X, y + 0.0125, z - F, bk, { seg: 8 });
      K.rod(g, [s * sw * 0.36, y + sy - 0.05, z - F * 0.5], [s * sw * 0.38, y + sy + 0.13, z - F * 0.86], 0.012, bk, 6);
    });
    [0.55, -0.4].forEach((k) => K.cyl(g, 0.01, 2 * X, 0, y + sy - 0.05, z + F * k, cr, { axis: 'x', seg: 7 }));
    const sd = d * 0.8, bh = h * 0.42;
    pad(g, sw, sd, 0.03, bk, { x: 0, y: y + sy - 0.03, z: z + d * 0.04, rot: [-R90 - 0.05], bx: 0.012, by: -0.012, lo: 1, e: 0.55 });
    pad(g, sw - 0.012, sd - 0.012, 0.05, cloth, { x: 0, y: y + sy - 0.005, z: z + d * 0.04, rot: [-R90 - 0.05], bx: 0.012, by: -0.012, e: 0.55 });
    const zb = z - F * 0.86;
    topAt(pad(g, sw * 0.98, bh, 0.03, bk, { x: 0, y: y + h - bh / 2, z: zb - 0.012, rot: [-0.16], bx: 0.035, lo: 1, e: 0.6 }), y + h);
    topAt(pad(g, sw * 0.98 - 0.014, bh - 0.014, 0.035, cloth, { x: 0, y: y + h - bh / 2, z: zb + 0.008, rot: [-0.16], bx: 0.035, e: 0.6 }), y + h - 0.006);
  }
  def('chair', 'Visitor chair', 'Seating', 0.54, 0.82, 0.55, { main: '#2c4676' }, (g, it, w, h, d, p, S) => visitorChair(g, w, h, d, 0, 0, S('main', { rough: 0.95 })));

  def('chair_stack', 'Stacked chairs', 'Seating', 0.6, 1.05, 0.65, { main: '#33507f' }, (g, it, w, h, d, p, S) => {
    const cs = p.colors && p.colors.length ? p.colors.slice(0, 6) : ['#33507f'], n = cs.length;
    const own = it.colors && it.colors.main && it.colors.main !== RE.catalog.chair_stack.colors.main;
    const sh = n > 1 ? Math.min(0.05, (d * 0.25) / (n - 1)) : 0, ch = n > 1 ? Math.min(h * 0.86, Math.max(h * 0.6, 0.82)) : h;
    const cd = d - sh * (n - 1), st = n > 1 ? (h - ch) / (n - 1) : 0;
    for (let i = 0; i < n; i++) { // i = 0 is the bottom chair; colors[0] is the top one
      const top = i === n - 1, m = top && own ? S('main', { rough: 0.95 }) : K.mat(cs[n - 1 - i], { rough: 0.95 });
      visitorChair(g, w, ch, cd, st * i, -d / 2 + cd / 2 + sh * i, m);
    }
  }, { colors: ['#33507f', '#2f6b5a', '#33507f'] });

  def('swivel_chair', 'Swivel chair', 'Seating', 0.62, 0.9, 0.62, { main: '#25365a' }, (g, it, w, h, d, p, S) => {
    const bk = black(), cl = S('main', { rough: 0.8 }), st = star(5, w - 0.044, d - 0.054), cz = st.cz, sy = h * 0.53;
    st.pts.forEach((q) => {
      K.rod(g, [0, 0.13, cz], [q[0], 0.075, q[1]], 0.017, bk, 6);
      K.cyl(g, 0.027, 0.044, q[0], 0.027, q[1], bk, { axis: 'x', seg: 12 });
      K.cyl(g, 0.01, 0.04, q[0], 0.066, q[1], bk, { seg: 6 });
    });
    K.cyl(g, 0.045, 0.07, 0, 0.13, cz, bk, { seg: 14, r2: 0.03 });
    K.cyl(g, 0.026, sy - 0.2, 0, 0.13 + (sy - 0.2) / 2, cz, bk, { seg: 12 });
    K.cyl(g, 0.014, 0.12, 0, sy - 0.08, cz, chrome(), { seg: 10 });
    K.box(g, 0.2, 0.035, 0.24, 0, sy - 0.07, cz, bk);
    const sw = w * 0.76, sd = d * 0.72;
    pad(g, sw, sd, 0.03, bk, { y: sy - 0.03, z: cz + 0.02, rot: [-R90], bx: 0.01, by: -0.012, lo: 1, e: 0.65 });
    pad(g, sw, sd, 0.07, cl, { y: sy, z: cz + 0.02, rot: [-R90], bx: 0.01, by: -0.012, e: 0.65 });
    const zb = -d / 2 + 0.075, bh = Math.min(0.36, h * 0.38), top = p.jacket ? h - 0.025 : h;
    pipe(g, [[0, sy - 0.055, cz], [0, sy - 0.055, zb - 0.02], [0, top - bh * 0.4, zb - 0.02]], 0.017, bk, 0.07, 7);
    topAt(pad(g, w * 0.68, bh, 0.03, bk, { y: top - bh / 2, z: zb - 0.015, rot: [-0.1], bx: 0.03, lo: 1, e: 0.65 }), top - 0.004);
    topAt(pad(g, w * 0.68, bh, 0.055, cl, { y: top - bh / 2, z: zb + 0.012, rot: [-0.1], bx: 0.03, e: 0.65 }), top);
    if (p.jacket) {
      const ja = K.mat('#17181b', { rough: 0.98 });
      topAt(pad(g, w * 0.8, h * 0.56, 0.05, ja, { y: h * 0.7, z: zb - 0.045, bx: 0.03, e: 0.75 }), h - 0.01);
      topAt(pad(g, w * 0.76, 0.13, 0.13, ja, { y: h - 0.07, z: zb + 0.005, bx: 0.02, e: 0.7 }), h);
      topAt(pad(g, w * 0.5, 0.2, 0.05, ja, { y: h - 0.1, z: zb + 0.05, bx: 0.01, e: 0.9 }), h - 0.03);
      [-1, 1].forEach((s) => topAt(pad(g, 0.12, h * 0.52, 0.11, ja, { x: s * w * 0.37, y: h * 0.65, z: zb + 0.01, rot: [0.05, 0, s * 0.05], e: 0.8 }), h - 0.05));
    }
  }, { jacket: false });

  def('stool', 'Round stool', 'Seating', 0.36, 0.48, 0.36, { main: '#1d1d1f' }, (g, it, w, h, d, p, S) => {
    const m = S('main', { rough: 0.8 }), bk = black(), e = (r, len, y, o) => { const c = K.cyl(g, r, len, 0, y, 0, m, o); c.scale.z = (r * d) / w; };
    e(w / 2, 0.03, h - 0.03, { seg: 28 }); e(w / 2, 0.015, h - 0.0075, { seg: 28, r2: w / 2 - 0.012 });
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach((q) => {
      K.rod(g, [q[0] * w * 0.22, h - 0.045, q[1] * d * 0.22], [q[0] * w * 0.31, 0.008, q[1] * d * 0.31], 0.011, bk, 7);
      K.cyl(g, 0.014, 0.016, q[0] * w * 0.31, 0.008, q[1] * d * 0.31, bk, { seg: 8 });
    });
    const r = 0.27, y = h * 0.4;
    [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach((q) => K.rod(g, [(q[0] - q[1]) * w * r, y, (q[1] + q[0]) * d * r], [(q[0] + q[1]) * w * r, y, (q[1] - q[0]) * d * r], 0.008, bk, 6));
  });

  // ---------------------------------------------------------------- cupboards
  function digit(g, n, x, y, z, hh) {
    const s = String(n);
    K.decal(g, hh * 0.72 * Math.max(1, s.length * 0.8), hh, x, y, z, 'digit:' + s, (c, W, H) => {
      const l = c.createLinearGradient(0, 0, W, H);
      l.addColorStop(0, '#8d8a85'); l.addColorStop(0.45, '#5e5c59'); l.addColorStop(0.6, '#99958f'); l.addColorStop(1, '#55534f');
      c.font = '900 ' + Math.round(H * 1.25) + 'px "Arial Black", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = 'rgba(20,20,20,.55)'; c.fillText(s, W / 2 + 3, H * 0.56 + 3, W * 0.96); c.fillStyle = l; c.fillText(s, W / 2, H * 0.56, W * 0.96);
    }, { px: 128, alpha: true, rough: 0.35 });
  }
  function poster(g, x, y, z) {
    K.decal(g, 0.21, 0.34, x, y, z, 'house-rules', (c, W, H) => {
      c.fillStyle = '#2c56c4'; c.fillRect(0, 0, W, H * 0.03); c.fillRect(0, H * 0.97, W, H * 0.03);
      c.fillStyle = '#f3f2ee'; c.fillRect(W * 0.03, H * 0.03, W * 0.94, H * 0.94); c.fillStyle = '#1c1c1c'; c.fillRect(W * 0.08, H * 0.06, W * 0.84, H * 0.02);
      c.font = 'bold ' + Math.round(W * 0.1) + 'px Arial'; c.textAlign = 'left'; c.fillText('GLASBENA', W * 0.09, H * 0.17); c.fillText('PRAVILA', W * 0.09, H * 0.235);
      c.fillStyle = '#6d6d6d';
      for (let i = 0; i < 9; i++) { c.fillRect(W * 0.09, H * (0.3 + i * 0.065), W * 0.3, 3); c.fillRect(W * 0.55, H * (0.3 + i * 0.065), W * 0.34, 3); }
      c.fillStyle = '#1c1c1c'; c.fillRect(W * 0.08, H * 0.92, W * 0.84, H * 0.02);
    }, { alpha: true });
  }
  function cupboard(g, w, h, d, p, S, o) {
    const t = 0.018, main = S('main', { rough: 0.6 }), body = S('body', { rough: 0.7 }), st = steel(), dk = K.mat('#3a3b3c', { rough: 0.8 });
    const zf = d / 2 - 0.028, zb = -d / 2, bd = d - 0.028 - t, bz = zb + bd / 2, foot = Math.min(0.06, h * 0.08);
    const op = p.open || [0, 0], open = !!(+op[0] || +op[1]), y1 = h - (p.top ? 0.024 : 0), topT = p.top ? 0.022 : t;
    [-1, 1].forEach((s) => K.box(g, t, h - topT, bd, s * (w / 2 - t / 2), 0, bz, main));
    K.box(g, w, topT, p.top ? d - 0.028 : bd, 0, h - topT, p.top ? zb + (d - 0.028) / 2 : bz, main);
    K.box(g, w - 2 * t, h - topT, 0.006, 0, 0, zb + 0.003, main);
    K.box(g, w - 2 * t, foot, t, 0, 0, zf - t - 0.03, dk);
    K.box(g, w - 2 * t, t, bd - 0.008, 0, foot, bz, body);
    const iy0 = foot + t, iy1 = h - topT, n = Math.max(0, p.shelves == null ? o.shelves : p.shelves | 0), ys = [];
    for (let i = 0; i <= n; i++) ys.push(iy0 + ((iy1 - iy0) * i) / (n + 1));
    if (open) {
      [-1, 1].forEach((s) => K.box(g, 0.002, iy1 - iy0, bd - 0.008, s * (w / 2 - t - 0.001), iy0, bz, body));
      K.box(g, w - 2 * t, iy1 - iy0, 0.002, 0, iy0, zb + 0.007, body);
      K.box(g, w - 2 * t, 0.002, bd - 0.008, 0, iy1 - 0.002, bz, body);
      ys.slice(1).forEach((y) => K.box(g, w - 2 * t - 0.004, t, bd - 0.03, 0, y - t, bz - 0.008, body));
      if (p.contents) contents(g, w - 2 * t - 0.03, bd - 0.05, bz, ys, (iy1 - iy0) / (n + 1) - t);
    } else K.box(g, 0.012, y1 - foot, 0.002, 0, foot, zf - t - 0.004, dk);
    const dw = w / 2 - 0.0015, y0 = foot * 0.35, dh = y1 - y0;
    [-1, 1].forEach((s) => {
      const piv = new THREE.Group(), i = s < 0 ? 0 : 1, l = Math.min(0.17, dh * 0.25);
      piv.position.set((s * w) / 2, 0, zf - t); piv.rotation.y = s * rad(+op[i] || 0); g.add(piv);
      K.box(piv, dw, dh, t, (-s * dw) / 2, y0, t / 2, main);
      const hy = y0 + dh * (p.handleY == null ? o.handleY : p.handleY), hx = -s * (dw - 0.035);
      handle(piv, hx, Math.min(hy, y1 - l / 2 - 0.03), t, l, st);
      if (s > 0) K.cyl(piv, 0.009, 0.004, hx, Math.max(y0 + 0.05, hy - l / 2 - 0.06), t + 0.002, st, { axis: 'z', seg: 12 });
      if (+op[i]) [0.12, 0.5, 0.88].forEach((k) => K.box(piv, 0.05, 0.03, 0.012, -s * 0.04, y0 + dh * k, -0.006, st));
      if (p.number != null && p.number !== '' && (p.numberDoor || 'right') === (s < 0 ? 'left' : 'right')) digit(piv, p.number, -s * Math.max(0.06, dw * (1 - (p.numberX || 0.8))), y1 - 0.11, t + 0.002, 0.12);
      if (p.poster && s < 0) poster(piv, dw * 0.35, y0 + dh * 0.72, t + 0.002);
    });
  }
  // Simplified shelf contents from photo 6: spray cans, bottles, boxes, cable coil
  function contents(g, W, D, z, ys, bay) {
    const M = { k: K.mat('#232527', { rough: 0.6 }), r: K.mat('#c8322d', { rough: 0.55 }), w: K.mat('#dcdcd6', { rough: 0.5 }), o: K.mat('#ec7a1c', { rough: 0.5 }), g: K.mat('#3f9a6b', { rough: 0.7 }), b: K.mat('#2d4f9e', { rough: 0.7 }) };
    const f = Math.min(1, bay / 0.27), at = (u) => (u - 0.5) * W, zz = (v) => z + (v - 0.5) * D * 0.7;
    const can = (u, v, y, a, b, hh, r) => { const H = hh * f; r = r || 0.032; K.cyl(g, r, H * 0.85, at(u), y + H * 0.425, zz(v), M[a], { seg: 12 }); K.cyl(g, r * 0.62, H * 0.15, at(u), y + H * 0.925, zz(v), M[b], { seg: 10 }); };
    const bx = (u, v, y, ww, hh, dd, a) => K.box(g, ww, hh * f, dd, at(u), y, zz(v), M[a]);
    const N = ys.length, yb = (i) => ys[i];
    // bottom: spray cans in two rows
    'wgkwkokwkw'.split('').forEach((c, i) => can(0.06 + i * 0.097, 0.95, yb(0), c, 'rgrkwrkwrr'[i], 0.17 + (i % 3) * 0.015));
    'kobkwkkw'.split('').forEach((c, i) => can(0.1 + i * 0.115, 0.4, yb(0), c, 'krwkrrkr'[i], 0.2));
    if (N > 1) { bx(0.14, 0.6, yb(1), 0.18, 0.09, 0.2, 'w'); bx(0.15, 0.6, yb(1) + 0.09 * f, 0.16, 0.05, 0.16, 'b'); can(0.32, 0.8, yb(1), 'k', 'r', 0.21, 0.04); can(0.43, 0.8, yb(1), 'o', 'o', 0.24, 0.036); bx(0.57, 0.6, yb(1), 0.15, 0.17, 0.12, 'b'); bx(0.75, 0.6, yb(1), 0.12, 0.17, 0.2, 'g'); bx(0.91, 0.6, yb(1), 0.12, 0.23, 0.2, 'g'); bx(0.74, 0.6, yb(1) + 0.175 * f, 0.15, 0.04, 0.2, 'k'); }
    if (N > 2) {
      [0, 1, 2].forEach((i) => K.torus(g, 0.085, 0.011, at(0.18), yb(2) + 0.013 + i * 0.022, zz(0.55), M.w, { rot: [R90, 0, 0] }));
      bx(0.18, 0.55, yb(2) + 0.075, 0.15, 0.03, 0.1, 'k'); can(0.37, 0.4, yb(2), 'w', 'k', 0.2); bx(0.58, 0.55, yb(2), 0.15, 0.2, 0.13, 'w'); can(0.63, 0.55, yb(2) + 0.18 * f, 'w', 'w', 0.05, 0.02);
      bx(0.58, 0.95, yb(2) + 0.05, 0.07, 0.1, 0.03, 'b'); bx(0.35, 0.95, yb(2), 0.14, 0.05, 0.09, 'w'); bx(0.85, 0.5, yb(2), 0.18, 0.1, 0.16, 'k'); bx(0.72, 0.95, yb(2), 0.03, 0.05, 0.05, 'r');
    }
    if (N > 3) { can(0.14, 0.7, yb(3), 'k', 'k', 0.18, 0.055); can(0.28, 0.7, yb(3), 'b', 'r', 0.17, 0.045); bx(0.48, 0.6, yb(3), 0.2, 0.05, 0.14, 'k'); bx(0.7, 0.6, yb(3), 0.12, 0.1, 0.14, 'k'); bx(0.74, 0.4, yb(3) + 0.1 * f, 0.08, 0.09, 0.08, 'g'); bx(0.9, 0.6, yb(3), 0.13, 0.07, 0.16, 'k'); }
    if (N > 4) { bx(0.12, 0.7, yb(4), 0.14, 0.07, 0.12, 'b'); bx(0.09, 0.2, yb(4), 0.09, 0.2, 0.02, 'r'); can(0.33, 0.8, yb(4), 'g', 'k', 0.09, 0.045); bx(0.42, 0.75, yb(4), 0.14, 0.05, 0.06, 'k'); bx(0.62, 0.6, yb(4), 0.18, 0.15, 0.14, 'g'); bx(0.79, 0.85, yb(4), 0.12, 0.04, 0.1, 'w'); bx(0.92, 0.6, yb(4), 0.1, 0.09, 0.12, 'o'); }
    if (N > 5) { bx(0.12, 0.7, yb(5), 0.12, 0.08, 0.12, 'w'); bx(0.32, 0.6, yb(5), 0.18, 0.06, 0.16, 'k'); bx(0.62, 0.6, yb(5), 0.2, 0.1, 0.18, 'b'); bx(0.86, 0.6, yb(5), 0.14, 0.12, 0.16, 'k'); }
  }
  def('tall_cabinet', 'Tall cabinet', 'Storage', 0.9, 2.05, 0.45, { main: '#c9cacc', body: '#f0f0ec' }, (g, it, w, h, d, p, S) => cupboard(g, w, h, d, p, S, { shelves: 5, handleY: 0.5 }),
    { open: [0, 0], number: '1', contents: false, shelves: 5, poster: false });
  def('cabinet', 'Office cabinet', 'Storage', 0.8, 1.15, 0.42, { main: '#d6d6d4', body: '#efefeb' }, (g, it, w, h, d, p, S) => cupboard(g, w, h, d, p, S, { shelves: 2, handleY: 0.88 }),
    { number: '3', numberDoor: 'right', top: true, handleY: 0.88 });

  // ---------------------------------------------------------------- shelves
  def('kallax', 'Cube shelf (KALLAX)', 'Storage', 1.47, 0.42, 0.39, { main: '#f3f3f0' }, (g, it, w, h, d, p, S) => {
    const m = S('main', { rough: 0.45 }), O = 0.038, I = 0.015, C = Math.max(1, p.cols | 0 || 1), R = Math.max(1, p.rows | 0 || 1);
    [-1, 1].forEach((s) => { K.box(g, O, h - 2 * O, d, s * (w / 2 - O / 2), O, 0, m); K.box(g, w, O, d, 0, s < 0 ? 0 : h - O, 0, m); });
    const cw = (w - 2 * O - (C - 1) * I) / C, ch = (h - 2 * O - (R - 1) * I) / R;
    for (let c = 1; c < C; c++) K.box(g, I, h - 2 * O, d - 0.004, -w / 2 + O + c * cw + (c - 0.5) * I, O, 0, m);
    for (let r = 1; r < R; r++) K.box(g, w - 2 * O, I, d - 0.006, 0, O + r * ch + (r - 1) * I, 0, m);
    const F = { black: K.mat('#17181d', { rough: 1 }), white: K.mat('#e9e5dc', { rough: 0.95 }) }, S2 = { black: K.mat('#0b0c0f', { rough: 1 }), white: K.mat('#b9b4a9', { rough: 1 }) };
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const b = (p.bins || [])[r * C + c]; if (!b) continue;
      const f = F[b] || K.mat(b, { rough: 1 }), sh = S2[b] || F.black, x = -w / 2 + O + c * (cw + I) + cw / 2, y = h - O - r * (ch + I) - ch;
      const bw = cw - 0.012, bh = ch - 0.014, z1 = d / 2 - 0.012, band = Math.min(0.055, bh * 0.2);
      K.box(g, bw, bh - 0.004, d - 0.04, x, y + 0.001, z1 - (d - 0.04) / 2 - 0.004, f);
      K.box(g, bw + 0.004, band, 0.006, x, y + bh - band, z1 - 0.003, f);   // folded top band
      K.box(g, bw, 0.004, 0.004, x, y + bh - band - 0.004, z1 - 0.0035, sh); // seam shadow
    }
  }, { cols: 4, rows: 1, bins: ['black', 'white', 'black', 'black'] }, 'wall');

  // Green printed bracket; o = group whose -Z side touches the wall
  function bracket(g, x, y, z, reach, m) {
    const b = 0.02, l = Math.min(0.15, reach), v = 0.13;
    K.box(g, b, v, 0.012, x, y - v, z + 0.006, m);
    K.box(g, b, 0.012, l, x, y - 0.012, z + l / 2, m);
    const e = 0.075, L = Math.hypot(e, e);
    K.box(g, b * 0.7, 0.01, L, x, y - 0.012 - e / 2 - 0.005, z + 0.01 + e / 2, m, { rot: [-PI / 4, 0, 0] });
  }
  const shelfColors = { main: '#f2f2f0', bracket: '#1f7a45' };
  def('wall_shelf', 'Wall shelf', 'Storage', 1.0, 0.028, 0.25, shelfColors, (g, it, w, h, d, p, S) => {
    const r = p.radiusFull ? Math.min(d, w * 0.5) : Math.min(0.12, d * 0.8, w * 0.4);
    K.slab(g, rr(-w / 2, w / 2, -d / 2, d / 2, { fr: p.roundEnd === 'right' ? r : 0, fl: p.roundEnd === 'left' ? r : 0 }), h, 0, S('main', { rough: 0.5 }));
    const n = p.brackets | 0, m = S('bracket', { rough: 0.6 }), e = Math.min(0.15, w * 0.15);
    for (let i = 0; i < n; i++) bracket(g, n === 1 ? 0 : -w / 2 + e + ((w - 2 * e) * i) / (n - 1), 0, -d / 2, d * 0.7, m);
  }, { roundEnd: null, brackets: 0, radiusFull: false }, 'wall');

  def('corner_shelf', 'Corner shelf', 'Storage', 0.9, 0.028, 0.6, shelfColors, (g, it, w, h, d, p, S) => {
    const s = p.side === 'left' ? -1 : 1, D = Math.min(p.depth || 0.25, w * 0.6, d * 0.8), X = w / 2, Z = d / 2;
    const r = Math.min(D * 0.85, (d - D) * 0.6), q = Math.min(0.12, (d - D) * 0.38, (w - D) * 0.5), xi = X - D, zi = -Z + D, pts = [[-X, -Z], [X, -Z], [X, Z]];
    for (let i = 0; i <= 10; i++) { const a = rad(90 + 9 * i); pts.push([xi + r + r * Math.cos(a), Z - r + r * Math.sin(a)]); } // free end
    for (let i = 0; i <= 8; i++) { const a = rad(-11.25 * i); pts.push([xi - q + q * Math.cos(a), zi + q + q * Math.sin(a)]); }     // inner corner
    pts.push([-X, zi]);
    K.slab(g, pts.map((v) => [v[0] * s, v[1]]), h, 0, S('main', { rough: 0.5 }));
    const n = p.brackets | 0, m = S('bracket', { rough: 0.6 }), nb = Math.ceil(n / 2), ns = n - nb;
    for (let i = 0; i < nb; i++) bracket(g, s * (-X + ((w - D) * (i + 0.5)) / nb), 0, -Z, D * 0.7, m);
    for (let i = 0; i < ns; i++) {
      const o = new THREE.Group(); o.position.set(s * X, 0, Z - 0.12 - ((d - D - 0.05) * i) / Math.max(1, ns)); o.rotation.y = -s * R90; g.add(o);
      bracket(o, 0, 0, 0, D * 0.7, m);
    }
  }, { side: 'right', depth: 0.25, brackets: 2 }, 'wall');

  // ---------------------------------------------------------------- boards
  const HAND = '"Segoe Print","Bradley Hand","Comic Sans MS",cursive';
  function lines(c, W, H, col, size, rows) {
    c.fillStyle = col; c.textBaseline = 'middle'; c.textAlign = 'left';
    rows.forEach((r) => { c.save(); c.translate(W * r[1], H * r[2]); c.rotate(r[3] || 0); c.font = Math.round(H * size * (r[4] || 1)) + 'px ' + HAND; c.fillText(r[0], 0, 0); c.restore(); });
  }
  const strokePath = (c, pts) => { c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.stroke(); };
  const BOARD = {
    pogoji(c, W, H) {
      lines(c, W, H, '#d9622b', 0.052, [['POGOJI VSTOPA:', 0.12, 0.18, -0.02], ['- NAJDI SI ZADOL\u017dITEV', 0.1, 0.3, -0.01], ['- NAJDI SI PROJEKT', 0.1, 0.37, 0.01]]);
      c.strokeStyle = '#d9622b'; c.lineWidth = 3; strokePath(c, [[W * 0.08, H * 0.42], [W * 0.4, H * 0.425], [W * 0.72, H * 0.44]]);
      c.fillStyle = '#2c8a5a'; c.fillRect(W * 0.33, H * 0.03, 14, 5); c.fillRect(W * 0.72, H * 0.03, 12, 9);
      c.fillStyle = 'rgba(40,40,40,.6)'; [[0.4, 0.6], [0.55, 0.7], [0.25, 0.75], [0.62, 0.55], [0.48, 0.82]].forEach((q) => c.fillRect(W * q[0], H * q[1], 5, 3));
    },
    drawing(c, W, H) {
      c.strokeStyle = 'rgba(70,74,80,.85)'; c.lineWidth = 2.5;
      const x = W * 0.47, y = H * 0.4, r = H * 0.26;
      [r, r * 0.72, r * 0.16].forEach((q) => { c.beginPath(); c.arc(x, y, q, 0, 2 * PI); c.stroke(); });
      strokePath(c, [[x - r * 1.35, y], [x + r * 1.35, y]]); strokePath(c, [[x, y - r * 1.3], [x, y + r * 1.9]]);
      strokePath(c, [[x - r, y], [x - r * 0.8, y + r * 1.7], [x + r * 0.8, y + r * 1.7], [x + r, y]]);
      strokePath(c, [[x - r, y + r * 2], [x + r, y + r * 2]]); strokePath(c, [[W * 0.08, H * 0.3], [W * 0.08, H * 0.62], [W * 0.17, H * 0.62], [W * 0.17, H * 0.3], [W * 0.08, H * 0.3]]);
      lines(c, W, H, 'rgba(70,74,80,.9)', 0.03, [['\u00d8 220', 0.72, 0.2], ['R 80', 0.7, 0.33], ['120', 0.45, 0.95], ['A = 2\u03c0r\u00b2', 0.72, 0.72], ['h = 45 mm', 0.72, 0.78], ['m = 1,2 kg', 0.72, 0.84]]);
    },
    notes(c, W, H) {
      lines(c, W, H, '#cf4a2c', 0.05, [['BASE PLATE', 0.06, 0.12, -0.03], ['- MOTOR MOVING MECHANISM', 0.05, 0.21, -0.03, 0.92], ['- WALL SPACER', 0.07, 0.3, -0.02], ['- EXTRA', 0.66, 0.43, 0.02], ['  LUKNE', 0.66, 0.51], ['  POPUST', 0.65, 0.59, 0.02], ['- KABLI', 0.1, 0.45], ['- SENZOR', 0.1, 0.53], ['- OHI\u0160JE', 0.1, 0.61]]);
      c.strokeStyle = '#cf4a2c'; c.lineWidth = 4; strokePath(c, [[W * 0.08, H * 0.305], [W * 0.5, H * 0.29]]); strokePath(c, [[W * 0.62, H * 0.38], [W * 0.59, H * 0.42], [W * 0.59, H * 0.62], [W * 0.55, H * 0.66]]);
      strokePath(c, [[W * 0.6, H * 0.29], [W * 0.62, H * 0.31], [W * 0.66, H * 0.26]]);
    },
    circuits(c, W, H) {
      const pw = W * 0.27, ph = H * 0.42;
      for (let i = 0; i < 6; i++) {
        const x = W * (0.05 + (i % 3) * 0.315), y = H * (0.045 + ((i / 3) | 0) * 0.48);
        c.fillStyle = '#f7f6f1'; c.fillRect(x, y, pw, ph); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; c.strokeRect(x, y, pw, ph);
        c.strokeStyle = '#3a3c40'; c.strokeRect(x + 9, y + 9, pw - 18, ph - 18); strokePath(c, [[x + 9, y + ph - 40], [x + pw - 9, y + ph - 40]]); strokePath(c, [[x + pw * 0.6, y + ph - 40], [x + pw * 0.6, y + ph - 9]]);
        c.fillStyle = '#3a3c40'; c.fillRect(x + 16, y + 18, pw * 0.7, 3); c.fillRect(x + 18, y + ph - 28, pw * 0.4, 3);
        c.fillStyle = 'rgba(225,205,140,.75)'; c.fillRect(x + pw / 2 - 18, y - 6, 36, 13);
        if (i === 5) { [0.3, 0.68].forEach((k) => { c.beginPath(); c.arc(x + pw / 2, y + ph * k, pw * 0.17, 0, 2 * PI); c.stroke(); c.strokeRect(x + pw * 0.27, y + ph * k - pw * 0.23, pw * 0.46, pw * 0.46); }); c.fillText('KAN', x + pw * 0.45, y + ph * 0.3); continue; }
        for (let r = 0; r < 4; r++) {
          const yy = y + ph * (0.16 + r * 0.17);
          strokePath(c, [[x + 18, yy], [x + pw - 18, yy]]);
          for (let k = 0; k < 4; k++) {
            const xx = x + pw * (0.15 + k * 0.2), v = (i + r + k) % 3;
            c.fillStyle = '#f7f6f1';
            if (v === 0) { c.fillRect(xx, yy - 6, 26, 12); c.strokeRect(xx, yy - 6, 26, 12); } else if (v === 1) { c.beginPath(); c.arc(xx + 12, yy, 11, 0, 2 * PI); c.fill(); c.stroke(); } else strokePath(c, [[xx + 10, yy], [xx + 10, yy + 26], [xx + 22, yy + 26]]);
          }
        }
      }
    },
  };
  def('whiteboard_stand', 'Whiteboard on stand', 'Boards', 1.2, 1.9, 0.55, { main: '#eef0ef', frame: '#aeb4b4' }, (g, it, w, h, d, p, S) => {
    const f = S('frame', { rough: 0.4, metal: 0.4 }), bk = black(), a = 0.03, x = w / 2 - a / 2, y0 = h * 0.4, W = w - 2 * a, bt = 0.018, fw = 0.022;
    [-1, 1].forEach((s) => {
      K.box(g, a, h - a - 0.004, a, s * x, a, 0, f); K.box(g, a, 0.004, a, s * x, h - 0.004, 0, bk);
      K.box(g, a, a, d - 0.012, s * x, 0, 0, f);
      [-1, 1].forEach((e) => K.box(g, a, a, 0.006, s * x, 0, e * (d / 2 - 0.003), bk));
      K.box(g, fw, h - 0.01 - y0, 0.026, s * (W / 2 - fw / 2), y0, 0, f);
    });
    K.box(g, W, fw, 0.026, 0, y0, 0, f); K.box(g, W, fw, 0.026, 0, h - 0.01 - fw, 0, f);
    const bw = W - 2 * fw, bh = h - 0.01 - y0 - 2 * fw, by = y0 + fw;
    K.box(g, bw, bh, bt, 0, by, 0, S('main', { rough: 0.25 }));
    [[p.front, 1], [p.back, -1]].forEach((q) => { if (BOARD[q[0]]) K.decal(g, bw, bh, 0, by + bh / 2, q[1] * (bt / 2 + 0.0015), 'board:' + q[0], BOARD[q[0]], { px: 1024, alpha: true, rough: 0.5, rot: [0, q[1] > 0 ? 0 : PI, 0] }); });
  }, { front: 'pogoji', back: 'drawing' });

  // ---------------------------------------------------------------- fixtures and small furniture
  def('coat_stand', 'Coat stand', 'Fixtures', 0.45, 1.75, 0.45, { main: '#7d7f80', wood: '#c08a4e' }, (g, it, w, h, d, p, S) => {
    const m = S('main', { rough: 0.4, metal: 0.5 }), wd = S('wood', { rough: 0.6 }), b = 0.022;
    const lo = star(3, w - 2 * b, d - 2 * b), cz = lo.cz, r = 0.03;
    lo.pts.forEach((q, i) => {
      const L = Math.hypot(q[0], q[1] - cz) || 1, ux = q[0] / L, uz = (q[1] - cz) / L, tx = q[0] * 0.62, tz = cz + (q[1] - cz) * 0.62;
      pipe(g, [[q[0], b, q[1]], [ux * r, h * 0.27, cz + uz * r], [ux * r, h * 0.78, cz + uz * r], [tx, h - b - 0.05, tz], [tx * 1.1, h - b, cz + (tz - cz) * 1.1]], 0.0095, m, 0.09, 7);
      K.sphere(g, b, q[0], b, q[1], wd);
      K.sphere(g, b, tx * 1.1, h - b, cz + (tz - cz) * 1.1, wd);
      const hy = h * 0.84; // lower hooks
      pipe(g, [[ux * 0.06, hy, cz + uz * 0.06], [ux * 0.1, hy - 0.03, cz + uz * 0.1], [ux * 0.13, hy + 0.03, cz + uz * 0.13]], 0.005, m, 0.02, 6);
    });
    [0.3, 0.52, 0.74].forEach((k) => K.cyl(g, r + 0.01, 0.01, 0, h * k, cz, m, { seg: 14 }));
    if (p.coats) {
      const c1 = K.mat('#17181b', { rough: 0.85 }), c2 = K.mat('#22242a', { rough: 0.95 });
      const L = h * 0.5, y = h * 0.9 - L / 2;
      pad(g, 0.2, L, w * 0.8, c1, { x: -w / 2 + 0.115, y, z: 0, e: 0.8 });
      for (let i = 0; i < 4; i++) pad(g, 0.215, 0.12, w * 0.84, c1, { x: -w / 2 + 0.115, y: y - L * 0.34 + i * L * 0.2, z: 0, lo: 1, e: 0.9 });
      pad(g, 0.1, L * 0.95, 0.12, c1, { x: -w / 2 + 0.1, y: y - 0.08, z: d / 2 - 0.07, e: 0.8 });
      pad(g, 0.17, 0.26, 0.2, c1, { x: -w / 2 + 0.15, y: h * 0.9, z: 0, e: 1 });
      pad(g, 0.16, h * 0.38, w * 0.66, c2, { x: w / 2 - 0.095, y: h * 0.69, z: -0.01, e: 0.8 });
      pad(g, 0.09, h * 0.36, 0.1, c2, { x: w / 2 - 0.09, y: h * 0.66, z: d / 2 - 0.09, e: 0.8 });
    }
  }, { coats: true });

  def('step_ladder', 'Step ladder', 'Fixtures', 0.46, 0.95, 0.6, { main: '#e9eaea', tread: '#26272a' }, (g, it, w, h, d, p, S) => {
    const m = S('main', { rough: 0.35 }), t = S('tread', { rough: 0.95 }), bk = black(), r = 0.0125, X = w / 2 - 0.015, F = d / 2 - 0.015, X2 = X - 0.045;
    const zt = -d * 0.12, zAt = (y) => F + (zt - F) * (y / h), xAt = (y) => X + (X2 - X) * (y / h);
    pipe(g, [[-X, 0.012, F], [-X2, h - r, zt], [X2, h - r, zt], [X, 0.012, F]], r, m, 0.11, 8);
    [-1, 1].forEach((s) => {
      K.cyl(g, 0.015, 0.03, s * X, 0.015, F, bk, { seg: 8 });
      const y = h * 0.62, x = xAt(y) - 0.028;
      K.rod(g, [s * x, y, zAt(y) - 0.01], [s * x, 0.012, -F], r, m, 8);
      K.cyl(g, 0.015, 0.03, s * x, 0.015, -F, bk, { seg: 8 });
      K.box(g, 0.05, 0.03, 0.03, s * (x + 0.012), y - 0.015, zAt(y) - 0.005, bk);
    });
    const xb = xAt(h * 0.62) - 0.028, step = (y, dep) => {
      const W = 2 * (xAt(y) - 0.02), z1 = zAt(y) + 0.02;
      K.box(g, W, 0.022, dep, 0, y - 0.026, z1 - dep / 2, m);
      K.box(g, W - 0.03, 0.004, dep - 0.03, 0, y - 0.004, z1 - dep / 2, t);
      for (let i = 0; i < 9; i++) K.box(g, W - 0.04, 0.002, 0.007, 0, y, z1 - 0.03 - (i * (dep - 0.06)) / 8, t);
    };
    step(h * 0.27, 0.17); step(h * 0.53, Math.min(0.24, d * 0.42));
    K.cyl(g, 0.009, 2 * xb, 0, h * 0.2, -F + (h * 0.2 * (F + zAt(h * 0.62))) / (h * 0.62), m, { axis: 'x', seg: 7 });
  });

  def('server_rack', 'Wall server rack', 'Fixtures', 0.6, 0.5, 0.45, { main: '#b3b7b6' }, (g, it, w, h, d, p, S) => {
    const m = S('main', { rough: 0.55, metal: 0.1 }), dk = K.mat('#17181a', { rough: 0.8 }), t = 0.012, zf = d / 2, fr = 0.022, lip = Math.min(0.045, h * 0.1), wh = K.mat('#dadbd6', { rough: 0.6 });
    [-1, 1].forEach((s) => { K.box(g, t, h, d - 0.004, s * (w / 2 - t / 2), 0, -0.002, m); K.box(g, w, t, d, 0, s < 0 ? 0 : h - t, 0, m); K.box(g, w - 2 * t, lip - t, 0.012, 0, s < 0 ? t : h - lip, zf - 0.006, m); K.box(g, fr, h - 2 * lip, 0.012, s * (w / 2 - t - fr / 2), lip, zf - 0.007, dk); });
    K.box(g, w - 2 * t, h - 2 * t, 0.006, 0, t, -d / 2 + 0.003, m);
    K.box(g, w - 2 * t - 0.004, h - 2 * t, 0.004, 0, t, -d / 2 + 0.012, dk);
    const vents = Math.floor((w - 0.06) / 0.022);
    for (let i = 0; i < vents; i++) [lip * 0.45, h - lip * 0.75].forEach((y) => K.box(g, 0.006, lip * 0.4, 0.002, (i - (vents - 1) / 2) * 0.022, y, zf - 0.0011, dk));
    const iw = w - 2 * t - 0.07, ih = h - 2 * lip, zz = zf - 0.09;
    K.decal(g, iw, ih, 0, h / 2, zz, 'rack-front', (c, W, H) => {
      c.fillStyle = '#101113'; c.fillRect(0, 0, W, H);
      const u = (y, hh, col) => { c.fillStyle = col; c.fillRect(0, H * y, W, H * hh); };
      u(0.05, 0.13, '#2b2d30'); for (let i = 0; i < 24; i++) { c.fillStyle = '#c9cac6'; c.fillRect(W * (0.05 + i * 0.0385), H * 0.09, W * 0.02, H * 0.05); }
      u(0.24, 0.13, '#33363a'); for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) { c.fillStyle = '#0a0a0b'; c.fillRect(W * (0.3 + i * 0.035), H * (0.26 + r * 0.05), W * 0.026, H * 0.035); c.fillStyle = i % 3 ? '#49d06a' : '#e5b93a'; c.fillRect(W * (0.3 + i * 0.035), H * (0.247 + r * 0.05), 4, 3); }
      u(0.41, 0.09, '#a9adb0'); for (let i = 0; i < 12; i++) { c.fillStyle = '#222'; c.fillRect(W * (0.08 + i * 0.045), H * 0.43, W * 0.03, H * 0.045); }
      u(0.55, 0.012, '#6d7174'); u(0.88, 0.1, '#26282b'); c.fillStyle = '#e4e4df'; c.fillRect(W * 0.12, H * 0.72, W * 0.3, H * 0.1); disc(c, W * 0.2, H * 0.93, 10, '#d8d6ce'); disc(c, W * 0.35, H * 0.93, 10, '#d8d6ce'); disc(c, W * 0.5, H * 0.93, 10, '#d8d6ce');
    }, { px: 512 });
    for (let i = 0; i < 9; i++) { const x = iw * (-0.42 + i * 0.1), y = lip + ih * 0.88; pipe(g, [[x, y, zz + 0.004], [x + 0.01, y - 0.004, zz + 0.045], [x + 0.03, y - 0.03, zz + 0.05], [x + 0.025, lip + ih * (i % 2 ? 0.7 : 0.55), zz + 0.004]], 0.0035, wh, 0.03, 5); }
    pipe(g, [[iw * 0.1, lip + ih * 0.2, zz + 0.02], [iw * 0.25, lip + ih * 0.33, zz + 0.04], [iw * 0.46, lip + ih * 0.42, zz + 0.03], [iw * 0.47, lip + ih * 0.8, zz + 0.02]], 0.004, wh, 0.05, 5);
    K.box(g, w - 2 * t - 2 * fr, h - 2 * lip, 0.004, 0, lip, zf - 0.006, K.mat('#5c6468', { opacity: 0.22, rough: 0.08 }));
    sticker(g, 0.055, h - 2 * lip, w / 2 - t - fr - 0.03, h / 2, zf - 0.002);
    K.cyl(g, 0.009, 0.004, -w / 2 + t + fr + 0.015, h / 2, zf - 0.002, steel(), { axis: 'z', seg: 12 });
  }, {}, 'wall');
  function sticker(g, w, h, x, y, z) {
    K.decal(g, w, h, x, y, z, 'elbeg-strip', (c, W, H) => {
      c.fillStyle = '#f1f1ee'; c.fillRect(0, 0, W, H); c.fillStyle = '#1f2226'; c.textAlign = 'center';
      disc(c, W * 0.35, H * 0.04, W * 0.12, '#2a6fc0'); disc(c, W * 0.62, H * 0.04, W * 0.12, '#1f2226'); c.fillStyle = '#1f2226';
      c.font = 'bold ' + Math.round(W * 0.24) + 'px Arial'; c.fillText('ELBEG', W / 2, H * 0.12, W * 0.9);
      const s = ['INSTAL', 'ACIJE', 'FOTOV', 'OLTAIKA', 'ELEKTRO', 'RMI', 'ACUNA', 'LACIJE'];
      for (let i = 0, y = H * 0.18; y < H; i++, y += W * 0.22) c.fillText(s[i % s.length], W / 2, y, W * 0.96);
    }, { px: 128 });
  }

  def('electrical_cabinet', 'Electrical cabinet', 'Fixtures', 0.76, 1.45, 0.25, { main: '#b9bdbc' }, (g, it, w, h, d, p, S) => {
    const m = S('main', { rough: 0.55 }), bk = black(), sw = 0.035, W = w - sw, x = -sw / 2, zf = d / 2;
    K.box(g, W, h, d - 0.022, x, 0, -0.011, m);
    K.box(g, W - 0.006, h - 0.008, 0.002, x, 0.004, zf - 0.0215, bk);
    K.box(g, W - 0.016, h - 0.02, 0.018, x, 0.01, zf - 0.013, m);
    [0.12, 0.9].forEach((k) => { K.cyl(g, 0.018, 0.004, x - W / 2 + 0.05, h * k, zf - 0.002, bk, { axis: 'z', seg: 16 }); K.box(g, 0.004, 0.018, 0.001, x - W / 2 + 0.05, h * k - 0.009, zf - 0.0005, steel()); });
    K.decal(g, 0.1, 0.09, x, h * 0.88, zf - 0.0025, 'warning', (c, A, H) => {
      c.beginPath(); c.moveTo(A / 2, 4); c.lineTo(A - 4, H - 4); c.lineTo(4, H - 4); c.closePath(); c.fillStyle = '#17181a'; c.fill();
      c.beginPath(); c.moveTo(A / 2, H * 0.18); c.lineTo(A * 0.86, H * 0.9); c.lineTo(A * 0.14, H * 0.9); c.closePath(); c.fillStyle = '#f2c40f'; c.fill();
      c.fillStyle = '#17181a'; c.beginPath(); [[0.54, 0.34], [0.41, 0.63], [0.5, 0.63], [0.44, 0.86], [0.61, 0.55], [0.51, 0.55], [0.58, 0.34]].forEach((q, i) => (i ? c.lineTo(A * q[0], H * q[1]) : c.moveTo(A * q[0], H * q[1]))); c.fill();
    }, { px: 128, alpha: true });
    sticker(g, 0.075, Math.min(0.45, h * 0.32), x + W / 2 - 0.05, h - 0.02 - Math.min(0.45, h * 0.32) / 2, zf - 0.002);
    K.box(g, 0.075, 0.018, 0.001, x - W / 2 + 0.055, h - 0.035, zf - 0.0035, K.mat('#e6c51d'));
    // lock and main switch on the right-hand side
    const X = w / 2 - sw, sy = h * 0.27;
    K.box(g, 0.008, 0.085, 0.075, X + 0.004, sy, zf - 0.09, K.mat('#e6c51d'));
    K.cyl(g, 0.026, 0.015, X + 0.0155, sy + 0.0425, zf - 0.09, red(), { axis: 'x', seg: 16 });
    K.box(g, 0.012, 0.055, 0.014, w / 2 - 0.006, sy + 0.015, zf - 0.09, red());
    K.cyl(g, 0.012, 0.016, X + 0.008, sy + 0.16, zf - 0.07, steel(), { axis: 'x', seg: 12 });
  }, {}, 'wall');

  def('radiator', 'Radiator', 'Fixtures', 0.9, 0.6, 0.1, { main: '#efefeb' }, (g, it, w, h, d, p, S) => {
    const m = S('main', { rough: 0.4 }), pw = w - 0.05, x = 0.025, n = Math.max(2, Math.round(pw / 0.05)), pt = pw / n, y0 = 0.03;
    [-1, 1].forEach((s) => {
      K.box(g, pw, h - y0, 0.01, x, y0, s * (d / 2 - 0.011), m);
      for (let i = 0; i < n; i++) K.box(g, pt * 0.62, h - y0 - 0.05, 0.006, x - pw / 2 + (i + 0.5) * pt, y0 + 0.025, s * (d / 2 - 0.003), m);
      K.box(g, 0.006, h - y0, d - 0.012, x + s * (pw / 2 - 0.003), y0, 0, m);
    });
    K.box(g, pw, 0.004, d - 0.012, x, h - 0.004, 0, m);
    const nv = Math.floor(pw / 0.03), dk = K.mat('#8d8f8d');
    for (let i = 0; i < nv; i++) K.box(g, 0.014, 0.0023, d * 0.6, x + (i - (nv - 1) / 2) * 0.03, h - 0.0008, 0, dk);
    const px = -w / 2 + 0.014;
    pipe(g, [[px, 0, 0], [px, h - 0.08, 0], [px + 0.045, h - 0.08, 0]], 0.009, m, 0.03, 7);
    pipe(g, [[px + 0.02, 0, 0.02], [px + 0.02, 0.07, 0.02], [px + 0.05, 0.07, 0.02]], 0.008, m, 0.02, 7);
    K.cyl(g, 0.014, 0.04, px, h - 0.05, 0, m, { seg: 12 });
  }, {}, 'wall');

  def('platform_step', 'Platform step', 'Fixtures', 1.2, 0.12, 0.3, { main: '#cfc9ba', edge: '#b4b8ba' }, (g, it, w, h, d, p, S) => {
    const e = S('edge', { rough: 0.35, metal: 0.6 });
    K.box(g, w, h - 0.003, d - 0.004, 0, 0, -0.002, S('main', { rough: 0.7 }));
    K.box(g, w, 0.003, 0.045, 0, h - 0.003, d / 2 - 0.0225, e); K.box(g, w, 0.03, 0.003, 0, h - 0.03, d / 2 - 0.0015, e);
    for (let i = 0; i < 4; i++) K.box(g, w, 0.0012, 0.004, 0, h - 0.0012, d / 2 - 0.009 - i * 0.009, K.mat('#6f7375', { metal: 0.4, rough: 0.5 }));
    const sh = Math.min(0.06, h - 0.035);
    if (sh > 0.01) K.decal(g, w, sh, 0, h - 0.032 - sh / 2, d / 2 - 0.0005, 'hazard:' + Math.round((w / sh) * 0.5), (c, W, H) => {
      c.fillStyle = '#f0c20c'; c.fillRect(0, 0, W, H); c.fillStyle = '#17181a';
      for (let a = -H; a < W + H; a += H * 1.6) { c.beginPath(); c.moveTo(a, H); c.lineTo(a + H * 0.8, H); c.lineTo(a + H * 1.8, 0); c.lineTo(a + H, 0); c.fill(); }
    }, { px: 1024 });
  });

  def('cable_trunking', 'Cable trunking', 'Fixtures', 1.5, 0.1, 0.06, { main: '#f0f0ec' }, (g, it, w, h, d, p, S) => {
    const m = S('main', { rough: 0.45 }), n = Math.max(0, p.sockets | 0), any = n || p.cee, bd = any ? d - 0.01 : d, zb = -d / 2, zf = zb + bd;
    K.box(g, w, h, bd - 0.004, 0, 0, zb + (bd - 0.004) / 2, m);
    K.box(g, w, h * 0.72, 0.004, 0, h * 0.14, zf - 0.002, m); // clip-on cover
    const dk = K.mat('#a9aaa6'); [0.13, 0.86].forEach((k) => K.box(g, w, 0.0015, 0.001, 0, h * k, zf - 0.0037, dk));
    const s = Math.min(0.056, h * 0.62), G = Math.ceil(n / 3), slots = G + (p.cee ? 1 : 0);
    for (let k = 0, left = n; k < G; k++) {
      const c = Math.min(3, left), cx = -w / 2 + (w * (k + 0.5)) / slots; left -= c;
      K.box(g, c * s + 0.012, s + 0.012, 0.009, cx, h / 2 - s / 2 - 0.006, zf + 0.0045, m);
      for (let i = 0; i < c; i++) K.decal(g, s, s, cx + (i - (c - 1) / 2) * s, h / 2, d / 2, 'schuko', (x, W) => {
        x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, W, W); x.strokeStyle = '#c4c4be'; x.lineWidth = 2; x.strokeRect(1, 1, W - 2, W - 2);
        disc(x, W / 2, W / 2, W * 0.41, '#b9b9b2'); disc(x, W / 2, W / 2, W * 0.385, '#dfdfd8'); disc(x, W * 0.33, W / 2, W * 0.055, '#26272a'); disc(x, W * 0.67, W / 2, W * 0.055, '#26272a');
        x.fillStyle = '#8f8f88'; x.fillRect(W * 0.46, W * 0.12, W * 0.08, W * 0.1); x.fillRect(W * 0.46, W * 0.78, W * 0.08, W * 0.1);
      }, { px: 128, rough: 0.45 });
    }
    if (p.cee) { const cx = -w / 2 + (w * (slots - 0.5)) / slots, r = Math.min(0.036, h * 0.38); K.box(g, 2 * r, 2 * r, 0.006, cx, h / 2 - r, zf + 0.003, red()); K.cyl(g, r * 0.86, 0.01, cx, h / 2, zf + 0.005, K.mat('#a5161f', { rough: 0.45 }), { axis: 'z', seg: 18 }); }
  }, { sockets: 3, cee: false }, 'wall');

  def('desk_divider', 'Desk divider', 'Storage', 0.03, 0.12, 0.7, { main: '#dcc49c' }, (g, it, w, h, d, p, S) => {
    const z = d / 2, c = Math.min(h * 0.75, d * 0.3); // front end slopes down as in photo 24
    prism(g, [[-z, 0], [z, 0], [z, h * 0.3], [z - c, h], [-z, h]], -w / 2, w / 2, S('main', { rough: 0.75 }));
  }, {}, 'surface');

  def('mdf_box', 'Plywood box / lectern', 'Storage', 0.45, 0.7, 0.4, { main: '#d9c7a6', inside: '#c8b48f' }, (g, it, w, h, d, p, S) => {
    const m = S('main', { rough: 0.8 }), n = S('inside', { rough: 0.85 }), t = 0.012, sh = h - Math.min(0.09, h * 0.2);
    [-1, 1].forEach((s) => K.box(g, t, h, d, s * (w / 2 - t / 2), 0, 0, m));
    K.box(g, w - 2 * t, h, t, 0, 0, -d / 2 + t / 2, m);
    K.box(g, w - 2 * t, t, d - t, 0, sh - t, t / 2, n);
    K.box(g, w - 2 * t, t, d - t, 0, 0.03, t / 2, n);
    K.box(g, w - 2 * t, h - sh + t, t, 0, sh - t, d / 2 - t / 2, m);
  });

  def('lift_table', 'Hydraulic lift (low)', 'Fixtures', 0.95, 0.12, 0.5, { main: '#d9541c' }, (g, it, w, h, d, p, S) => {
    const m = S('main', { rough: 0.45 }), bk = black(), st = steel(), a = 0.035, r = Math.min(0.025, h * 0.22);
    [-1, 1].forEach((s) => {
      K.box(g, w, h * 0.42, a, 0, r * 0.6, s * (d / 2 - a / 2), m);
      K.box(g, w * 0.84, h * 0.3, a * 0.8, -w * 0.03, h * 0.6, s * (d / 2 - a * 1.6), m);
      K.box(g, w * 0.7, 0.012, d * 0.26, -w * 0.05, h - 0.012, s * d * 0.2, bk);
      [-1, 1].forEach((e) => { K.cyl(g, r, 0.024, e * (w / 2 - 0.06), r, s * (d / 2 - a - 0.014), bk, { axis: 'z', seg: 12 }); K.cyl(g, 0.009, 0.002, e * w * 0.4, r * 0.6 + h * 0.21, s * (d / 2 - 0.001 - 0.0002), st, { axis: 'z', seg: 8 }); });
      K.box(g, w * 0.62, h * 0.2, 0.012, 0, h * 0.42, s * d * 0.24, m, { rot: [0, 0, s * 0.05] });
      K.box(g, a, h * 0.42, d - 2 * a, s * (w / 2 - a / 2), r * 0.6, 0, m);
    });
    K.cyl(g, 0.02, w * 0.5, 0, h * 0.45, 0, st, { axis: 'x', seg: 12 });
    K.cyl(g, 0.012, d - 2 * a, w * 0.27, h * 0.45, 0, st, { axis: 'z', seg: 10 });
  });

  def('alu_frame', 'Aluminium profile frame', 'Fixtures', 0.55, 0.45, 0.45, { main: '#c3c7c9' }, (g, it, w, h, d, p, S) => {
    const m = S('main', { rough: 0.4, metal: 0.5 }), dk = K.mat('#54585a', { rough: 0.7 }), a = 0.03, X = w / 2 - a / 2, Z = d / 2 - a / 2, s2 = 0.007;
    [-1, 1].forEach((i) => [-1, 1].forEach((k) => {
      const o = 0.0015, sl = a - 0.002; // grooves: thin dark strips set flush in every profile
      K.box(g, a - 2 * o, h, a - 2 * o, i * X, 0, k * Z, m); K.box(g, s2, h - 0.002, a, i * X, 0.001, k * Z, dk); K.box(g, a, h - 0.002, s2, i * X, 0.001, k * Z, dk);
      const y = i < 0 ? 0 : h - a;
      K.box(g, w - 2 * a, a - 2 * o, a - 2 * o, 0, y + o, k * Z, m); K.box(g, w - 2 * a, s2, a, 0, y + a / 2 - s2 / 2, k * Z, dk); K.box(g, w - 2 * a, sl, s2, 0, y + 0.001, k * Z, dk);
      K.box(g, a - 2 * o, a - 2 * o, d - 2 * a, k * X, y + o, 0, m); K.box(g, a, s2, d - 2 * a, k * X, y + a / 2 - s2 / 2, 0, dk);
    }));
    // loose profiles lying inside, as in photos 17 and 32
    K.rod(g, [-w * 0.36, a + 0.02, -d * 0.3], [w * 0.36, h * 0.62, d * 0.12], 0.012, m, 4);
    K.rod(g, [w * 0.36, a + 0.02, -d * 0.2], [-w * 0.3, h * 0.55, d * 0.25], 0.012, m, 4);
    K.rod(g, [-w * 0.3, a + 0.015, d * 0.2], [w * 0.34, a + 0.015, d * 0.05], 0.013, m, 4);
  });
})();
