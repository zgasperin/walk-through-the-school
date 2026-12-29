/* The two lecture rooms: F-AMF (amphitheatre with a working stage) and G-289 (lecture room). */
(function () {
  const SC = window.SC, K = SC.K, PI = Math.PI, DEG = PI / 180, clamp = SC.clamp, TAU = PI * 2;
  const has = (t) => !!window.RE.catalog[t];
  const pickOne = (l) => l[Math.floor(Math.random() * l.length)];
  const lerp = (a, b, k) => a + (b - a) * k;

  /* ---------- helpers: many colours in one mesh, canvas screens ---------- */
  const vcs = {};
  function vcMat(metal, sf) { // one material for everything coloured through its vertices; sf: it has surface patterns (sfU)
    const k = (metal ? 'm' : 'p') + (sf ? 's' : '');
    if (vcs[k]) return vcs[k];
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: metal ? 0.32 : 0.6, metalness: metal ? 0.65 : 0 });
    if (sf) m.userData.surf = 0; // the layer of each part is in sfU
    return (vcs[k] = SC.patch(m));
  }
  let boardM = null;
  function boards() {
    if (!boardM) { boardM = new THREE.MeshStandardMaterial({ color: new THREE.Color('#96643a').convertSRGBToLinear(), roughness: 0.45 }); boardM.userData.surf = window.RE.surf.index.wood; SC.patch(boardM); }
    return boardM;
  }
  // boards run along the front of the stage (u = x), like the lid of the trapdoor
  function boardsUV(group) {
    group.children.forEach((m) => { const p = m.geometry.attributes.position, a = new Float32Array(p.count * 3), T = window.RE.surf.tile[m.material.userData.surf]; for (let i = 0; i < p.count; i++) a.set([p.getX(i) / T, p.getZ(i) / T, m.material.userData.surf], i * 3); m.geometry.setAttribute('sfU', new THREE.BufferAttribute(a, 3)); });
  }
  function curtainMat() {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
    if (SC.tx && window.RE.surf) m.userData.surf = window.RE.surf.index.cloth;
    return SC.patch(m);
  }
  // sfU for a curtain sheet that is shown w by h metres (the geometry is 1 wide). Returns the geometry, a copy unless own
  function drape(g, m, w, h, own) {
    const q = own ? g : g.clone(), uv = g.attributes.uv, l = m.userData.surf, T = window.RE.surf.tile[l], a = new Float32Array(uv.count * 3); // heavy cloth: drawn out downwards, so the weave does not flicker
    for (let i = 0; i < uv.count; i++) a.set([uv.getY(i) * h / (T * 6), uv.getX(i) * w / (T * 2), l], i * 3);
    q.setAttribute('sfU', new THREE.BufferAttribute(a, 3)); return q;
  }
  // Merge a drawn group into one mesh with vertex colours (a second one for metal). Textured, see-through and glowing parts stay as they are.
  function fuse(g, one) {
    const b = K.bake(g), out = new THREE.Group(), sets = [[], []];
    b.children.slice().forEach((m) => {
      const t = m.material;
      if (!t.isMeshStandardMaterial || t.map || t.transparent || t.vertexColors || t.emissive.getHex() || m.isInstancedMesh) out.add(m); else sets[!one && t.metalness > 0.4 ? 1 : 0].push(m);
    });
    sets.forEach((l, k) => {
      if (!l.length) return; let nv = 0, ni = 0; l.forEach((m) => { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; });
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0;
      l.forEach((m) => { const q = m.geometry, n = q.attributes.position.count, c = m.material.color; P.set(q.attributes.position.array, v * 3); N.set(q.attributes.normal.array, v * 3); for (let j = 0; j < n; j++) { C[(v + j) * 3] = c.r; C[(v + j) * 3 + 1] = c.g; C[(v + j) * 3 + 2] = c.b; } for (let j = 0; j < q.index.count; j++) I[i + j] = q.index.array[j] + v; v += n; i += q.index.count; });
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.BufferAttribute(N, 3)); q.setAttribute('color', new THREE.BufferAttribute(C, 3)); q.setIndex(new THREE.BufferAttribute(I, 1));
      const sf = l.some((m) => m.geometry.attributes.sfU);
      if (sf) { const S = new Float32Array(nv * 3); let o = 0; l.forEach((m) => { const a = m.geometry.attributes, n = a.position.count; if (a.sfU) S.set(a.sfU.array, o * 3); else for (let j = o; j < o + n; j++) S[j * 3 + 2] = -1; o += n; }); q.setAttribute('sfU', new THREE.BufferAttribute(S, 3)); }
      const me = new THREE.Mesh(q, vcMat(k, sf)); me.userData.noBake = true; out.add(me);
    });
    return out;
  }
  // Collects still parts of fixtures of one room, so that they become one mesh. rot as for R.put
  function stills(R) { const all = new THREE.Group(); return { add(f, x, y, z, rot) { const g = new THREE.Group(); f(g); g.position.set(x, y, z); g.rotation.y = (rot || 0) * DEG; all.add(g); }, done() { all.updateMatrixWorld(true); R.add(fuse(all)); } }; }
  const make = (f, one) => { const g = new THREE.Group(); f(g); return fuse(g, one); };
  function canvasFace(w, h, px, py, glow) { // a panel facing +z whose picture can change
    const c = document.createElement('canvas'); c.width = px; c.height = py; const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    const m = glow ? new THREE.MeshBasicMaterial({ map: t }) : SC.patch(new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); mesh.userData.noBake = true;
    return { mesh, g: c.getContext('2d'), W: px, H: py, draw(f) { f(this.g, px, py); t.needsUpdate = true; } };
  }
  const text = (g, s, x, y, size, col, al, bold) => { g.fillStyle = col; g.font = (bold === false ? '' : 'bold ') + size + 'px Arial, sans-serif'; g.textAlign = al || 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const glowMat = (op, side) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: side || THREE.DoubleSide });
  // Light beam from a point to the corners of a rectangle facing +z
  function beam(from, x, y, z, w, h, op) {
    const c = [[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], p = [], k = [];
    for (let i = 0; i < 4; i++) { p.push(...from, ...c[i], ...c[(i + 1) % 4]); k.push(1, 1, 0.95, 0.12, 0.12, 0.12, 0.12, 0.12, 0.12); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3));
    const m = new THREE.Mesh(g, glowMat(op)); m.visible = false; return m;
  }
  const wakeBox = (x, y, z, w, h, d) => { SC.wakeNear({ x, y, z, size: { w, h, d } }); SC.looseThings.forEach((r) => { if (r.b && Math.abs(r.x - x) < w / 2 + 0.3 && Math.abs(r.z - z) < d / 2 + 0.3 && Math.abs(r.y - y) < h + 0.5) r.b.wakeUp(); }); };

  /* ---------- tip-up seats: one fixture for a whole room ---------- */
  // list: {x, y, z} = middle of the seat at the line behind its back; everybody looks north.
  function seats(R, list, o) {
    const n = list.length, g = new THREE.Group(), shell = o.shell.children[0], flap = o.flap.children[0], A = new THREE.InstancedMesh(shell.geometry, shell.material, n), B = new THREE.InstancedMesh(flap.geometry, flap.material, n);
    const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), ang = new Float32Array(n).fill(-1.38);
    const setFlap = (i, a) => { ang[i] = a; const s = list[i]; M.makeRotationY(PI).setPosition(s.x, s.y + o.hy, s.z - o.hz); M.multiply(M2.makeRotationX(a)); B.setMatrixAt(i, M); };
    list.forEach((s, i) => { M.makeRotationY(PI).setPosition(s.x, s.y, s.z); A.setMatrixAt(i, M); setFlap(i, -1.38); });
    [A, B].forEach((m) => { m.frustumCulled = false; g.add(m); });
    const near = (l) => { let b = 0, bd = 1e9; list.forEach((s, i) => { const d = Math.abs(s.x - l.x) + Math.abs(s.z - 0.2 - l.z) * 1.5 + Math.abs(s.y + 0.6 - l.y) * 0.6; if (d < bd) { bd = d; b = i; } }); return b; };
    const move = (i, to, s) => { const a = ang[i]; SC.animate(s || 0.3, (k) => { setFlap(i, lerp(a, to, k)); B.instanceMatrix.needsUpdate = true; }); };
    let taken = -1;
    const f = R.fixture({ name: 'Tip-up seat', x: 0, y: 0, z: 0, obj: g, boxes: o.boxes, tip: 'E: sit down', use: (q, hit) => {
      if (SC.player.seat || !hit || !hit.local) return; const i = near(hit.local), s = list[i]; if (theirs.has(i)) { SC.say('Somebody is sitting there'); return; } if (taken >= 0) move(taken, -1.38); taken = i; move(i, 0); SC.sound('wood', { at: [R.x0 + s.x, R.y0 + s.y + 0.5, R.z0 + s.z], vol: 0.3 });
      SC.sit(R.x0 + s.x, R.y0 + s.y + o.eye, R.z0 + s.z - 0.3, 0, { leave: () => { if (taken === i) taken = -1; move(i, -1.38, 0.45); SC.after(0.4, () => SC.sound('wood', { at: [R.x0 + s.x, R.y0 + s.y + 0.5, R.z0 + s.z], vol: 0.35 })); } });
    } });
    // invisible audience: seats flap up and down
    f.flap = (sec) => { let t = 0; const off = SC.tick((dt) => { t += dt; for (let i = 0; i < n; i++) if (i !== taken && !theirs.has(i)) setFlap(i, t >= sec ? -1.38 : -1.38 + 0.55 * Math.max(0, Math.sin(t * (9 + (i * 7) % 5) + i * 2.1)) * Math.min(1, (sec - t) * 2)); B.instanceMatrix.needsUpdate = true; if (t >= sec) off(); }); };
    // playing with friends: the seat under a friend who sits is down; no message is needed, their places are known
    const theirs = new Map(); // seat -> friend
    const seatAt = (p) => (p.sit ? list.findIndex((s) => Math.abs(R.x0 + s.x - p.pos.x) < 0.3 && Math.abs(R.z0 + s.z - 0.3 - p.pos.z) < 0.3 && Math.abs(R.y0 + s.y - p.pos.y) < 0.6) : -1);
    const friends = () => {
      const net = SC.net, now = new Map(); if ((!net || !net.players.size) && !theirs.size) return;
      if (net) net.players.forEach((p) => { const i = seatAt(p); if (i >= 0) now.set(i, p.id); });
      theirs.forEach((id, i) => { if (!now.has(i)) { theirs.delete(i); if (i !== taken) move(i, -1.38, 0.45); } });
      now.forEach((id, i) => { if (!theirs.has(i)) { theirs.set(i, id); if (i !== taken) move(i, 0); } });
    };
    SC.tick(friends);
    if (SC.friends && SC.friends.poses) SC.friends.poses.push((p) => { const i = seatAt(p); if (i < 0) return null; const s = list[i]; return { sit: true, seatY: R.y0 + s.y + o.hy + 0.02, x: R.x0 + s.x, z: R.z0 + s.z - 0.3, yaw: 0 }; });
    f.list = list; f.ang = ang; f.theirs = theirs; return f;
  }

  /* ---------- confetti and smoke ---------- */
  function confetti(R, floor) {
    const N = 240, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.035, 0.05), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), N), ps = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3(), cols = ['#e8433a', '#f5c518', '#3aa655', '#2f80d0', '#d65db1', '#ff8a1f', '#f4f4f4'].map((c) => new THREE.Color(c).convertSRGBToLinear());
    M.makeScale(0, 0, 0); for (let i = 0; i < N; i++) { ps.push({ t: 0 }); m.setMatrixAt(i, M); m.setColorAt(i, cols[i % 7]); } m.frustumCulled = false; m.visible = false; R.add(m); let next = 0;
    return {
      mesh: m, live: 0,
      burst(x, y, z, vx, vy, vz, n, spread) { for (let i = 0; i < n; i++) { const r = () => (Math.random() - 0.5) * 2 * spread, p = ps[next]; next = (next + 1) % N; Object.assign(p, { x, y, z, vx: vx * (0.6 + Math.random() * 0.6) + r(), vy: vy * (0.6 + Math.random() * 0.6) + r(), vz: vz * (0.6 + Math.random() * 0.6) + r(), a: Math.random() * 6, b: Math.random() * 6, w: 4 + Math.random() * 9, t: 14 + Math.random() * 10, rest: false }); } m.visible = true; this.live = 1; },
      step(dt) {
        if (!this.live) return; let any = 0;
        ps.forEach((p, i) => { if (p.t <= 0) return; p.t -= dt; any++; if (!p.rest) { const k = Math.exp(-2.6 * dt); p.vx *= k; p.vz *= k; p.vy = Math.max(-1.1, p.vy * k - 6 * dt); p.x = clamp(p.x + p.vx * dt + Math.sin(p.a) * 0.3 * dt, 0.03, R.w - 0.03); p.z = clamp(p.z + p.vz * dt, 0.03, R.d - 0.03); p.y = Math.min(R.h - 0.03, p.y + p.vy * dt); p.a += p.w * dt; p.b += p.w * 0.7 * dt; const f = floor(p.x, p.z) + 0.012; if (p.y <= f) { p.y = f; p.rest = true; p.a = -PI / 2; p.b = 0; } } else if (p.t > 0.4 && p.done) return; p.done = p.rest; const s = clamp(p.t / 0.4, 0, 1); if (p.t <= 0) M.makeScale(0, 0, 0); else M.compose(P.set(p.x, p.y + (i % 5) * 0.001, p.z), Q.setFromEuler(E.set(p.a, p.rest ? 0 : p.b, p.rest ? i : 0)), S.set(s, s, s)); m.setMatrixAt(i, M); });
        m.instanceMatrix.needsUpdate = true; this.live = any; if (!any) m.visible = false;
      },
    };
  }
  function smoke(R) {
    const N = 70, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), col = new Float32Array(N * 4), ps = Array.from({ length: N }, () => ({ t: 0 }));
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    const tex = K.canvasTex('st:puff', 64, 64, (g, W) => { const r = g.createRadialGradient(W / 2, W / 2, 2, W / 2, W / 2, W / 2); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.5, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, W, W); });
    const m = new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.1, map: tex, transparent: true, depthWrite: false, vertexColors: true })); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; R.add(m); let next = 0, blow = 0, due = 0;
    return {
      mesh: m, tint: [0.86, 0.88, 0.92], on(sec) { blow = sec; m.visible = true; }, get blowing() { return blow > 0; },
      step(dt, x, y, z) {
        if (!m.visible) return;
        if (blow > 0) { blow -= dt; due -= dt; if (due <= 0) { due = 0.075; const p = ps[next]; next = (next + 1) % N; Object.assign(p, { x, y, z, vx: 0.5 + Math.random() * 1.2, vy: 0.1 + Math.random() * 0.25, vz: 0.25 + Math.random() * 1.0, t: 6 + Math.random() * 3, l: 9 }); } }
        let any = blow > 0; ps.forEach((p, i) => { if (p.t > 0) { any = true; p.t -= dt; const k = Math.exp(-0.45 * dt); p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; } const a = Math.max(0, Math.min(1, (p.l - p.t || 0) * 1.5, p.t / 3.5)) * 0.34; col[i * 4] = this.tint[0]; col[i * 4 + 1] = this.tint[1]; col[i * 4 + 2] = this.tint[2]; col[i * 4 + 3] = p.t > 0 ? a : 0; });
        geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; if (!any) m.visible = false;
      },
    };
  }

  /* ---------- own things ---------- */
  const ball = (g, r, x, y, z, m, o) => { const e = new THREE.Mesh(K.geo('st:ball', () => new THREE.SphereGeometry(1, 9, 6)), m), s = (o && o.scale) || [1, 1, 1]; e.position.set(x, y, z); e.scale.set(r * s[0], r * s[1], r * s[2]); if (o && o.rot) e.rotation.set(...o.rot); g.add(e); return e; };
  const M = (c, r) => K.mat(c, { rough: r == null ? 0.6 : r });
  const type = (n, d) => { const b = d.build; d.build = (g, w, h, dd, S, p, it) => { const t = new THREE.Group(); b(t, w, h, dd, p, it); fuse(t, true).children.slice().forEach((m) => g.add(m)); }; SC.type(n, d); };
  const crownG = (g) => { const au = M('#e0b02c', 0.3); K.cyl(g, 0.098, 0.045, 0, 0.0225, 0, au, { seg: 16, open: true }); K.cyl(g, 0.09, 0.045, 0, 0.0225, 0, M('#8a2030'), { seg: 16 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = Math.sin(a) * 0.092, z = Math.cos(a) * 0.092; K.cyl(g, 0.026, 0.06, x, 0.075, z, au, { seg: 4, r2: 0.002 }); ball(g, 0.009, x, 0.108, z, M(['#c22b35', '#2f73c4', '#2c9a57'][i % 3], 0.2)); } };
  const topG = (g) => { const b = M('#1b1b20', 0.4); K.cyl(g, 0.15, 0.012, 0, 0.006, 0, b, { seg: 20 }); K.cyl(g, 0.088, 0.16, 0, 0.09, 0, b, { seg: 18, r2: 0.096 }); K.cyl(g, 0.0905, 0.03, 0, 0.03, 0, M('#a3202e'), { seg: 18 }); };
  type('st_crown', { label: 'Paper crown', size: [0.2, 0.12, 0.2], mass: 0.15, round: 'cyl', build: crownG, heldTip: 'E: put it on', useHeld: (r) => wear(r) });
  type('st_tophat', { label: 'Top hat', size: [0.3, 0.17, 0.3], mass: 0.25, round: 'cyl', build: topG, heldTip: 'E: put it on', useHeld: (r) => wear(r) });
  const squeak = (snd, f) => (r) => { SC.sound(snd, { at: [r.x, r.y, r.z], vol: 0.6, f: f * (0.9 + Math.random() * 0.3), len: 0.18 }); };
  type('st_bunny', { label: 'Toy rabbit', size: [0.16, 0.32, 0.14], mass: 0.25, bounce: 0.4, heldTip: 'E: squeeze', useHeld: squeak('note', 1300), hit: (r, v) => { if (v > 2) squeak('note', 1300)(r); }, build(g) { const w = M('#efeae2', 0.95), p = M('#e79aa8', 0.9), k = M('#26262a', 0.3); ball(g, 0.07, 0, 0.068, 0, w, { scale: [1, 0.97, 0.9] }); ball(g, 0.052, 0, 0.165, 0.01, w); [-1, 1].forEach((s) => { ball(g, 0.05, s * 0.024, 0.262, 0, w, { scale: [0.36, 1.12, 0.24], rot: [0, 0, -s * 0.14] }); ball(g, 0.036, s * 0.024, 0.262, 0.009, p, { scale: [0.3, 1.1, 0.14], rot: [0, 0, -s * 0.14] }); ball(g, 0.007, s * 0.02, 0.18, 0.056, k); ball(g, 0.024, s * 0.042, 0.024, 0.04, w, { scale: [0.9, 0.9, 1.3] }); ball(g, 0.02, s * 0.064, 0.1, 0.022, w); }); ball(g, 0.008, 0, 0.164, 0.062, p); } });
  type('st_chicken', { label: 'Rubber chicken', size: [0.16, 0.36, 0.12], mass: 0.3, bounce: 0.5, heldTip: 'E: squeeze', useHeld: squeak('whistle', 700), hit: (r, v) => { if (v > 2.5) squeak('whistle', 600)(r); }, build(g) { const y = M('#f2c93a', 0.45), r = M('#d23a2c', 0.45), o = M('#e8862a', 0.5); ball(g, 0.06, 0, 0.15, 0, y, { scale: [0.95, 1.25, 0.9] }); K.cyl(g, 0.026, 0.12, 0, 0.25, 0, y, { seg: 10, r2: 0.02 }); ball(g, 0.032, 0, 0.312, 0.004, y); K.cyl(g, 0.012, 0.045, 0, 0.308, 0.045, o, { seg: 6, r2: 0.001, axis: 'z' }); [0, 1, 2].forEach((i) => ball(g, 0.012, 0, 0.342 - i * 0.004, 0.014 - i * 0.014, r)); ball(g, 0.011, 0, 0.283, 0.034, r, { scale: [0.8, 1.5, 0.7] }); [-1, 1].forEach((s) => { ball(g, 0.006, s * 0.016, 0.322, 0.028, M('#1c1c1c', 0.2)); K.cyl(g, 0.008, 0.09, s * 0.026, 0.05, 0, o, { seg: 6 }); K.box(g, 0.034, 0.008, 0.05, s * 0.026, 0, 0.012, o); ball(g, 0.045, s * 0.06, 0.16, 0, y, { scale: [0.3, 1.1, 0.7] }); }); } });
  type('st_flowers', { label: 'Bunch of paper flowers', size: [0.18, 0.32, 0.18], mass: 0.12, build(g) { const s = M('#3f8a3c', 0.8); K.cyl(g, 0.018, 0.17, 0, 0.09, 0, M('#e6e1d4', 0.8), { seg: 8, r2: 0.05 }); [['#e24a3b', 0, 0], ['#f3c22e', 0.055, 0.02], ['#e77bb4', -0.05, 0.03], ['#4d86dd', 0.02, -0.055], ['#f5f1ea', -0.035, -0.045], ['#f28a2b', 0.03, 0.06]].forEach(([c, x, z], i) => { const y = 0.27 - (i ? 0.02 : 0); K.rod(g, [0, 0.1, 0], [x, y, z], 0.004, s, 5); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; ball(g, 0.015, x + Math.cos(a) * 0.017, y, z + Math.sin(a) * 0.017, M(c, 0.7), { scale: [1, 0.6, 1] }); } ball(g, 0.011, x, y + 0.006, z, M('#6a4a1c')); }); } });
  type('st_weight', { label: 'Weight', size: [0.09, 0.1, 0.09], round: 'cyl', props: { kg: 2 }, heldTip: 'E: put it down', useHeld(r, a) { if (!a || !a.point || !loadBridge || !loadBridge(r, a.point)) SC.drop(); }, build(g, w, h, d, p) { const c = M({ 1: '#c9a44a', 2: '#9aa0a6', 5: '#3c4046' }[p.kg] || '#888', 0.35), r = w / 2; K.cyl(g, r, h * 0.7, 0, h * 0.35, 0, c, { seg: 16 }); K.cyl(g, r * 0.42, h * 0.14, 0, h * 0.77, 0, c, { seg: 12 }); K.cyl(g, r * 0.6, h * 0.16, 0, h * 0.92, 0, c, { seg: 12 }); K.cyl(g, r * 1.01, h * 0.1, 0, h * 0.4, 0, M({ 1: '#3aa655', 2: '#2f80d0', 5: '#d23a2c' }[p.kg] || '#fff'), { seg: 16 }); } });
  type('st_exam', { label: 'Exam sheet', size: [0.21, 0.008, 0.297], mass: 0.05, heldTip: 'E: mark it', useHeld(r) { const m = r.data.mark || (r.data.mark = pickOne([[5, 'Excellent!'], [4, 'Very good.'], [3, 'Good, but where are the units?'], [2, 'Just passed.'], [1, 'Question 1 was "write your name".'], [5, 'Bonus point for the drawing of a cat.']])); SC.sound('chalk', { vol: 0.4 }); SC.say('Mark: ' + m[0] + '. ' + m[1], 3); }, build(g, w, h, d) { sheet(g, w, d, h * 0.6, 'st:exam', 180, 1, (x, W, H) => { x.fillStyle = '#f7f5ef'; x.fillRect(0, 0, W, H); text(x, 'EXAM', W / 2, H * 0.07, H * 0.055, '#222'); x.fillStyle = '#555'; for (let i = 0; i < 6; i++) { const y = H * (0.16 + i * 0.135); x.fillRect(W * 0.09, y, W * 0.05, 4); x.fillRect(W * 0.18, y, W * (0.5 + (i * 37 % 25) / 100), 3); x.strokeStyle = '#bbb'; for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(W * 0.18, y + k * H * 0.026); x.lineTo(W * 0.9, y + k * H * 0.026); x.stroke(); } } x.strokeStyle = '#444'; x.strokeRect(W * 0.62, H * 0.42, W * 0.26, H * 0.1); x.beginPath(); x.moveTo(W * 0.62, H * 0.52); x.lineTo(W * 0.88, H * 0.42); x.stroke(); }); } });

  let loadBridge = null;
  function sheet(g, w, d, y, key, px, op, draw) { const m = new THREE.Mesh(K.geo('plane', () => new THREE.PlaneGeometry(1, 1)), K.mat('#ffffff', { map: K.canvasTex(key, px, Math.round(px * d / w), draw), rough: 0.7, opacity: op, side: THREE.DoubleSide })); m.position.y = y; m.scale.set(w, d, 1); m.rotation.x = -PI / 2; g.add(m); } // printed on both sides

  /* transparencies for the overhead projector */
  const FOILS = [
    ['Gears', (g, W, H) => { const gear = (x, y, r, n, c, a) => { g.strokeStyle = c; g.lineWidth = W / 90; g.beginPath(); for (let i = 0; i <= n * 4; i++) { const q = a + i / (n * 4) * TAU, k = i % 4 < 2 ? r : r * 0.84; g.lineTo(x + Math.cos(q) * k, y + Math.sin(q) * k); } g.stroke(); g.beginPath(); g.arc(x, y, r * 0.22, 0, TAU); g.stroke(); }; gear(W * 0.33, H * 0.5, W * 0.2, 16, '#1f3f8f', 0); gear(W * 0.655, H * 0.5, W * 0.12, 9, '#b3261e', 0.2); text(g, 'z1 = 16', W * 0.33, H * 0.87, H * 0.07, '#1f3f8f'); text(g, 'z2 = 9', W * 0.67, H * 0.87, H * 0.07, '#b3261e'); text(g, 'i = z2 / z1', W / 2, H * 0.1, H * 0.09, '#222'); }],
    ['Circuit', (g, W, H) => { g.strokeStyle = '#1f3f8f'; g.lineWidth = W / 100; g.strokeRect(W * 0.2, H * 0.3, W * 0.6, H * 0.45); g.clearRect(W * 0.38, H * 0.24, W * 0.24, H * 0.12); g.fillStyle = '#fffdf4'; if (!g._foil) g.fillRect(W * 0.38, H * 0.24, W * 0.24, H * 0.12); g.strokeRect(W * 0.38, H * 0.25, W * 0.24, H * 0.1); g.fillRect(W * 0.17, H * 0.49, W * 0.06, H * 0.05); g.strokeStyle = '#b3261e'; g.beginPath(); g.moveTo(W * 0.13, H * 0.49); g.lineTo(W * 0.27, H * 0.49); g.moveTo(W * 0.165, H * 0.54); g.lineTo(W * 0.235, H * 0.54); g.stroke(); text(g, 'R', W * 0.5, H * 0.3, H * 0.08, '#222'); text(g, 'U = R · I', W / 2, H * 0.53, H * 0.12, '#222'); text(g, 'Ohm\u2019s law', W / 2, H * 0.1, H * 0.08, '#222'); }],
    ['Mountains', (g, W, H) => { const l = (c, p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y]) => g.lineTo(x * W, y * H)); g.fill(); }; l('#8fb4d8', [[0, 0.8], [0.2, 0.42], [0.34, 0.6], [0.52, 0.2], [0.7, 0.55], [0.82, 0.4], [1, 0.75], [1, 0.8]]); l('#ffffff', [[0.52, 0.2], [0.46, 0.33], [0.51, 0.3], [0.55, 0.36], [0.587, 0.33]]); l('#5b9a4c', [[0, 0.8], [0.3, 0.7], [0.6, 0.78], [1, 0.68], [1, 1], [0, 1]]); g.fillStyle = '#f3b422'; g.beginPath(); g.arc(W * 0.84, H * 0.18, W * 0.05, 0, TAU); g.fill(); text(g, 'Excursion on Friday!', W / 2, H * 0.9, H * 0.08, '#fff'); }],
    ['Cat', (g, W, H) => { g.fillStyle = '#d98324'; g.beginPath(); g.ellipse(W * 0.5, H * 0.66, W * 0.2, H * 0.2, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(W * 0.5, H * 0.4, W * 0.13, 0, TAU); g.fill(); [[-1], [1]].forEach(([s]) => { g.beginPath(); g.moveTo(W * (0.5 + s * 0.12), H * 0.36); g.lineTo(W * (0.5 + s * 0.115), H * 0.17); g.lineTo(W * (0.5 + s * 0.03), H * 0.26); g.fill(); g.fillStyle = '#222'; g.beginPath(); g.arc(W * (0.5 + s * 0.05), H * 0.39, W * 0.014, 0, TAU); g.fill(); g.fillStyle = '#d98324'; }); g.strokeStyle = '#222'; g.lineWidth = W / 160; for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(W * 0.58, H * (0.44 + i * 0.015)); g.lineTo(W * 0.7, H * (0.43 + i * 0.035)); g.moveTo(W * 0.42, H * (0.44 + i * 0.015)); g.lineTo(W * 0.3, H * (0.43 + i * 0.035)); g.stroke(); } text(g, 'Fig. 1: cat', W / 2, H * 0.93, H * 0.08, '#222'); }],
  ];
  type('st_foil', { label: 'Transparency', size: [0.28, 0.008, 0.22], mass: 0.04, props: { n: 0 }, build(g, w, h, d, p) { sheet(g, w, d, h * 0.6, 'st:foil' + p.n, 160, 0.999, (x, W, H) => { x.fillStyle = 'rgba(215,230,242,.4)'; x.fillRect(0, 0, W, H); x._foil = true; FOILS[p.n][1](x, W, H); x.strokeStyle = '#555'; x.lineWidth = 2; x.strokeRect(1, 1, W - 2, H - 2); }); } });

  /* laser pointer: a red dot wherever you look */
  let laser = null;
  function laserInit() {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2a1c })), halo = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })), line = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })), g = new THREE.Group(); g.add(dot, halo, line); SC.scene.add(g);
    const a = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    return { g, on(rec) { if (this.off) { this.stop(); return; } g.visible = true; this.rec = rec; this.off = SC.tick(() => { if (SC.held !== rec) { this.stop(); return; } const p = SC.pick(28), q = p ? p.point : a.set(0, 0, -28).applyMatrix4(SC.camera.matrixWorld), L = q.distanceTo(SC.camera.position), s = 0.006 + L * 0.0016; this.at = p; d.set(0, 0, -1).applyQuaternion(SC.camera.quaternion); dot.position.copy(q).addScaledVector(d, -0.01); halo.position.copy(dot.position); dot.scale.setScalar(s); halo.scale.setScalar(s * 2.6); line.position.set(rec.x, rec.y + 0.012, rec.z); d.copy(dot.position).sub(line.position); const n = d.length(); line.quaternion.setFromUnitVectors(up, d.normalize()); line.scale.set(0.0016, n, 0.0016); }); }, stop() { if (this.off) this.off(); this.off = null; g.visible = false; } };
  }
  type('st_laser', { label: 'Laser pointer', size: [0.022, 0.024, 0.15], mass: 0.08, heldTip: 'E: light on or off', useHeld(r) { laser = laser || laserInit(); SC.sound('switch', { vol: 0.4 }); laser.on(r); }, build(g) { K.cyl(g, 0.011, 0.13, 0, 0.012, 0.005, M('#23262b', 0.3), { axis: 'z', seg: 12 }); K.cyl(g, 0.0114, 0.02, 0, 0.012, -0.064, M('#c4c8cc', 0.3), { axis: 'z', seg: 12 }); K.box(g, 0.006, 0.003, 0.014, 0, 0.022, 0.0, M('#d23a2c')); } });

  /* ---------- dressing up ---------- */
  const WEAR = { cap: 'head', scarf: 'neck', st_crown: 'head', st_tophat: 'head' }, worn = {}; let wearDirty = true;
  function wear(rec) {
    const slot = WEAR[rec.type]; if (!slot) return; if (worn[slot]) takeOff(slot);
    const v = (worn[slot] = { type: rec.type, name: rec.name, size: [rec.size.w, rec.size.h, rec.size.d], colors: rec.it.colors, props: rec.it.props, view: new THREE.Group() }), col = Object.values(rec.it.colors || {})[0] || '#c33b32';
    SC.remove(rec); v.col = /^#/.test(col) ? col : '#c33b32';
    const g = new THREE.Group(); // what you see of it at the edge of your view
    if (v.type === 'st_tophat') { K.torus(g, 0.15, 0.026, 0, 0.158, -0.05, M('#1b1b20', 0.4), { rot: [PI / 2, 0, 0] }); } else if (v.type === 'st_crown') { for (let i = -3; i < 4; i++) { const a = i * 0.34; K.box(g, 0.055, 0.05, 0.004, Math.sin(a) * 0.17, 0.133, -Math.cos(a) * 0.19, M('#e0b02c', 0.3), { rot: [0, -a, 0] }); } } else if (v.type === 'cap') { K.cyl(g, 0.13, 0.008, 0, 0.142, -0.12, M(v.col), { seg: 20, rot: [0.12, 0, 0] }); } else K.torus(g, 0.17, 0.035, 0, -0.2, -0.05, M(v.col, 0.95), { rot: [PI / 2 - 0.25, 0, 0] });
    v.view.add(fuse(g, true)); v.view.traverse((m) => { m.frustumCulled = false; }); if (!SC.camera.parent) SC.scene.add(SC.camera); SC.camera.add(v.view); wearDirty = true;
    SC.sound('swish', { vol: 0.4 }); SC.say('You put on: ' + v.name + '. Look in the mirror.', 2.5);
  }
  function takeOff(slot) { // back into your hand, or in front of your feet
    const v = worn[slot]; if (!v) return null; delete worn[slot]; SC.camera.remove(v.view); wearDirty = true; const p = SC.player.pos, y = SC.player.yaw, r = SC.spawn(v.type, p.x - Math.sin(y) * 0.5, p.y + 1.1, p.z - Math.cos(y) * 0.5, { colors: v.colors, props: v.props, size: v.size, name: v.name }); if (r && !SC.held) SC.grab(r); SC.sound('swish', { vol: 0.4 }); return r;
  }
  function person(g, W, H, dx, near) { // the reflection: a simple figure, never a real face
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#cdd8dd'); gr.addColorStop(1, '#9fb0b8'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = '#7f5534'; g.fillRect(0, H * 0.86, W, H * 0.14); g.fillStyle = 'rgba(163,32,46,.75)'; g.fillRect(W * 0.02, 0, W * 0.12, H * 0.86); g.fillRect(W * 0.86, 0, W * 0.12, H * 0.86);
    const s = H / 448 * near, x = W / 2 + dx * W, y = H * 0.33, q = (c, f) => { g.fillStyle = c; g.beginPath(); f(); g.fill(); };
    q('#3d4757', () => { g.rect(x - 34 * s, y + 175 * s, 29 * s, 190 * s); g.rect(x + 5 * s, y + 175 * s, 29 * s, 190 * s); }); q('#e07a1c', () => { g.ellipse(x, y + 118 * s, 52 * s, 82 * s, 0, 0, TAU); }); q('#c96a14', () => { g.ellipse(x - 56 * s, y + 118 * s, 15 * s, 66 * s, 0.12, 0, TAU); g.ellipse(x + 56 * s, y + 118 * s, 15 * s, 66 * s, -0.12, 0, TAU); });
    q('#e8bd97', () => { g.rect(x - 12 * s, y + 24 * s, 24 * s, 26 * s); g.ellipse(x, y, 31 * s, 38 * s, 0, 0, TAU); }); q('#5a3a22', () => { g.ellipse(x, y - 17 * s, 33 * s, 25 * s, 0, PI, TAU); }); q('#2a2a2e', () => { g.arc(x - 11 * s, y + 1 * s, 3 * s, 0, TAU); g.arc(x + 11 * s, y + 1 * s, 3 * s, 0, TAU); }); g.strokeStyle = '#a3543c'; g.lineWidth = 3 * s; g.beginPath(); g.arc(x, y + 9 * s, 12 * s, 0.3, PI - 0.3); g.stroke();
    const h = worn.head, n = worn.neck;
    if (n) { q(n.col, () => { g.ellipse(x, y + 42 * s, 34 * s, 13 * s, 0, 0, TAU); g.rect(x + 10 * s, y + 44 * s, 18 * s, 78 * s); }); }
    if (h && h.type === 'st_tophat') { q('#1b1b20', () => { g.rect(x - 32 * s, y - 88 * s, 64 * s, 66 * s); g.ellipse(x, y - 22 * s, 52 * s, 8 * s, 0, 0, TAU); }); q('#a3202e', () => g.rect(x - 32 * s, y - 39 * s, 64 * s, 12 * s)); }
    if (h && h.type === 'st_crown') q('#e0b02c', () => { g.moveTo(x - 33 * s, y - 20 * s); [[-36, -62], [-22, -42], [-12, -68], [0, -44], [12, -68], [22, -42], [36, -62], [33, -20]].forEach(([a, b]) => g.lineTo(x + a * s, y + b * s)); });
    if (h && h.type === 'cap') q(h.col, () => { g.ellipse(x, y - 18 * s, 34 * s, 27 * s, 0, PI, TAU); g.ellipse(x, y - 17 * s, 40 * s, 7 * s, 0, 0, TAU); });
    g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.moveTo(W * 0.15, 0); g.lineTo(W * 0.4, 0); g.lineTo(W * 0.1, H); g.lineTo(-W * 0.15, H); g.fill();
  }

  /* ---------- pictures on the big screen ---------- */
  const SLIDES = [
    (g, W, H) => { const r = g.createLinearGradient(0, 0, W, H); r.addColorStop(0, '#1f4f8a'); r.addColorStop(1, '#0f2747'); g.fillStyle = r; g.fillRect(0, 0, W, H); g.fillStyle = '#e07a1c'; g.fillRect(0, H * 0.72, W, 8); text(g, 'Dobrodošli!', W / 2, H * 0.36, 66, '#fff'); text(g, 'Welcome to the amphitheatre', W / 2, H * 0.57, 28, '#cfe0f5', null, false); text(g, 'Please turn your phone off. Robots too.', W / 2, H * 0.86, 20, '#fff', null, false); },
    (g, W, H) => { g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, W, H); text(g, 'How a gear train works', 24, 34, 30, '#1f3f6a', 'left'); g.save(); g.translate(0, 24); FOILS[0][1](g, W, H * 0.94); g.restore(); },
    (g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); text(g, 'Coffee in the staff room and results', 24, 34, 26, '#222', 'left'); g.strokeStyle = '#444'; g.lineWidth = 3; g.beginPath(); g.moveTo(60, 62); g.lineTo(60, H - 44); g.lineTo(W - 30, H - 44); g.stroke(); [40, 66, 95, 120, 158, 60].forEach((v, i) => { g.fillStyle = i === 5 ? '#c33b32' : '#2f80bd'; g.fillRect(86 + i * 68, H - 46 - v, 44, v); text(g, String(i), 108 + i * 68, H - 24, 17, '#333'); }); text(g, 'cups per day', W - 86, H - 8, 13, '#666', null, false); text(g, 'too much', 448, H - 122, 16, '#c33b32'); },
    (g, W, H) => { g.fillStyle = '#12203a'; g.fillRect(0, 0, W, H); const c = [['#f3d9a0', 9], ['#e8a24a', 13], ['#4f93e0', 14], ['#d1572e', 11], ['#d8b48a', 32], ['#e6cf94', 27], ['#8fd4dd', 20], ['#3e62cf', 19]]; g.fillStyle = '#ffce3a'; g.beginPath(); g.arc(-26, H / 2, 70, 0, TAU); g.fill(); let x = 62; c.forEach(([q, r], i) => { x += r + 9; g.fillStyle = q; g.beginPath(); g.arc(x, H / 2, r, 0, TAU); g.fill(); if (i === 5) { g.strokeStyle = '#cbb98a'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, H / 2, 41, 10, -0.3, 0, TAU); g.stroke(); x += 8; } x += r + 9; }); text(g, 'The solar system (sizes not to scale)', W / 2, 36, 25, '#fff'); },
    (g, W, H) => { g.fillStyle = '#e07a1c'; g.fillRect(0, 0, W, H); text(g, 'Questions?', W / 2, H * 0.36, 70, '#fff'); text(g, 'Vprašanja?', W / 2, H * 0.62, 40, '#ffe2c4'); text(g, 'If nobody asks, there will be an exam.', W / 2, H * 0.86, 19, '#fff', null, false); },
  ];
  const FILM = 38;
  function robot(g, x, y, s, t, walk) { // the hero of the film
    const st = walk ? Math.sin(t * 9) : 0; g.save(); g.translate(x, y + Math.abs(st) * -3 * s); g.scale(s, s); g.fillStyle = '#59636e'; g.fillRect(-13, -16 + Math.max(0, st) * -5, 9, 16); g.fillRect(4, -16 + Math.max(0, -st) * -5, 9, 16); g.fillStyle = '#d9dde0'; g.fillRect(-19, -52, 38, 38); g.fillStyle = '#e07a1c'; g.fillRect(-12, -44, 24, 14); g.fillStyle = '#2f80bd'; g.fillRect(-8, -26, 6, 6); g.fillStyle = '#3aa655'; g.fillRect(2, -26, 6, 6); g.fillStyle = '#c4c9cd'; g.fillRect(-15, -80, 30, 25); g.fillStyle = '#1d2a36'; g.fillRect(-11, -74, 22, 12); g.fillStyle = '#7ef0ff'; const bl = t % 3 < 0.12 ? 1 : 5; g.fillRect(-8, -70, 5, bl); g.fillRect(3, -70, 5, bl); g.strokeStyle = '#59636e'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -80); g.lineTo(0, -90); g.moveTo(-19, -46); g.lineTo(-30, -34 + st * 9); g.moveTo(19, -46); g.lineTo(30, walk === false ? -64 + Math.sin(t * 10) * 7 : -34 - st * 9); g.stroke(); g.fillStyle = '#e8433a'; g.beginPath(); g.arc(0, -92, 4, 0, TAU); g.fill(); g.restore();
  }
  function rocket(g, x, y, s, t, fire) { g.save(); g.translate(x, y); g.scale(s, s); if (fire) { g.fillStyle = '#ffb02e'; g.beginPath(); g.moveTo(-13, 0); g.lineTo(0, 44 + Math.sin(t * 40) * 12); g.lineTo(13, 0); g.fill(); g.fillStyle = '#fff2b0'; g.beginPath(); g.moveTo(-7, 0); g.lineTo(0, 22 + Math.sin(t * 47) * 6); g.lineTo(7, 0); g.fill(); } g.fillStyle = '#c33b32'; g.beginPath(); g.moveTo(-20, -30); g.lineTo(-36, 6); g.lineTo(-16, -4); g.moveTo(20, -30); g.lineTo(36, 6); g.lineTo(16, -4); g.fill(); g.fillStyle = '#f0efe9'; g.beginPath(); g.moveTo(-20, 0); g.quadraticCurveTo(-30, -70, 0, -118); g.quadraticCurveTo(30, -70, 20, 0); g.fill(); g.fillStyle = '#c33b32'; g.beginPath(); g.moveTo(-15, -90); g.quadraticCurveTo(-8, -108, 0, -118); g.quadraticCurveTo(8, -108, 15, -90); g.fill(); g.fillStyle = '#2f80bd'; g.beginPath(); g.arc(0, -58, 12, 0, TAU); g.fill(); if (fire) { g.fillStyle = '#d9dde0'; g.fillRect(-7, -66, 14, 13); g.fillStyle = '#7ef0ff'; g.fillRect(-4, -62, 3, 4); g.fillRect(2, -62, 3, 4); } g.restore(); }
  const stars = (g, W, H, off, n) => { g.fillStyle = '#fff'; for (let i = 0; i < n; i++) { const x = (i * 97.3 + 5) % W, y = (((i * 53.7 + off * (1 + i % 3)) % H) + H) % H; g.fillRect(x, y, 1 + i % 3 * 0.8, 1 + i % 3 * 0.8); } };
  function film(g, W, H, t) {
    if (t < 3) { g.fillStyle = '#d8d2c2'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(60,56,48,.28)'; g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, W, -PI / 2, -PI / 2 + (t % 1) * TAU); g.fill(); g.strokeStyle = '#2b2823'; g.lineWidth = 4; [92, 106].forEach((r) => { g.beginPath(); g.arc(W / 2, H / 2, r, 0, TAU); g.stroke(); }); g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke(); text(g, String(3 - Math.floor(t)), W / 2, H / 2 + 8, 130, '#2b2823'); return; }
    if (t < 6.5) { g.fillStyle = '#10142c'; g.fillRect(0, 0, W, H); stars(g, W, H, t * 6, 70); text(g, 'ROBOT IN RAKETA', W / 2, H * 0.42, 44, '#ffd23a'); text(g, 'a very short film', W / 2, H * 0.6, 22, '#cfd6ee', null, false); return; }
    if (t < 19) { // hills, the robot finds a rocket and flies away
      const u = t - 6.5, up = Math.max(0, u - 8.5), ly = H * 0.83 - up * up * 22, sh = up > 0 ? Math.sin(t * 60) * 2 : 0; g.save(); g.translate(sh, 0); g.fillStyle = '#9ed3ef'; g.fillRect(-4, 0, W + 8, H); g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(W * 0.14, H * 0.2, 27, 0, TAU); g.fill(); g.fillStyle = '#fff'; [[0.35, 0.18], [0.7, 0.28], [0.95, 0.14]].forEach(([a, b]) => { const x = ((a * W + t * 7) % (W + 120)) - 60; [[0, 0, 17], [18, 5, 14], [-18, 5, 13]].forEach(([p, q, r]) => { g.beginPath(); g.arc(x + p, b * H + q, r, 0, TAU); g.fill(); }); }); g.fillStyle = '#7ab85c'; g.beginPath(); g.moveTo(-5, H); for (let x = -5; x <= W + 10; x += 16) g.lineTo(x, H * 0.7 + Math.sin(x * 0.014) * 22); g.lineTo(W + 10, H); g.fill(); g.fillStyle = '#5c9c43'; g.fillRect(-5, H * 0.83, W + 10, H); [[60, 0], [150, 1], [260, 2], [330, 0]].forEach(([x, c]) => { g.fillStyle = ['#e8433a', '#fff', '#d65db1'][c]; g.beginPath(); g.arc(x, H * 0.9 + c * 6, 5, 0, TAU); g.fill(); });
      if (up > 0) { g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(W * 0.76 + (i - 4) * 14 * Math.min(2.5, up + 0.4), H * 0.86, 13 + up * 4 + i % 3 * 4, 0, TAU); g.fill(); } } rocket(g, W * 0.76, ly, 1.05, t, up > 0);
      if (u < 6) robot(g, -30 + u / 6 * W * 0.62, H * 0.88, 1, t, true); else if (u < 7.4) { robot(g, -30 + W * 0.62, H * 0.88, 1, t, false); text(g, '!', W * 0.56, H * 0.42, 42, '#c33b32'); } g.restore(); return;
    }
    if (t < 27) { const u = t - 19; g.fillStyle = '#0d1026'; g.fillRect(0, 0, W, H); stars(g, W, H, t * 60, 90); g.fillStyle = '#d98a4e'; g.beginPath(); g.arc(W * 0.18, (u * 42) - 40, 34, 0, TAU); g.fill(); g.strokeStyle = '#ecd2a4'; g.lineWidth = 5; g.beginPath(); g.ellipse(W * 0.18, (u * 42) - 40, 54, 12, -0.25, 0, TAU); g.stroke(); g.fillStyle = '#5aa0e6'; g.beginPath(); g.arc(W * 0.85, (u * 66) - 170, 22, 0, TAU); g.fill(); if (u > 3) { g.fillStyle = '#e6e2cf'; g.beginPath(); g.arc(W * 0.5, -150 + (u - 3) * 26, 130, 0, TAU); g.fill(); } g.save(); g.translate(W / 2 + Math.sin(t * 2) * 22, H * 0.86); g.rotate(Math.sin(t * 2 + 1) * 0.12); rocket(g, 0, 0, 1.05, t, true); g.restore(); return; }
    if (t < 34) { g.fillStyle = '#0d1026'; g.fillRect(0, 0, W, H); stars(g, W, H * 0.7, 0, 70); g.fillStyle = '#4f93e0'; g.beginPath(); g.arc(W * 0.84, H * 0.22, 26, 0, TAU); g.fill(); g.fillStyle = '#6fbf5a'; g.beginPath(); g.arc(W * 0.83, H * 0.2, 11, 0, TAU); g.fill(); g.fillStyle = '#d6d2bf'; g.beginPath(); g.ellipse(W / 2, H * 1.2, W * 0.75, H * 0.48, 0, 0, TAU); g.fill(); g.fillStyle = '#bdb8a3'; [[90, 0.88, 22], [300, 0.93, 28], [430, 0.87, 18]].forEach(([x, y, r]) => { g.beginPath(); g.ellipse(x, H * y, r, r * 0.35, 0, 0, TAU); g.fill(); }); rocket(g, W * 0.18, H * 0.83, 0.85, t, false); robot(g, W * 0.48 + Math.sin(t * 3) * 26, H * 0.84 - Math.abs(Math.sin(t * 4.5)) * 26, 1, t, false); const b = Math.abs(Math.cos(t * 4.5)) * 16; g.fillStyle = '#7ccf6a'; g.beginPath(); g.ellipse(W * 0.72, H * 0.76 - b, 17, 22, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(W * 0.72, H * 0.73 - b, 8, 0, TAU); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(W * 0.72 - 2, H * 0.73 - b, 4, 0, TAU); g.fill(); text(g, '♪', W * 0.6 + Math.sin(t * 5) * 8, H * 0.4, 34, '#ffd23a'); text(g, '♫', W * 0.36, H * 0.34 + Math.sin(t * 6) * 8, 30, '#ff9ad0'); return; }
    g.fillStyle = '#10142c'; g.fillRect(0, 0, W, H); stars(g, W, H, t * 6, 70); text(g, 'KONEC', W / 2, H * 0.44, 72, '#ffd23a'); text(g, 'no robots were harmed', W / 2, H * 0.66, 20, '#cfd6ee', null, false);
  }

  /* ================================ AMPHITHEATRE ================================ */
  const ST = 0.48, SX = 9.2, SZ = 2.7, ROW0 = 3.6, PITCH = 0.76, RISE = 0.13, NR = 8, BACK = ROW0 + NR * PITCH, TOP = NR * RISE, AX0 = 4.3, AX1 = 5.3, EX = 9.45, VX = 7.9, VZ = ROW0 + 7 * PITCH; // stage, rows, aisle, vestibule at the south door
  const TRAP = [4.05, 0.75, 5.15, 1.55], CURT = { x0: 1.3, x1: 7.9, z: 2.1 };
  SC.fill('F-AMF', (R, room) => {
    const at = (x, y, z) => [R.x0 + x, R.y0 + y, R.z0 + z], pl = SC.player, seen = () => room.seen === 2;
    const floorAt = (x, z) => { if (x < SX && z < SZ) return x > TRAP[0] && x < TRAP[2] && z > TRAP[1] && z < TRAP[3] && trap.k > 0.5 ? 0.3 : ST; if (z >= BACK) return x < VX ? TOP : 0; const i = Math.floor((z - ROW0) / PITCH); if (i < 1 || x > EX || (i === 7 && x > VX)) return 0; return i * RISE; };
    /* floors */
    SC.subtract([0, 0, SX, SZ], [TRAP]).forEach((q) => R.platform(q[0], q[1], q[2], q[3], ST));
    R.platform(SX, 0.7, SX + 0.34, 2.0, ST / 2); R.platform(8.05, SZ, 9.05, SZ + 0.32, ST / 2);
    for (let i = 1; i < NR; i++) R.platform(0, ROW0 + i * PITCH, i === 7 ? VX : EX, ROW0 + (i + 1) * PITCH, i * RISE);
    R.platform(0, BACK, VX, R.d, TOP);
    /* everything that stands still */
    const carpet = M('#3b4048', 0.95), nose = M('#1f2226', 0.9), dark = M('#2a2422', 0.5), wood = M('#8a5a34', 0.5), wood2 = M('#6d4427', 0.5), gold = M('#b98a3a', 0.4), blk = M('#1b1c1f', 0.6), grey = M('#8d9296', 0.4), red = M('#8f1d2a', 0.9);
    const spots = [[2.5, 2.9], [4.6, 4.6], [6.7, 6.3]].map(([x, tx], i) => ({ i, x, y: 3.62, z: 4.75, hx: tx, hz: i === 1 ? 2.35 : 1.45, tx, tz: 1.45, c: 0 }));
    R.scene((g) => {
      const f = new THREE.Group(), box = (w, h, d, x, y, z, m, o) => K.box(f, w, h, d, x, y, z, m, o);
      for (let i = 1; i < NR; i++) { const x1 = i === 7 ? VX : EX, z0 = ROW0 + i * PITCH; box(x1, i * RISE, PITCH, x1 / 2, 0, z0 + PITCH / 2, carpet); box(x1, 0.03, 0.035, x1 / 2, i * RISE - 0.028, z0 + 0.012, nose); }
      box(VX, TOP, R.d - BACK - 0.004, VX / 2, 0, (BACK + R.d) / 2 - 0.002, carpet); box(VX, 0.03, 0.035, VX / 2, TOP - 0.028, BACK + 0.012, nose);
      // side walls towards the level aisle
      const wall = (x0, z0, x1, z1, h) => { box(x1 - x0, h, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, wood2); box(x1 - x0 + 0.03, 0.04, z1 - z0 + 0.03, (x0 + x1) / 2, h, (z0 + z1) / 2, dark); };
      for (let i = 3; i < 7; i++) wall(EX, ROW0 + i * PITCH, EX + 0.08, ROW0 + (i + 1) * PITCH + (i === 6 ? 0.08 : 0), i * RISE + 0.82);
      wall(VX + 0.05, VZ, EX, VZ + 0.08, 6 * RISE + 0.82); wall(VX - 0.03, VZ + 0.08, VX + 0.05, R.d - 0.02, TOP + 0.82);
      // stage front, steps, gold edge
      [[0, 8.05], [9.05, SX]].forEach(([a, b]) => box(b - a, ST - 0.03, 0.04, (a + b) / 2, 0, SZ - 0.03, wood2)); box(1, ST - 0.03, 0.04, 8.55, 0, SZ - 0.03, wood2); box(0.04, ST - 0.03, SZ, SX - 0.03, 0, SZ / 2, wood2); for (let i = 1; i < 12; i++) box(0.02, ST - 0.1, 0.01, i * SX / 12, 0.03, SZ - 0.005, dark);
      box(1, ST / 2, 0.32, 8.55, 0, SZ + 0.16, wood); box(1, 0.02, 0.03, 8.55, ST / 2 - 0.018, SZ + 0.315, dark); box(0.34, ST / 2, 1.3, SX + 0.17, 0, 1.35, wood); box(SX, 0.03, 0.05, SX / 2, ST - 0.028, SZ - 0.02, gold);
      // proscenium
      const top = 3.35; [[0, CURT.x0], [CURT.x1, SX]].forEach(([a, b]) => { box(b - a, R.h - ST - 0.01, 0.12, (a + b) / 2, ST, 2.26, M('#33302f', 0.7)); }); box(SX, R.h - top - 0.01, 0.12, SX / 2, top, 2.26, M('#33302f', 0.7));
      box(0.07, top - ST + 0.07, 0.16, CURT.x0, ST, 2.26, gold); box(0.07, top - ST + 0.07, 0.16, CURT.x1, ST, 2.26, gold); box(CURT.x1 - CURT.x0, 0.07, 0.16, SX / 2, top - 0.003, 2.26, gold); [0.12, CURT.x0 - 0.12, CURT.x1 + 0.12, SX - 0.12].forEach((x) => box(0.03, top - ST - 0.4, 0.13, x, ST + 0.2, 2.268, gold)); K.rod(f, [CURT.x0, 3.44, CURT.z], [CURT.x1, 3.44, CURT.z], 0.018, grey);
      box(0.12, R.h - ST - 0.01, 0.5, SX - 0.06, ST, 0.25, M('#33302f', 0.7));
      // light bar with three spots, projector under the ceiling
      K.rod(f, [1.4, 3.78, 4.75], [7.8, 3.78, 4.75], 0.025, grey); [1.7, 7.5].forEach((x) => K.rod(f, [x, 3.78, 4.75], [x, 4, 4.75], 0.02, grey));
      spots.forEach((s) => { const d = new THREE.Vector3(s.hx - s.x, ST - s.y, 1.45 - s.z).normalize(), p = new THREE.Group(); p.position.set(s.x, s.y, s.z); p.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d); K.cyl(p, 0.085, 0.24, 0, 0.09, 0, blk, { seg: 12 }); K.cyl(p, 0.1, 0.05, 0, -0.04, 0, blk, { seg: 12, r2: 0.085 }); f.add(p); box(0.22, 0.02, 0.03, s.x, 3.74, s.z, blk); });
      box(0.36, 0.13, 0.3, 4.8, 3.62, 6.4, M('#e6e5e0', 0.5)); box(0.05, 0.26, 0.05, 4.8, 3.75, 6.4, grey); K.cyl(f, 0.045, 0.05, 4.8, 3.68, 6.23, blk, { axis: 'z', seg: 12 });
      // screen frame, sound absorbers on the walls
      box(4.56, 2.62, 0.03, 4.6, 1.02, 0.02, blk); box(4.4, 2.475, 0.01, 4.6, 1.1, 0.035, M('#f0efea', 0.9));
      for (let i = 0; i < 30; i++) box(0.045, 2.1, 0.11, 0.022, 1.45, 3.1 + i * 0.262, i % 5 === 2 ? wood2 : wood); for (let i = 0; i < 30; i++) box(0.045, 2.1, 0.11, R.w - 0.027, 1.25, 3.1 + i * 0.262, i % 5 === 2 ? wood2 : wood); box(0.02, 2.092, 7.8, 0.01, 1.454, 6.9, dark); box(0.02, 2.092, 7.8, R.w - 0.014, 1.254, 6.9, dark);
      // dressing corner behind the west panel: clothes rail, hat shelf
      box(1.2, 0.03, 0.34, 0.66, ST + 1.38, 0.2, wood); [0.08, 1.24].forEach((x) => box(0.03, 1.4, 0.32, x, ST, 0.2, wood2)); K.rod(f, [0.1, ST + 1.24, 0.22], [1.22, ST + 1.24, 0.22], 0.013, grey);
      [['#8f1d2a', 0.95], ['#2f5f9e', 0.85], ['#d8b24a', 1.0], ['#3a7a4c', 0.8], ['#e8e2d6', 0.9], ['#5b3a78', 1.02], ['#26262a', 0.88]].forEach(([c, h], i) => { const x = 0.2 + i * 0.155; box(0.075, h - 0.12, 0.3, x, ST + 1.2 - h, 0.21, M(c, 0.9)); box(0.05, 0.13, 0.36, x, ST + 1.07, 0.21, M(c, 0.9)); K.rod(f, [x, ST + 1.2, 0.21], [x, ST + 1.26, 0.21], 0.005, grey, 5); });
      // prop trunk and boxes in the east wing
      box(0.7, 0.4, 0.42, 8.55, ST, 0.28, M('#7a4a2a', 0.6)); box(0.74, 0.08, 0.46, 8.55, ST + 0.4, 0.28, M('#5e3820', 0.6)); [8.3, 8.8].forEach((x) => box(0.05, 0.49, 0.47, x, ST, 0.28, gold));
      // crate under the trapdoor
      const [a, b, c, d] = TRAP, m = M('#a37a48', 0.8); box(c - a, 0.012, d - b, (a + c) / 2, 0.002, (b + d) / 2, blk); box(0.02, ST - 0.04, d - b, a, 0, (b + d) / 2, wood2); box(0.02, ST - 0.04, d - b, c, 0, (b + d) / 2, wood2); box(c - a, ST - 0.04, 0.02, (a + c) / 2, 0, b, wood2); box(c - a, ST - 0.04, 0.02, (a + c) / 2, 0, d, wood2);
      box(0.8, 0.02, 0.5, 4.6, 0.014, 1.15, m); [[0.8, 0.02, 4.6, 0.91], [0.8, 0.02, 4.6, 1.39], [0.02, 0.5, 4.21, 1.15], [0.02, 0.5, 4.99, 1.15]].forEach(([w, dd, x, z]) => box(w, 0.26, dd, x, 0.014, z, m));
      f.updateMatrixWorld(true); fuse(f).children.slice().forEach((q) => g.add(q));
      // stage boards
      const Q = new SC.Mesher(), fm = SC.tx && RE.surf ? boards() : SC.floorMat('wood'); SC.subtract([0, 0, SX, SZ], [TRAP]).forEach(([x0, z0, x1, z1]) => Q.quad(fm, [x0, ST, z0], [x1, ST, z0], [x1, ST, z1], [x0, ST, z1], [0, 1, 0], [[z0 / 1.6, x0 / 1.6], [z0 / 1.6, x1 / 1.6], [z1 / 1.6, x1 / 1.6], [z1 / 1.6, x0 / 1.6]])); g.add(Q.build()); if (fm.userData.surf != null) boardsUV(g.children[g.children.length - 1]);
      // small lights at the steps
      const lamp = K.mat('#fff0c8', { emissive: '#ffcf7a', glow: 0.9, rough: 0.5 }); for (let i = 1; i <= NR; i++) [AX0 + 0.07, AX1 - 0.07].forEach((x) => K.box(g, 0.1, 0.03, 0.012, x, i * RISE - 0.075, ROW0 + i * PITCH - 0.006, lamp)); [0, 1, 2].forEach((i) => K.box(g, 0.012, 0.03, 0.1, EX + 0.006, (i + 1) * RISE - 0.075, ROW0 + (i + 1) * PITCH + 0.3, lamp)); [3.2, 5.4, 7.6].forEach((z) => K.box(g, 0.012, 0.03, 0.12, R.w - 0.01, 0.3, z, lamp));
      for (let i = 0; i < 9; i++) { const x = 0.9 + i * 0.86; K.box(g, 0.2, 0.05, 0.008, x, ST + 0.006, SZ - 0.105, lamp); }
      K.decal(g, 3.2, 0.42, SX / 2, 3.68, 2.325, 'st:amf', (x, W, H) => { text(x, '★  AMFITEATER  ★', W / 2, H * 0.55, H * 0.66, '#e4bd62'); }, { px: 512, alpha: true });
    }, [[0, ST, 2.2, CURT.x0, 4, 2.32], [CURT.x1, ST, 2.2, SX, 4, 2.32], [0, 3.35, 2.2, SX, 4, 2.32], [SX - 0.12, ST, 0, SX, 4, 0.5], [4.2, 0, 0.9, 5, 0.03, 1.4], [4.2, 0, 0.9, 4.22, 0.27, 1.4], [4.98, 0, 0.9, 5, 0.27, 1.4], [4.2, 0, 0.9, 5, 0.27, 0.92], [4.2, 0, 1.38, 5, 0.27, 1.4],
      [0.06, ST + 1.38, 0.03, 1.26, ST + 1.41, 0.37], [0.06, ST, 0.04, 0.1, ST + 1.38, 0.36], [1.22, ST, 0.04, 1.26, ST + 1.38, 0.36], [0.12, ST + 0.2, 0.06, 1.2, ST + 1.25, 0.36], [8.18, ST, 0.05, 8.92, ST + 0.48, 0.51]].concat([3, 4, 5, 6].map((i) => [EX, 0, ROW0 + i * PITCH, EX + 0.08, i * RISE + 0.86, ROW0 + (i + 1) * PITCH]), [[VX, 0, VZ, EX + 0.08, 6 * RISE + 0.86, VZ + 0.08], [VX - 0.03, 0, VZ, VX + 0.05, TOP + 0.86, R.d]]));
    /* seats */
    const list = [], boxes = []; for (let i = 0; i < NR; i++) { const y = i * RISE, z = ROW0 + (i + 1) * PITCH, nE = i === 7 ? 5 : 8; for (let k = 0; k < 8; k++) list.push({ x: 0.42 + k * 0.5, y, z }); for (let k = 0; k < nE; k++) list.push({ x: AX1 + 0.27 + k * 0.5, y, z }); boxes.push([4.04, 0.92, 0.19, 2.17, y, z - 0.095], [nE * 0.5 + 0.04, 0.92, 0.19, AX1 + 0.02 + nE * 0.25, y, z - 0.095]); }
    const cloth = M('#2f64a0', 0.95), cloth2 = M('#27548a', 0.95), sh = M('#7c4f2d', 0.5), st = M('#24262a', 0.5);
    const shell = make((g) => { K.box(g, 0.45, 0.5, 0.025, 0, 0.42, 0.045, sh, { rot: [-0.1, 0, 0] }); K.box(g, 0.41, 0.42, 0.045, 0, 0.47, 0.076, cloth, { rot: [-0.1, 0, 0] }); K.box(g, 0.41, 0.02, 0.05, 0, 0.885, 0.05, cloth2, { rot: [-0.1, 0, 0] }); [-1, 1].forEach((s) => { K.box(g, 0.022, 0.6, 0.07, s * 0.24, 0, 0.1, st); K.box(g, 0.022, 0.14, 0.2, s * 0.24, 0.46, 0.14, st); K.box(g, 0.045, 0.028, 0.28, s * 0.24, 0.6, 0.17, sh); }); }, true);
    const flap = make((g) => { K.box(g, 0.43, 0.018, 0.4, 0, -0.03, 0.2, sh); K.box(g, 0.42, 0.06, 0.39, 0, -0.012, 0.2, cloth); K.box(g, 0.4, 0.015, 0.36, 0, 0.046, 0.2, cloth2); }, true);
    const crowd = seats(R, list, { shell, flap, hy: 0.42, hz: 0.12, eye: 1.18, boxes });

    /* state */
    const S = { house: true, curtain: 1, mode: 'off', slide: 0, t: 0, follow: false, party: false, tune: null };
    const COL = [null, ['white', '#fff4dc'], ['red', '#ff4a3a'], ['blue', '#4a7dff'], ['green', '#4dff7a'], ['yellow', '#ffd23a'], ['purple', '#c25aff'], ['orange', '#ff8a2a']];
    const boo = confetti(R, floorAt), fog = smoke(R);

    const still = stills(R);

    /* spotlights */
    const coneG = (() => { const n = 24, p = [], k = [], ix = []; [[0.05, 0, 0.85], [0.55, -0.5, 0.32], [1, -1, 0.05]].forEach(([r, y, c]) => { for (let i = 0; i <= n; i++) { const a = i / n * TAU; p.push(Math.cos(a) * r, y, Math.sin(a) * r); k.push(c, c, c); } }); for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(ix); return g; })();
    const poolG = (() => { const n = 28, p = [0, 0, 0], k = [1, 1, 1], ix = []; [[0.8, 0.75], [1, 0]].forEach(([r, c]) => { for (let i = 0; i <= n; i++) { const a = i / n * TAU; p.push(Math.cos(a) * r, 0, Math.sin(a) * r); k.push(c, c, c); } }); for (let i = 0; i < n; i++) { ix.push(0, i + 2, i + 1); const a = 1 + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(ix); return g; })();
    const down = new THREE.Vector3(0, -1, 0), dv = new THREE.Vector3();
    spots.forEach((s) => { s.cone = new THREE.Mesh(coneG, glowMat(0.3)); s.pool = new THREE.Mesh(poolG, glowMat(0.38)); [s.cone, s.pool].forEach((m) => { m.visible = false; m.renderOrder = 3; R.add(m); }); });
    function aimSpot(s) { dv.set(s.tx - s.x, ST - s.y, s.tz - s.z); const L = dv.length(); s.cone.position.set(s.x, s.y, s.z); s.cone.quaternion.setFromUnitVectors(down, dv.multiplyScalar(1 / L)); s.cone.scale.set(0.72, L * 1.05, 0.72); s.pool.position.set(s.tx, ST + 0.012 + s.i * 0.002, s.tz); s.pool.scale.set(0.74, 1, 0.9); }
    function setSpot(i, c, quiet) { const s = spots[i]; s.c = c; const on = c > 0; s.cone.visible = s.pool.visible = on; if (on) { s.cone.material.color.set(COL[c][1]).convertSRGBToLinear(); s.pool.material.color.copy(s.cone.material.color); s.tx = s.hx; s.tz = s.hz; aimSpot(s); } if (!quiet) { light(S.house); panel(); } }
    const lamps0 = room.lampPos.slice(); let expect = room.lit !== false;
    function light(on) { // house lights; in the dark the stage is lit by the spots that are on
      S.house = on; const a = spots.filter((s) => s.c); room.tint = null; room.lampPos = lamps0;
      if (!on && a.length) { const t = [0, 0, 0], c = new THREE.Color(); a.forEach((s) => { c.set(COL[s.c][1]); t[0] += c.r; t[1] += c.g; t[2] += c.b; }); const m = Math.max(...t); room.tint = t.map((v) => 0.25 + 0.95 * v / m); room.lampPos = [].concat(...a.map((s) => [[R.x0 + s.hx, R.z0 + 1.3], [R.x0 + s.hx, R.z0 + 1.7]])); SC.setLights(room, true); } else SC.setLights(room, on);
      if (room.lampMat) room.lampMat.emissiveIntensity = on ? 0.95 : 0.03; expect = room.lit !== false;
    }

    /* curtain */
    const cg = new THREE.PlaneGeometry(1, 2.94, 90, 1), cc = new Float32Array(cg.attributes.position.count * 3); { const p = cg.attributes.position, base = new THREE.Color('#a11c2c').convertSRGBToLinear(); for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.5, w = Math.sin(x * TAU * 11); p.setX(i, x); p.setZ(i, w * 0.05); p.setY(i, p.getY(i) + 1.47); const s = 0.62 + 0.38 * (w * 0.5 + 0.5); base.toArray(cc, i * 3); for (let k = 0; k < 3; k++) cc[i * 3 + k] *= s; } cg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); cg.computeVertexNormals(); }
    const cm = curtainMat(), cur = new THREE.Group(), cL = new THREE.Mesh(cg, cm), cR = new THREE.Mesh(cg, cm), val = new THREE.Mesh(SC.tx && window.RE.surf ? drape(cg, cm, (CURT.x1 - CURT.x0), 0.4) : cg, cm); if (cm.userData.surf != null) drape(cg, cm, 2, 2.94, true); cR.position.x = CURT.x1 - CURT.x0; val.scale.set(CURT.x1 - CURT.x0, 0.13, 0.8); val.position.set(0, 2.5, 0.035); cur.add(cL, cR, val);
    const half = (CURT.x1 - CURT.x0) / 2, setCur = (k) => { S.curtain = k; const w = lerp(half + 0.03, 0.62, k); cL.scale.x = w; cR.scale.x = -w; const n = 1 + k * 0.6; cL.scale.z = cR.scale.z = n; };
    const curBoxes = () => { const w = lerp(half, 0.62, S.curtain); return [[w, 2.94, 0.14, w / 2, 0, 0], [w, 2.94, 0.14, 2 * half - w / 2, 0, 0]]; };
    const curtain = R.fixture({ name: 'Curtain', x: CURT.x0, y: ST, z: CURT.z, obj: cur, solid: false, boxes: [], tip: () => (S.curtain > 0.5 ? 'E: close the curtain' : 'E: open the curtain'), use: () => pull() });
    let stopCur = null; function pull(open) { const a = S.curtain, b = open == null ? (S.goal == null ? a > 0.5 : S.goal) ? 0 : 1 : open ? 1 : 0; S.goal = b; if (stopCur) stopCur(); SC.sound('swish', { at: at(4.6, 2, 2.1), vol: 0.7 }); stopCur = SC.animate(Math.max(0.2, 2.2 * Math.abs(b - a)), (k) => { setCur(lerp(a, b, k)); rope.obj.children[0].position.y = Math.sin(k * PI * 5) * 0.09; }, () => { stopCur = null; curtain.setBoxes(curBoxes()); panel(); }); curtain.setBoxes([]); }
    setCur(1); curtain.setBoxes(curBoxes());
    const rope = R.fixture({ name: 'Curtain rope', x: 8.15, y: ST, z: 2.13, rot: 180, obj: (() => { const g = new THREE.Group(), r = make((q) => { const c = M('#d8c69a', 0.95); K.rod(q, [-0.05, 0.4, 0], [-0.05, 2.75, 0], 0.012, c, 6); K.rod(q, [0.05, 0.4, 0], [0.05, 2.75, 0], 0.012, c, 6); [0.85, 1.5].forEach((y) => K.sphere(q, 0.03, 0.05, y, 0, c)); K.box(q, 0.13, 0.12, 0.05, 0, 0.33, 0, M('#a3202e')); }, true); g.add(r); still.add((q) => { K.cyl(q, 0.07, 0.03, 0, 2.86, 0, M('#8d9296', 0.4), { axis: 'z', seg: 14 }); K.box(q, 0.06, 0.12, 0.07, 0, 2.86, -0.025, M('#24262a')); }, 8.15, ST, 2.13, 180); return g; })(), boxes: [[0.24, 1.9, 0.1, 0, 0.35, 0]], solid: false, tip: 'E: pull the rope', use: () => pull() });

    /* trapdoor */
    const trap = { k: 0, floor: SC.addFloor(R.x0 + TRAP[0], R.z0 + TRAP[1], R.x0 + TRAP[2], R.z0 + TRAP[3], R.y0 + ST) }, tw = TRAP[2] - TRAP[0], td = TRAP[3] - TRAP[1];
    const lid = new THREE.Group(); { const g = new THREE.Group(); for (let i = 0; i < 5; i++) K.box(g, tw - 0.02, 0.032, td / 5 - 0.006, 0, -0.033, td / 5 * (i + 0.5), SC.tx ? K.mat('#96643a', { rough: 0.45, tex: 'wood' }) : M(i % 2 ? '#8e6034' : '#99693b', 0.45)); K.box(g, 0.05, 0.03, td - 0.06, -tw * 0.35, -0.062, td / 2, dark); K.box(g, 0.05, 0.03, td - 0.06, tw * 0.35, -0.062, td / 2, dark); K.torus(g, 0.035, 0.006, 0, 0.004, td - 0.09, M('#d0a844', 0.3), { rot: [PI / 2, 0, 0] }); lid.add(fuse(g, true)); }
    const inPit = () => { const x = pl.pos.x - R.x0, z = pl.pos.z - R.z0; return x > TRAP[0] - 0.24 && x < TRAP[2] + 0.24 && z > TRAP[1] - 0.24 && z < TRAP[3] + 0.24 && pl.pos.y < R.y0 + ST - 0.1 && pl.pos.y > R.y0 - 0.3; };
    const trapF = R.fixture({ name: 'Trapdoor', x: (TRAP[0] + TRAP[2]) / 2, y: ST, z: TRAP[1], obj: (() => { const g = new THREE.Group(); g.add(lid); return g; })(), boxes: [[tw, 0.035, td, 0, -0.036, td / 2]], tip: () => (trap.goal ? 'E: close' : 'E: open'), use: () => trapGo() });
    let stopT = null; function trapGo() {
      if (trap.goal && inPit()) { SC.say('Climb out first'); return; } trap.goal = !trap.goal; const a = trap.k, b = trap.goal ? 1 : 0; if (stopT) stopT(); SC.sound('wood', { at: at(4.6, ST, 1.1), vol: 0.8 }); trap.floor.y = trap.goal ? -1000 : R.y0 + ST;
      trapF.setBoxes(trap.goal ? [[tw, td, 0.04, 0, 0.02, 0.0]] : [[tw, 0.035, td, 0, -0.036, td / 2]]); wakeBox(...at(4.6, ST - 0.05, 1.15), 1, 0.4, 0.7); panel();
      stopT = SC.animate(0.7, (k) => { trap.k = lerp(a, b, k); lid.rotation.x = -trap.k * 1.68; }, () => { stopT = null; if (!trap.goal) SC.sound('wood', { at: at(4.6, ST, 1.1), vol: 1 }); });
    }
    still.add((g) => { K.box(g, 0.16, 0.24, 0.05, 0, 1.0, -0.02, M('#d8b24a', 0.5)); K.box(g, 0.04, 0.16, 0.03, 0, 1.04, 0.01, blk); K.rod(g, [0, 1.12, 0.02], [0, 1.24, 0.13], 0.011, grey); K.sphere(g, 0.024, 0, 1.25, 0.14, M('#c33b32', 0.3)); }, 8.65, ST, 2.14, 180);
    R.fixture({ name: 'Trapdoor lever', x: 8.65, y: ST, z: 2.14, rot: 180, boxes: [[0.2, 0.36, 0.2, 0, 0.98, 0.05]], solid: false, tip: () => (trap.goal ? 'E: close the trapdoor' : 'E: open the trapdoor'), use: () => { SC.sound('switch', { at: at(8.65, 1.6, 2.1) }); trapGo(); } });

    /* screen, slides and film */
    const scr = canvasFace(4.4, 2.475, 512, 288, true), slideB = beam([4.8, 3.68, 6.2], 4.6, 2.34, 0.05, 4.4, 2.475, 0.05), filmB = beam([2.25, TOP + 1.31, 9.78], 4.6, 2.34, 0.05, 4.4, 2.475, 0.07); scr.mesh.visible = false; R.add(scr.mesh, 4.6, 1.1 + 2.475 / 2, 0.048); R.add(slideB); R.add(filmB);
    function show(m) { if (S.mode === 'film' && m !== 'film' && S.dimmed) light(true); S.mode = m; scr.mesh.visible = m !== 'off'; slideB.visible = m === 'slides'; filmB.visible = m === 'film'; if (m === 'slides') scr.draw(SLIDES[S.slide]); if (m === 'film') { S.t = 0; S.beep = -1; S.dimmed = S.house; if (S.house) light(false); scr.draw((g, W, H) => film(g, W, H, 0)); } if (m !== 'off' && (S.goal == null ? S.curtain < 0.5 : !S.goal)) pull(true); panel(); }
    const nextSlide = () => { if (S.mode !== 'slides') show('slides'); else { S.slide = (S.slide + 1) % SLIDES.length; scr.draw(SLIDES[S.slide]); } SC.sound('switch', { at: at(4.8, 3.6, 6.4), vol: 0.5 }); };
    const reels = make((g) => { const m = M('#3a3d42', 0.4); K.torus(g, 0.15, 0.012, 0, 0, 0, m); K.cyl(g, 0.1, 0.02, 0, 0, 0, M('#241d18', 0.3), { axis: 'z', seg: 18 }); for (let i = 0; i < 3; i++) K.box(g, 0.3, 0.02, 0.026, 0, -0.01, 0, m, { rot: [0, 0, i * PI / 3] }); }, true), r1 = new THREE.Group(), r2 = new THREE.Group(); r1.add(reels); r2.add(reels.clone());
    const pg = new THREE.Group(); { r1.position.set(0.12, 1.56, -0.2); r2.position.set(0.12, 1.5, 0.2); r1.rotation.y = r2.rotation.y = PI / 2; r2.scale.setScalar(0.92); pg.add(r1, r2); still.add((g) => { K.box(g, 0.24, 0.34, 0.4, 0, 1.06, 0, M('#5d6b60', 0.45)); K.cyl(g, 0.045, 0.14, 0, 1.31, -0.26, M('#24262a', 0.3), { axis: 'z', seg: 14 }); K.box(g, 0.05, 0.3, 0.05, 0.08, 1.35, -0.17, M('#5d6b60', 0.45)); K.box(g, 0.05, 0.22, 0.05, 0.08, 1.35, 0.17, M('#5d6b60', 0.45)); K.box(g, 0.34, 0.03, 0.5, 0, 1.03, 0, blk); [[-1, -1], [1, -1], [0, 1.2]].forEach(([x, z]) => K.rod(g, [0, 1.03, 0], [x * 0.3, 0, z * 0.27], 0.016, blk, 7)); K.cyl(g, 0.02, 0.02, -0.125, 1.2, 0.08, M('#c33b32'), { axis: 'x', seg: 10 }); }, 2.25, TOP, 10.05); }
    const projector = R.fixture({ name: 'Film projector', x: 2.25, y: TOP, z: 10.05, obj: pg, boxes: [[0.4, 1.05, 0.5, 0, 0, 0], [0.26, 0.62, 0.66, 0.02, 1.05, -0.02]], tip: () => (S.mode === 'film' ? 'E: stop the film' : 'E: start the film'), use: () => { SC.sound('switch', { at: at(2.25, 2.2, 10) }); show(S.mode === 'film' ? 'off' : 'film'); } });

    /* applause, music, drums */
    function applause(big) { SC.sound('cheer', { at: at(4.6, 1.2, 6.5), vol: 1 }); crowd.flap(big ? 4.5 : 2.5); if (big) { boo.burst(0.7, 1.6, 2.5, 3.6, 5.2, 0.8, 70, 1.6); boo.burst(8.5, 1.6, 2.5, -3.6, 5.2, 0.8, 70, 1.6); } }
    const ODE = [4, 4, 5, 7, 7, 5, 4, 2, 0, 0, 2, 4, 4, 2, 2, -9, 4, 4, 5, 7, 7, 5, 4, 2, 0, 0, 2, 4, 2, 0, 0, -9]; // Ode to Joy, semitones above C
    const music = () => { S.tune = S.tune ? null : { i: 0, t: 0 }; panel(); };
    const roll = () => { let n = 0; const hit = () => { SC.sound('drum', { at: at(7, 1, 1), vol: 0.25 + n * 0.025 }); if (++n < 22) SC.after(0.07, hit); else SC.after(0.16, () => { SC.sound('metal', { at: at(7, 1.4, 1), vol: 0.9 }); cym.k = 1; }); }; hit(); };
    const fire = () => { SC.sound('explode', { at: at(8.55, 1.2, 2.45), vol: 0.45 }); boo.burst(8.45, 1.35, 2.5, -4.2, 6.4, 2.4, 150, 1.5); can.k = 1; };
    const blow = () => { SC.sound('spray', { at: at(3, 0.7, 0.5), vol: 0.6 }); fog.on(5); panel(); };

    const cym = { k: 0, m: new THREE.Group() }; cym.m.add(make((g) => { K.cyl(g, 0.2, 0.012, 0, 0, 0, K.mat('#d9ae45', { rough: 0.25, metal: 0.8 }), { seg: 20 }); K.sphere(g, 0.045, 0, 0.004, 0, K.mat('#d9ae45', { rough: 0.25, metal: 0.8 }), { scale: [1, 0.5, 1] }); })); cym.m.position.set(0.62, 1.12, 0.05);
    const drums = [['Bass drum', 0, 0.3, 0.12, 0.55], ['Snare drum', -0.42, 0.62, -0.18, 1.25], ['Tom', -0.17, 0.82, 0.1, 1.0], ['Low tom', 0.2, 0.82, 0.1, 0.85], ['Cymbal', 0.62, 1.12, 0.05, 0]];
    const nearDrum = (h) => { let b = drums[0], bd = 9; drums.forEach((d) => { const q = Math.hypot(h.x - d[1], h.y - d[2], h.z - d[3]) - (d === drums[0] ? 0.16 : 0); if (q < bd) { bd = q; b = d; } }); return b; };
    const beat = (d, v) => { if (d[4]) SC.sound('drum', { at: at(7 + d[1], ST + d[2], 0.95 + d[3]), vol: v, f: 110 * d[4], rate: d[4] }); else { cym.k = 1; SC.sound('metal', { at: at(7.6, 1.6, 1), vol: v }); } };
    const dg = new THREE.Group(); dg.add(cym.m); still.add((g) => { const r = M('#b3222e', 0.3), sk = M('#f2efe6', 0.6), c = K.mat('#c9cdd0', { rough: 0.3, metal: 0.8 }); K.cyl(g, 0.28, 0.36, 0, 0.29, 0.12, r, { axis: 'z', seg: 22 }); [-0.07, 0.31].forEach((z) => { K.cyl(g, 0.262, 0.006, 0, 0.29, z, sk, { axis: 'z', seg: 22 }); K.torus(g, 0.275, 0.014, 0, 0.29, z, c); }); [[-0.42, 0.62, -0.18, 0.16, 0.13], [-0.17, 0.82, 0.1, 0.13, 0.17], [0.2, 0.82, 0.1, 0.14, 0.19]].forEach(([x, y, z, q, h]) => { K.cyl(g, q, h, x, y - h / 2, z, r, { seg: 18 }); K.cyl(g, q * 0.95, 0.006, x, y, z, sk, { seg: 18 }); K.torus(g, q, 0.008, x, y - 0.005, z, c, { rot: [PI / 2, 0, 0] }); }); [0, 1, 2].forEach((i) => K.rod(g, [-0.42, 0.45, -0.18], [-0.42 + Math.cos(i * 2.1) * 0.2, 0, -0.18 + Math.sin(i * 2.1) * 0.2], 0.01, c, 6)); [[-0.1], [0.12]].forEach(([x]) => K.rod(g, [x, 0.5, 0.12], [x, 0.72, 0.11], 0.012, c, 6)); K.rod(g, [0.62, 0, 0.05], [0.62, 1.12, 0.05], 0.011, c, 7); [0, 1, 2].forEach((i) => K.rod(g, [0.62, 0.25, 0.05], [0.62 + Math.cos(i * 2.1) * 0.2, 0, 0.05 + Math.sin(i * 2.1) * 0.2], 0.009, c, 6)); K.cyl(g, 0.15, 0.06, 0.02, 0.45, -0.48, blk, { seg: 16 }); K.rod(g, [0.02, 0, -0.48], [0.02, 0.43, -0.48], 0.02, c, 8); K.cyl(g, 0.16, 0.015, 0.02, 0.008, -0.48, c, { seg: 14 }); }, 7.0, ST, 0.95);
    R.fixture({ name: (f, a) => (a && a.local ? nearDrum(a.local)[0] : 'Drums'), x: 7.0, y: ST, z: 0.95, obj: dg, boxes: [[0.6, 0.6, 0.42, 0, 0, 0.12], [0.34, 0.64, 0.34, -0.42, 0, -0.18], [0.62, 0.24, 0.3, 0.02, 0.6, 0.1], [0.1, 1.1, 0.1, 0.62, 0, 0.05], [0.4, 0.06, 0.4, 0.62, 1.09, 0.05], [0.3, 0.48, 0.3, 0.02, 0, -0.48]], tip: 'E: hit it', use: (f, h) => beat(nearDrum(h.local), 0.9), hit: (f, r, v) => beat(pickOne(drums), clamp(v / 8, 0.2, 1)) });

    /* gong */
    const gong = { k: 0, m: new THREE.Group() }; gong.m.add(make((g) => { const c = K.mat('#c9973a', { rough: 0.3, metal: 0.8 }); K.cyl(g, 0.36, 0.035, 0, -0.45, 0, c, { axis: 'z', seg: 28 }); K.torus(g, 0.355, 0.022, 0, -0.45, 0, K.mat('#a87a2a', { rough: 0.35, metal: 0.8 })); K.sphere(g, 0.12, 0, -0.45, 0.01, c, { scale: [1, 1, 0.4] }); K.rod(g, [-0.16, 0, 0], [-0.2, -0.16, 0], 0.006, K.mat('#c9cdd0', { rough: 0.3, metal: 0.8 }), 5); K.rod(g, [0.16, 0, 0], [0.2, -0.16, 0], 0.006, K.mat('#c9cdd0', { rough: 0.3, metal: 0.8 }), 5); })); gong.m.position.y = 1.32;
    const bong = (v) => { gong.k = v; SC.sound('bell', { at: at(2.15, 1.4, 0.85), vol: v, f: 98, rate: 0.35, len: 4 }); SC.sound('note', { at: at(2.15, 1.4, 0.85), vol: v * 0.8, f: 98, len: 3.5 }); };
    { const g = new THREE.Group(); g.add(gong.m); still.add((q) => { const m = M('#6b2a1e', 0.4); [-0.46, 0.46].forEach((x) => { K.box(q, 0.05, 1.38, 0.05, x, 0, 0, m); K.box(q, 0.07, 0.05, 0.44, x, 0, 0, m); }); K.box(q, 1.1, 0.06, 0.06, 0, 1.32, 0, m); K.rod(q, [0.52, 0.55, 0.05], [0.52, 0.98, 0.05], 0.011, m, 7); K.sphere(q, 0.045, 0.52, 1.0, 0.05, M('#e8e2d2', 0.95)); }, 2.15, ST, 0.85); R.fixture({ name: 'Gong', x: 2.15, y: ST, z: 0.85, rot: 0, obj: g, boxes: [[1.0, 1.38, 0.12, 0, 0, 0]], tip: 'E: strike the gong', use: () => bong(1), hit: (f, r, v) => bong(clamp(v / 9, 0.15, 1)) }); }

    /* microphone, lectern, magic hat, cannon, smoke machine */
    still.add((g) => { const m = K.mat('#2a2c30', { rough: 0.35, metal: 0.2 }); K.cyl(g, 0.14, 0.02, 0, 0.01, 0, m, { seg: 18 }); K.rod(g, [0, 0, 0], [0, 1.38, 0], 0.011, M('#b7bcc0', 0.3)); K.rod(g, [0, 1.38, 0], [0, 1.46, -0.07], 0.014, m); K.sphere(g, 0.03, 0, 1.475, -0.085, M('#8d9296', 0.35)); }, 4.6, ST, 2.42);
    R.fixture({ name: 'Microphone', x: 4.6, y: ST, z: 2.42, boxes: [[0.09, 1.5, 0.12, 0, 0, -0.03]], tip: () => (pl.pos.z < R.z0 + SZ && pl.pos.y > R.y0 + ST - 0.1 ? 'E: speak to the audience' : 'E: tap it'), use: () => {
      if (!(pl.pos.z < R.z0 + SZ + 0.05 && pl.pos.y > R.y0 + ST - 0.1)) { SC.sound('knock', { at: at(4.6, 1.9, 2.4), vol: 0.7 }); SC.say('Knock knock. Is this thing on?'); return; }
      if (S.curtain < 0.5) { pull(true); SC.say('Ladies and gentlemen!'); SC.after(2, () => applause(true)); return; }
      SC.say(pickOne(['Good evening, ladies and gentlemen!', 'One, two, one, two. It works!', 'Why was the maths book sad? It had too many problems.', 'I would like to thank the caretaker for the ladder.', 'And now: silence. Thank you, that was my favourite part.', 'What is brown and sticky? A stick!']), 3.5); SC.after(0.7, () => applause(true)); if (!spots[1].c) { setSpot(1, 1); }
    } });
    still.add((g) => { K.box(g, 0.5, 0.05, 0.36, 0, 0, 0, dark); K.box(g, 0.4, 1.0, 0.24, 0, 0.05, -0.02, wood); K.box(g, 0.58, 0.03, 0.42, 0, 1.08, 0.01, wood2, { rot: [0.22, 0, 0] }); K.box(g, 0.58, 0.03, 0.03, 0, 1.055, 0.21, dark); K.box(g, 0.05, 0.02, 0.1, 0.2, 1.1, 0.05, blk, { rot: [0.22, 0, 0] }); K.box(g, 0.1, 0.1, 0.01, 0, 0.62, -0.145, gold, { rot: [0, 0, PI / 4] }); }, 2.55, ST, 2.44, 180);
    R.fixture({ name: 'Lectern', x: 2.55, y: ST, z: 2.44, rot: 180, boxes: [[0.5, 1.12, 0.36, 0, 0, 0]], tip: 'E: next slide', use: nextSlide });
    const FUN = ['st_bunny', 'st_flowers', 'st_chicken', 'st_crown', 'ball_small', 'banana', 'paper_plane', 'tennis_ball', 'scarf', 'rubik'], out = [];
    const hatUse = () => { const l = FUN.filter(has); let t; do t = pickOne(l); while (l.length > 1 && t === S.last); S.last = t; const h = SC.held; if (h) { if (h.def.keep || h.size.w > 0.5 || h.size.h > 0.6) { SC.say('That does not fit into the hat'); return; } SC.remove(h); } while (out.length > 13) SC.remove(out.shift()); const r = SC.spawn(t, ...at(6.35, ST + 1.12, 2.42), { rot: Math.random() * 360 }, [(Math.random() - 0.5) * 1.6, 3.0 + Math.random() * 0.7, -0.2 + Math.random() * 1.2]); if (r) { out.push(r); r.b.angularVelocity.set(Math.random() * 6 - 3, 3, Math.random() * 6 - 3); } boo.burst(6.35, ST + 1.0, 2.42, 0, 2.6, 0, 14, 0.7); SC.sound('coin', { at: at(6.35, 1.5, 2.4), vol: 0.5 }); SC.sound('swish', { at: at(6.35, 1.5, 2.4), vol: 0.5 }); if (h) SC.say('Abracadabra! It turned into: ' + (r ? r.name : 'nothing')); };
    still.add((g) => { K.cyl(g, 0.19, 0.02, 0, 0.8, 0, M('#a3202e', 0.8), { seg: 20 }); K.cyl(g, 0.195, 0.1, 0, 0.76, 0, M('#8f1d2a', 0.9), { seg: 20, open: true }); [0, 1, 2].forEach((i) => K.rod(g, [0, 0.78, 0], [Math.cos(i * 2.1 + 0.5) * 0.19, 0, Math.sin(i * 2.1 + 0.5) * 0.19], 0.012, gold, 6)); const b = M('#1b1b20', 0.4); K.cyl(g, 0.105, 0.17, 0, 0.895, 0, b, { seg: 20, r2: 0.115 }); K.cyl(g, 0.17, 0.012, 0, 0.985, 0, b, { seg: 22 }); K.cyl(g, 0.105, 0.004, 0, 0.993, 0, M('#6a1420', 0.9), { seg: 20 }); K.cyl(g, 0.114, 0.03, 0, 0.94, 0, M('#d8b24a', 0.4), { seg: 20 }); [0, 1, 2, 3, 4].forEach((i) => K.sphere(g, 0.012, Math.sin(i * 1.26) * 0.112, 0.87, Math.cos(i * 1.26) * 0.112, gold)); }, 6.35, ST, 2.42);
    R.fixture({ name: 'Magic hat', x: 6.35, y: ST, z: 2.42, boxes: [[0.3, 0.98, 0.3, 0, 0, 0]], tip: () => (SC.held ? 'E: put it into the hat' : 'E: see what comes out'), use: hatUse });
    const can = { k: 0, m: make((g) => { K.cyl(g, 0.07, 0.5, 0, 0.2, 0, M('#2f80bd', 0.35), { seg: 14, r2: 0.085 }); [0, 0.2, 0.42].forEach((y, i) => K.cyl(g, 0.082 + i * 0.004, 0.03, 0, y, 0, gold, { seg: 14 })); K.cyl(g, 0.075, 0.004, 0, 0.452, 0, blk, { seg: 14 }); K.sphere(g, 0.07, 0, -0.05, 0, M('#2f80bd', 0.35)); }, true) }; can.m.rotation.set(0.3, 0, 0.5); can.m.position.y = 0.34;
    { const g = new THREE.Group(); g.add(can.m); still.add((q) => { K.box(q, 0.34, 0.06, 0.34, 0, 0, 0, blk); [-0.13, 0.13].forEach((x) => { K.box(q, 0.03, 0.34, 0.12, x, 0.05, 0, blk); }); }, 8.6, ST, 2.5); R.fixture({ name: 'Confetti cannon', x: 8.6, y: ST, z: 2.5, obj: g, boxes: [[0.36, 0.72, 0.36, 0, 0, 0]], tip: 'E: fire', use: fire }); }
    still.add((g) => { K.box(g, 0.26, 0.2, 0.42, 0, 0.03, 0, blk); K.cyl(g, 0.045, 0.06, 0, 0.13, 0.23, grey, { axis: 'z', seg: 12 }); K.box(g, 0.2, 0.05, 0.2, 0, 0.23, -0.05, M('#dfe6ea', 0.3)); K.torus(g, 0.1, 0.009, 0, 0.24, 0, grey, { rot: [0, PI / 2, 0] }); K.box(g, 0.03, 0.03, 0.005, 0.07, 0.17, 0.212, M('#c33b32')); }, 3.15, ST, 0.42, 35);
    R.fixture({ name: 'Smoke machine', x: 3.15, y: ST, z: 0.42, rot: 35, boxes: [[0.28, 0.32, 0.44, 0, 0, 0]], tip: () => (fog.blowing ? 'It is blowing' : 'E: make smoke'), use: () => { if (!fog.blowing) blow(); } });

    /* mirror and clothes rail */
    const mir = canvasFace(0.62, 1.56, 176, 448), mg = new THREE.Group(); mir.mesh.position.set(0, 1.06, 0.052); mir.draw((g, W, H) => person(g, W, H, 0, 1)); mg.add(mir.mesh); still.add((g) => { K.box(g, 0.74, 1.7, 0.045, 0, 0.21, 0.02, gold); }, 0.03, ST, 1.35, 90);
    const doff = () => { const h = SC.held; if (h && WEAR[h.type]) wear(h); else if (h) SC.say(h.name + ' suits you'); else if (worn.head) takeOff('head'); else if (worn.neck) takeOff('neck'); else SC.say(pickOne(['You look great today.', 'Try the hats on the shelf.', 'Hello, you!'])); };
    const doffTip = () => (SC.held && WEAR[SC.held.type] ? 'E: put it on' : worn.head || worn.neck ? 'E: take it off' : 'E: look at yourself');
    R.fixture({ name: 'Mirror', x: 0.03, y: ST, z: 1.35, rot: 90, obj: mg, boxes: [[0.74, 1.95, 0.08, 0, 0, 0.02]], tip: doffTip, use: doff });
    [['st_tophat', 0.28], ['st_crown', 0.58], ['cap', 0.84], ['scarf', 1.1]].forEach(([t, x]) => { if (has(t)) R.put(t, x, ST + 1.412, 0.2, 0); });

    /* light and sound desk */
    const pan = canvasFace(1.56, 0.5, 640, 206, true), BT = [
      ['Curtain', () => S.curtain > 0.5, () => pull()], ['House lights', () => S.house, () => { light(!S.house); panel(); }], ['Slides', () => S.mode === 'slides', () => show(S.mode === 'slides' ? 'off' : 'slides')], ['Next slide', () => 0, nextSlide], ['Film', () => S.mode === 'film', () => show(S.mode === 'film' ? 'off' : 'film')],
      ['Spot 1', () => spots[0].c, () => setSpot(0, (spots[0].c + 1) % COL.length)], ['Spot 2', () => spots[1].c, () => setSpot(1, (spots[1].c + 1) % COL.length)], ['Spot 3', () => spots[2].c, () => setSpot(2, (spots[2].c + 1) % COL.length)], ['Follow me', () => S.follow, () => { S.follow = !S.follow; if (S.follow && !spots[1].c) setSpot(1, 1); if (!S.follow) { spots[1].tx = spots[1].hx; spots[1].tz = spots[1].hz; aimSpot(spots[1]); } panel(); }], ['Party', () => S.party, () => { S.party = !S.party; if (S.party) { [2, 3, 5].forEach((c, i) => setSpot(i, c, true)); light(false); if (!S.tune) music(); } else { [0, 1, 2].forEach((i) => setSpot(i, 0, true)); light(true); S.tune = null; } panel(); }],
      ['Applause', () => 0, () => applause(false)], ['Drum roll', () => 0, roll], ['Music', () => S.tune, music], ['Smoke', () => fog.blowing, blow], ['Confetti', () => 0, fire]];
    function panel() { pan.draw((g, W, H) => { g.fillStyle = '#17191d'; g.fillRect(0, 0, W, H); BT.forEach(([n, on], i) => { const x = (i % 5) * W / 5, y = Math.floor(i / 5) * H / 3, v = on(), sp = i > 4 && i < 8; g.fillStyle = sp && v ? COL[v][1] : v ? '#f0a43a' : ['#3d5a78', '#5a4a78', '#3f6b52'][Math.floor(i / 5)]; g.fillRect(x + 5, y + 5, W / 5 - 10, H / 3 - 10); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x + 5, y + 5, W / 5 - 10, 5); text(g, n, x + W / 10, y + H / 6 + (sp ? -6 : 1), 17, v ? '#17191d' : '#f1f1ee'); if (sp) text(g, v ? COL[v][0] : 'off', x + W / 10, y + H / 6 + 15, 14, v ? '#17191d' : '#cfd0cf', null, false); }); }); }
    pan.mesh.position.set(0, 1.08, -0.034); pan.mesh.rotation.x = -0.12;
    const which = (l) => { const c = clamp(Math.floor((l.x + 0.78) / 1.56 * 5), 0, 4), r = clamp(Math.floor((1.33 - l.y) / 0.5 * 3), 0, 2); return l.y > 0.79 && Math.abs(l.x) < 0.8 ? r * 5 + c : -1; };
    const kg = new THREE.Group(); kg.add(pan.mesh); still.add((g) => { K.box(g, 2.0, 0.04, 0.5, 0, 0.72, 0, wood2); [-0.97, 0.97].forEach((x) => K.box(g, 0.04, 0.72, 0.46, x, 0, 0, dark)); K.box(g, 1.96, 0.5, 0.02, 0, 0.2, -0.22, dark); K.box(g, 1.64, 0.56, 0.09, 0, 0.78, -0.09, blk, { rot: [-0.12, 0, 0] }); K.box(g, 1.3, 0.035, 0.17, -0.1, 0.76, 0.12, M('#2c3036', 0.4)); for (let i = 0; i < 18; i++) { const x = -0.7 + i * 0.07; K.box(g, 0.006, 0.004, 0.12, x, 0.795, 0.12, blk); K.box(g, 0.03, 0.014, 0.022, x, 0.796, 0.08 + (i * 37 % 9) * 0.009, M(i % 6 === 5 ? '#c33b32' : '#d9dbd9', 0.4)); } }, 6.5, TOP, 10.0);
    const desk = R.fixture({ shared: true, name: (f, a) => { const i = a && a.local ? which(a.local) : -1; return i < 0 ? 'Light and sound desk' : BT[i][0]; }, x: 6.5, y: TOP, z: 10.0, obj: kg, boxes: [[2.0, 0.76, 0.5, 0, 0, 0], [1.64, 0.58, 0.1, 0, 0.76, -0.09]], tip: (f, a) => { const i = a && a.local ? which(a.local) : -1; return i < 0 ? 'E on a button' : i > 4 && i < 8 ? 'E: next colour' : 'E: press'; }, use: (f, h) => { const i = which(h.local); if (i < 0) { SC.say('Aim at one of the coloured buttons'); return; } SC.sound('beep', { at: at(6.5, 2, 9.9), vol: 0.3 }); BT[i][2](); } });
    panel(); still.done();

    /* loose things */
    R.put('st_chicken', 4.42, 0.036, 1.15, 40); R.put('st_bunny', 4.8, 0.036, 1.2, 200); if (has('ball_small')) R.put('ball_small', 4.6, 0.036, 1.28, 0);
    R.put('st_flowers', 8.55, ST + 0.482, 0.28, 0); if (has('mug')) R.put('mug', 7.3, TOP + 0.762, 10.12, 30); if (has('umbrella2')) R.put('umbrella2', 7.2, 5 * RISE + 0.002, 7.62, 90); if (has('chair')) R.put('chair', 5.8, TOP + 0.002, 10.62, 160);

    /* one tick for the whole room */
    let mt = 0, ft = 0;
    SC.tick((dt, t) => {
      if (!seen()) return; const px = pl.pos.x - R.x0, pz = pl.pos.z - R.z0, here = pl.room === room;
      if ((room.lit !== false) !== expect) { light(!S.house); panel(); }
      boo.step(dt); if (fog.mesh.visible) { const c = spots.find((s) => s.c); if (!S.house) { const q = c ? c.pool.material.color : null; fog.tint = q ? [0.25 + q.r * 0.6, 0.25 + q.g * 0.6, 0.25 + q.b * 0.6] : [0.2, 0.2, 0.23]; } else fog.tint = [0.86, 0.88, 0.92]; const was = fog.blowing; fog.step(dt, 3.32, ST + 0.18, 0.68); if (was && !fog.blowing) panel(); }
      if (gong.k > 0.005) { gong.k *= Math.exp(-0.9 * dt); gong.m.rotation.x = Math.sin(t * 7) * 0.16 * gong.k; } if (cym.k > 0.01) { cym.k *= Math.exp(-2 * dt); cym.m.rotation.set(Math.sin(t * 17) * 0.22 * cym.k, 0, Math.cos(t * 15) * 0.15 * cym.k); } if (can.k > 0) { can.k = Math.max(0, can.k - dt * 3); can.m.position.y = 0.34 - can.k * 0.08; }
      if (S.follow && spots[1].c && here) { const s = spots[1], on = px < SX && pz < SZ, k = Math.min(1, dt * 5); s.tx = lerp(s.tx, on ? px : s.hx, k); s.tz = lerp(s.tz, on ? pz : s.hz, k); aimSpot(s); }
      if (S.party) { const n = Math.floor(t * 2.4); spots.forEach((s) => { if (n !== S.beat) { s.cone.material.color.set(COL[1 + (n + s.i * 2) % 7][1]).convertSRGBToLinear(); s.pool.material.color.copy(s.cone.material.color); } s.tx = s.hx + Math.sin(t * 1.6 + s.i * 2) * 1.0; s.tz = s.hz + Math.cos(t * 1.9 + s.i) * 0.45 - (s.i === 1 ? 0.6 : 0); aimSpot(s); }); S.beat = n; }
      if (S.tune) { S.tune.t -= dt; if (S.tune.t <= 0) { const n = ODE[S.tune.i % ODE.length]; if (n > -9) { SC.sound('note', { at: at(4.6, 2, 2), f: 261.6 * Math.pow(2, n / 12), len: 0.36, vol: 0.45 }); if (S.party && S.tune.i % 2 === 0) SC.sound('drum', { at: at(7, 1, 1), vol: 0.3 }); } S.tune.t = 0.34; if (++S.tune.i >= ODE.length * (S.party ? 1e6 : 1)) { S.tune = null; panel(); } } }
      if (S.mode === 'film') {
        S.t += dt; r1.rotation.z = -S.t * 3; r2.rotation.z = -S.t * 3.4; ft -= dt; if (ft <= 0) { ft = 0.066; scr.draw((g, W, H) => film(g, W, H, S.t)); }
        const b = Math.floor(S.t); if (b !== S.beep) { S.beep = b; const w = at(4.6, 2.3, 0.3); if (b < 3) SC.sound('beep', { at: w, vol: 0.5 }); else if (b === 15) SC.sound('whoosh', { at: w, vol: 0.9 }); else if (b < 15 || b > 26) SC.sound('note', { at: w, f: 261.6 * Math.pow(2, [0, 4, 7, 12, 7, 4][b % 6] / 12), len: 0.5, vol: 0.35 }); }
        if (S.t > FILM) { show('off'); applause(false); }
      }
      if (here && px < 3 && pz < 3) { mt -= dt; const d = Math.hypot(px, pz - 1.35); if (mt <= 0 && d < 2.6) { mt = 0.1; const dx = clamp((1.35 - pz) * 0.42, -0.45, 0.45), n = clamp(1.25 - d * 0.22, 0.72, 1.12), key = dx.toFixed(2) + n.toFixed(2); if (wearDirty || key !== S.mk) { S.mk = key; wearDirty = false; mir.draw((g, W, H) => person(g, W, H, dx, n)); } } }
    });
    SC.st = Object.assign(SC.st || {}, { amf: { S, spots, crowd, boo, fog, trap, trapGo, desk, curtain, pull, show, light, setSpot, gong, out, worn, projector, BT, hatUse, fire } });
  });

  /* ================================ LECTURE ROOM 289 ================================ */
  const QUIZ = [['Three 10 Ω resistors in series: how much?', '30 Ω'], ['How many bits are there in a byte?', '8'], ['2 to the power of 10?', '1024'], ['What does CNC stand for?', 'Computer numerical control'], ['Which planet is closest to the Sun?', 'Mercury'], ['How many edges does a cube have?', '12'], ['Which gas do plants take in to grow?', 'Carbon dioxide'], ['What is the unit of force?', 'Newton']];
  SC.fill('G-289', (R, room) => {
    const at = (x, y, z) => [R.x0 + x, R.y0 + y, R.z0 + z], seen = () => room.seen === 2;
    const top = M('#d9c39a', 0.45), wood = M('#b98a55', 0.5), wood2 = M('#8d6236', 0.5), steel = M('#3b4046', 0.45), dark = M('#26282c', 0.5), white = M('#eceae4', 0.8), grey = M('#8d9296', 0.4), orange = M('#e07a1c', 0.7);
    const NR = 6, Z0 = 3.5, P = 1.02, BL = [[0.9, 4.9], [6.3, 10.3]], DH = 0.74, DD = 0.32, DAIS = 0.14;
    R.platform(2.7, 0, 8.4, 1.2, DAIS);
    const cols = [[0.28, 1.0, 0, 2.52, 2.8, 0.05]];
    for (let i = 0; i < NR; i++) BL.forEach(([a, b]) => { const z = Z0 + i * P; cols.push([a, DH - 0.035, z, b, DH, z + DD], [a, 0.1, z, b, DH - 0.03, z + 0.03]); });
    R.scene((g) => {
      const f = new THREE.Group(), box = (w, h, d, x, y, z, m, o) => K.box(f, w, h, d, x, y, z, m, o);
      box(5.7, DAIS, 1.2, 5.55, 0, 0.6, wood2); box(5.7, 0.02, 0.03, 5.55, DAIS - 0.018, 1.195, dark);
      for (let i = 0; i < NR; i++) BL.forEach(([a, b]) => { const z = Z0 + i * P, m = (a + b) / 2, w = b - a; box(w, 0.03, DD, m, DH - 0.03, z + DD / 2, top); box(w, 0.012, 0.02, m, DH - 0.024, z + DD + 0.002, wood2); box(w, 0.52, 0.02, m, 0.19, z + 0.012, i ? wood : orange); box(w - 0.1, 0.016, 0.2, m, 0.56, z + 0.14, wood); for (let k = 0; k <= 4; k++) { const x = a + 0.03 + (w - 0.06) * k / 4; box(0.035, DH - 0.03, 0.05, x, 0, z + 0.06, steel); box(0.035, 0.03, 0.3, x, 0, z + 0.16, steel); } });
      // lecturer's desk
      box(2.2, 0.04, 0.62, 6.1, 0.73, 2.35, top); [5.04, 7.16].forEach((x) => box(0.04, 0.73, 0.58, x, 0, 2.35, wood)); box(2.1, 0.62, 0.03, 6.1, 0.08, 2.63, wood); box(0.5, 0.42, 0.52, 6.85, 0.3, 2.34, wood2); [0.32, 0.46, 0.6].forEach((y) => { box(0.47, 0.12, 0.012, 6.85, y, 2.075, wood); box(0.12, 0.012, 0.02, 6.85, y + 0.07, 2.062, grey); });
      // roll-down screen for the overhead projector
      box(2.2, 0.09, 0.09, 1.4, 2.74, 0.06, grey); box(2.04, 1.66, 0.01, 1.4, 1.08, 0.04, dark); box(1.98, 1.6, 0.012, 1.4, 1.11, 0.042, white); box(2.06, 0.03, 0.03, 1.4, 1.05, 0.045, grey);
      // rails of the board, chalk tray
      [3.18, 7.82].forEach((x) => box(0.05, 2.2, 0.1, x, 0.72, 0.05, grey)); box(4.6, 0.02, 0.1, 5.5, 0.8, 0.12, grey);
      // bridge table
      box(1.6, 0.04, 0.66, 9.05, 0.74, 0.47, top); [[8.3, 0.19], [9.8, 0.19], [8.3, 0.75], [9.8, 0.75]].forEach(([x, z]) => box(0.05, 0.74, 0.05, x, 0, z, steel));
      // coat hooks and wall strip at the back, waste paper basket
      [[0.6, 4.1], [7.1, 10.6]].forEach(([a, b]) => { box(b - a, 0.14, 0.025, (a + b) / 2, 1.62, R.d - 0.014, wood2); for (let x = a + 0.15; x < b; x += 0.3) { K.rod(f, [x, 1.68, R.d - 0.03], [x, 1.66, R.d - 0.1], 0.007, grey, 5); K.rod(f, [x, 1.66, R.d - 0.1], [x, 1.71, R.d - 0.11], 0.007, grey, 5); } });
      [[1.05, '#2f5f9e', 0.75], [1.65, '#3f7a4c', 0.7], [9.65, '#c0562a', 0.78]].forEach(([x, c, h]) => { box(0.4, h, 0.1, x, 1.66 - h, R.d - 0.09, M(c, 0.95)); [-1, 1].forEach((s) => box(0.11, h * 0.82, 0.1, x + s * 0.22, 1.6 - h * 0.82, R.d - 0.085, M(c, 0.95), { rot: [0, 0, s * 0.08] })); box(0.18, 0.06, 0.11, x, 1.64, R.d - 0.09, dark); });
      f.updateMatrixWorld(true); fuse(f).children.slice().forEach((m) => g.add(m));
      K.decal(g, 1.0, 1.4, 0.012, 1.75, 3.4, 'st:tri', (x, W, H) => { x.fillStyle = '#f4efe2'; x.fillRect(0, 0, W, H); const c = ['#e07a1c', '#2f80bd', '#3a7a4c', '#c33b32', '#d8b24a']; for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) { x.fillStyle = c[(i * 3 + j * 2) % 5]; const u = W * (0.06 + i * 0.176), v = H * (0.04 + j * 0.115), s = W * 0.165; x.beginPath(); if ((i + j) % 3) { x.moveTo(u, v); x.lineTo(u + s, v + ((i + j) % 2 ? s : 0)); x.lineTo(u, v + s); } else x.arc(u + s / 2, v + s / 2, s / 2, 0, TAU); x.fill(); } text(x, 'GEOMETRY', W / 2, H * 0.92, H * 0.06, '#26282c'); }, { px: 256, rot: [0, PI / 2, 0] });
      K.decal(g, 1.7, 1.15, R.w - 0.012, 1.8, 6.6, 'st:sine', (x, W, H) => { x.fillStyle = '#16324f'; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(255,255,255,.15)'; for (let i = 0; i < 14; i++) { x.strokeRect(i * W / 14, 0, 0.1, H); x.strokeRect(0, i * H / 9, W, 0.1); } [['#ffd23a', 1, 0], ['#7ef0ff', 0.6, 1.2], ['#ff8a6a', 0.35, 2.6]].forEach(([c, a, p]) => { x.strokeStyle = c; x.lineWidth = 4; x.beginPath(); for (let i = 0; i <= 90; i++) x.lineTo(i / 90 * W, H * 0.53 - Math.sin(i / 90 * TAU * 2 + p) * H * 0.27 * a); x.stroke(); }); text(x, 'Waves: amplitude, period, phase', W / 2, H * 0.09, H * 0.075, '#fff'); }, { px: 384, rot: [0, -PI / 2, 0] });
    }, cols.concat([[5, 0.73, 2.04, 7.2, 0.77, 2.66], [5, 0.05, 2.6, 7.2, 0.73, 2.66], [6.58, 0.25, 2.07, 7.2, 0.73, 2.6], [5.0, 0, 2.06, 5.06, 0.73, 2.64], [8.25, 0.74, 0.14, 9.85, 0.78, 0.8], [8.27, 0, 0.16, 8.33, 0.74, 0.78], [9.77, 0, 0.16, 9.83, 0.74, 0.78]]));

    /* seats */
    const list = [], boxes = []; for (let i = 0; i < NR; i++) BL.forEach(([a, b]) => { const z = Z0 + (i + 1) * P - 0.012; for (let k = 0; k < 7; k++) list.push({ x: a + (k + 0.5) * (b - a) / 7, y: 0, z }); boxes.push([b - a, 0.82, 0.15, (a + b) / 2, 0, z - 0.075]); });
    const ply = M('#c08d52', 0.4), ply2 = M('#a87641', 0.45);
    seats(R, list, { hy: 0.42, hz: 0.1, eye: 1.17, boxes, shell: make((g) => { K.box(g, 0.47, 0.32, 0.018, 0, 0.5, 0.035, ply, { rot: [-0.12, 0, 0] }); K.box(g, 0.47, 0.02, 0.022, 0, 0.8, 0.02, ply2, { rot: [-0.12, 0, 0] }); [-1, 1].forEach((s) => { K.box(g, 0.025, 0.72, 0.04, s * 0.2, 0.0, 0.028, steel); K.box(g, 0.025, 0.05, 0.12, s * 0.2, 0.38, 0.08, steel); }); K.box(g, 0.43, 0.03, 0.16, 0, 0, 0.08, steel); }, true), flap: make((g) => { K.box(g, 0.4, 0.016, 0.36, 0, 0, 0.18, ply); K.box(g, 0.4, 0.016, 0.05, 0, -0.012, 0.375, ply2, { rot: [0.5, 0, 0] }); }, true) });

    /* blackboard: two boards on one rope, one goes up when the other comes down */
    const BW = 4.56, BH = 0.98, LO = 0.84, HI = 1.86, bg = new THREE.Group(), board = { k: 0 };
    const chalk = (key, draw) => { const q = new THREE.Group(); K.box(q, BW, BH, 0.022, 0, 0, 0, M('#b9bec0', 0.4)); const o = make((g) => q.children.slice().forEach((m) => g.add(m)), true); K.decal(o, BW - 0.05, BH - 0.05, 0, BH / 2, 0.0125, key, (g, W, H) => { g.fillStyle = '#23483a'; g.fillRect(0, 0, W, H); const r = SC.rng(9); for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,255,255,.022)'; g.fillRect(r() * W, r() * H, 60 + r() * 220, 5 + r() * 26); } draw(g, W, H); }, { px: 1024, rough: 0.9 }); return o; };
    const W1 = '#eef2ea', Y1 = '#f3dd7a', L = (g, p, c) => { g.strokeStyle = c || W1; g.lineWidth = 3; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); }, ch = (g, s, x, y, z, c) => { g.fillStyle = c || W1; g.font = 'italic ' + z + 'px Georgia, serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
    const bF = chalk('st:b1', (g, W, H) => { ch(g, 'F = m · a', 40, 46, 40); ch(g, 'a² + b² = c²', 40, 108, 40, Y1); ch(g, 'E = ½ m v²', 40, 170, 38); L(g, [[380, 180], [610, 180], [610, 50], [380, 180]]); L(g, [[592, 180], [592, 162], [610, 162]]); ch(g, 'a', 490, 198, 24, Y1); ch(g, 'b', 624, 112, 24, Y1); ch(g, 'c', 476, 96, 24, Y1); L(g, [[700, 196], [700, 24]]); L(g, [[690, 112], [990, 112]]); const p = []; for (let i = 0; i <= 60; i++) p.push([700 + i * 4.6, 112 - Math.sin(i / 60 * TAU * 1.5) * 66]); L(g, p, Y1); ch(g, 'y = sin x', 850, 34, 28); });
    const bR = chalk('st:b2', (g, W, H) => { ch(g, 'Load on a bridge', 36, 36, 34, Y1); L(g, [[60, 150], [470, 150]]); L(g, [[60, 150], [130, 86], [400, 86], [470, 150]]); [130, 200, 265, 330, 400].forEach((x, i) => L(g, [[x, 86], [x + (i < 2 ? -70 : 70) * (i === 2 ? 0 : 1), 150]])); [[60], [470]].forEach(([x]) => L(g, [[x, 150], [x - 14, 178], [x + 14, 178], [x, 150]])); L(g, [[265, 50], [265, 82]], '#ff9a8a'); L(g, [[257, 72], [265, 84], [273, 72]], '#ff9a8a'); ch(g, 'F', 280, 58, 28, '#ff9a8a'); ch(g, 'M = F · l / 4', 560, 66, 40); ch(g, 'What load does our model carry?', 560, 126, 28, Y1); ch(g, 'Try it! →', 560, 176, 32); });
    bR.position.z = 0.03; bF.position.z = 0.062; bg.add(bR, bF); const setB = (k) => { board.k = k; bF.position.y = lerp(LO, HI, k); bR.position.y = lerp(HI, LO, k); }; setB(0);
    R.fixture({ name: 'Blackboard', x: 5.5, y: 0, z: 0.012, obj: bg, boxes: [[4.7, 2.06, 0.1, 0, 0.82, 0.05]], tip: 'E: slide the boards', use: () => { if (board.stop) board.stop(); const a = board.k, b = (board.goal = board.goal ? 0 : 1); SC.sound('swish', { at: at(5.5, 1.6, 0.2), vol: 0.6 }); board.stop = SC.animate(1.1, (k) => setB(lerp(a, b, k)), () => { board.stop = null; SC.sound('wood', { at: at(5.5, 1.6, 0.2), vol: 0.4 }); }); } });

    const still = stills(R);
    /* overhead projector */
    const op = { on: false, n: 0 }, oscr = canvasFace(1.96, 1.58, 512, 412, true), ob = beam([2.92, 1.24, 2.42], 1.4, 1.91, 0.06, 1.96, 1.58, 0.075); oscr.mesh.visible = false; R.add(oscr.mesh, 1.4, 1.91, 0.052); R.add(ob);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.26).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x5a6468 })); glass.position.set(-0.23, 0.963, 0);
    const og = new THREE.Group(); og.add(glass); still.add((g) => { [[-0.42, -0.2], [0.42, -0.2], [-0.42, 0.2], [0.42, 0.2]].forEach(([x, z]) => { K.box(g, 0.03, 0.68, 0.03, x, 0.05, z, steel); K.cyl(g, 0.03, 0.02, x, 0.03, z, dark, { axis: 'x', seg: 10 }); }); K.box(g, 0.9, 0.025, 0.46, 0, 0.7, 0, white); K.box(g, 0.86, 0.02, 0.42, 0, 0.25, 0, white); K.box(g, 0.4, 0.23, 0.38, -0.23, 0.725, 0, M('#d5d2c8', 0.5)); K.box(g, 0.34, 0.006, 0.3, -0.23, 0.955, 0, dark); K.rod(g, [-0.05, 0.9, -0.17], [-0.05, 1.42, -0.17], 0.012, grey, 7); K.rod(g, [-0.05, 1.3, -0.17], [-0.23, 1.3, 0], 0.01, grey, 7); K.box(g, 0.1, 0.05, 0.1, -0.23, 1.27, 0, dark); K.box(g, 0.11, 0.09, 0.012, -0.26, 1.33, -0.03, M('#9fb6c4', 0.1), { rot: [0.7, 0.55, 0] }); K.cyl(g, 0.018, 0.012, -0.36, 0.86, 0.194, M('#3a7a4c'), { axis: 'z', seg: 10 }); }, 3.15, 0, 2.42);
    const orender = () => { oscr.mesh.visible = ob.visible = op.on; glass.material.color.setHex(op.on ? 0xfffbe6 : 0x5a6468); if (op.on) oscr.draw((g, W, H) => { g.fillStyle = '#fffdf4'; g.fillRect(0, 0, W, H); if (op.n >= 0) FOILS[op.n][1](g, W, H); const r = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.8); r.addColorStop(0, 'rgba(120,100,50,0)'); r.addColorStop(1, 'rgba(120,100,50,.35)'); g.fillStyle = r; g.fillRect(0, 0, W, H); }); };
    const lampHit = (l) => l.y < 0.93;
    const ohp = R.fixture({ name: 'Overhead projector', x: 3.15, y: 0, z: 2.42, obj: og, boxes: [[0.9, 0.03, 0.46, 0, 0.697, 0], [0.86, 0.02, 0.42, 0, 0.25, 0], [0.4, 0.24, 0.38, -0.23, 0.725, 0], [0.06, 0.45, 0.06, -0.05, 0.96, -0.17], [0.12, 0.14, 0.12, -0.23, 1.26, 0], [0.03, 0.7, 0.4, -0.42, 0, 0], [0.03, 0.7, 0.4, 0.42, 0, 0]], pick: [0.44, 0.5, 0.42, -0.23, 0.94, 0],
      tip: (f, a) => (SC.held && SC.held.type === 'st_foil' ? 'E: lay it on the glass' : !op.on ? 'E: switch it on' : a && a.local && lampHit(a.local) ? 'E: switch it off' : 'E: next transparency'), use: (f, h) => {
        const q = SC.held; if (q && q.type === 'st_foil') { const old = op.n; op.n = q.it.props.n; SC.remove(q); if (old >= 0 && op.own) { const r = SC.spawn('st_foil', ...at(3.38, 0.76, 2.42), { props: { n: old } }); if (r) r.b.velocity.set(0, 0.2, 0); } op.own = true; op.on = true; SC.sound('paper', { at: at(3, 1, 2.4), vol: 0.6 }); } else if (!op.on || lampHit(h.local)) { op.on = !op.on; SC.sound('switch', { at: at(3, 1, 2.4), vol: 0.6 }); } else { op.n = (op.n + 1) % FOILS.length; op.own = false; SC.sound('paper', { at: at(3, 1, 2.4), vol: 0.6 }); } orender(); } });
    [2, 3].forEach((n, i) => R.put('st_foil', 3.39, 0.73 + i * 0.009, 2.42, i * 7 - 6, { props: { n } }));

    /* bridge that carries things until it breaks */
    const BX = 9.05, BZ = 0.4, BY = 0.78, SP = 0.56, DK = 0.3, MAX = 13, br = { load: 0, sag: 0, show: -1, t: 0 }, yb = M('#e2a51f', 0.45);
    const halfB = make((g) => { K.box(g, SP, 0.014, 0.2, SP / 2, -0.014, 0, wood2); [-0.095, 0.095].forEach((z) => { K.box(g, SP, 0.016, 0.012, SP / 2, -0.026, z, yb); K.box(g, SP - 0.14, 0.014, 0.012, SP / 2 + 0.07, 0.125, z, yb); [[0, 0, 0.14, 0.13], [0.14, 0.13, 0.28, 0], [0.28, 0, 0.42, 0.13], [0.42, 0.13, SP, 0]].forEach(([a, b, c, d]) => K.rod(g, [a, b, z], [c, d, z], 0.006, yb, 5)); [0.14, 0.42].forEach((x) => K.rod(g, [x, 0, z], [x, 0.13, z], 0.004, yb, 5)); }); }, true);
    const h1 = new THREE.Group(), h2 = new THREE.Group(), brg = new THREE.Group(); h1.add(halfB); h2.add(halfB.clone()); h1.position.set(-SP, DK, 0); h2.position.set(SP, DK, 0); h2.rotation.y = PI;
    const kgF = canvasFace(0.24, 0.1, 160, 66, true); kgF.mesh.position.set(0, 0.075, 0.232); brg.add(h1, h2, kgF.mesh); still.add((g) => { [-1, 1].forEach((s) => { K.box(g, 0.1, DK - 0.02, 0.24, s * (SP + 0.03), 0, 0, M('#9b9a94', 0.8)); K.box(g, 0.14, 0.03, 0.28, s * (SP + 0.03), 0, 0, M('#85847e', 0.8)); }); K.box(g, 0.28, 0.13, 0.05, 0, 0.0, 0.205, dark); }, BX, BY, BZ);
    const piers = [[0.1, DK - 0.004, 0.24, -(SP + 0.03), 0, 0], [0.1, DK - 0.004, 0.24, SP + 0.03, 0, 0], [0.28, 0.13, 0.05, 0, 0, 0.205]];
    const kgShow = (s, c) => { if (s === br.show) return; br.show = s; kgF.draw((g, W, H) => { g.fillStyle = '#0d1512'; g.fillRect(0, 0, W, H); text(g, s, W / 2, H * 0.54, 34, c); }); };
    const poseB = () => { const a = br.broken ? 0.52 : Math.atan(br.sag / SP); h1.rotation.z = -a; h2.rotation.set(0, PI, -a); };
    const boxB = () => bridge.setBoxes(br.broken ? piers.concat([[0.36, 0.03, 0.2, -0.36, 0.1, 0], [0.36, 0.03, 0.2, 0.36, 0.1, 0]]) : piers.concat([[SP * 2, 0.028, 0.2, 0, DK - 0.028 - br.sag * 0.6, 0]]));
    const onDeck = () => { const l = []; SC.looseThings.forEach((r) => { if (r === SC.held || r.gone) return; const x = r.x - R.x0 - BX, z = r.z - R.z0 - BZ, y = r.y - R.y0 - BY; if (Math.abs(x) < SP && Math.abs(z) < 0.2 && y > DK - 0.12 && y < DK + 0.9) l.push(r); }); return l; };
    function snap() { br.broken = true; br.load = 0; poseB(); boxB(); SC.sound('crunch', { at: at(BX, 1.1, BZ), vol: 1 }); SC.sound('wood', { at: at(BX, 1.1, BZ), vol: 1 }); kgShow('BROKEN', '#ff6a55'); wakeBox(...at(BX, BY + DK - 0.1, BZ), 1.1, 0.8, 0.4); SC.say('The bridge has collapsed at ' + br.last.toFixed(1) + ' kg. Record: ' + (br.rec = Math.max(br.rec || 0, br.last)).toFixed(1) + ' kg', 4); }
    const bridge = R.fixture({ name: 'Model bridge', x: BX, y: BY, z: BZ, obj: brg, boxes: piers, pick: [SP * 2, 0.18, 0.22, 0, DK - 0.03, 0], tip: () => (br.broken ? 'E: build it again' : SC.held ? 'E: put it on the bridge' : 'Load it with weights until it breaks'), use: () => {
      if (br.broken) { br.broken = false; br.sag = br.vis = br.goal = 0; br.boxed = null; poseB(); boxB(); SC.sound('wood', { at: at(BX, 1.1, BZ), vol: 0.6 }); return; } if (!SC.held) { SC.say('Pick up a weight and put it on the bridge'); return; } place(); } });
    function place() { const on = onDeck(), r = SC.held; if (r.size.w > 0.7 || r.size.d > 0.7) { SC.say('That is too big for the bridge'); return; } SC.drop(); let slot = [0, -0.18, 0.18, -0.36, 0.36].find((x) => !on.some((q) => Math.abs(q.x - R.x0 - BX - x) < (q.size.w + r.size.w) / 2 * 0.98)), y = R.y0 + BY + DK - br.sag * 0.6; if (slot == null) { slot = 0; on.forEach((q) => { if (Math.abs(q.x - R.x0 - BX) < (q.size.w + r.size.w) / 2) y = Math.max(y, q.y + q.size.h); }); }
      r.b.quaternion.set(0, 0, 0, 1); r.b.position.set(R.x0 + BX + slot, y + r.size.h / 2 + 0.012, R.z0 + BZ); r.b.velocity.set(0, 0, 0); r.b.angularVelocity.set(0, 0, 0); r.b.wakeUp(); SC.sound('metal', { at: at(BX, 1.1, BZ), vol: 0.4 }); }
    loadBridge = (r, p) => { if (br.broken || Math.abs(p.x - R.x0 - BX) > SP || Math.abs(p.z - R.z0 - BZ) > 0.16 || p.y < R.y0 + BY + 0.2 || p.y > R.y0 + 2) return false; place(); return true; };
    boxB(); kgShow('0.0 kg', '#7ef0a0');
    [[1, 8.45, 0.07, 0.075], [2, 8.62, 0.085, 0.09], [2, 8.75, 0.085, 0.09], [5, 9.42, 0.11, 0.12], [5, 9.56, 0.11, 0.12]].forEach(([kg, x, w, h]) => R.put('st_weight', x, 0.782, 0.68, 0, { size: [w, h, w], props: { kg }, mass: kg, name: 'Weight, ' + kg + ' kg' }));

    /* quiz: four buzzers on the first desks, the screen is in the front of the lecturer's desk */
    const BZX = [[1.9, '#d23a2c', 'Red'], [3.9, '#2f73c4', 'Blue'], [7.3, '#2c9a57', 'Green'], [9.3, '#e0b02c', 'Yellow']], qz = { q: -1, st: 'idle', t: 0 }, qg = new THREE.Group(), qs = canvasFace(2.02, 0.56, 640, 178, true); qs.mesh.position.set(6.1, 0.38, 2.668);
    const domes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 14, 8, 0, TAU, 0, PI / 2), new THREE.MeshBasicMaterial(), 4), m4 = new THREE.Matrix4(), col = new THREE.Color(); domes.frustumCulled = false; BZX.forEach(([x], i) => { m4.setPosition(x, DH + 0.045, Z0 + 0.13); domes.setMatrixAt(i, m4); });
    const lampsQ = (on) => { BZX.forEach(([, c], i) => { col.set(c).convertSRGBToLinear().multiplyScalar(i === on ? 1.6 : 0.3); domes.setColorAt(i, col); }); domes.instanceColor.needsUpdate = true; }; lampsQ(-1);
    qg.add(domes, qs.mesh); still.add((g) => BZX.forEach(([x]) => { K.box(g, 0.14, 0.04, 0.14, x, DH, Z0 + 0.13, dark); K.cyl(g, 0.052, 0.012, x, DH + 0.043, Z0 + 0.13, grey, { seg: 14 }); }), 0, 0, 0); still.add((g) => { K.box(g, 0.2, 0.07, 0.15, 5.35, 0.77, 2.3, orange); K.cyl(g, 0.03, 0.02, 5.35, 0.85, 2.3, M('#3aa655', 0.3), { seg: 12 }); }, 0, 0, 0);
    const qdraw = (a, b, c, bg) => qs.draw((g, W, H) => { g.fillStyle = bg || '#14243a'; g.fillRect(0, 0, W, H); text(g, a, W / 2, 34, 22, '#ffd23a'); let z = 32; g.font = 'bold 32px Arial'; z = Math.min(32, 32 * (W - 30) / Math.max(1, g.measureText(b).width)); text(g, b, W / 2, 92, z, '#fff'); text(g, c, W / 2, 148, 21, '#b9d0ea', null, false); });
    const idle = () => { qz.st = 'idle'; lampsQ(-1); qdraw('QUIZ', 'Who is first at the buzzer?', 'Press the orange box on the desk to start'); }; idle();
    const ask = () => { qz.q = (qz.q + 1 + Math.floor(Math.random() * 3)) % QUIZ.length; qz.st = 'ask'; qz.t = 0; qz.rival = 4.5 + Math.random() * 6; lampsQ(-1); SC.sound('ding', { at: at(6.1, 0.8, 2.6), vol: 0.7 }); qdraw('QUESTION', QUIZ[qz.q][0], 'Run to a buzzer on the first desk!'); };
    const press = (i, me) => { const p = at(BZX[i][0], 0.8, 3.63); if (qz.st === 'lock') { SC.sound('tick', { at: p, vol: 0.4 }); return; } const was = qz.st; SC.sound('buzzer', { at: p, vol: 0.7, f: 300 + i * 80 }); lampsQ(i); qz.st = 'lock'; qz.wait = was === 'ask' ? 7 : 2.2; if (was === 'ask') { qdraw(me ? 'YOU WERE FIRST: ' + qz.t.toFixed(1) + ' s' : BZX[i][2].toUpperCase() + ' WAS FASTER', QUIZ[qz.q][1], me ? 'Did you know it?' : 'You were too slow this time', me ? '#1d5a34' : '#5a1f1d'); if (me) SC.after(0.4, () => SC.sound('cheer', { at: at(5.6, 1, 6), vol: 0.5 })); } else qdraw(BZX[i][2].toUpperCase(), 'was first', 'Start a question with the orange box'); };
    const qWhich = (l) => { if (l.z < 3) return -1; let b = 0; BZX.forEach(([x], i) => { if (Math.abs(x - l.x) < Math.abs(BZX[b][0] - l.x)) b = i; }); return b; };
    const quiz = R.fixture({ name: (f, a) => { const i = a && a.local ? qWhich(a.local) : -1; return i < 0 ? 'Quiz box' : BZX[i][2] + ' buzzer'; }, x: 0, y: 0, z: 0, obj: qg, boxes: BZX.map(([x]) => [0.15, 0.09, 0.15, x, DH, Z0 + 0.13]).concat([[0.2, 0.09, 0.15, 5.35, 0.77, 2.3], [2.04, 0.58, 0.02, 6.1, 0.09, 2.665]]), tip: (f, a) => (a && a.local && qWhich(a.local) >= 0 ? 'E: press' : 'E: next question'), use: (f, h) => { const i = qWhich(h.local); if (i < 0) ask(); else press(i, true); }, hit: (f, r, v) => { const x = r.x - R.x0, z = r.z - R.z0; if (z > 3 && v > 1.5) press(qWhich({ x, z }), true); } });

    /* clock with the real time */
    const ck = new THREE.Group(), hand = (w, l, z, c) => { const p = new THREE.Group(); p.position.z = z; p.add(make((g) => K.box(g, w, l, 0.004, 0, -0.02, 0, M(c, 0.4)), true)); ck.add(p); return p; }; { still.add((g) => { K.cyl(g, 0.17, 0.04, 0, 0, 0.02, M('#e9e7e0', 0.4), { axis: 'z', seg: 26 }); K.torus(g, 0.17, 0.012, 0, 0, 0.035, dark); }, 9.05, 2.35, 0.004); still.done(); K.decal(ck, 0.31, 0.31, 0, 0, 0.0415, 'st:clock', (x, W) => { x.fillStyle = '#fbfaf6'; x.beginPath(); x.arc(W / 2, W / 2, W / 2, 0, TAU); x.fill(); for (let i = 0; i < 60; i++) { x.save(); x.translate(W / 2, W / 2); x.rotate(i * TAU / 60); x.fillStyle = '#222'; x.fillRect(-1.5, -W * 0.47, i % 5 ? 2 : 5, i % 5 ? W * 0.025 : W * 0.06); x.restore(); } for (let i = 1; i < 13; i++) text(x, String(i), W / 2 + Math.sin(i * TAU / 12) * W * 0.34, W / 2 - Math.cos(i * TAU / 12) * W * 0.34, W * 0.095, '#222'); }, { px: 192, alpha: true }); }
    const hh = hand(0.014, 0.1, 0.048, '#1b1c1f'), hm = hand(0.01, 0.15, 0.053, '#1b1c1f'), hs = hand(0.004, 0.155, 0.058, '#c33b32'), setClock = () => { const d = new Date(), s = d.getSeconds(), m = d.getMinutes() + s / 60, h = d.getHours() + m / 60; hh.rotation.z = -h / 12 * TAU; hm.rotation.z = -m / 60 * TAU; hs.rotation.z = -s / 60 * TAU; }; setClock();
    R.fixture({ name: 'Clock', x: 9.05, y: 2.35, z: 0.004, obj: ck, boxes: [[0.36, 0.36, 0.06, 0, -0.18, 0.03]], tip: 'E: what time is it?', use: () => { const d = new Date(); SC.say('It is ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0')); SC.sound('tick', { at: at(9, 2.3, 0.2) }); } });

    /* loose things */
    const put = (t, x, y, z, r, o) => { if (has(t)) return R.put(t, x, y, z, r, o); }, dk = (row, x) => [x, DH + 0.002, Z0 + row * P + 0.16];
    put('st_laser', 5.75, 0.772, 2.45, 60); [0, 1, 2].forEach((i) => R.put('st_exam', 6.4, 0.772 + i * 0.009, 2.3, i * 3)); [[1, 1.5], [1, 7.7], [2, 3.2], [3, 8.6], [4, 2.1], [5, 9.4]].forEach(([r, x]) => R.put('st_exam', ...dk(r, x), 0));
    put('school_chair', 6.1, 0.002, 1.68, 8); put('chalk', 5.2, 0.822, 0.13, 90); put('eraser_sponge', 6.6, 0.822, 0.13, 0); put('textbook', ...dk(1, 2.4), 6); put('textbook', ...dk(3, 7.2), -8); put('notebook', ...dk(2, 7.9), 4); put('pen', ...dk(1, 1.75), 70); put('pen', ...dk(3, 8.9), 60); put('school_bag', 0.5, 0.002, 6.3, 90); put('school_bag', 6.1, 0.002, 7.4, 90); put('school_bag', 10.7, 0.002, 8.8, 270); put('trash_bin', 2.4, 0.002, 0.5, 0);

    let ct = 0;
    SC.tick((dt) => {
      if (!seen()) return; ct -= dt; if (ct <= 0) { ct = 0.5; setClock(); }
      if (qz.st === 'ask') { qz.t += dt; if (qz.t > qz.rival) press(Math.floor(Math.random() * 4), false); } else if (qz.st === 'lock') { qz.wait -= dt; if (qz.wait <= 0) idle(); }
      if (br.broken) return; br.t -= dt; if (br.t <= 0) { br.t = 0.2; const l = onDeck(); br.load = l.reduce((a, r) => a + r.mass, 0); if (br.load > 0.05) br.last = br.load; kgShow(br.load.toFixed(1) + ' kg', br.load > MAX * 0.75 ? '#ff6a55' : br.load > MAX * 0.45 ? '#ffd23a' : '#7ef0a0'); if (br.load > MAX * 0.75 && l.length && Math.random() < 0.18) SC.sound('wood', { at: at(BX, 1.1, BZ), vol: 0.25 }); br.goal = Math.min(1, br.load / MAX) * 0.075; if (br.load > MAX) { snap(); return; } if (Math.abs(br.goal - br.boxed || 0) > 0.004 || br.boxed == null) { br.boxed = br.goal; br.sag = br.goal; const c = bridge.cols[3]; c.y = R.y0 + BY + DK - 0.014 - br.sag * 0.6; if (c.b) { c.b.position.y = c.y; c.b.aabbNeedsUpdate = true; } wakeBox(...at(BX, BY + DK - 0.1, BZ), 1.1, 0.6, 0.3); } }
      br.vis = lerp(br.vis || 0, br.goal || 0, Math.min(1, dt * 6)); const a = Math.atan(br.vis / SP); if (Math.abs(a - (br.a || 0)) > 1e-4) { br.a = a; h1.rotation.z = -a; h2.rotation.z = -a; }
    });
    SC.st = Object.assign(SC.st || {}, { lec: { br, bridge, quiz, qz, press, ask, op, ohp, board, onDeck } });
  });
})();
