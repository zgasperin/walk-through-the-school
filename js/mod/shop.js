/* The shop in the bar across the street from the main entrance (room G-BAR, `away`: not on the floor plan, but in the list of the map). It stands behind the
   glass front of the real bar (pictures from the owner, 31 Dec 2026; the building is drawn by js/mod/around.js); what it looks like inside is not known, so the room is plain. Self-service: take something from the shelf, it is
   paid from the purse (js/mod/inventory.js). All goods are invented, no real brands. Energy drink: faster for a while. Mint gum, 20 pieces in a tin, and
   snacks: health (js/mod/fight.js). SC.shop: GOODS, boost. */
(function () {
  const SC = window.SC, P = SC.plan, K = SC.K, PI = Math.PI, pl = SC.player; if (!P.town) return;
  const Y = 0.47, X0 = -72.1, X1 = -64.9, Z0 = 56.95, Z1 = 69.1, HI = 2.8, DX = -64.6, DZ = 58.1, G0 = DZ + 0.75, G1 = 69, DW = 1.1, INK = '#1c1e22';
  const mat = (c, r) => K.mat(c, { rough: r == null ? 0.6 : r }), GOODS = {
    shop_energy: { name: 'Energy drink', price: 2, size: [0.066, 0.168, 0.066], left: 1, verb: 'drink', sound: 'gulp', fast: 25, say: 'Whoosh! You run faster for a while.' },
    shop_gum: { name: 'Mint gum', price: 3, size: [0.08, 0.025, 0.08], left: 20, verb: 'chew a piece', sound: 'plastic', heal: 15, say: 'Minty! Your health goes up.' },
    shop_crisps: { name: 'Crisps', price: 2, size: [0.16, 0.22, 0.06], left: 4, verb: 'eat', sound: 'crunch', heal: 6, say: 'Crunch.' },
    shop_choc: { name: 'Chocolate bar', price: 1, size: [0.16, 0.018, 0.045], left: 2, verb: 'eat', sound: 'crunch', heal: 10, say: 'Sweet.' },
    shop_roll: { name: 'Cheese roll', price: 3, size: [0.17, 0.07, 0.08], left: 3, verb: 'eat', sound: 'crunch', heal: 15, say: 'That fills you up.' },
    shop_water: { name: 'Bottle of water', price: 1, size: [0.065, 0.21, 0.065], left: 3, verb: 'drink', sound: 'gulp', heal: 4, say: 'Refreshing.' } };
  const word = (key, bg, fg, lines, art) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); if (art) art(g, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach(([t, y, s]) => { g.font = '900 ' + s * h + 'px Arial Black, Arial, sans-serif'; g.fillText(t, w / 2, y * h, w * 0.92); }); void key; };
  const BUILD = {
    shop_energy(g) { K.cyl(g, 0.033, 0.15, 0, 0.084, 0, mat('#1d4fd8', 0.3), { seg: 20 }); K.cyl(g, 0.033, 0.01, 0, 0.163, 0, mat('#c9cdd1', 0.3), { seg: 20, r2: 0.027 }); K.cyl(g, 0.028, 0.01, 0, 0.005, 0, mat('#c9cdd1', 0.3), { seg: 20 }); K.cyl(g, 0.0334, 0.03, 0, 0.05, 0, mat('#ffd02e', 0.35), { seg: 20 }); [0, PI].forEach((a) => K.decal(g, 0.04, 0.06, Math.sin(a) * 0.0338, 0.105, Math.cos(a) * 0.0338, 'shop:bolt', (q, w, h) => { q.clearRect(0, 0, w, h); q.fillStyle = '#ffd02e'; q.beginPath(); [[0.62, 0], [0.15, 0.58], [0.46, 0.58], [0.34, 1], [0.88, 0.38], [0.55, 0.38]].forEach(([x, y]) => q.lineTo(x * w, y * h)); q.fill(); }, { alpha: true, px: 64, rot: [0, a, 0] })); },
    shop_gum(g) { K.cyl(g, 0.04, 0.017, 0, 0.0085, 0, mat('#e9f6ef', 0.35), { seg: 28 }); K.cyl(g, 0.0405, 0.009, 0, 0.0205, 0, mat('#1f9d6b', 0.3), { seg: 28 }); K.decal(g, 0.068, 0.068, 0, 0.0254, 0, 'shop:mint', (q, w, h) => { q.clearRect(0, 0, w, h); q.fillStyle = '#fff'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '900 ' + h * 0.26 + 'px Arial Black, Arial'; q.fillText('MINT', w / 2, h * 0.38); q.font = '700 ' + h * 0.15 + 'px Arial'; q.fillText('chewing gum', w / 2, h * 0.62, w * 0.86); }, { alpha: true, px: 128, rot: [-PI / 2, 0, 0] }); },
    shop_crisps(g) { K.box(g, 0.15, 0.19, 0.045, 0, 0.015, 0, mat('#d9432f', 0.35)); [0, 0.205].forEach((y) => K.box(g, 0.158, 0.015, 0.012, 0, y, 0, mat('#b83525', 0.35))); [1, -1].forEach((s) => K.decal(g, 0.13, 0.13, 0, 0.115, s * 0.0235, 'shop:crisps', word('c', '#d9432f', '#fff', [['CRISPS', 0.26, 0.24], ['with salt', 0.8, 0.13]], (q, w, h) => { q.fillStyle = '#f3c04b'; [[0.35, 0.53], [0.52, 0.5], [0.66, 0.56]].forEach(([x, y]) => { q.beginPath(); q.ellipse(x * w, y * h, w * 0.13, h * 0.08, 0.4, 0, 7); q.fill(); }); }), { px: 128, rot: [0, s > 0 ? 0 : PI, 0] })); },
    shop_choc(g) { K.box(g, 0.15, 0.014, 0.042, 0, 0.002, 0, mat('#6a3b22', 0.4)); [-0.076, 0.076].forEach((x) => K.box(g, 0.012, 0.004, 0.044, x, 0.007, 0, mat('#c9a24a', 0.35))); K.decal(g, 0.12, 0.03, 0, 0.0165, 0, 'shop:choc', word('k', '#6a3b22', '#f3dfae', [['CHOCOLATE', 0.52, 0.5]]), { px: 128, rot: [-PI / 2, 0, 0] }); },
    shop_roll(g) { K.sphere(g, 0.04, 0, 0.026, 0, mat('#c98a45', 0.8), { scale: [2.05, 0.6, 0.98] }); K.box(g, 0.15, 0.007, 0.078, 0, 0.031, 0, mat('#f2c94c', 0.6)); K.box(g, 0.156, 0.006, 0.08, 0, 0.038, 0, mat('#7fae4a', 0.8)); K.sphere(g, 0.04, 0, 0.046, 0, mat('#d59a52', 0.8), { scale: [2.05, 0.6, 0.98] }); },
    shop_water(g) { K.cyl(g, 0.031, 0.15, 0, 0.076, 0, K.mat('#bfe3f2', { rough: 0.1, opacity: 0.55 }), { seg: 18 }); K.cyl(g, 0.031, 0.03, 0, 0.166, 0, K.mat('#bfe3f2', { rough: 0.1, opacity: 0.55 }), { seg: 18, r2: 0.013 }); K.cyl(g, 0.014, 0.022, 0, 0.196, 0, mat('#2f80bd', 0.4), { seg: 14 }); K.cyl(g, 0.0316, 0.05, 0, 0.09, 0, mat('#f4f7f8', 0.5), { seg: 18 }); K.cyl(g, 0.0319, 0.014, 0, 0.09, 0, mat('#2f80bd', 0.5), { seg: 18 }); } };
  let fast = 0, chew = 0, chip = null; const left = (r) => (r.data.left == null ? (r.data.left = GOODS[r.type].left) : r.data.left), tag = (r) => { const G = GOODS[r.type]; r.name = G.left > 1 ? G.name + '  ' + left(r) + ' / ' + G.left : G.name; };
  function use(r) {
    const G = GOODS[r.type]; if (SC.remoteUse || chew > 0) return; if (G.heal && SC.fight && SC.fight.hp >= 100 && !G.fast) { SC.say('You are full of health. Keep it for later.'); return; }
    chew = r.type === 'shop_gum' ? 2 : 1; SC.sound(G.sound, { vol: 0.7 }); if (G.heal && SC.fight) SC.fight.heal(G.heal); if (G.fast) { fast = G.fast; pl.boost = 1.6; } SC.say(G.say); r.data.left = left(r) - 1; tag(r); if (r.data.left <= 0) { const can = r.type === 'shop_energy', at = [r.x, r.y, r.z]; SC.after(0.35, () => { if (r.gone) return; const h = SC.held === r; SC.remove(r); if (can && h) { const c = SC.spawn('drink_can', at[0], at[1], at[2], {}); if (c) SC.grab(c); } }); }
  }
  Object.keys(GOODS).forEach((t) => { const G = GOODS[t]; SC.type(t, { label: G.name, size: G.size, colors: { main: '#ffffff' }, mass: t === 'shop_water' ? 0.5 : 0.2, sound: 'plastic', round: /energy|water|gum/.test(t) ? 'cyl' : undefined, pocketName: true, heldTip: 'E: ' + G.verb, tip: 'click: pick up', build: BUILD[t], useHeld: use }); });
  SC.tick((dt) => {
    chew = Math.max(0, chew - dt); if (fast > 0) { fast -= dt; if (SC.fight && SC.fight.down) fast = 0; if (fast <= 0) { fast = 0; pl.boost = 1; SC.say('The energy drink wears off.'); } }
    const h = document.querySelector('#ui .inv'); if (!h) return; if (!chip) { chip = document.createElement('div'); chip.setAttribute('role', 'status'); chip.className = 'fast'; h.prepend(chip); }
    const t = fast > 0 ? 'Fast! ' + Math.ceil(fast) + ' s' : ''; if (chip.textContent !== t) chip.textContent = t; chip.style.display = t ? '' : 'none';
  });

  /* ---------- the room ---------- */
  let cut = null;
  SC.on('before', () => {
    P.room('G-BAR', 'Bar and shop', X0, Z0, X1, Z1, { custom: true, noFloor: true, away: true, kind: 'bar', h: HI, y: Y, floor: 'tile', lamps: [2, 1] });
    cut = P.door('G-BAR', DX, DZ, 'z', DW, 'glass', { label: 'Bar', into: -1 }); cut.y0 = Y; cut.y1 = Y + 2.1;
    P.byId['G-BAR'].windows = [{ x0: -64.8, x1: -64.67, z0: G0, z1: G1 + 0.2, y0: Y + 0.08, y1: Y + 2.68, alongX: false, side: 'e' }]; // the glass front, dark from outside like all windows
  });
  if (SC.town) SC.town.doorway = (x0, z0, x1, z1, L) => { if (Math.abs(x0 - x1) > 0.6 || Math.abs((x0 + x1) / 2 - DX) > 0.6 || Math.min(z0, z1) > DZ - DW || Math.max(z0, z1) < DZ + DW) return null; const s = Math.sign(z1 - z0), a = (DZ - s * DW / 2 - z0) * s, b = (DZ + s * DW / 2 - z0) * s; return [a / Math.abs(z1 - z0) * L, b / Math.abs(z1 - z0) * L, Y + 2.1]; };
  SC.fill('G-BAR', (R, r) => {
    const M = new SC.Mesher(), wall = mat('#e4e1da', 0.9), low = mat('#8a8f94', 0.7), fm = SC.floorMat('tile'), fs = SC.floorScale('tile'), T = Y + HI, q = (m, a, b, c, d, n, uv) => M.quad(m, a, b, c, d, n, uv);
    q(fm, [X0, Y, Z0], [X1, Y, Z0], [X1, Y, Z1], [X0, Y, Z1], [0, 1, 0], [[X0 / fs, Z0 / fs], [X1 / fs, Z0 / fs], [X1 / fs, Z1 / fs], [X0 / fs, Z1 / fs]]); q(wall, [X0, T, Z0], [X1, T, Z0], [X1, T, Z1], [X0, T, Z1], [0, -1, 0]);
    const side = (m, y0, y1) => { q(m, [X0, y0, Z0], [X1, y0, Z0], [X1, y1, Z0], [X0, y1, Z0], [0, 0, 1]); q(m, [X0, y0, Z1], [X1, y0, Z1], [X1, y1, Z1], [X0, y1, Z1], [0, 0, -1]); q(m, [X0, y0, Z0], [X0, y0, Z1], [X0, y1, Z1], [X0, y1, Z0], [1, 0, 0]); [[Z0, DZ - DW / 2], [DZ + DW / 2, G0], [G1, Z1]].forEach(([a, b]) => q(m, [X1, y0, a], [X1, y0, b], [X1, y1, b], [X1, y1, a], [-1, 0, 0])); }; side(low, Y, Y + 1); side(wall, Y + 1, T); q(wall, [X1, Y + 2.1, DZ - DW / 2], [X1, Y + 2.1, DZ + DW / 2], [X1, T, DZ + DW / 2], [X1, T, DZ - DW / 2], [-1, 0, 0]);
    [[DZ - DW / 2, 1], [DZ + DW / 2, -1]].forEach(([z, n]) => q(wall, [X1, Y, z], [DX + 0.12, Y, z], [DX + 0.12, Y + 2.1, z], [X1, Y + 2.1, z], [0, 0, n])); q(wall, [X1, Y + 2.1, DZ - DW / 2], [DX + 0.12, Y + 2.1, DZ - DW / 2], [DX + 0.12, Y + 2.1, DZ + DW / 2], [X1, Y + 2.1, DZ + DW / 2], [0, -1, 0]); q(fm, [X1, Y - 0.002, DZ - DW / 2], [DX + 0.4, Y - 0.002, DZ - DW / 2], [DX + 0.4, Y - 0.002, DZ + DW / 2], [X1, Y - 0.002, DZ + DW / 2], [0, 1, 0]); q(wall, [X1, Y + 2.68, G0], [X1, Y + 2.68, G1], [X1, T, G1], [X1, T, G0], [-1, 0, 0]); r.arch.add(M.build());
    { const g = new THREE.Group(), fr = mat('#dfe1df', 0.45), n = 7, x = X1 + 0.1; K.box(g, 0.16, 0.1, G1 - G0, x, Y, (G0 + G1) / 2, fr); K.box(g, 0.16, 0.08, G1 - G0, x, Y + 2.62, (G0 + G1) / 2, fr); for (let i = 0; i <= n; i++) K.box(g, 0.12, 2.6, 0.07, x, Y + 0.05, G0 + (G1 - G0) * i / n, fr); K.box(g, 0.012, 2.54, G1 - G0, x, Y + 0.09, (G0 + G1) / 2, K.mat('#cfe3ea', { rough: 0.05, opacity: 0.1 })); r.arch.add(K.bake(g)); } // glass front
    SC.addFloor(X0, Z0, X1, Z1, Y); SC.addFloor(X1 - 0.1, DZ - DW / 2, DX + 0.4, DZ + DW / 2, Y); SC.solid(X0, Y - 0.3, Z0, X1 + 0.75, Y, Z1, { walk: true }); SC.solid(X0, T, Z0, X1, T + 0.1, Z1, { walk: true });
    [[X0 - 0.2, Z0 - 0.2, X1 + 0.2, Z0], [X0 - 0.2, Z1, X1 + 0.2, Z1 + 0.2], [X0 - 0.2, Z0, X0, Z1], [X1, Z0, X1 + 0.2, DZ - DW / 2], [X1, DZ + DW / 2, X1 + 0.2, Z1]].forEach(([a, b, c, d]) => SC.solid(a, Y - 0.3, b, c, T, d));
    const lamp = K.mat('#f4f8ff', { emissive: '#f4f8ff', glow: 0.95 });
    const Q = 11.9; // the shelf stands along the west wall: u runs from south to north, z = Q - u
    R.scene((g0) => {
      [2, 6, 10].forEach((z) => K.box(g0, 0.3, 0.05, 1.2, 3.6, HI - 0.05, z, lamp)); K.box(g0, 3.4, 1.05, 0.6, 4.6, 0, 10.7, mat('#b9b4aa')); K.box(g0, 3.5, 0.04, 0.7, 4.6, 1.05, 10.7, mat(INK, 0.4)); // counter
      const g = new THREE.Group(); g.position.set(0, 0, Q); g.rotation.y = PI / 2; g0.add(g);
      K.box(g, 9.6, 2, 0.04, 6.2, 0, 0.03, mat('#cfcbc2')); [0.45, 0.95, 1.45].forEach((y) => K.box(g, 9.6, 0.04, 0.4, 6.2, y - 0.04, 0.24, mat('#f2efe8'))); [1.42, 6.2, 10.98].forEach((x) => K.box(g, 0.05, 2, 0.42, x, 0, 0.23, mat('#cfcbc2')));
      K.decal(g, 3.2, 0.42, 6.2, 2.32, 0.06, 'shop:sign', word('s', INK, '#fff', [['DRINKS AND SNACKS', 0.54, 0.52]]), { px: 1024 });
      [[5.2, 3], [5.2, 6.4]].forEach(([x, z]) => { K.cyl(g0, 0.34, 0.04, x, 0.74, z, mat('#8a6a48')); K.cyl(g0, 0.035, 0.72, x, 0.37, z, mat(INK, 0.4), { seg: 8 }); K.cyl(g0, 0.22, 0.03, x, 0.015, z, mat(INK, 0.4)); });
    }, [[2.85, 0, 10.38, 6.35, 1.09, 11.05], [0, 0, 0.9, 0.45, 2, 10.5], [4.9, 0, 2.7, 5.5, 0.76, 3.3], [4.9, 0, 6.1, 5.5, 0.76, 6.7]]);
    [['shop_energy', 2.9], ['shop_water', 4.5], ['shop_gum', 6.1], ['shop_choc', 7.3], ['shop_crisps', 8.6], ['shop_roll', 10]].forEach(([t, x]) => {
      const G = GOODS[t], g = new THREE.Group(), s = G.size, n = Math.min(5, Math.floor(1 / (s[0] + 0.04))), it = () => window.RE.buildItem({ type: t, name: t, size: { w: s[0], h: s[1], d: s[2] }, colors: { main: '#ffffff' }, props: {} });
      for (let i = 0; i < n; i++) for (let k = 0; k < (s[2] < 0.1 ? 2 : 1); k++) { const o = it(); o.position.set((i - (n - 1) / 2) * (s[0] + 0.035), 0, 0.09 - k * (s[2] + 0.02)); if (t === 'shop_choc') o.rotation.x = 0; g.add(o); }
      K.decal(g, 0.46, 0.1, 0, -0.095, 0.215, 'shop:p' + t, word('p', '#ffd02e', INK, [[G.name + '  ' + G.price + ' €', 0.54, 0.52]]), { px: 256 });
      const b = K.bake(g); R.fixture({ name: G.name, x: 0.24, y: 0.95, z: Q - x, rot: 90, obj: b, solid: false, pick: [1, 0.44, 0.36, 0, -0.06, 0.03], tip: 'E: buy for ' + G.price + (G.price > 1 ? ' euros' : ' euro'), use(f) {
        if (SC.remoteUse) return; if (SC.held) { SC.say('Your hands are full. Put it into a pocket (1, 2, 3) or down (Q).'); return; } if (!SC.inv.pay(G.price)) { SC.say('You have only ' + SC.inv.money + ' euros. Coins lie around in the school: try the coin return of the drinks machine.', 4); return; }
        const v = SC.spawn(t, f.x + 0.35, f.y + 0.05, f.z, { rot: 90 }); SC.sound('coin', { vol: 0.7 }); if (v) { tag(v); SC.grab(v); SC.say('Thank you! E: ' + G.verb + '.'); } } });
    });
  });
  SC.shop = { GOODS, use, get fast() { return fast; } };
})();
