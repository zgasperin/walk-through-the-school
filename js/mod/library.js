/* Library (G-LIB) and reading room (F-CIT): shelves whose books can be pulled out and put back, librarian's desk, returns box,
   rolling ladder, chess, reading lamps, a hidden room, study tables, window seat, computers, telescope. */
(function () {
  const SC = window.SC, K = SC.K, PI = Math.PI, DEG = PI / 180, clamp = SC.clamp;
  const WHITE = '#e9e7e0', CREAM = '#d9c89c', WOOD = '#b98a55', DARK = '#26282b';
  const wood = () => K.mat(WOOD, { rough: 0.55, tex: 'wood' }), white = () => K.mat(WHITE, { rough: 0.6 }), dark = () => K.mat(DARK, { rough: 0.5 }), cream = () => K.mat(CREAM, { rough: 0.7 }), brass = () => K.mat('#b08d4a', { rough: 0.35, metal: 0.7 });
  const lin = (c) => new THREE.Color(c).convertSRGBToLinear();
  const pickOf = (l, r) => l[Math.floor((r ? r() : Math.random()) * l.length)];
  const isBook = (r) => !!r && /^(book|textbook|notebook)$/.test(r.type);
  const world = (f, x, y, z) => { const a = f.rot * DEG, c = Math.cos(a), s = Math.sin(a); return [f.x + x * c + z * s, f.y + y, f.z - x * s + z * c]; };
  const T0 = (x, z, rot) => ({ x, z, c: Math.cos((rot || 0) * DEG), s: Math.sin((rot || 0) * DEG) });
  const sub = (g, x, y, z, rot) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = (rot || 0) * DEG; g.add(o); return o; };
  const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), VP = new THREE.Vector3(), VS = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
  const place = (m, i, x, y, z, rot, sx, sy, sz) => { m.setMatrixAt(i, M4.compose(VP.set(x, y, z), QQ.setFromAxisAngle(UP, (rot || 0) * DEG), VS.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz))); m.instanceMatrix.needsUpdate = true; };
  const instanced = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setMatrixAt(i, NONE); return m; };

  /* Merge everything without a texture into one mesh with colours in the vertices: one draw call instead of one per colour. */
  let paint = null, paintS = null; // paintS: the same with surface patterns, one layer per vertex in sfU
  function flat(group, plain) {
    paint = paint || SC.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.03 })); const b = K.bake(group), out = new THREE.Group(), l = []; b.children.slice().forEach((m) => { if (m.isInstancedMesh || m.userData.noBake || m.material.map && !plain || m.material.transparent) { m.userData.noBake = true; out.add(m); } else l.push(m); });
    if (l.length) {
      let nv = 0, ni = 0; l.forEach((m) => { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; }); const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0;
      l.forEach((m) => { const a = m.geometry.attributes, x = m.geometry.index.array, c = m.material.color, n = a.position.count; P.set(a.position.array, v * 3); N.set(a.normal.array, v * 3); for (let k = v; k < v + n; k++) { C[k * 3] = c.r; C[k * 3 + 1] = c.g; C[k * 3 + 2] = c.b; } for (let k = 0; k < x.length; k++) I[i + k] = x[k] + v; v += n; i += x.length; });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); let m = paint; if (l.some((q) => q.geometry.attributes.sfU)) { const S = new Float32Array(nv * 3); let o = 0; l.forEach((q) => { const a = q.geometry.attributes, n = a.position.count; if (a.sfU) S.set(a.sfU.array, o * 3); else for (let j = o; j < o + n; j++) S[j * 3 + 2] = -1; o += n; }); g.setAttribute('sfU', new THREE.BufferAttribute(S, 3)); if (!paintS) { paintS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.03 }); paintS.userData.surf = 0; SC.patch(paintS); } m = paintS; } const me = new THREE.Mesh(g, m); me.userData.noBake = true; out.add(me);
    }
    return out;
  }
  // still scenery of a room, drawn through flat()
  const still = (R, draw, boxes) => R.scene((g) => { const a = new THREE.Group(); draw(a); g.add(flat(a)); }, boxes);

  /* ---------- invented titles ---------- */
  const T1 = ['The Quiet', 'The Patient', 'Seven Small', 'The Last', 'Notes on the', 'A Short History of the', 'The Upside-down', 'How to Tame a', 'The Secret Life of the', 'Letters to a', 'The Clockwork', 'Forty Uses for a', 'The Invisible', 'Winter with a', 'The Stubborn'], T2 = ['Gearbox', 'Lighthouse', 'Transistor', 'Bridge', 'Teapot', 'Compass', 'Soldering Iron', 'Snowplough', 'Umbrella', 'Magnet', 'Beehive', 'Bicycle', 'Thunderstorm', 'Staircase', 'Pencil', 'Hedgehog', 'Windmill', 'Sandwich'];
  const title = () => { const a = pickOf(T1); let b = pickOf(T2); if (/^(Seven|Two)/.test(a)) b = b.replace(/ch$|x$/, (m) => m + 'e') + 's'; if (/ a$/.test(a) && /^[AEIOU]/.test(b)) return a + 'n ' + b; return a + ' ' + b; };
  const titleOf = (r) => { if (!r.data.title) { r.data.title = title(); r.name = r.data.title; } return r.data.title; };

  /* ---------- quads with one texture, merged by hand ---------- */
  function Batch() { this.p = []; this.n = []; this.t = []; this.i = []; this.s = []; this.layer = -1; } // layer >= 0: surface pattern of the next quads
  // corner o, edges u and v in the space of T; uv = [u0,v0,u1,v1]
  Batch.prototype.rect = function (T, ox, oy, oz, ux, uy, uz, vx, vy, vz, u0, v0, u1, v1) {
    const { p, n, t, i } = this, k = p.length / 3, c = T.c, s = T.s; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    const X = nx * c + nz * s, Z = -nx * s + nz * c, put = (x, y, z) => p.push(T.x + x * c + z * s, y, T.z - x * s + z * c);
    put(ox, oy, oz); put(ox + ux, oy + uy, oz + uz); put(ox + ux + vx, oy + uy + vy, oz + uz + vz); put(ox + vx, oy + vy, oz + vz);
    n.push(X, ny, Z, X, ny, Z, X, ny, Z, X, ny, Z); t.push(u0, v0, u1, v0, u1, v1, u0, v1); i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    if (this.layer >= 0) { const q = window.RE.surf.tile[this.layer], a = Math.hypot(ux, uy, uz) / q, b = Math.hypot(vx, vy, vz) / q, o = ox * 3.7 + oy * 5.3, l = this.layer; this.s.push(o, o, l, o + a, o, l, o + a, o + b, l, o, o + b, l); }
  };
  Batch.prototype.mesh = function (m) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setIndex(this.i); if (this.s.length) g.setAttribute('sfU', new THREE.Float32BufferAttribute(this.s, 3)); const me = new THREE.Mesh(g, m); me.userData.noBake = true; return me; };

  /* ---------- book spines: 7 strips of 1.5 m, the 8th holds paper and darkness ---------- */
  const COL = ['#8c2f2a', '#23476b', '#2f6146', '#c9a13b', '#e4ddca', '#3b3a40', '#a65a2a', '#5a3b66', '#7f9db0', '#d8d3c4', '#b7442f', '#1f3a34', '#c8b48a', '#46719a', '#f0ece0', '#6e2436', '#7a8a4a', '#d98a3a'];
  let strips = null;
  function bookMat() {
    if (strips) return strips.mat; const S = [], r = SC.rng(77), W = 1024, words = ['KOVINE', 'VEZJA', 'MOSTOVI', 'OBLAKI', 'ZVEZDE', 'ORODJA', 'POTI', 'MORJE', 'GOZD', 'STROJI', 'SVETLOBA', 'PESMI', 'VALOVI', 'ZGODBE', 'OTOKI', 'ATOMI', 'ZIMA', 'BARVE'];
    const tex = K.canvasTex('lib:spines', W, W, (g) => {
      for (let j = 0; j < 7; j++) {
        const l = [], y = j * 128; let x = 0; S.push(l); let run = 0, col = COL[0];
        while (x < W) {
          let w = 13 + Math.floor(r() * r() * 34); if (run <= 0) { col = pickOf(COL, r); run = r() < 0.25 ? 3 + Math.floor(r() * 5) : 1; } run--; if (W - x - w < 13) w = W - x;
          g.fillStyle = col; g.fillRect(x, y, w, 128); const light = /^#[c-f]/.test(col), ink = light ? 'rgba(40,30,25,.85)' : pickOf(['rgba(245,235,205,.9)', 'rgba(225,185,95,.95)'], r), q = r();
          if (q < 0.4) { g.fillStyle = ink; g.fillRect(x, y + 12, w, 2); g.fillRect(x, y + 16, w, 1); g.fillRect(x, y + 108, w, 2); } else if (q < 0.6) { g.fillStyle = pickOf(COL, r); g.fillRect(x, y + 26, w, 30); } else if (q < 0.7) { g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(x + 2, y + 100, w - 4, 16); }
          g.fillStyle = ink; if (w > 16 && r() < 0.7) { g.save(); g.translate(x + w / 2, y + 60); g.rotate(PI / 2); g.font = `bold ${Math.min(15, w - 7)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(pickOf(words, r), 0, 0, 74); g.restore(); } else g.fillRect(x + w / 2 - 1.5, y + 32, 3, 30 + r() * 30);
          const sh = g.createLinearGradient(x, 0, x + w, 0); sh.addColorStop(0, 'rgba(0,0,0,.5)'); sh.addColorStop(0.22, 'rgba(255,255,255,.12)'); sh.addColorStop(0.75, 'rgba(0,0,0,.05)'); sh.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = sh; g.fillRect(x, y, w, 128);
          l.push([x / W, (x + w) / W, w / W * 1.55]); x += w;
        }
      }
      g.fillStyle = '#e2d8bf'; g.fillRect(0, 896, 512, 128); g.fillStyle = 'rgba(120,100,70,.35)'; for (let i = 0; i < 60; i++) g.fillRect(0, 898 + i * 2.1, 512, 0.8); g.fillStyle = '#0d0b0a'; g.fillRect(512, 896, 512, 128);
    });
    tex.anisotropy = 8; strips = { S, mat: K.mat('#ffffff', { map: tex, rough: 0.75 }) };
    if (SC.tx && window.RE.surf) { const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }); m.userData.surf = window.RE.surf.index.paper; strips.mat = SC.patch(m); strips.tx = window.RE.surf.index; }
    return strips.mat;
  }
  // One row of books from xa to xb standing on y, front edge at z. Returns the end of the row.
  function row(B, T, xa, xb, y, z, room, r) {
    let x = xa; const S = strips.S, D = 0.19;
    const side = (px, h, l, dir, j) => { const v = 1 - (j + 0.6) / 8, u = (l[0] + l[1]) / 2; if (dir > 0) B.rect(T, px, y, z - 0.01, 0, 0, -D, 0, h, 0, u, v, u + 0.002, v + 0.01); else B.rect(T, px, y, z - 0.01 - D, 0, 0, D, 0, h, 0, u, v, u + 0.002, v + 0.01); };
    let last = null, lastH = 0;
    while (x < xb - 0.02) {
      const j = Math.floor(r() * 7), l = S[j]; let i = Math.floor(r() * l.length), n = 1 + Math.floor(r() * 4), w = 0; const i0 = i; while (n-- && i < l.length && x + w + l[i][2] <= xb) w += l[i++][2]; if (!w) break;
      if (strips.tx) B.layer = j % 2 ? strips.tx.fabric : strips.tx.paper; // cloth bound and paper covers
      const h = Math.min(room, 0.185 + r() * 0.085), zf = z - r() * 0.02, v1 = 1 - j / 8 - 0.002, v0 = 1 - (j + 1) / 8 + 0.002;
      B.rect(T, x, y, zf, w, 0, 0, 0, h, 0, l[i0][0], v0, l[i - 1][1], v1); const cover = B.layer; if (strips.tx) B.layer = strips.tx.paper; B.rect(T, x, y + h, zf, w, 0, 0, 0, 0, -D, 0.02, 0.02, 0.4, 0.1); B.layer = cover;
      if (!last || h > lastH + 0.02) side(x, h, l[i0], -1, j); if (last && lastH > h + 0.02) side(x, lastH, last[0], 1, last[1]); last = [l[i - 1], j]; lastH = h; x += w + (r() < 0.12 ? 0.012 : 0.0005);
    }
    if (last) side(x, lastH, last[0], 1, last[1]);
    return x;
  }

  /* ---------- shelves ---------- */
  // o: x, z (middle), rot, bays, rows, H, two (books on both sides), bw, T (depth). Draws boards into g and books into B, returns what the fixture needs.
  function shelf(g, B, o, r) {
    const bw = o.bw || 0.9, L = o.bays * bw, T = o.T || (o.two ? 0.56 : 0.3), base = 0.09, pitch = (o.H - base - 0.02) / o.rows, a = o.plain ? g : sub(g, o.x, 0, o.z, o.rot), W = white(), rows = {};
    for (let i = 0; i <= o.bays; i++) { const e = i === 0 || i === o.bays; K.box(a, e ? 0.03 : 0.02, o.H, e ? T + 0.01 : T - 0.01, -L / 2 + i * bw + (i === 0 ? 0.015 : i === o.bays ? -0.015 : 0), 0, 0, e ? cream() : W); }
    for (let k = 0; k <= o.rows; k++) K.box(a, L - 0.06, 0.02, T - 0.015, 0, base - 0.02 + k * pitch, 0, W);
    K.box(a, L - 0.06, base - 0.02, T - 0.06, 0, 0, 0, W); K.box(a, L - 0.06, o.H - base, 0.012, 0, base, o.two ? 0 : -T / 2 + 0.007, cream());
    (o.two ? [1, -1] : [1]).forEach((sd) => { const TT = T0(o.plain ? 0 : o.x, o.plain ? 0 : o.z, (o.plain ? 0 : o.rot) + (sd < 0 ? 180 : 0)); for (let b = 0; b < o.bays; b++) for (let k = 0; k < o.rows; k++) { const xa = -L / 2 + b * bw + 0.032, full = xa + bw - 0.064, xb = r() < 0.72 ? full : xa + (bw - 0.064) * (0.55 + r() * 0.4), y = base + k * pitch + 0.001; rows[sd + '|' + b + '|' + k] = [xa, row(B, TT, xa, xb, y, T / 2 - 0.022, pitch - 0.045, r)]; } });
    return { L, T, base, pitch, bw, rows, o };
  }
  // The slot that was meant: side, row and place along the shelf, in the space of the fixture
  function slotAt(s, l) {
    const sd = s.o.two && l.z < 0 ? -1 : 1, x = l.x * sd, b = clamp(Math.floor((x + s.L / 2) / s.bw), 0, s.o.bays - 1), k = clamp(Math.floor((l.y - s.base) / s.pitch), 0, s.o.rows - 1), q = s.rows[sd + '|' + b + '|' + k];
    return { sd, k, u: clamp(x, q[0] + 0.025, Math.max(q[0] + 0.03, q[1] - 0.025)), y: s.base + k * s.pitch, z: s.T / 2 - 0.016 };
  }
  // Dark gaps and books laid on a row, one pair of instanced meshes per room
  function gapKeeper(R) {
    const N = 70, m = instanced(K.geo('box', () => new THREE.BoxGeometry(1, 1, 1)), K.mat('#0b0908', { rough: 1 }), N), x = instanced(K.geo('box'), SC.patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 })), 30);
    for (let i = 0; i < 30; i++) x.setColorAt(i, lin(COL[i % 14])); R.add(m); R.add(x); const q = { gaps: [], free: Array.from({ length: N }, (_, i) => N - 1 - i), extra: 0, R };
    const set = (mesh, i, f, s, w, h, d, y, dz) => { const p = world(f, s.u * s.sd, y, (s.z + dz) * s.sd); place(mesh, i, p[0] - m.position.x, p[1] - m.position.y, p[2] - m.position.z, f.rot, w, h, d); };
    q.open = (f, s, w, rec) => { if (!q.free.length) q.close(q.gaps[0]); const i = q.free.pop(), g = { i, f, s, rec }; set(m, i, f, s, w, Math.min(0.265, f.shelf.pitch - 0.045), 0.012, s.y + 0.13 - 0.0, 0); q.gaps.push(g); return g; };
    q.close = (g) => { m.setMatrixAt(g.i, NONE); m.instanceMatrix.needsUpdate = true; q.free.push(g.i); q.gaps.splice(q.gaps.indexOf(g), 1); if (g.rec && !g.rec.gone && g.rec !== SC.held && g.rec.data.gap === g && Math.hypot(g.rec.x - SC.player.pos.x, g.rec.z - SC.player.pos.z) > 4) SC.remove(g.rec); };
    q.lay = (f, s) => { const i = q.extra++ % 30; set(x, i, f, s, 0.2, 0.028, 0.15, s.y + f.shelf.pitch - 0.045, -0.085); };
    return q;
  }
  function takeBook(f, s) {
    const q = f.keep, p = world(f, s.u * s.sd, s.y + 0.02, (s.z + 0.16) * s.sd), r = SC.spawn('book', p[0], p[1], p[2], { rot: f.rot + (s.sd < 0 ? 180 : 0), props: { c: Math.floor(Math.random() * 6) } }, [0, 0.4, 0]); if (!r) return;
    titleOf(r); r.data.gap = q.open(f, s, 0.034, r); SC.sound('swish', { at: p, vol: 0.4 }); if (!SC.held) SC.grab(r); SC.say('“' + r.data.title + '”'); return r;
  }
  function backBook(f, s) {
    const r = SC.held, q = f.keep, d = (g) => Math.abs(g.s.u - s.u) + (g.s.k !== s.k ? 0.3 : 0) + (g.s.sd !== s.sd ? 9 : 0); let best = null; q.gaps.forEach((g) => { if (g.f === f && d(g) < 1.3 && (!best || d(g) < d(best))) best = g; });
    const own = r.data.gap; SC.remove(r); if (best) { if (own && own !== best && own.rec === r) own.rec = null; best.rec = null; q.close(best); } else q.lay(f, s); SC.sound('wood', { at: world(f, s.u * s.sd, s.y, s.z * s.sd), vol: 0.5 }); SC.say(best ? 'Back in its place.' : 'Laid on top of the row.');
  }
  function useShelf(f, hit) { const s = slotAt(f.shelf, hit.local); if (isBook(SC.held)) backBook(f, s); else if (SC.held) SC.say('Hands full. Q puts things down.'); else takeBook(f, s); }
  const shelfTip = () => (isBook(SC.held) ? 'E: put the book back' : 'E: pull out a book');
  function shelfFixture(R, keep, s) { const o = s.o; return R.fixture({ name: o.name || 'Bookshelf', x: o.x, z: o.z, rot: o.rot, boxes: [[s.L, o.H, s.T, 0, 0, 0]], tip: shelfTip, use: useShelf, shelf: s, keep }); }

  /* ---------- signs and pictures, one texture ---------- */
  const SIGNS = ['TEHNIKA', 'LEPOSLOVJE', 'NARAVOSLOVJE', 'UMETNOST', 'ZGODOVINA', 'POTOPISI', 'JEZIKI', 'POEZIJA', 'TIŠINA, PROSIM', 'KNJIŽNICA', 'VRAČILO KNJIG', 'NAŠEL SI ME!'];
  function signMat() {
    return K.mat('#ffffff', { rough: 0.7, map: K.canvasTex('lib:signs', 1024, 512, (g) => {
      const c = ['#d9702a', '#2f7fb8', '#5d9a35', '#8a4a8c', '#a63a32', '#2c8c86', '#c29a2c', '#c25a7c', '#22252a', '#22252a', '#2f7fb8', '#3a3058'];
      SIGNS.forEach((t, i) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 128; g.fillStyle = c[i]; g.fillRect(x, y, 256, 128); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(x + 20, y + 92, 216, 4); g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + 128, y + 58, 220); });
      for (let i = 0; i < 4; i++) { // landscapes
        const x = i * 256, y = 384, sky = [['#f3c98b', '#d9765a'], ['#bcd9ea', '#5f93bd'], ['#d8e6c4', '#8fb8a0'], ['#2a2f58', '#7a5a92']][i]; g.save(); g.beginPath(); g.rect(x, y, 256, 128); g.clip(); const s = g.createLinearGradient(0, y, 0, y + 128); s.addColorStop(0, sky[1]); s.addColorStop(1, sky[0]); g.fillStyle = s; g.fillRect(x, y, 256, 128); g.fillStyle = i === 3 ? '#f4efc8' : '#fff3cf'; g.beginPath(); g.arc(x + 60 + i * 40, y + 38, 14, 0, 7); g.fill();
        [['#7f8f9c', 70, 26, 0.030], ['#4f6b5a', 92, 14, 0.045], ['#2f4336', 110, 8, 0.07]].forEach(([k, h, a, w], n) => { g.fillStyle = k; g.beginPath(); g.moveTo(x, y + 128); for (let u = 0; u <= 256; u += 8) g.lineTo(x + u, y + h - Math.abs(Math.sin(u * w + i * 2 + n)) * a); g.lineTo(x + 256, y + 128); g.fill(); }); g.restore();
      }
    }) });
  }
  function sign(B, F, i, x, y, z, rot, w, h, framed) { const c = i % 4, q = Math.floor(i / 4), T = T0(x, z, rot), e = 0.002; B.rect(T, -w / 2, y - h / 2, 0.012, w, 0, 0, 0, h, 0, c / 4 + e, 1 - (q + 1) / 4 + e * 2, (c + 1) / 4 - e, 1 - q / 4 - e * 2); K.box(sub(F, x, 0, z, rot), w + (framed ? 0.07 : 0.01), h + (framed ? 0.07 : 0.01), 0.018, 0, y - h / 2 - (framed ? 0.035 : 0.005), 0, dark()); }

  /* ---------- reading lamps ---------- */
  // list: [x, y, z, kind 't' table | 'f' floor | 'l' lantern, on]
  function lamps(R, g, list) {
    const shade = instanced(K.geo('lib:shade', () => new THREE.CylinderGeometry(0.55, 1, 1, 16, 1, true)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), list.length);
    const pool = instanced(K.geo('lib:pool', () => new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2)), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: K.canvasTex('lib:pool', 128, 128, (c, W, H) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); const q = c.createRadialGradient(64, 64, 4, 64, 64, 63); q.addColorStop(0, 'rgb(150,118,66)'); q.addColorStop(0.5, 'rgb(62,46,24)'); q.addColorStop(1, 'rgb(0,0,0)'); c.fillStyle = q; c.fillRect(0, 0, W, H); }) }), list.length);
    const ON = lin('#ffeebc'), OFF = { t: lin('#1f5a43'), f: lin('#a3977c'), l: lin('#6b4a26') };
    list.forEach(([x, y, z, k, on, size], i) => {
      const m = brass(), a = sub(g, x, y, z, 0), H = k === 't' ? 0.42 : k === 'f' ? 1.62 : 0.3, r = k === 't' ? 0.13 : k === 'f' ? 0.2 : 0.08, sh = k === 't' ? 0.12 : k === 'f' ? 0.24 : 0.17;
      K.cyl(a, k === 'f' ? 0.15 : k === 'l' ? 0.1 : 0.08, 0.02, 0, 0.01, 0, m, { seg: 14 }); if (k !== 'l') K.cyl(a, 0.01, H - 0.04, 0, H / 2, 0, m, { seg: 6 }); else { K.cyl(a, 0.09, 0.03, 0, 0.225, 0, m, { seg: 12, r2: 0.03 }); K.torus(a, 0.05, 0.005, 0, 0.27, 0, m); }
      const y0 = k === 'l' ? 0.11 : H - sh / 2; place(shade, i, x, y + y0, z, 0, r, sh, r); if (k !== 'l') K.cyl(a, r * 0.55, 0.01, 0, H, 0, m, { seg: 12 });
      const f = R.fixture({ name: k === 'l' ? 'Lantern' : 'Reading lamp', x, y, z, boxes: k === 'f' ? [[0.3, 0.03, 0.3, 0, 0, 0], [0.05, H, 0.05, 0, 0, 0], [0.36, sh + 0.04, 0.36, 0, H - sh - 0.02, 0]] : [[r * 1.7, H, r * 1.7, 0, 0, 0]], tip: () => (f.on ? 'E: switch off' : 'E: switch on'), use: () => { set(!f.on); SC.sound('switch', { at: [f.x, f.y + H, f.z] }); } });
      const set = (v) => { f.on = v; shade.setColorAt(i, v ? ON : OFF[k]); shade.instanceColor.needsUpdate = true; const s = size || (k === 't' ? 0.95 : 1.1); if (v) place(pool, i, x, y + 0.006, z, 0, s, 1, s); else { pool.setMatrixAt(i, NONE); pool.instanceMatrix.needsUpdate = true; } };
      set(!!on);
    });
    R.add(shade); R.add(pool); pool.renderOrder = 2;
  }

  /* ---------- a large plant (still) ---------- */
  function plant(g, x, z, s, r) { const a = sub(g, x, 0, z, 0), gr = K.mat('#4c7a3a', { rough: 0.8 }), g2 = K.mat('#6a9a48', { rough: 0.8 }); K.cyl(a, 0.13 * s, 0.3 * s, 0, 0.15 * s, 0, K.mat('#a8542f', { rough: 0.8 }), { seg: 12, r2: 0.18 * s }); for (let i = 0; i < 16; i++) { const t = i * 2.4, e = (0.35 + r() * 0.75) * s, k = 0.1 + r() * 0.25, m = K.box(a, 0.075 * s, e, 0.008, Math.sin(t) * k * e * 0.9, 0.27 * s, Math.cos(t) * k * e * 0.9, i % 2 ? gr : g2); m.rotation.order = 'YXZ'; m.rotation.set(k * 1.9, t, 0); } }
  const rug = (g, x, z, w, d, c) => { K.box(g, w, 0.006, d, x, 0.001, z, K.mat(c, { rough: 1 })); K.box(g, w - 0.3, 0.008, d - 0.3, x, 0.001, z, K.mat('#d8c7a0', { rough: 1 })); K.box(g, w - 0.44, 0.01, d - 0.44, x, 0.001, z, K.mat(c, { rough: 1 })); };

  /* ---------- screens ---------- */
  const SCR = [['#11151b', (g) => { g.fillStyle = '#2a3340'; g.fillRect(118, 74, 20, 4); }], ['#eef2f4', (g) => { g.fillStyle = '#2f7fb8'; g.fillRect(0, 0, 256, 26); g.fillStyle = '#fff'; g.font = 'bold 15px sans-serif'; g.fillText('Katalog knjig', 10, 18); g.fillStyle = '#fff'; g.fillRect(10, 36, 180, 16); g.strokeStyle = '#90a0aa'; g.strokeRect(10, 36, 180, 16); for (let i = 0; i < 6; i++) { g.fillStyle = COL[i]; g.fillRect(12, 62 + i * 15, 9, 12); g.fillStyle = '#55606a'; g.fillRect(28, 64 + i * 15, 90 + (i * 37) % 70, 3); g.fillStyle = '#a5b0b8'; g.fillRect(28, 70 + i * 15, 60 + (i * 53) % 50, 2); } }], ['#101a3a', (g) => { const r = SC.rng(4); for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,${200 + r() * 55 | 0},${0.3 + r() * 0.7})`; g.fillRect(r() * 256, r() * 160, 1 + r() * 2, 1 + r() * 2); } g.fillStyle = '#e8c65a'; g.beginPath(); g.arc(190, 50, 18, 0, 7); g.fill(); }], ['#f6efe0', (g) => { g.fillStyle = '#3b3a40'; for (let i = 0; i < 13; i++) g.fillRect(24, 20 + i * 9, i % 5 === 4 ? 90 : 190 + (i * 31) % 18, 3); }]];
  const screenMat = (i) => (screenMat[i] = screenMat[i] || new THREE.MeshBasicMaterial({ color: 0xe0e0e0, map: K.canvasTex('lib:scr' + i, 256, 160, (g, W, H) => { g.fillStyle = SCR[i][0]; g.fillRect(0, 0, W, H); SCR[i][1](g); }) }));
  const screen = () => { const m = new THREE.Mesh(K.geo('plane', () => new THREE.PlaneGeometry(1, 1)), screenMat(1)); m.scale.set(0.46, 0.28, 1); m.userData.i = 1; return m; };
  const nextScreen = (m, at) => { m.userData.i = (m.userData.i + 1) % 4; m.material = screenMat(m.userData.i); SC.sound(m.userData.i ? 'typing' : 'click', { at }); SC.say(['Screen off.', 'The library catalogue.', 'Star map.', 'Somebody’s half-finished essay.'][m.userData.i]); };
  const monitor = (g) => { const d = dark(); K.box(g, 0.5, 0.32, 0.035, 0, 0.12, 0, d); K.box(g, 0.05, 0.14, 0.03, 0, 0.01, -0.03, d); K.box(g, 0.22, 0.012, 0.16, 0, 0, -0.02, d); };
  const keyboard = (g, x, y, z) => { K.box(g, 0.42, 0.018, 0.14, x, y, z, dark()); K.box(g, 0.39, 0.008, 0.11, x, y + 0.016, z, K.mat('#4a4d52', { rough: 0.7 })); K.box(g, 0.055, 0.025, 0.09, x + 0.3, y, z, dark()); };

  /* ---------- loose things of this module ---------- */
  SC.type('lib_beanbag', { label: 'Beanbag', size: [0.85, 0.55, 0.85], colors: { main: '#d9702a' }, mass: 5, tip: 'E: sit down', shapes: [[0.7, 0.34, 0.7, 0, 0, 0], [0.4, 0.2, 0.3, 0, 0.34, -0.2]],
    build(g, w, h, d, S) { const m = S('main', { rough: 0.95 }); K.sphere(g, 1, 0, h * 0.34, 0.02, m, { scale: [w / 2, h * 0.34, d / 2 - 0.02] }); K.sphere(g, 1, 0, h * 0.6, -d * 0.2, m, { scale: [w * 0.36, h * 0.4, d * 0.24] }); K.cyl(g, 0.03, 0.05, 0, h * 0.97, -d * 0.2, m, { seg: 6 }); },
    use(r) { SC.sit(r.x, r.y + 0.98, r.z, SC.player.yaw + PI); }, hit(r, v) { if (v > 2) SC.sound('sit', { at: [r.x, r.y, r.z], vol: 0.5 }); } });
  SC.type('lib_pillow', { label: 'Cushion', size: [0.42, 0.14, 0.42], colors: { main: '#2f7fb8' }, mass: 0.4, build(g, w, h, d, S) { const m = S('main', { rough: 1 }); K.box(g, w * 0.94, h * 0.45, d * 0.94, 0, h * 0.27, 0, m); K.box(g, w * 0.74, h, d * 0.74, 0, 0, 0, m); } });
  const HEAD = ['Robot finds the way to the canteen by itself', 'Longest paper chain in the valley measured again', 'Snow expected, homework too', 'Lost umbrella returns after eleven years', 'Pigeon attends physics lesson, takes notes', 'Bridge made of spaghetti holds a bicycle'];
  SC.type('lib_paper', { label: 'Newspaper', size: [0.3, 0.02, 0.42], colors: { main: '#e6e2d6' }, mass: 0.25, heldTip: 'E: read',
    build(g, w, h, d, S) { K.box(g, w, h - 0.001, d, 0, 0, 0, S('main', { rough: 0.95 })); K.decal(g, w, d, 0, h, 0, 'lib:news', news, { rot: [-PI / 2, 0, 0] }); },
    useHeld() { SC.sound('page', { vol: 0.6 }); SC.say('“' + pickOf(HEAD) + '”'); } });
  function news(g, W, H) { g.fillStyle = '#e6e2d6'; g.fillRect(0, 0, W, H); g.fillStyle = '#222'; g.fillRect(W * 0.08, H * 0.04, W * 0.84, H * 0.09); g.fillStyle = '#7c8892'; g.fillRect(W * 0.08, H * 0.18, W * 0.5, H * 0.27); g.fillStyle = '#6b675e'; for (let c = 0; c < 3; c++) for (let i = 0; i < 26; i++) { const y = H * (0.18 + i * 0.03); if (c < 2 && y < H * 0.48) continue; g.fillRect(W * (0.08 + c * 0.29), y, W * 0.25, 2); } }
  SC.type('lib_trolley', { label: 'Book trolley', size: [0.8, 0.98, 0.4], colors: { main: '#3f7f86' }, mass: 18, roll: true, noGrab: true, tip: 'E: give it a push',
    shapes: [[0.8, 0.03, 0.4, 0, 0.9, 0], [0.72, 0.62, 0.34, 0, 0.27, 0], [0.7, 0.26, 0.36, 0, 0, 0], [0.03, 0.08, 0.4, -0.385, 0.9, 0], [0.03, 0.08, 0.4, 0.385, 0.9, 0]],
    build(g, w, h, d, S) {
      const m = S('main', { rough: 0.45, metal: 0.2 }), r = SC.rng(9), B = new Batch(), bm = bookMat(); [0.28, 0.6, 0.9].forEach((y) => K.box(g, w - 0.04, y === 0.9 ? 0.03 : 0.02, d, 0, y, 0, m)); [-1, 1].forEach((s) => { K.box(g, 0.03, h - 0.1, d, s * (w / 2 - 0.015), 0.1, 0, m); [-1, 1].forEach((q) => K.cyl(g, 0.05, 0.03, s * (w / 2 - 0.08), 0.05, q * (d / 2 - 0.05), dark(), { axis: 'x', seg: 12 })); });
      [0.3, 0.62].forEach((y) => [0, 180].forEach((t) => row(B, T0(0, 0, t), -w / 2 + 0.04, w / 2 - 0.12, y, d / 2 - 0.02, 0.24, r))); const me = B.mesh(bm); me.userData.noBake = false; g.add(me);
    },
    use(r) { SC.promote(r); const y = SC.player.yaw, dx = -Math.sin(y), dz = -Math.cos(y); let t = 0; SC.sound('swish', { at: [r.x, r.y, r.z], vol: 0.5 }); if (r.rolling) r.rolling(); const off = (r.rolling = SC.tick((dt) => { t += dt; if (t > 1.6 || r.gone) { off(); r.rolling = null; return; } if (!r.b) return; const v = 2.1 * (1 - t / 1.6), c = r.b.velocity; if (t > 0.2 && Math.hypot(c.x, c.z) < v * 0.3) { off(); r.rolling = null; return; } r.b.wakeUp(); c.x = dx * v; c.z = dz * v; })); } });

  /* ---------- ladder and telescope take over walking ---------- */
  let climb = null, scope = null, hooked = false, zoom = 1, ladder = null; // ladder: playing with friends
  function hook() { if (hooked) return; hooked = true; SC.player.hooks.push(climbing, looking); const l = SC.look; SC.look = (x, y, s) => l(x, y, s * zoom); }
  function climbing(dt, f, s) {
    const L = climb, p = SC.player; if (!L) return false; if (ladder && ladder.lost) { ladder.rider = ladder.lost; ladder.lost = 0; leave(); ladder.put(ladder.x); SC.say('Somebody is using this'); return false; } if (Math.hypot(p.pos.x - L.x, p.pos.z - L.pz) > 0.8 || Math.abs(p.pos.y - L.h - L.y) > 0.8) { leave(); return false; }
    const h = L.h; L.h = clamp(h + f * 1.15 * dt, 0, 1.12); L.step += Math.abs(L.h - h); const vx = Math.cos(p.yaw) * s * 1.25; if (vx) { L.x = clamp(L.x + vx * dt, L.x0, L.x1); L.obj.position.x = L.f.x = L.x; L.roll += Math.abs(vx) * dt; }
    if (L.step > 0.28) { L.step = 0; SC.sound('step', { vol: 0.3, floor: 'wood' }); } if (L.roll > 0.45) { L.roll = 0; SC.sound('wood', { vol: 0.15, at: [L.x, 0.1, L.pz] }); }
    p.pos.set(L.x, L.y + L.h, L.pz); p.vel.set(0, 0, 0); p.vy = 0; p.ground = true; if ((L.h <= 0 && f < 0) || SC.keys.has('Space')) leave(); return true;
  }
  function leave() { const L = climb; climb = null; if (!L) return; L.f.setBoxes(L.boxes); if (Math.hypot(SC.player.pos.x - L.x, SC.player.pos.z - L.pz) < 0.8) SC.player.pos.z = L.pz - 0.12; }
  function looking(dt, f, s) { if (!scope) return false; scope.t += dt; if (Math.hypot(f, s) > 0.3 || SC.keys.has('Space') || !SC.player.ground || SC.player.seat || Math.hypot(SC.player.pos.x - scope.f.x, SC.player.pos.z - scope.f.z) > 1) { endScope(); return false; } SC.player.vel.set(0, 0, 0); return true; }
  function endScope() { const q = scope; scope = null; zoom = 1; if (!q) return; q.off && q.off(); SC.camera.fov = q.fov; SC.camera.updateProjectionMatrix(); q.el.remove(); q.f.obj.visible = true; q.f.obj.rotation.y = SC.player.yaw; q.f.tube.rotation.x = clamp(SC.player.pitch, -0.7, 0.7); }
  function useScope(f) {
    if (scope) { if (scope.t > 0.3) endScope(); return; } hook(); const p = SC.player, el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;pointer-events:none;background:radial-gradient(circle at center,transparent 0 40vmin,#050505 42vmin)'; document.body.append(el);
    p.pos.x = f.x; p.pos.z = f.z + 0.25; f.obj.visible = false; scope = { f, el, fov: SC.camera.fov, t: 0 }; zoom = 0.28; const a = scope.fov; scope.off = SC.animate(0.4, (k) => { SC.camera.fov = a + (15 - a) * k; SC.camera.updateProjectionMatrix(); }, () => { if (scope) scope.off = null; }); SC.sound('click', { vol: 0.4 }); SC.say('Look around. Walk away or press E to stop.');
  }

  /* ================================ GROUND FLOOR ================================ */
  // subject signs: row ends (cells 256x256, two sides with arrows) and shelf headings (256x64) on one texture
  const HEADS = ['Biografije', 'Zgodovina', 'Geografija', 'Umetnost', 'Šport', 'Tehnika', 'Matematika', 'Enciklopedije', 'Slovarji', 'Računalništvo', 'Psihologija', 'Gospodarstvo', 'Revije', 'Modre misli'];
  const AW = ['Fizika', 'Kemija', 'Biologija'], AE = ['Filozofija', 'Sociologija', 'Etnologija'], BW = ['Slovnica in jeziki'], BE = ['Tehnika', 'Elektrotehnika', 'Strojništvo'], CW = ['Pripovedi'], CE = ['Pripovedi', 'Pesmi', 'Drame', 'Znanstvena fantastika'], DW = ['Pripovedi'], DE = ['Potopisi', 'Zgodovina'];
  // [left, right] as seen by someone who looks at that end: north ends have east on the left, south ends west
  const ENDS = [[AE, AW], [AW, AE], [BE, BW], [BW, BE], [CE, CW], [CW, CE], [DE, DW], [DW, DE]];
  function subjectMat() {
    return K.mat('#ffffff', { rough: 0.7, map: K.canvasTex('lib:subj', 1024, 1024, (g) => {
      const c = ['#d9702a', '#2f7fb8', '#5d9a35', '#8a4a8c', '#a63a32', '#2c8c86', '#c29a2c', '#c25a7c'];
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2b2d31'; g.fillRect(0, 0, 1024, 1024);
      ENDS.forEach((sides, i) => { const x = (i % 4) * 256, y = Math.floor(i / 4) * 256, n = sides[0].length + sides[1].length, lh = Math.min(42, 226 / n); let at = y + (256 - n * lh - 10) / 2;
        sides.forEach((l, s) => { g.fillStyle = c[(Math.floor(i / 2) * 2 + s) % 8]; g.fillRect(x + 6, at, 244, l.length * lh); g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.fillText(s ? '►' : '◄', x + (s ? 232 : 24), at + l.length * lh / 2); g.font = 'bold 24px sans-serif'; l.forEach((t, k) => g.fillText(t, x + 128, at + (k + 0.5) * lh, 174)); at += l.length * lh + 10; }); });
      HEADS.forEach((t, i) => { const x = (i % 4) * 256, y = 512 + Math.floor(i / 4) * 64; g.fillStyle = c[i % 8]; g.fillRect(x + 2, y + 2, 252, 60); g.fillStyle = '#fff'; g.font = 'bold 32px sans-serif'; g.fillText(t, x + 128, y + 33, 232); });
    }) });
  }
  // a sign from that texture: cell [px, py, pw, ph]
  function plate(B, F, cell, x, y, z, rot, w, h) { const [px, py, pw, ph] = cell, e = 1 / 1024; B.rect(T0(x, z, rot), -w / 2, y - h / 2, 0.012, w, 0, 0, 0, h, 0, px / 1024 + e, 1 - (py + ph) / 1024 + e, (px + pw) / 1024 - e, 1 - py / 1024 - e); K.box(sub(F, x, 0, z, rot), w + 0.01, h + 0.01, 0.018, 0, y - h / 2 - 0.005, 0, dark()); }
  const endCell = (i) => [(i % 4) * 256, Math.floor(i / 4) * 256, 256, 256], headCell = (t) => { const i = HEADS.indexOf(t); return [(i % 4) * 256, 512 + Math.floor(i / 4) * 64, 256, 64]; };

  // magazines and DVDs: still scenery, back against (x, z), front toward rot
  function rack2(g0, x, z, rot, w, H, T, rows, kind, r) {
    const g = sub(g0, x, 0, z, rot), W = white(), pitch = (H - 0.11) / rows;
    [-1, 1].forEach((s) => K.box(g, 0.03, H, T, s * (w / 2 - 0.015), 0, T / 2, cream())); K.box(g, w - 0.06, H - 0.02, 0.012, 0, 0, 0.007, cream()); for (let k = 0; k <= rows; k++) K.box(g, w - 0.06, 0.02, T - 0.02, 0, 0.07 + k * pitch, T / 2 - 0.005, W);
    for (let k = 0; k < rows; k++) { const y = 0.09 + k * pitch;
      if (kind === 'mag') { const n = Math.floor((w - 0.06) / 0.22); for (let i = 0; i < n; i++) { const m = K.box(g, 0.19, Math.min(0.27, pitch - 0.06), 0.012, -(n - 1) * 0.11 + i * 0.22, y, T - 0.09, K.mat(pickOf(COL, r), { rough: 0.8 })); m.rotation.x = -0.22; } } else for (let a = -w / 2 + 0.05; a < w / 2 - 0.08;) { const b = 0.028 + r() * 0.03; K.box(g, b - 0.004, 0.19 + (kind === 'game' && r() < 0.3 ? 0.06 : 0), 0.14, a + b / 2, y, T - 0.1, K.mat(pickOf(COL, r), { rough: 0.5 })); a += b; }
    }
  }

  SC.fill('G-LIB', (R, room) => {
    const r = R.rng, B = new Batch(), G = new Batch(), S = new Batch(), bm = bookMat(), keep = gapKeeper(R), runs = [], W = R.w, D = R.d, HN = 2.955;
    const DX = 9.455, DZ = 1.5; // long part of the librarian's desk
    const at = (x, y, z, rot, list, o) => list.map((b) => SC.solidAt(room.x0 + x, room.y + y, room.z0 + z, rot, b, o));
    const LAMPS = [[9.235, 1.03, 0.35, 't', true, 0.24], [4.7, 0.75, 1.45, 't', true, 0.5], [0.3, 0, 6.3, 'f', false], [11.33, 0, 10.74, 'f', true], [11.45, 0, 1.34, 'l', true, 0.3]];
    // computers: [x, y, z, way the screen faces, what it shows, keyboard distance]
    const PCS = [[DX, 0.782, 0.7, 90, 1, 0.22], [DX, 0.782, 2.2, 90, 0, 0.22], [0.14, 0.752, 0.7, 90, 1, 0.24], [0.14, 0.752, 2.1, 90, 0, 0.24], [0.14, 0.752, 7.3, 90, 2, 0.24], [0.14, 0.752, 8.4, 90, 0, 0.24], [2.3, 0.752, D - 0.16, 180, 3, 0.24], [0.855, 0.752, 9.911, 137, 1, 0.24]];
    // wall desks [x, z, way the sitter looks away from] and reading tables [x, z, size x, size z]
    const WD = [[0.279, 0.7, 90], [0.279, 2.1, 90], [0.279, 7.3, 90], [0.279, 8.4, 90], [2.3, D - 0.285, 180], [0.95, 9.81, 137]];
    const TB = [[7.3, 0.68, 0.75, 1.15], [5.9, 2.6, 1.4, 0.8], [4.3, 1.45, 1.15, 0.7]];
    // the slanted wall across the south-west corner
    const SL = { x: 0.816, z: 10.236, rot: -43.26, len: 2.335 };
    still(R, (g) => {
      openCeiling(R, room, g);
      const two = (x, z, bays, bw) => ({ x, z, rot: 90, bays, bw, rows: 6, H: 2.1, two: true, T: 0.54 }), end = (x) => ({ x, z: 5.7, rot: 180, bays: 1, bw: 0.54, rows: 6, H: 2.1, T: 0.2 });
      // wall shelves, then rows A to E from east to west
      [{ x: 6.85, z: D - 0.159, rot: 180, bays: 9, bw: 7.9 / 9, rows: 7, H: 2.5 }, { x: W - 0.155, z: 7.05, rot: 270, bays: 5, bw: 0.94, rows: 7, H: 2.5 },
        two(10.1, 7.6, 4, 0.9), two(8.6, 7.05, 5, 0.94), two(6.5, 7.05, 5, 0.94), two(4.8, 7.05, 5, 0.94), two(3.35, 7.6, 4, 0.9), end(10.1), end(3.35)].forEach((o) => runs.push(shelf(g, B, o, r)));
      // headings on the wall shelves, west to east and north to south (null = free)
      ['Biografije', 'Zgodovina', 'Geografija', null, 'Umetnost', 'Šport', 'Tehnika', 'Matematika'].forEach((t, i) => { if (t) plate(S, g, headCell(t), 2.9 + (i + 0.5) * 7.9 / 9, 2.625, D - 0.3, 180, 0.72, 0.18); });
      ['Enciklopedije', 'Slovarji', 'Računalništvo', 'Psihologija', 'Gospodarstvo'].forEach((t, i) => plate(S, g, headCell(t), W - 0.3, 2.625, 4.7 + (i + 0.5) * 0.94, 270, 0.72, 0.18));
      // row ends: A above its end shelf and on its south panel, B to D on both panels
      plate(S, g, endCell(0), 10.1, 2.375, 5.62, 180, 0.52, 0.52); plate(S, g, endCell(1), 10.1, 1.6, 9.41, 0, 0.5, 0.5);
      [8.6, 6.5, 4.8].forEach((x, i) => { plate(S, g, endCell(2 + i * 2), x, 1.6, 4.69, 180, 0.5, 0.5); plate(S, g, endCell(3 + i * 2), x, 1.6, 9.41, 0, 0.5, 0.5); });
      plate(S, g, headCell('Modre misli'), 3.35, 2.18, 5.62, 180, 0.54, 0.135);
      // magazines at the north wall and beside the east shelf, DVDs and games behind the desk
      rack2(g, 3.75, 0, 0, 0.9, 1.75, 0.3, 5, 'mag', r); rack2(g, 4.65, 0, 0, 0.9, 1.75, 0.3, 5, 'mag', r); rack2(g, W, 4.1, 270, 0.9, 1.75, 0.3, 5, 'mag', r); rack2(g, W, 0.335, 270, 0.53, 1.75, 0.25, 5, 'dvd', r); rack2(g, W, 0.885, 270, 0.53, 1.75, 0.25, 5, 'game', r);
      plate(S, g, headCell('Revije'), 4.2, 1.92, 0.012, 0, 0.72, 0.18); plate(S, g, headCell('Revije'), W - 0.012, 1.92, 4.1, 270, 0.62, 0.155);
      // low partition beside the entrance, slanted wall
      const pl = K.mat('#e2dfd6', { rough: 0.85 }), bl = K.mat('#2d4468', { rough: 0.9 });
      K.box(g, 0.17, 1.17, 1.85, 3.2, 0, 0.925, pl); K.box(g, 0.21, 0.035, 1.87, 3.2, 1.17, 0.935, wood());
      K.box(sub(g, SL.x, 0, SL.z, SL.rot), SL.len, HN, 0.1, 0, 0, 0, pl);
      // the boxed-in shaft, hollow: the hidden room
      K.box(g, 0.06, HN, 1.15, 10.58, 0, 1.725, pl); K.box(g, 0.99, HN, 0.06, 11.105, 0, 1.18, pl); K.box(g, 0.99, HN - 2.115, 0.24, 11.105, 2.115, 2.18, pl);
      K.box(g, 0.004, 2.95, 0.85, 10.612, 0, 1.635, bl); K.box(g, 0.98, 2.95, 0.004, 11.1, 0, 1.212, bl); K.box(g, 0.004, 2.95, 0.85, 11.596, 0, 1.635, bl); K.box(g, 0.98, 0.83, 0.004, 11.1, 2.12, 2.058, bl);
      rug(g, 11.1, 1.64, 0.9, 0.8, '#7a3b34'); sign(G, g, 11, 11.1, 1.62, 1.216, 0, 0.62, 0.31, true); sign(G, g, 15, 11.585, 1.45, 1.66, 270, 0.6, 0.3, true); sign(G, g, 12, 10.54, 1.6, 1.75, 270, 0.8, 0.4, true);
      // reading tables
      const o = wood(), bk = dark(); TB.forEach(([x, z, w, d]) => { K.box(g, w, 0.035, d, x, 0.715, z, o); [-1, 1].forEach((i) => [-1, 1].forEach((j) => K.box(g, 0.05, 0.715, 0.05, x + i * (w / 2 - 0.07), 0, z + j * (d / 2 - 0.07), bk))); });
      // wall desks (local +z is the side of the chair)
      WD.forEach(([x, z, t]) => { const a = sub(g, x, 0, z, t); K.box(a, 0.95, 0.035, 0.55, 0, 0.715, 0, o); [-1, 1].forEach((s) => K.box(a, 0.03, 0.715, 0.5, s * 0.455, 0, 0, white())); K.box(a, 0.88, 0.3, 0.02, 0, 0.4, -0.22, white()); });
      PCS.forEach(([x, y, z, t, , kz]) => { const a = sub(g, x, y, z, t); monitor(a); keyboard(a, 0, 0, kz); });
      // the desk, returns box, newspaper rack
      desk(g); returns(g); rack(g);
      // rail of the ladder
      K.rod(g, [2.95, 2.36, D - 0.36], [10.75, 2.36, D - 0.36], 0.014, brass(), 8); for (let x = 3.2; x < 10.8; x += 1.83) K.box(g, 0.02, 0.03, 0.07, x, 2.345, D - 0.33, brass());
      rug(g, 1.55, 7.45, 1.2, 2.9, '#2f6d74'); rug(g, 5.9, 2.6, 2.6, 1.9, '#8a4038'); plant(g, 0.35, 4.05, 1, r); plant(g, 11.35, 9.5, 0.7, r);
      sign(G, g, 10, 1.35, 1.36, 0.012, 0, 0.5, 0.2); sign(G, g, 13, 0.012, 1.7, 1.4, 90, 0.7, 0.35, true); sign(G, g, 14, 0.012, 1.65, 7.85, 90, 0.7, 0.35, true);
      // globe stand
      K.cyl(g, 0.17, 0.04, 8.65, 0.02, 0.4, wood(), { seg: 14 }); K.cyl(g, 0.02, 0.5, 8.65, 0.27, 0.4, wood(), { seg: 8 }); K.torus(g, 0.235, 0.012, 8.65, 0.76, 0.4, brass(), { rot: [0, 0, 0.4] });
      lamps(R, g, LAMPS); g.add(B.mesh(bm)); g.add(G.mesh(signMat())); g.add(S.mesh(subjectMat()));
    }, [[10.55, 0, 1.15, 10.61, HN, 2.3], [10.61, 0, 1.15, 11.6, HN, 1.21], [10.61, 2.115, 2.06, 11.6, HN, 2.3], [3.115, 0, 0, 3.285, 1.205, 1.85],
      // magazine and DVD shelves
      [3.3, 0, 0, 5.1, 1.75, 0.3], [11.3, 0, 3.65, W, 1.75, 4.55], [11.35, 0, 0.07, W, 1.75, 1.15],
      // short part of the librarian's desk
      [9.13, 0.745, 2.8, 10.3, 0.78, 3.25], [9.13, 0, 3.21, 10.3, 1.0, 3.25], [9.13, 1.0, 3.05, 10.3, 1.03, 3.27], [10.26, 0, 2.82, 10.3, 0.745, 3.21],
      [8.56, 0, 0.31, 8.74, 0.5, 0.49]]);
    runs.forEach((s) => shelfFixture(R, keep, s));
    TB.forEach(([x, z, w, d]) => at(x, 0, z, 0, [[w, 0.035, d, 0, 0.715, 0]].concat([-1, 1].reduce((l, i) => l.concat([-1, 1].map((j) => [0.05, 0.715, 0.05, i * (w / 2 - 0.07), 0, j * (d / 2 - 0.07)])), []))));
    WD.forEach(([x, z, t]) => at(x, 0, z, t, [[0.95, 0.035, 0.55, 0, 0.715, 0], [0.03, 0.715, 0.5, -0.455, 0, 0], [0.03, 0.715, 0.5, 0.455, 0, 0]]));
    at(SL.x, 0, SL.z, SL.rot, [[SL.len, HN, 0.1, 0, 0, 0]]);

    // ---- computers: the screens of all of them are four instanced meshes, one for each picture
    const scr = [0, 1, 2, 3].map((i) => { const m = instanced(K.geo('plane', () => new THREE.PlaneGeometry(1, 1)), screenMat(i), PCS.length); R.add(m); return m; });
    PCS.forEach(([x, y, z, t, first, kz], n) => {
      const show = (i) => scr.forEach((m, k) => { if (k === i) place(m, n, x + Math.sin(t * DEG) * 0.021, y + 0.28, z + Math.cos(t * DEG) * 0.021, t, 0.46, 0.28, 1); else { m.setMatrixAt(n, NONE); m.instanceMatrix.needsUpdate = true; } });
      const f = R.fixture({ name: 'Computer', x, y, z, rot: t, boxes: [[0.5, 0.34, 0.06, 0, 0.11, 0], [0.42, 0.03, 0.15, 0, 0, kz]], tip: 'E: next screen', use: (f) => { f.screen = (f.screen + 1) % 4; show(f.screen); SC.sound(f.screen ? 'typing' : 'click', { at: [f.x, f.y, f.z] }); SC.say(['Screen off.', 'The library catalogue.', 'Star map.', 'Somebody’s half-finished essay.'][f.screen]); } });
      f.screen = first; show(first);
    });

    // ---- librarian's desk: the long part's front faces west, its counter carries scanner, stamp and bell
    function desk(g0) {
      const g = sub(g0, DX, 0, DZ, 270), w = white(), o = wood(), or = K.mat('#d9702a', { rough: 0.7 }); K.box(g, 2.796, 0.035, 0.646, 0, 0.745, 0, o); K.box(g, 2.8, 1.0, 0.04, 0, 0, 0.305, w); K.box(g, 2.84, 0.03, 0.24, 0, 1.0, 0.22, o); K.box(g, 2.6, 0.6, 0.012, 0, 0.2, 0.33, or); [-1, 1].forEach((s) => { K.box(g, 0.04, 0.745, 0.6, s * 1.38, 0, -0.02, w); K.box(g, 0.04, 0.24, 0.1, s * 1.38, 0.76, 0.24, w); }); K.box(g, 0.42, 0.6, 0.5, -0.05, 0.13, -0.02, w); [0.33, 0.53].forEach((y) => K.box(g, 0.14, 0.015, 0.02, -0.05, y, -0.28, dark()));
      // the short part across the south end
      K.box(g0, 1.166, 0.035, 0.446, 9.715, 0.745, 3.023, o); K.box(g0, 1.17, 1.0, 0.04, 9.715, 0, 3.23, w); K.box(g0, 1.19, 0.03, 0.22, 9.725, 1.0, 3.16, o); K.box(g0, 1.0, 0.6, 0.012, 9.715, 0.2, 3.255, or); K.box(g0, 0.04, 0.745, 0.4, 10.28, 0, 3.01, w);
      // scanner, bell, stamp pad
      K.box(g, 0.09, 0.015, 0.09, -0.45, 1.03, 0.22, dark()); K.cyl(g, 0.012, 0.13, -0.45, 1.1, 0.2, dark(), { seg: 8 }); K.box(g, 0.075, 0.05, 0.11, -0.45, 1.155, 0.24, dark()); K.box(g, 0.055, 0.03, 0.006, -0.45, 1.165, 0.297, K.mat('#7a1512', { rough: 0.2 }));
      K.cyl(g, 0.045, 0.012, 0.5, 1.036, 0.22, dark(), { seg: 14 }); K.cyl(g, 0.04, 0.035, 0.5, 1.06, 0.22, brass(), { seg: 14, r2: 0.015 }); K.cyl(g, 0.006, 0.02, 0.5, 1.085, 0.22, dark(), { seg: 6 });
      K.box(g, 0.09, 0.014, 0.07, 0.05, 1.03, 0.22, dark()); K.box(g, 0.075, 0.004, 0.055, 0.05, 1.044, 0.22, K.mat('#2a2f7a', { rough: 0.9 }));
    }
    const dk = new THREE.Group();
    const st = new THREE.Group(); K.cyl(st, 0.012, 0.05, 0, 0.045, 0, wood(), { seg: 8 }); K.sphere(st, 0.018, 0, 0.078, 0, wood()); K.box(st, 0.05, 0.022, 0.03, 0, 0, 0, dark()); const stamp = flat(st, true); stamp.position.set(0.05, 1.048, 0.22); dk.add(stamp);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const cx = cv.getContext('2d'); cx.fillStyle = '#f3f0e6'; cx.fillRect(0, 0, 128, 128); cx.fillStyle = '#b9b2a2'; for (let i = 0; i < 6; i++) cx.fillRect(10, 14 + i * 20, 108, 1); const ct = new THREE.CanvasTexture(cv); ct.encoding = THREE.sRGBEncoding;
    const slip = new THREE.Mesh(K.geo('plane'), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.9 })); slip.rotation.x = -PI / 2; slip.scale.set(0.15, 0.15, 1); slip.position.set(-0.17, 1.032, 0.22); dk.add(slip);
    const beam = new THREE.Mesh(K.geo('plane'), new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); beam.scale.set(0.05, 0.2, 1); beam.rotation.x = -1.2; beam.position.set(-0.45, 1.12, 0.39); beam.visible = false; dk.add(beam);
    const part = (h) => { const l = h.local; if (l.y > 1.01 && l.z > 0.05) return l.x > -0.6 && l.x < -0.32 ? 'scan' : l.x > 0.38 && l.x < 0.64 ? 'bell' : l.x > -0.28 && l.x < 0.2 ? 'stamp' : 'desk'; return 'desk'; };
    R.fixture({ x: DX, z: DZ, rot: 270, obj: dk, boxes: [[2.8, 0.035, 0.65, 0, 0.745, 0], [2.8, 1.0, 0.04, 0, 0, 0.305], [2.84, 0.03, 0.24, 0, 1.0, 0.22], [0.04, 0.745, 0.6, -1.38, 0, -0.02], [0.04, 0.745, 0.6, 1.38, 0, -0.02], [0.42, 0.73, 0.5, -0.05, 0, -0.02], [0.1, 0.18, 0.12, -0.45, 1.03, 0.23], [0.1, 0.07, 0.1, 0.5, 1.03, 0.22], [0.1, 0.12, 0.09, 0.05, 1.03, 0.22]],
      name: (f, h) => ({ scan: 'Scanner', bell: 'Bell', stamp: 'Date stamp', desk: 'Librarian’s desk' }[part(h)]), tip: (f, h) => ({ scan: isBook(SC.held) ? 'E: scan the book' : 'E: scan', bell: 'E: ring', stamp: 'E: stamp', desk: SC.held ? 'E: put down' : 'E: knock' }[part(h)]),
      use(f, h) {
        const p = part(h), at = [f.x, 1.1, f.z];
        if (p === 'scan') { beam.visible = true; SC.after(0.35, () => { beam.visible = false; }); const b = SC.held; if (!isBook(b)) { SC.sound('buzzer', { at, vol: 0.25 }); SC.say('Nothing to scan. Hold a book in front of it.'); return; } SC.sound('beep', { at }); b.data.lent = !b.data.lent; const d = new Date(Date.now() + 21 * 864e5); SC.say(b.data.lent ? `Borrowed: “${titleOf(b)}”. Due on ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.` : `Returned: “${titleOf(b)}”. Thank you.`); } else if (p === 'bell') SC.sound('ding', { at });
        else if (p === 'stamp') { if (f.busy) return; f.busy = true; SC.animate(0.18, (k) => { stamp.position.set(0.05 - 0.22 * k, 1.05 + Math.sin(k * PI) * 0.1, 0.22); }, () => { SC.sound('knock', { at, vol: 0.4 }); const d = new Date(); cx.save(); cx.translate(28 + Math.random() * 72, 18 + Math.random() * 92); cx.rotate((Math.random() - 0.5) * 0.7); cx.strokeStyle = cx.fillStyle = 'rgba(52,56,150,.8)'; cx.lineWidth = 2; cx.strokeRect(-25, -9, 50, 18); cx.font = 'bold 11px sans-serif'; cx.textAlign = 'center'; cx.fillText(`${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear() % 100}`, 0, 4); cx.restore(); ct.needsUpdate = true; if (isBook(SC.held)) SC.say(`Stamped: “${titleOf(SC.held)}”.`); SC.animate(0.25, (k) => { stamp.position.set(-0.17 + 0.22 * k, 1.032 + Math.sin(k * PI) * 0.1 + 0.016 * k, 0.22); }, () => { f.busy = false; }); }); } else if (SC.held) SC.drop(); else SC.sound('knock', { at, vol: 0.5 });
      } });

    // ---- returns box, left of the door
    function returns(g0) { const g = sub(g0, 1.35, 0, 0.27, 0), m = K.mat('#2f7fb8', { rough: 0.5 }); K.box(g, 0.58, 1.05, 0.46, 0, 0.03, 0, m); K.box(g, 0.62, 0.03, 0.5, 0, 1.08, 0, dark()); K.box(g, 0.44, 0.13, 0.012, 0, 0.78, 0.226, K.mat('#0b0908', { rough: 1 })); K.box(g, 0.5, 0.02, 0.07, 0, 0.75, 0.25, brass()); K.box(g, 0.44, 0.44, 0.012, 0, 0.16, 0.226, K.mat('#256896', { rough: 0.5 })); }
    const flap = new THREE.Mesh(K.geo('box'), brass()); flap.scale.set(0.43, 0.12, 0.01); const fg = new THREE.Group(); flap.position.y = -0.06; fg.add(flap); fg.position.set(0, 0.91, 0.238); const box = new THREE.Group(); box.add(fg);
    const inside = []; let timer = null; const swing = (d) => SC.animate(0.4, (k) => { fg.rotation.x = Math.sin(k * PI) * 0.9 * d; });
    const swallow = (f, b) => { inside.push({ type: b.type, colors: b.it.colors, props: b.it.props, data: { title: titleOf(b) }, name: b.name }); SC.remove(b); swing(1); SC.sound('gulp', { at: [f.x, 0.9, f.z] }); SC.say(inside.length > 1 ? `Swallowed. ${inside.length} books inside.` : 'Swallowed. Clunk.'); if (timer) timer(); timer = SC.after(6, () => spit(f)); };
    const spit = (f) => { timer = null; const b = inside.shift(); if (!b) return; swing(-1); SC.sound('swish', { at: [f.x, 0.9, f.z] }); const n = SC.spawn(b.type, f.x + (Math.random() - 0.5) * 0.12, 0.8, f.z + 0.48, { colors: b.colors, props: b.props, name: b.name, data: b.data }, [(Math.random() - 0.5) * 0.7, 0.9, 1.5]); if (n) n.data.spat = SC.time; if (inside.length) timer = SC.after(0.7, () => spit(f)); };
    R.fixture({ name: 'Returns box', x: 1.35, z: 0.27, obj: box, boxes: [[0.62, 1.11, 0.5, 0, 0, 0]], tip: () => (isBook(SC.held) ? 'E: return the book' : inside.length ? 'E: shake it' : 'Feed it a book'), use(f) { if (isBook(SC.held)) swallow(f, SC.held); else if (inside.length) { if (timer) timer(); spit(f); } else { swing(1); SC.sound('metal', { at: [f.x, 0.9, f.z], vol: 0.4 }); SC.say('Empty. It only eats books.'); } }, hit(f, b) { if (isBook(b) && b !== SC.held && !(SC.time - b.data.spat < 3)) swallow(f, b); } });

    // ---- newspaper rack at the west wall, between the desks and the stairs
    function rack(g0) { const g = sub(g0, 0.17, 0, 3.1, 90), o = wood(); [-0.36, 0.36].forEach((x) => { K.box(g, 0.03, 1.15, 0.05, x, 0, -0.08, o); K.box(g, 0.03, 0.03, 0.36, x, 0, 0.02, o); }); [0.62, 1.1].forEach((y) => { K.box(g, 0.72, 0.03, 0.03, 0, y, -0.08, o); K.rod(g, [-0.36, y + 0.0, 0.03], [0.36, y + 0.0, 0.03], 0.009, brass(), 6); [-0.35, 0.35].forEach((x) => K.box(g, 0.02, 0.02, 0.12, x, y, -0.03, o)); }); }
    const np = instanced(K.geo('box'), K.mat('#ffffff', { rough: 0.95, map: K.canvasTex('lib:news2', 200, 280, news) }), 4), slots = [[-0.17, 1.12], [0.17, 1.12], [-0.17, 0.64], [0.17, 0.64]].map(([x, y]) => ({ x, y, full: true })), hang = (i) => { const s = slots[i]; if (s.full) place(np, i, s.x, s.y - 0.2, 0.048, 0, 0.3, 0.42, 0.014); else { np.setMatrixAt(i, NONE); np.instanceMatrix.needsUpdate = true; } }; slots.forEach((s, i) => hang(i));
    R.fixture({ name: 'Newspapers', x: 0.17, z: 3.1, rot: 90, obj: np, boxes: [[0.76, 1.15, 0.3, 0, 0, 0]], tip: () => (SC.held && SC.held.type === 'lib_paper' ? 'E: hang it back' : 'E: take a newspaper'), use(f, h) { const near = (v) => { let b = -1, q = 9; slots.forEach((s, i) => { const e = Math.hypot(s.x - h.local.x, s.y - 0.2 - h.local.y); if (s.full === v && e < q) { q = e; b = i; } }); return b; }, at = [f.x, 1, f.z]; if (SC.held) { if (SC.held.type !== 'lib_paper') { SC.say('Only newspapers hang here.'); return; } const i = near(false); if (i < 0) { SC.say('The rack is full.'); return; } SC.remove(SC.held); slots[i].full = true; hang(i); SC.sound('paper', { at }); return; } const i = near(true); if (i < 0) { SC.say('All newspapers are gone.'); return; } slots[i].full = false; hang(i); SC.sound('paper', { at }); const p = world(f, slots[i].x, 0.85, 0.35), n = SC.spawn('lib_paper', p[0], p[1], p[2], { rot: 90 }); if (n) SC.grab(n); } });
    if (SC.friends && SC.friends.sync) SC.friends.sync('news', () => slots.map((q) => +q.full).join(''), (v) => { if (typeof v !== 'string' || !/^[01]{4}$/.test(v)) return false; slots.forEach((q, i) => { if (q.full !== (v[i] === '1')) { q.full = !q.full; hang(i); } }); return true; });

    // ---- ladder in front of the south wall
    const lg = new THREE.Group(), lo = K.mat('#8a5a30', { rough: 0.55 }), lean = 0.36; [-0.22, 0.22].forEach((x) => { K.rod(lg, [x, 0.08, 0.62], [x, 2.42, 0.62 - lean + 0.05], 0.022, lo, 6); K.cyl(lg, 0.05, 0.03, x, 0.05, 0.63, dark(), { axis: 'x', seg: 12 }); K.torus(lg, 0.03, 0.008, x, 2.38, 0.3, brass(), { rot: [0, PI / 2, 0] }); }); for (let i = 0; i < 8; i++) { const y = 0.28 + i * 0.28; K.box(lg, 0.44, 0.025, 0.09, 0, y, 0.62 - (lean - 0.05) * (y - 0.08) / 2.34, lo); }
    const lb = [[0.5, 2.42, 0.1, 0, 0, 0.42], [0.5, 1.1, 0.12, 0, 0, 0.55]]; R.fixture({ name: 'Rolling ladder', x: 7.55, z: D - 0.31, rot: 180, obj: flat(lg), boxes: lb, tip: 'E: climb', use(f) { hook(); if (climb) return; if (ladder && ladder.rider) { SC.say('Somebody is using this'); return; } f.setBoxes([]); if (ladder) ladder.net = null; climb = { f, obj: f.obj, boxes: lb, x: f.x, h: 0.28, y: R.y0, pz: f.z - 0.72, x0: R.x0 + 3.2, x1: R.x0 + 10.5, step: 0, roll: 0 }; SC.player.pos.set(f.x, R.y0 + 0.28, f.z - 0.72); SC.sound('step', { floor: 'wood', vol: 0.4 }); SC.say('W/S: climb, A/D: roll, E: take a book, Space: jump off'); } });

    // one climber at a time, and the ladder stands where he rolled it: [rider, x]
    const lf = SC.fixtures[SC.fixtures.length - 1];
    if (SC.friends && SC.friends.sync) {
      const F = SC.friends, mine = () => climb && climb.f === lf, who = () => (mine() ? (SC.net && SC.net.me) || 0 : ladder.rider), round = (x) => Math.round(x * 100) / 100;
      ladder = { rider: 0, lost: 0, x: lf.x, net: null, put(x) { lf.x = lf.obj.position.x = x; lf.setBoxes(ladder.rider ? [] : lb); } };
      F.sync('ladder', () => ladder.net || [who(), round(lf.x)], (v, from, reset) => {
        if (!Array.isArray(v) || v.length !== 2 || typeof v[1] !== 'number' || !(v[1] >= R.x0 + 3.1 && v[1] <= R.x0 + 10.6) || (!reset && !F.mayUse(v[0], who(), from))) return false;
        const other = v[0] && v[0] !== SC.net.me ? v[0] : 0; if (mine()) { if (other) { ladder.lost = other; ladder.x = v[1]; } return true; }
        ladder.rider = other; ladder.net = v; ladder.put(v[1]); return true;
      });
      F.poses.push((p) => {
        if (ladder.rider !== p.id) return null; const y = p.pos.y + 1.22, z = lf.z - (0.62 - 0.31 * (y - R.y0 - 0.08) / 2.34);
        return { stand: true, speed: 0, yaw: PI, reach: [new THREE.Vector3(lf.obj.position.x + 0.22, y, z), new THREE.Vector3(lf.obj.position.x - 0.22, y, z)] };
      });
      F.gone.push((id) => { if (ladder.rider && (!id || ladder.rider === id)) { ladder.rider = 0; ladder.net = null; ladder.put(lf.x); } });
    }

    // ---- secret: the red and gold book on the east wall opens the narrow shelf in the boxed-in shaft
    const DW2 = 0.975, DT = 0.22, dg = new THREE.Group(), DB = new Batch(), ds = shelf(dg, DB, { plain: true, bays: 1, rows: 6, H: 2.1, bw: DW2, T: DT, x: 0, z: 0, rot: 0 }, r); K.box(dg, DW2, 2.1, 0.012, 0, 0, -0.126, K.mat('#8a5a30')); K.box(dg, 0.12, 0.03, 0.03, -0.3, 1.05, -0.145, brass()); dg.add(DB.mesh(bm)); const inner = flat(dg), dr = new THREE.Group(); inner.position.set(-DW2 / 2, 0, -DT / 2); dr.add(inner);
    // hinge at the east wall, front corner: it swings out to the south and lies along the wall
    const DBX = [[DW2, 2.1, 0.24, -DW2 / 2, 0, -0.12]]; let open = 0, moving = false;
    let wish = null; // playing with friends: open or shut is the same for everybody
    const turn = (f) => { if (moving) return; moving = true; const a = open; open = 1 - open; SC.sound('switch', { at: [f.x - 0.5, 1.3, f.z] }); SC.after(0.25, () => { SC.sound('door', { at: [f.x - 0.5, 1, f.z] }); SC.animate(1.5, (k) => { f.rot = 93 * (a + (open - a) * k); f.obj.rotation.y = f.rot * DEG; if (k > 0.03) f.setBoxes(DBX); }, () => { moving = false; f.setBoxes(DBX); }); }); };
    const back = (h) => h.local.z < -0.2;
    const sd = R.fixture({ name: 'Bookshelf', x: 11.59, z: 2.3, obj: dr, boxes: DBX, tip: (f, h) => (open || moving ? 'E: push it shut' : back(h) ? 'E: push' : shelfTip()), use(f, h) { if (back(h) || open) { if (!SC.remoteUse) turn(f); return; } if (moving) return; useShelf({ rot: 0, x: f.x - DW2 / 2, y: f.y, z: f.z - DT / 2, shelf: ds, keep }, { local: { x: h.local.x + DW2 / 2, y: h.local.y, z: h.local.z + DT / 2 } }); } });
    // opening the door would leave dark gaps in the air: close them first
    const shut = () => keep.gaps.filter((g) => g.f.shelf === ds).forEach(keep.close);
    const follow = () => { if (wish == null) return; if (moving) { SC.after(0.2, follow); return; } const o = wish; wish = null; if (open !== o) { shut(); turn(sd); } };
    if (SC.friends && SC.friends.sync) SC.friends.sync('bookcase', () => (wish != null ? wish : open), (v) => { if (v !== 0 && v !== 1) return false; wish = v; follow(); return true; });
    const sb = new THREE.Group(), red = K.mat('#a3201c', { rough: 0.35 }); K.box(sb, 0.045, 0.25, 0.19, 0, 0, -0.095, red); [0.03, 0.05, 0.2].forEach((y) => K.box(sb, 0.047, 0.007, 0.192, 0, y, -0.095, brass())); const sbb = flat(sb), sbo = new THREE.Group(); sbo.add(sbb);
    R.fixture({ name: '“Do Not Pull This One”', x: W - 0.317, y: 1.114, z: 4.95, rot: 270, obj: sbo, boxes: [[0.05, 0.25, 0.05, 0, 0, 0.0]], tip: 'E: pull it out', use(f) { if (moving) return; shut(); SC.animate(0.35, (k) => { sbb.rotation.x = Math.sin(k * PI) * 0.45; sbb.position.z = Math.sin(k * PI) * 0.03; }); if (!open && !sd.found) { sd.found = true; SC.after(0.5, () => SC.say('Something clicks behind the desk.')); } turn(sd); } });
    // inside: fairy lights, chest
    const fl = instanced(K.geo('lib:dot', () => new THREE.IcosahedronGeometry(0.016, 0)), new THREE.MeshBasicMaterial(), 24); for (let i = 0; i < 24; i++) { const q = i / 24 * 2.6, a = q < 0.85 ? [10.63, 2.05 - q] : q < 1.8 ? [10.63 + q - 0.85, 1.23] : [11.57, 1.23 + q - 1.8]; place(fl, i, a[0], 2.05 - Math.abs(Math.sin(i * 0.8)) * 0.18, a[1]); fl.setColorAt(i, lin(['#ffe29a', '#ffb3a0', '#a8e0ff', '#c8f0a8'][i % 4])); } R.add(fl);
    let oc = {}; const cg = new THREE.Group(), cw = K.mat('#7a4a26', { rough: 0.6 }), base = new THREE.Group(); K.box(base, 0.5, 0.24, 0.32, 0, 0, 0, cw); K.box(base, 0.44, 0.01, 0.26, 0, 0.236, 0, K.mat('#120c08', { rough: 1 })); [-0.18, 0.18].forEach((x) => K.box(base, 0.04, 0.242, 0.325, x, 0, 0, brass())); cg.add(flat(base)); const lid = new THREE.Group(), l0 = new THREE.Group(); K.box(l0, 0.52, 0.09, 0.34, 0, 0, 0.17, cw); [-0.18, 0.18].forEach((x) => K.box(l0, 0.04, 0.094, 0.345, x, 0, 0.17, brass())); K.box(l0, 0.06, 0.07, 0.01, 0, -0.03, 0.342, brass()); lid.add(flat(l0)); lid.position.set(0, 0.242, -0.17); cg.add(lid);
    R.fixture({ name: 'Old chest', isOpen: () => !!oc.on, x: 10.79, z: 1.6, rot: 90, obj: cg, boxes: [[0.52, 0.33, 0.34, 0, 0, 0]], tip: (f) => (f.on ? 'E: close' : 'E: open'), use(f) { oc = f; f.on = !f.on; f.setBoxes([[0.52, f.on ? 0.235 : 0.33, 0.34, 0, 0, 0]]); const a = lid.rotation.x, b = f.on ? -1.7 : 0; SC.sound(f.on ? 'door' : 'wood', { at: [f.x, 0.3, f.z], vol: 0.5 }); SC.animate(0.5, (k) => { lid.rotation.x = a + (b - a) * k; }); if (f.on && !f.given) { f.given = true; SC.after(0.4, () => { const n = SC.spawn('book', f.x + 0.08, 0.42, f.z, { props: { c: 3 }, name: 'The Book Nobody Catalogued', data: { title: 'The Book Nobody Catalogued' } }, [0.5, 1.7, 0.1]); SC.sound('coin', { at: [f.x, 0.4, f.z] }); if (n) SC.say('“The Book Nobody Catalogued”'); }); } } });

    // ---- globe that spins
    const ball = new THREE.Mesh(K.geo('lib:sph', () => new THREE.SphereGeometry(0.22, 24, 16)), K.mat('#ffffff', { rough: 0.4, map: K.canvasTex('lib:globe', 512, 256, (g, W, H) => { g.fillStyle = '#3f86b5'; g.fillRect(0, 0, W, H); const q = SC.rng(15); g.lineJoin = 'round'; ['#c9b26a', '#7ea35a', '#b5824f', '#a8b56a', '#8fae72', '#d0a868'].forEach((c, i) => { g.fillStyle = c; const x = 50 + i * 78, y = 70 + (i * 71) % 110; for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(x + (q() - 0.5) * 70, y + (q() - 0.5) * 60, 8 + q() * 22, 7 + q() * 18, q() * 3, 0, 7); g.fill(); } }); g.fillStyle = '#eef3f5'; g.fillRect(0, 0, W, 12); g.fillRect(0, H - 14, W, 14); g.strokeStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 12; i++) g.strokeRect(i * W / 12, 0, 0.1, H); for (let i = 1; i < 6; i++) g.strokeRect(0, i * H / 6, W, 0.1); }) })), ax = new THREE.Group(); ax.add(ball); ax.rotation.z = -0.4;
    let spin = 0; const og = new THREE.Group(); og.add(ax); R.fixture({ name: 'Globe', x: 8.65, y: 0.76, z: 0.4, obj: og, boxes: [[0.42, 0.44, 0.42, 0, -0.22, 0]], tip: 'E: spin', use(f) { const was = spin, quiet = SC.remoteUse; spin = Math.min(22, spin + 7); SC.sound('swish', { at: [f.x, f.y, f.z], vol: 0.35 }); if (was > 0) return; const off = SC.tick((dt) => { ball.rotation.y += spin * dt; spin -= (0.5 + spin * 0.35) * dt; if (spin <= 0) { spin = 0; off(); if (!quiet) SC.say('It stops at ' + pickOf(['an ocean.', 'a desert.', 'an island nobody has named.', 'very cold mountains.', 'home, more or less.'])); } }); } });

    chess(R, 5.9, 2.6);

    // ---- loose things: chairs of the tables, wall desks and librarians, then the fun extras
    const chair = (x, z, rot) => R.put('school_chair', x, 0, z, rot);
    TB.forEach(([x, z, w, d], i) => { const dx = w / 2 + 0.22, dz = d / 2 + 0.25; chair(x - dx, z, 90); chair(x + dx, z, 270); chair(x, z + dz, 180); if (i === 1) chair(x, z - dz, 0); });
    WD.forEach(([x, z, t]) => chair(x + Math.sin(t * DEG) * 0.46, z + Math.cos(t * DEG) * 0.46, (t + 180) % 360));
    chair(9.99, 0.7, 270); chair(9.99, 2.2, 270);
    R.put('armchair', 11.07, 0, 10.1, 270);
    [[1.55, 6.35, 60, '#d9702a'], [1.55, 7.45, 100, '#2f7fb8'], [1.55, 8.55, 130, '#5d9a35']].forEach(([x, z, t, c]) => R.put('lib_beanbag', x, 0.012, z, t, { colors: { main: c } }));
    R.put('lib_pillow', 2.3, 0.012, 7.95, 20); R.put('book', 2.25, 0.012, 6.9, 40, { props: { c: 3 } });
    R.put('lib_trolley', 8.6, 0, 4.25, 90); [[-0.24, 0, 90, 1], [-0.19, 0.01, 94, 3], [0.2, 0.03, 170, 1]].forEach(([a, b, t, c]) => R.put('book', 8.6 + b, 0.933, 4.25 + a, t, { props: { c } }));
    R.put('book', 7.3, 0.752, 0.45, 25, { props: { c: 1 } }); R.put('book', 4.1, 0.752, 1.4, 70, { props: { c: 4 } });
    nameBooks(room);
  });
  function nameBooks(room) { SC.things.forEach((t) => { if (t.room === room && t.type === 'book') titleOf(t); }); }

  // The core draws the ceiling of the ground floor closed over the spiral stairs: cut the opening and line the shaft.
  function openCeiling(R, room, g) {
    const h = SC.plan.byId['F-CIT'].holes[0], y = room.y + room.h; let me = null; room.arch.traverse((m) => { if (m.isMesh && !me) { const p = m.geometry.attributes.position, n = m.geometry.attributes.normal; if (p.count === 4 && n.getY(0) === -1 && Math.abs(p.getY(0) - y) < 1e-4) me = m; } });
    const parts = SC.subtract([room.x0, room.z0, room.x1, room.z1], [h]);
    if (me) { const M = new SC.Mesher(), s = 1.2, q = (x, z) => [x / s, -z / s]; parts.forEach(([a, b, c, d]) => M.quad(me.material, [a, y, b], [c, y, b], [c, y, d], [a, y, d], [0, -1, 0], [q(a, b), q(c, b), q(c, d), q(a, d)])); me.geometry.dispose(); me.geometry = M.build().children[0].geometry; }
    let old = null; SC.near(h[0], h[1], 1, (o) => { if (o.walk && !o.ref && Math.abs(o.y - o.hy - y) < 0.01 && Math.abs(o.hx * 2 - R.w) < 0.02) old = o; }); if (old) { SC.delSolid(old); parts.forEach(([a, b, c, d]) => SC.solid(a, y, b, c, y + 0.12, d, { walk: true })); }
    const [a, b, c, d] = [h[0] - room.x0, h[1] - room.z0, h[2] - room.x0, h[3] - room.z0], H = SC.plan.LEVEL.F - y, m = K.mat('#dedbd3', { rough: 0.85 }), t = 0.04;
    const y0 = room.h - 0.002, hh = H - 0.002; K.box(g, c - a + 2 * t, hh, t, (a + c) / 2, y0, b - t / 2, m); K.box(g, c - a + 2 * t, hh, t, (a + c) / 2, y0, d + t / 2, m); K.box(g, t, hh, d - b, a - t / 2, y0, (b + d) / 2, m); K.box(g, t, hh, d - b, c + t / 2, y0, (b + d) / 2, m);
  }

  /* ---------- chess ---------- */
  function chess(R, x, z) { // a board lying on a table whose top is at 0.75
    const g = new THREE.Group(), top = 0.772, q = 0.052, o = K.mat('#6b4425', { rough: 0.5 }); K.box(g, 0.62, 0.022, 0.62, 0, top - 0.022, 0, o);
    K.decal(g, q * 8 + 0.02, q * 8 + 0.02, 0, top + 0.002, 0, 'lib:chess', (c, W) => { c.fillStyle = '#3a2415'; c.fillRect(0, 0, W, W); const e = W * 0.024, s = (W - 2 * e) / 8; for (let i = 0; i < 64; i++) { c.fillStyle = ((i % 8) + Math.floor(i / 8)) % 2 ? '#7d4f2c' : '#e6d3a8'; c.fillRect(e + (i % 8) * s, e + Math.floor(i / 8) * s, s, s); } }, { rot: [-PI / 2, 0, 0] });
    const obj = flat(g), any = K.mat('#ffffff'), kinds = 'PRNBQK', H = { P: 0.042, R: 0.05, N: 0.056, B: 0.062, Q: 0.072, K: 0.078 };
    const shape = (k) => { const a = new THREE.Group(), h = H[k], C = (r, l, y, r2) => K.cyl(a, r, l, 0, y, 0, any, { seg: 10, r2: r2 }); C(0.018, 0.008, 0.004); C(0.013, h * 0.62, 0.008 + h * 0.31, 0.007); if (k === 'P') K.cyl(a, 0.011, 0.018, 0, h * 0.8, 0, any, { seg: 8, r2: 0.006 }); if (k === 'R') C(0.0135, 0.014, h * 0.82); if (k === 'N') { K.box(a, 0.012, 0.024, 0.02, 0, h * 0.58, 0, any); K.box(a, 0.011, 0.012, 0.03, 0, h * 0.8, 0.006, any); } if (k === 'B') C(0.012, 0.026, h * 0.83, 0.002); if (k === 'Q') { C(0.007, 0.02, h * 0.78, 0.015); K.box(a, 0.008, 0.008, 0.008, 0, h * 0.92, 0, any); } if (k === 'K') { C(0.008, 0.016, h * 0.74, 0.013); K.box(a, 0.005, 0.02, 0.005, 0, h * 0.84, 0, any); K.box(a, 0.014, 0.005, 0.005, 0, h * 0.92, 0, any); } return K.bake(a).children[0].geometry; };
    const men = [], sh = {}; for (const k of kinds) sh[k] = K.geo('lib:ch' + k, () => shape(k)); // all 32 in one mesh; a move rewrites the corners of one piece
    const add = (k, c, i, j) => men.push({ k, c, i, j, i0: i, j0: j, out: null }); 'RNBQKBNR'.split('').forEach((k, i) => { add(k, 1, i, 0); add('P', 1, i, 1); add('P', 0, i, 6); add(k, 0, i, 7); });
    let nv = 0; const ix = []; men.forEach((p) => { p.v = nv; const x = sh[p.k].index.array; for (let i = 0; i < x.length; i++) ix.push(x[i] + nv); nv += sh[p.k].attributes.position.count; }); const mg = new THREE.BufferGeometry(), mp = new THREE.BufferAttribute(new Float32Array(nv * 3), 3), mn = new Float32Array(nv * 3), mc = new Float32Array(nv * 3);
    men.forEach((p) => { const n = sh[p.k].attributes.normal.array, s = p.c ? 1 : -1, c = lin(p.c ? '#33261f' : '#f0e4c6'); for (let i = 0; i < n.length; i += 3) { const o = p.v * 3 + i; mn[o] = n[i] * s; mn[o + 1] = n[i + 1]; mn[o + 2] = n[i + 2] * s; mc[o] = c.r; mc[o + 1] = c.g; mc[o + 2] = c.b; } });
    mg.setAttribute('position', mp); mg.setAttribute('normal', new THREE.BufferAttribute(mn, 3)); mg.setAttribute('color', new THREE.BufferAttribute(mc, 3)); mg.setIndex(ix); const mm = new THREE.Mesh(mg, paint); mm.frustumCulled = false; obj.add(mm);
    const pos = (p) => (p.out == null ? [(p.i - 3.5) * q, (p.j - 3.5) * q] : [(p.c ? 1 : -1) * (0.235 + (p.out >= 8 ? 0.036 : 0)), -0.2 + (p.out % 8) * 0.056]), draw = (p, X, Y, Z) => { const a = sh[p.k].attributes.position.array, s = p.c ? 1 : -1; for (let i = 0; i < a.length; i += 3) { const o = p.v * 3 + i; mp.array[o] = X + a[i] * s; mp.array[o + 1] = Y + a[i + 1]; mp.array[o + 2] = Z + a[i + 2] * s; } mp.needsUpdate = true; }, rest = (p) => { const [a, b] = pos(p); p.x = a; p.z = b; draw(p, a, top + 0.002, b); }; men.forEach(rest);
    const mark = new THREE.Mesh(K.geo('lib:pool'), new THREE.MeshBasicMaterial({ color: 0x4fc06a, transparent: true, opacity: 0.55, depthWrite: false })); mark.scale.set(q, 1, q); mark.visible = false; obj.add(mark);
    let sel = null; const lost = [0, 0], d = new THREE.Vector3(), slide = (p) => { const a = p.x, b = p.z, [X, Z] = pos(p); p.x = X; p.z = Z; SC.animate(0.3, (k) => draw(p, a + (X - a) * k, top + 0.002 + Math.sin(k * PI) * 0.05, b + (Z - b) * k), () => { rest(p); SC.sound('wood', { at: [R.x0 + x, top, R.z0 + z], vol: 0.35 }); }); };
    const aim = (f) => { const c = SC.camera.position; d.set(0, 0, -1).applyQuaternion(SC.camera.quaternion); const ox = c.x - f.x, oy = c.y - f.y, oz = c.z - f.z, t = (top - oy) / (d.y || -1e-6), X = ox + d.x * t, Z = oz + d.z * t; let near = null, e = 0.03; men.forEach((p) => { const a = p.x - ox, b = top + H[p.k] * 0.5 - oy, w = p.z - oz, s = a * d.x + b * d.y + w * d.z, l = Math.sqrt(Math.max(0, a * a + b * b + w * w - s * s)); if (l < e && p !== sel) { e = l; near = p; } }); return { near, i: Math.floor(X / q + 4), j: Math.floor(Z / q + 4) }; };
    const NAMES = { P: 'pawn', R: 'rook', N: 'knight', B: 'bishop', Q: 'queen', K: 'king' }, unsel = () => { if (sel) rest(sel); sel = null; mark.visible = false; };
    const choose = (p) => { unsel(); sel = p; draw(p, p.x, top + 0.022, p.z); if (p.out == null) { mark.visible = true; mark.position.set(p.x, top + 0.003, p.z); } SC.sound('tick', { vol: 0.3 }); };
    const f = R.fixture({ name: 'Chess', x, z, obj, boxes: [[0.62, 0.022, 0.62, 0, top - 0.022, 0]], pick: [0.6, 0.075, 0.6, 0, top, 0], tip: (f) => { const a = aim(f), on = a.i >= 0 && a.i < 8 && a.j >= 0 && a.j < 8; return sel ? (a.near && a.near.c === sel.c ? 'E: choose this ' + NAMES[a.near.k] + ' instead' : on || (a.near && a.near.out == null) ? 'E: move the ' + NAMES[sel.k] + ' here' : 'E: leave it') : a.near ? `E: take the ${a.near.c ? 'black' : 'white'} ${NAMES[a.near.k]}` : on ? 'Pick a piece' : 'E: set up again'; },
      use(f) {
        const a = aim(f), on = a.i >= 0 && a.i < 8 && a.j >= 0 && a.j < 8;
        if (!sel) { if (a.near) choose(a.near); else if (!on) { men.forEach((p) => { if (p.out != null || p.i !== p.i0 || p.j !== p.j0) { p.i = p.i0; p.j = p.j0; p.out = null; slide(p); } }); lost[0] = lost[1] = 0; SC.say('White begins.'); } return; }
        if (a.near && a.near.c === sel.c) { choose(a.near); return; } const t = a.near && a.near.out == null ? a.near : a, s = sel; if (t === a && !on) { unsel(); return; }
        const v = men.find((p) => p !== s && p.out == null && p.i === t.i && p.j === t.j); if (v && v.c === s.c) { choose(v); return; } if (v) { v.out = lost[v.c]++; slide(v); SC.say(v.k === 'K' ? 'The king falls. Good game!' : `The ${NAMES[v.k]} is taken.`); }
        sel = null; mark.visible = false; if (s.out != null) { // a piece from beside the board comes back; close the row
          const o = s.out; s.out = null; lost[s.c]--; men.forEach((p) => { if (p.c === s.c && p.out != null && p.out > o) { p.out--; rest(p); } }); }
        s.i = t.i; s.j = t.j; slide(s);
      } });
    f.men = men; f.sq = (i, j) => [f.x + (i - 3.5) * q, f.y + top + 0.02, f.z + (j - 3.5) * q];
  }

  /* ================================ READING ROOM UPSTAIRS ================================ */
  SC.fill('F-CIT', (R, room) => {
    const r = R.rng, B = new Batch(), G = new Batch(), bm = bookMat(), keep = gapKeeper(R), runs = [], W = R.w, D = R.d, TZ = [2.8, 5.35, 7.9], TX = 6.6, PCS = [4.5, 5.5, 6.5];
    const LAMPS = []; TZ.forEach((z, i) => [-0.75, 0.75].forEach((dx, k) => LAMPS.push([TX + dx, 0.752, z, 't', (i + k) % 2 === 0]))); LAMPS.push([0.72, 0, 6.55, 'f', true], [9.7, 0.5, 5.4, 't', false, 0.62]);
    still(R, (g) => {
      const o = wood(), bk = dark(), w = white();
      runs.push(shelf(g, B, { x: W - 0.155, z: 6.45, rot: 270, bays: 9, rows: 6, H: 2.2 }, r), shelf(g, B, { x: 9.3, z: D - 0.159, rot: 180, bays: 4, rows: 6, H: 2.2 }, r), shelf(g, B, { x: 0.159, z: 8.2, rot: 90, bays: 4, rows: 3, H: 1.15 }, r));
      TZ.forEach((z) => { K.box(g, 3.0, 0.035, 0.9, TX, 0.715, z, o); [-1.35, 1.35].forEach((dx) => { K.box(g, 0.06, 0.03, 0.8, TX + dx, 0, z, bk); K.box(g, 0.05, 0.69, 0.05, TX + dx, 0.025, z - 0.3, bk); K.box(g, 0.05, 0.69, 0.05, TX + dx, 0.025, z + 0.3, bk); }); K.box(g, 2.7, 0.05, 0.03, TX, 0.6, z, bk); });
      // window seat
      K.box(g, 6.3, 0.36, 0.58, 6.15, 0, 0.29, w); K.box(g, 6.34, 0.03, 0.62, 6.15, 0.36, 0.31, o); for (let i = 0; i < 6; i++) K.box(g, 1.03, 0.07, 0.56, 3.0 + 0.525 + i * 1.05, 0.39, 0.3, K.mat(i % 2 ? '#d9702a' : '#5b6d78', { rough: 1 })); for (let i = 0; i < 7; i++) K.box(g, 0.02, 0.36, 0.006, 3.0 + i * 1.05, 0, 0.583, K.mat('#8b877c', { rough: 0.9 }));
      K.rod(g, [1.1, 2.9, 0.1], [10.7, 2.9, 0.1], 0.014, brass(), 6);
      // computers at the south wall
      K.box(g, 3.2, 0.035, 0.66, 5.5, 0.715, D - 0.334, w); [3.93, 5.0, 6.0, 7.07].forEach((x) => K.box(g, 0.03, 0.715, 0.6, x, 0, D - 0.32, w)); PCS.forEach((x) => { monitor(sub(g, x, 0.752, D - 0.24, 180)); keyboard(g, x, 0.752, D - 0.5); });
      // little table, quiet corner, telescope tripod
      K.cyl(g, 0.32, 0.03, 9.7, 0.485, 5.4, o, { seg: 20 }); K.cyl(g, 0.03, 0.47, 9.7, 0.24, 5.4, bk, { seg: 8 }); K.cyl(g, 0.18, 0.02, 9.7, 0.01, 5.4, bk, { seg: 14 });
      rug(g, 2.0, 8.7, 2.5, 2.4, '#4d6b86'); plant(g, 0.5, 10.65, 1.2, r); plant(g, 11.2, 0.45, 1.1, r); plant(g, 1.85, 0.4, 0.9, r); [0, 2.1, 4.2].forEach((a) => K.rod(g, [10.25, 1.18, 1.15], [10.25 + Math.sin(a) * 0.3, 0.01, 1.15 + Math.cos(a) * 0.3], 0.014, o, 6)); K.cyl(g, 0.03, 0.06, 10.25, 1.19, 1.15, brass(), { seg: 10 });
      sign(G, g, 8, 0.012, 1.75, 8.6, 90, 0.9, 0.45, true); sign(G, g, 13, 5.5, 1.75, D - 0.012, 180, 1.0, 0.5, true); sign(G, g, 14, 2.4, 1.7, D - 0.012, 180, 0.8, 0.4, true); sign(G, g, 1, W - 0.012, 2.45, 3.4, 270, 0.6, 0.3); sign(G, g, 5, W - 0.012, 2.45, 6.4, 270, 0.6, 0.3); sign(G, g, 2, W - 0.012, 2.45, 9.4, 270, 0.6, 0.3); sign(G, g, 3, 9.3, 2.45, D - 0.012, 180, 0.6, 0.3);
      // stairs: a small landing and a railing where one could step into nothing
      K.box(g, 0.2, 0.04, 1.1, 2.62, -0.041, 4.15, o); const bl = K.mat('#2f8fb5', { rough: 0.35, metal: 0.2 }); [0.35, 0.65, 0.98].forEach((y) => K.box(g, 0.05, 0.035, 1.1, 2.72, y, 5.25, bl)); [4.72, 5.25, 5.78].forEach((z) => K.box(g, 0.035, 1.0, 0.035, 2.72, 0, z, bl));
      lamps(R, g, LAMPS); g.add(B.mesh(bm)); g.add(G.mesh(signMat()));
    }, [].concat(...TZ.map((z) => [[TX - 1.5, 0.715, z - 0.45, TX + 1.5, 0.75, z + 0.45], [TX - 1.38, 0, z - 0.4, TX - 1.32, 0.715, z + 0.4], [TX + 1.32, 0, z - 0.4, TX + 1.38, 0.715, z + 0.4]])).concat([[3.9, 0.715, D - 0.66, 7.1, 0.75, D], [3.9, 0, D - 0.62, 3.95, 0.715, D], [7.05, 0, D - 0.62, 7.1, 0.715, D], [9.42, 0.47, 5.12, 9.98, 0.5, 5.68], [9.66, 0, 5.36, 9.74, 0.47, 5.44], [2.7, 0, 4.7, 2.75, 1.05, 5.8], [0.3, 0, 10.45, 0.7, 0.4, 10.85], [11.0, 0, 0.25, 11.4, 0.4, 0.65], [1.7, 0, 0.25, 2.0, 0.35, 0.55]]));
    runs.forEach((s) => shelfFixture(R, keep, s));
    R.platform(2.5, 3.6, 2.76, 4.7, 0); SC.solidAt(room.x0 + 1.6, room.y, room.z0 + 4.7, 0, [1.05, 1, 0.04, 0.55, 0, 0.09]);

    R.fixture({ name: 'Window seat', x: 6.15, z: 0, boxes: [[6.34, 0.46, 0.62, 0, 0, 0.31]], tip: () => (SC.held ? 'E: put down' : 'E: sit by the window'), use(f, h) { if (SC.held) { SC.drop(); return; } SC.sit(f.x + clamp(h.local.x, -2.8, 2.8), f.y + 1.25, f.z + 0.36, 0); } });
    // curtains
    const NC = 8, CW = 9.4 / NC, pg = new Batch(), T = T0(0, 0, 0), np = 14; for (let i = 0; i < np; i++) { const a = -0.5 + i / np, z0 = i % 2 ? 0.03 : -0.03; pg.rect(T, a, 0, z0, 1 / np, 0, -2 * z0, 0, 1, 0, 0, 0, 1, 1); }
    const cm = instanced(pg.mesh(null).geometry, K.mat('#c9c2ae', { rough: 1, opacity: 0.72, side: THREE.DoubleSide }), NC); let shut = 0.22;
    const hangC = (k) => { shut = k; for (let i = 0; i < NC; i++) place(cm, i, -4.7 + CW * (i + (i % 2 ? 1 - k / 2 : k / 2)), 0, 0, 0, CW * k, 1.92, 1); }; hangC(0.22);
    R.fixture({ name: 'Curtains', x: 5.9, y: 0.97, z: 0.1, obj: cm, solid: false, boxes: [[9.4, 1.92, 0.08, 0, 0, 0]], tip: () => (shut > 0.6 ? 'E: open' : 'E: draw'), use(f, h) { if (f.busy) return; f.busy = true; const a = shut, b = a > 0.6 ? 0.22 : 1; SC.sound('whoosh', { at: [f.x + h.local.x, f.y + 1, f.z], vol: 0.4 }); SC.animate(1.1, (k) => hangC(a + (b - a) * k), () => { f.busy = false; }); } });
    // computers
    PCS.forEach((x, i) => { const s = screen(), g = new THREE.Group(); s.userData.i = [1, 2, 0][i]; s.material = screenMat(s.userData.i); s.position.set(0, 0.28, 0.021); g.add(s); R.fixture({ name: 'Computer', x, y: 0.752, z: D - 0.24, rot: 180, obj: g, boxes: [[0.5, 0.44, 0.05, 0, 0, 0], [0.42, 0.03, 0.15, 0, 0, 0.26]], tip: 'E: next screen', use: (f) => nextScreen(s, [f.x, f.y, f.z]) }); });
    // telescope: the tube looks north through the glass
    const tg = new THREE.Group(), m = K.mat('#e8e5da', { rough: 0.3 }); K.cyl(tg, 0.05, 0.5, 0, 0, -0.18, m, { axis: 'z', seg: 16 }); K.cyl(tg, 0.058, 0.06, 0, 0, -0.42, brass(), { axis: 'z', seg: 16 }); K.cyl(tg, 0.036, 0.22, 0, 0, 0.17, brass(), { axis: 'z', seg: 14 }); K.cyl(tg, 0.022, 0.08, 0, 0, 0.31, dark(), { axis: 'z', seg: 12 }); const tube = flat(tg), th = new THREE.Group(); tube.rotation.x = -0.12; th.add(tube);
    const tel = R.fixture({ name: 'Telescope', x: 10.25, y: 1.27, z: 1.15, obj: th, boxes: [[0.14, 0.14, 0.8, 0, -0.07, -0.05], [0.3, 1.2, 0.3, 0, -1.27, 0]], pick: [0.5, 1.0, 1.0, 0, -0.4, 0.1], tip: 'E: look through', use: useScope }); tel.tube = tube;

    // ---- loose things
    TZ.forEach((z) => [-1, 0, 1].forEach((k) => { R.put('school_chair', TX + k, 0, z - 0.66, 0); R.put('school_chair', TX + k, 0, z + 0.66, 180); })); PCS.forEach((x) => R.put('school_chair', x, 0, D - 1.05, 0));
    R.put('armchair', 9.7, 0, 4.35, 0); R.put('armchair', 9.7, 0, 6.45, 180); [[1.45, 7.95, 60, '#5d9a35'], [2.75, 8.1, 300, '#d9702a'], [2.0, 9.45, 180, '#2f7fb8']].forEach(([x, z, t, c]) => R.put('lib_beanbag', x, 0.012, z, t, { colors: { main: c } }));
    [[3.4, 0], [5.05, 1], [7.2, 0], [8.8, 1]].forEach(([x, c], i) => R.put('lib_pillow', x, 0.463, 0.26, i * 7, { colors: { main: c ? '#c29a2c' : '#2c8c86' } }));
    [[5.35, 2.62, 10, 0], [6.6, 3.0, 200, 4], [7.75, 5.2, 30, 0], [5.4, 5.55, 170, 4], [6.55, 8.1, 95, 0]].forEach(([x, z, t, c]) => R.put('book', x, 0.752, z, t, { props: { c } })); R.put('notebook', 7.8, 0.752, 7.75, 15); R.put('globe', 0.18, 1.128, 7.4, 90); R.put('plant_pot', 0.17, 1.153, 9.9, 0); R.put('mug', 9.55, 0.502, 5.25, 40);
    nameBooks(room);
  });
})();
;(function () { // spiral stairs: a running jump does not carry over the outer railing either (player only, thrown things fly on)
  const SC = window.SC, was = new THREE.Vector3();
  SC.tick(() => {
    const p = SC.player.pos, dx = p.x - 1.6, dz = p.z - 16.2, d = Math.hypot(dx, dz), a = (Math.atan2(dz, dx) * 180 / Math.PI + 360) % 360;
    if (d > 0.86 && a > 40 && a < 322 && Math.hypot(was.x - 1.6, was.z - 16.2) <= 0.87 && p.distanceTo(was) < 0.5 && p.y > 3.6 * a / 330 - 0.3 && p.y < 4.6) { p.x = 1.6 + dx * 0.86 / d; p.z = 16.2 + dz * 0.86 / d; }
    was.copy(p);
  });
})();
