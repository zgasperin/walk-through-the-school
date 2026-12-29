/* The secret behind the corner cubicle of the toilets next to the fab lab (G-WCE): whoever pees into that toilet opens the wall beside it.
   Steep stairs lead down to a hidden workshop under the fab lab with blasters and bombs (js/mod/blasters.js), targets and glass to try them on.
   Rooms B-SST (stairs) and B-SEC (workshop), flag `secret`: not on the map and not in its list. The cut in the wall has `shut` while the wall is
   closed, so nothing behind it is drawn. Open or closed is the same for everybody ('secretwall' in friends.sync). It stays open in this game. */
(function () {
  const SC = window.SC, P = SC.plan, K = SC.K, PI = Math.PI, X0 = 36.4, X1 = 37.08, Z0 = -2.78, Z1 = 1.65, TOP = 2.3, LOW = -0.08, ZL = 0.2, FL = -3.3, S0 = -1.6, N = 16, GO = 0.188, RISE = -FL / N, H0 = -2.2, H1 = -1.5, HT = 2.0;
  let cut = null, open = false, wall = null, block = null;
  SC.on('before', () => {
    P.room('B-SST', 'Secret stairs', X0, Z0, X1, Z1, { custom: true, noFloor: true, kind: 'secret', secret: true, h: TOP - FL, lamps: [1, 2], floor: 'concrete', dim: 0.8 });
    P.room('B-SEC', 'Secret workshop', 28.2, 1.75, 37.1, 7.2, { kind: 'secret', secret: true, h: 2.75, floor: 'concrete', wall: 'secret', ceil: 'white', lamps: [3, 2] });
    cut = P.cut('G', 36.05, H0, 36.65, H1, 0, HT, 'gap', { shut: true }); P.cut('B', 36.43, 1.35, 37.05, 1.85, 0, 2.1, 'gap');
  });
  SC.wallStyle('secret', (g, W, H) => { const y = (m) => H - m / 3 * H; g.fillStyle = '#3a3d44'; g.fillRect(0, 0, W, H); g.fillStyle = '#26282d'; g.fillRect(0, y(0.9), W, H - y(0.9)); g.fillStyle = '#f26a35'; g.fillRect(0, y(1.02), W, y(0.9) - y(1.02)); g.strokeStyle = '#0b0b0d'; g.lineWidth = 7; [0.9, 1.02].forEach((m) => { g.beginPath(); g.moveTo(0, y(m)); g.lineTo(W, y(m)); g.stroke(); }); g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * W / 4 + 2, 0); g.lineTo(i * W / 4 + 2, H); g.stroke(); } g.fillStyle = '#0b0b0d'; for (let i = 0; i < 4; i++) [0.12, 0.78, 1.2, 2.6].forEach((m) => [0.04, 0.21].forEach((k) => { g.beginPath(); g.arc((i / 4 + k) * W, y(m), 5, 0, 7); g.fill(); })); });

  /* ---------- the stairs ---------- */
  SC.fill('B-SST', (R, r) => {
    const M = new SC.Mesher(), wm = SC.floorMat('concrete'), s = 3, dark = K.mat('#3d4046', { rough: 0.7 }), glow = K.mat('#35d6ee', { emissive: '#35d6ee', glow: 0.9 });
    const side = (x, nx, a, b, y0, y1) => M.quad(wm, [x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a], [nx, 0, 0], [[a / s, y0 / s], [b / s, y0 / s], [b / s, y1 / s], [a / s, y1 / s]]);
    const face = (z, nz, a, b, y0, y1) => M.quad(wm, [a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z], [0, 0, nz], [[a / s, y0 / s], [b / s, y0 / s], [b / s, y1 / s], [a / s, y1 / s]]);
    const lid = (y, a, b) => M.quad(wm, [X0, y, a], [X1, y, a], [X1, y, b], [X0, y, b], [0, -1, 0], [[0, a / s], [0.25, a / s], [0.25, b / s], [0, b / s]]);
    side(X0, 1, Z0, H0, FL, TOP); side(X0, 1, H1, ZL, FL, TOP); side(X0, 1, H0, H1, FL, 0); side(X0, 1, H0, H1, HT, TOP); side(X0, 1, ZL, Z1, FL, LOW); side(X1, -1, Z0, ZL, FL, TOP); side(X1, -1, ZL, Z1, FL, LOW);
    face(Z0, 1, X0, X1, 0, TOP); face(ZL, -1, X0, X1, LOW, TOP); lid(TOP, Z0, ZL); lid(LOW, ZL, Z1); face(Z1, -1, X0, 36.43, FL, LOW); face(Z1, -1, 37.05, X1, FL, LOW); face(Z1, -1, 36.43, 37.05, FL + 2.1, LOW); r.arch.add(M.build());
    const g = new THREE.Group(), w = X1 - X0, xm = (X0 + X1) / 2, box = (y0, y1, a, b, m) => K.box(g, w, y1 - y0, b - a, xm, y0, (a + b) / 2, m);
    box(-0.12, 0, Z0, S0, dark); for (let i = 0; i < N; i++) { const t = -(i + 1) * RISE, a = S0 + i * GO, b = i === N - 1 ? Z1 : a + GO; box(t - 0.05, t, a, b, dark); if (i < N) K.box(g, w - 0.004, RISE + 0.02, 0.02, xm, t - 0.001, a - 0.009, SC.floorMat('concrete')); K.box(g, w - 0.12, 0.012, 0.01, xm, t + RISE - 0.035, a + 0.004, glow); SC.solid(X0, t - 0.2, a, X1, t, b, { walk: true }); }
    r.arch.add(K.bake(g));
    SC.addFloor(X0, Z0, X1, S0, 0); SC.solid(X0, -0.2, Z0, X1, 0, S0, { walk: true }); SC.addFloor(X0, S0 + (N - 1) * GO, X1, Z1, FL);
    const L = N * GO, u = (z) => { const k = z - S0 + GO / 2, q = (v, e) => (v <= -e ? 0 : v >= e ? v : (v + e) * (v + e) / (4 * e)); return -RISE / GO * (q(k, GO / 2) - q(k - L, GO / 2)); }; SC.addRamp({ x0: X0, z0: S0 - GO, x1: X1, z1: Z1, at: (x, z) => Math.max(FL, u(z)) });
    [[X0 - 0.1, FL - 0.2, Z0, X0, TOP, H0], [X0 - 0.1, FL - 0.2, H1, X0, TOP, ZL], [X0 - 0.1, FL - 0.2, H0, X0, -0.02, H1], [X0 - 0.1, HT, H0, X0, TOP, H1], [X0 - 0.1, FL - 0.2, ZL, X0, LOW, Z1], [X1, FL - 0.2, Z0, X1 + 0.1, TOP, ZL], [X1, FL - 0.2, ZL, X1 + 0.1, LOW, Z1], [X0, FL, Z0 - 0.1, X1, TOP, Z0], [X0, LOW, ZL, X1, TOP, ZL + 0.1], [X0, TOP, Z0, X1, TOP + 0.1, ZL], [X0, LOW, ZL, X1, LOW + 0.1, Z1], [X0, FL, Z1, 36.43, LOW, Z1 + 0.1], [37.05, FL, Z1, X1, LOW, Z1 + 0.1], [36.43, FL + 2.1, Z1, 37.05, LOW, Z1 + 0.1]].forEach((q) => SC.solid(...q));
  });

  /* ---------- the piece of wall that slides into the floor ---------- */
  SC.fill('G-WCE', (R, r) => {
    const M = new SC.Mesher(), x = r.x1, uv = (z, y) => [-z / 4, y / 3], g = (wall = new THREE.Group()); M.quad(SC.wallMat('wctile'), [x, 0, H0], [x, 0, H1], [x, HT, H1], [x, HT, H0], [-1, 0, 0], [uv(H0, 0), uv(H1, 0), uv(H1, HT), uv(H0, HT)]);
    g.add(M.build()); const b = new THREE.Group(); K.box(b, 0.05, HT - 0.004, H1 - H0 - 0.004, x + 0.03, 0.002, (H0 + H1) / 2, K.mat('#8d8a84', { rough: 0.9 })); g.add(K.bake(b)); g.traverse((m) => { if (m.isMesh) SC.patch(m.material); }); r.props.add(g); block = SC.solid(x, 0, H0, x + 0.1, HT, H1); if (open) set(true);
  }, 50);
  function set(quiet) { if (wall) { wall.position.y = -HT - 0.03; wall.visible = false; } if (block) { SC.delSolid(block); block = null; } cut.shut = false; void quiet; }
  function go(own) {
    if (open) return; open = true; cut.shut = false; const at = [36.3, 1, -1.85];
    if (!wall) { set(true); return; } SC.sound('switch', { at, vol: 1 }); if (own) { SC.say('You hear a click in the wall...', 4); SC.after(2.4, () => SC.say('A secret staircase!', 4)); }
    SC.after(0.7, () => { SC.sound('door', { at, look: 'blast', vol: 0.8 }); SC.animate(2.2, (k) => { wall.position.y = -(HT + 0.03) * k; wall.position.z = SC.reduced ? 0 : Math.sin(k * 60) * 0.004 * (1 - k); if (k > 0.75 && block) { SC.delSolid(block); block = null; } }, () => set()); });
  }
  function shut() { open = false; cut.shut = true; if (wall) { wall.position.set(0, 0, 0); wall.visible = true; if (!block) block = SC.solid(36.3, 0, H0, 36.4, HT, H1); } }
  SC.on('peed', (e) => { if (e.room === 'G-WCE' && e.i === 0) go(true); });
  SC.on('world', () => { if (SC.friends && SC.friends.sync) SC.friends.sync('secretwall', () => +open, (v, from, reset) => { if (v !== 0 && v !== 1) return false; if (v) go(false); else if (reset && open) shut(); return true; }, () => [36.3, 0, -1.85]); });

  /* ---------- the workshop ---------- */
  SC.fill('B-SEC', (R) => {
    const B = SC.blasters, c = B.colours, fl = (q, e) => B.flat(q, e), W = R.w, D = R.d, ink = () => K.mat(c.INK, { rough: 1, side: THREE.BackSide });
    const crate = (g, w, h, d, x, y, z, col) => { K.box(g, w, h, d, x, y, z, fl(col)); K.box(g, w + 0.02, h + 0.02, d + 0.02, x, y - 0.01, z, ink()); };
    const shelf = [1.9, 6.9], sy = 1.06;
    R.scene((g) => {
      crate(g, shelf[1] - shelf[0], 0.05, 0.4, (shelf[0] + shelf[1]) / 2, sy - 0.05, 0.21, c.OR); crate(g, shelf[1] - shelf[0], 1.05, 0.03, (shelf[0] + shelf[1]) / 2, sy + 0.05, 0.03, c.GR);
      for (let i = 0; i <= 5; i++) K.box(g, 0.05, sy - 0.06, 0.05, shelf[0] + 0.1 + (shelf[1] - shelf[0] - 0.2) * i / 5, 0, 0.3, fl(c.DK));
      K.decal(g, 2.6, 0.5, 4.4, 2.42, 0.02, 'secret:sign', (q, w, h) => { q.fillStyle = c.YE; q.fillRect(0, 0, w, h); q.lineWidth = h * 0.07; q.strokeStyle = c.INK; q.strokeRect(0, 0, w, h); q.fillStyle = c.INK; q.font = '900 ' + h * 0.42 + 'px Arial Black, Arial, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('TOP SECRET PAINT LAB', w / 2, h * 0.53, w * 0.92); }, { px: 1024 });
      [[c.CY, 7.55], [c.MA, 8.05]].forEach(([q, x]) => { K.cyl(g, 0.2, 0.62, x, 0.32, 5.05, fl(q), { seg: 24 }); K.cyl(g, 0.212, 0.644, x, 0.32, 5.05, ink(), { seg: 24 }); [0.14, 0.48].forEach((y) => K.cyl(g, 0.205, 0.03, x, y, 5.05, fl(c.DK), { seg: 24 })); });
      [1.15, 2.72, 4.3].forEach((z, i) => { const q = 0.02; K.cyl(g, 0.52, 0.04, 0.04, 1.4, z, fl(c.INK), { axis: 'x', seg: 32 }); [[0.49, '#f4efe2'], [0.37, [c.OR, c.CY, c.LI][i]], [0.25, '#f4efe2'], [0.12, [c.OR, c.CY, c.LI][i]]].forEach(([r, k], n) => K.cyl(g, r, 0.04, 0.045 + (n + 1) * q * 0.3, 1.4, z, fl(k), { axis: 'x', seg: 32 })); });
      crate(g, 0.06, 0.6, 3.7, 1.7, 0.01, 2.72, c.OR);
      [0.88, 4.56].forEach((z) => K.box(g, 0.07, 1.42, 0.07, 1.7, 0.6, z, fl(c.DK)));
    }, [[shelf[0], sy - 0.05, 0, shelf[1], sy, 0.41], [shelf[0], 0, 0, shelf[1], sy - 0.05, 0.33], [7.35, 0, 4.85, 8.25, 0.64, 5.25], [1.66, 0, 0.86, 1.74, 0.62, 4.58]]);
    SC.glazing(R.r.arch, { alongX: false, x0: R.x0 + 1.67, x1: R.x0 + 1.73, z0: R.z0 + 0.9, z1: R.z0 + 4.54, y0: R.y0 + 0.62, y1: R.y0 + 2.0 }, { colour: c.DK, mull: 0.75 });
    [['bl_zapper', 2.25], ['bl_zapper', 2.85], ['bl_rattler', 3.6], ['bl_rattler', 4.45], ['bl_thumper', 5.4], ['bl_thumper', 6.25]].forEach(([t, x]) => R.put(t, x, sy, 0.2, 90));
    [['bl_paintbomb', 'Crate of paint bombs', c.OR, 3.0], ['bl_slimebomb', 'Crate of slime bombs', c.LI, 4.3], ['bl_confetti', 'Crate of confetti bombs', c.YE, 5.6]].forEach(([t, name, col, x]) => {
      const g = new THREE.Group(), q = new THREE.Group(), h = 0.5, w = 0.72, d = 0.5; [[w, d / 2 - 0.02, 0.04, 0], [w, -d / 2 + 0.02, 0.04, 0]].forEach(([a, z, b]) => crate(q, a, h, b, 0, 0.01, z, col)); [-1, 1].forEach((s) => crate(q, 0.04, h, d - 0.09, s * (w / 2 - 0.02), 0.01, 0, col)); K.box(q, w - 0.08, 0.3, d - 0.08, 0, 0.01, 0, fl(c.DK)); g.add(K.bake(q));
      for (let i = 0; i < 6; i++) { const o = window.RE.buildItem({ type: t, name: t, size: Object.assign({}, window.RE.catalog[t].size), colors: Object.assign({}, window.RE.catalog[t].colors), props: {} }); o.position.set(-0.22 + (i % 3) * 0.22, 0.31, i < 3 ? -0.1 : 0.1); g.add(o); }
      R.fixture({ name, x, y: 0, z: D - 0.32, rot: 180, obj: g, boxes: [[w, h, d, 0, 0, 0]], tip: 'E: take one', use(f) {
        if (SC.remoteUse) return; if (SC.held) { SC.say('Put down what you are holding first (Q).'); return; } const n = [...SC.things.values()].filter((r) => r.type === t).length; if (n >= 12) { SC.say('Use the ones that are lying around first.'); return; }
        const r = SC.spawn(t, f.x, f.y + 0.75, f.z - 0.1, { rot: 0 }); if (r) { SC.grab(r); SC.say('Throw it: hold the button, then let go.'); } } });
    });
    void W;
  });
  SC.secret = { go, shut, get open() { return open; } };
})();
