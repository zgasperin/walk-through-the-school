/* The secret button. A box with a clear cover stands on the second white desk in the fab lab office. The cover is locked; the key lies in
   the old chest in the secret room of the library (behind the book nobody should pull). Pressed: ten seconds of siren, then the school is
   seen from outside and blows up, afterwards everybody stands in the ruin for a while, and then the school puts itself together again.
   Phases: 0 nothing, 1 countdown, 2 seen from outside, 3 ruin, 4 being built again. With friends the host decides ('nuke' in net.share).
   Ruin: the shader of the building (core/world.js, SC.ruin) eats holes into walls and ceilings. Floors stay, so nobody falls. Nothing is deleted. */
(function () {
  const SC = window.SC, K = SC.K, P = SC.plan, PI = Math.PI, pl = SC.player, clamp = SC.clamp, U = SC.uniforms, rnd = Math.random, LAST = [0, 10, 9.5, 45, 4], REST = 15;
  let phase = 0, next = null, t = 0, open = false, rest = 0, box = null, over = null, big = null, white = null, count = -1, siren = 0, warmT = 0, warming = false, model = null, thrown = [], smoulder = 0;
  const lead = () => !SC.net || SC.net.state !== 'guest', smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

  /* ---------- the box on the desk ---------- */
  SC.type('nuke_key', { label: 'Strange key', size: [0.045, 0.014, 0.12], colors: { main: '#e8b923' }, mass: 0.05, sound: 'metal', keep: true, heldTip: 'E: try the key', tip: 'click: pick up',
    build(g, w, h, d, S) { const m = S('main', { rough: 0.3, metal: 0.6 }); K.torus(g, 0.016, 0.005, 0, h / 2, 0.04, m, { rot: [PI / 2, 0, 0] }); K.box(g, 0.008, 0.007, 0.082, 0, h / 2 - 0.0035, -0.018, m); [-0.054, -0.042, -0.03].forEach((z, i) => K.box(g, 0.012 + (i % 2) * 0.004, 0.006, 0.006, 0.008, h / 2 - 0.003, z, m)); K.box(g, 0.022, 0.012, 0.012, 0, 0, 0.056, K.mat('#c22a20', { rough: 0.5 })); },
    useHeld() { SC.say('It does not fit here. Which lock could it be for?'); } });
  const sign = (c, W, H) => { // black and yellow stripes with a sign in the middle
    c.fillStyle = '#f0c419'; c.fillRect(0, 0, W, H); c.fillStyle = '#17181a'; for (let i = -2; i < 12; i++) { c.beginPath(); c.moveTo(i * 34, 0); c.lineTo(i * 34 + 17, 0); c.lineTo(i * 34 + 17 - H, H); c.lineTo(i * 34 - H, H); c.fill(); }
    c.fillStyle = '#f0c419'; c.beginPath(); c.arc(W / 2, H / 2, H * 0.46, 0, 7); c.fill(); c.fillStyle = '#17181a'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(W / 2, H / 2); c.arc(W / 2, H / 2, H * 0.4, -PI / 2 + PI / 6 + i * PI * 2 / 3 + PI / 6, -PI / 2 + PI / 6 + i * PI * 2 / 3 + PI / 2); c.fill(); } c.fillStyle = '#f0c419'; c.beginPath(); c.arc(W / 2, H / 2, H * 0.13, 0, 7); c.fill(); c.fillStyle = '#17181a'; c.beginPath(); c.arc(W / 2, H / 2, H * 0.08, 0, 7); c.fill();
  };
  const OFF = P.byId['G-LABO'], BX = 37.925, BY = 0.85, BZ = 11.71;
  SC.fill('G-LABO', (R) => {
    const g = new THREE.Group(), lid = new THREE.Group(), cap = new THREE.Group(), q = new THREE.Group(), body = K.mat('#2a2c30', { rough: 0.5 }), steel = K.mat('#b9bec0', { rough: 0.3, metal: 0.7 });
    K.box(q, 0.18, 0.06, 0.16, 0, 0, 0, body); K.box(q, 0.186, 0.012, 0.166, 0, 0.052, 0, steel); K.decal(q, 0.176, 0.044, 0, 0.028, 0.0812, 'nuke:sign', sign); K.cyl(q, 0.042, 0.012, 0, 0.07, 0, steel, { seg: 24 }); K.cyl(q, 0.009, 0.008, 0.07, 0.066, 0.062, steel, { axis: 'z', seg: 14 }); g.add(K.bake(q));
    const c0 = new THREE.Group(); K.cyl(c0, 0.033, 0.024, 0, 0.012, 0, K.mat('#d81f16', { rough: 0.25 }), { seg: 26, r2: 0.03 }); cap.add(K.bake(c0)); cap.position.y = 0.074; g.add(cap);
    const l0 = new THREE.Group(), glass = K.mat('#cfe3ea', { rough: 0.08, opacity: 0.28 }); K.box(l0, 0.15, 0.004, 0.13, 0, 0.062, 0.067, glass); [-1, 1].forEach((s) => K.box(l0, 0.004, 0.062, 0.13, s * 0.073, 0, 0.067, glass)); [0.004, 0.13].forEach((z) => K.box(l0, 0.15, 0.062, 0.004, 0, 0, z, glass)); K.box(l0, 0.05, 0.012, 0.01, 0, 0.004, 0.137, steel); lid.add(K.bake(l0)); lid.position.set(0, 0.064, -0.066); g.add(lid);
    const hasKey = () => SC.held && SC.held.type === 'nuke_key';
    box = R.fixture({ name: 'Box with a red button', x: BX - OFF.x0, y: BY - OFF.y, z: BZ - OFF.z0, obj: g, boxes: [[0.18, 0.13, 0.16, 0, 0, 0]],
      tip: () => (phase ? 'Too late!' : rest > 0 ? 'It has to cool down' : open ? 'E: press the button' : hasKey() ? 'E: unlock the cover' : 'Locked. E: look at the lock'),
      use() {
        if (phase || rest > 0) { SC.sound('click', { vol: 0.4 }); return; }
        if (!open) { if (!hasKey()) { SC.sound('click', { vol: 0.5 }); SC.say('The cover is locked. A note says: "The key lies where the book nobody should pull opens the way."', 6); return; } SC.remove(SC.held); setOpen(true); SC.say('Click. The cover is open. Are you really sure?', 5); return; }
        go(1); // a guest starts his own countdown, the host hears of it and leads from then on
      } });
    box.lid = lid; box.cap = cap;
    if (SC.net && SC.net.share) SC.friends.sync('nuke', () => [next == null ? phase : next, +open], (v, from, reset) => {
      if (!Array.isArray(v) || v.length !== 2 || !Number.isInteger(v[0]) || v[0] < 0 || v[0] > 4 || !(v[1] === 0 || v[1] === 1)) return false;
      if (!!v[1] !== open && (v[1] || reset || SC.net.state === 'guest')) setOpen(!!v[1]); if (reset) { next = null; if (phase) go(0, true); return true; }
      if (SC.net.state === 'host') { if (v[0] === 1 && !phase && !(rest > 0) && open) next = 1; else if (v[0] !== phase) return false; } else if (v[0] !== phase) next = v[0]; return true; // done in the next step: what comes from the net must not move this player
    }, () => [BX, BY, BZ]);
  }, 99);
  function setOpen(on) { if (open === on) return; open = on; SC.sound('switch', { at: [BX, 1, BZ] }); const l = box.lid, a = l.rotation.x, b = on ? -1.9 : 0; SC.animate(0.5, (k) => { l.rotation.x = a + (b - a) * k; }); }
  // the key: in the chest of the secret room (js/mod/library.js opens it)
  SC.fill('G-LIB', (R) => { R.put('nuke_key', 10.8, 0.248, 1.6, 65); }, 99);

  /* ---------- over the picture ---------- */
  function screen() {
    const s = document.createElement('style'); s.textContent = '.sc-over{position:fixed;inset:0;z-index:2;pointer-events:none;background:#c01810;opacity:0}.sc-big{position:fixed;left:0;right:0;top:14vh;z-index:4;pointer-events:none;text-align:center;color:#fff;font:800 clamp(56px,14vw,150px)/1 system-ui,"Segoe UI",sans-serif;text-shadow:0 4px 24px #000}.sc-big span{display:block;font-size:.22em;font-weight:650;margin-top:.4em}.sc-white{position:fixed;inset:0;z-index:5;pointer-events:none;opacity:0;background:#fff}#ui.away .hud{visibility:hidden}'; document.head.append(s);
    over = document.createElement('div'); over.className = 'sc-over'; big = document.createElement('div'); big.className = 'sc-big'; big.setAttribute('role', 'status'); big.hidden = true; white = document.createElement('div'); white.className = 'sc-white'; document.body.append(over, big, white);
  }
  const words = (a, b) => { big.hidden = !a; big.textContent = a || ''; if (b) { const s = document.createElement('span'); s.textContent = b; big.append(s); } };

  /* ---------- the school from outside: boxes from the plan, and the cloud ---------- */
  const lin = (c) => new THREE.Color(c).convertSRGBToLinear();
  function makeModel() {
    const sc = new THREE.Scene(), rooms = P.rooms.filter((r) => (r.L === 'G' || r.L === 'F') && !r.outdoor && !r.away && r.kind !== 'lift' && r.h > 1), n = rooms.length, x0 = Math.min(...rooms.map((r) => r.x0)), x1 = Math.max(...rooms.map((r) => r.x1)), z0 = Math.min(...rooms.map((r) => r.z0)), z1 = Math.max(...rooms.map((r) => r.z1)), c = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2);
    sc.background = lin('#a9cfe8'); sc.fog = new THREE.Fog(sc.background, 220, 620); sc.add(new THREE.HemisphereLight(0xffffff, 0x9a9a80, 0.85)); const sun = new THREE.DirectionalLight(0xfff1d6, 0.9); sun.position.set(-60, 90, 40); sc.add(sun);
    const lam = (col, o) => new THREE.MeshLambertMaterial(Object.assign({ color: lin(col) }, o)), geo = new THREE.BoxGeometry(1, 1, 1), M = new THREE.Matrix4();
    const ground = new THREE.Mesh(new THREE.CircleGeometry(700, 40), lam('#86a562')); ground.rotation.x = -PI / 2; sc.add(ground); const yard = new THREE.Mesh(new THREE.CircleGeometry(75, 32), lam('#a9a79f')); yard.rotation.x = -PI / 2; yard.position.set(c.x, 0.05, c.z); sc.add(yard);
    const parts = []; rooms.forEach((r, i) => { const h = r.h + 0.5, tone = ['#e6dfcf', '#dcd3c0', '#e07a1c', '#e9e5da'][r.kind === 'corridor' ? 1 : i % 9 === 0 ? 2 : i % 2 ? 0 : 3]; parts.push([(r.x0 + r.x1) / 2, r.y + h / 2, (r.z0 + r.z1) / 2, r.x1 - r.x0 + 0.3, h, r.z1 - r.z0 + 0.3, tone], [(r.x0 + r.x1) / 2, r.y + h + 0.15, (r.z0 + r.z1) / 2, r.x1 - r.x0 + 0.7, 0.3, r.z1 - r.z0 + 0.7, '#7d7a75']); if (r.h < 5) parts.push([(r.x0 + r.x1) / 2, r.y + 1.9, (r.z0 + r.z1) / 2, r.x1 - r.x0 + 0.42, 1.1, r.z1 - r.z0 + 0.42, '#4d6472']); });
    const im = new THREE.InstancedMesh(geo, lam('#ffffff'), parts.length); im.frustumCulled = false; const rng = SC.rng(5), fly = parts.map((p) => { const dx = p[0] - c.x, dz = p[2] - c.z, d = Math.hypot(dx, dz) || 1, k = 26 / (1 + d / 40); return { t: d / 95, v: [dx / d * k * (0.5 + rng()), 16 + rng() * 26, dz / d * k * (0.5 + rng())], a: [rng() - 0.5, rng() - 0.5, rng() - 0.5].map((q) => q * 7) }; }); parts.forEach((p, i) => im.setColorAt(i, lin(p[6]))); sc.add(im);
    const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(3.2, 11, 7), lam('#4f7a3c'), 70); trees.frustumCulled = false; for (let i = 0; i < 70; i++) { const a = rng() * 6.28, d = 85 + rng() * 120, s = 0.7 + rng() * 0.7; trees.setMatrixAt(i, M.makeScale(s, s, s).setPosition(c.x + Math.cos(a) * d, 5.4 * s, c.z + Math.sin(a) * d)); } sc.add(trees);
    const NB = 150, ball = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), lam('#ffffff'), NB); ball.frustumCulled = false; const puffs = Array.from({ length: NB }, (_, i) => ({ cap: i < 90, a: rng() * 6.28, r: rng(), h: rng(), s: 0.7 + rng() * 0.7 })); puffs.forEach((p, i) => ball.setColorAt(i, lin('#ffffff'))); sc.add(ball);
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshBasicMaterial({ color: lin('#fff3c0'), transparent: true, fog: false })); sc.add(core); const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide, fog: false })); ring.rotation.x = -PI / 2; ring.position.set(c.x, 1.2, c.z); sc.add(ring);
    const cam = new THREE.PerspectiveCamera(50, 1, 1, 1500), e = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), col = new THREE.Color(), hot = lin('#ffd45a'), mid = lin('#e8641c'), dark = lin('#5a4f4a');
    const at = (T) => { // T: seconds since the picture began; the bang is at 1.2
      const b = T - 1.2, w = SC.canvas.clientWidth || 16, h = SC.canvas.clientHeight || 9; cam.aspect = w / h; cam.fov = w < h ? 74 : 50; const a = 0.75 + T * 0.035, d = 150 + T * 4, shake = b > 0 && !SC.reduced ? Math.exp(-b * 0.9) * 1.6 : 0; cam.position.set(c.x + Math.cos(a) * d + (rnd() - 0.5) * shake, 52 + (rnd() - 0.5) * shake, c.z + Math.sin(a) * d + (rnd() - 0.5) * shake); cam.lookAt(c.x, b > 0 ? 6 + smooth(b / 6) * 34 : 6, c.z); cam.updateProjectionMatrix();
      parts.forEach((p, i) => { const f = fly[i], q = b - f.t; V.set(p[0], p[1], p[2]); Q.identity(); S.set(p[3], p[4], p[5]); if (q > 0) { V.x += f.v[0] * q; V.z += f.v[2] * q; V.y = Math.max(0.3, V.y + f.v[1] * q - 9 * q * q); const k = Math.min(q, 3.5); Q.setFromEuler(e.set(f.a[0] * k, f.a[1] * k, f.a[2] * k)); S.multiplyScalar(Math.max(0.12, 1 - q * 0.3)); } im.setMatrixAt(i, M.compose(V, Q, S)); }); im.instanceMatrix.needsUpdate = true;
      const on = b > 0, rise = smooth(b / 7) * 62, grow = on ? 1 - Math.exp(-b * 1.1) : 0; puffs.forEach((p, i) => { // stem and hat of the cloud
        if (!on) { ball.setMatrixAt(i, M.makeScale(0, 0, 0)); return; } let s; if (p.cap) { const roll = b * 0.9 + p.r * 6.28, R = 21 * grow, r2 = 9 * grow; V.set(c.x + Math.cos(p.a) * (R + Math.cos(roll) * r2), 6 + rise + Math.sin(roll) * r2 * 0.75, c.z + Math.sin(p.a) * (R + Math.cos(roll) * r2)); s = 7.5 * p.s * grow; } else { const y = (p.h + b * 0.09) % 1; V.set(c.x + Math.cos(p.a + b) * (4 + 9 * Math.pow(1 - y, 3)) * p.r, y * (6 + rise), c.z + Math.sin(p.a + b) * (4 + 9 * Math.pow(1 - y, 3)) * p.r); s = 4.6 * p.s * grow * (1 + 0.8 * Math.pow(1 - y, 2)); }
        ball.setMatrixAt(i, M.makeScale(s, s * 0.92, s).setPosition(V)); const k = clamp(b / 5.5 + (p.r - 0.5) * 0.4, 0, 1); col.copy(k < 0.4 ? hot : mid).lerp(k < 0.4 ? mid : dark, k < 0.4 ? k / 0.4 : (k - 0.4) / 0.6); ball.setColorAt(i, col); }); ball.instanceMatrix.needsUpdate = ball.instanceColor.needsUpdate = true;
      core.visible = on && b < 2.6; core.position.set(c.x, 6 + rise * 0.8, c.z); core.scale.setScalar(Math.max(0.01, 30 * (1 - Math.exp(-b * 3)))); core.material.opacity = clamp(1.25 - b / 2, 0, 1); ring.visible = on && b < 3; ring.scale.setScalar(Math.max(0.01, b * 85)); ring.material.opacity = clamp(0.8 - b * 0.28, 0, 1);
    };
    return { sc, cam, at, free() { sc.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); }); } };
  }
  const render = SC.render; SC.render = () => { if (phase !== 2 || !model) { render(); return; } model.at(t); model.sc.updateMatrixWorld(); SC.renderer.render(model.sc, model.cam); };

  /* ---------- the course of things ---------- */
  const sky = new THREE.Color(), DUST = new THREE.Color('#b9753f');
  function leaveAll() { if (SC.held) SC.drop(); if (pl.seat) SC.stand(); if (SC.fnLetOff) SC.fnLetOff('gone'); SC.keys.clear(); if (SC.fight) SC.fight.wake(); }
  function go(n, quick) {
    if (!over) screen(); const was = phase; phase = n; t = 0; count = -1; over.style.opacity = 0; words(''); const ui = document.getElementById('ui'); if (ui) ui.classList.toggle('away', n === 2);
    if (was === 2 && model) { model.free(); model = null; }
    if (n === 1) { siren = 0; warming = true; warmT = 0.5; SC.animate(0.12, (k) => { box.cap.position.y = 0.074 - 0.014 * Math.sin(k * PI); }); SC.sound('switch', { at: [BX, 1, BZ], vol: 1 }); }
    if (n === 2) { leaveAll(); model = makeModel(); }
    if (n === 3) {
      SC.ruin(true); U.scRuin.value = 1; SC.renderer.getClearColor(sky); SC.renderer.setClearColor(DUST, 1); leaveAll(); const s = SC.ui && SC.ui.spot ? SC.ui.spot(P.byId['G-LOB']) : null; if (s) { SC.teleport(s.x + (rnd() - 0.5) * 1.6, s.y, s.z, s.yaw); } if (SC.fight) SC.fight.set(35); white.style.opacity = 0;
      if (lead()) scatter(); SC.say('The school is a ruin. It will put itself together again in a moment.', 6);
    }
    if (n === 4) { SC.sound('whoosh', { vol: 0.8 }); if (lead()) tidy(); }
    if (n === 0) { white.style.opacity = 0; if (was > 2 || U.scRuin.value) { U.scRuin.value = 0; SC.ruin(false); SC.renderer.setClearColor(sky, 1); } if (was > 1 && !quick) { rest = REST; SC.emit('rebuilt'); SC.sound('ding', { vol: 0.6 }); SC.say('Good as new. Nobody will ever know.', 5); } }
  }
  // some loose things near the entrance fly about; they go home when the school is built again
  function scatter() {
    thrown = [...SC.things.values()].filter((r) => r.nid && !r.fixed && !r.gone && !r.heldBy && r.mass < 25 && !r.def.keep && !/clink|china/.test(SC.synth.classify(r)[1]) && !/plant|pot|globe/.test(r.type) && /* nothing that breaks */ Math.hypot(r.x - pl.pos.x, r.z - pl.pos.z) < 17 && Math.abs(r.y - pl.pos.y) < 3).slice(0, 34).map((r) => ({ r, home: [r.x, r.y, r.z], q: r.quat ? r.quat.clone() : new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r.rot * PI / 180) }));
    thrown.forEach(({ r }) => { r.data.noBin = SC.time + 90; SC.promote(r); SC.bodyOf(r); if (!r.b) return; r.b.wakeUp(); const m = 1 / Math.sqrt(1 + r.mass / 5); r.b.velocity.set((rnd() - 0.5) * 9 * m, (2 + rnd() * 4) * m, (rnd() - 0.5) * 9 * m); r.b.angularVelocity.set((rnd() - 0.5) * 9, (rnd() - 0.5) * 9, (rnd() - 0.5) * 9); });
  }
  function tidy() { thrown.forEach(({ r, home, q }) => { if (r.gone || r.heldBy || r === SC.held || r.follow || (r.burn && r.burn.on)) return; SC.bodyOf(r); if (!r.b) return; r.b.velocity.set(0, 0, 0); r.b.angularVelocity.set(0, 0, 0); r.b.position.set(home[0], home[1] + r.size.h / 2 + 0.004, home[2]); r.b.quaternion.set(q.x, q.y, q.z, q.w); r.b.wakeUp(); }); thrown = []; }
  pl.hooks.unshift(() => { if (phase !== 2) return false; pl.vel.set(0, 0, 0); return true; }); // nobody walks while he looks from outside

  SC.tick((dt) => {
    if (next != null) { const n = next; next = null; if (n !== phase) go(n); }
    if (rest > 0) rest -= dt; if (!phase) return; t += dt; const soft = SC.reduced ? 0.35 : 1;
    if (warming) { warmT -= dt; if (warmT <= 0) { warmT = 0.12; warming = phase < 3 && SC.ruinWarm(); } }
    if (phase === 1) {
      const left = Math.max(0, Math.ceil(LAST[1] - t)); if (left !== count) { count = left; words(left || '', left ? 'Somebody pressed the button!' : ''); SC.sound('beep', { vol: 0.5 }); } over.style.opacity = SC.reduced ? 0.12 : 0.05 + 0.2 * (0.5 - 0.5 * Math.cos(t * PI * 1.25)); siren -= dt; if (siren <= 0) { siren = 1.6; SC.sound('siren', { vol: 0.4 }); }
    } else if (phase === 2) {
      const b = t - 1.2; if (b > 0 && count !== 1) { count = 1; SC.sound('boom', { vol: 1 }); } white.style.background = t > 7 ? '#000' : '#fff'; white.style.opacity = t > 8.4 ? smooth((t - 8.4) / 1) : b > 0 ? soft * Math.exp(-b * 2.2) : 0;
    } else if (phase === 3) { smoulder -= dt; if (smoulder <= 0 && SC.fire && SC.fire.puff) { smoulder = 0.05; const a = rnd() * 6.28, d = 1.5 + rnd() * 8, x = pl.pos.x + Math.cos(a) * d, z = pl.pos.z + Math.sin(a) * d, y = SC.floorAt(x, z, pl.pos.y, 0.3), r = SC.roomAt(x, y + 0.4, z); if (y > -50 && r && (r === pl.room || r.draw > 0)) SC.fire.puff(x, y, z); } }
    else if (phase === 4) { U.scRuin.value = 1 - smooth(t / 3.4); white.style.background = '#fff'; white.style.opacity = soft * 0.9 * smooth((t - 3.4) / 0.5); }
    if (t >= LAST[phase] && lead()) go((phase + 1) % 5);
  });
  SC.nuke = { go, get phase() { return phase; }, get away() { return phase === 2; }, get open() { return open; }, setOpen, skip(s) { t += s; } };
})();
