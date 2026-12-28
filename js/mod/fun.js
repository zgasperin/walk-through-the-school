/* Playful things: light switches, torch, rideables, toy gadgets, balloons, dominoes, ball drop, box tower and the red button.
   Keys: L torch, G gadget in the hand, R use the gadget (without one: grabber), V slow motion, T target board, B balloon. */
(function () {
  const SC = window.SC, K = SC.K, P = SC.plan, pl = SC.player, PI = Math.PI, DEG = PI / 180, clamp = SC.clamp, rnd = Math.random;
  const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), hex = (c) => new THREE.Color(c).convertSRGBToLinear();
  const COL = ['#e2442f', '#f3b71f', '#2f9ad6', '#46b04a', '#e86fb0', '#f07d1c'];
  const fwd = V(), v1 = V(), v2 = V(), v3 = V(), q1 = new THREE.Quaternion(), UP = V(0, 1, 0);
  const look = () => fwd.set(0, 0, -1).applyQuaternion(SC.camera.quaternion);

  // Spawning makes an instanced batch of one that stays behind empty: take it away again, or every ball would cost a draw call for ever.
  function spawn(type, x, y, z, o, v) {
    const room = SC.roomAt(x, y + 0.1, z) || SC.OUT, n = (room.inst || []).length, r = SC.spawn(type, x, y, z, o, v);
    if (room.inst) room.inst.splice(n).forEach((m) => { room.props.remove(m); if (m.dispose) m.dispose(); });
    return r;
  }
  // Put a thing that moved back to where it started, asleep.
  function goHome(r) {
    if (r.gone || r === SC.held) return; if (!r.obj) return;
    const [x, y, z, rot] = r.home, b = r.b; r.x = x; r.y = y; r.z = z; r.quat.setFromAxisAngle(UP, rot * DEG); r.obj.position.set(x, y, z); r.obj.quaternion.copy(r.quat); r.room = SC.roomAt(x, y + 0.2, z) || r.room; r.moving = false;
    if (b) { b.position.set(x, y + r.size.h / 2, z); b.quaternion.set(r.quat.x, r.quat.y, r.quat.z, r.quat.w); b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); b.sleep(); }
  }
  const disturbed = (l) => l.some((r) => !r.gone && r.obj && (Math.hypot(r.x - r.home[0], r.y - r.home[1], r.z - r.home[2]) > 0.03 || v1.set(0, 1, 0).applyQuaternion(r.quat).y < 0.98));

  /* ======================= 1. light switches ======================= */
  const LIT = /^(classroom|elab|workshop|office|staff|wc|lecture|library|amphi|gym|store|canteen|kitchen|shelter)$/;
  // Where on the wall beside a door is there room for a switch? Returns {x, z, rot} in world coordinates.
  function switchSpot(r, doors) {
    for (const off of r.kind === 'wc' ? [0.14] : [0.25, 0.4, 0.6, 0.85]) for (const c of doors) { // toilets: between the door and the first cubicle
      const al = c.run === 'x', u0 = al ? c.x : c.z, lo = al ? r.x0 : r.z0, hi = al ? r.x1 : r.z1, plus = al ? (r.z0 + r.z1) / 2 > c.z : (r.x0 + r.x1) / 2 > c.x, at = al ? (plus ? r.z0 : r.z1) : plus ? r.x0 : r.x1;
      for (const s of c.double ? [1, -1] : [c.hinge > 0 ? 1 : -1, c.hinge > 0 ? -1 : 1]) { // the handle is on the side away from the hinge
        if (r.id === 'G-LIB' && s > 0) continue; /* library: a partition and a rack stand on that side of the door */ const u = u0 + s * (c.w / 2 + off); if (u < lo + 0.1 || u > hi - 0.1) continue;
        const bad = P.cuts.some((q) => { if (q === c || q.wall) return false; const a = al ? q.x0 : q.z0, b = al ? q.x1 : q.z1, m = al ? q.z0 : q.x0, n = al ? q.z1 : q.x1; return at > m - 0.05 && at < n + 0.05 && u > a - 0.09 && u < b + 0.09 && q.y0 < r.y + 1.25 && q.y1 > r.y + 0.95; });
        if (!bad) return { x: al ? u : at, z: al ? at : u, rot: al ? (plus ? 0 : 180) : plus ? 90 : 270, cut: c, off };
      }
    }
    return null;
  }
  const switches = (SC.fnSwitches = []);
  SC.fill((r) => LIT.test(r.kind) && !r.custom, (R, r) => {
    const s = switchSpot(r, R.doors.filter((c) => !c.wall)); if (!s) return;
    const o = new THREE.Group(), g = new THREE.Group(), white = K.mat('#f1efe9', { rough: 0.35 });
    K.box(g, 0.086, 0.086, 0.006, 0, -0.043, 0.007, white); /* not flush: two rooms can share the wall plane */ K.box(g, 0.062, 0.062, 0.006, 0, -0.031, 0.011, K.mat('#d9d6ce', { rough: 0.4 })); o.add(K.bake(g));
    const k = K.box(o, 0.054, 0.054, 0.01, 0, -0.027, 0.015, K.mat('#f6f4ee', { rough: 0.3, emissive: '#ff9a3c', glow: 0.1 })), set = () => { k.rotation.x = r.lit === false ? -0.13 : 0.13; }; set();
    const nx = Math.sin(s.rot * DEG), nz = Math.cos(s.rot * DEG), w = SC.pick(0.7, V(s.x + nx * 0.6, r.y + 1.1, s.z + nz * 0.6), V(-nx, 0, -nz)), dp = 0.06 + (w && !w.ref ? clamp(0.6 - w.t, 0, 0.3) : 0); // in some rooms the collider of the wall behind stands a little in front of the visible wall
    const f = SC.fixture({ name: 'Light switch', x: s.x, y: r.y + 1.1, z: s.z, rot: s.rot, obj: o, room: r, solid: false, pick: [0.15, 0.17, dp, 0, -0.085, dp / 2], tip: () => { set(); return r.lit === false ? 'E: lights on' : 'E: lights off'; }, use: () => { SC.setLights(r, r.lit === false); set(); SC.sound('switch', { at: [s.x, r.y + 1.1, s.z], vol: 0.6 }); } });
    f.spot = s; f.forRoom = r; switches.push(f);
  }, 5);

  /* ======================= 2. torch ======================= */
  let torch = false, torchK = 0, gainNow = 0, tm = null;
  function torchMake() {
    const S = (blend, max) => new THREE.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false, uniforms: { k: { value: 0 }, c: { value: new THREE.Color(1, 0.95, 0.84) } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 u; uniform float k; uniform vec3 c; void main(){ float d = length(u); if (d > 1.0) discard; float a = 1.0 - d; a = a * a * (3.0 - 2.0 * a); gl_FragColor = vec4(c * min(a * ${max}, 1.0) * k, 1.0); }` }, blend));
    // the halo multiplies what is already in the picture, so every surface keeps its own colour; the disc adds a little light on the surface that is hit
    const mul = S({ blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, '1.25'), add = S({ blending: THREE.AdditiveBlending, depthTest: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide }, '1.0');
    const pg = new THREE.PlaneGeometry(2, 2), halo = [0.66, 0.52].map((s) => { const m = new THREE.Mesh(pg, mul); m.userData.s = s; m.renderOrder = 900; m.frustumCulled = false; SC.scene.add(m); return m; }), disc = new THREE.Mesh(pg, add); disc.renderOrder = 899; disc.frustumCulled = false; disc.matrixAutoUpdate = false; SC.scene.add(disc);
    tm = { mul, add, halo, disc, d: 5 };
  }
  // Direction the surface faces that a pick has hit, from the box and the point.
  function normalOf(a, dir) {
    const o = a.col; if (!o) return v2.copy(dir).negate(); const dx = a.point.x - o.x, dz = a.point.z - o.z, lx = dx * o.c - dz * o.s, ly = a.point.y - o.y, lz = dx * o.s + dz * o.c, ex = o.hx - Math.abs(lx), ey = o.hy - Math.abs(ly), ez = o.hz - Math.abs(lz);
    if (ey <= ex && ey <= ez) return v2.set(0, Math.sign(ly) || 1, 0); const x = ex < ez ? Math.sign(lx) : 0, z = ex < ez ? 0 : Math.sign(lz); return v2.set(x * o.c + z * o.s, 0, -x * o.s + z * o.c);
  }
  function torchTick(dt) {
    torchK += ((torch ? 1 : 0) - torchK) * Math.min(1, dt * 14); const r = pl.room || SC.OUT, dark = r.outdoor ? 1 - 0.75 * SC.uniforms.scSun.value : r.lit === false ? 1 : 0.3;
    const want = torchK > 0.01 && dark > 0.6 ? 0.3 * torchK : 0; if (want !== gainNow) { SC.uniforms.scGain.value += want - gainNow; gainNow = want; }
    if (!tm) return; const on = torchK > 0.02; tm.halo.forEach((m) => { m.visible = on; }); tm.disc.visible = false; if (!on) return;
    const d = look(), cam = SC.camera, a = SC.pick(12), dist = a ? a.t : 12; tm.d += (dist - tm.d) * Math.min(1, dt * 12);
    const fall = 1 / (1 + (tm.d / 8) * (tm.d / 8)); day = !r.outdoor && r.windows && r.windows.length ? SC.uniforms.scSun.value : 0; tm.mul.uniforms.k.value = torchK * (0.2 + 0.8 * dark) * (0.35 + 0.65 * fall) * (0.85 - 0.45 * day);
    tm.halo.forEach((m) => { m.position.copy(cam.position).addScaledVector(d, 1); m.quaternion.copy(cam.quaternion); m.scale.setScalar(m.userData.s); });
    if (!a) return; const n = normalOf(a, d).clone(), t = v1.copy(d).addScaledVector(n, -d.dot(n)); if (t.lengthSq() < 1e-4) t.set(1, 0, 0).applyQuaternion(cam.quaternion); t.normalize(); const b = v3.crossVectors(n, t), R = 0.12 + dist * 0.3, e = Math.min(2.6, 1 / Math.max(0.2, Math.abs(d.dot(n))));
    tm.disc.visible = true; tm.disc.matrix.makeBasis(t.clone().multiplyScalar(R * e), b.clone().multiplyScalar(R), n).setPosition(a.point.x + n.x * 0.012, a.point.y + n.y * 0.012, a.point.z + n.z * 0.012); tm.disc.matrixWorldNeedsUpdate = true;
    tm.add.uniforms.k.value = torchK * (0.03 + 0.05 * dark) * fall;
  }

  /* ======================= foam balls, confetti ======================= */
  let ballMesh = null, balls = [];
  SC.type('fn_ball', { label: 'Foam ball', size: [0.075, 0.075, 0.075], colors: { main: '#ffffff' }, mass: 0.04, round: 'ball', bounce: 0.8, build(g, w, h, d, S) { K.sphere(g, h / 2, 0, h / 2, 0, S('main', { rough: 0.8 })); } }); // sound.js makes the impact sounds
  // size 0.075 = foam ball out of the popper (at most 40), 0.11 = rubber ball of the ball drop (at most 20)
  function ball(x, y, z, v, rubber) {
    const same = balls.filter((r) => r.data.rubber === !!rubber); if (same.length >= (rubber ? 20 : 40)) { const old = same.find((r) => r !== SC.held); balls = balls.filter((r) => r !== old); SC.remove(old); }
    const s = rubber ? 0.11 : 0.075, r = spawn('fn_ball', x, y, z, { size: [s, s, s], mass: rubber ? 0.12 : 0.04, name: rubber ? 'Rubber ball' : 'Foam ball', data: { rubber: !!rubber, c: Math.floor(rnd() * COL.length) } }, v); if (!r) return null;
    r.obj.traverse((m) => { if (m.isMesh) m.visible = false; }); balls.push(r); return r;
  }
  function ballTick() { // all balls are one draw call
    if (balls.some((r) => r.gone)) balls = balls.filter((r) => !r.gone); if (!balls.length) { if (ballMesh) ballMesh.visible = false; return; }
    if (!ballMesh) { ballMesh = new THREE.InstancedMesh(K.geo('fn_ball', () => new THREE.SphereGeometry(1, 12, 8)), K.mat('#ffffff', { rough: 0.8 }), 60); ballMesh.frustumCulled = false; for (let i = 0; i < 60; i++) ballMesh.setColorAt(i, hex('#ffffff')); SC.scene.add(ballMesh); }
    const M = new THREE.Matrix4(); let n = 0; balls.forEach((r) => { if (!(r.room === SC.OUT || r.room.seen || r.moving || r === SC.held)) return; const h = r.size.h / 2; v1.set(0, h, 0).applyQuaternion(r.obj.quaternion).add(r.obj.position); M.compose(v1, r.obj.quaternion, v2.setScalar(h)); ballMesh.setMatrixAt(n, M); ballMesh.setColorAt(n, COLL[r.data.c]); n++; });
    ballMesh.count = n; ballMesh.visible = n > 0; ballMesh.instanceMatrix.needsUpdate = true; ballMesh.instanceColor.needsUpdate = true;
  }
  const COLL = COL.map(hex);
  let conf = null; const CN = 260;
  function confetti(x, y, z, n, o) {
    o = o || {}; if (!conf) { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.035, 0.022), SC.patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide })), CN); m.frustumCulled = false; conf = { m, p: [], i: 0 }; for (let i = 0; i < CN; i++) { conf.p.push({ t: 0 }); m.setColorAt(i, COLL[0]); m.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); } SC.scene.add(m); }
    for (let k = 0; k < n; k++) { const i = conf.i++ % CN, a = rnd() * 2 * PI, s = (o.v || 2.4) * (0.3 + rnd()); conf.p[i] = { t: (o.t || 4) * (0.6 + rnd() * 0.5), x: x + (rnd() - 0.5) * (o.r || 0.1), y: y + (rnd() - 0.5) * 0.1, z: z + (rnd() - 0.5) * (o.r || 0.1), vx: Math.cos(a) * s, vy: (o.up == null ? 2 : o.up) * (0.4 + rnd()), vz: Math.sin(a) * s, a: rnd() * 6, b: rnd() * 6, w: 3 + rnd() * 8, f: -99 }; conf.p[i].f = SC.floorAt(conf.p[i].x, conf.p[i].z, y, 0.3); conf.m.setColorAt(i, o.c == null ? COLL[Math.floor(rnd() * COLL.length)] : COLL[o.c]); }
    conf.m.instanceColor.needsUpdate = true; conf.m.visible = true; conf.on = true;
  }
  function confTick(dt) {
    if (!conf || !conf.on) return; let any = false; const M = new THREE.Matrix4(), E = new THREE.Euler();
    conf.p.forEach((p, i) => { if (p.t <= 0) return; p.t -= dt; any = true; const s = p.t <= 0 ? 0 : Math.min(1, p.t * 2); if (p.y > p.f + 0.012) { const k = Math.exp(-2.6 * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - 3.2 * dt; p.x += (p.vx + Math.sin(p.a) * 0.25) * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.w * dt; p.b += p.w * 0.6 * dt; } else { p.y = p.f + 0.01; p.a = PI / 2; p.b = 0; }
      M.compose(v1.set(p.x, p.y, p.z), q1.setFromEuler(E.set(p.a, p.b, 0)), v2.setScalar(s)); if (v1.distanceToSquared(SC.camera.position) < 0.3) M.makeScale(0, 0, 0); conf.m.setMatrixAt(i, M); }); // nothing right in front of the eyes
   
    conf.m.instanceMatrix.needsUpdate = true; if (!any) { conf.on = false; conf.m.visible = false; }
  }

  /* ======================= balloons ======================= */
  let balloons = [], blow = null;
  function pop(r) { if (r.gone) return; balloons = balloons.filter((q) => q !== r); const h = r.size.h / 2; SC.sound('cork', { at: [r.x, r.y, r.z], vol: 1 }); confetti(r.x, r.y + h, r.z, 10, { c: COL.indexOf(r.it.colors.main) < 0 ? 0 : COL.indexOf(r.it.colors.main), v: 1.8, up: 1.2, t: 1.6 }); SC.remove(r); }
  SC.type('fn_balloon', { label: 'Balloon', size: [0.27, 0.34, 0.27], colors: { main: COL[0] }, mass: 0.12, round: 'ball', bounce: 0.5, sound: 'soft', tip: 'E: pop it', use: pop,
    build(g, w, h, d, S) { const m = S('main', { rough: 0.22 }), r = w / 2; K.sphere(g, r, 0, h * 0.55, 0, m, { scale: [1, h * 0.45 / r, 1] }); K.cyl(g, 0.014, 0.022, 0, h * 0.1, 0, m, { seg: 8, r2: 0.004 }); K.tube(g, [[0, h * 0.08, 0], [0.012, -0.08, 0.006], [-0.01, -0.2, -0.006], [0.006, -0.32, 0]], 0.0018, m, { steps: 10, seg: 3 }); },
    hit(r, v, o) { if (o && o.kind === 'thing' && o.type !== 'fn_balloon' && v > 1.8) SC.after(0, () => pop(r)); else if (v > 4.5) SC.after(0, () => pop(r)); } });
  function balloon(x, y, z, k, v, c) { while (balloons.length >= 24) pop(balloons[0]); const s = [0.27 * k, 0.34 * k, 0.27 * k], r = spawn('fn_balloon', x, y, z, { size: s, mass: 0.12, colors: { main: COL[c == null ? Math.floor(rnd() * COL.length) : c] } }, v); if (r) { r.b.angularDamping = 0.7; balloons.push(r); } return r; }
  function balloonTick(dt) {
    if (balloons.some((r) => r.gone)) balloons = balloons.filter((r) => !r.gone);
    balloons.forEach((r) => { const b = r.b; if (!b || b.sleepState === 2 || r === SC.held) return; b.velocity.y += 9.82 * dt; b.velocity.y += (0.75 - b.velocity.y) * Math.min(1, dt * 1.8); const k = Math.exp(-1.3 * dt); b.velocity.x *= k; b.velocity.z *= k; v1.set(0, 1, 0).applyQuaternion(r.quat); b.angularVelocity.x += -v1.z * 7 * dt; b.angularVelocity.z += v1.x * 7 * dt; });
    if (blow) { // blowing up in front of the face while B is held
      blow.t += dt; const k = 0.3 + Math.min(1, blow.t / 1.6) * 0.9; look(); blow.o.position.copy(SC.camera.position).addScaledVector(fwd, 0.55); blow.o.position.y -= 0.24 + 0.1 * k; blow.o.scale.setScalar(k); blow.o.rotation.y = pl.yaw; blow.k = k; blow.p -= dt; if (blow.p < 0) { blow.p = 0.42; SC.sound('whoosh', { vol: 0.15 }); }
      if (blow.t > 3.2) { const p = blow.o.position; SC.scene.remove(blow.o); SC.sound('cork', { vol: 1 }); confetti(p.x, p.y + 0.2, p.z, 14, { c: blow.c, v: 2, t: 1.6 }); blow = null; SC.say('Too much air!'); }
    }
  }
  function keyB(down) {
    if (down && !blow) { const c = Math.floor(rnd() * COL.length), s = SC.K, g = new THREE.Group(), m = s.mat(COL[c], { rough: 0.22 }); s.sphere(g, 0.135, 0, 0.187, 0, m, { scale: [1, 1.13, 1] }); s.cyl(g, 0.014, 0.022, 0, 0.034, 0, m, { seg: 8, r2: 0.004 }); const o = s.bake(g); SC.scene.add(o); blow = { o, t: 0, c, k: 0.3, p: 0 }; }
    else if (!down && blow) { const p = blow.o.position, k = Math.max(0.55, blow.k); SC.scene.remove(blow.o); balloon(p.x, p.y, p.z, k, [pl.vel.x * 0.6 + fwd.x * 0.5, 0.5, pl.vel.z * 0.6 + fwd.z * 0.5], blow.c); blow = null; }
  }

  /* ======================= target board ======================= */
  let tgt = null;
  function drawTarget() { const g = tgt.ctx, W = 256; g.clearRect(0, 0, W, W); ['#f4f1ea', '#2f9ad6', '#f4f1ea', '#e2442f', '#f3b71f'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(W / 2, W / 2, W / 2 * (1 - i * 0.2), 0, 7); g.fill(); }); g.fillStyle = '#1c1c1c'; g.font = 'bold 62px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tgt.n, W / 2, W / 2 + 4); tgt.tex.needsUpdate = true; }
  function targetMake() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
    const o = new THREE.Group(), turn = new THREE.Group(), g = new THREE.Group(), foot = new THREE.Group(), wood = K.mat('#c79a62', { rough: 0.7, tex: 'wood' }); o.add(turn);
    K.cyl(g, 0.3, 0.035, 0, 0.62, 0, K.mat('#e9e4d8', { rough: 0.8 }), { axis: 'z', seg: 28 }); turn.add(K.bake(g)); [-1, 1].forEach((s) => K.box(foot, 0.035, 0.36, 0.035, s * 0.16, 0, -0.03, wood)); K.box(foot, 0.44, 0.03, 0.3, 0, 0, -0.02, wood); const ft = K.bake(foot); turn.add(ft);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.29, 28), SC.patch(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }))); face.position.set(0, 0.62, 0.0185); turn.add(face);
    tgt = { n: 0, tex, ctx: c.getContext('2d'), turn, foot: ft }; tgt.f = SC.fixture({ name: 'Target board', x: 0, y: -40, z: 0, obj: o, room: SC.OUT, boxes: [], tip: () => 'Hits: ' + tgt.n + '. E: put it away', use: () => { tgt.f.setBoxes([]); o.visible = false; tgt.n = 0; SC.sound('wood', { vol: 0.4 }); },
      hit: (f, r, v) => { if (v < 1 || (tgt.last && SC.time - tgt.last < 0.08)) return; tgt.last = SC.time; tgt.n++; drawTarget(); const a = f.rot * DEG, dx = r.x - f.x, dz = r.z - f.z, lx = dx * Math.cos(a) - dz * Math.sin(a), d = Math.hypot(lx, r.y + r.size.h / 2 - f.y - 0.62); SC.sound(d < 0.09 ? 'ding' : 'wood', { at: [f.x, f.y + 0.6, f.z], vol: 0.6 }); if (d < 0.09) { SC.say('Bullseye!'); confetti(f.x + Math.sin(a) * 0.1, f.y + 0.62, f.z + Math.cos(a) * 0.1, 16); } tgt.wob = 1; } });
    SC.scene.add(o); drawTarget();
  }
  function keyT(down) { // flies in an arc to where you look: stands on the floor or hangs on the wall
    if (!down) return; if (!tgt) targetMake(); const d = look().clone(), cam = SC.camera.position, a = SC.pick(9), f = tgt.f; let x, y, z, rot, wall = false;
    const n = a ? normalOf(a, d).clone() : null; if (a && !a.ref && Math.abs(n.y) < 0.5 && a.point.y > pl.pos.y + 0.75 && a.point.y < pl.pos.y + 2.4) { wall = true; x = a.point.x + n.x * 0.02; z = a.point.z + n.z * 0.02; y = a.point.y - 0.62; rot = Math.atan2(n.x, n.z) / DEG; }
    else { const t = clamp(a ? a.t * Math.hypot(d.x, d.z) - 0.35 : 5, 1, 6); x = cam.x - Math.sin(pl.yaw) * t; z = cam.z - Math.cos(pl.yaw) * t; y = SC.floorAt(x, z, pl.pos.y, 0.5); if (y < pl.pos.y - 4) y = pl.pos.y; rot = pl.yaw / DEG; }
    const x0 = cam.x + d.x * 0.5, y0 = cam.y - 0.7, z0 = cam.z + d.z * 0.5; f.setBoxes([]); f.obj.visible = true; tgt.foot.visible = !wall; f.obj.rotation.y = rot * DEG; SC.sound('throw', { vol: 0.5 }); if (tgt.fly) tgt.fly();
    tgt.fly = SC.animate(0.5, (k) => { f.obj.position.set(x0 + (x - x0) * k, y0 + (y - y0) * k + Math.sin(k * PI) * 0.45, z0 + (z - z0) * k); tgt.turn.rotation.x = (1 - k) * -2 * PI; }, () => { tgt.fly = null; f.x = x; f.y = y; f.z = z; f.rot = rot; f.room = SC.roomAt(x, y + 0.2, z) || SC.OUT; tgt.turn.rotation.x = 0; f.setBoxes(wall ? [[0.56, 0.56, 0.04, 0, 0.34, 0]] : [[0.56, 0.56, 0.04, 0, 0.34, 0], [0.44, 0.34, 0.24, 0, 0, -0.02]]); SC.sound('wood', { at: [x, y, z], vol: 0.5 }); });
  }
  function tgtTick(dt) { if (!tgt || !tgt.wob) return; tgt.wob = Math.max(0, tgt.wob - dt * 2.2); tgt.turn.rotation.x = -Math.sin(tgt.wob * 16) * 0.13 * tgt.wob; if (!tgt.wob) tgt.turn.rotation.x = 0; }

  /* ======================= gadgets in the hand ======================= */
  const NAMES = [null, 'Ball popper. R or click: shoot foam balls', 'Grabber. R or click: pull something to you']; let gad = 0, hands = [], kick = 0, cord = null, pull = null, firing = false, fireT = 0;
  function handMake() { // toys made while playing get their surface patterns here
    if (!SC.tx) return handBuild(); window.RE.tx('mod:fun-gadget', handBuild); hands.forEach((o) => { if (o) window.RE.sfFill(o); }); window.RE.sfFill(cord);
  }
  function handBuild() {
    const A = new THREE.Group(), g = new THREE.Group(), aqua = K.mat('#27b5ac', { rough: 0.4 }), or = K.mat('#f28a1d', { rough: 0.4 }), ye = K.mat('#f6cf2f', { rough: 0.45 }); // a big toy trumpet with a see-through dome full of balls
    K.cyl(g, 0.045, 0.2, 0, 0, 0, aqua, { axis: 'z', seg: 14 }); K.cyl(g, 0.045, 0.09, 0, 0, -0.14, or, { seg: 16, r2: 0.09, rot: [-PI / 2, 0, 0] }); K.torus(g, 0.088, 0.012, 0, 0, -0.185, ye); K.cyl(g, 0.02, 0.09, 0, -0.08, 0.05, ye, { seg: 10 }); K.sphere(g, 0.026, 0, -0.13, 0.05, or); K.cyl(g, 0.03, 0.03, 0, 0.055, 0.01, ye, { seg: 12 });
    [[0, 0.09, 0], [0.028, 0.1, 0.02], [-0.028, 0.105, 0.012], [0.006, 0.118, -0.018], [0.008, 0.125, 0.032]].forEach(([x, y, z], i) => K.sphere(g, 0.02, x, y, z, K.mat(COL[i], { rough: 0.8 }))); K.sphere(g, 0.062, 0, 0.115, 0.01, K.mat('#dff3f6', { rough: 0.05, opacity: 0.28 })); A.add(K.bake(g));
    const B = new THREE.Group(), h = new THREE.Group(), red = K.mat('#e2442f', { rough: 0.5 }); // a stick with a rubber glove
    K.rod(h, [0, 0, 0.16], [0, 0, -0.2], 0.013, ye, 10); K.cyl(h, 0.022, 0.1, 0, 0, 0.12, K.mat('#33363a', { rough: 0.8 }), { axis: 'z', seg: 12 }); K.sphere(h, 0.04, 0, 0, -0.235, red, { scale: [1, 0.6, 1] }); for (let i = 0; i < 4; i++) { const x = -0.03 + i * 0.02; K.rod(h, [x, 0, -0.26], [x * 1.5, 0.012, -0.315], 0.0095, red, 8); K.sphere(h, 0.0095, x * 1.5, 0.012, -0.315, red); } K.rod(h, [0.03, 0, -0.22], [0.062, 0.01, -0.255], 0.01, red, 8); B.add(K.bake(h));
    hands = [null, A, B]; [A, B].forEach((o) => { o.visible = false; o.scale.setScalar(0.43); o.traverse((m) => { m.frustumCulled = false; }); SC.scene.add(o); });
    cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), K.mat('#e2442f', { rough: 0.5 })); cord.visible = false; cord.frustumCulled = false; SC.scene.add(cord);
  }
  const handPos = (o) => { const c = SC.camera; return o.set(0.125, -0.095 , -0.26).applyQuaternion(c.quaternion).add(c.position); };
  function keyG(down) { if (!down) return; if (!hands.length) handMake(); gad = (gad + 1) % 3; SC.say(NAMES[gad] || 'Gadget put away'); SC.sound('click', { vol: 0.4 }); }
  function shoot() { look(); const c = SC.camera.position, a = SC.pick(0.7), s = Math.min(0.5, a ? a.t - 0.12 : 0.5), sp = 0.35; if (s < 0.05) return; kick = 1; fireT = 0.16; ball(c.x + fwd.x * s, c.y + fwd.y * s - 0.08, c.z + fwd.z * s, [fwd.x * 13 + pl.vel.x + (rnd() - 0.5) * sp, fwd.y * 13 + 0.7 + (rnd() - 0.5) * sp, fwd.z * 13 + pl.vel.z + (rnd() - 0.5) * sp]); SC.sound('cork', { vol: 0.3 }); }
  function grabFar() {
    if (pull) return; if (SC.held) { SC.say('Your hands are full'); return; } const a = SC.pick(12), r = a && a.ref; if (!hands.length) handMake(); if (!r || !SC.canGrab(r)) { SC.sound('swish', { vol: 0.3 }); SC.say('Nothing to pull there'); return; }
    if (r.def.onGrab && a.t > 2.6 && r.fixed) return; SC.wakeNear(r); SC.promote(r); pull = { r, t: 0, T: 0.18 + a.t * 0.05, x: r.x, y: r.y, z: r.z }; kick = 1; SC.sound('swish', { vol: 0.5 });
  }
  function pullTick(dt) {
    if (!pull) return; const p = pull, r = p.r; if (r.gone) { pull = null; cord.visible = false; return; } p.t = Math.min(1, p.t + dt / p.T); const k = p.t * p.t * (3 - 2 * p.t); look(); const d = 0.5 + Math.max(r.size.w, r.size.d) * 0.62, c = SC.camera.position, tx = c.x + fwd.x * d, ty = c.y + fwd.y * d - r.size.h / 2 - 0.17, tz = c.z + fwd.z * d;
    r.x = p.x + (tx - p.x) * k; r.y = p.y + (ty - p.y) * k + Math.sin(k * PI) * 0.25; r.z = p.z + (tz - p.z) * k; r.moving = true; r.obj.position.set(r.x, r.y, r.z); const b = r.b; if (b) { b.collisionResponse = false; v1.set(0, r.size.h / 2, 0).applyQuaternion(r.quat); b.position.set(r.x + v1.x, r.y + v1.y, r.z + v1.z); b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); b.wakeUp(); }
    handPos(v1); v2.set(r.x, r.y + r.size.h / 2, r.z); v3.copy(v2).sub(v1); const L = v3.length(); cord.visible = true; cord.scale.set(1, L, 1); cord.position.copy(v1).addScaledVector(v3, 0.5); cord.quaternion.setFromUnitVectors(UP, v3.normalize());
    if (p.t >= 1) { if (b) b.collisionResponse = true; pull = null; cord.visible = false; if (!SC.grab(r) && r.b) r.b.velocity.set(0, 0, 0); }
  }
  SC.fnGadget = () => (gad && hands[gad] && hands[gad].visible ? hands[gad] : null); // js/mod/hands.js holds it
  function keyR(down) { firing = down && gad === 1; if (!down) return; if (gad === 1) shoot(); else grabFar(); }
  function handTick(dt) {
    if (firing) { fireT -= dt; if (fireT <= 0) shoot(); } kick = Math.max(0, kick - dt * 6);
    hands.forEach((o, i) => { if (!o) return; o.visible = i === gad && !SC.held && !riding2(); if (!o.visible) return; const c = SC.camera; o.position.set(0.13, -0.1 + Math.sin(SC.time * 1.7) * 0.0012, -0.24 + kick * 0.03).applyQuaternion(c.quaternion).add(c.position); o.quaternion.copy(c.quaternion).multiply(q1.setFromEuler(new THREE.Euler(0.06 + kick * 0.12, 0.1, 0))); });
  }

  /* ======================= slow motion ======================= */
  let slow = 1, slowKey = false, stepN = -1, lag = 0;
  const slowStep = (dt0) => { const w = slowKey ? 0.22 : 1; slow += (w - slow) * Math.min(1, dt0 * 9); if (Math.abs(slow - w) < 0.01) slow = w; return slow; };
  function smooth(dt) { // physics runs in fixed steps: between them draw flying things a little further along, or slow motion stutters
    const n = SC.world.stepnumber; if (slow > 0.95) { stepN = n; lag = 0; return; } if (n !== stepN) { stepN = n; lag = 0; } else lag += dt; if (!lag) return;
    SC.looseThings.forEach((r) => { const b = r.b; if (!b || !r.obj || b.sleepState === 2) return; r.obj.position.set(r.x + b.velocity.x * lag, r.y + b.velocity.y * lag, r.z + b.velocity.z * lag); const w = b.angularVelocity, a = w.norm(); if (a > 0.1) r.obj.quaternion.copy(r.quat).premultiply(q1.setFromAxisAngle(v1.set(w.x / a, w.y / a, w.z / a), a * lag)); });
  }

  /* ======================= 3. rideables ======================= */
  const vehicles = (SC.fnVehicles = []); let riding = null; const riding2 = () => riding && riding.off;
  // o: {name, mode 'chair'|'board'|'push', x,y,z,rot, build(g) or obj, boxes, cir:[[offset along the front, radius]], off (distance rider -> vehicle), eye, max, imp, drag, turn, top, tips}
  function vehicle(o) {
    const v = Object.assign({ vx: 0, vz: 0, w: 0, off: 0, lean: 0, top: 0.9, e: 0.35, pushT: 0, snd: 0 }, o), obj = new THREE.Group(), inner = (v.inner = new THREE.Group()); let b = o.obj; if (!b) { const g = new THREE.Group(); o.build(g); b = K.bake(g); } inner.add(b); obj.add(inner);
    v.f = SC.fixture({ name: o.name, x: o.x, y: o.y, z: o.z, rot: o.rot, obj, boxes: o.boxes, tip: () => (v.remote ? 'Somebody is using this' : v.fallen ? 'E: set it up again' : o.tip), use: () => (v.remote ? SC.say('Somebody is using this') : mount(v)), hit: (f, r, s) => { if (!r.b || v === riding || v.remote) return; const k = r.mass / (r.mass + v.kg) * 0.8; v.vx += r.b.velocity.x * k; v.vz += r.b.velocity.z * k; } }); v.f.veh = v; SC.scene.add(obj); vehicles.push(v); return v;
  }
  /* ---------- playing with friends: where each vehicle is and who rides it is the same for everybody ----------
     [rider id or 0, x, y, z, heading in degrees, fallen, lean, handle tilt]. v.remote = the friend who rides it, v.net = what came last from outside (null: it is moved here). */
  const r2 = (n) => Math.round(n * 100) / 100;
  const stateOf = (v) => v.net || [riding === v ? (SC.net && SC.net.me) || 0 : 0, r2(v.f.x), r2(v.f.y), r2(v.f.z), r2(v.f.rot % 360), v.fallen ? 1 : 0, r2(v.inner.rotation.z), r2(v.inner.rotation.x)];
  function fromNet(v, s, from, reset) {
    const F = SC.friends; if (!Array.isArray(s) || s.length !== 8 || !s.slice(1).every((n) => typeof n === 'number' && isFinite(n)) || Math.abs(s[1]) > 200 || s[2] < -6 || s[2] > 12 || Math.abs(s[3]) > 200 || Math.abs(s[4]) > 360 || Math.abs(s[6]) > 2 || Math.abs(s[7]) > 1) return false;
    if (!reset && !F.mayUse(s[0], riding === v ? SC.net.me : v.remote, from)) return false;
    const rider = s[0] && s[0] !== SC.net.me ? s[0] : 0;
    if (riding === v) { if (!rider) return true; v.lost = s; return true; } // somebody else was first
    const o = v.f.obj, was = { x: o.position.x, y: o.position.y, z: o.position.z }, changed = rider !== (v.remote || 0);
    v.net = s; v.remote = rider || null; v.vx = v.vz = v.w = 0; v.live = false; v.join = null; v.fallen = !!s[5];
    v.f.rot = s[4]; sync(v, s[1], s[2], s[3], true); v.inner.rotation.z = s[6]; v.inner.rotation.x = s[7];
    if (rider) v.f.setBoxes([]);
    if (rider && changed) v.blend = 0;
    if (!reset) { o.position.set(was.x, was.y, was.z); v.ease = true; } // glide there
    return true;
  }
  function share(v) {
    const F = SC.friends; if (!F || !F.sync) return;
    F.sync('ride:' + v.f.nid, () => stateOf(v), (s, from, reset) => fromNet(v, s, from, reset));
  }
  // under the friend who rides it, smoothly
  const seatOf = (v) => (v.mode === 'chair' ? 0.47 : 0);
  if (SC.friends && SC.friends.before) {
    SC.friends.before.push((dt) => {
      vehicles.forEach((v) => {
        if (!v.remote) return; const p = SC.net.players.get(v.remote); if (!p || p.pos.y < -50) return;
        const o = v.f.obj, k = Math.min(1, dt * 12); v.blend = Math.min(1, (v.blend || 0) + dt / 0.35);
        o.rotation.y += wrap(v.f.rot * DEG - o.rotation.y) * k; const h = o.rotation.y - PI, x = p.pos.x + hx(h) * v.off, z = p.pos.z + hz(h) * v.off, b = v.blend * v.blend;
        o.position.set(o.position.x + (x - o.position.x) * b, o.position.y + (p.pos.y - o.position.y) * b, o.position.z + (z - o.position.z) * b); o.updateMatrixWorld(true);
        v.f.x = o.position.x; v.f.y = o.position.y; v.f.z = o.position.z; v.f.room = SC.roomAt(v.f.x, v.f.y + 0.3, v.f.z) || SC.OUT; o.visible = true;
      });
    });
    SC.friends.poses.push((p) => { // how the rider sits or stands on it
      const v = vehicles.find((v) => v.remote === p.id); if (!v) return null;
      if (v.mode === 'chair') return { sit: true, seatY: p.pos.y + seatOf(v), speed: 0, stand: true };
      const o = v.f.obj, yaw = o.rotation.y - PI, at = (x, y, z) => o.children[0].localToWorld(new THREE.Vector3(x, y, z));
      const hold = v.name === 'Skateboard' ? null : v.name === 'Kick scooter' ? [[0.15, 0.93, 0.26], [-0.15, 0.93, 0.26]] : v.name === 'Hand truck' ? [[0.17, 1.13, -0.23], [-0.17, 1.13, -0.23]] : [[0.15, 0.98, -0.6], [-0.15, 0.98, -0.6]];
      const rolling = v.mode === 'push' && p.speed > v.walk * 1.15;
      o.updateMatrixWorld(true);
      return { yaw, speed: v.mode === 'push' && !rolling ? p.speed : 0, stand: true, dy: v.mode === 'board' ? 0.105 : rolling ? 0.14 : 0, reach: hold && hold.map((h) => at(h[0], h[1], h[2])) };
    });
    SC.friends.gone.push((id) => { // the rider left the game: it stays where he was, free
      vehicles.forEach((v) => { if (!v.remote || (id && v.remote !== id)) return; v.remote = null; v.net = null; v.ease = false; sync(v, v.f.obj.position.x, v.f.obj.position.y, v.f.obj.position.z, true); });
    });
  }

  const hx = (h) => -Math.sin(h), hz = (h) => -Math.cos(h);
  function sync(v, x, y, z, boxes) { const f = v.f; f.x = x; f.y = y; f.z = z; f.obj.position.set(x, y, z); f.obj.rotation.y = f.rot * DEG; if (boxes) { f.setBoxes(v.boxes); f.room = SC.roomAt(x, y + 0.3, z) || SC.OUT; } }
  function bump(v, s) { if (s > 0.5 && SC.time - v.snd > 0.18) { v.snd = SC.time; SC.sound('knock', { at: [v.f.x, v.f.y + 0.4, v.f.z], vol: clamp(s / 5, 0.1, 0.9) }); } if (s > 1.2 && v === riding && !SC.reduced) v.shake = Math.min(1, s / 4); }
  function knock(v, r) { const b = r.b; if (!b) return; b.wakeUp(); const s = Math.hypot(v.vx, v.vz); b.velocity.set(v.vx * 1.15 + (rnd() - 0.5) * s * 0.4, Math.min(3, 0.5 + s * 0.35), v.vz * 1.15 + (rnd() - 0.5) * s * 0.4); b.angularVelocity.set((rnd() - 0.5) * s * 2, (rnd() - 0.5) * s, (rnd() - 0.5) * s * 2); const k = r.mass / (r.mass + v.kg + (v === riding ? 60 : 0)); v.vx *= 1 - k; v.vz *= 1 - k; if (s > 0.8) bump(v, s * 0.6); }
  // Move the point p (rider or vehicle) with circles at given distances along the heading h; bounce off everything solid.
  function advance(v, p, h, list, dt) {
    const sp = Math.hypot(v.vx, v.vz), n = Math.max(1, Math.ceil(sp * dt / 0.08)), d = dt / n;
    for (let i = 0; i < n; i++) {
      const ox = p.x, oz = p.z; p.x += v.vx * d; p.z += v.vz * d;
      for (const [off, R] of list) {
        const cx = () => p.x + hx(h) * off, cz = () => p.z + hz(h) * off, y = p.y;
        SC.near(cx(), cz(), R + 0.05, (o) => {
          const r = o.ref; if (o.walk || o.ghost || r === v.f || (r && r === SC.held) || (r && r.veh && r.veh === v) || o.y + o.hy < y + (r ? 0.1 : 0.32) || o.y - o.hy > y + v.top) return; // like the core: walls that end just above the floor do not count
          const dx = cx() - o.x, dz = cz() - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, qx = clamp(lx, -o.hx, o.hx), qz = clamp(lz, -o.hz, o.hz); let ex = lx - qx, ez = lz - qz, D = Math.hypot(ex, ez), push; if (D >= R) return;
          if (D < 1e-5) { const a = o.hx - Math.abs(lx), b = o.hz - Math.abs(lz); if (a < b) { ex = Math.sign(lx) || 1; ez = 0; push = a + R; } else { ex = 0; ez = Math.sign(lz) || 1; push = b + R; } } else { ex /= D; ez /= D; push = R - D; }
          const nx = ex * o.c + ez * o.s, nz = -ex * o.s + ez * o.c, vn = v.vx * nx + v.vz * nz; if (r && r.kind === 'thing' && !r.fixed && r.b && r.mass < 12) { if (vn < -0.2) knock(v, r); return; } if (r && r.kind === 'thing' && !r.fixed && r.b && r.mass < 45 && vn < -0.6) knock(v, r);
          if (r && r.veh && vn < 0) { r.veh.vx += nx * vn * 0.8; r.veh.vz += nz * vn * 0.8; }
          p.x += nx * push; p.z += nz * push; if (vn < 0) { bump(v, -vn); v.vx -= (1 + v.e) * vn * nx; v.vz -= (1 + v.e) * vn * nz; if (v.mode === 'chair') v.w += clamp((v.vx * nz - v.vz * nx) * 1.6 + (rnd() - 0.5) * -vn * 2, -7, 7); }
        });
        if (sp > 0.3) SC.looseThings.forEach((r) => { if (r === SC.held || r.gone || r.y > y + v.top || r.y + r.size.h < y + 0.03) return; const dx = r.x - cx(), dz = r.z - cz(), m = R + Math.min(r.size.w, r.size.d) * 0.45, q = Math.hypot(dx, dz); if (q >= m || dx * v.vx + dz * v.vz <= 0) return; if (r.b && Math.hypot(r.b.velocity.x, r.b.velocity.z) > sp * 0.8) return; knock(v, r); });
      }
      const g = SC.floorAt(p.x, p.z, p.y, 0.3); if (g === -Infinity) { p.x = ox; p.z = oz; v.vx *= -0.3; v.vz *= -0.3; continue; }
      const s2 = Math.hypot(v.vx, v.vz); if (s2 > 0.15) { const F = v.vx * hx(h) + v.vz * hz(h) >= 0, [off, R] = list.reduce((a, b) => ((F ? b[0] > a[0] : b[0] < a[0]) ? b : a)), ax = p.x + hx(h) * off + v.vx / s2 * (R + 0.12), az = p.z + hz(h) * off + v.vz / s2 * (R + 0.12), ga = SC.floorAt(ax, az, p.y, 0.6); if (ga > -99 && Math.abs(ga - p.y) > 0.09) { p.x = ox; p.z = oz; return { drop: p.y - ga, dx: v.vx / s2, dz: v.vz / s2 }; } }
      p.y += (g - p.y) * Math.min(1, d * 16);
    }
    return null;
  }
  const clear = (x, y, z, r) => { let ok = true; SC.near(x, z, r, (o) => { if (!ok || o.walk || o.ghost || o.y + o.hy < y + 0.32 || o.y - o.hy > y + 1.7) return; const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c; if (Math.hypot(lx - clamp(lx, -o.hx, o.hx), lz - clamp(lz, -o.hz, o.hz)) < r) ok = false; }); return ok; };
  function beside(x, y, z, d, h) { for (const a of [PI / 2, -PI / 2, PI, PI * 0.75, -PI * 0.75, PI / 4, -PI / 4, 0]) { const px = x + hx(h + a) * d, pz = z + hz(h + a) * d; if (Math.abs(SC.floorAt(px, pz, y, 0.3) - y) < 0.12 && clear(px, y, pz, 0.25) && clear((x + px) / 2, y, (z + pz) / 2, 0.08)) return [px, pz]; } return null; }
  function mount(v) {
    if (v.fallen) { v.fallen = false; const a = v.inner.rotation.z; SC.animate(0.3, (k) => { v.inner.rotation.z = a * (1 - k); }); SC.sound('pick', { vol: 0.5 }); return; }
    if (riding) letOff(); if (pl.seat) SC.stand(); riding = v; v.net = null; v.ease = false; v.lost = null; v.vx = v.vz = v.w = 0; v.f.setBoxes([]); v.eye0 = pl.eye; v.pushT = 0.2; pl.vy = 0; pl.ground = true; pl.vel.set(0, 0, 0); pl.eye = v.eye;
    let h = v.f.rot * DEG - PI; if (v.mode === 'chair') h = pl.yaw; else if (v.mode === 'board' && Math.cos(h - pl.yaw) < 0) h += PI;
    if (v.off && !clear(v.f.x - hx(h) * v.off, v.f.y, v.f.z - hz(h) * v.off, 0.24)) h = Math.atan2(pl.pos.x - v.f.x, pl.pos.z - v.f.z); // no room behind it: swing it round so that the handle points at you
    v.h = h; const tx = v.f.x - hx(h) * v.off, tz = v.f.z - hz(h) * v.off; v.join = { t: 0, x: pl.pos.x, z: pl.pos.z, tx, tz, yaw: pl.yaw, rot: v.f.rot }; v.at = [pl.pos.x, pl.pos.y, pl.pos.z]; SC.sound(v.mode === 'chair' ? 'sit' : 'step', { vol: 0.5 }); SC.say(v.how, 4);
  }
  function letOff(how) { // how: undefined = step off beside it, 'gone' = the player was moved elsewhere, {drop,dx,dz} = tipped over at the stairs
    const v = riding; if (!v) return; riding = null; pl.eye = v.eye0; pl.roll = 0; const f = v.f; v.shake = 0; v.pushing = 0;
    if (how === 'gone') { v.vx = v.vz = 0; sync(v, f.x, f.y, f.z, true); if (v.mode === 'push') v.inner.rotation.x = 0; return; }
    if (how) { v.vx = v.vz = v.w = 0; v.fallen = true; const a = v.inner.rotation.z, b = v.mode === 'push' ? 0.25 : 1.35, s = rnd() < 0.5 ? -1 : 1; if (v.mode === 'push') v.fallen = false; SC.animate(0.4, (k) => { v.inner.rotation.z = a + (s * b - a) * k; }, () => { if (v.mode === 'push') SC.animate(0.35, (k) => { v.inner.rotation.z = s * b * (1 - k); }); }); SC.sound('drop', { at: [f.x, f.y, f.z], vol: 0.8 }); SC.say('Whoops! Wheels do not like stairs.'); }
    v.inner.rotation.x = 0; sync(v, f.x, f.y, f.z, true); pl.vel.set(v.vx * 0.5, 0, v.vz * 0.5);
    if (!v.off) { const p = beside(pl.pos.x, pl.pos.y, pl.pos.z, (v.mode === 'chair' ? 0.42 : 0.2) + 0.3, v.h); if (p) { pl.pos.x = p[0]; pl.pos.z = p[1]; } }
    if (how) { pl.vy = 1.7; pl.ground = false; const k = how.drop < 1 && !v.off ? 0.9 : -0.8; pl.vel.set(how.dx * k, 0, how.dz * k); } else { v.vx *= 0.5; v.vz *= 0.5; }
  }
  SC.fnLetOff = letOff;
  function ride(dt, f, s) { // the core calls this instead of walking; true = handled
    const v = riding; if (!v) return false; const p = pl.pos, J = v.join;
    if (Math.hypot(p.x - v.at[0], p.z - v.at[2]) > 0.8 || Math.abs(p.y - v.at[1]) > 0.7) { letOff('gone'); return false; }
    if (J) { J.t = Math.min(1, J.t + dt / 0.32); const k = J.t * J.t * (3 - 2 * J.t); p.x = J.x + (J.tx - J.x) * k; p.z = J.z + (J.tz - J.z) * k; pl.yaw = J.yaw + wrap(v.h - J.yaw) * k; v.f.obj.rotation.y = J.rot * DEG + wrap(v.h + PI - J.rot * DEG) * k; pl.vel.set(0, 0, 0); pl.vy = 0; v.at = [p.x, p.y, p.z]; if (J.t >= 1) { v.join = null; v.f.rot = (v.h + PI) / DEG; } return true; }
    if (SC.keys.has('Space') || pl.vy > 0) { letOff(); return false; }
    const shift = SC.keys.has('ShiftLeft') || SC.keys.has('ShiftRight') || pl.sprint, kick1 = (h, a) => { v.vx += hx(h) * a; v.vz += hz(h) * a; v.pushing = 1; SC.sound('step', { vol: 0.35 }); }; v.pushT -= dt; v.pushing = Math.max(0, (v.pushing || 0) - dt * 3);
    let sp = Math.hypot(v.vx, v.vz);
    if (v.mode === 'chair') { // you push off with the feet in the direction you look; A and D spin
      if (Math.abs(f) > 0.2 && v.pushT <= 0) { v.pushT = 0.55; const u = v.vx * hx(pl.yaw) + v.vz * hz(pl.yaw); if (f > 0 ? u < v.max : u > -v.max * 0.6) kick1(pl.yaw, (f > 0 ? 1.15 : -0.9) * (shift ? 1.4 : 1)); } v.w -= s * 9 * dt; v.w = clamp(v.w * Math.exp(-0.9 * dt), -7, 7); pl.yaw += v.w * dt; v.h += wrap(pl.yaw - v.h) * Math.min(1, dt * 9);
    } else if (v.mode === 'board') { // rolls along its own axis and turns towards where you look
      const t = -s * v.turn * dt * clamp(0.3 + sp / 2, 0.3, 1.1), want = clamp(wrap(pl.yaw - v.h), -v.turn * dt, v.turn * dt) * clamp(0.35 + sp / 2, 0.35, 1.2); pl.yaw += t; v.h += t + want; v.lean += (clamp((t + want) / dt * 0.12 * Math.min(1, sp / 2), -0.25, 0.25) - v.lean) * Math.min(1, dt * 7);
      let u = v.vx * hx(v.h) + v.vz * hz(v.h); const side = v.vx * hz(v.h) - v.vz * hx(v.h); if (f > 0.2 && v.pushT <= 0 && u < v.max * (shift ? 1.3 : 1)) { v.pushT = v.beat; kick1(v.h, v.imp * (shift ? 1.35 : 1)); u = v.vx * hx(v.h) + v.vz * hz(v.h); } if (f < -0.2) u -= Math.sign(u) * Math.min(Math.abs(u), 4 * dt); const k = side * Math.exp(-9 * dt); v.vx = hx(v.h) * u + hz(v.h) * k; v.vz = hz(v.h) * u - hx(v.h) * k; pl.roll = SC.reduced ? 0 : v.lean * 0.35; v.inner.rotation.z = -v.lean;
    } else { // push it in front of you; with Shift hop on and let it roll
      const t = -s * v.turn * dt; pl.yaw += t; v.h += t + clamp(wrap(pl.yaw - v.h), -v.turn * dt, v.turn * dt); let u = v.vx * hx(v.h) + v.vz * hz(v.h); const roll = shift && u > 1.2 && f >= 0; if (roll) { if (f > 0 && v.pushT <= 0 && u < v.max) { v.pushT = 0.6; v.pushing = 1; u += 0.85; SC.sound('step', { vol: 0.35 }); } } else u += (f * v.walk - u) * Math.min(1, dt * 3.5); v.vx = hx(v.h) * u; v.vz = hz(v.h) * u; pl.eye = v.eye + (roll ? 0.13 : 0); v.inner.rotation.x += ((roll ? v.tipBack * 0.5 : v.tipBack) - v.inner.rotation.x) * Math.min(1, dt * 7);
      if (!roll && Math.abs(u) > 0.6) { v.stepD = (v.stepD || 0) + Math.abs(u) * dt; if (v.stepD > 0.75) { v.stepD = 0; SC.sound('step', { vol: 0.25 }); } }
    }
    const dr = Math.exp(-v.drag * dt); sp = Math.hypot(v.vx, v.vz); if (sp > 0) { const k = Math.max(0, sp * dr - 0.1 * dt) / sp; v.vx *= k; v.vz *= k; }
    const list = v.off ? [[0, 0.24]].concat(v.cir.map(([o, r]) => [o + v.off, r])) : v.cir, tip = advance(v, p, v.h, list, dt); if (tip) { v.f.x = p.x + hx(v.h) * v.off; v.f.z = p.z + hz(v.h) * v.off; v.f.y = p.y; letOff(tip); return true; }
    v.f.rot = (v.h + PI) / DEG; sync(v, p.x + hx(v.h) * v.off, p.y, p.z + hz(v.h) * v.off); v.at = [p.x, p.y, p.z]; pl.vel.set(v.vx, 0, v.vz); pl.vy = 0; pl.ground = true;
    v.rs = (v.rs || 0) + sp * dt; if (sp > 0.8 && v.rs > 0.9) { v.rs = 0; SC.sound('tick', { vol: clamp(sp / 30, 0.03, 0.15) }); }
    if (v.shake) { v.shake = Math.max(0, v.shake - dt * 3.5); pl.roll = Math.sin(v.shake * 14) * 0.05 * v.shake; } return true;
  }
  function vehTick(dt) {
    if (riding && pl.seat) letOff('gone');
    if (riding && riding.lost) { const v = riding, s = v.lost; v.lost = null; letOff('gone'); fromNet(v, s, 'p0', true); SC.say('Somebody is using this'); }
    vehicles.forEach((v) => {
      const f = v.f, near = v === riding || !!v.remote || f.room === SC.OUT || f.room.seen === 2; f.obj.visible = near; if (v === riding || v.remote) return;
      if (v.ease) { const o = f.obj.position, k = Math.min(1, dt * 12); o.x += (f.x - o.x) * k; o.y += (f.y - o.y) * k; o.z += (f.z - o.z) * k; if (Math.hypot(o.x - f.x, o.y - f.y, o.z - f.z) < 0.003) { o.set(f.x, f.y, f.z); v.ease = false; } }
      if (!near) return;
      for (const [off, r] of v.cir) { const h = f.rot * DEG - PI, dx = f.x + hx(h) * off - pl.pos.x, dz = f.z + hz(h) * off - pl.pos.z, d = Math.hypot(dx, dz) || 1, u = (pl.vel.x * dx + pl.vel.z * dz) / d; if (Math.abs(f.y - pl.pos.y) < 0.6 && !riding && !pl.seat && d < r + 0.32 && u > 0.5 && !v.fallen) { let ax = dx / d, az = dz / d; if (v.mode === 'board') { const q = ax * hx(h) + az * hz(h); ax = hx(h) * q; az = hz(h) * q; } const w = v.vx * ax + v.vz * az; if (w < u * 0.85) { v.net = null; v.vx += ax * (u * 0.85 - w); v.vz += az * (u * 0.85 - w); if (v.mode === 'chair') v.w += (rnd() - 0.5) * u * 0.6; } } }
      const sp = Math.hypot(v.vx, v.vz); if (sp < 0.03 && Math.abs(v.w) < 0.05) { if (v.live) { v.live = false; v.vx = v.vz = v.w = 0; sync(v, f.x, f.y, f.z, true); } return; } v.live = true; v.net = null; v.ease = false; if (v.fallen) { v.vx = v.vz = v.w = 0; return; }
      const k = Math.max(0, sp * Math.exp(-(v.drag + 0.5) * dt) - 0.25 * dt) / Math.max(sp, 1e-6); v.vx *= k; v.vz *= k; v.w *= Math.exp(-1.6 * dt); f.rot += v.w * dt / DEG; const p = { x: f.x, y: f.y, z: f.z }; if (advance(v, p, f.rot * DEG - PI, v.cir, dt)) { v.vx *= -0.4; v.vz *= -0.4; } sync(v, p.x, p.y, p.z, true);
    });
  }

  function castor(g, x, z, r) { const k = K.mat('#3a3c3f', { rough: 0.7 }), s = K.mat('#a9adb0', { rough: 0.35, metal: 0.7 }); K.cyl(g, r, 0.03, x, r, z, k, { axis: 'x', seg: 12 }); K.box(g, 0.045, 0.03, 0.05, x, r * 1.9, z - 0.005, s); [-1, 1].forEach((q) => K.box(g, 0.005, r * 1.3, 0.03, x + q * 0.021, r * 0.8, z, s)); }
  function tub(g, w, h, d, x, y, z, m, rim) { const t = 0.012; K.box(g, w * 0.88, 0.015, d * 0.88, x, y, z, m); [-1, 1].forEach((s) => { K.box(g, t, h, d * 0.94, x + s * w * 0.46, y, z, m, { rot: [0, 0, -s * 0.09] }); K.box(g, w * 0.94, h, t, x, y, z + s * d * 0.46, m, { rot: [s * 0.09, 0, 0] }); K.box(g, 0.03, 0.028, d, x + s * (w / 2 - 0.012), y + h - 0.01, z, rim || m); K.box(g, w, 0.028, 0.03, x, y + h - 0.01, z + s * (d / 2 - 0.012), rim || m); }); }
  // Cleaning trolley after the photos: two columns of dark tubs, orange rims on top, grey posts, brooms at the handle end.
  function trolley(g) {
    const dark = K.mat('#34373b', { rough: 0.65 }), or = K.mat('#e8741a', { rough: 0.5 }), grey = K.mat('#b4b6b4', { rough: 0.45, metal: 0.4 }), blk = K.mat('#1d1f21', { rough: 0.7 }), white = K.mat('#e9ebec', { rough: 0.6 }), blue = K.mat('#2b62c4', { rough: 0.6 });
    [[-0.22, -0.42], [0.22, -0.42], [-0.22, 0.42], [0.22, 0.42]].forEach(([x, z]) => { castor(g, x, z, 0.05); K.cyl(g, 0.055, 0.03, x * 1.08, 0.135, z * 1.07, blk, { seg: 12 }); });
    K.box(g, 0.5, 0.025, 0.96, 0, 0.115, 0, grey); [-1, 1].forEach((s) => K.box(g, 0.02, 0.04, 0.96, s * 0.25, 0.125, 0, grey));
    [-0.485, 0.485].forEach((z) => { [-0.09, 0.09].forEach((x) => K.box(g, 0.05, 0.76, 0.02, x, 0.14, z, grey)); }); [0.4, 0.68].forEach((y) => [-1, 1].forEach((s) => K.box(g, 0.018, 0.018, 0.98, s * 0.17, y - 0.02, 0, grey)));
    [-0.235, 0.235].forEach((z, i) => { tub(g, 0.46, 0.19, 0.44, 0, 0.145, z, dark); tub(g, 0.46, 0.19, 0.44, 0, 0.42, z, dark); tub(g, 0.22, 0.2, 0.44, -0.12, 0.7, z, blk, or); tub(g, 0.22, 0.19, 0.44, 0.12, 0.7, z, dark);
      K.box(g, 0.004, 0.012, 0.36, 0.236, 0.63, z, or); [0, 1, 2, 3].forEach((q) => K.rod(g, [0.262, 0.17, z - 0.13 + q * 0.085], [0.262, 0.31, z - 0.13 + q * 0.085], 0.004, white, 5)); [0.17, 0.31].forEach((y) => K.rod(g, [0.262, y, z - 0.135], [0.262, y, z + 0.13], 0.004, white, 5)); // wire baskets
      K.box(g, 0.13, 0.05, 0.2, i ? 0.06 : -0.07, 0.5, z + 0.05, i ? blue : white, { rot: [0.1, 0.4, 0.1] }); K.box(g, 0.15, 0.04, 0.22, 0.02, 0.24, z, i ? white : blue, { rot: [0, 0.3, 0] }); });
    K.sphere(g, 0.075, -0.12, 0.84, 0.24, white, { scale: [1, 0.7, 1.6] }); K.box(g, 0.1, 0.12, 0.012, 0.235, 0.73, 0.16, K.mat('#e27a93', { rough: 0.9 }), { rot: [0, PI / 2, 0.05] }); K.box(g, 0.15, 0.21, 0.004, 0.1, 0.82, -0.1, white, { rot: [-0.5, 0.5, 0] });
    [[0.05, blue], [0.13, white], [0.09, K.mat('#58b7a5', { rough: 0.5 })]].forEach(([x, c], i) => { K.cyl(g, 0.034, 0.16, x, 0.55, 0.12 + i * 0.11, c, { seg: 10 }); K.cyl(g, 0.012, 0.05, x, 0.655, 0.12 + i * 0.11, i ? K.mat('#d6352b', { rough: 0.5 }) : white, { seg: 8 }); }); // cleaner bottles
    K.rod(g, [-0.22, 0.98, -0.6], [0.22, 0.98, -0.6], 0.016, blk, 10); [-1, 1].forEach((s) => K.rod(g, [s * 0.2, 0.86, -0.49], [s * 0.2, 0.98, -0.6], 0.012, grey, 8)); K.box(g, 0.44, 0.02, 0.12, 0, 0.13, -0.55, blk); // handle and the step you can stand on
    const pole = (x, y1, c, m2, l) => { K.rod(g, [x, 0.16, -0.525], [x * 1.12, y1, -0.5], 0.012, m2, 8); K.rod(g, [x * 1.1, y1 - l, -0.503], [x * 1.12, y1, -0.5], 0.016, c, 8); }; pole(-0.2, 1.52, blue, grey, 0.2); pole(-0.14, 1.36, K.mat('#2aa27d', { rough: 0.5 }), grey, 0.16); pole(0.2, 1.24, blk, K.mat('#c3262b', { rough: 0.5 }), 0.12);
    K.box(g, 0.1, 0.13, 0.05, -0.2, 0.15, -0.53, K.mat('#d8b155', { rough: 0.95 })); K.box(g, 0.2, 0.03, 0.09, -0.1, 0.16, -0.54, white, { rot: [0.3, 0.2, 0.1] }); K.box(g, 0.16, 0.2, 0.02, 0.1, 0.5, -0.515, white, { rot: [0.12, 0, 0] }); K.rod(g, [0.1, 0.69, -0.52], [0.1, 0.92, -0.5], 0.01, white, 6);
  }
  function handTruck(g) {
    const red = K.mat('#c8322b', { rough: 0.45, metal: 0.2 }), k = K.mat('#26282a', { rough: 0.8 }), s = K.mat('#a9adb0', { rough: 0.35, metal: 0.7 }); [-1, 1].forEach((q) => { K.tube(g, [[q * 0.17, 0.05, 0], [q * 0.17, 0.6, 0], [q * 0.17, 1.0, -0.02], [q * 0.17, 1.12, -0.12], [q * 0.17, 1.13, -0.2]], 0.014, red, { seg: 8, steps: 18 }); K.rod(g, [q * 0.17, 1.13, -0.17], [q * 0.17, 1.125, -0.29], 0.018, k, 8); K.cyl(g, 0.11, 0.05, q * 0.23, 0.11, -0.09, k, { axis: 'x', seg: 18 }); K.cyl(g, 0.055, 0.054, q * 0.23, 0.11, -0.09, s, { axis: 'x', seg: 12 }); K.rod(g, [q * 0.17, 0.11, -0.09], [q * 0.17, 0.42, 0], 0.01, red, 6); });
    [0.22, 0.44, 0.66, 0.9].forEach((y) => K.rod(g, [-0.17, y, 0], [0.17, y, 0], 0.011, red, 8)); K.rod(g, [-0.23, 0.11, -0.09], [0.23, 0.11, -0.09], 0.01, s, 8); K.box(g, 0.42, 0.012, 0.22, 0, 0.012, 0.11, s); K.box(g, 0.34, 0.05, 0.012, 0, 0.02, 0.0, s);
  }
  function skateboard(g) {
    const grip = K.mat('#26272b', { rough: 1, tex: 'speckle' }), w = K.mat('#d79a4e', { rough: 0.5, tex: 'wood' }), al = K.mat('#b9bec0', { rough: 0.3, metal: 0.7 }), wh = K.mat('#46b7d0', { rough: 0.5 });
    const deck = (h, y, m) => { K.box(g, 0.205, h, 0.52, 0, y, 0, m); [-1, 1].forEach((s) => { const o = new THREE.Group(); o.position.set(0, y, s * 0.26); o.rotation.x = -s * 0.32; K.box(o, 0.205, h, 0.09, 0, 0, s * 0.045, m); K.cyl(o, 0.1025, h, 0, h / 2, s * 0.09, m, { seg: 20 }); g.add(o); }); }; deck(0.012, 0.09, w); deck(0.002, 0.102, grip);
    [-0.2, 0.2].forEach((z) => { K.box(g, 0.06, 0.012, 0.09, 0, 0.078, z, al); K.box(g, 0.13, 0.02, 0.024, 0, 0.042, z, al); K.box(g, 0.03, 0.03, 0.03, 0, 0.055, z, al); [-1, 1].forEach((s) => K.cyl(g, 0.027, 0.034, s * 0.082, 0.027, z, wh, { axis: 'x', seg: 14 })); });
  }
  function scooter(g) {
    const b = K.mat('#2f8fd0', { rough: 0.35, metal: 0.3 }), k = K.mat('#242628', { rough: 0.8 }), al = K.mat('#c3c8ca', { rough: 0.3, metal: 0.7 }), wh = K.mat('#f3b71f', { rough: 0.5 });
    K.box(g, 0.115, 0.03, 0.5, 0, 0.075, -0.05, al); K.box(g, 0.105, 0.003, 0.46, 0, 0.105, -0.05, k); [-0.38, 0.4].forEach((z) => { K.cyl(g, 0.055, 0.026, 0, 0.055, z, wh, { axis: 'x', seg: 18 }); K.cyl(g, 0.03, 0.03, 0, 0.055, z, k, { axis: 'x', seg: 12 }); }); [-1, 1].forEach((s) => { K.box(g, 0.006, 0.03, 0.14, s * 0.022, 0.055, -0.34, al); K.rod(g, [s * 0.024, 0.055, 0.4], [s * 0.024, 0.16, 0.36], 0.007, al, 6); });
    K.rod(g, [0, 0.09, 0.19], [0, 0.18, 0.345], 0.02, b, 8); K.rod(g, [0, 0.14, 0.365], [0, 0.88, 0.27], 0.017, b, 10); K.rod(g, [0, 0.62, 0.303], [0, 0.93, 0.263], 0.013, al, 10); K.rod(g, [-0.19, 0.93, 0.26], [0.19, 0.93, 0.26], 0.012, al, 10); [-1, 1].forEach((s) => K.rod(g, [s * 0.1, 0.93, 0.26], [s * 0.21, 0.93, 0.26], 0.017, k, 10)); K.box(g, 0.05, 0.01, 0.09, 0, 0.118, -0.38, k, { rot: [0.25, 0, 0] });
  }
  const CHAIR = (x, y, z, rot, col) => { const it = { id: 'x', type: 'office_chair', name: 'Office chair', size: { w: 0.62, h: 1.12, d: 0.64 }, colors: { main: col }, props: { jacket: false } }; vehicle({ name: 'Rolling office chair', mode: 'chair', obj: window.RE.buildItem(it), x, y, z, rot, kg: 10, boxes: [[0.54, 0.5, 0.52, 0, 0, 0], [0.48, 0.6, 0.12, 0, 0.5, -0.24]], cir: [[0, 0.32]], eye: 1.24, max: 4.2, drag: 0.22, e: 0.55, tip: 'E: sit down and ride', how: 'W: push off, A and D: spin, Space: get off' }); };
  const fillVeh = {
    'F-CN': () => CHAIR(11.5, 3.6, -0.87, 200, '#1b1c1f'), 'G-CW': () => CHAIR(-0.68, 0, 11.3, 250, '#2b3c63'),
    'G-SW': () => vehicle({ name: 'Skateboard', mode: 'board', build: skateboard, x: 26.4, y: 0, z: 40.9, rot: 2, kg: 3, boxes: [[0.21, 0.12, 0.78, 0, 0, 0]], cir: [[0, 0.24]], eye: 1.7, max: 5.2, imp: 1.5, beat: 0.75, drag: 0.16, turn: 2.0, e: 0.25, tip: 'E: ride', how: 'W: push, look or A and D: steer, S: brake, Space: get off' }),
    'F-EW': () => vehicle({ name: 'Kick scooter', mode: 'board', build: scooter, x: 45.9, y: 3.6, z: -3.3, rot: 88, kg: 5, boxes: [[0.12, 0.12, 0.85, 0, 0, 0], [0.4, 0.84, 0.12, 0, 0.12, 0.3]], cir: [[0, 0.27]], eye: 1.72, max: 5.6, imp: 1.35, beat: 0.6, drag: 0.2, turn: 2.5, e: 0.2, tip: 'E: ride', how: 'W: push, look or A and D: steer, S: brake, Space: get off' }),
    'F-CW': () => vehicle({ name: 'Cleaning trolley', mode: 'push', build: trolley, x: -2.62, y: 3.6, z: 25.22, rot: 0, kg: 38, boxes: [[0.54, 0.95, 1.0, 0, 0, 0], [0.4, 0.4, 0.1, 0, 0.9, -0.55]], cir: [[0.26, 0.29], [-0.24, 0.29]], off: 0.92, eye: 1.65, max: 4.4, walk: 2.1, tipBack: 0, drag: 0.12, turn: 1.7, e: 0.3, tip: 'E: push', how: 'W: push, A and D: turn, hold Shift: hop on and roll, Space: let go' }),
    'G-MIC': () => vehicle({ name: 'Hand truck', mode: 'push', build: handTruck, x: -0.11, y: 0, z: 31.3, rot: 270, kg: 9, boxes: [[0.5, 1.12, 0.14, 0, 0, -0.06], [0.42, 0.03, 0.22, 0, 0, 0.11]], cir: [[0.05, 0.27]], off: 0.72, eye: 1.65, max: 4, walk: 2.4, tipBack: -0.42, drag: 0.2, turn: 2.6, e: 0.3, tip: 'E: push', how: 'W: push, A and D: turn, hold Shift: hop on and roll, Space: let go' }),
  };
  Object.keys(fillVeh).forEach((id) => SC.fill(id, () => { const n = vehicles.length; fillVeh[id](); vehicles.slice(n).forEach(share); }, 6));

  /* ======================= 5. physics toys ======================= */
  const dominos = []; SC.fnRow = 0;
  SC.type('fn_domino', { label: 'Book', size: [0.16, 0.24, 0.042], colors: { main: COL[2] }, mass: 0.55, sound: 'book', tip: () => (disturbed(dominos) ? 'E: set the row up again' : 'E: push it over'),
    build(g, w, h, d, S) { const c = S('main', { rough: 0.6 }); K.box(g, w - 0.008, h - 0.01, d - 0.008, -0.002, 0.005, 0, K.mat('#efe9da', { rough: 0.95 })); [-1, 1].forEach((s) => K.box(g, w, h, 0.004, 0, 0, s * (d / 2 - 0.002), c)); K.box(g, 0.004, h, d, -w / 2 + 0.002, 0, 0, c); K.box(g, w * 0.6, 0.03, 0.001, 0, h * 0.7, d / 2 + 0.0004, K.mat('#f3efe4', { rough: 0.7 })); },
    use(r) { if (disturbed(dominos)) { SC.fnRow++; dominos.forEach(goHome); SC.sound('paper', { at: [r.x, r.y, r.z], vol: 0.6 }); return; } const b = r.b; if (!b) return; b.wakeUp(); const s = r.x < (dominos[0].home[0] + dominos[dominos.length - 1].home[0]) / 2 ? 1 : -1; b.velocity.set(s * 0.35, 0, 0); b.angularVelocity.set(0, 0, -s * 3.4); } });
  SC.fill('F-CS', (R) => {
    if (!dominos.length) for (let i = 0; i < 26; i++) { const k = i / 25; dominos.push(R.put('fn_domino', 14.6 + i * 0.118, 0, 0.78 + Math.sin(k * PI) * 0.1, 90 - Math.cos(k * PI) * 5.5, { colors: { main: COL[[2, 0, 1, 3][i % 4]] } })); }
    dropMachine();
  }, 6);

  // A falling book always gives the next one a little push, so the row never gets stuck half way.
  const upY = (r) => (r.obj ? v1.set(0, 1, 0).applyQuaternion(r.quat).y : 1);
  function dominoTick() {
    if (!dominos.length || Math.abs(dominos[13].home[0] - pl.pos.x) > 7 || Math.abs(dominos[13].home[1] - pl.pos.y) > 3) return;
    dominos.forEach((r, i) => { if (r.gone || r === SC.held || upY(r) > 0.955 || r.dN === SC.fnRow) return; const dx = v1.x; if (Math.hypot(r.x - r.home[0], r.z - r.home[2]) > 0.3 || Math.abs(dx) < 0.2) return; r.dN = SC.fnRow; const q = dominos[i + Math.sign(dx)]; if (!q || q.gone || !q.b || upY(q) < 0.97 || Math.hypot(q.x - q.home[0], q.z - q.home[2]) > 0.1) return; q.b.wakeUp(); q.b.velocity.x += Math.sign(dx) * 0.22; q.b.angularVelocity.z -= Math.sign(dx) * 2.2; });
  }
  // The rubber balls keep rolling: a light push along the way down on the landings of the south-east staircase.
  function flowTick(dt) {
    balls.forEach((r) => { const b = r.b; if (!r.data.rubber || !b || r === SC.held) return; const p = b.position; r.data.t = (r.data.t || 0) + dt; if (r.data.t > 45 || p.x < 22.7 || p.x > 26.1 || p.z < 24.9 || p.z > 30 || p.y < (SC.plan.basement ? -3.1 : 0.2)) return; /* closed basement: no push at the foot of the stairs, so the balls roll out and stop */ let ax = 0, az = 0; if (p.z > 28.72) { if (p.x < 24.56) ax = 1; else az = -1; } else if (p.z < 25.76) { if (p.x > 24.22) ax = -1; else az = 1; } else az = p.x < 24.4 ? 1 : -1; const v = b.velocity, u = v.x * ax + v.z * az; if (u < 1.3) { if (b.sleepState === 2) b.wakeUp(); v.x += ax * 4 * dt; v.z += az * 4 * dt; } });
  }

  // Ball drop: a small dispenser at the top of the south-east staircase; the balls bounce down the stairs (on to the basement when it is open).
  function dropMachine() {
    const g = new THREE.Group(), o = new THREE.Group(), red = K.mat('#d63a2e', { rough: 0.45 }), k = K.mat('#2a2c2f', { rough: 0.7 }), al = K.mat('#b9bec0', { rough: 0.3, metal: 0.7 }), rg = SC.rng(77);
    K.box(g, 0.46, 0.62, 0.34, 0, 0, 0, red); K.box(g, 0.5, 0.05, 0.38, 0, 0, 0, k); K.box(g, 0.5, 0.04, 0.38, 0, 0.62, 0, k); K.cyl(g, 0.2, 0.04, 0, 1.12, 0, k, { seg: 20 }); for (let i = 0; i < 26; i++) { const a = rg() * 6.3, r = Math.sqrt(rg()) * 0.12; K.sphere(g, 0.052, Math.cos(a) * r, 0.71 + Math.floor(i / 8) * 0.075, Math.sin(a) * r, K.mat(COL[i % 6], { rough: 0.5 })); }
    K.cyl(g, 0.19, 0.44, 0, 0.88, 0, K.mat('#cfe6ee', { rough: 0.05, opacity: 0.22 }), { seg: 20 }); K.box(g, 0.24, 0.03, 0.24, 0.26, 0.4, 0, al, { rot: [0, 0, -0.35] }); [-1, 1].forEach((s) => K.box(g, 0.24, 0.07, 0.012, 0.26, 0.41, s * 0.12, al, { rot: [0, 0, -0.35] })); // rot 180: the chute (+x) points west, over the stairs that lead down
    K.decal(g, 0.3, 0.12, 0, 0.5, 0.171, 'fn_drop', (c, W, H) => { c.fillStyle = '#f6cf2f'; c.fillRect(0, 0, W, H); c.fillStyle = '#26282a'; c.font = 'bold ' + H * 0.5 + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ŽOGICE', W / 2, H / 2); }, { px: 256 });
    o.add(K.bake(g)); const b = K.cyl(o, 0.05, 0.03, 0, 0.3, 0.18, K.mat('#46b04a', { rough: 0.35, emissive: '#46b04a', glow: 0.25 }), { axis: 'z', seg: 18 }); let busy = 0;
    SC.fixture({ name: 'Ball drop', x: 24.97, y: 3.6, z: 25.37, rot: 180, obj: o, room: P.byId['F-CS'], boxes: [[0.5, 1.14, 0.38, 0, 0, 0]], tip: 'E: let the balls go down the stairs', use: () => { if (busy) return; busy = 12; b.position.z = 0.172; SC.sound('click', { at: [25, 4, 25], vol: 0.6 }); SC.after(0.2, () => { b.position.z = 0.18; }); let t = 0; balls.forEach((r) => { r.data.t = 99; }); const off = SC.tick((dt) => { t -= dt; if (t > 0) return; t = 0.17; ball(24.3, 3.96, 25.52 + rnd() * 0.05, [-1.0 - rnd() * 0.7, 0.2, 1.7 + rnd() * 0.8], true); if (!--busy) off(); }); } });
  }

  const tower = [];
  SC.type('fn_box', { label: 'Cardboard box', size: [0.36, 0.36, 0.36], colors: { main: '#c29a66' }, mass: 0.7, tip: () => (disturbed(tower) ? 'E: build the tower again' : 'E: push'),
    build(g, w, h, d, S) { K.box(g, w, h, d, 0, 0, 0, S('main', { rough: 0.9 })); const t = K.mat('#d8bd8c', { rough: 0.5 }); K.box(g, 0.05, 0.0025, d + 0.003, 0, h - 0.001, 0, t); [-1, 1].forEach((s) => K.box(g, 0.05, 0.08, 0.003, 0, h - 0.08, s * d / 2, t)); },
    use(r) { if (disturbed(tower)) { tower.forEach(goHome); SC.sound('drop', { at: [r.x, r.y, r.z], vol: 0.5 }); return; } if (!r.b) return; r.b.wakeUp(); look(); r.b.velocity.set(fwd.x * 2.4, 0.6, fwd.z * 2.4); } });
  SC.fill('G-MIC', (R) => { if (tower.length) return; const s = 0.36, c = ['#c29a66', '#d2ab76', '#e0a24a']; for (let j = 0; j < 5; j++) for (let i = 0; i < 5 - j; i++) tower.push(R.put('fn_box', R.w - 0.24 - (j % 2) * 0.01, j * (s + 0.001), 5.0 + (i + j / 2) * (s + 0.012), 0, { colors: { main: c[(i + j) % 3] } })); }, 6);

  /* whoopee cushion: lies on a bench, sounds when somebody sits on it, squeezes it or drops something */
  let cush = null, cushT = -9;
  SC.sounds.raspberry = (ctx, dest, t, o) => { // a buzzing low tone that flutters and sinks
    const s = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), w = ctx.createOscillator(), wg = ctx.createGain(), L = 0.62 + rnd() * 0.3, b = 85 + rnd() * 40; s.type = 'sawtooth'; s.frequency.setValueAtTime(b * 1.25, t); s.frequency.linearRampToValueAtTime(b * 0.8, t + L * 0.6); s.frequency.linearRampToValueAtTime(b * 1.5, t + L); w.type = 'square'; w.frequency.setValueAtTime(34, t); w.frequency.linearRampToValueAtTime(17, t + L); wg.gain.value = 0.35; w.connect(wg); wg.connect(g.gain);
    f.type = 'lowpass'; f.frequency.value = 780; f.Q.value = 3; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45, t + 0.03); g.gain.setValueAtTime(0.45, t + L * 0.7); g.gain.linearRampToValueAtTime(0, t + L); s.connect(f); f.connect(g); g.connect(dest); wg.gain.setValueAtTime(0.35, t + L * 0.7); wg.gain.linearRampToValueAtTime(0, t + L); s.start(t); w.start(t); s.stop(t + L + 0.02); w.stop(t + L + 0.02); return s;
  };
  function raspberry(r) { if (SC.time - cushT < 0.6) return; cushT = SC.time; const at = [r.x, r.y, r.z]; SC.sound('raspberry', { at }); SC.promote(r); SC.animate(0.55, (k) => { if (r.obj) r.obj.scale.set(1 + 0.12 * Math.sin(k * PI), 1 - 0.75 * Math.sin(k * PI), 1 + 0.12 * Math.sin(k * PI)); }); }
  SC.type('fn_cushion', { label: 'Whoopee cushion', size: [0.28, 0.06, 0.3], colors: { main: '#e0708c' }, mass: 0.15, tip: 'E: squeeze', use: raspberry, heldTip: 'E: squeeze', useHeld: raspberry, hit(r, v) { if (v > 1.4) raspberry(r); }, build(g, w, h, d, S) { const m = S('main', { rough: 0.55 }); K.sphere(g, 0.125, 0, h / 2, 0.02, m, { scale: [1, h / 2 / 0.125, 1] }); K.box(g, 0.06, 0.012, 0.07, 0, h / 2 - 0.006, -0.125, m); K.torus(g, 0.045, 0.004, 0, h * 0.95, 0.02, K.mat('#f6d3da', { rough: 0.6 }), { rot: [PI / 2, 0, 0] }); } });
  SC.on('furnished', () => {
    if (cush) return; const l = Array.from(SC.things.values()).filter((r) => r.type === 'bench_black' && /^G-C[NWES]$/.test(r.room.id)), d = (r) => Math.hypot(r.x + 1.5, r.z - 8); l.sort((a, b) => d(a) - d(b)); const b = l[0];
    if (!b) { cush = SC.put('fn_cushion', 6.2, 4.002, 0.0, 0); return; } // no bench: on the kerb of the gallery
    let top = 0; (b.cols || []).forEach((c) => { const t = c.y + c.hy - b.y; if (t < 0.6 && t > top) top = t; }); const a = b.rot * DEG, s = 0.45; cush = SC.put('fn_cushion', b.x + Math.cos(a) * s + Math.sin(a) * 0.03, b.y + (top || 0.44) + 0.002, b.z - Math.sin(a) * s + Math.cos(a) * 0.03, b.rot);
  });
  let sat = null; function cushTick() { const s = pl.seat; if (s && s !== sat && cush && !cush.gone && Math.hypot(s.x - cush.x, s.z - cush.z) < 0.75 && Math.abs(s.y - cush.y) < 1.4) raspberry(cush); sat = s; }

  /* paper planes from the gallery rail */
  let planes = [];
  SC.type('fn_plane', { label: 'Paper plane', size: [0.2, 0.06, 0.28], colors: { main: '#f7f6f2' }, mass: 0.03, sound: 'paper', hit(r) { r.data.fly = 0; }, onGrab(r) { r.data.fly = 0; },
    build(g, w, h, d, S) { const m = S('main', { rough: 0.9, side: THREE.DoubleSide }), G = new THREE.BufferGeometry(), a = [0, h, d / 2], q = [[-w / 2, h, -d / 2], [-0.012, h, -d / 2], [0, 0, -d / 2], [0.012, h, -d / 2], [w / 2, h, -d / 2]], p = []; for (let i = 0; i < 4; i++) p.push(...a, ...q[i], ...q[i + 1]); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); G.computeVertexNormals(); g.add(new THREE.Mesh(G, m)); } });
  function planeTick(dt) {
    planes = planes.filter((r) => !r.gone); planes.forEach((r) => { const D = r.data, b = r.b; if (!D.fly || !b || r === SC.held) return; D.t += dt; if (D.t > 9) { D.fly = 0; return; } D.h += D.c * dt; const u = 3.2 + Math.sin(D.t * 1.7) * 0.5, sink = -0.62 + Math.sin(D.t * 1.7 + 1) * 0.45; b.wakeUp(); b.velocity.set(hx(D.h) * u, sink, hz(D.h) * u); q1.setFromEuler(new THREE.Euler(-sink * 0.28 - 0.05, D.h + PI, D.c * 0.7, 'YXZ')); b.quaternion.set(q1.x, q1.y, q1.z, q1.w); b.angularVelocity.set(0, 0, 0); });
  }
  SC.fill('F-CN', () => {
    const g = new THREE.Group(), o = new THREE.Group(), w = K.mat('#c79a62', { rough: 0.7, tex: 'wood' }), al = K.mat('#b9bec0', { rough: 0.3, metal: 0.7 }), bl = K.mat('#2f9ad6', { rough: 0.5 }), k = K.mat('#26282a', { rough: 0.8 });
    [[-0.18, -0.16], [0.18, -0.16], [0, 0.2]].forEach(([x, z]) => K.rod(g, [x, 0, z], [x * 0.2, 1.12, z * 0.2], 0.013, al, 8)); K.cyl(g, 0.04, 0.05, 0, 1.13, 0, k, { seg: 12 }); const t = new THREE.Group(); t.position.set(0, 1.2, 0); t.rotation.x = -0.12; K.box(t, 0.2, 0.016, 0.62, 0, 0, 0.02, w); [-1, 1].forEach((s) => K.box(t, 0.012, 0.05, 0.62, s * 0.1, 0, 0.02, w)); K.box(t, 0.18, 0.05, 0.04, 0, 0.016, -0.25, bl); K.box(t, 0.17, 0.05, 0.22, 0, -0.056, -0.12, K.mat('#f7f6f2', { rough: 0.9 })); g.add(t);
    K.sphere(g, 0.028, 0.15, 1.2, -0.2, K.mat(COL[0], { rough: 0.35 })); K.rod(g, [0.1, 1.2, -0.2], [0.15, 1.2, -0.2], 0.008, al, 6); o.add(K.bake(g)); const show = RE_plane(); show.position.set(0, 1.215, -0.05); show.rotation.x = -0.12; o.add(show); let ready = true;
    SC.fixture({ name: 'Paper plane launcher', x: 7.6, y: 3.6, z: -0.42, rot: 0, obj: o, room: P.byId['F-CN'], boxes: [[0.3, 1.3, 0.36, 0, 0, 0]], tip: 'E: launch a paper plane', use: () => { if (!ready) return; ready = false; SC.animate(0.12, (q) => { show.position.z = -0.05 + q * 0.3; }, () => { show.visible = false; show.position.z = -0.05; while (planes.length >= 10) SC.remove(planes.shift()); const h = PI + (rnd() - 0.5) * 0.5, r = spawn('fn_plane', 7.6, 3.6 + 1.42, 0.12, { rot: 0, data: { fly: 1, t: 0, h, c: (rnd() - 0.5) * 0.55 } }, [0, 0.4, 3.4]); if (r) planes.push(r); SC.after(0.6, () => { show.visible = true; ready = true; SC.sound('paper', { at: [7.6, 4.8, -0.4], vol: 0.4 }); }); }); SC.sound('swish', { at: [7.6, 4.8, -0.4], vol: 0.7 }); } });
  }, 6);
  function RE_plane() { const c = window.RE.catalog.fn_plane; return window.RE.buildItem({ id: 'x', type: 'fn_plane', size: Object.assign({}, c.size), colors: Object.assign({}, c.colors), props: {} }); }

  /* the button nobody should press */
  let turn = 0;
  function surprise(room) {
    const x = pl.pos.x, y = pl.pos.y, z = pl.pos.z, n = turn++ % 3; SC.sound('bell', { vol: 0.8 }); SC.say(['I told you not to press it!', 'Again? All right then.', 'You are not good with signs.'][n]);
    for (let i = 0; i < 5; i++) SC.after(0.15 + i * 0.35, () => { confetti(pl.pos.x + (rnd() - 0.5) * 2, pl.pos.y + 2.2, pl.pos.z + (rnd() - 0.5) * 1.6, 44, { r: 1.6, v: 1.3, up: 0.6, t: 5 }); SC.sound('cork', { vol: 0.35 }); });
    if (n !== 1) for (let i = 0; i < 12; i++) SC.after(0.3 + i * 0.14, () => { const px = clamp(x + (rnd() - 0.5) * 4.4, room.x0 + 0.4, room.x1 - 0.4), pz = clamp(z + (rnd() - 0.5) * 2.2, room.z0 + 0.4, room.z1 - 0.4); balloon(px, y + 0.15, pz, 0.85 + rnd() * 0.3, [0, 0.4, 0], i % COL.length); });
    if (n === 1) for (let i = 0; i < 30; i++) SC.after(0.4 + i * 0.08, () => ball(clamp(x + (rnd() - 0.5) * 3.6, room.x0 + 0.3, room.x1 - 0.3), y + 2.3, clamp(z + (rnd() - 0.5) * 2, room.z0 + 0.3, room.z1 - 0.3), [0, -0.5, 0]));
    if (n === 2 && !SC.reduced) { const t0 = room.tint; [[1, 0.45, 0.45], [0.45, 1, 0.5], [0.5, 0.6, 1.2], [1.1, 0.9, 0.3], [1, 0.45, 1]].concat([null]).forEach((c, i) => SC.after(0.3 + i * 0.7, () => { room.tint = c || t0; SC.relight(room); })); } // slow coloured light, no flashing
    SC.after(1.2, () => SC.sound('cheer', { vol: 0.5 }));
  }
  SC.fill('B-CS', (R, room) => {
    const g = new THREE.Group(), o = new THREE.Group(), ye = K.mat('#f0c419', { rough: 0.5 }), k = K.mat('#26282a', { rough: 0.6 });
    K.box(g, 0.26, 0.26, 0.07, 0, -0.13, 0.035, ye); K.cyl(g, 0.088, 0.02, 0, 0, 0.078, k, { axis: 'z', seg: 24 });
    K.decal(g, 0.42, 0.13, 0, 0.24, 0.006, 'fn_dont', (c, W, H) => { c.fillStyle = '#f4f1ea'; c.fillRect(0, 0, W, H); c.strokeStyle = '#c8322b'; c.lineWidth = H * 0.07; c.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H * 0.88); c.fillStyle = '#c8322b'; c.font = 'bold ' + H * 0.46 + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Ne pritiskaj', W / 2, H * 0.53); }, { px: 512 }); o.add(K.bake(g));
    const b = K.cyl(o, 0.07, 0.05, 0, 0, 0.108, K.mat('#d8221c', { rough: 0.3, emissive: '#d8221c', glow: 0.25 }), { axis: 'z', seg: 24, r2: 0.062 }); let busy = false;
    R.fixture({ name: 'Big red button', x: 17.2, y: 1.25, z: R.d, rot: 180, obj: o, boxes: [[0.26, 0.26, 0.12, 0, -0.13, 0.06]], pick: [0.34, 0.42, 0.14, 0, -0.14, 0.07], tip: 'Do not press', use: () => { if (busy) return; busy = true; SC.sound('click', { vol: 0.8 }); SC.animate(0.1, (q) => { b.position.z = 0.108 - 0.022 * q; }, () => SC.animate(0.25, (q) => { b.position.z = 0.086 + 0.022 * q; })); surprise(room); SC.after(5, () => { busy = false; }); } });
  }, 6);

  /* ======================= keys and clock ======================= */
  SC.on('ready', () => { // main.js clears the key map while loading, so the keys are set here
    Object.assign(SC.keyMap, { KeyL: (d) => { if (!d) return; if (!tm) torchMake(); torch = !torch; SC.sound('switch', { vol: 0.5 }); }, KeyG: keyG, KeyR: keyR, KeyV: (d) => { if (d !== slowKey) SC.sound('whoosh', { vol: 0.25 }); slowKey = d; }, KeyT: keyT, KeyB: keyB });
    const step0 = SC.step; SC.step = (dt) => step0(dt * slowStep(dt));
    const press0 = SC.press; SC.press = () => { if (gad && !SC.held) { const a = SC.pick(), r = a && a.ref; if (!r || !(SC.canGrab(r) || r.use || (r.def && r.def.use))) { if (gad === 1) shoot(); else grabFar(); return; } } press0(); };
    addEventListener('blur', () => { slowKey = firing = false; if (blow) keyB(false); });
    pl.hooks.push(ride);
    SC.tick((dt) => { smooth(dt); vehTick(dt); pullTick(dt); balloonTick(dt); planeTick(dt); dominoTick(); flowTick(dt); ballTick(); confTick(dt); tgtTick(dt); cushTick(); handTick(dt); torchTick(dt); });
  });
  SC.fnDebug = { balls: () => balls, balloons: () => balloons, planes: () => planes, dominos, tower, disturbed, riding: () => riding, target: () => tgt, cushion: () => cush, slow: () => slow, confetti: () => conf, switchSpot };
})();
