/* The basement is closed for now (plan.js, BASEMENT = false): a barrier at every way down. Does nothing when the basement is open.
   Entrance hall: a construction hoarding where the main stairs were. Staircases: the half that used to go down is boarded off,
   the half that goes up stays free. */
(function () {
  const SC = window.SC, K = SC.K, PI = Math.PI;
  if (SC.plan.basement !== false) return;

  const panel = () => K.mat('#e6e4de', { rough: 0.6 }), steel = () => K.mat('#5b6066', { rough: 0.45, metal: 0.3 });

  // one canvas for every sign, one for every piece of the stripe band
  function sign(g, w, x, y, z, ry) {
    K.decal(g, w, w * 0.625, x, y, z, 'br:sign', (c, W, H) => {
      c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#f2c21a'; c.fillRect(0, 0, W, H * 0.14); c.fillRect(0, H * 0.86, W, H * 0.14);
      c.strokeStyle = '#17181a'; c.lineWidth = W * 0.016; c.strokeRect(W * 0.008, W * 0.008, W * 0.984, H - W * 0.016);
      c.fillStyle = '#17181a'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const line = (t, size, weight, cy, max) => { do { c.font = weight + ' ' + size + 'px Arial, Helvetica, sans-serif'; size -= 2; } while (c.measureText(t).width > max && size > 10); c.fillText(t, W / 2, cy); };
      line('IN DEVELOPMENT', 150, 'bold', H * 0.4, W * 0.9);
      line('The basement is closed for now.', 72, 'bold', H * 0.68, W * 0.88);
    }, { px: 1024, rot: [0, ry, 0] });
  }
  const stripes = (c, W, H) => {
    c.fillStyle = '#f2c21a'; c.fillRect(0, 0, W, H); c.fillStyle = '#17181a';
    for (let x = -H; x < W + H; x += W / 4) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + H, 0); c.lineTo(x + H + W / 8, 0); c.lineTo(x + W / 8, H); c.fill(); }
  };
  // a band `len` long around the middle point x, y, z, facing ry; made of equal tiles so the stripes are not stretched
  function band(g, len, x, y, z, ry) {
    const n = Math.max(1, Math.round(len / 0.7)), t = len / n;
    for (let i = 0; i < n; i++) { const u = -len / 2 + t * (i + 0.5); K.decal(g, t, 0.22, x + u * Math.cos(ry), y, z - u * Math.sin(ry), 'br:stripes', stripes, { px: 256, rot: [0, ry, 0] }); }
  }
  function knock(R, x, z, pick) {
    R.fixture({ name: 'Basement', x, y: 0, z, solid: false, pick, tip: 'In development', use: () => { SC.sound('knock', { at: [R.x0 + x, 1.2, R.z0 + z] }); SC.say('The basement is still in development.'); } });
  }
  // box [x0,y0,z0,x1,y1,z1] into a scenery group
  const put = (g, q, m) => K.box(g, q[3] - q[0], q[4] - q[1], q[5] - q[2], (q[0] + q[3]) / 2, q[1], (q[2] + q[5]) / 2, m);

  /* ---------- entrance hall: against the east wall, where the main stairs went down ---------- */
  SC.fill('G-LOB', (R) => {
    const E = R.w, z0 = -8.4 - R.z0, z1 = R.d - 0.03, len = z1 - z0, mid = (z0 + z1) / 2, H = 2.36;
    R.scene((g) => {
      for (let i = 0; i < 4; i++) put(g, [E - 0.09, 0.04, z0 + len * i / 4 + 0.006, E - 0.04, H - 0.03, z0 + len * (i + 1) / 4 - 0.006], panel());
      put(g, [E - 0.04, 0, z0, E, H - 0.05, z1], steel()); // frame behind, seen in the joints
      for (let i = 0; i <= 4; i++) { const z = Math.max(z0, Math.min(z1 - 0.05, z0 + len * i / 4 - 0.025)); put(g, [E - 0.11, 0, z, E - 0.04, H, z + 0.05], steel()); }
      sign(g, 2.1, E - 0.125, 1.37, mid, -PI / 2);
      band(g, len - 0.1, E - 0.115, 0.38, mid, -PI / 2);
    }, [[E - 0.14, 0, z0, E + 0.6, H, z1]]);
    knock(R, E - 0.075, mid, [0.16, H, len, 0, 0, 0]);
    // the ball that used to wait at the edge of the stairs would now be inside the wall
    [...SC.things.values()].forEach((r) => { if (r.room === R.r && r.x > R.r.x1) SC.remove(r); });
  }, 10);

  /* ---------- staircases: a = depth from the entry side, b = across the shaft; the half that went down is b > W / 2 ---------- */
  [['G-STNE', 'w'], ['G-STSE', 'n'], ['G-STSW', 'e']].forEach(([id, e]) => SC.fill(id, (R) => {
    const D = e === 'n' ? R.d : R.w, W = e === 'n' ? R.w : R.d, M = W / 2;
    const X = (a, b) => (e === 'w' ? [a, b] : e === 'e' ? [R.w - a, R.d - b] : [R.w - b, a]);
    const box = (a0, a1, b0, b1, y0, y1) => { const p = X(a0, b0), q = X(a1, b1); return [Math.min(p[0], q[0]), y0, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y1, Math.max(p[1], q[1])]; };
    const ry = e === 'w' ? -PI / 2 : e === 'e' ? PI / 2 : PI; // towards the corridor
    const F = 0.3, H = 3.2, mid = (M + W) / 2;
    // the side panel closes the gap up to the underside of the upper flight, step by step (same numbers as world.js buildStair)
    const A0 = 0.25, A1 = D - 1.15, rise = (SC.LEVEL.F - SC.LEVEL.G) / 2, n = Math.round(rise / 0.165), go = (A1 - A0) / n;
    const side = [box(A1, D, M - 0.02, M + 0.02, 0, rise - 0.165)];
    // drawn set back behind the faces of the upper steps (they begin at M + 0.05), each top buried inside its step: no teeth
    const skin = [box(A1, D, M + 0.055, M + 0.095, 0, rise - 0.1)];
    for (let i = 0; i < n; i++) { const a0 = Math.max(F, A1 - (i + 1) * go), a1 = A1 - i * go; if (a1 > a0) skin.push(box(a0, a1, M + 0.055, M + 0.095, 0, rise - 0.06 + i * rise / n)); }
    for (let i = 0; i < n; i++) { const a0 = Math.max(F, A1 - (i + 1) * go), a1 = A1 - i * go; if (a1 > a0) side.push(box(a0, a1, M - 0.02, M + 0.02, 0, rise - 0.11 + i * rise / n)); }
    R.scene((g) => {
      put(g, box(F + 0.01, F + 0.05, M + 0.02, W - 0.01, 0.04, H - 0.03), panel());
      [M - 0.02, W - 0.05].forEach((b) => put(g, box(F - 0.015, F + 0.06, b, b + 0.05, 0, H), steel()));
      put(g, box(F, F + 0.06, M + 0.03, W - 0.05, H - 0.05, H), steel());
      skin.forEach((q) => put(g, q, panel()));
      const s = X(F - 0.006, mid), t = X(F - 0.003, mid);
      sign(g, Math.min(1.16, W - M - 0.14), s[0], 1.38, s[1], ry);
      band(g, W - M - 0.1, t[0], 0.38, t[1], ry);
    }, [box(F, F + 0.6, M - 0.02, W, 0, H)].concat(side.map((q) => { const k = X(0, M + 0.35), t = q.slice(); if (e === 'n') t[0] = Math.min(t[0], k[0]); else if (e === 'w') t[5] = Math.max(t[5], k[1]); else t[2] = Math.min(t[2], k[1]); return t; }))); // colliders reach into the closed space, so that fast balls cannot fly through
    const c = X(F + 0.03, mid), size = e === 'n' ? [W - M, H, 0.1] : [0.1, H, W - M];
    knock(R, c[0], c[1], [...size, 0, 0, 0]);
  }));
})();
