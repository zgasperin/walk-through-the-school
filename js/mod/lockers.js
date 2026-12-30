/* School lockers that open: long rows in the basement corridors, a free-standing block in the locker hall and small rows in
   the two workshop wings. One fixture per row. Per room there is one merged body mesh, one instanced mesh of doors per look and
   one instanced mesh of number plates (also used for the wheels of the combination locks).
   Contents are made when a door is opened for the first time. SC.lockers = {rows, cells, find(number), open(cell), close(cell)}. */
(function () {
  const SC = window.SC, K = SC.K, PI = Math.PI, DEG = PI / 180, clamp = SC.clamp;
  const H = 1.85, Y0 = 0.08, YM = 0.955, B = 0.018, SHELF = 0.56, ST = 0.014, LEAF = 0.018, END = 0.01;

  /* ---------- looks and rows ---------- */
  const LOOKS = {
    red: { cw: 0.4, d: 0.5, door: '#9d5422', back: '#7a3f1a', frame: '#cfae74', side: '#cba878', inner: '#8d7348', hinge: -1, plate: [0.082, 0.034], grain: 'h', feet: true },
    yellow: { cw: 0.4, d: 0.5, door: '#b4945a', back: '#94784a', frame: '#a98a52', side: '#b09058', inner: '#7a6238', hinge: 1, plate: [0.05, 0.034], grain: 'v', corner: true },
    beech: { cw: 0.42, d: 0.45, door: '#a87440', back: '#8a5f34', frame: '#94652f', side: '#a37241', inner: '#6d4c29', hinge: 1, plate: [0.056, 0.036], grain: 'v', corner: true },
  };
  // room, rot (front: 0 south, 90 east, 180 north, 270 west), at = wall behind it, a = where it starts, n = columns, look, plate colour
  const ROWS = [
    ['B-LOB', 0, -9, 8.7, 3, 'red', 'y'], ['B-LOB', 270, 11, -7.3, 8, 'red', 'y'], ['B-LOB', 90, 11, -7.3, 8, 'red', 'y'], ['B-LOB', 270, 14, -7.7, 11, 'red', 'y'],
    ['B-CN', 90, 5.4, -2.2, 5, 'red', 'y'], ['B-CN', 0, -3, 6.7, 3, 'red', 'y'], ['B-CN', 180, 0, 15, 8, 'red', 'r'], ['B-CN', 180, 0, 22.5, 5, 'red', 'r'],
    ['B-CN', 0, -3, 15.4, 9, 'red', 'r'], ['B-CN', 0, -3, 22, 6, 'red', 'r'],
    ['B-CM', 90, 6.8, 0.6, 9, 'red', 'r'], ['B-CM', 90, 6.8, 10.4, 16, 'yellow', 'w'], ['B-CM', 90, 6.8, 17.3, 9, 'red', 'w'],
    ['B-CM', 270, 9.6, 0.8, 16, 'red', 'w'], ['B-CM', 270, 9.6, 7.3, 8, 'red', 'w'], ['B-CM', 270, 9.6, 11.8, 22, 'red', 'w'],
    ['B-CS', 0, 22.5, 3.7, 7, 'red', 'w'], ['B-CS', 0, 22.5, 9.8, 3, 'red', 'w'], ['B-CS', 0, 22.5, 15, 8, 'red', 'w'], ['B-CS', 0, 22.5, 22.7, 4, 'red', 'w'], ['B-CS', 270, 26, 23.05, 3, 'red', 'y'],
    ['B-CS', 180, 25.3, -1.7, 4, 'red', 'r'], ['B-CS', 180, 25.3, 1.4, 5, 'red', 'r'], ['B-CS', 180, 25.3, 14.9, 5, 'red', 'w'], ['B-CS', 180, 25.3, 16.94, 5, 'red', 'w'],
    ['G-SW', 90, 26, 41.6, 5, 'beech', 'A'], ['G-SW', 270, 28.6, 41.38, 4, 'beech', 'A'], ['G-SW', 90, 26, 51.45, 5, 'beech', 'A'], ['G-SW', 270, 28.6, 51.45, 5, 'beech', 'A'], ['G-SW', 90, 26, 61.15, 4, 'beech', 'A'], ['G-SW', 270, 28.6, 61.15, 4, 'beech', 'A'],
    ['G-EW', 0, -5.7, 44.8, 5, 'beech', 'B'], ['G-EW', 180, -3, 44.8, 5, 'beech', 'B'], ['G-EW', 0, -5.7, 54.8, 5, 'beech', 'B'], ['G-EW', 180, -3, 54.8, 5, 'beech', 'B'],
  ].map(([room, rot, at, a, n, look, plate], i) => {
    const L = LOOKS[look], w = n * L.cw + 2 * END, m = a + w / 2, back = L.d / 2 + (at === 11 ? 0 : 0.004);
    return { i, room, rot, n, look, L, w, plate, x: rot === 90 ? at + back : rot === 270 ? at - back : m, z: rot === 0 ? at + back : rot === 180 ? at - back : m };
  });
  const live = (row) => !!SC.plan.byId[row.room]; // false while the basement is closed: those rows keep their numbers but are not built
  // combination locks: [row, column, code, row that carries the sticky note, end of that row (-1 | 1)]
  const COMBOS = [[3, 6, '317', 1, 1], [8, 4, '508', 9, -1], [13, 9, '264', 10, -1], [15, 6, '931', 11, -1], [18, 3, '740', 16, -1], [24, 3, '185', 23, 1], [27, 2, '629', 25, 1], [32, 2, '453', 31, -1]];
  // bench with coat hooks above: [room, rot, wall, middle, length, hooks]
  const BENCHES = [['B-LOB', 0, -4.06, 11, 0.98, 0], ['B-CN', 0, -3, 20.95, 1.6, 6], ['B-CM', 90, 6.8, 9.2, 1.9, 7], ['B-CS', 180, 25.3, 4.5, 1.9, 7]];

  /* ---------- numbers: every plate has a cell in one texture ---------- */
  const AC = 16, AR = 40, labels = [], cells = [];
  (function number() {
    let n = 1; const own = { A: 1, B: 1 };
    ROWS.forEach((r) => { r.first = labels.length; for (let c = 0; c < r.n; c++) for (let u = 0; u < 2; u++) labels.push(own[r.plate] ? { t: r.plate + own[r.plate]++, s: 'w' } : { t: String(n++), s: r.plate }); if (!live(r)) for (let i = r.first; i < labels.length; i++) labels[i].t = ''; });
  })();
  const DIG = labels.length; for (let i = 0; i < 10; i++) labels.push({ t: String(i), s: 'd' }); const HOUSE = labels.length; labels.push({ t: '', s: 'h' });
  const PLATE = { y: ['#d9b91c', '#26210a'], w: ['#d4d5d2', '#26282a'], r: ['#b8242c', '#f6eeee'], d: ['#f1efe6', '#17181a'], h: ['#3a3d42', '#3a3d42'] };
  function atlas(g, W, HH) {
    const w = W / AC, h = HH / AR; g.fillStyle = '#888'; g.fillRect(0, 0, W, HH); g.textAlign = 'center'; g.textBaseline = 'middle';
    labels.forEach((l, i) => {
      const x = (i % AC) * w, y = Math.floor(i / AC) * h, p = PLATE[l.s]; g.fillStyle = p[0]; g.fillRect(x, y, w, h); if (!l.t) return;
      g.fillStyle = p[1]; g.save(); g.translate(x + w / 2, y + h / 2 + 1.5);
      if (l.s === 'd') { g.scale(3.1, 1); g.font = 'bold 23px Arial'; } else g.font = 'bold 21px Arial'; g.fillText(l.t, 0, 0); g.restore();
    });
  }

  /* ---------- materials ---------- */
  let M = null;
  function mats() {
    if (M) return M; const wood = K.canvasTex('lk:wood', 256, 256, (g, W, HH) => {
      g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, W, HH); const r = SC.rng(77);
      for (let i = 0; i < 26; i++) { const y = r() * HH, h = 6 + r() * 26; g.fillStyle = r() < 0.5 ? 'rgba(60,30,10,.045)' : 'rgba(255,255,255,.12)'; g.fillRect(0, y, W, h); }
      for (let i = 0; i < 150; i++) { const x = r() * W, y = r() * HH; g.fillStyle = 'rgba(50,25,8,' + (0.05 + r() * 0.11).toFixed(3) + ')'; g.fillRect(x, y, 30 + r() * 150, 1); }
    }, true);
    const make = (o) => SC.patch(new THREE.MeshStandardMaterial(o)), board = (rough) => make({ vertexColors: true, map: wood, roughness: rough, userData: SC.tx && window.RE.surf ? { surf: -1 } : {} }), body = board(0.5), leaf = board(0.48);
    const plate = make({ map: K.canvasTex('lk:plates', 1024, 1024, atlas), roughness: 0.4 }), base = plate.onBeforeCompile;
    plate.onBeforeCompile = (s) => { base(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCell;').replace('#include <uv_vertex>', `#include <uv_vertex>
      { float cx = mod(aCell + 0.5, ${AC}.0) - 0.5, cy = floor((aCell + 0.5) / ${AC}.0); vUv = vec2((cx + 0.03 + uv.x * 0.94) / ${AC}.0, 1.0 - (cy + 0.95 - uv.y * 0.9) / ${AR}.0); }`); };
    plate.customProgramCacheKey = () => 'sc-lkplate' + SC.ruinKey(plate);
    const notes = make({ map: K.canvasTex('lk:notes', 512, 256, (g) => COMBOS.forEach((c, i) => { if (!live(ROWS[c[0]])) return; const x = (i % 4) * 128, y = i > 3 ? 128 : 0, l = labels[labelOf(c)].t; g.fillStyle = ['#f3e36a', '#f7b7c4', '#b9e08a', '#9fd6ee'][i % 4]; g.fillRect(x, y, 128, 128); g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(x, y, 128, 20); g.fillStyle = '#23304e'; g.textAlign = 'center'; g.font = 'italic 24px "Segoe Print", "Comic Sans MS", cursive'; g.fillText('omarica', x + 64, y + 44); g.font = 'italic bold 28px "Segoe Print", "Comic Sans MS", cursive'; g.fillText(l, x + 64, y + 74); g.fillText(c[2].split('').join(' '), x + 64, y + 112); })), roughness: 0.9 });
    return (M = { body, leaf, plate, notes });
  }
  const labelOf = (c) => ROWS[c[0]].first + c[1] * 2; // the upper door of that column

  /* ---------- one mesh out of coloured boxes ---------- */
  const lin = {}, col = (h) => lin[h] || (lin[h] = new THREE.Color(h).convertSRGBToLinear().toArray());
  const FACES = [[[1, 0, 0], [1, 2]], [[-1, 0, 0], [1, 2]], [[0, 1, 0], [0, 2]], [[0, -1, 0], [0, 2]], [[0, 0, 1], [0, 1]], [[0, 0, -1], [0, 1]]];
  // sfU: u, v in metres of the surface pattern and its layer: boards are wood, the dark metal parts are painted steel
  const sfOf = (h) => { const S = window.RE.surf; if (!S) return [-1, 1]; const c = col(h), l = S.index[c[0] + c[1] + c[2] < 0.12 ? 'powder' : 'ply']; return [l, S.tile[l]]; };
  function Geo() { this.p = []; this.n = []; this.u = []; this.s = []; this.c = []; this.i = []; this.at(0, 0, 0, 0); }
  Geo.prototype.at = function (x, y, z, rot) { const a = rot * DEG; this.t = [x, y, z, Math.cos(a), Math.sin(a)]; return this; };
  // colours: one hex or six [east, west, top, bottom, front, back]; null leaves the face out. grain h | v
  Geo.prototype.box = function (x0, y0, z0, x1, y1, z1, cs, grain) {
    const lo = [x0, y0, z0], hi = [x1, y1, z1], [tx, ty, tz, c, s] = this.t;
    FACES.forEach(([n, [a, b]], f) => {
      const h = Array.isArray(cs) ? cs[f] : cs; if (!h) return; const q = col(h), k = n[0] ? 0 : n[1] ? 1 : 2, o = this.p.length / 3, sgn = n[k];
      [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([i, j]) => {
        const v = [0, 0, 0]; v[k] = sgn > 0 ? hi[k] : lo[k]; v[a] = i ? hi[a] : lo[a]; v[b] = j ? hi[b] : lo[b];
        this.p.push(tx + v[0] * c + v[2] * s, ty + v[1], tz - v[0] * s + v[2] * c); this.n.push(n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c); this.c.push(q[0], q[1], q[2]);
        const up = v[1], al = k === 0 ? v[2] : v[0]; if (k === 1) this.u.push(v[0] / 0.9, v[2] / 0.9); else if (grain === 'v') this.u.push(up / 0.9, al / 0.9); else this.u.push(al / 0.9, up / 0.9);
        const [layer, T] = sfOf(h), n2 = this.u.length; this.s.push(this.u[n2 - 2] * 0.9 / T, this.u[n2 - 1] * 0.9 / T, layer);
      });
      const flip = (k === 1) === (sgn > 0); // keep the winding outwards
      if (flip) this.i.push(o, o + 2, o + 1, o, o + 3, o + 2); else this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    return this;
  };
  Geo.prototype.disc = function (x, y, z0, z1, r, h) { // short round knob along z
    const q = col(h), S = 8, o = this.p.length / 3, add = (a, b, c, n) => { this.p.push(a, b, c); this.n.push(n[0], n[1], n[2]); this.c.push(q[0], q[1], q[2]); this.u.push(0, 0); this.s.push(0, 0, -1); };
    for (let i = 0; i <= S; i++) { const a = i / S * 2 * PI, c = Math.cos(a), s = Math.sin(a); add(x + c * r, y + s * r, z0, [c, s, 0]); add(x + c * r, y + s * r, z1, [c, s, 0]); add(x + c * r, y + s * r, z1, [0, 0, 1]); }
    const m = this.p.length / 3; add(x, y, z1, [0, 0, 1]);
    for (let i = 0; i < S; i++) { const a = o + i * 3, b = a + 3; this.i.push(a, b, b + 1, a, b + 1, a + 1, a + 2, b + 2, m); }
  };
  Geo.prototype.build = function () { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('sfU', F(this.s, 3)); g.setIndex(this.i); return g; };

  // Door leaf: hinge edge at x = 0, front at z = 0. low = lower door (the beech and yellow doors have the lock near the middle board).
  const leafGeo = {};
  function leaf(look, low) {
    const L = LOOKS[look], key = look + (L.corner && low ? '1' : '0'); if (leafGeo[key]) return leafGeo[key];
    const w = L.cw - 0.027, h = low ? YM - Y0 - B - 0.006 : H - YM - 2 * B - 0.006, g = new Geo(), s = L.hinge, x0 = s < 0 ? 0 : -w;
    g.box(x0, 0, -LEAF, x0 + w, h, 0, [L.back, L.back, L.frame, L.frame, L.door, L.back], L.grain);
    const kx = s < 0 ? w - 0.035 : -w + 0.035, ky = L.corner ? (low ? h - 0.13 : 0.09) : h * 0.47;
    g.disc(kx, ky, 0, 0.006, 0.014, '#8f9296'); g.disc(kx, ky, 0.006, 0.02, 0.009, '#c6c9cb');
    return (leafGeo[key] = g.build());
  }
  // Same buffers, own bounding sphere, so that the instanced meshes of a room can be culled.
  function share(g, r) { const n = new THREE.BufferGeometry(); Object.keys(g.attributes).forEach((k) => n.setAttribute(k, g.attributes[k])); n.setIndex(g.index); n.boundingSphere = new THREE.Sphere(new THREE.Vector3(r.w / 2, 1, r.d / 2), Math.hypot(r.w, r.d) / 2 + 1); return n; }

  function rowBody(g, r, x, z) {
    const L = r.L, D = L.d, w = r.w, f = D / 2, F = L.frame, N = L.inner, S = L.side, l = -w / 2, G = L.grain; g.at(x, 0, z, r.rot);
    g.box(l, Y0, -f, l + END, H, f, [N, S, S, S, F, S], 'v'); g.box(-l - END, Y0, -f, -l, H, f, [S, N, S, S, F, S], 'v');
    g.box(l + END, H - B, -f, -l - END, H, f, [null, null, S, N, F, null], G); g.box(l + END, Y0, -f, -l - END, Y0 + B, f, [null, null, N, '#3a2f22', F, null], G);
    g.box(l + END, YM, -f, -l - END, YM + B, f, [null, null, N, N, F, null], G); g.box(l + END, Y0, -f, -l - END, H, -f + 0.008, [null, null, null, null, N, S], G);
    if (L.feet) { for (let i = 0; i <= r.n; i += 2) [-1, 1].forEach((q) => { const u = clamp(l + END + i * L.cw, l + 0.05, -l - 0.05); g.box(u - 0.022, 0, q * (f - 0.06) - 0.022, u + 0.022, Y0, q * (f - 0.06) + 0.022, '#1d1c1b'); }); } else g.box(l + 0.005, 0, -f, -l - 0.005, Y0, f - 0.035, ['#1c1b1a', '#1c1b1a', null, null, '#1c1b1a', '#1c1b1a']);
    for (let i = 0; i <= r.n; i++) { // upright boards: wide where two cupboards meet, thin between the doors of a pair
      const u = l + END + i * L.cw, e = i % 2 ? 0.009 : 0.018;
      g.box(i ? u - e : u, Y0 + B, -f + 0.008, i < r.n ? u + e : u, H - B, f, [N, N, null, null, F, null], 'v');
      if (i < r.n) [0, 1].forEach((h) => { const y = (h ? YM + B : Y0 + B) + SHELF, x0 = u + (i % 2 ? 0.009 : 0.018); g.box(x0, y, -f + 0.008, x0 + L.cw - 0.027, y + ST, f - 0.07, [null, null, N, N, F, null], G); });
    }
  }

  /* ---------- filling a room ---------- */
  const m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), q4 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const rowsIn = {}; ROWS.filter(live).forEach((r) => { (rowsIn[r.room] = rowsIn[r.room] || []).push(r); });
  SC.fill(Object.keys(rowsIn), (R, room) => {
    const mt = mats(), rows = rowsIn[room.id], body = new Geo(), sets = {}, plates = [], here = [], rng = SC.rng(SC.hash(room.id) + 5);
    rows.forEach((r) => {
      const x = r.x - R.x0, z = r.z - R.z0, L = r.L, l = -r.w / 2 + END; rowBody(body, r, x, z);
      const f = (r.f = R.fixture({ x, y: 0, z, rot: r.rot, boxes: [[r.w, H, L.d, 0, 0, 0]], name: nameOf, tip: tipOf, use: useRow, hit: bumped })); f.row = r; f.runs = [{ a: 0, b: r.n, o: f.cols[0] }]; f.cells = [];
      f.m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(UP, r.rot * DEG), one);
      for (let c = 0; c < r.n; c++) for (let u = 1; u >= 0; u--) {
        const id = r.first + c * 2 + (1 - u), x0 = l + c * L.cw + (c % 2 ? 0.009 : 0.018), x1 = x0 + L.cw - 0.027, fy = u ? YM + B : Y0 + B, top = u ? H - B : YM;
        const q = { f, L, c, u, id, label: labels[id].t, x0, x1, fy, top, y0: fy + 0.003, hx: L.hinge < 0 ? x0 : x1, k: 0, max: 92 + rng() * 14, open: false, locked: rng() < 0.2, used: false, o: null };
        const key = r.look + (L.corner && !u ? '1' : '0'), s = (sets[key] = sets[key] || { look: r.look, low: L.corner && !u, l: [] }); q.set = s; q.di = s.l.length; s.l.push(q);
        q.pl = [plates.length]; const w = x1 - x0, h = top - fy - 0.006, s0 = L.hinge < 0 ? 0 : -w;
        plates.push({ q, i: id, x: L.corner ? s0 + 0.045 : s0 + w / 2, y: L.corner ? h - 0.04 : h - 0.065, z: 0.0025, w: L.plate[0], h: L.plate[1] });
        f.cells.push(q); here.push(q); cells.push(q); q.h = h;
      }
    });
    COMBOS.forEach((cb, k) => {
      const r = ROWS[cb[0]]; if (r.room !== room.id) return; const q = r.f.cells.find((e) => e.c === cb[1] && e.u === 1), mx = (q.L.hinge < 0 ? 1 : -1) * (q.x1 - q.x0) / 2, my = q.h * 0.62;
      q.locked = true; q.combo = cb[2]; q.dig = [0, 0, 0]; q.wheel = [mx, my, 0.05, 0.062]; q.pl.push(plates.length); plates.push({ q, i: HOUSE, x: mx, y: my, z: 0.004, w: 0.176, h: 0.086 });
      for (let i = 0; i < 3; i++) { q.pl.push(plates.length); plates.push({ q, i: DIG, x: mx + (i - 1) * 0.053, y: my, z: 0.0075, w: 0.047, h: 0.062 }); }
      // the note with the number sticks to the end of another row
      const nr = ROWS[cb[3]], e = cb[4], a = nr.rot * DEG, nx = nr.x - R.x0 + e * (nr.w / 2 + 0.003) * Math.cos(a), nz = nr.z - R.z0 - e * (nr.w / 2 + 0.003) * Math.sin(a), rot = nr.rot + e * 90;
      const p = new THREE.PlaneGeometry(0.105, 0.105), u = p.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (k % 4 + u.getX(i)) / 4, (k > 3 ? 0 : 0.5) + u.getY(i) / 2);
      const o = new THREE.Mesh(p, mt.notes); o.rotation.z = 0.07 * (k % 2 ? 1 : -1); const g = new THREE.Group(); g.add(o);
      R.fixture({ name: 'Sticky note', x: nx, y: 1.42, z: nz, rot, obj: g, pick: [0.13, 0.13, 0.03, 0, -0.065, 0.01], solid: false, tip: 'E: read', use: () => { SC.sound('paper', { vol: 0.4 }); SC.say('Omarica ' + q.label + ': ' + cb[2].split('').join(' ')); } });
    });
    // surprises: spread over the doors that open without a number
    const free = here.filter((q) => !q.locked), deal = ['balls', 'duck', 'note', 'flies', 'plant', 'squeak', 'planes', 'music', 'note', 'duck', 'squeak', 'plant'].slice(0, Math.max(4, Math.min(12, Math.round(free.length / 7))));
    deal.forEach((d) => { if (free.length) free.splice(Math.floor(rng() * free.length), 1)[0].kind = d; }); here.forEach((q) => { if (q.combo) q.kind = 'prize'; });

    Object.values(sets).forEach((s) => {
      const im = (s.mesh = new THREE.InstancedMesh(share(leaf(s.look, s.low), R), mt.leaf, s.l.length)), c = new THREE.Color();
      s.l.forEach((q) => { const t = 0.86 + rng() * 0.24, odd = s.look === 'yellow' && rng() < 0.05; im.setColorAt(q.di, odd ? c.setRGB(1.35, 1.12, 1.2) : c.setRGB(t, t * (0.97 + rng() * 0.05), t * 0.98)); }); im.matrixAutoUpdate = true; R.add(im, 0, 0, 0);
    });
    const pg = share(new THREE.PlaneGeometry(1, 1), R), ac = new THREE.InstancedBufferAttribute(new Float32Array(plates.map((p) => p.i)), 1); pg.setAttribute('aCell', ac);
    const pm = new THREE.InstancedMesh(pg, mt.plate, plates.length); R.add(pm, 0, 0, 0); here.forEach((q) => { q.pm = pm; q.plates = plates; q.ac = ac; pose(q, 0); });

    BENCHES.filter((b) => b[0] === room.id).forEach(([, rot, at, mid, len, hooks]) => {
      const al = rot % 180 === 0, off = rot === 0 || rot === 90 ? 0.2 : -0.2, bx = (al ? mid : at + off) - R.x0, bz = (al ? at + off : mid) - R.z0; body.at(bx, 0, bz, rot);
      for (let i = 0; i < 3; i++) body.box(-len / 2, 0.42, -0.165 + i * 0.115, len / 2, 0.45, -0.065 + i * 0.115, '#b98a55', 'h');
      [-1, 1].forEach((s) => { const u = s * (len / 2 - 0.12); body.box(u - 0.02, 0.38, -0.16, u + 0.02, 0.42, 0.17, '#26282a'); body.box(u - 0.02, 0, -0.15, u + 0.02, 0.38, -0.11, '#26282a'); body.box(u - 0.02, 0, 0.12, u + 0.02, 0.38, 0.16, '#26282a'); });
      if (hooks) { body.box(-len / 2, 1.6, -0.198, len / 2, 1.7, -0.178, '#cfae74', 'h'); for (let i = 0; i < hooks; i++) { const u = -len / 2 + len * (i + 0.5) / hooks; body.box(u - 0.008, 1.63, -0.178, u + 0.008, 1.645, -0.11, '#3a3d40'); body.box(u - 0.008, 1.63, -0.122, u + 0.008, 1.675, -0.11, '#3a3d40'); body.box(u - 0.007, 1.585, -0.178, u + 0.007, 1.598, -0.14, '#3a3d40'); body.box(u - 0.007, 1.585, -0.15, u + 0.007, 1.615, -0.14, '#3a3d40'); } }
      R.fixture({ name: 'Bench', x: bx, z: bz, rot, boxes: [[len, 0.45, 0.34, 0, 0, 0]], tip: 'E: sit down', use: (f, hit) => { const u = clamp(hit.local.x, -len / 2 + 0.25, len / 2 - 0.25), a = rot * DEG; SC.sit(f.x + u * Math.cos(a) + 0.02 * Math.sin(a), f.y + 1.2, f.z - u * Math.sin(a) + 0.02 * Math.cos(a), a + PI); } });
    });
    R.add(new THREE.Mesh(body.build(), mt.body), 0, 0, 0);
  });

  // Puts the leaf and everything on it at opening k (0 shut, 1 open)
  function pose(q, k) {
    q.k = k; const s = q.set.mesh; m4.copy(q.f.m).multiply(m5.compose(v3.set(q.hx, q.y0, q.L.d / 2), q4.setFromAxisAngle(UP, q.L.hinge * k * q.max * DEG), one));
    s.setMatrixAt(q.di, m4); s.instanceMatrix.needsUpdate = true;
    q.pl.forEach((i) => { const p = q.plates[i]; m5.compose(v3.set(p.x, p.y, p.z), q4.set(0, 0, 0, 1), new THREE.Vector3(p.w, p.h, 1)); q.pm.setMatrixAt(i, m5.premultiply(m4)); }); q.pm.instanceMatrix.needsUpdate = true;
  }

  /* ---------- colliders: a row is one solid box until a door in it is opened ---------- */
  function addCol(f, b) {
    const o = SC.solidAt(f.x, f.y, f.z, f.rot, b, { ref: f }), w = SC.world, C = SC.CANNON, p = SC.player.pos; f.cols.push(o);
    if (w && C && Math.hypot(o.x - p.x, o.z - p.z) < 4) { const y = new C.Body({ mass: 0 }); y.addShape(new C.Box(new C.Vec3(o.hx, o.hy, o.hz))); y.position.set(o.x, o.y, o.z); y.quaternion.setFromAxisAngle(new C.Vec3(0, 1, 0), Math.atan2(o.s, o.c)); y.col = o; y.fix = f; y.material = w.defaultMaterial; o.b = y; w.addBody(y); }
    return o; // the body exists at once, so that what is put inside has something to stand on
  }
  function delCol(f, o) { if (!o) return; SC.delSolid(o); if (o.b) { SC.world.removeBody(o.b); o.b = null; } const i = f.cols.indexOf(o); if (i >= 0) f.cols.splice(i, 1); }
  function hollow(q) {
    const f = q.f, r = f.row, cw = q.L.cw, D = q.L.d, l = -r.w / 2 + END; if (q.shell) return; q.shell = true;
    const run = f.runs.find((e) => q.c >= e.a && q.c < e.b);
    if (run) {
      f.runs.splice(f.runs.indexOf(run), 1); delCol(f, run.o); [[run.a, q.c], [q.c + 1, run.b]].forEach(([a, b]) => { if (b <= a) return; const x0 = a === 0 ? -r.w / 2 : l + a * cw, x1 = b === r.n ? r.w / 2 : l + b * cw; f.runs.push({ a, b, o: addCol(f, [x1 - x0, H, D, (x0 + x1) / 2, 0, 0]) }); });
      const o = f.cells.find((e) => e.c === q.c && e.u !== q.u); o.block = addCol(f, [cw, o.u ? H - YM - 0.009 : YM + 0.009, D, l + (q.c + 0.5) * cw, o.u ? YM + 0.009 : 0, 0]);
    }
    delCol(f, q.block); q.block = null;
    const a = l + q.c * cw, b = a + cw, y0 = q.u ? YM + 0.009 : 0, y1 = q.u ? H : YM + 0.009, h = y1 - y0, m = (a + b) / 2;
    addCol(f, [q.x0 - a, h, D, (a + q.x0) / 2, y0, 0]); addCol(f, [b - q.x1, h, D, (b + q.x1) / 2, y0, 0]); addCol(f, [cw, h, 0.01, m, y0, -D / 2 + 0.005]);
    addCol(f, [cw, q.fy - y0, D, m, y0, 0]); addCol(f, [cw, y1 - q.top, D, m, q.top, 0]); addCol(f, [cw, ST, D - 0.078, m, q.fy + SHELF, -0.031]);
  }
  function panel(q, how) { // collider of the leaf: 'shut', 'open' or none while it moves
    const f = q.f, D = q.L.d, w = q.x1 - q.x0; delCol(f, q.o); q.o = null;
    if (how === 'shut') q.o = addCol(f, [w, q.top - q.fy, LEAF, (q.x0 + q.x1) / 2, q.fy, D / 2 - LEAF / 2]);
    else if (how === 'open') q.o = addCol(f, [LEAF, q.h, w, q.hx - q.L.hinge * LEAF / 2, q.y0, D / 2 + w / 2]);
  }

  /* ---------- places and things in the space of a row ---------- */
  const toWorld = (f, x, y, z) => { const a = f.rot * DEG, c = Math.cos(a), s = Math.sin(a); return [f.x + x * c + z * s, f.y + y, f.z - x * s + z * c]; };
  const toLocal = (f, x, y, z) => { const a = f.rot * DEG, c = Math.cos(a), s = Math.sin(a), dx = x - f.x, dz = z - f.z; return [dx * c - dz * s, y - f.y, dx * s + dz * c]; };
  const soundAt = (q) => toWorld(q.f, (q.x0 + q.x1) / 2, (q.fy + q.top) / 2, q.L.d / 2);
  const vv = new THREE.Vector3(), qq = new THREE.Quaternion(), qr = new THREE.Quaternion();
  function extent(f, r) { // centre and half size of a loose thing, measured along the axes of the row
    const s = r.size, up = vv.set(0, s.h / 2, 0).applyQuaternion(r.quat), c = toLocal(f, r.x + up.x, r.y + up.y, r.z + up.z), h = [0, 0, 0]; qq.copy(r.quat).premultiply(qr.setFromAxisAngle(UP, -f.rot * DEG));
    [[s.w, 0, 0], [0, s.h, 0], [0, 0, s.d]].forEach((e) => { vv.set(e[0] / 2, e[1] / 2, e[2] / 2).applyQuaternion(qq); h[0] += Math.abs(vv.x); h[1] += Math.abs(vv.y); h[2] += Math.abs(vv.z); }); return { r, c, h };
  }
  function inside(q) { const out = [], f = q.f; SC.looseThings.forEach((r) => { if (r.gone || r === SC.held || Math.abs(r.x - f.x) > 8 || Math.abs(r.z - f.z) > 8) return; const e = extent(f, r), [x, y, z] = e.c; if (x > q.x0 - 0.02 && x < q.x1 + 0.02 && y > q.fy - 0.02 && y < q.top + 0.02 && z > -q.L.d / 2 && z < q.L.d / 2 + 0.03) out.push(e); }); return out; }
  const TURN = [[[0, 0, 0], 'whd'], [[0, 90, 0], 'dhw'], [[-90, 0, 0], 'wdh'], [[0, 0, 90], 'hwd'], [[0, 90, 90], 'dwh']];
  // A free spot for something of that size: {c: centre, q: turn} in the space of the row, or null
  function spot(q, size, shelf, hx, hz) {
    const D = q.L.d, occ = inside(q), X0 = q.x0 + 0.005, X1 = q.x1 - 0.005, Z0 = -D / 2 + 0.014, Z1 = D / 2 - 0.03, floors = [[q.fy, q.fy + SHELF], [q.fy + SHELF + ST, q.top]]; if (shelf) floors.reverse();
    for (const [y0, y1] of floors) for (const [t, k] of TURN) {
      const e = new THREE.Euler(t[0] * DEG, t[1] * DEG, t[2] * DEG, 'YXZ'), w = size[k[0]] / 2, h = size[k[1]] / 2, d = size[k[2]] / 2, z1 = y0 > q.fy + 0.1 ? Z1 - 0.05 : Z1; if (2 * w > X1 - X0 || 2 * h > y1 - y0 - 0.012 || 2 * d > z1 - Z0) continue;
      const cx = (v) => clamp(v, X0 + w, X1 - w), cz = (v) => clamp(v, Z0 + d, z1 - d), xs = [hx, (X0 + X1) / 2, X0, X1, X0 + 0.12, X1 - 0.12].filter((v) => v != null).map(cx), zs = [hz, (Z0 + z1) / 2, Z0, z1].filter((v) => v != null).map(cz);
      for (const z of zs) for (const x of xs) { const c = [x, y0 + h + 0.005, z]; if (!occ.some((o) => Math.abs(o.c[0] - c[0]) < o.h[0] + w + 0.002 && Math.abs(o.c[1] - c[1]) < o.h[1] + h && Math.abs(o.c[2] - c[2]) < o.h[2] + d + 0.002)) return { c, q: new THREE.Quaternion().setFromEuler(e) }; }
    }
    return null;
  }
  function settle(q, r, s) { const f = q.f, b = r.b, p = toWorld(f, s.c[0], s.c[1], s.c[2]), t = new THREE.Quaternion().setFromAxisAngle(UP, f.rot * DEG).multiply(s.q); b.position.set(p[0], p[1], p[2]); b.quaternion.set(t.x, t.y, t.z, t.w); b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); r.quat.copy(t); vv.set(0, -r.size.h / 2, 0).applyQuaternion(t); r.x = p[0] + vv.x; r.y = p[1] + vv.y; r.z = p[2] + vv.z; b.wakeUp(); }

  /* ---------- opening, closing, locks ---------- */
  // What lies in a shut locker belongs to a room that is never seen, so it costs nothing to draw.
  const DARK = { id: 'LOCKER', name: 'Locker', kind: 'locker', seen: 0, live: true, links: [], lampPos: [], solids: [] };
  function move(q, k1, sec, end) { if (q.stop) q.stop(); const k0 = q.k; q.stop = SC.animate(sec, (k) => pose(q, k0 + (k1 - k0) * k), () => { q.stop = null; if (end) end(); }); }
  function open(q) {
    if (q.open) return; const f = q.f; q.open = true; hollow(q); panel(q, null); SC.sound('click', { at: soundAt(q), vol: 0.5 }); SC.sound('door', { at: soundAt(q), vol: 0.35, look: 'locker' });
    if (!q.used) { q.used = true; fillLocker(q); } else inside(q).forEach((e) => { e.r.room = f.room; });
    move(q, 1, 0.38, () => { if (q.open) panel(q, 'open'); }); SC.emit('locker', q);
  }
  function close(q, slam) {
    if (!q.open) return; const D = q.L.d; let stuck = false; const l = inside(q);
    l.forEach((e) => { const s = e.r.size, gap = Math.max(0.03, 0.08 - Math.min(s.w, s.h, s.d) / 2), over = e.c[2] + e.h[2] - (D / 2 - gap); if (over > 0) { if (e.c[2] - e.h[2] - over < -D / 2 + 0.005) stuck = true; else e.push = over; } });
    if (stuck) { SC.sound('knock', { at: soundAt(q), vol: 0.4 }); if (!slam) SC.say('Nekaj je napoti'); if (q.stop) q.stop(); q.stop = SC.animate(0.35, (k) => pose(q, 1 - 0.3 * Math.sin(k * PI)), () => { q.stop = null; }); return; }
    q.open = false; panel(q, null);
    l.forEach((e) => { if (!e.push) return; const p = toWorld(q.f, 0, 0, -e.push), r = e.r, dx = p[0] - q.f.x, dz = p[2] - q.f.z; r.x += dx; r.z += dz; if (r.b) { r.b.position.x += dx; r.b.position.z += dz; } if (r.obj) r.obj.position.set(r.x, r.y, r.z); });
    move(q, 0, slam ? 0.1 : 0.3, () => {
      SC.sound('doorclose', { at: soundAt(q), vol: slam ? 1 : 0.5, look: 'locker' }); if (slam) SC.sound('wood', { at: soundAt(q), vol: 0.9 }); if (q.open) return; panel(q, 'shut');
      inside(q).forEach((e) => { if (e.r.b) e.r.b.sleep(); }); SC.after(0.25, () => { if (!q.open) inside(q).forEach((e) => { e.r.room = DARK; }); });
    });
  }
  function rattle(q) { SC.sound('knock', { at: soundAt(q), vol: 0.35 }); SC.sound('metal', { at: soundAt(q), vol: 0.25 }); SC.say(q.combo ? 'Zaklenjeno. Tri številke odprejo to omarico.' : 'Zaklenjeno'); if (q.stop) q.stop(); q.stop = SC.animate(0.4, (k) => pose(q, 0.016 * Math.abs(Math.sin(k * 16)) * (1 - k)), () => { q.stop = null; pose(q, 0); }); }

  // Which door is meant: a point on the front, inside an open locker or on an open leaf
  function cellAt(f, p) {
    const D = f.row.L.d; if (p.z > D / 2 + 0.004) { let best = null, bd = 0.07; f.cells.forEach((q) => { if (!q.open || p.y < q.y0 - 0.02 || p.y > q.top + 0.02) return; const d = Math.abs(p.x - q.hx); if (d < bd) { bd = d; best = q; } }); if (best) return { q: best, leaf: true }; }
    const c = clamp(Math.floor((p.x + f.row.w / 2 - END) / f.row.L.cw), 0, f.row.n - 1), u = p.y > YM + 0.009 ? 1 : 0; return { q: f.cells[c * 2 + (1 - u)], leaf: false };
  }
  function wheelAt(q, p) { if (!q.combo || !q.locked) return -1; const [mx, my, w, h] = q.wheel, x = p.x - q.hx - mx, y = p.y - q.y0 - my; if (Math.abs(y) > h / 2 + 0.012 || Math.abs(x) > 0.088) return -1; return clamp(Math.floor((x + 0.0795) / 0.053), 0, 2); }
  function nameOf(f, a) { return a && a.local ? 'Locker ' + cellAt(f, a.local).q.label : 'Lockers'; }
  function tipOf(f, a) {
    if (!a || !a.local) return 'E: open'; const { q, leaf } = cellAt(f, a.local), w = q.open ? -1 : wheelAt(q, a.local);
    if (w >= 0) return 'Wheel ' + (w + 1) + ' shows ' + q.dig[w] + ' (' + q.dig.join(' ') + '). E: turn'; if (q.open) return SC.held && !leaf ? 'E: put it in' : 'E: close'; return q.combo && q.locked ? 'Three numbers. E: try the door' : 'E: open';
  }
  function useRow(f, a) {
    if (!a || !a.local) return; const { q, leaf } = cellAt(f, a.local), held = SC.held;
    if (q.open) { if (held && !leaf) putIn(q, held, a.local); else close(q); return; }
    const w = wheelAt(q, a.local);
    if (w >= 0) { q.dig[w] = (q.dig[w] + 1) % 10; q.ac.setX(q.pl[2 + w], DIG + q.dig[w]); q.ac.needsUpdate = true; SC.sound('tick', { at: soundAt(q), vol: 0.6 }); if (q.dig.join('') === q.combo) { q.locked = false; SC.sound('click', { at: soundAt(q), vol: 1 }); SC.say('Klik! Ključavnica se je odprla.'); } return; }
    if (q.locked) { rattle(q); return; } open(q);
  }
  function putIn(q, r, p) {
    const s = spot(q, r.size, p.y > q.fy + SHELF, p.x, null); if (!s) { SC.say(r.size.h > 0.8 || Math.max(r.size.w, r.size.d) > 0.6 ? 'To ne gre v omarico' : 'Tu ni več prostora'); SC.sound('knock', { at: soundAt(q), vol: 0.3 }); return; }
    SC.drop(); if (!r.b) return; settle(q, r, s); SC.sound('drop', { at: soundAt(q), vol: 0.35 });
  }
  // Something heavy or fast against an open leaf slams it
  function bumped(f, r, v) { if (!r || !r.obj || r === SC.held || r.mass * v < 4) return; const e = extent(f, r), D = f.row.L.d; if (e.c[2] < D / 2 - 0.02) return; let best = null, bd = 0.12; f.cells.forEach((q) => { if (!q.open || q.stop || e.c[1] + e.h[1] < q.y0 || e.c[1] - e.h[1] > q.top) return; const d = Math.abs(e.c[0] - q.hx) - e.h[0]; if (d < bd) { bd = d; best = q; } }); if (best) close(best, true); }

  /* ---------- contents ---------- */
  const has = (t) => !!(window.RE.catalog[t]), pick1 = (l, r) => l[Math.floor(r() * l.length)];
  function add(q, type, shelf, o) { if (!has(type)) return null; const c = window.RE.catalog[type].size, sz = o && o.size ? { w: o.size[0], h: o.size[1], d: o.size[2] } : c, s = spot(q, sz, shelf, null, null); if (!s) return null; const p = toWorld(q.f, s.c[0], s.c[1], s.c[2]), r = SC.spawn(type, p[0], p[1] - sz.h / 2, p[2], o); if (r) settle(q, r, s); return r; }
  const COMMON = [
    (q, r) => { add(q, 'school_bag', 0) || add(q, 'backpack', 0); add(q, 'book', 1, { props: { c: Math.floor(r() * 6) } }); },
    (q, r) => { add(q, 'book', 1, { props: { c: Math.floor(r() * 6) } }); add(q, 'textbook', 1); add(q, 'water_bottle', 0) || add(q, 'bottle', 0); },
    (q) => { add(q, 'scarf', 0); add(q, 'cap', 1); add(q, 'umbrella2', 0); },
    (q, r) => { add(q, pick1(['apple', 'banana'], r), 1); add(q, 'juice_box', 1); add(q, 'sandwich', 0); },
    (q, r) => { add(q, 'ball_small', 0); add(q, 'cap', 1); if (r() < 0.5) add(q, 'water_bottle', 0); },
    (q) => { add(q, 'notebook', 1); add(q, 'pencil_case', 1); add(q, 'folder', 0); },
    (q) => { add(q, 'umbrella2', 0); add(q, 'mug', 1) || add(q, 'cup', 1); },
    () => {}, // empty
  ];
  const KIND = {
    balls: (q) => SC.after(0.16, () => avalanche(q)),
    duck: (q) => { add(q, 'lk_duck', 1); },
    note: (q, r) => { add(q, 'lk_note', 0, { props: { t: Math.floor(r() * 4) } }); if (r() < 0.5) add(q, 'apple', 1); },
    flies: (q) => { const s = add(q, 'lk_oldsandwich', 0); if (s) flies(s); SC.say('Fuj!'); },
    plant: (q) => { add(q, 'plant_pot', 0); },
    squeak: (q) => { add(q, 'lk_squeaky', 1); add(q, 'scarf', 0); },
    planes: (q) => { for (let i = 0; i < 3; i++) add(q, 'paper_plane', i % 2); },
    music: (q) => { add(q, 'lk_musicbox', 1); },
    prize: (q) => { add(q, 'lk_musicbox', 1); add(q, 'lk_duck', 0, { colors: { main: '#e9e4f2' } }); add(q, 'lk_note', 0, { props: { t: 4 } }); },
  };
  function fillLocker(q) { const r = SC.rng(q.id * 7919 + 13); for (let i = 0; i < 3; i++) r(); (KIND[q.kind] || pick1(COMMON, r))(q, r); }

  let balls = [];
  function avalanche(q) { // never more than 24 balls in the whole school
    balls.forEach((b) => { if (!b.gone && b !== SC.held) SC.remove(b); }); balls = []; const t = has('pingpong_ball') ? 'pingpong_ball' : 'lk_ball', f = q.f, r = SC.rng(q.id + 3), D = q.L.d;
    for (let i = 0; i < 24; i++) { const x = q.x0 + 0.05 + (i % 5) * 0.066, y = q.fy + 0.05 + Math.floor(i / 10) * 0.1, z = D / 2 - 0.07 - (Math.floor(i / 5) % 2) * 0.09, p = toWorld(f, x, y, z), v = toWorld(f, (r() - 0.5) * 0.9, 0.4 + r() * 1.3, 0.9 + r() * 1.5); const b = SC.spawn(t, p[0], p[1], p[2], null, [v[0] - f.x, v[1] - f.y, v[2] - f.z]); if (b) balls.push(b); }
    for (let i = 0; i < 6; i++) SC.after(0.15 + i * 0.13, () => SC.sound('ball', { at: soundAt(q), vol: 0.3 }));
  }
  function flies(rec) {
    const n = 6, pos = new Float32Array(n * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x0d0d0d, size: 0.009 })); p.frustumCulled = false; SC.loose.add(p);
    const off = SC.tick((dt, t) => {
      if (rec.gone) { SC.loose.remove(p); g.dispose(); off(); return; } const c = rec.b && rec.obj ? rec.obj.position : rec, see = !!rec.room.seen && Math.hypot(c.x - SC.player.pos.x, c.z - SC.player.pos.z) < 6; p.visible = see; if (!see) return;
      for (let i = 0; i < n; i++) { const a = t * (2.3 + i * 0.45) + i * 2, s = 0.05 + 0.03 * Math.sin(t * 1.7 + i); pos[i * 3] = c.x + Math.cos(a) * s; pos[i * 3 + 1] = c.y + 0.09 + 0.04 * Math.sin(t * 5.1 + i * 1.9); pos[i * 3 + 2] = c.z + Math.sin(a * 1.13) * s; } g.attributes.position.needsUpdate = true;
    });
  }

  /* ---------- own small things ---------- */
  const squeak = (r, k) => { const at = [r.x, r.y, r.z]; SC.sound('note', { f: 1250 * k, len: 0.09, at, vol: 0.5 }); SC.after(0.09, () => SC.sound('note', { f: 1700 * k, len: 0.12, at, vol: 0.4 })); };
  const squeaker = (k) => ({ use: (r) => squeak(r, k), useHeld: (r) => squeak(r, k), tip: 'E: squeeze', heldTip: 'E: squeeze', hit: (r, v) => { if (v > 1.4 && (r.sq || 0) < SC.time) { r.sq = SC.time + 0.35; squeak(r, k * 0.92); } } });
  SC.type('lk_duck', Object.assign({ label: 'Rubber duck', size: [0.09, 0.1, 0.12], colors: { main: '#f2c414' }, mass: 0.12, bounce: 0.5, build(g, w, h, d, S) {
    const m = S('main', { rough: 0.35 }), o = K.mat('#e0641a', { rough: 0.4 }), k = K.mat('#17181a', { rough: 0.3 }); K.sphere(g, 0.045, 0, 0.036, -0.012, m, { scale: [1, 0.8, 1.05] }); K.sphere(g, 0.029, 0, 0.07, 0.018, m); K.cyl(g, 0.012, 0.02, 0, 0.066, 0.049, o, { axis: 'z', seg: 8, r2: 0.006 }); K.box(g, 0.02, 0.022, 0.018, 0, 0.044, -0.056, m, { rot: [0.6, 0, 0] }); [-1, 1].forEach((s) => K.sphere(g, 0.0045, s * 0.016, 0.077, 0.041, k));
  } }, squeaker(1)));
  SC.type('lk_squeaky', Object.assign({ label: 'Squeaky pig', size: [0.1, 0.09, 0.15], colors: { main: '#ee9aa8' }, mass: 0.15, bounce: 0.5, build(g, w, h, d, S) {
    const m = S('main', { rough: 0.45 }), k = K.mat('#17181a', { rough: 0.3 }), p = K.mat('#d9707f', { rough: 0.5 }); K.sphere(g, 0.042, 0, 0.05, -0.012, m, { scale: [1, 0.9, 1.3] }); K.sphere(g, 0.03, 0, 0.056, 0.04, m); K.cyl(g, 0.013, 0.012, 0, 0.053, 0.069, p, { axis: 'z', seg: 10 }); [-1, 1].forEach((s) => { K.sphere(g, 0.004, s * 0.013, 0.067, 0.064, k); K.box(g, 0.016, 0.018, 0.005, s * 0.018, 0.076, 0.04, p, { rot: [0, 0, -s * 0.5] }); [-1, 1].forEach((q) => K.cyl(g, 0.01, 0.022, s * 0.024, 0.011, -0.012 + q * 0.03, m, { seg: 8 })); });
  } }, squeaker(0.72)));
  // Beethoven, Ode to Joy
  const TUNE = [330, 330, 349, 392, 392, 349, 330, 294, 262, 262, 294, 330, 330, 294, 294];
  function music(r) { if (r.play) { r.play(); r.play = null; return; } let i = 0, t = 0; const stop = SC.tick((dt) => { if (r.gone) { stop(); return; } t -= dt; if (t > 0) return; if (i >= TUNE.length) { stop(); r.play = null; return; } SC.sound('note', { f: TUNE[i] * 2, len: 0.5, at: [r.x, r.y, r.z], vol: 0.45 }); t = i === 12 ? 0.5 : i === 13 ? 0.18 : 0.34; i++; }); r.play = stop; }
  SC.type('lk_musicbox', { label: 'Music box', size: [0.13, 0.09, 0.1], colors: { main: '#7a4526' }, mass: 0.5, tip: 'E: wind it up', heldTip: 'E: wind it up', use: music, useHeld: music, build(g, w, h, d, S) {
    const m = S('main', { rough: 0.4, tex: 'wood' }), b = K.mat('#d8b24a', { rough: 0.3, metal: 0.7 }); K.box(g, 0.11, 0.06, d, -0.01, 0, 0, m); K.box(g, 0.116, 0.012, d, -0.01, 0.063, 0, m); K.box(g, 0.112, 0.003, d - 0.004, -0.01, 0.06, 0, b); K.cyl(g, 0.02, 0.004, -0.01, 0.077, 0, b, { seg: 14 }); K.cyl(g, 0.004, 0.018, 0.052, 0.035, 0, b, { axis: 'x', seg: 6 }); K.box(g, 0.004, 0.03, 0.006, 0.06, 0.03, 0, b); K.cyl(g, 0.005, 0.01, 0.06, 0.058, 0.004, b, { axis: 'z', seg: 6 });
  } });
  SC.type('lk_oldsandwich', { label: 'Very old sandwich', size: [0.12, 0.055, 0.11], mass: 0.15, tip: 'E: smell', heldTip: 'E: smell', use: () => SC.say('Fuj! Ta je tu že od lani.'), useHeld: () => SC.say('Fuj! Ta je tu že od lani.'), build(g, w, h, d) {
    const b = K.mat('#8f7d4c', { rough: 1, tex: 'speckle' }), v = K.mat('#6f8d4e', { rough: 1, tex: 'speckle' }); K.box(g, w, 0.018, d, 0, 0, 0, b); K.box(g, w - 0.01, 0.012, d - 0.01, 0, 0.018, 0, v); K.box(g, w, 0.018, d, 0, 0.03, 0, b, { rot: [0.04, 0, 0.05] }); [[-0.03, 0.02], [0.025, -0.02], [0.01, 0.035], [-0.02, -0.03]].forEach(([x, z], i) => K.sphere(g, 0.01 + i * 0.002, x, 0.048, z, v, { scale: [1.2, 0.45, 1] }));
  } });
  const TEXT = [['Kdor to najde,', 'ima danes', 'srečo!'], ['Copati so', 'v drugi', 'omarici.'], ['Skrivnost:', '1 + 1 = 10', '(dvojiško)'], ['Prosim, zapri', 'vrata. Piha!', ':-)'], ['BRAVO!', 'Prava', 'kombinacija!']];
  const read = (r) => { SC.sound('paper', { vol: 0.4 }); SC.say(TEXT[(r.it.props.t | 0) % TEXT.length].join(' ')); };
  SC.type('lk_note', { label: 'Note', size: [0.14, 0.012, 0.19], props: { t: 0 }, mass: 0.05, tip: 'E: read', heldTip: 'E: read', use: read, useHeld: read, build(g, w, h, d, S, p) {
    K.box(g, w, 0.005, d, 0, 0, 0, K.mat('#efeadb', { rough: 0.95 })); K.decal(g, w - 0.004, d - 0.004, 0, 0.0062, 0, 'lk:n' + p.t, (c, W, HH) => { c.fillStyle = '#f7f3e6'; c.fillRect(0, 0, W, HH); c.strokeStyle = 'rgba(70,110,180,.3)'; for (let y = 40; y < HH; y += 34) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.fillStyle = '#22356b'; c.textAlign = 'center'; c.font = 'italic bold 30px "Segoe Print", "Comic Sans MS", cursive'; TEXT[(p.t | 0) % TEXT.length].forEach((l, i) => c.fillText(l, W / 2, 104 + i * 68)); }, { rot: [-PI / 2, 0, 0], rough: 0.95 });
  } });
  SC.type('lk_ball', { label: 'Ping-pong ball', size: [0.04, 0.04, 0.04], colors: { main: '#f4f2ea' }, round: 'ball', bounce: 0.85, mass: 0.02, build(g, w, h, d, S) { g.add(new THREE.Mesh(K.geo('lk:ball', () => new THREE.SphereGeometry(0.02, 10, 8).translate(0, 0.02, 0)), S('main', { rough: 0.4 }))); } });

  SC.lockers = { rows: ROWS.filter(live), cells, find: (n) => cells.find((q) => q.label === String(n)), open, close, inside };
})();
