/* Toilets: every room of kind 'wc', all alike. One generator works in a frame (u, v): u runs along the wall with the door, starting at
   the end right of somebody who comes in, v goes from the door wall to the opposite wall. Basins and mirrors stand on the end wall at
   u = 0, two cubicles along the door wall left of the door, radiator, screen wall, three urinals and the high window on the opposite wall.
   The women's toilet is only a locked door in the corridor (core/plan.js, woman: true). */
(function () {
  const SC = window.SC, K = SC.K, PI = Math.PI, DEG = PI / 180, clamp = SC.clamp, rnd = (a, b) => a + Math.random() * (b - a);
  const M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), P0 = new THREE.Vector3(), S0 = new THREE.Vector3(), E0 = new THREE.Euler();
  // matrix from position, rotation and scale
  const mtx = (x, y, z, rx, ry, rz, sx, sy, sz) => M4.compose(P0.set(x, y, z), Q0.setFromEuler(E0.set(rx || 0, ry || 0, rz || 0, 'YXZ')), S0.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));

  /* ---------- few draw calls: parts of all colours in one mesh, the colour sits in the vertices ---------- */
  let VM = null;
  const vm = () => (VM = VM || {
    g: SC.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22 })), r: SC.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 })),
    m: SC.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.8 })) });
  let VS = null; // the same materials with surface patterns (layer per vertex in sfU), made when needed
  const withSf = (mat) => { VS = VS || new Map(); let m = VS.get(mat); if (!m) { m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: mat.roughness, metalness: mat.metalness }); m.userData.surf = 0; VS.set(mat, SC.patch(m)); } return m; };
  const chrome = (o) => o.material.metalness > 0.4;
  function merge(list, mat) {
    if (window.RE.surf) list.forEach((o) => { if (!chrome(o)) window.RE.sfFill(o); });
    let nv = 0, ni = 0; list.forEach((o) => { nv += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; });
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni), nm = new THREE.Matrix3(); let vo = 0, io = 0;
    list.forEach((o) => {
      const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, c = o.material.color, cnt = g.index ? g.index.count : p.count; nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < p.count; i++) { const k = (vo + i) * 3; P0.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(P, k); P0.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, k); C[k] = c.r; C[k + 1] = c.g; C[k + 2] = c.b; }
      for (let i = 0; i < cnt; i++) I[io + i] = vo + (g.index ? g.index.getX(i) : i); vo += p.count; io += cnt;
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const has = (o) => !chrome(o) && o.geometry.attributes.sfU;
    if (list.some(has)) { const S = new Float32Array(nv * 3); let a = 0; list.forEach((o) => { const n = o.geometry.attributes.position.count; if (has(o)) S.set(o.geometry.attributes.sfU.array, a * 3); else for (let j = a; j < a + n; j++) S[j * 3 + 2] = -1; a += n; }); g.setAttribute('sfU', new THREE.BufferAttribute(S, 3)); mat = withSf(mat); }
    const m = new THREE.Mesh(g, mat); m.userData.noBake = true; return m;
  }
  function pack(g, one) {
    g.updateMatrixWorld(true); const by = {}, rest = new THREE.Group(), out = new THREE.Group();
    g.traverse((o) => { if (!o.isMesh) return; const m = o.material, k = m.map || m.transparent || m.emissive.getHex() ? 'x' : one ? 'g' : m.metalness > 0.4 ? 'm' : m.roughness < 0.4 ? 'g' : 'r'; (by[k] = by[k] || []).push(o); });
    Object.keys(by).forEach((k) => { if (k === 'x') by.x.forEach((o) => rest.attach(o)); else out.add(merge(by[k], vm()[k])); });
    if (by.x) K.bake(rest).children.slice().forEach((m) => { m.userData.noBake = true; out.add(m); });
    return out;
  }
  const thing = (draw) => function (g, w, h, d, S, p, it) { const t = new THREE.Group(); draw(t, w, h, d, S, p, it); pack(t, true).children.slice().forEach((m) => g.add(m)); };

  /* ---------- rounded ceramic: rings of one outline, from the outside bottom over the rim to the inside bottom ---------- */
  const once = {}, cached = (k, f) => once[k] || (once[k] = f());
  function loft(line, rings, seg) { // ring: [scale x, scale z, y, centre z]
    seg = seg || 24; const p = [], ix = [];
    rings.forEach(([sx, sz, y, cz]) => { for (let i = 0; i < seg; i++) { const [x, z] = line(i / seg * 2 * PI); p.push(x * sx, y, z * sz + (cz || 0)); } });
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg; ix.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  const put = (g, geo, m, x, y, z, ry) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry || 0; g.add(o); return o; };
  const sq = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  // outline, front towards +z: round in front, square at the back
  const dLine = (e) => (a) => { const c = Math.cos(a), s = Math.sin(a); return s > 0 ? [sq(c, 0.8), s] : [sq(c, e), sq(s, e)]; };
  const flat = (line, sx, sz, seg) => { const s = new THREE.Shape(); for (let i = 0; i < (seg || 24); i++) { const [x, z] = line(i / (seg || 24) * 2 * PI); s[i ? 'lineTo' : 'moveTo'](x * sx, -z * sz); } const g = new THREE.ShapeGeometry(s); g.rotateX(-PI / 2); return g; };
  const G = {
    basin: () => cached('basin', () => loft(dLine(0.35), [[0.08, 0.06, 0.62, 0.16], [0.16, 0.12, 0.66, 0.17], [0.235, 0.19, 0.74, 0.205], [0.272, 0.228, 0.81, 0.232], [0.28, 0.235, 0.842, 0.237], [0.274, 0.23, 0.852, 0.237], [0.225, 0.158, 0.848, 0.28], [0.205, 0.142, 0.81, 0.28], [0.155, 0.11, 0.752, 0.275], [0.06, 0.05, 0.728, 0.265], [0.001, 0.001, 0.727, 0.265]])),
    basinWater: () => cached('bw', () => flat(dLine(0.35), 0.205, 0.142)),
    bowl: () => cached('bowl', () => loft(dLine(0.45), [[0.08, 0.1, 0.1, 0.14], [0.11, 0.15, 0.12, 0.17], [0.14, 0.2, 0.22, 0.21], [0.172, 0.232, 0.34, 0.236], [0.18, 0.24, 0.395, 0.24], [0.174, 0.234, 0.405, 0.24], [0.13, 0.165, 0.4, 0.27], [0.115, 0.14, 0.32, 0.27], [0.07, 0.09, 0.235, 0.26], [0.001, 0.001, 0.215, 0.26]])),
    seat: () => cached('seat', () => { const s = loft(dLine(0.45), [[0.175, 0.225, 0, 0.225], [0.18, 0.23, 0.008, 0.225], [0.17, 0.22, 0.02, 0.225], [0.125, 0.158, 0.018, 0.255], [0.118, 0.15, 0.006, 0.255], [0.125, 0.158, 0, 0.255], [0.175, 0.225, 0, 0.225]]); return s; }),
    lid: () => cached('lid', () => loft(dLine(0.45), [[0.001, 0.001, 0.021, 0.225], [0.178, 0.228, 0.021, 0.225], [0.183, 0.234, 0.028, 0.225], [0.178, 0.228, 0.036, 0.225], [0.1, 0.13, 0.042, 0.225], [0.001, 0.001, 0.043, 0.225]])),
    urinal: () => cached('urinal', () => loft(dLine(0.5), [[0.05, 0.05, 0.36, 0.07], [0.1, 0.09, 0.4, 0.1], [0.145, 0.13, 0.5, 0.135], [0.17, 0.155, 0.6, 0.158], [0.175, 0.16, 0.64, 0.162], [0.165, 0.15, 0.648, 0.16], [0.13, 0.112, 0.63, 0.165], [0.1, 0.085, 0.54, 0.15], [0.04, 0.035, 0.49, 0.13], [0.001, 0.001, 0.485, 0.13]], 22)),
    urinalBack: () => cached('uback', () => loft((a) => [Math.cos(a), Math.sin(a)], [[0.18, 0.06, 0, 0.03], [0.178, 0.06, 0.16, 0.03], [0.165, 0.058, 0.26, 0.03], [0.13, 0.05, 0.34, 0.025], [0.07, 0.035, 0.385, 0.02], [0.001, 0.001, 0.395, 0.02]], 20)),
    puddle: () => cached('puddle', () => flat((a) => { const r = 1 + 0.16 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 5); return [Math.cos(a) * r, Math.sin(a) * r]; }, 1, 1, 30)),
    disc: () => cached('disc', () => { const g = new THREE.CircleGeometry(1, 20); g.rotateX(-PI / 2); return g; }),
    stream: () => cached('stream', () => { const g = new THREE.CylinderGeometry(0.0065, 0.0085, 1, 8, 1, true); g.translate(0, -0.5, 0); return g; }),
    unit: () => cached('unit', () => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, -0.5, 0); return g; }),
  };
  const col = { white: '#f3f2ee', beige: '#c0a273', chrome: '#c9cdd0', black: '#1a1819', brown: '#8b766f' };
  const C = { white: () => K.mat(col.white, { rough: 0.15 }), plast: () => K.mat('#eceae4', { rough: 0.35 }), beige: () => K.mat(col.beige, { rough: 0.55 }), chrome: () => K.mat(col.chrome, { rough: 0.25, metal: 0.85 }), black: () => K.mat(col.black, { rough: 0.5 }), pipe: () => K.mat('#ebe6d8', { rough: 0.45 }), grey: () => K.mat('#8f9497', { rough: 0.35 }) };
  const floorMat = () => K.mat(col.brown, { rough: 0.38, map: K.canvasTex('wc:floor', 512, 512, (g, W, H) => { g.fillStyle = '#a5a09e'; g.fillRect(0, 0, W, H); const r = SC.rng(11); for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(20,10,8,.10)' : 'rgba(255,240,230,.10)'; g.fillRect(r() * W, r() * H, 10 + r() * 50, 1.4); } g.strokeStyle = 'rgba(225,212,204,.85)'; g.lineWidth = 3; for (let i = 0; i <= 3; i++) { g.beginPath(); g.moveTo(i * W / 3, 0); g.lineTo(i * W / 3, H); g.moveTo(0, i * H / 3); g.lineTo(W, i * H / 3); g.stroke(); } }, true) });

  /* ---------- drops, foam bubbles and steam: one cloud of points for all toilets ---------- */
  const NP = 420, pt = []; let cloud = null, next = 0, alive = 0;
  function makeCloud() {
    const g = new THREE.BufferGeometry(); [['position', 3], ['col', 4], ['ps', 2]].forEach(([n, k]) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(NP * k), k)));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 500 } }, vertexShader: 'attribute vec4 col; attribute vec2 ps; varying vec4 c; varying float t; uniform float k; void main(){ c = col; t = ps.y; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = ps.x * k / max(0.05, -p.z); }',
      fragmentShader: 'varying vec4 c; varying float t; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q); if (d > 1.0) discard; float a = t < 0.5 ? (1.0 - d) * (1.0 - d) : t < 1.5 ? 0.14 + 0.75 * smoothstep(0.72, 0.95, d) + smoothstep(0.3, 0.0, length(q - vec2(-0.38, -0.42))) : smoothstep(1.0, 0.7, d); vec3 k = t > 0.5 && t < 1.5 ? c.rgb + 0.16 * vec3(q.x, -q.y, q.y) : c.rgb; gl_FragColor = vec4(k, min(1.0, a) * c.a); }' });
    cloud = new THREE.Points(g, m); cloud.frustumCulled = false; cloud.visible = false; cloud.renderOrder = 5; SC.scene.add(cloud); for (let i = 0; i < NP; i++) pt.push({ life: 0 });
  }
  // kind 0 steam, 1 bubble, 2 drop
  function puff(p, v, life, size, kind, rgb, a, grav, floor, bounce) { const q = pt[next]; next = (next + 1) % NP; q.x = p[0]; q.y = p[1]; q.z = p[2]; q.vx = v[0]; q.vy = v[1]; q.vz = v[2]; q.life = q.max = life; q.size = size; q.kind = kind; q.rgb = rgb; q.a = a; q.g = grav; q.f = floor == null ? -99 : floor; q.w = Math.random() * 7; q.b = bounce; alive = 1; }
  const WATER = [0.8, 0.9, 0.95], STEAM = [0.93, 0.95, 0.96], FOAM = [0.9, 0.97, 1];
  function stepCloud(dt) {
    if (!alive) return; alive = 0; const a = cloud.geometry.attributes, P = a.position.array, L = a.col.array, S = a.ps.array;
    pt.forEach((q, i) => {
      if (q.life <= 0) { S[i * 2] = 0; L[i * 4 + 3] = 0; return; } alive++; q.life -= dt; q.vy += q.g * dt;
      if (q.kind < 2) { const k = Math.exp(-1.5 * dt); q.vx *= k; q.vz *= k; if (q.kind === 1) { q.vx += Math.sin(SC.time * 2 + q.w) * 0.12 * dt; q.vz += Math.cos(SC.time * 1.7 + q.w) * 0.12 * dt; } }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.f) { if (q.b) { q.y = q.f; q.vy *= -0.3; q.vx *= 0.5; q.vz *= 0.5; } else q.life = 0; }
      const k = clamp(q.life / q.max, 0, 1); P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; L[i * 4] = q.rgb[0]; L[i * 4 + 1] = q.rgb[1]; L[i * 4 + 2] = q.rgb[2];
      L[i * 4 + 3] = q.a * (q.kind === 0 ? Math.min(1, (1 - k) * 5) * k : Math.min(1, k * 6)); S[i * 2] = q.kind === 0 ? q.size * (1.6 - k * 0.8) : q.size; S[i * 2 + 1] = q.kind;
    });
    cloud.visible = alive > 0; cloud.material.uniforms.k.value = SC.renderer.domElement.height * SC.camera.projectionMatrix.elements[5] * 0.5; a.position.needsUpdate = a.col.needsUpdate = a.ps.needsUpdate = true;
  }
  const splash = (p, n, pow, floor) => { for (let i = 0; i < n; i++) { const a = Math.random() * 2 * PI, v = rnd(0.2, 1) * pow; puff([p[0] + Math.cos(a) * 0.02, p[1] + 0.01, p[2] + Math.sin(a) * 0.02], [Math.cos(a) * v * 0.6, rnd(0.5, 1.3) * pow, Math.sin(a) * v * 0.6], 0.7, rnd(0.006, 0.013), 2, WATER, 0.75, -9.8, floor); } };
  const bubbles = (p, n, spread) => { for (let i = 0; i < n; i++) puff([p[0] + rnd(-1, 1) * (spread || 0.05), p[1] + rnd(0, 0.06), p[2] + rnd(-1, 1) * (spread || 0.05)], [rnd(-0.35, 0.35), rnd(0.1, 0.35), rnd(-0.35, 0.35)], rnd(3, 7), rnd(0.018, 0.055), 1, FOAM, 0.75, 0.035); };

  /* ---------- paper ribbon behind a rolling or flying toilet roll ---------- */
  const NR = 130, ribbons = [];
  function ribbon(rec, sec) {
    if (rec.data.rib && !rec.data.rib.done) { rec.data.rib.stop = SC.time + (sec || 6); return; }
    while (ribbons.length > 4) dropRibbon(ribbons[0]);
    const g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NR * 6), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(NR * 6).map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
    for (let i = 0; i < NR - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); g.setDrawRange(0, 0);
    const m = new THREE.Mesh(g, K.mat('#f7f6f2', { rough: 0.9, side: THREE.DoubleSide })); m.frustumCulled = false; SC.scene.add(m);
    const b = { rec, mesh: m, p: [], done: false, t: 0, stop: SC.time + (sec || 6) }; rec.data.rib = b; ribbons.push(b);
  }
  function dropRibbon(b) { SC.scene.remove(b.mesh); b.mesh.geometry.dispose(); ribbons.splice(ribbons.indexOf(b), 1); if (b.rec.data.rib === b) b.rec.data.rib = null; }
  function stepRibbons(dt) {
    ribbons.slice().forEach((b) => {
      const r = b.rec, P = b.mesh.geometry.attributes.position.array; b.t += dt; let move = false;
      if (!b.done) { // the end of the paper is fixed, the roll runs on
        const x = r.x, y = r.y + 0.05, z = r.z, l = b.p[b.p.length - 1], dx = l ? x - l.x : 1, dz = l ? z - l.z : 0, d = l ? Math.hypot(dx, y - l.y, dz) : 1;
        if (d > 0.07) { const h = Math.hypot(dx, dz), nx = h > 0.02 ? -dz / h : l ? l.nx : 0, nz = h > 0.02 ? dx / h : l ? l.nz : 1; b.p.push({ x, y, z, nx, nz, vy: 0, f: SC.floorAt(x, z, y + 0.1, 0) + 0.008, w: Math.random() * 6 }); }
        if (r.gone || b.p.length >= NR || SC.time > b.stop) { b.done = true; b.t = 0; }
      } else if (b.t > 40) { dropRibbon(b); return; }
      b.p.forEach((q, i) => { if (q.y > q.f && (b.done || i < b.p.length - 2)) { q.vy = Math.max(-1.3, q.vy - 5 * dt); q.y = Math.max(q.f + 0.004 * Math.abs(Math.sin(i * 0.9)), q.y + q.vy * dt + Math.sin(SC.time * 5 + q.w) * 0.0015); if (q.y - q.f < 0.0045) q.y = q.f; move = true; } });
      if (!move && b.done) return;
      b.p.forEach((q, i) => { const a = i * 6, w = 0.048; P[a] = q.x - q.nx * w; P[a + 1] = P[a + 4] = q.y; P[a + 2] = q.z - q.nz * w; P[a + 3] = q.x + q.nx * w; P[a + 5] = q.z + q.nz * w; });
      b.mesh.geometry.setDrawRange(0, Math.max(0, b.p.length - 1) * 6); b.mesh.geometry.attributes.position.needsUpdate = true;
    });
  }

  /* ---------- wind of the hand dryer and the hairdryer ---------- */
  function blow(p, d, far, force, dt) {
    const go = new Set(); SC.looseThings.forEach((r) => go.add(r)); SC.near(p[0], p[2], far, (o) => { if (o.ref && o.ref.kind === 'thing') go.add(o.ref); });
    go.forEach((r) => {
      if (r.fixed || r.gone || r === SC.held || r.mass > 0.6) return; const x = r.x - p[0], y = r.y + r.size.h / 2 - p[1], z = r.z - p[2], l = Math.hypot(x, y, z) || 0.01; if (l > far || (x * d[0] + y * d[1] + z * d[2]) / l < 0.55) return;
      if (!r.obj) { SC.promote(r); return; } if (!r.b) return; const k = force * (1.15 - l / far) * dt / (0.12 + r.mass); r.b.wakeUp(); const v = r.b.velocity; if (v.norm() < 6) { v.x += (d[0] + x / l * 0.4) * k; v.y += (d[1] * 0.4 + 0.35) * k; v.z += (d[2] + z / l * 0.4) * k; } r.b.angularVelocity.set(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5));
    });
    if (Math.random() < dt * 40) { const s = rnd(1.6, 2.6); puff([p[0] + rnd(-0.03, 0.03), p[1] + rnd(-0.03, 0.03), p[2] + rnd(-0.03, 0.03)], [d[0] * s, d[1] * s, d[2] * s], 0.5, rnd(0.03, 0.07), 0, STEAM, 0.14, 0); }
  }

  /* ---------- running sounds: a loop when the sound module offers one, otherwise short sounds again and again ---------- */
  function hum(o, key, on, name, v, dt) {
    const l = (o.loops = o.loops || {}); if (!on) { if (l[key]) { if (l[key].stop) l[key].stop(); delete l[key]; } return; }
    if (!l[key]) l[key] = SC.loop ? SC.loop(name, v) || { n: 0 } : { n: 0 }; const q = l[key]; if (q.set) { if (v.move) q.set(v); return; } q.n -= dt; if (q.n <= 0) { q.n = v.every; SC.sound(v.short || name, v); }
  }
  const hush = (o) => { if (o.loops) Object.keys(o.loops).forEach((k) => hum(o, k, false)); };

  /* ---------- loose things ---------- */
  const at = (r) => [r.x, r.y + r.size.h / 2, r.z];
  const quack = (r) => { SC.sound('note', { f: 740, len: 0.07, at: at(r), vol: 0.5 }); SC.after(0.09, () => SC.sound('note', { f: 520, len: 0.12, at: at(r), vol: 0.5 })); };
  const here = () => states.find((s) => s.R.r === SC.player.room);
  // point on the floor where the player looks, at most 1.6 m away, in world coordinates
  function floorAhead() { const p = SC.player, d = new THREE.Vector3(0, 0, -1).applyQuaternion(SC.camera.quaternion), l = Math.hypot(d.x, d.z) || 1, k = clamp(d.y < -0.05 ? 1.6 * l / -d.y : 1.6, 0.45, 1.6); return [p.pos.x + d.x / l * k, p.pos.y, p.pos.z + d.z / l * k]; }

  SC.type('wc_roll', { label: 'Toilet roll', size: [0.115, 0.1, 0.115], colors: { main: '#f7f6f2' }, mass: 0.14, round: 'cyl', roll: true, heldTip: 'E: leave a paper trail',
    build: thing((g, w, h, d, S) => { K.cyl(g, w / 2, h, 0, h / 2, 0, S('main', { rough: 0.95 }), { seg: 16 }); K.cyl(g, 0.021, 0.002, 0, h + 0.0005, 0, K.mat('#8a6b4a'), { seg: 12 }); K.cyl(g, 0.017, 0.003, 0, h + 0.0008, 0, K.mat('#4c3826'), { seg: 12 }); K.box(g, 0.003, h, 0.045, w / 2, 0, 0.022, S('main', { rough: 0.95 })); }),
    useHeld(r) { ribbon(r, 12); SC.sound('paper', { at: at(r) }); SC.say('Off you go. The paper follows you.'); } });
  SC.type('wc_brush', { label: 'Toilet brush', size: [0.09, 0.42, 0.09], colors: { main: '#f2f1ec' }, mass: 0.3, heldTip: 'E: scrub',
    build: thing((g, w, h, d, S) => { const m = S('main', { rough: 0.35 }); K.cyl(g, 0.04, 0.085, 0, 0.05, 0, K.mat('#dfe6ea', { rough: 0.9 }), { seg: 12 }); for (let i = 0; i < 4; i++) K.cyl(g, 0.0445, 0.01, 0, 0.02 + i * 0.021, 0, K.mat('#9fb8c6', { rough: 0.9 }), { seg: 10 }); K.cyl(g, 0.009, 0.28, 0, 0.23, 0, m, { seg: 8 }); K.cyl(g, 0.014, 0.06, 0, 0.39, 0, m, { seg: 8 }); }),
    useHeld(r) { const s = here(); SC.sound('swish', { at: at(r), vol: 0.5 }); let t = null; if (s) t = s.wc.find((c) => { const q = s.Q.W(c.u, 0.4, s.D - 0.35); return Math.hypot(q[0] - r.x, q[2] - r.z) < 0.85; }); if (t) { const q = s.Q.W(t.u, 0.4, s.D - 0.37); bubbles(q, 12, 0.09); SC.say('Sparkling clean'); } else SC.say('Swish. Nothing to scrub here.'); } });
  SC.type('wc_duck', { label: 'Rubber duck', size: [0.1, 0.115, 0.14], colors: { main: '#ffce1f' }, mass: 0.08, bounce: 0.5, tip: 'E: squeeze', heldTip: 'E: squeeze', use: quack, useHeld: quack, hit(r, v) { if (v > 1.6 && SC.time - (r.data.q || 0) > 0.4) { r.data.q = SC.time; quack(r); } },
    build: thing((g, w, h, d, S) => { const y = S('main', { rough: 0.25 }), o = K.mat('#f07a18', { rough: 0.3 }), b = K.mat('#17171a', { rough: 0.2 }); K.sphere(g, 0.05, 0, 0.038, -0.008, y, { scale: [0.95, 0.76, 1.15] }); K.sphere(g, 0.033, 0, 0.082, 0.024, y); K.sphere(g, 0.02, 0, 0.06, -0.055, y, { scale: [0.9, 0.6, 1], rot: [0.7, 0, 0] }); [-1, 1].forEach((s) => { K.sphere(g, 0.028, s * 0.041, 0.044, -0.012, y, { scale: [0.3, 0.65, 1.1] }); K.sphere(g, 0.0055, s * 0.017, 0.09, 0.05, b); }); K.sphere(g, 0.014, 0, 0.078, 0.059, o, { scale: [1.15, 0.4, 0.9] }); }) });
  SC.type('wc_hairdryer', { label: 'Hairdryer', size: [0.09, 0.2, 0.22], colors: { main: '#c23a5e' }, mass: 0.5, heldTip: 'E: on or off',
    build: thing((g, w, h, d, S) => { const m = S('main', { rough: 0.3 }), b = K.mat('#26262a', { rough: 0.4 }); K.cyl(g, 0.04, 0.13, 0, 0.155, -0.02, m, { axis: 'z', seg: 14 }); K.cyl(g, 0.033, 0.055, 0, 0.155, 0.07, b, { axis: 'z', seg: 14 }); K.cyl(g, 0.041, 0.018, 0, 0.155, -0.093, b, { axis: 'z', seg: 14 }); K.box(g, 0.034, 0.125, 0.042, 0, 0, -0.035, m); K.box(g, 0.014, 0.03, 0.006, 0, 0.07, -0.011, b); K.box(g, 0.06, 0.006, 0.09, 0, 0, -0.03, b); }),
    useHeld(r) { r.data.on = !r.data.on; SC.sound('switch', { at: at(r) }); } });
  SC.type('wc_sign', { label: 'Wet floor sign', size: [0.3, 0.62, 0.3], colors: { main: '#ffd21a' }, mass: 1.2, tip: 'E: read', use() { SC.say('Careful: wet floor. Penguins have right of way.'); },
    build: thing((g, w, h, d, S) => { const m = S('main', { rough: 0.45 }), a = Math.atan2(d / 2 - 0.02, h); [-1, 1].forEach((s) => { const p = new THREE.Group(); p.position.set(0, h - 0.012, s * 0.012); p.rotation.x = -s * a; g.add(p); K.box(p, w, h - 0.02, 0.012, 0, -h + 0.025, 0, m); const k = new THREE.Group(); k.rotation.y = s > 0 ? 0 : PI; p.add(k); K.decal(k, w * 0.86, h * 0.78, 0, -h * 0.5, 0.0075, 'wc:wet', (c, W, H) => { c.fillStyle = '#ffd21a'; c.fillRect(0, 0, W, H); c.strokeStyle = c.fillStyle = '#17171a'; c.lineWidth = 9; c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.moveTo(W / 2, 14); c.lineTo(W - 16, H * 0.6); c.lineTo(16, H * 0.6); c.closePath(); c.stroke(); c.beginPath(); c.arc(W * 0.46, H * 0.25, 11, 0, 7); c.fill(); c.lineWidth = 12; c.beginPath(); c.moveTo(W * 0.46, H * 0.31); c.lineTo(W * 0.52, H * 0.42); c.lineTo(W * 0.68, H * 0.45); c.moveTo(W * 0.52, H * 0.42); c.lineTo(W * 0.42, H * 0.53); c.moveTo(W * 0.48, H * 0.34); c.lineTo(W * 0.62, H * 0.33); c.stroke(); c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('POZOR', W / 2, H * 0.74); c.font = 'bold 28px sans-serif'; c.fillText('mokra tla', W / 2, H * 0.85); }, { px: 256, rough: 0.45 }); }); K.cyl(g, 0.01, w * 0.5, 0, h - 0.012, 0, K.mat('#17171a'), { axis: 'x', seg: 8 }); }) });
  const tub = (w, h, d, t) => [[w, 0.02, d, 0, 0, 0], [w, h, t, 0, 0, d / 2 - t / 2], [w, h, t, 0, 0, -d / 2 + t / 2], [t, h, d, w / 2 - t / 2, 0, 0], [t, h, d, -w / 2 + t / 2, 0, 0]];
  const cup = (r0, r1, h, t) => { const l = [[r0, 0], [r1, h], [r1 + 0.008, h], [r1 + 0.008, h - 0.012], [r1 - t, h - 0.004], [r0 - t, 0.015], [0.001, 0.015]].map(([r, y]) => new THREE.Vector2(r, y)); return new THREE.LatheGeometry(l, 18); };
  SC.type('wc_bucket', { label: 'Bucket', size: [0.3, 0.28, 0.3], colors: { main: '#2f78b7' }, mass: 1.1, shapes: (it, w, h, d) => tub(w * 0.9, h, d * 0.9, 0.02), heldTip: 'E: pour out', tip: 'fill it at a running tap',
    build: thing((g, w, h, d, S) => { const m = S('main', { rough: 0.35 }); put(g, cached('bucket', () => cup(0.1, 0.138, 0.27, 0.006)), m, 0, 0, 0).material = m; K.cyl(g, 0.099, 0.006, 0, 0.003, 0, m, { seg: 18 }); const pts = []; for (let i = 0; i <= 8; i++) { const a = PI * i / 8; pts.push([Math.cos(a) * 0.142, 0.262 - Math.sin(a) * 0.09, 0.02 + Math.sin(a) * 0.12]); } K.tube(g, pts, 0.0035, K.mat('#b9bdbf', { rough: 0.3 }), { seg: 5, steps: 14 }); }),
    useHeld(r) { if (r.data.dry) { SC.say('The bucket is empty. Hold it at a running tap.'); return; } r.data.dry = true; r.data.fill = 0; const q = floorAhead(), s = here(); SC.sound('water', { at: q, vol: 1 }); for (let i = 0; i < 40; i++) { const a = at(r), t = rnd(0.35, 0.55); puff(a, [(q[0] - a[0]) / t + rnd(-0.5, 0.5), rnd(0.6, 1.6), (q[2] - a[2]) / t + rnd(-0.5, 0.5)], 1, rnd(0.012, 0.03), 2, WATER, 0.7, -9.8, q[1]); } SC.after(0.45, () => splash([q[0], q[1] + 0.02, q[2]], 20, 1.6, q[1])); if (s) { const p = s.pud[s.nb + (s.free = ((s.free || 0) + 1) % 2)], f = s.F(q[0], q[2]); p.u = f[0]; p.v = f[1]; p.s = 0.05; p.grow = 1; } } });
  SC.type('wc_mop', { label: 'Mop', size: [0.3, 1.32, 0.14], colors: { main: '#e6e3da' }, mass: 1, shapes: (it, w, h, d) => [[w, 0.09, d, 0, 0, 0], [0.04, h - 0.09, 0.04, 0, 0.09, 0]], heldTip: 'E: mop',
    build: thing((g, w, h, d, S) => { const m = S('main', { rough: 0.95 }); K.box(g, w - 0.02, 0.025, 0.07, 0, 0.06, 0, K.mat('#2f78b7', { rough: 0.4 })); for (let i = 0; i < 11; i++) for (let j = -1; j < 2; j += 2) K.box(g, 0.022, 0.066, 0.05, -w / 2 + 0.025 + i * 0.025, 0, j * (0.032 + (i % 3) * 0.004), m); K.cyl(g, 0.012, h - 0.09, 0, 0.09 + (h - 0.09) / 2, 0, K.mat('#c9ced1', { rough: 0.3 }), { seg: 8 }); K.cyl(g, 0.015, 0.14, 0, h - 0.07, 0, K.mat('#2f78b7', { rough: 0.4 }), { seg: 8 }); K.cyl(g, 0.02, 0.06, 0, 0.11, 0, K.mat('#2f78b7', { rough: 0.4 }), { seg: 8 }); }),
    useHeld(r) { const q = floorAhead(), s = here(); SC.sound('swish', { at: q }); let hit = null; if (s) { const f = s.F(q[0], q[2]); hit = s.pud.filter((p) => p.s > 0.01).sort((a, b) => Math.hypot(a.u - f[0], a.v - f[1]) - Math.hypot(b.u - f[0], b.v - f[1]))[0]; if (hit && Math.hypot(hit.u - f[0], hit.v - f[1]) > 1.3) hit = null; } if (hit) { hit.s = Math.max(0, hit.s - 0.35); hit.grow = 0; SC.say(hit.s > 0.01 ? 'Swish' : 'Dry again'); } else SC.say('Swish, swish'); bubbles([q[0], q[1] + 0.03, q[2]], 5, 0.14); } });
  SC.type('wc_towel', { label: 'Paper towel', size: [0.2, 0.018, 0.2], colors: { main: '#e9e4d6' }, mass: 0.03,
    build: thing((g, w, h, d, S) => { const m = S('main', { rough: 0.95 }); K.box(g, w, 0.003, d, 0, 0.002, 0, m); K.box(g, w * 0.98, 0.003, d * 0.52, 0, 0.012, -d * 0.24, m, { rot: [0.06, 0, 0] }); K.box(g, w * 0.98, 0.003, d * 0.4, 0, 0.009, d * 0.26, m, { rot: [-0.05, 0, 0] }); }) });
  SC.type('wc_bin', { label: 'Waste bin', size: [0.28, 0.4, 0.28], colors: { main: '#1d1d1f' }, mass: 1.4, shapes: (it, w, h, d) => tub(w * 0.92, h, d * 0.92, 0.02),
    build: thing((g, w, h, d, S) => { const m = S('main', { rough: 0.6 }); put(g, cached('bin', () => cup(0.1, 0.13, 0.4, 0.006)), m, 0, 0, 0); K.cyl(g, 0.1, 0.006, 0, 0.003, 0, m, { seg: 18 }); K.torus(g, 0.132, 0.008, 0, 0.388, 0, K.mat('#3a3a3e', { rough: 0.3 }), { rot: [PI / 2, 0, 0] }); }) });

  /* ---------- mirrors ---------- */
  const MW = 0.5, MH = 0.8, RT = 256; let mcam = null;
  function mirrorMat() {
    return new THREE.ShaderMaterial({ uniforms: { map: { value: null }, mask: { value: null }, has: { value: 0 }, fog: { value: 0 }, lum: { value: 1 } },
      vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 q; uniform sampler2D map, mask; uniform float has, fog, lum; void main(){ float s = smoothstep(0.0, 0.5, fract((q.x + q.y * 0.7) * 0.9)); vec3 plain = mix(vec3(0.50, 0.49, 0.46), vec3(0.72, 0.72, 0.70), q.y) + 0.07 * s; vec3 c = mix(plain * lum, texture2D(map, vec2(1.0 - q.x, q.y)).rgb * vec3(0.95, 0.99, 0.97) + 0.025 * s, has); float e = min(min(q.x, 1.0 - q.x) * 0.62, min(q.y, 1.0 - q.y)); c += 0.12 * (1.0 - smoothstep(0.004, 0.014, e)); float m = texture2D(mask, q).r; c = mix(c, vec3(0.80, 0.82, 0.82) * lum, clamp(fog * (0.55 + 0.45 * m) * m, 0.0, 1.0) * 0.86); gl_FragColor = vec4(c, 1.0); }' });
  }
  // Photograph the room through the mirror, as seen from 0.9 m in front of it. Same renderer state as the normal picture, so nothing is compiled anew.
  function photo(s, m) {
    const ren = SC.renderer, pr = ren.getPixelRatio(), D = 0.9, c = (mcam = mcam || new THREE.PerspectiveCamera()), all = c.layers.enable(1), /* also what the player does not see */ a = s.E.W(m.u, 1.6, -D), b = s.E.W(m.u, 1.6, 1), keep = new THREE.Vector4();
    if (!m.tex) { m.tex = new THREE.FramebufferTexture(RT, RT, THREE.RGBAFormat); m.tex.minFilter = m.tex.magFilter = THREE.LinearFilter; m.tex.generateMipmaps = false; m.mat.uniforms.map.value = m.tex; }
    c.position.set(...a); c.lookAt(b[0], b[1], b[2]); c.updateMatrixWorld(); const n = D + 0.03, k = n / D; c.projectionMatrix.makePerspective(-MW / 2 * k, MW / 2 * k, MH / 2 * k, -MH / 2 * k, n, 40); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const off = []; (s.R.r.inst || []).forEach((q) => { if (!q.visible) { q.visible = true; off.push(q); } }); const cv = cloud.visible; cloud.visible = false;
    ren.getViewport(keep); ren.setViewport(0, 0, RT / pr, RT / pr); ren.render(SC.scene, c); ren.copyFramebufferToTexture(new THREE.Vector2(0, 0), m.tex); ren.setViewport(keep); off.forEach((q) => { q.visible = false; }); cloud.visible = cv;
  }
  function maskOf(m) { if (m.cx) return m.cx; const c = document.createElement('canvas'); c.width = 120; c.height = 192; m.cx = c.getContext('2d', { willReadFrequently: false }); m.mask = new THREE.CanvasTexture(c); m.mat.uniforms.mask.value = m.mask; clean(m); return m.cx; }
  function clean(m) { m.cx.fillStyle = '#fff'; m.cx.fillRect(0, 0, 120, 192); m.mask.needsUpdate = true; m.drawn = false; }
  const ray = new THREE.Vector3();
  function finger(s) { // the finger follows the crosshair
    const d = s.draw, m = d.m, cam = SC.camera, o = s.E.F(cam.position.x, cam.position.z); ray.set(0, 0, -1).applyQuaternion(cam.quaternion); const e = s.E.F(cam.position.x + ray.x, cam.position.z + ray.z), du = e[0] - o[0], dv = e[1] - o[1], k = dv < -0.05 ? -o[1] / dv : 99;
    if (k > 1.9 || m.fog < 0.04) { s.draw = null; SC.say('A true work of art'); return; }
    const x = (o[0] + du * k - m.u) / MW + 0.5, y = 0.5 - (cam.position.y + ray.y * k - s.R.y0 - 1.6) / MH; if (x < 0 || x > 1 || y < 0 || y > 1) { d.x = null; return; }
    const g = m.cx; g.strokeStyle = g.fillStyle = '#000'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(d.x == null ? x * 120 - 0.1 : d.x * 120, d.x == null ? y * 192 : d.y * 192); g.lineTo(x * 120, y * 192); g.stroke(); d.x = x; d.y = y; m.drawn = true; m.mask.needsUpdate = true;
  }

  /* ---------- using them: a cartoon, nothing is shown but a thin stream, sounds and what lies in the bowl ----------
     Urinal, or toilet with lid and seat up: E, then aim with the view, walk away to stop. Toilet with the seat down: sit down and wait.
     q.pee (0, 1) and q.poo (0 to 3) lie in the bowl until somebody flushes; friends see the same ('bowl' in friends.sync). */
  const PEE = [0.96, 0.83, 0.3], SMELL = [0.62, 0.78, 0.42], v3 = new THREE.Vector3(); let busy = null;
  const plop = (T) => { SC.sound('raspberry', { at: T, vol: 0.7 }); SC.after(0.4, () => { SC.sound('plop', { at: T, vol: 0.9 }); splash([T[0], T[1] - 0.12, T[2]], 6, 0.5, T[1] - 0.16); for (let i = 0; i < 3; i++) puff([T[0] + rnd(-0.1, 0.1), T[1] + 0.06, T[2] + rnd(-0.1, 0.1)], [rnd(-0.05, 0.05), rnd(0.12, 0.25), rnd(-0.05, 0.05)], rnd(2, 3.2), rnd(0.14, 0.24), 0, SMELL, 0.3, 0); }); };
  const heard = (q, at) => { if (SC.time - (q.heard || -9) < 5) return; q.heard = SC.time; [0, 1.2, 2.4].forEach((t) => SC.after(t, () => SC.sound('water', { at, vol: 0.25, rate: 1.5 }))); }; // a friend
  function pee(s, q, wall) {
    if (busy) { SC.say('Not finished yet. Walk away to stop.'); return; } const p = SC.player, a = s.F(p.pos.x, p.pos.z), b = s.Q.F(p.pos.x, p.pos.z);
    if (wall ? Math.hypot(a[0] - q.u, a[1] - (s.S - 0.4)) > 0.6 : Math.hypot(b[0] - q.u, b[1] - (s.D - 0.65)) > 0.6) { SC.say('Step a little closer.'); return; }
    busy = { s, q, wall, t: 0, len: rnd(4.5, 6), x: p.pos.x, z: p.pos.z, hit: 0, miss: 0 }; SC.say('Look around to aim.');
  }
  function sitDown(s, q, T, yaw) {
    if (busy) { hum(busy, 'pee', false); busy = null; } SC.sit(T[0], s.R.y0 + 1.17, T[2], yaw);
    if (!q.lid) { SC.say('A good place to think. Open the lid first if you have to go.'); return; } if (q.poo >= 3) { SC.say('Somebody forgot to flush!'); return; }
    busy = { s, q, T, seat: SC.player.seat, t: 0, n: 0 }; SC.say('Nnngh...');
  }
  function stepBusy(dt) {
    const g = busy; if (!g) return; const p = SC.player, { s, q } = g; g.t += dt;
    if (g.seat) {
      if (p.seat !== g.seat) { busy = null; if (g.n) SC.say('Do not forget to flush.'); return; }
      if (g.t < 1.6 + g.n * 1.7) return; g.n++; plop(g.T); SC.after(0.4, () => { q.poo = Math.min(3, q.poo + 1); }); if (g.n >= 3) { busy = null; SC.after(1.2, () => SC.say('Phew, much better! The paper is on the wall. Do not forget to flush.', 5)); } return;
    }
    const stop = () => { hum(g, 'pee', false); busy = null; };
    if (p.seat || Math.hypot(p.pos.x - g.x, p.pos.z - g.z) > 0.4 || SC.fight && SC.fight.down || p.room !== s.R.r) { stop(); return; }
    if (g.t > g.len) { stop(); SC.say(g.miss > g.hit ? 'Ahh. The cleaner will not be happy about the floor.' : g.wall ? 'Ahh, much better. Wash your hands!' : 'Ahh, much better. Do not forget to flush.', 4); return; }
    if (g.t < 0.3) return;
    // where he looks: the wall of the urinal, the bowl or the floor
    const c = SC.camera.position, d = v3.set(0, 0, -1).applyQuaternion(SC.camera.quaternion), y0 = s.R.y0, sin = Math.sin(p.yaw), cos = Math.cos(p.yaw), o = [p.pos.x + sin * 0.03, p.pos.y + 0.84, p.pos.z + cos * 0.03];
    const at = (t) => [c.x + d.x * t, c.y + d.y * t, c.z + d.z * t]; let to = null, ok = false;
    if (g.wall) { const a = s.F(c.x, c.z), b = s.F(c.x + d.x, c.z + d.z), t = (s.S - 0.11 - a[1]) / (b[1] - a[1]); if (b[1] - a[1] > 0.05 && t > 0) { const h = at(t), f = s.F(h[0], h[2]); if (h[1] > y0 + 0.04) { h[1] = Math.min(h[1], y0 + 1.0); to = h; ok = Math.abs(f[0] - q.u) < 0.18 && h[1] > y0 + 0.42; } } }
    else if (d.y < -0.05) { const h = at((y0 + 0.36 - c.y) / d.y), f = s.Q.F(h[0], h[2]); if (Math.abs(f[0] - q.u) < 0.14 && f[1] > s.D - 0.46 && f[1] < s.D - 0.06) { to = h; to[1] = y0 + 0.28; ok = true; } }
    if (!to) { to = d.y < -0.05 ? at((y0 + 0.01 - c.y) / d.y) : [o[0] - sin * 9, y0 + 0.01, o[2] - cos * 9]; }
    const dx = to[0] - o[0], dz = to[2] - o[2], l = Math.hypot(dx, dz); if (l > 1.15) { ok = false; to = [o[0] + dx / l * 1.15, y0 + 0.01, o[2] + dz / l * 1.15]; }
    const T = 0.2 + 0.12 * Math.min(l, 1.15), v = [(to[0] - o[0]) / T, (to[1] - o[1]) / T + 4.9 * T, (to[2] - o[2]) / T], thin = clamp((g.len - g.t) / 0.8, 0.25, 1); g.add = (g.add || 0) + dt * 170 * thin;
    for (; g.add >= 1; g.add--) { const e = Math.random() * dt, j = () => rnd(-0.05, 0.05); puff([o[0] + v[0] * e, o[1] + v[1] * e, o[2] + v[2] * e], [v[0] + j(), v[1] + j(), v[2] + j()], T, rnd(0.011, 0.017), 2, PEE, 0.85, -9.8); if (Math.random() < 0.16) puff([to[0], to[1] + 0.01, to[2]], [rnd(-0.35, 0.35) - v[0] * 0.05, rnd(0.3, 0.8), rnd(-0.35, 0.35) - v[2] * 0.05], 0.28, 0.008, 2, PEE, 0.7, -9.8, y0); }
    if (ok) { g.hit += dt; if (!g.wall && g.hit > 1) q.pee = 1; if (!g.wall && g.hit > 1.6 && !g.sent) { g.sent = true; SC.emit('peed', { room: s.R.r.id, i: q.i }); } } else { g.miss += dt; if (g.miss > 0.7 && !g.told) { g.told = true; SC.say('You are missing!'); } }
    hum(g, 'pee', true, 'water', { at: to, vol: ok ? 0.32 : 0.2, rate: g.wall ? 1.7 : 1.25, every: 0.9, move: true }, dt);
  }
  // what lies in the bowl; made when it is needed for the first time
  function showBowl(s, q, dt) {
    if (!q.pee && !q.poo && !q.mess) return;
    if (!q.mess) {
      const g = (q.mess = new THREE.Group()), y = new THREE.Mesh(cached('wc:peeD', () => new THREE.CircleGeometry(1, 24).rotateX(-PI / 2)), cached('wc:peeM', () => SC.patch(new THREE.MeshStandardMaterial({ color: new THREE.Color('#e8c52a').convertSRGBToLinear(), transparent: true, opacity: 0.6, roughness: 0.1, depthWrite: false })))); y.scale.set(0.085, 1, 0.105); y.position.y = 0.006; y.renderOrder = 1; q.yel = y;
      q.pile = new THREE.Group(); const m = K.mat('#6b4423', { rough: 0.55 }); [[0.044, 0.012], [0.033, 0.037], [0.02, 0.059]].forEach(([r, h], i) => { const b = new THREE.Mesh(cached('wc:poo', () => new THREE.SphereGeometry(1, 16, 10)), m); b.scale.set(r, r * 0.5, r); b.position.set(i === 1 ? 0.004 : 0, h, i === 2 ? 0.004 : 0); q.pile.add(b); }); g.add(y, q.pile); g.position.set(q.u, 0.268, s.D - 0.262); s.frQ.add(g); q.vy = q.vp = 0;
    }
    if (q.pee) q.vy = 1; else q.vy = Math.max(0, q.vy - dt / 1.6); if (q.poo) q.vp = 1; else q.vp = Math.max(0, q.vp - dt / 1.8);
    q.mess.visible = q.vy > 0 || q.vp > 0; q.yel.visible = q.vy > 0; q.yel.scale.set(0.085 * q.vy, 1, 0.105 * q.vy); q.pile.visible = q.vp > 0; q.pile.scale.setScalar(Math.max(0.01, q.vp)); if (!q.poo && q.vp > 0) { q.pile.rotation.y += dt * 9; q.pile.position.y = (q.vp - 1) * 0.04; } else { q.pile.position.y = 0; q.pile.children.forEach((b, i) => { b.visible = i < q.poo; }); }
  }

  /* ---------- the generator ---------- */
  const states = []; SC.wc = states; // SC.wc is there for tests
  Object.defineProperty(SC, 'wcBusy', { get: () => busy });
  const DW = 0.62, DH = 1.85, LIFT = 0.15, TOP = 2.0, LG = 0.1, BINS = 14;
  const REPLY = ['\u201cOccupied!\u201d says a small voice.', '\u201cOne moment, I am on the last page.\u201d'];
  function build(R) {
    const c = R.doors.find((d) => !d.woman), r = R.r, midX = (r.x0 + r.x1) / 2, midZ = (r.z0 + r.z1) / 2, A = !c ? 0 : c.run === 'x' ? (c.z < midZ ? 0 : 180) : c.x > midX ? 270 : 90, turn = A % 180 !== 0;
    const L = turn ? R.d : R.w, S = turn ? R.w : R.d, ox = A === 180 || A === 270 ? R.w : 0, oz = A === 180 || A === 90 ? R.d : 0, ca = Math.round(Math.cos(A * DEG)), sa = Math.round(Math.sin(A * DEG));
    const X = (u, v) => [ox + u * ca + v * sa, oz - u * sa + v * ca], du = !c ? 0.6 : A === 0 ? c.x - r.x0 : A === 180 ? r.x1 - c.x : A === 270 ? c.z - r.z0 : r.z1 - c.z;
    // a frame (a, b) turned by th inside (u, v): a runs along one wall, b goes from that wall into the room
    const frame = (th, ou, ov) => {
      const cs = Math.round(Math.cos(th * DEG)), sn = Math.round(Math.sin(th * DEG)), M = (a, b) => X(ou + a * cs + b * sn, ov - a * sn + b * cs), fa = A + th;
      const W = (a, y, b) => { const p = M(a, b); return [R.x0 + p[0], R.y0 + y, R.z0 + p[1]]; }, F = (wx, wz) => { const x = wx - R.x0 - ox, z = wz - R.z0 - oz, u = x * ca - z * sa - ou, v = x * sa + z * ca - ov; return [u * cs - v * sn, u * sn + v * cs]; };
      const solid = (a0, y0, b0, a1, y1, b1) => { const p = M(a0, b0), q = M(a1, b1); R.solid(Math.min(p[0], q[0]), y0, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y1, Math.max(p[1], q[1])); };
      const fix = (f, a, y, b, rot) => { const p = M(a, b); return R.fixture(Object.assign(f, { x: p[0], y, z: p[1], rot: fa + (rot || 0) })); };
      const loose = (t, a, y, b, rot, o) => { const p = M(a, b); return R.put(t, p[0], y, p[1], fa + (rot || 0), o); };
      const group = (parent) => { const t = new THREE.Group(); t.position.set(ou, 0, ov); t.rotation.y = th * DEG; parent.add(t); return t; };
      return { W, F, solid, fix, loose, group, A: fa };
    };
    // M: the door wall (and the urinals opposite); Q: the two cubicles, on the door wall left of the door; E: basins, on the end wall right of the door; H: dryer, on the other end wall
    const M = frame(0, 0, 0), Q = frame(180, L, S), E = frame(90, 0, S), H = frame(270, L, 0);
    const n = 2, cw = 0.85, FV = S - 1.4, D = S - LG, gu = r.id === 'G-WCW' || r.id === 'F-WCS';
    const b0 = 0.4, nb = 2, bs = 0.7;
    const s = { R, W: M.W, F: M.F, Q, E, H, L, S, D, FV, cw, n, nb, wc: [], ba: [], mi: [], ur: [], pud: [], lamp: true, dry: 0, t: 0, draw: null, dirty: true };

    /* still parts, all in one group */
    const g = new THREE.Group(), wh = C.white(), ch = C.chrome(), bl = C.black(), be = C.beige(), pl = C.plast(), pi = C.pipe();
    const gQ = Q.group(g), gE = E.group(g), gH = H.group(g);
    const fl = new THREE.PlaneGeometry(L, S); fl.rotateX(-PI / 2); fl.translate(L / 2, 0, S / 2); { const p = fl.attributes.position, t = fl.attributes.uv; for (let i = 0; i < 4; i++) t.setXY(i, p.getX(i) / 1.35, p.getZ(i) / 1.35); } put(g, fl, floorMat(), 0, 0.004, 0); if (c) { const w = c.w - 0.09, q = new THREE.PlaneGeometry(w, 0.1); q.rotateX(-PI / 2); q.translate(du, 0, -0.05); const p = q.attributes.position, t = q.attributes.uv; for (let i = 0; i < 4; i++) t.setXY(i, p.getX(i) / 1.35, p.getZ(i) / 1.35); put(g, q, floorMat(), 0, 0.004, 0); }
    const pane = (u0, v0, u1, v1) => { const al = u1 - u0 > v1 - v0, t = 0.026; K.box(gQ, al ? u1 - u0 : t, TOP - LIFT, al ? t : v1 - v0, (u0 + u1) / 2, LIFT, (v0 + v1) / 2, be); Q.solid(al ? u0 : u0 - 0, LIFT, al ? v0 : v0, u1, TOP, v1); };
    const foot = (u, v) => { K.cyl(gQ, 0.011, LIFT + 0.03, u, (LIFT + 0.03) / 2, v, ch, { seg: 8 }); K.cyl(gQ, 0.024, 0.012, u, 0.01, v, bl, { seg: 10 }); };
    for (let i = 0; i <= n; i++) {
      const u = i * cw; if (i) { pane(u - 0.013, FV, u + 0.013, D); K.box(gQ, 0.03, TOP - LIFT + 0.004, 0.012, u, LIFT - 0.002, FV - 0.016, bl); foot(u, FV + 0.06); foot(u, D - 0.3); [0.35, 1.05, 1.8].forEach((y) => K.cyl(gQ, 0.008, 0.034, u, y, FV + 0.05, ch, { axis: 'x', seg: 8 })); }
      const a = i ? u - cw / 2 + DW / 2 : 0, b = i < n ? u + cw / 2 - DW / 2 : u + 0.013; if (b - a > 0.03) { pane(a, FV - 0.013, b, FV + 0.013); K.box(gQ, 0.007, TOP - LIFT - 0.002, 0.03, a + 0.0015, LIFT + 0.001, FV, bl); K.box(gQ, 0.007, TOP - LIFT - 0.002, 0.03, b - 0.0015, LIFT + 0.001, FV, bl); }
    }
    K.box(gQ, n * cw + 0.02, 0.035, 0.035, n * cw / 2 + 0.01, TOP, FV, bl);
    // ledge with the hidden cisterns
    K.box(gQ, n * cw, 1.15, LG, n * cw / 2, 0, D + LG / 2, K.mat('#2b2a2c', { rough: 0.45 })); K.box(gQ, n * cw, 0.02, LG + 0.01, n * cw / 2, 1.15, D + LG / 2 - 0.005, K.mat('#d8c8ae', { rough: 0.35 })); Q.solid(0, 0, D, n * cw, 1.17, S);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * cw, hu = (i + 1) * cw - 0.013; put(gQ, G.bowl(), wh, u, 0, D, PI); [-1, 1].forEach((q) => K.cyl(gQ, 0.012, 0.05, u + q * 0.075, 0.417, D - 0.03, ch, { axis: 'x', seg: 8 }));
      K.box(gQ, 0.24, 0.16, 0.012, u, 0.94, D - 0.006, pl); K.box(gQ, 0.13, 0.11, 0.008, u - 0.04, 0.965, D - 0.014, wh); K.box(gQ, 0.06, 0.11, 0.008, u + 0.07, 0.965, D - 0.014, wh);
      K.box(gQ, 0.012, 0.13, 0.13, hu - 0.006, 0.7, D - 0.66, ch); K.box(gQ, 0.12, 0.01, 0.13, hu - 0.06, 0.825, D - 0.66, ch); K.cyl(gQ, 0.052, 0.1, hu - 0.065, 0.76, D - 0.66, K.mat('#f7f6f2', { rough: 0.95 }), { axis: 'z', seg: 16 }); K.cyl(gQ, 0.018, 0.112, hu - 0.065, 0.76, D - 0.66, K.mat('#6d533a'), { axis: 'z', seg: 10 });
      const cupG = cached('brushcup', () => cup(0.05, 0.056, 0.14, 0.004)); put(gQ, cupG, wh, u + 0.34, 0.006, D - 0.09); K.cyl(gQ, 0.05, 0.004, u + 0.34, 0.007, D - 0.09, wh, { seg: 14 });
    }
    // basins, lamps, dispensers
    const lampM = (s.lampM = SC.patch(new THREE.MeshStandardMaterial({ color: 0xb8b4aa, emissive: 0xffe9c4, emissiveIntensity: 1, roughness: 0.5 }))), lg = new THREE.Group(), lgE = E.group(lg);
    for (let i = 0; i < nb; i++) {
      const u = b0 + i * bs; put(gE, G.basin(), wh, u, 0, 0.003); K.cyl(gE, 0.016, 0.016, u, 0.729, 0.27, ch, { seg: 12 });
      K.cyl(gE, 0.024, 0.085, u, 0.89, 0.072, ch, { seg: 12 }); K.rod(gE, [u, 0.905, 0.08], [u, 0.93, 0.185], 0.013, ch, 10); K.cyl(gE, 0.012, 0.022, u, 0.918, 0.188, ch, { seg: 10 }); K.cyl(gE, 0.01, 0.004, u, 0.805, 0.105, bl, { axis: 'z', seg: 10 });
      K.cyl(gE, 0.03, 0.09, u, 0.585, 0.17, ch, { seg: 12 }); K.cyl(gE, 0.014, 0.16, u, 0.49, 0.17, ch, { seg: 8 }); K.rod(gE, [u, 0.43, 0.17], [u, 0.43, 0.01], 0.014, ch, 8); [-0.09, 0.09].forEach((q) => { K.rod(gE, [u + q, 0.42, 0.01], [u + q, 0.42, 0.05], 0.012, ch, 8); K.rod(gE, [u + q, 0.42, 0.05], [u + q * 0.4, 0.64, 0.09], 0.005, ch, 6); });
      K.box(gE, MW + 0.01, MH + 0.01, 0.006, u, 1.195, 0.004, K.mat('#6d7577', { rough: 0.3 })); [[-0.17, 1.19], [0.17, 1.19], [-0.17, 2.01], [0.17, 2.01]].forEach(([q, y]) => K.box(gE, 0.02, 0.028, 0.022, u + q, y - 0.014, 0.011, ch));
      K.box(gE, 0.58, 0.05, 0.05, u, 2.1, 0.028, K.mat('#d6d3ca', { rough: 0.4 })); K.box(lgE, 0.56, 0.062, 0.055, u, 2.094, 0.075, lampM); [-0.29, 0.29].forEach((q) => K.box(gE, 0.02, 0.075, 0.1, u + q, 2.088, 0.054, pl));
      const d = u + bs / 2; if (i < nb - 1) { K.box(gE, 0.1, 0.2, 0.1, d, 1.09, 0.052, pl); K.box(gE, 0.094, 0.07, 0.085, d, 1.06, 0.045, wh); K.box(gE, 0.06, 0.03, 0.03, d, 1.045, 0.085, K.mat('#c9d2d6', { rough: 0.3 })); s.ba.push({ u, soap: d }); } else s.ba.push({ u });
    }
    // hand dryer on the far end wall, paper towels beside the basins
    const ud = 2.2, up = S - 1.05; K.box(gH, 0.27, 0.3, 0.17, ud, 1.18, 0.087, pl); K.box(gH, 0.25, 0.02, 0.15, ud, 1.48, 0.08, wh); K.cyl(gH, 0.035, 0.06, ud, 1.165, 0.12, ch, { seg: 12, rot: [-0.45, 0, 0] }); K.cyl(gH, 0.026, 0.006, ud, 1.34, 0.173, ch, { axis: 'z', seg: 12 });
    K.box(gE, 0.27, 0.34, 0.11, up, 1.2, 0.057, pl); K.box(gE, 0.2, 0.012, 0.05, up, 1.197, 0.06, bl); K.box(gE, 0.2, 0.06, 0.003, up, 1.145, 0.062, K.mat('#e9e4d6', { rough: 0.95 }), { rot: [-0.18, 0, 0] }); K.box(gE, 0.05, 0.05, 0.004, up, 1.42, 0.113, K.mat('#4f8fb0', { rough: 0.4 }));
    // three urinals on the wall opposite the door
    [1.3, 1.88, 2.46].forEach((u) => { put(g, G.urinal(), wh, u, 0, S, PI); put(g, G.urinalBack(), wh, u, 0.6, S, PI); K.cyl(g, 0.012, 0.004, u, 0.49, S - 0.13, ch, { seg: 10 }); K.box(g, 0.09, 0.13, 0.012, u, 1.14, S - 0.006, pl); K.box(g, 0.055, 0.075, 0.004, u, 1.17, S - 0.0135, bl); K.cyl(g, 0.014, 0.12, u, 0.34, S - 0.03, ch, { seg: 8 }); s.ur.push({ u, near: 0, run: 0 }); });
    const nu = s.ur.length;
    // short tiled screen wall between the radiator and the urinals, tiled like the walls
    [[0, 1.05, '#2b2a2c', 0.45], [1.05, 2.1, '#dccbb0', 0.55], [2.1, R.h, '#ebe8e1', 0.8]].forEach(([y0, y1, hex, ro]) => K.box(g, 0.1, y1 - y0, 0.5, 1.01, y0, S - 0.25, K.mat(hex, { rough: ro }))); M.solid(0.96, 0, S - 0.5, 1.06, R.h, S);
    // radiator, pipes and shelf on the opposite wall, beside the basins
    const rv = 0.44, rw = 0.62; K.box(g, rw, 0.6, 0.07, rv, 0.16, S - 0.075, pi); for (let i = 0; i < 16; i++) K.box(g, 0.018, 0.56, 0.012, rv - rw / 2 + 0.035 + i * (rw - 0.07) / 15, 0.18, S - 0.114, pi); K.box(g, rw + 0.01, 0.012, 0.09, rv, 0.76, S - 0.075, pi);
    [0.07, 0.13].forEach((q, i) => { const u = rv + rw / 2 + q; K.cyl(g, 0.011, R.h - (i ? 0.7 : 0.2), u, (R.h + (i ? 0.7 : 0.2)) / 2, S - 0.05, pi, { seg: 8 }); K.rod(g, [u, i ? 0.7 : 0.2, S - 0.05], [rv + rw / 2 - 0.02, i ? 0.7 : 0.2, S - 0.06], 0.011, pi, 8); }); K.cyl(g, 0.022, 0.05, rv + rw / 2 + 0.05, 0.7, S - 0.05, wh, { axis: 'x', seg: 10 }); M.solid(rv - rw / 2, 0.14, S - 0.125, rv + rw / 2, 0.78, S);
    K.box(g, 0.62, 0.022, 0.2, rv, 1.24, S - 0.1, pl); [-0.25, 0.25].forEach((q) => K.box(g, 0.012, 0.05, 0.16, rv + q, 1.19, S - 0.085, ch)); M.solid(rv - 0.31, 1.24, S - 0.2, rv + 0.31, 1.262, S);
    // floor drain, air vent
    K.box(g, 0.13, 0.003, 0.13, 0.75, 0.0045, 1.9, ch); K.cyl(g, 0.045, 0.002, 0.75, 0.0085, 1.9, K.mat('#5b5f61', { rough: 0.3, metal: 0.7 }), { seg: 14 });
    K.box(g, 0.5, 0.02, 0.3, L - 0.65, R.h - 0.02, S - 0.6, pl); for (let i = 0; i < 9; i++) K.box(g, 0.46, 0.006, 0.012, L - 0.65, R.h - 0.026, S - 0.72 + i * 0.03, K.mat('#7d7f7e'));
    // high window above the urinals
    const wv = 1.9, wW = 1.0, w0 = 2.2, wH = 0.58; [[0, 0.05], [wH - 0.05, 0.05]].forEach(([y, h]) => K.box(g, wW, h, 0.05, wv, w0 + y, S - 0.025, wh)); [-1, 0, 1].forEach((q) => K.box(g, 0.05, wH, 0.05, wv + q * (wW / 2 - 0.025), w0, S - 0.025, wh)); K.box(g, wW + 0.06, 0.02, 0.09, wv, w0 - 0.02, S - 0.045, wh);
    const sky = (s.sky = cached('sky', () => SC.patch(new THREE.MeshStandardMaterial({ color: 0x9fb2bd, emissive: 0xc4dcec, emissiveIntensity: 0.5, roughness: 0.3 })))); K.box(lg, wW / 2 - 0.06, wH - 0.08, 0.01, wv - wW / 4, w0 + 0.04, S - 0.02, sky);
    const still = pack(g); K.bake(lg).children.slice().forEach((m) => still.add(m)); R.add(still, ox, 0, oz, A);

    /* moving parts: many of the same in one mesh */
    const fr = R.add(new THREE.Group(), ox, 0, oz, A), inst = (geo, mat, k) => { const m = new THREE.InstancedMesh(geo, SC.patch(mat), k); m.frustumCulled = false; for (let i = 0; i < k; i++) m.setMatrixAt(i, mtx(0, -9, 0, 0, 0, 0, 0, 0, 0)); fr.add(m); return m; }; s.fr = fr; const frQ = Q.group(fr), frE = E.group(fr); s.frQ = frQ;
    const leaf = cached('leaf', () => { const t = new THREE.Group(), w = DW - 0.012; K.box(t, w, DH, 0.024, w / 2, 0, 0, C.beige()); [[0.003, 0.007], [w - 0.003, 0.007]].forEach(([x, k]) => K.box(t, k, DH, 0.028, x, 0, 0, C.black())); [0.004, DH - 0.004].forEach((y) => K.box(t, w, 0.007, 0.028, w / 2, y - 0.0035, 0, C.black())); [0.25, 1.55].forEach((y) => K.cyl(t, 0.011, 0.09, 0, y, 0, C.grey(), { seg: 8 })); [-1, 1].forEach((q) => { K.cyl(t, 0.034, 0.008, w - 0.065, 0.92, q * 0.016, C.grey(), { axis: 'z', seg: 14 }); K.cyl(t, 0.01, 0.03, w - 0.065, 0.84, q * 0.025, C.grey(), { axis: 'z', seg: 8 }); K.sphere(t, 0.02, w - 0.065, 0.84, q * 0.045, C.grey()); }); K.box(t, 0.012, 0.045, 0.016, w - 0.065, 0.9, 0.028, C.grey()); K.cyl(t, 0.007, 0.05, w / 2, 1.6, 0.035, C.grey(), { axis: 'z', seg: 8 }); return pack(t, true).children[0]; });
    const I = (s.I = { door: inst(leaf.geometry, leaf.material, n), sign: inst(cached('sign', () => { const q = new THREE.CylinderGeometry(0.022, 0.022, 0.0415, 14); q.rotateX(PI / 2); return q; }), cached('signM', () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })), n),
      seat: inst(G.seat(), wh, n), lid: inst(G.lid(), wh, n), swirl: inst(G.disc(), cached('swirlM', () => new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.85, roughness: 0.08, depthWrite: false, color: 0xcfe4ea, map: K.canvasTex('wc:swirl', 128, 128, (q, w) => { q.fillStyle = '#d5e8ee'; q.fillRect(0, 0, w, w); q.translate(w / 2, w / 2); q.lineWidth = 3; for (let k = 0; k < 5; k++) { q.rotate(2 * PI / 5); q.strokeStyle = k % 2 ? 'rgba(255,255,255,.9)' : 'rgba(110,160,180,.45)'; q.beginPath(); for (let j = 0; j < 30; j++) { const a = j * 0.13, e = 4 + j * 2; q.lineTo(Math.cos(a) * e, Math.sin(a) * e); } q.stroke(); } }) })), n),
      strip: inst(G.unit(), K.mat('#f7f6f2', { rough: 0.95 }), n * 2), lever: inst(cached('lever', () => { const t = new THREE.Group(); K.cyl(t, 0.022, 0.018, 0, 0.009, 0, C.chrome(), { seg: 12 }); K.box(t, 0.018, 0.01, 0.085, 0, 0.014, 0.045, C.chrome()); return pack(t).children[0].geometry; }), vm().m, nb),
      stream: inst(G.stream(), K.mat('#d9edf5', { rough: 0.05, opacity: 0.6 }), nb), water: inst(G.basinWater(), K.mat('#a5d0de', { rough: 0.04, opacity: 0.55 }), nb), plug: inst(cached('plug', () => { const q = new THREE.CylinderGeometry(0.02, 0.018, 0.012, 14); return q; }), K.mat('#2c2c30', { rough: 0.5 }), nb),
      pud: inst(G.puddle(), K.mat('#b9ccd4', { rough: 0.02, opacity: 0.32 }), nb + 2), led: inst(cached('led', () => new THREE.BoxGeometry(0.004, 0.012, 0.012)), cached('ledM', () => new THREE.MeshBasicMaterial({ color: 0xffffff })), nu) });
    frQ.add(I.door, I.sign, I.seat, I.lid, I.swirl, I.strip); frE.add(I.lever, I.stream, I.water, I.plug);
    I.stream.visible = I.water.visible = I.pud.visible = false; const tint = new THREE.Color();
    for (let i = 0; i < nb + 2; i++) s.pud.push({ u: i < nb ? 0.62 : 0, v: i < nb ? S - b0 - i * bs : 0.62, s: 0, grow: 0 });
    s.ur.forEach((q, i) => { I.led.setMatrixAt(i, mtx(q.u, 1.225, S - 0.0165, 0, PI / 2)); I.led.setColorAt(i, tint.set(0x3a0c0c)); });
    s.led = (i, on) => { I.led.setColorAt(i, tint.set(on ? 0xff2a1c : 0x3a0c0c)); I.led.instanceColor.needsUpdate = true; };

    /* cubicles */
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * cw, hu = u - DW / 2 + 0.006, q = { i, u, k: 0, open: false, lock: false, knock: 0, lid: 0, a: 0, b: 0, fl: 0, rot: 0, len: 0, busy: false, pee: 0, poo: 0 }; s.wc.push(q);
      const place = () => { I.door.setMatrixAt(i, mtx(hu, LIFT, FV, 0, -q.k * 88 * DEG)); I.door.instanceMatrix.needsUpdate = true; M5.copy(M4); I.sign.setMatrixAt(i, M5.multiply(mtx(DW - 0.012 - 0.065, 0.985, 0))); I.sign.instanceMatrix.needsUpdate = true; if (q.msg) { q.msg.position.set(hu, LIFT, FV); q.msg.rotation.y = -q.k * 88 * DEG; } };
      const sign = () => { I.sign.setColorAt(i, tint.set(q.lock ? 0xc81e1e : 0x2d9d4a).convertSRGBToLinear()); I.sign.instanceColor.needsUpdate = true; };
      const inside = () => { const p = Q.F(SC.player.pos.x, SC.player.pos.z); return p[1] > FV && Math.abs(p[0] - u) < cw / 2; }, box = [[DW - 0.012, DH, 0.028, (DW - 0.012) / 2, 0, 0]], P = Q.W(u, 1, FV);
      const swing = (o, sec) => { if (q.busy) return; q.busy = true; q.open = o; const k0 = q.k; q.f.setBoxes([]); SC.sound(o ? 'door' : 'doorclose', { at: P, vol: 0.45 }); SC.animate(sec || 0.45, (k) => { q.k = k0 + ((o ? 1 : 0) - k0) * k; place(); }, () => { q.busy = false; q.f.rot = Q.A - q.k * 88; q.f.setBoxes(box); }); };
      const lock = (o) => { q.lock = o; sign(); SC.sound('click', { at: P }); }, atLock = (h) => h && h.local && h.local.x > DW - 0.24 && h.local.y > 0.72 && h.local.y < 1.15;
      q.use = (f, h) => {
        if (q.busy) return; if (!q.open && inside()) { if (atLock(h)) { lock(!q.lock); return; } if (q.lock) lock(false); swing(true); return; }
        if (q.lock) { SC.sound('knock', { at: P }); const m = q.knock++; if (q.ghost) { if (m < 2) SC.after(0.9, () => { SC.sound('knock', { at: P, vol: 0.4 }); SC.say(REPLY[m]); }); else if (m === 2) SC.after(0.6, () => { flush(q); SC.after(2.2, () => { q.ghost = false; lock(false); swing(true, 1.6); SC.say('Nobody there. Only a duck, looking innocent.'); }); }); } else SC.say('Occupied'); return; }
        swing(!q.open);
      };
      q.f = Q.fix({ name: () => 'Cubicle ' + (i + 1), boxes: box, use: q.use, tip: (f, a) => (q.lock && !inside() ? 'Occupied. E: knock' : q.open ? 'E: close' : inside() ? (atLock(a) ? (q.lock ? 'E: unlock' : 'E: lock') : 'E: open') : 'E: open'), hit: (f, rec, v) => SC.sound('wood', { at: P, vol: clamp(v / 8, 0.1, 0.8) }) }, hu, LIFT, FV, 0); q.swing = swing; q.setLock = lock;
      if (gu && i === 1) { q.lock = q.ghost = true; }
      // the door is the same for everybody [open, locked]; a door that is still swinging follows afterwards
      let wish = null; const follow = () => { if (wish == null || q.busy) { if (wish != null) SC.after(0.2, follow); return; } const o = wish; wish = null; if (q.open !== o) swing(o); };
      if (SC.friends && SC.friends.sync) SC.friends.sync('wc:' + q.f.nid, () => [wish != null ? +wish : +q.open, +q.lock], (v) => { if (!Array.isArray(v) || v.length !== 2 || !v.every((b) => b === 0 || b === 1)) return false; if (!!v[1] !== q.lock) lock(!!v[1]); wish = !!v[0]; follow(); return true; });
      if (i === n - 1) { q.msg = new THREE.Group(); K.decal(q.msg, 0.4, 0.4, DW / 2, 1.28, 0.0135, 'wc:msg', (e, w, h) => { e.clearRect(0, 0, w, h); e.strokeStyle = e.fillStyle = '#2b3f8c'; e.lineWidth = 5; e.lineCap = 'round'; e.textAlign = 'center'; e.save(); e.translate(w / 2, 0); e.rotate(-0.05); e.font = 'italic bold 30px "Segoe Print","Comic Sans MS",cursive'; ['You found the', 'quietest classroom', 'in the building.'].forEach((t, k) => e.fillText(t, 0, 62 + k * 42)); e.fillStyle = '#a02c5c'; e.font = 'italic bold 27px "Segoe Print","Comic Sans MS",cursive'; e.fillText('Today will be good. Promise!', 0, 206); e.restore(); e.strokeStyle = '#2b3f8c'; e.beginPath(); e.arc(w / 2, h * 0.73, 42, 0, 7); e.stroke(); e.beginPath(); e.arc(w / 2, h * 0.735, 24, 0.3, PI - 0.3); e.stroke(); [-14, 14].forEach((x) => { e.beginPath(); e.arc(w / 2 + x, h * 0.71, 4, 0, 7); e.fillStyle = '#2b3f8c'; e.fill(); }); }, { px: 384, alpha: true }); frQ.add(q.msg); }
      place(); sign();

      const setLid = () => { I.lid.setMatrixAt(i, mtx(u, 0.408, D - 0.018, 0, PI).multiply(new THREE.Matrix4().makeRotationX(-q.a * 97 * DEG))); I.seat.setMatrixAt(i, mtx(u, 0.408, D - 0.018, 0, PI).multiply(new THREE.Matrix4().makeRotationX(-q.b * 93 * DEG))); I.lid.instanceMatrix.needsUpdate = I.seat.instanceMatrix.needsUpdate = true; };
      const T = Q.W(u, 0.42, D - 0.25), low = [0.36, 0.445, 0.47, 0, 0, 0.24];
      const aim = (h) => { const l = h && h.local, bowl = l && l.y < 0.47; return bowl && q.lid === 2 ? 'pee' : bowl && (q.lid === 1 || (l.y < 0.36 && l.z > 0.4)) ? 'sit' : ''; }; // on the bowl or on the lid
      q.seat = Q.fix({ name: 'Toilet', boxes: [low], tip: (f, a) => ({ pee: busy ? 'walk away to stop' : 'E: pee', sit: 'E: sit down' })[aim(a)] || ['E: lift the lid', 'E: lift the seat', 'E: close it'][q.lid],
        use: (f, h) => { const w = aim(h); if (w) { if (SC.remoteUse) { if (w === 'pee') heard(q, T); } else if (w === 'pee') pee(s, q, false); else sitDown(s, q, T, -(180 - (Q.A + 180)) * DEG); return; } q.lid = (q.lid + 1) % 3; const a0 = q.a, b0 = q.b, a1 = q.lid ? 1 : 0, b1 = q.lid === 2 ? 1 : 0; f.setBoxes(q.lid ? [low, [0.36, 0.42, 0.05, 0, 0.445, 0.03]] : [low]); if (q.lid) SC.sound('plastic', { at: T, vol: 0.3 }); SC.animate(q.lid ? 0.4 : 0.5, (k) => { k = q.lid ? k : k * k; q.a = a0 + (a1 - a0) * k; q.b = b0 + (b1 - b0) * k; setLid(); }, () => { if (!q.lid) SC.sound('plastic', { at: T, vol: 0.9 }); }); },
        hit: (f, rec, v) => { if (q.lid && rec.y > R.y0 + 0.3) { splash([T[0], T[1] - 0.05, T[2]], 14, 1.4, R.y0); SC.sound('water', { at: T, vol: 0.5 }); } else SC.sound('plastic', { at: T, vol: clamp(v / 8, 0.1, 0.8) }); } }, u, 0, D, 180);
      if (SC.friends && SC.friends.sync) SC.friends.sync('bowl:' + q.seat.nid, () => [q.pee, q.poo], (v, from, reset) => { if (!Array.isArray(v) || v.length !== 2 || !(v[0] === 0 || v[0] === 1) || !(Number.isInteger(v[1]) && v[1] >= 0 && v[1] <= 3)) return false; if (v[1] === q.poo + 1 && !reset) plop(T); q.pee = v[0]; q.poo = v[1]; return true; }, () => T);
      q.flush = Q.fix({ name: 'Flush', pick: [0.25, 0.17, 0.05, 0, 0, 0.02], solid: false, tip: 'E: flush', use: () => flush(q) }, u, 0.935, D, 180);
      const H = Q.W(hu + DW, 0.76, D - 0.66), setStrip = () => { const uu = (i + 1) * cw - 0.013 - 0.065 - 0.052, a = Math.min(q.len, 0.745), b = q.len - a; I.strip.setMatrixAt(i * 2, mtx(uu, 0.76, D - 0.66, 0, 0, 0, 0.002, Math.max(a, 0.05), 0.098)); I.strip.setMatrixAt(i * 2 + 1, b > 0.01 ? mtx(uu - b / 2, 0.016, D - 0.66, 0, 0, 0, b, 0.004, 0.098) : mtx(0, -9, 0, 0, 0, 0, 0, 0, 0)); I.strip.instanceMatrix.needsUpdate = true; };
      q.roll = Q.fix({ name: 'Toilet paper', pick: [0.15, 0.16, 0.13, 0, 0, 0.065], solid: false, tip: () => (q.len > 1.05 ? 'E: tear it off' : 'E: unroll'),
        use: () => { SC.sound('paper', { at: H }); if (q.len > 1.05) { q.len = 0; setStrip(); const p = Q.W((i + 1) * cw - 0.2, 0.55, D - 0.72); SC.spawn('wc_towel', p[0], p[1], p[2], { colors: { main: '#f7f6f2' }, name: 'Piece of paper' }, [0, 0.4, 0]); SC.say('Rrrip'); return; } const l = q.len; SC.animate(0.45, (k) => { q.len = l + 0.28 * k; setStrip(); }); } }, (i + 1) * cw - 0.013, 0.69, D - 0.66, 270);
      setLid(); setStrip(); Q.loose('wc_brush', u + 0.34, 0.013, D - 0.09, 0); if (i % 2 === 0) Q.loose('wc_roll', u - 0.3, 1.172, D + 0.05, 0);
    }
    function flush(q) { q.pee = q.poo = 0; if (q.fl > 0) return; q.fl = 3.6; const p = Q.W(q.u, 0.4, D - 0.26); SC.sound('flush', { at: p }); }
    s.flush = flush;

    /* basins, taps, mirrors, soap */
    s.ba.forEach((b, i) => {
      Object.assign(b, { i, tap: 0, lv: 0, plug: false, lev: 0, hot: 0, drip: 0, leak: i === nb - 1 }); const u = b.u, o = E.W(u, 0.91, 0.19);
      const setTap = () => { I.lever.setMatrixAt(i, mtx(u, 0.932, 0.072, -0.12 - b.lv * 0.38, (b.tap === 2 ? 0.6 : b.tap === 1 ? -0.35 : 0) * b.lv)); I.lever.instanceMatrix.needsUpdate = true; }, setPlug = () => { I.plug.setMatrixAt(i, b.plug ? mtx(u, 0.742, 0.27) : mtx(u - 0.19, 0.858, 0.075, 0, 0, 0)); I.plug.instanceMatrix.needsUpdate = true; };
      b.tapF = E.fix({ name: b.leak ? 'Leaking tap' : 'Tap', pick: [0.1, 0.17, 0.2, 0, 0, 0.1], solid: false, tip: () => ['E: cold water', 'E: hot water', 'E: turn it off'][b.tap], use: () => { const was = b.tap; b.tap = (b.tap + 1) % 3; SC.sound('click', { at: o, vol: 0.4 }); if (!b.tap && was) { SC.animate(0.2, (k) => { b.lv = 1 - k; setTap(); }); if (b.leak) SC.say('It never closes completely. Drip. Drip.'); } else SC.animate(0.2, (k) => { b.lv = Math.max(b.lv, k); setTap(); }); } }, u, 0.845, 0.02);
      b.bowl = E.fix({ name: 'Wash basin', boxes: [[0.4, 0.1, 0.34, 0, 0.627, 0.24], [0.07, 0.22, 0.47, -0.245, 0.632, 0.235], [0.07, 0.22, 0.47, 0.245, 0.632, 0.235], [0.56, 0.22, 0.125, 0, 0.632, 0.0625], [0.44, 0.22, 0.045, 0, 0.632, 0.448]], tip: () => (b.plug ? 'E: pull the plug' : 'E: put the plug in'), use: () => { b.plug = !b.plug; setPlug(); SC.sound(b.plug ? 'cork' : 'gulp', { at: o, vol: 0.6 }); }, hit: (f, rec, v) => SC.sound('glass', { at: o, vol: clamp(v / 9, 0.05, 0.5) }) }, u, 0, 0);
      if (b.soap) { const p = E.W(b.soap, 1.02, 0.12); b.soapF = E.fix({ name: 'Soap', pick: [0.11, 0.24, 0.11, 0, 0, 0.055], tip: 'E: press', use: () => { SC.sound('plastic', { at: p, vol: 0.4 }); bubbles(p, s.ba.some((z) => z.tap && Math.abs(z.u - b.soap) < 0.6) ? 26 : 12, 0.06); } }, b.soap, 1.04, 0); }
      const mm = mirrorMat(), me = new THREE.Mesh(cached('mplane', () => new THREE.PlaneGeometry(MW, MH)), mm); me.position.set(u, 1.6, 0.0085); frE.add(me); const m = { i, u, mat: mm, fog: 0, on: false, has: 0 }; s.mi.push(m); maskOf(m);
      m.f = E.fix({ name: 'Mirror', pick: [MW, MH, 0.02, 0, 0, 0.008], tip: () => (s.draw ? 'E: stop drawing' : m.fog > 0.15 ? 'E: draw with your finger' : 'E: breathe on the glass'), use: () => { if (s.draw) { s.draw = null; return; } if (m.fog > 0.15) { s.draw = { m, x: null }; SC.say('Look around to draw. Press E to stop.'); return; } clean(m); m.breath = 0.75; SC.sound('whoosh', { at: E.W(u, 1.6, 0.1), vol: 0.2 }); } }, u, 1.2, 0);
      setTap(); setPlug();
    });
    E.fix({ name: 'Mirror lamps', pick: [bs * (nb - 1) + 0.6, 0.11, 0.12, bs * (nb - 1) / 2, 0, 0.06], solid: false, tip: 'E: on or off', use: () => { s.lamp = !s.lamp; lampM.emissiveIntensity = s.lamp ? 1 : 0.04; SC.sound('switch', { at: E.W(b0, 2.1, 0.1) }); } }, b0, 2.075, 0);
    s.dryer = H.fix({ name: 'Hand dryer', solid: false, pick: [0.27, 0.35, 0.18, 0, 0, 0.09], tip: () => (s.dry > 0 ? 'E: stop' : 'E: start'), use: () => { s.dry = s.dry > 0 ? 0 : 7; SC.sound('click', { at: H.W(ud, 1.3, 0.1) }); } }, ud, 1.15, 0); s.ud = ud; s.towels = [];
    s.paper = E.fix({ name: 'Paper towels', pick: [0.27, 0.42, 0.12, 0, 0, 0.06], tip: 'E: pull one', use: () => { const p = E.W(up, 1.02, 0.17), d = E.W(up + rnd(-0.3, 0.3), 0, 1); SC.sound('paper', { at: p }); while (s.towels.length >= BINS) SC.remove(s.towels.shift()); s.towels.push(SC.spawn('wc_towel', p[0], p[1], p[2], {}, [(d[0] - p[0]) * 0.8, 0.5, (d[2] - p[2]) * 0.8])); } }, up, 1.13, 0);

    /* urinals, radiator, window */
    s.ur.forEach((q, i) => { const p = M.W(q.u, 0.95, S - 0.12); q.go = () => { if (q.run > 0) return; q.run = 2; SC.sound('water', { at: p, vol: 0.6 }); }; q.f = M.fix({ name: 'Urinal', boxes: [[0.35, 0.3, 0.32, 0, 0.36, 0.16], [0.35, 0.34, 0.08, 0, 0.66, 0.04]], pick: [0.1, 0.14, 0.04, 0, 1.135, 0.015], tip: (f, a) => (a && a.local && a.local.y > 1.1 ? 'E: wave at the sensor' : busy ? 'walk away to stop' : 'E: pee'), use: (f, h) => { if (h && h.local && h.local.y > 1.1) { s.led(i, true); SC.sound('beep', { at: p, vol: 0.2 }); q.go(); } else if (SC.remoteUse) { heard(q, p); SC.after(5, () => q.go()); } else pee(s, q, true); } }, q.u, 0, S, 180); });
    s.rad = M.fix({ name: 'Radiator', boxes: [], pick: [rw, 0.62, 0.03, 0, 0, 0.12], tip: 'E: knock on it', use: () => { SC.sound('metal', { at: M.W(rv, 0.5, S - 0.1), vol: 0.6 }); SC.say('Clong. Nice and warm.'); for (let i = 0; i < 8; i++) puff(M.W(rv + rnd(-0.28, 0.28), 0.8, S - 0.1), [0, rnd(0.2, 0.4), 0], 2, 0.16, 0, STEAM, 0.12, 0); } }, rv, 0.15, S, 180);
    const sash = new THREE.Group(), sg = new THREE.Group(), sw = wW / 2 - 0.04, sh = wH - 0.08; [[0, 0.045], [sh - 0.045, 0.045]].forEach(([y, h]) => K.box(sg, sw, h, 0.035, 0, y, 0, wh)); [-1, 1].forEach((q) => K.box(sg, 0.045, sh, 0.035, q * (sw / 2 - 0.0225), 0, 0, wh)); K.box(sg, 0.02, 0.09, 0.03, 0, sh - 0.06, 0.03, ch); K.box(sg, sw - 0.08, sh - 0.08, 0.008, 0, 0.04, 0, sky); pack(sg, true).children.slice().forEach((m) => sash.add(m)); const hold = new THREE.Group(); hold.add(sash);
    s.win = M.fix({ name: 'Window', obj: hold, boxes: [], pick: [sw, sh + 0.05, 0.08, 0, 0, 0.02], tip: () => (s.wo ? 'E: close' : 'E: tilt open'), use: () => { s.wo = !s.wo; const a = sash.rotation.x, b = s.wo ? 0.3 : 0; SC.sound('click', { at: M.W(wv, 2.4, S) }); if (s.wo) SC.after(0.5, () => SC.sound('whistle', { at: M.W(wv, 2.4, S), vol: 0.12 })); SC.animate(0.5, (k) => { sash.rotation.x = a + (b - a) * k; }); } }, wv + wW / 4, w0 + 0.04, S - 0.04, 180);

    /* loose things */
    M.loose('wc_roll', 0.24, 1.264, S - 0.1, 0); M.loose('wc_roll', 0.4, 1.264, S - 0.1, 30); M.loose('wc_hairdryer', 0.61, 1.264, S - 0.1, 95);
    s.ducks = [E.loose('wc_duck', s.ba[0].u + 0.02, 0.729, 0.27, 200)]; if (gu) s.ducks.push(Q.loose('wc_duck', s.wc[1].u, 0.447, D - 0.25, 180));
    E.loose('wc_bin', b0 + bs / 2, 0.006, 0.17, 0); M.loose('wc_bucket', L - 0.17, 0.006, S - 0.33, 0).data.dry = true; M.loose('wc_mop', L - 0.17, 0.006, S - 0.09, 0); M.loose('wc_sign', 0.21, 0.006, 1.12, 25);
    states.push(s);
  }

  /* ---------- every frame, only in rooms the player can see from near ---------- */
  const look = new THREE.Vector3();
  function live(s, dt) {
    const p = SC.player, f = s.F(p.pos.x, p.pos.z), fe = s.E.F(p.pos.x, p.pos.z), I = s.I, W = s.W, y0 = s.R.y0; s.t += dt;
    const here = p.room === s.R.r, sp = Math.hypot(p.vel.x, p.vel.z);
    // flushing
    s.wc.forEach((q) => {
      showBowl(s, q, dt); if (q.fl <= 0 && q.still) return; q.fl = Math.max(0, q.fl - dt); const k = q.fl > 0 ? Math.sin(clamp((3.6 - q.fl) / 3.6, 0, 1) * PI) : 0; q.rot += dt * k * 15; const e = 0.075 + k * 0.03; q.still = q.fl <= 0;
      I.swirl.setMatrixAt(q.i, mtx(q.u, 0.262 + k * 0.05, s.D - 0.262, 0, -q.rot, 0, e, 1, e * 1.25)); I.swirl.instanceMatrix.needsUpdate = true;
      if (k > 0.25 && Math.random() < dt * 50) { const a = q.rot + rnd(0, 1), w = s.Q.W(q.u + Math.cos(a) * 0.1, 0.385, s.D - 0.27 + Math.sin(a) * 0.12); puff(w, [rnd(-0.1, 0.1), -0.3, rnd(-0.1, 0.1)], 0.18, 0.014, 2, WATER, 0.7, -3); }
    });
    // taps and basins
    let run = false, wet = false;
    s.ba.forEach((b, i) => {
      const top = 0.737 + b.lev * 0.106, o = s.E.W(b.u, 0.91, 0.19), low = b.lev > 0.02 ? top : 0.745, m = s.mi[i];
      hum(s, 'tap' + i, b.tap > 0, 'water', { at: o, vol: 0.45, every: 0.9 }, dt);
      if (b.tap) {
        run = true;
        if (Math.random() < dt * 45) splash([o[0], y0 + low, o[2]], 1, 0.7, y0 + low - 0.02);
        if (b.tap === 2) { b.hot += dt; if (Math.random() < dt * 14) puff([o[0] + rnd(-0.08, 0.08), y0 + low + 0.04, o[2] + rnd(-0.06, 0.06)], [rnd(-0.05, 0.05), rnd(0.25, 0.45), rnd(-0.05, 0.05)], rnd(1.6, 2.6), rnd(0.14, 0.26), 0, STEAM, 0.3, 0); } else b.hot = 0;
        if (b.plug) { b.lev += dt / 9; if (b.lev >= 1) { b.lev = 1; const q = s.pud[i]; q.s = Math.min(1, q.s + dt / 14); q.grow = 0; b.over = 1; if (Math.random() < dt * 40) { const a = rnd(-0.24, 0.24), w = s.E.W(b.u + a, 0.84, 0.475 - a * a * 2), t = s.E.W(b.u + a, 0.84, 1), k = 0.22; puff(w, [(t[0] - w[0]) * k, 0, (t[2] - w[2]) * k], 0.8, rnd(0.01, 0.018), 2, WATER, 0.75, -9.8, y0); } if (!b.told) { b.told = true; SC.say('The basin overflows'); } } }
        const h = SC.held; if (h && h.type === 'wc_bucket' && h.data.dry) { const w = s.E.W(b.u, 0, 0.3); if (Math.hypot(h.x - w[0], h.z - w[2]) < 0.75) { h.data.fill = (h.data.fill || 0) + dt / 2; if (h.data.fill >= 1) { h.data.dry = false; SC.say('The bucket is full'); } } }
      } else { b.hot = 0; if (b.leak) { b.drip -= dt; if (b.drip <= 0) { b.drip = 1.7; puff(s.E.W(b.u, 0.905, 0.19), [0, 0, 0], 0.4, 0.013, 2, WATER, 0.9, -9.8, y0 + low); SC.after(0.19, () => { if (s.R.r.seen !== 2) return; splash([o[0], y0 + low, o[2]], 3, 0.45, y0 + low - 0.01); SC.sound('tick', { at: o, vol: 0.14 }); }); if (b.plug) b.lev = Math.min(0.98, b.lev + 0.004); } } }
      if (!b.plug && b.lev > 0) { b.lev = Math.max(0, b.lev - dt / 4); b.told = false; }
      if (b.lev > 0.015) wet = true;
      const len = 0.908 - low; I.stream.setMatrixAt(i, b.tap ? mtx(b.u, 0.908, 0.188, 0, s.t * 9, 0, 1 + 0.12 * Math.sin(s.t * 31), len, 1 + 0.12 * Math.cos(s.t * 27)) : mtx(0, -9, 0, 0, 0, 0, 0, 0, 0));
      const e = 0.62 + b.lev * 0.4; I.water.setMatrixAt(i, b.lev > 0.015 ? mtx(b.u, top + 0.0012 * Math.sin(s.t * 6), 0.279, 0, 0, 0, e, 1, e) : mtx(0, -9, 0, 0, 0, 0, 0, 0, 0));
      // steam settles on the mirror above and a little on its neighbours
      const near = s.ba[i - 1] && s.ba[i - 1].hot > 6 || s.ba[i + 1] && s.ba[i + 1].hot > 6; let t = b.hot > 2.5 ? 1 : near ? 0.5 : 0; if (m.breath > 0) { m.breath -= dt * 1.5; m.fog = Math.min(0.7, m.fog + dt * 1.4); } else m.fog += t > m.fog ? dt / 7 : -dt / (s.draw && s.draw.m === m ? 400 : 45); m.fog = clamp(m.fog, 0, 1); if (m.fog <= 0.01 && m.drawn) clean(m); m.mat.uniforms.fog.value = m.fog;
    });
    if (run || I.stream.visible) { I.stream.instanceMatrix.needsUpdate = true; I.stream.visible = run; } if (wet || I.water.visible) { I.water.instanceMatrix.needsUpdate = true; I.water.visible = wet; }
    // a duck in a filled basin swims
    if (wet) s.ducks.forEach((d) => { if (d.gone || d === SC.held) return; const q = s.E.F(d.x, d.z), b = s.ba.find((z) => z.lev > 0.12 && Math.hypot(z.u - q[0], 0.28 - q[1]) < 0.2); if (!b || d.y < y0 + 0.68 || d.y > y0 + 1.0) return; if (!d.obj) { SC.promote(d); return; } if (!d.b) return; const v = d.b.velocity, k = y0 + 0.737 + b.lev * 0.106 - 0.026 + 0.004 * Math.sin(s.t * 3) - d.y; if (k < -0.06) return; d.b.wakeUp(); v.y = k * 7 + 0.16; const c = s.E.W(b.u, 0, 0.28); v.x += ((c[0] - d.x) * 1.5 - v.x) * dt * 2; v.z += ((c[2] - d.z) * 1.5 - v.z) * dt * 2; const a = 1 / 60; d.b.angularVelocity.set(0, 0.5 + (b.tap ? 0.8 : 0), 0); d.quat.setFromAxisAngle(look.set(0, 1, 0), (d.data.a = (d.data.a || 3.5) + a * 0.6)); d.b.quaternion.set(d.quat.x, d.quat.y, d.quat.z, d.quat.w); });
    // puddles
    let any = false, step = false; s.pud.forEach((q, i) => { if (q.grow) { q.s = Math.min(0.75, q.s + dt * 1.6); if (q.s >= 0.75) q.grow = 0; } else if (q.s > 0 && !(s.ba[i] && s.ba[i].tap && s.ba[i].lev >= 1)) q.s = Math.max(0, q.s - dt / 70); const e = Math.sqrt(q.s) * 0.62; any = any || q.s > 0; I.pud.setMatrixAt(i, q.s > 0 ? mtx(q.u, 0.0062 + i * 0.0004, q.v, 0, i * 1.3, 0, e, 1, e * 0.8) : mtx(0, -9, 0, 0, 0, 0, 0, 0, 0)); if (here && q.s > 0.08 && Math.hypot(f[0] - q.u, (f[1] - q.v) / 0.8) < e + 0.08) step = true; });
    if (any || I.pud.visible) { I.pud.instanceMatrix.needsUpdate = true; I.pud.visible = any; }
    s.st = (s.st || 0) - dt; if (step && sp > 0.8 && s.st <= 0) { s.st = 0.33; splash([p.pos.x, y0 + 0.02, p.pos.z], 9, sp > 3.5 ? 1.7 : 1, y0); SC.sound('water', { at: [p.pos.x, y0, p.pos.z], vol: 0.3 }); if (sp > 4 && !s.slip) { s.slip = 1; p.vel.x *= 1.7; p.vel.z *= 1.7; SC.say('Whoops, slippery!'); SC.after(4, () => { s.slip = 0; }); } }
    // urinals: the light goes on when somebody stands there, the water runs when he leaves
    s.ur.forEach((q, i) => { const n = here && Math.hypot(f[0] - q.u, f[1] - (s.S - 0.5)) < 0.32; if (n !== q.on) { q.on = n; s.led(i, n); if (!n && q.near > 1.2) q.go(); q.near = 0; } if (n) q.near += dt; if (q.run > 0) { q.run -= dt; if (Math.random() < dt * 60) puff(W(q.u + rnd(-0.1, 0.1), 0.9, s.S - 0.075), [0, -0.5, 0], 0.32, 0.016, 2, WATER, 0.55, -3, y0 + 0.52); if (q.run <= 0 && !n) s.led(i, false); } });
    // hand dryer
    const da = s.H.W(s.ud, 1.13, 0.15); hum(s, 'dry', s.dry > 0, 'spray', { at: da, vol: 1, rate: 0.62, every: 0.55, short: 'whoosh' }, dt); hum(s, 'motor', s.dry > 0, 'lift', { at: da, vol: 0.5, rate: 2.6, every: 0.7, short: 'engine' }, dt);
    if (s.dry > 0) { s.dry -= dt; const a = da, b = s.H.W(s.ud, 0.55, 0.85), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); blow(a, [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l], 1.9, 9, dt); }
    // mirrors
    if (s.draw) finger(s); look.set(0, 0, -1).applyQuaternion(SC.camera.quaternion); const facing = look.x * -s.R_v[0] + look.z * -s.R_v[1]; let shot = false; const lit = s.R.r.lit !== false ? 1 : 0.35;
    s.mi.forEach((m) => { const d = Math.hypot(fe[0] - m.u, fe[1]); if (!m.on && !shot && here && d < 1.45 && facing > 0.6) { photo(s, m); shot = m.on = true; m.lit = lit; } else if (m.on && (d > 2.6 || !here || m.lit !== lit)) m.on = false; const h = clamp(m.has + (m.on ? 4 : -2) * dt, 0, 1); if (h !== m.has) { m.has = h; m.mat.uniforms.has.value = h; } m.mat.uniforms.lum.value = lit; if (SC.held && SC.held.data.on && m.fog > 0 && d < 1.3 && facing > 0.6) m.fog = Math.max(0, m.fog - dt / 2); });
    s.sky.emissiveIntensity = 0.04 + 0.5 * SC.uniforms.scSun.value;
  }
  const hair = {}; let off = null;
  function start() {
    if (off) return; makeCloud();
    off = SC.tick((dt) => {
      stepBusy(dt); stepCloud(dt); if (ribbons.length) stepRibbons(dt); states.forEach((s) => { if (s.R.r.seen === 2) live(s, dt); else hush(s); });
      const h = SC.held, on = !!h && h.type === 'wc_hairdryer' && !!h.data.on; hum(hair, 'on', on, 'spray', { at: on ? at(h) : null, vol: 0.55, rate: 0.9, every: 0.5, short: 'whoosh', move: true }, dt); if (on) { const c = SC.camera, d = look.set(0, 0, -1).applyQuaternion(c.quaternion); blow([h.x, h.y + 0.15, h.z], [d.x, d.y, d.z], 1.7, 6, dt); }
    });
    SC.on('throw', (r) => { if (r && r.type === 'wc_roll') { if (r.data.rib) r.data.rib.done = true; r.data.rib = null; ribbon(r, 5); } });
    SC.on('release', (r) => { if (r && r.type === 'wc_hairdryer') r.data.on = false; });
  }
  SC.fill((r) => r.kind === 'wc', (R) => { start(); build(R); const s = states[states.length - 1], a = s.E.W(0, 0, 0), b = s.E.W(0, 0, 1); s.R_v = [b[0] - a[0], b[2] - a[2]]; });
})();
