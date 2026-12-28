/* Furniture: desks, chairs, tables, the long black corridor benches, shelves, cupboards, armchairs and sofas.
   Which side is the front (+z)?  Seats: the sitter looks towards +z.  Desks: +z is the side where the person sits,
   so a chair for a desk with rotation r stands on its +z side with rotation r + 180.  Shelves and cupboards open towards +z.
   Helpers: SC.cupboard(R, x, y, z, rot, {size, colors, contents, open, locked, name})   cupboard with two doors that open
            SC.deskRow(R, x, z, rot, n, {gap, desk, chair, chairs})                      n desks side by side with two chairs each
            SC.shelfY = heights of the five boards of a bookshelf (things stand on shelfY[i] + 0.002) */
(function () {
  const SC = window.SC, K = SC.K, RE = window.RE, DEG = Math.PI / 180, V3 = THREE.Vector3;
  const STEEL = { rough: 0.38, metal: 0.45 }, SHELF = (SC.shelfY = [0.06, 0.43, 0.8, 1.17, 1.54]);

  /* ---------- geometry helpers ---------- */
  function mesh(g, pos, uv, idx, m, nor) {
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx);
    if (nor) q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else q.computeVertexNormals(); const o = new THREE.Mesh(q, m); g.add(o); return o;
  }
  // Curved plywood sheet. us, vs = grid lines, f(u, v) -> [x, y, z]; du x dv points to the visible front, th = thickness.
  function sheet(g, us, vs, f, th, m) {
    const n = us.length, k = vs.length, P = []; vs.forEach((v) => us.forEach((u) => P.push(new V3(...f(u, v))))); const N = P.map(() => new V3()), F = [], a = new V3(), b = new V3();
    for (let j = 0; j + 1 < k; j++) for (let i = 0; i + 1 < n; i++) { const p = j * n + i; F.push([p, p + 1, p + n + 1], [p, p + n + 1, p + n]); }
    F.forEach(([x, y, z]) => { a.subVectors(P[y], P[x]).cross(b.subVectors(P[z], P[x])); N[x].add(a); N[y].add(a); N[z].add(a); }); N.forEach((v) => v.normalize());
    const pos = [], uv = [], nor = [], idx = [], c = P.length, B = P.map((p, i) => p.clone().addScaledVector(N[i], -th)), put = (p, q, u) => { pos.push(p.x, p.y, p.z); nor.push(q.x, q.y, q.z); uv.push((u.y + u.z) * 0.9, u.x * 0.9); };
    P.forEach((p, i) => put(p, N[i], p)); B.forEach((p, i) => put(p, N[i].clone().negate(), p)); F.forEach(([x, y, z]) => idx.push(x, y, z, c + x, c + z, c + y));
    const loop = []; for (let i = 0; i < n; i++) loop.push(i); for (let j = 1; j < k; j++) loop.push(j * n + n - 1); for (let i = n - 2; i >= 0; i--) loop.push((k - 1) * n + i); for (let j = k - 2; j > 0; j--) loop.push(j * n);
    const L = loop.length, out = loop.map((p, i) => new V3().subVectors(P[loop[(i + 1) % L]], P[loop[(i + L - 1) % L]]).cross(N[p]).normalize()), s = pos.length / 3;
    loop.forEach((p, i) => { put(P[p], out[i], P[p]); put(B[p], out[i], P[p]); }); for (let i = 0; i < L; i++) { const q = s + i * 2, r = s + ((i + 1) % L) * 2; idx.push(q, q + 1, r, r, q + 1, r + 1); }
    return mesh(g, pos, uv, idx, m, nor);
  }
  // Long board along x with the outline pts [[z, y], ...]; ms[i] = material of the side from point i to point i + 1.
  function board(g, len, pts, ms, x) {
    const by = new Map(), cz = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length, h = len / 2, get = (m) => by.get(m) || by.set(m, { p: [], u: [], n: [], i: [] }).get(m); x = x || 0;
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length], o = get(ms[i]), q = o.p.length / 3, l = Math.hypot(b[0] - a[0], b[1] - a[1]); let nz = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; const f = nz * (a[0] - cz) + ny * (a[1] - cy) < 0; if (f) { nz = -nz; ny = -ny; }
      o.p.push(x - h, a[1], a[0], x + h, a[1], a[0], x + h, b[1], b[0], x - h, b[1], b[0]); o.u.push(0, 0, len / 2.4, 0, len / 2.4, 1, 0, 1); for (let k = 0; k < 4; k++) o.n.push(0, ny, nz);
      // the first triangle runs +x then a -> b: its normal is x cross (b - a)
      if (-(b[1] - a[1]) * nz * -1 + -(b[0] - a[0]) * ny > 0) o.i.push(q, q + 1, q + 2, q, q + 2, q + 3); else o.i.push(q, q + 2, q + 1, q, q + 3, q + 2);
    });
    [-1, 1].forEach((s) => { const o = get(ms[0]), q = o.p.length / 3; pts.forEach((p) => { o.p.push(x + s * h, p[1], p[0]); o.u.push(p[0], p[1]); o.n.push(s, 0, 0); }); let area = 0; pts.forEach((p, i) => { const r = pts[(i + 1) % pts.length]; area += p[0] * r[1] - r[0] * p[1]; }); for (let i = 1; i + 1 < pts.length; i++) (area > 0) === (s < 0) ? o.i.push(q, q + i, q + i + 1) : o.i.push(q, q + i + 1, q + i); });
    by.forEach((o, m) => mesh(g, o.p, o.u, o.i, m, o.n));
  }
  // Upholstered block with soft edges of radius r. y = bottom.
  function soft(g, w, h, d, x, y, z, r, m, rx) {
    const q = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = q.attributes.position, n = q.attributes.normal, H = [w / 2, h / 2, d / 2], a = new V3(), b = new V3();
    for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], inn = v.map((t, k) => Math.sign(t) * (H[k] - r)); a.set(...v.map((t, k) => (Math.abs(t) > 0.4 ? Math.sign(t) * r : 0))).normalize(); b.set(...inn).addScaledVector(a, r); p.setXYZ(i, b.x, b.y, b.z); n.setXYZ(i, a.x, a.y, a.z); }
    const o = new THREE.Mesh(q, m); o.position.set(x, y + h / 2, z); if (rx) o.rotation.x = rx; g.add(o); return o;
  }
  // Thin steel tube between two points without end caps
  function bar(g, a, b, r, m) { const A = new V3(...a), d = new V3(...b).sub(A), l = d.length(), o = K.cyl(g, r, l, 0, 0, 0, m, { seg: 6, open: true }); o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); }
  function legs(g, w, h, d, t, m, inset) { const e = (inset || 0) + t / 2; [-1, 1].forEach((i) => [-1, 1].forEach((j) => K.box(g, t, h, t, i * (w / 2 - e), 0, j * (d / 2 - e), m))); }
  const legCols = (w, h, d, t) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => [t, h, t, i * (w / 2 - t / 2), 0, j * (d / 2 - t / 2)]);

  /* ---------- sitting, standing things up again ---------- */
  const up = new V3(), fw = new V3(), q0 = new THREE.Quaternion(), lp = new V3();
  const quat = (r) => (r.obj ? r.quat : q0.setFromAxisAngle(up.set(0, 1, 0), r.rot * DEG));
  const tipped = (r) => !!r.obj && up.set(0, 1, 0).applyQuaternion(r.quat).y < 0.8;
  // Is there room for a round thing of radius rad between the heights y0 and y1?
  function roomFor(x, z, rad, y0, y1, self) {
    let ok = true; SC.near(x, z, rad + 0.05, (o) => { if (!ok || o.walk || o.ghost || (o.ref && o.ref === self) || o.y + o.hy < y0 || o.y - o.hy > y1) return; const dx = x - o.x, dz = z - o.z, a = Math.abs(dx * o.c - dz * o.s) - o.hx, b = Math.abs(dx * o.s + dz * o.c) - o.hz; if (Math.hypot(Math.max(a, 0), Math.max(b, 0)) < rad) ok = false; });
    if (ok) SC.looseThings.forEach((r) => { if (r !== self && r !== SC.held && r.size.h > 0.3 && Math.hypot(r.x - x, r.z - z) < rad + Math.min(r.size.w, r.size.d) / 2 && r.y < y1 && r.y + r.size.h > y0) ok = false; }); return ok;
  }
  function setUpright(rec) {
    SC.promote(rec); const s = rec.size, b = rec.b, c = new V3(0, s.h / 2, 0).applyQuaternion(rec.quat).add(new V3(rec.x, rec.y, rec.z)); if (b) c.set(b.position.x, b.position.y, b.position.z);
    fw.set(0, 0, 1).applyQuaternion(rec.quat); if (Math.hypot(fw.x, fw.z) < 0.3) fw.set(0, rec.quat.y, 1).applyQuaternion(rec.quat); const yaw = Math.atan2(fw.x, fw.z), rad = Math.min(s.w, s.d) / 2, p = SC.player.pos;
    let x = c.x, z = c.z; search: for (const e of [0, 0.25, 0.45, 0.7]) for (let k = 0; k < (e ? 8 : 1); k++) { const a = k * Math.PI / 4 + yaw, X = c.x + Math.sin(a) * e, Z = c.z + Math.cos(a) * e; if (Math.hypot(X - p.x, Z - p.z) > rad + 0.26 && roomFor(X, Z, rad, c.y - 0.15, c.y + s.h * 0.6, rec)) { x = X; z = Z; break search; } }
    let fl = SC.floorAt(x, z, c.y, 0.1); if (fl === -Infinity) fl = rec.y; const from = rec.quat.clone(), to = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), yaw), q = new THREE.Quaternion(), end = fl + s.h / 2 + 0.006;
    SC.sound('pick', { at: [x, fl, z], vol: 0.4 });
    SC.animate(0.4, (k) => {
      if (rec.gone || SC.held === rec) return; q.copy(from).slerp(to, k); const X = c.x + (x - c.x) * k, Z = c.z + (z - c.z) * k, Y = c.y + (end - c.y) * k + Math.sin(k * Math.PI) * 0.1, o = rec.b;
      if (o) { o.wakeUp(); o.position.set(X, Y, Z); o.quaternion.set(q.x, q.y, q.z, q.w); o.velocity.set(0, 0, 0); o.angularVelocity.set(0, 0, 0); } else { rec.quat.copy(q); lp.set(0, -s.h / 2, 0).applyQuaternion(q); rec.x = X + lp.x; rec.y = Y + lp.y; rec.z = Z + lp.z; rec.obj.position.set(rec.x, rec.y, rec.z); rec.obj.quaternion.copy(q); }
    }, () => { if (!rec.gone && SC.held !== rec) SC.sound('drop', { at: [x, fl, z], vol: 0.35 }); });
  }
  // seat = {y: seat height, n: number of places or fn(rec), w: width used for sitting, z}
  function placeOf(rec, hit, seat) {
    const q = quat(rec).clone(), n = typeof seat.n === 'function' ? seat.n(rec) : seat.n || 1, W = rec.size.w - (seat.arm || 0) * 2; let i = 0;
    if (n > 1 && hit && hit.point) { lp.copy(hit.point).sub(fw.set(rec.x, rec.y, rec.z)).applyQuaternion(q.clone().invert()); i = SC.clamp(Math.floor((lp.x + W / 2) / W * n), 0, n - 1); } return { q, n, W, i };
  }
  function sitOn(rec, hit, seat) {
    if (tipped(rec)) { setUpright(rec); return; }
    const { q, n, W, i } = placeOf(rec, hit, seat);
    const p = new V3(-W / 2 + (i + 0.5) * W / n, 0, seat.z || 0).applyQuaternion(q), f = new V3(0, 0, 1).applyQuaternion(q), pl = SC.player, was = pl.seat, back = pl.back;
    if (was && was.rec === rec && was.place === i) { SC.stand(); return; }
    SC.sit(rec.x + p.x, rec.y + seat.y + 0.75, rec.z + p.z, Math.atan2(-f.x, -f.z), { rec, place: i });
    if (was) { // moved over from another seat: find a free place to stand up here
      const y = rec.y, X = rec.x + p.x, Z = rec.z + p.z; pl.back = back;
      for (const [a, b] of [[0, 0.6], [0.65, 0], [-0.65, 0], [0, -0.65], [0.6, 0.6], [-0.6, 0.6]]) { const x = X + f.x * b + f.z * a, z = Z + f.z * b - f.x * a, fl = SC.floorAt(x, z, y, 0.4); if (fl > y - 0.5 && roomFor(x, z, 0.25, y + 0.33, y + 1.7, null)) { pl.back = new V3(x, fl, z); break; } }
    }
  }
  const seatType = (o, seat) => Object.assign(o, { use: (rec, hit) => sitOn(rec, hit, seat), tip: (rec, hit) => { const s = SC.player.seat; return tipped(rec) ? 'E: stand it up' : s && s.rec === rec && s.place === placeOf(rec, hit, seat).i ? 'E: get up' : 'E: sit down'; }, onGrab: (rec) => { const s = SC.player.seat; if (s && s.rec === rec) SC.stand(); if (Math.max(rec.size.w, rec.size.d) > 3.2) { SC.say('Too long to carry'); return false; } } });
  const deskType = (o) => Object.assign(o, { use: (rec) => { if (tipped(rec)) setUpright(rec); else if (SC.canGrab(rec)) SC.grab(rec); }, tip: (rec) => (tipped(rec) ? 'E: stand it up' : SC.canGrab(rec) ? 'E: move' : ' ') });

  /* ---------- desks and tables ---------- */
  // Laminate top with a visible edge: the light sheet lies a hair inside the edge
  function top(g, w, h, d, t, face, edge) { K.box(g, w, t - 0.002, d, 0, h - t, 0, edge); K.box(g, w - 0.008, 0.003, d - 0.008, 0, h - 0.003, 0, face); }
  function frame(g, w, h, d, t, m, bh) { const y = h - bh; [-1, 1].forEach((s) => { K.box(g, w - 2 * t, bh, 0.02, 0, y, s * (d / 2 - t / 2), m); K.box(g, 0.02, bh, d - 2 * t, s * (w / 2 - t / 2), y, 0, m); }); }

  SC.type('school_desk', deskType({
    label: 'Desk', size: [1.3, 0.75, 0.5], colors: { main: '#ded6c4', edge: '#8d6b45', legs: '#7d8386' }, mass: 18,
    build(g, w, h, d, S) {
      const m = S('legs', STEEL); top(g, w, h, d, 0.022, S('main', { rough: 0.42 }), S('edge', { rough: 0.6 }));
      [-1, 1].forEach((s) => { const x = s * (w / 2 - 0.05); K.box(g, 0.03, h - 0.052, 0.03, x, 0.03, -0.02, m); K.box(g, 0.03, 0.03, d - 0.02, x, 0, 0, m); K.box(g, 0.03, 0.03, d - 0.08, x, h - 0.052, 0, m); });
      K.box(g, w - 0.13, 0.03, 0.02, 0, 0.16, -0.02, m); K.box(g, w - 0.13, 0.012, d - 0.12, 0, h - 0.16, -0.03, m); K.box(g, w - 0.13, 0.126, 0.012, 0, h - 0.148, -d / 2 + 0.036, m);
    },
    shapes: (it, w, h, d) => [[w, 0.03, d, 0, h - 0.03, 0], [w - 0.13, 0.014, d - 0.12, 0, h - 0.162, -0.03], [0.035, h - 0.03, d - 0.02, -w / 2 + 0.05, 0, 0], [0.035, h - 0.03, d - 0.02, w / 2 - 0.05, 0, 0]],
  }));
  SC.type('dining_table', deskType({
    label: 'Dining table', size: [1.6, 0.74, 0.8], colors: { main: '#e4e4e0', edge: '#6f5138', legs: '#7f8588' }, mass: 26,
    build(g, w, h, d, S) { const m = S('legs', STEEL); top(g, w, h, d, 0.026, S('main', { rough: 0.22 }), S('edge', { rough: 0.6 })); legs(g, w, h - 0.026, d, 0.042, m, 0.004); frame(g, w, h - 0.026, d, 0.046, m, 0.04); },
    shapes: (it, w, h, d) => [[w, 0.05, d, 0, h - 0.05, 0]].concat(legCols(w, h - 0.05, d, 0.05)),
  }));
  SC.type('office_table', deskType({
    label: 'Table', size: [1.6, 0.74, 0.8], colors: { main: '#c9a777', legs: '#a9adaf' }, mass: 28,
    build(g, w, h, d, S) { const m = S('legs', STEEL); K.box(g, w, 0.028, d, 0, h - 0.028, 0, S('main', { rough: 0.5, tex: 'wood' })); [-1, 1].forEach((s) => { const x = s * (w / 2 - 0.09); K.box(g, 0.06, 0.03, d - 0.06, x, 0, 0, m); K.box(g, 0.05, h - 0.088, 0.09, x, 0.03, -0.06, m); K.box(g, 0.05, 0.03, d - 0.12, x, h - 0.058, 0, m); }); K.box(g, w - 0.24, 0.08, 0.025, 0, h - 0.13, -0.06, m); },
    shapes: (it, w, h, d) => [[w, 0.04, d, 0, h - 0.04, 0], [0.06, 0.03, d - 0.06, -w / 2 + 0.09, 0, 0], [0.06, 0.03, d - 0.06, w / 2 - 0.09, 0, 0], [0.05, h - 0.07, 0.09, -w / 2 + 0.09, 0.03, -0.06], [0.05, h - 0.07, 0.09, w / 2 - 0.09, 0.03, -0.06]],
  }));

  // Teacher's desk: panel towards the class (-z), three drawers on the teacher's side (+z). E on the drawers gives a few small things.
  const LOOT = ['pen', 'chalk', 'eraser_sponge', 'apple', 'calculator', 'tape_roll', 'stapler', 'notebook'], ped = (w) => Math.min(0.42, w * 0.32), onDrawer = (rec, hit) => { if (!hit || !hit.point || tipped(rec)) return -1; lp.copy(hit.point).sub(fw.set(rec.x, rec.y, rec.z)).applyQuaternion(quat(rec).clone().invert()); const y = lp.y / rec.size.h; return lp.x > rec.size.w / 2 - ped(rec.size.w) - 0.06 && lp.z > rec.size.d / 2 - 0.12 && y > 0.12 && y < 0.93 ? SC.clamp(Math.floor((0.93 - y) / 0.27), 0, 2) : -1; };
  SC.type('teacher_desk', {
    label: 'Teacher\u2019s desk', size: [1.4, 0.75, 0.7], colors: { main: '#c79b62', legs: '#7d8386' }, mass: 42,
    build(g, w, h, d, S) {
      const m = S('main', { rough: 0.5, tex: 'wood' }), s = S('legs', STEEL), p = ped(w), x = w / 2 - 0.03 - p / 2, H = h - 0.03; K.box(g, w, 0.03, d, 0, H, 0, m); K.box(g, 0.024, H, d - 0.06, -w / 2 + 0.03, 0, 0, m); K.box(g, w - 0.08, H - 0.2, 0.018, 0, 0.2, -d / 2 + 0.05, m);
      K.box(g, p, H - 0.08, d - 0.09, x, 0.08, -0.015, m); K.box(g, p - 0.04, 0.08, d - 0.13, x, 0, -0.015, s); const e = (H - 0.08) / 3; for (let i = 0; i < 3; i++) { K.box(g, p - 0.012, e - 0.012, 0.018, x, 0.086 + i * e, d / 2 - 0.051, m); K.box(g, 0.13, 0.014, 0.02, x, 0.08 + (i + 0.72) * e, d / 2 - 0.034, s); }
    },
    shapes: (it, w, h, d) => { const p = ped(w); return [[w, 0.03, d, 0, h - 0.03, 0], [0.03, h - 0.03, d - 0.06, -w / 2 + 0.03, 0, 0], [p, h - 0.03, d - 0.08, w / 2 - 0.03 - p / 2, 0, 0], [w - 0.08, h - 0.23, 0.02, 0, 0.2, -d / 2 + 0.05]]; },
    tip: (rec, hit) => (tipped(rec) ? 'E: stand it up' : onDrawer(rec, hit) >= 0 ? 'E: look in the drawer' : 'E: move'),
    use(rec, hit) {
      if (tipped(rec)) { setUpright(rec); return; } const i = onDrawer(rec, hit); if (i < 0) { if (SC.canGrab(rec)) SC.grab(rec); return; }
      const got = rec.data.drawers || (rec.data.drawers = [0, 0, 0]), at = [hit.point.x, hit.point.y, hit.point.z]; SC.sound('wood', { at, vol: 0.4 }); if (got[i]++) { SC.say('This drawer is empty'); return; }
      const l = LOOT.filter((t) => RE.catalog[t]); if (!l.length) { SC.say('This drawer is empty'); return; } const f = new V3(0, 0, 1).applyQuaternion(quat(rec)); SC.spawn(l[(SC.hash(rec.id) + i * 3) % l.length], at[0] + f.x * 0.16, at[1] + 0.05, at[2] + f.z * 0.16, { rot: 40 }, [f.x * 0.5, 1.2, f.z * 0.5]);
    },
  });

  /* ---------- chair: two curved plywood shells on a steel tube frame ---------- */
  const US = [-1, -0.55, 0, 0.55, 1];
  SC.type('school_chair', seatType({
    label: 'Chair', size: [0.42, 0.82, 0.46], colors: { main: '#ab8259', legs: '#8b9194' }, mass: 4,
    build(g, w, h, d, S) {
      const m = S('main', { rough: 0.42, tex: 'wood' }), s = S('legs', STEEL), W = w / 2 - 0.012, k = h / 0.82, r = 0.0105;
      // seat: v runs from the front edge to the back, hollow in the middle, front edge bent down
      sheet(g, US, [0, 0.03, 0.12, 0.45, 0.85, 0.96, 1], (u, v) => { const e = v < 0.02 ? 0.84 : v < 0.05 ? 0.94 : v > 0.98 ? 0.68 : v > 0.9 ? 0.88 : 1; return [u * W * e, (0.447 + 0.014 * u * u - (v < 0.02 ? 0.026 : v < 0.05 ? 0.019 : v < 0.2 ? 0.006 : 0) - 0.008 * Math.sin(v * Math.PI) + (v > 0.95 ? 0.012 : 0)) * k, d / 2 - 0.012 - v * (d - 0.07)]; }, 0.011, m);
      // back rest: hollow in plan, leaning back, round top corners
      sheet(g, US, [0, 0.06, 0.2, 0.6, 0.82, 0.95, 1], (u, v) => { const e = v < 0.02 ? 0.76 : v < 0.1 ? 0.92 : v > 0.98 ? 0.66 : v > 0.9 ? 0.86 : v > 0.8 ? 0.97 : 1; return [u * W * e, h - 0.31 * k * (1 - v), -d / 2 + 0.05 - 0.036 * v + 0.034 * u * u + (v < 0.05 ? 0.008 : 0)]; }, 0.011, m);
      [-1, 1].forEach((i) => { const x = i * (w / 2 - 0.02), X = i * (w / 2 - 0.012), y = 0.425 * k; bar(g, [X, 0, d / 2 - 0.02], [x, y, 0.07], r, s); bar(g, [X, 0, -d / 2 + 0.012], [x, y, -0.06], r, s); bar(g, [x, y, 0.075], [x, y, -d / 2 + 0.09], r, s); bar(g, [x, y, -d / 2 + 0.092], [x, h - 0.16, -d / 2 + 0.046], r, s); });
      bar(g, [-w / 2 + 0.02, 0.42 * k, 0.06], [w / 2 - 0.02, 0.42 * k, 0.06], r, s); bar(g, [-w / 2 + 0.02, 0.42 * k, -0.06], [w / 2 - 0.02, 0.42 * k, -0.06], r, s);
    },
    shapes: (it, w, h, d) => [[w, 0.045, d - 0.05, 0, 0.41 * h / 0.82, 0.015], [w - 0.02, 0.31, 0.045, 0, h - 0.31, -d / 2 + 0.045], [0.026, 0.4, d - 0.02, -w / 2 + 0.018, 0, 0], [0.026, 0.4, d - 0.02, w / 2 - 0.018, 0, 0]],
  }, { y: 0.45, z: 0.02 }));

  /* ---------- the long black bench ---------- */
  // Black paint, worn through to the wood along the edges
  const wear = () => K.mat('#ffffff', { rough: 0.55, map: K.canvasTex('bench-wear', 1024, 32, (c, W, H) => {
    const r = SC.rng(77); c.fillStyle = '#161312'; c.fillRect(0, 0, W, H); const col = ['#8a6236', '#a67c48', '#6b4a2a', '#4a3524'];
    for (let i = 0; i < 26; i++) { const x = r() * W, l = 12 + r() * r() * 190, y = H * (0.15 + r() * 0.6); for (let k = 0; k < l; k += 3) { const t = 2 + r() * H * 0.34 * Math.sin((k / l) * Math.PI); c.fillStyle = col[(r() * 4) | 0]; c.fillRect((x + k) % W, y - t / 2 + r() * 3, 3.6, t); } }
  }, true) });
  const benchLegs = (w) => { const n = Math.max(1, Math.round((w - 0.3) / 1.15)), a = []; for (let i = 0; i <= n; i++) a.push(-w / 2 + 0.12 + (i * (w - 0.24)) / n); return a; };
  SC.type('bench_black', seatType({
    label: 'Bench', size: [2.4, 0.82, 0.42], colors: { main: '#141110' }, props: { back: true }, mass: 25,
    build(g, w, h, d, S, p) {
      const m = S('main', { rough: 0.42 }), wr = p.worn === false ? m : wear(), f = d / 2, sy = p.back ? 0.45 : h, zb = p.back ? -f + 0.045 : -f, c = 0.011;
      board(g, w, [[zb, sy - 0.036], [f, sy - 0.036], [f, sy - c], [f - c, sy], [zb, sy]], [m, m, wr, m, m]);
      if (p.back) board(g, w, [[-f + 0.004, h - 0.115], [-f + 0.034, h - 0.115], [-f + 0.034, h - c], [-f + 0.034 - c, h], [-f + 0.004, h]], [m, m, wr, m, m]);
      benchLegs(w).forEach((x) => { K.box(g, 0.03, sy - 0.036, 0.03, x, 0, f - 0.045, m); K.box(g, 0.03, p.back ? h - 0.05 : sy - 0.036, p.back ? 0.02 : 0.03, x, 0, p.back ? -f + 0.044 : -f + 0.045, m); K.box(g, 0.025, 0.03, d - 0.09, x, sy - 0.066, 0, m); });
    },
    shapes: (it, w, h, d) => { const b = it.props.back !== false, sy = b ? 0.45 : h, l = [[w, 0.05, d - (b ? 0.04 : 0), 0, sy - 0.05, b ? 0.02 : 0]]; if (b) l.push([w, 0.13, 0.04, 0, h - 0.13, -d / 2 + 0.02]); benchLegs(w).forEach((x) => { l.push([0.035, sy - 0.05, 0.035, x, 0, d / 2 - 0.045]); l.push([0.035, b ? h - 0.13 : sy - 0.05, 0.035, x, 0, -d / 2 + 0.04]); }); return l; },
  }, { y: 0.45, z: 0.04, n: (rec) => Math.max(1, Math.round(rec.size.w / 0.6)) }));

  /* ---------- armchair and sofa ---------- */
  function lounge(g, w, h, d, S, n) {
    const m = S('main', { rough: 0.85 }), c = S('cushion', { rough: 0.9 }), s = S('legs', { rough: 0.5 }), a = 0.12, W = (w - 2 * a) / n;
    [-1, 1].forEach((i) => { soft(g, a, h * 0.68, d - 0.03, i * (w / 2 - a / 2), 0.08, 0.005, 0.03, m); [-1, 1].forEach((j) => K.box(g, 0.045, 0.085, 0.045, i * (w / 2 - 0.06), 0, j * (d / 2 - 0.07), s)); });
    K.box(g, w - 2 * a, 0.18, d - 0.1, 0, 0.09, 0, m); soft(g, w - 2 * a + 0.02, h - 0.1, 0.14, 0, 0.09, -d / 2 + 0.09, 0.035, m);
    for (let i = 0; i < n; i++) { const x = -w / 2 + a + (i + 0.5) * W; soft(g, W - 0.006, 0.16, d - 0.17, x, 0.26, 0.075, 0.035, c); soft(g, W - 0.01, h - 0.46, 0.13, x, 0.42, -d / 2 + 0.2, 0.045, c, -0.12); }
  }
  const loungeCols = (it, w, h, d) => [[w, 0.36, d - 0.04, 0, 0.06, 0], [w - 0.2, h - 0.42, 0.25, 0, 0.42, -d / 2 + 0.145], [0.12, h * 0.68 - 0.34, d - 0.03, -w / 2 + 0.06, 0.42, 0], [0.12, h * 0.68 - 0.34, d - 0.03, w / 2 - 0.06, 0.42, 0], [w - 0.02, 0.06, d - 0.1, 0, 0, 0]];
  SC.type('armchair', seatType({ label: 'Armchair', size: [0.75, 0.8, 0.75], colors: { main: '#33424f', cushion: '#3f5160', legs: '#221d19' }, mass: 20, build(g, w, h, d, S) { lounge(g, w, h, d, S, 1); }, shapes: loungeCols }, { y: 0.4, z: 0.09 }));
  SC.type('sofa2', seatType({ label: 'Sofa', size: [1.5, 0.8, 0.8], colors: { main: '#25272b', cushion: '#2f3237', legs: '#1b1816' }, mass: 42, build(g, w, h, d, S) { lounge(g, w, h, d, S, Math.max(1, Math.round((w - 0.24) / 0.63))); }, shapes: loungeCols }, { y: 0.4, z: 0.09, arm: 0.12, n: (rec) => Math.max(1, Math.round((rec.size.w - 0.24) / 0.63)) }));

  /* ---------- shelves ---------- */
  const boards = (h) => SHELF.filter((y) => y < h - 0.25);
  SC.type('bookshelf', {
    label: 'Bookshelf', size: [0.9, 1.95, 0.35], colors: { main: '#cbb084', back: '#b89c70' }, mass: 70, fixed: true,
    build(g, w, h, d, S) { const m = S('main', { rough: 0.6, tex: 'wood' }), t = 0.022; [-1, 1].forEach((s) => K.box(g, t, h, d, s * (w / 2 - t / 2), 0, 0, m)); boards(h).concat(h).forEach((y) => K.box(g, w - 2 * t, t, d - 0.012, 0, y - t, 0.004, m)); K.box(g, w - 2 * t, h - 0.04, 0.008, 0, 0.038, -d / 2 + 0.006, S('back', { rough: 0.75 })); K.box(g, w - 2 * t, 0.038, 0.014, 0, 0, d / 2 - 0.03, m); },
    shapes: (it, w, h, d) => [[0.022, h, d, -w / 2 + 0.011, 0, 0], [0.022, h, d, w / 2 - 0.011, 0, 0], [w, h, 0.014, 0, 0, -d / 2 + 0.007]].concat(boards(h).concat(h).map((y) => [w - 0.046, y < 0.1 ? y : 0.022, d - 0.016, 0, y < 0.1 ? 0 : y - 0.022, 0.006])),
  });

  /* ---------- cupboard ---------- */
  const CT = 0.02, cupY = (h) => { const n = Math.max(1, Math.round((h - 0.12) / 0.38)), a = []; for (let i = 0; i < n; i++) a.push(0.08 + (i * (h - 0.1)) / n); return a; };
  function carcass(g, w, h, d, m, full) { const D = d - CT, z = -CT / 2, t = CT; [-1, 1].forEach((s) => K.box(g, t, h - 0.05, D, s * (w / 2 - t / 2), 0.05, z, m)); K.box(g, w - 2 * t, t, D, 0, h - t, z, m); K.box(g, w - 0.03, 0.05, D - 0.03, 0, 0, z - 0.01, m); K.box(g, w - 2 * t, h - 0.07, 0.01, 0, 0.05, -d / 2 + 0.006, m); if (full) cupY(h).forEach((y) => K.box(g, w - 2 * t, 0.018, D - 0.02, 0, y - 0.018, z, m)); }
  // one door leaf: hinge at x = 0, s = 1 leaf towards +x, -1 towards -x, outer face at z = CT
  function leaf(g, lw, lh, s, m, hm) { K.box(g, lw - 0.004, lh, CT - 0.002, s * lw / 2, 0, CT / 2, m); K.box(g, 0.014, 0.15, 0.018, s * (lw - 0.045), lh * 0.5 - 0.02, CT + 0.013, hm); }
  function cupObj(size, colors) {
    const [w, h, d] = size, m = K.mat(colors.main, { rough: 0.5 }), dm = K.mat(colors.door || colors.main, { rough: 0.5 }), hm = K.mat(colors.legs || '#8b9194', STEEL), obj = new THREE.Group(), c = new THREE.Group(); carcass(c, w, h, d, m, true); obj.add(K.bake(c));
    const L = [1, -1].map((s) => { const g = new THREE.Group(), p = new THREE.Group(); leaf(g, w / 2, h - 0.062, s, dm, hm); p.add(K.bake(g)); p.position.set(-s * w / 2, 0.056, d / 2 - CT); obj.add(p); return p; }); return { obj, L };
  }
  // x, y, z in world coordinates
  function cupboard(x, y, z, rot, room, o) {
    const size = o.size || [0.9, 1.95, 0.45], [w, h, d] = size, col = Object.assign({ main: '#d5d2c8' }, o.colors), { obj, L } = SC.tx ? RE.tx('cupboard', () => cupObj(size, col)) : cupObj(size, col), k = [0, 0], open = [false, false], stop = [null, null], t = CT, D = d - t;
    const base = [[t, h, D, -w / 2 + t / 2, 0, -t / 2], [t, h, D, w / 2 - t / 2, 0, -t / 2], [w, h, 0.012, 0, 0, -d / 2 + 0.006], [w - 0.042, 0.022, D - 0.014, 0, h - 0.022, 0]].concat(cupY(h).map((q) => [w - 0.042, q < 0.1 ? q : 0.018, D - 0.034, 0, q < 0.1 ? 0 : q - 0.018, -t / 2]));
    const boxes = () => base.concat([1, -1].map((s, i) => (k[i] < 0.02 ? [w / 2 - 0.002, h - 0.06, t, -s * w / 4, 0.056, d / 2 - t / 2] : k[i] > 0.98 ? [t, h - 0.06, w / 2, -s * (w / 2 + t / 2), 0.056, d / 2 - t + w / 4] : null)).filter(Boolean));
    const side = (a) => (a && a.local && a.local.x > 0 ? 1 : 0), f = SC.fixture({ name: o.name || 'Cupboard', x, y, z, rot, room, obj, boxes: boxes(), tip: (q, a) => (o.locked ? 'Locked' : open[side(a)] ? 'E: close the door' : 'E: open the door'), use: (q, a) => turn(side(a)), hit: (q, rec, v) => SC.sound('knock', { at: [x, y + 1, z], vol: SC.clamp(v / 8, 0.1, 0.8) }) });
    function set(i, v) { k[i] = v; L[i].rotation.y = (i ? 1 : -1) * v * 90 * DEG; }
    function turn(i, quiet) {
      if (o.locked) { SC.sound('knock', { at: [x, y + 1, z], vol: 0.4 }); SC.say('Locked'); return; }
      open[i] = !open[i]; if (stop[i]) stop[i](); const a = k[i], b = open[i] ? 1 : 0; if (quiet) { set(i, b); f.setBoxes(boxes()); return; }
      SC.sound(open[i] ? 'door' : 'doorclose', { at: [x, y + 1, z], vol: 0.35 }); set(i, a + (b - a) * 0.05); f.setBoxes(boxes()); stop[i] = SC.animate(0.5, (q) => set(i, a + (b - a) * q), () => { stop[i] = null; set(i, b); f.setBoxes(boxes()); });
    }
    f.turn = turn; f.isOpen = (i) => open[i]; f.things = [];
    // things on the shelves, from the shelf at eye height downwards
    const ys = cupY(h), order = ys.map((q, i) => i).sort((a, b) => Math.abs(ys[a] - 1.15) - Math.abs(ys[b] - 1.15)), cur = ys.map(() => -w / 2 + t + 0.03), a = rot * DEG, c = Math.cos(a), s = Math.sin(a); let at = 0;
    (o.contents || []).forEach((e) => {
      const [type, opt] = Array.isArray(e) ? e : [e, null], cat = RE.catalog[type]; if (!cat) return; const q = opt && opt.size ? { w: opt.size[0], h: opt.size[1], d: opt.size[2] } : cat.size, turned = q.d > D - 0.05 && q.w <= D - 0.05, W = turned ? q.d : q.w, Z = turned ? q.w : q.d; if (Z > D - 0.03) return;
      for (let n = 0; n < order.length; n++) { const i = order[(at + n) % order.length], room1 = (i + 1 < ys.length ? ys[i + 1] - 0.018 : h - 0.022) - ys[i]; if (q.h > room1 - 0.02 || cur[i] + W > w / 2 - t - 0.02) continue; const lx = cur[i] + W / 2, lz = -t / 2 - 0.002; cur[i] += W + 0.035; at = (at + n + 1) % order.length; const r = SC.put(type, x + lx * c + lz * s, y + ys[i] + 0.002, z - lx * s + lz * c, rot + (turned ? 90 : 0), opt || undefined, room); if (r) f.things.push(r); return; }
    });
    if (o.open) { turn(0, true); turn(1, true); } return f;
  }
  SC.cupboard = (R, x, y, z, rot, o) => cupboard(R.x0 + x, R.y0 + y, R.z0 + z, rot || 0, R.r, o || {});

  // The plain type is cheap (one batch for all of them). At the first E it is exchanged for the one with real doors.
  const STUFF = ['folder', 'textbook', 'notebook', 'folder', 'tape_roll', 'book', 'mug', 'folder', 'binder', 'textbook', 'papers', 'glass_cup', 'binder'];
  SC.type('cupboard', {
    label: 'Cupboard', size: [0.9, 1.95, 0.45], colors: { main: '#d5d2c8', door: '#d5d2c8', legs: '#8b9194' }, mass: 70, fixed: true, tip: (rec) => (rec.data.locked ? 'Locked' : 'E: open the door'),
    build(g, w, h, d, S) { carcass(g, w, h, d, S('main', { rough: 0.5 }), false); [1, -1].forEach((s) => { const q = new THREE.Group(); leaf(q, w / 2, h - 0.062, s, S('door', { rough: 0.5 }), S('legs', STEEL)); q.position.set(-s * w / 2, 0.056, d / 2 - CT); g.add(q); }); },
    use(rec, hit) {
      if (tipped(rec)) return; fw.set(0, 0, 1).applyQuaternion(quat(rec)); const rot = Math.atan2(fw.x, fw.z) / DEG, n = SC.hash(Math.round(rec.x * 10) + ':' + Math.round(rec.z * 10)), c = rec.data.contents || STUFF.slice(0, 7).map((t, i) => STUFF[(n + i * 5) % STUFF.length]), s = rec.size, room = rec.room, p = hit && hit.point;
      SC.remove(rec); const f = cupboard(rec.x, rec.y, rec.z, rot, room, { size: [s.w, s.h, s.d], colors: rec.it.colors, contents: c, name: rec.name, locked: rec.data.locked }); const a = rot * DEG; f.turn(p && (p.x - rec.x) * Math.cos(a) - (p.z - rec.z) * Math.sin(a) > 0 ? 1 : 0);
    },
  });

  /* ---------- rows of desks ---------- */
  // x, z = middle of the first desk; the row continues along the desk's own x axis. Pupils look towards the desk's -z side.
  SC.deskRow = function (R, x, z, rot, n, o) {
    o = o || {}; const a = (rot || 0) * DEG, c = Math.cos(a), s = Math.sin(a), out = [], step = 1.3 + (o.gap == null ? 0.02 : o.gap), put = (t, lx, lz, r, q) => out.push(R.put(t, x + lx * c + lz * s, 0, z - lx * s + lz * c, r, q));
    for (let i = 0; i < n; i++) { put('school_desk', i * step, 0, rot || 0, o.desk); if (o.chairs !== 0) [-0.31, 0.31].forEach((u) => put('school_chair', i * step + u, 0.4, (rot || 0) + 180, o.chair)); } return out;
  };
})();
