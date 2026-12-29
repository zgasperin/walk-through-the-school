/* The player's own hands and forearms in first person. Only a picture: not solid, never hit by picks or physics.
   The held thing is drawn in the hands (its physics body stays where the core carries it). Settings: SC.handsCfg.
   Address options for test pictures: hands=1 (show them in shot mode), skin=0..4, sleeve=0..4. */
(function () {
  const SC = window.SC, pl = SC.player, PI = Math.PI, clamp = SC.clamp, q = new URLSearchParams(location.search);
  SC.handSkins = [['Light', '#f0c9ae'], ['Fair', '#e2b08f'], ['Medium', '#c68d68'], ['Tan', '#9b6946'], ['Deep', '#6a4430']];
  SC.handSleeves = [['Grey', '#767a80'], ['Navy', '#2c3b5e'], ['Green', '#41664b'], ['Red', '#9c3b35'], ['Black', '#2a2c30']];
  const cfg = (SC.handsCfg = SC.handsCfg || { on: true, skin: 1, sleeve: 0 });
  if ((SC.shot || q.has('shot')) && q.has('hands')) { if (q.has('skin')) cfg.skin = +q.get('skin'); if (q.has('sleeve')) cfg.sleeve = +q.get('sleeve'); }
  const allowed = () => !q.has('edit') && (!q.has('shot') || q.has('hands'));

  const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  // a hand rotation from the direction of the fingers and the direction the palm faces (hand space: fingers -z, palm -y)
  const M4 = new THREE.Matrix4(), bx = V(), by = V(), bz = V();
  function aimQ(f, n, out) { bz.copy(f).normalize().negate(); by.copy(n).negate(); by.addScaledVector(bz, -by.dot(bz)).normalize(); bx.crossVectors(by, bz); M4.makeBasis(bx, by, bz); return (out || Q()).setFromRotationMatrix(M4); }

  /* ================= the shape of a hand (right hand, metres, wrist at the origin) ================= */
  // [base of the finger, lengths of the three joints, radius at the base, turned outwards]
  const FING = [
    { p: [-0.0285, -0.001, -0.086], L: [0.038, 0.025, 0.022], r: 0.0101, s: 0.07 },
    { p: [-0.0095, 0, -0.091], L: [0.042, 0.028, 0.023], r: 0.0104, s: 0.012 },
    { p: [0.0095, -0.0005, -0.088], L: [0.039, 0.027, 0.022], r: 0.0099, s: -0.048 },
    { p: [0.0275, -0.002, -0.079], L: [0.031, 0.021, 0.02], r: 0.009, s: -0.12 }];
  const THUMB = { p: [-0.022, -0.008, -0.022], d: V(-0.64, -0.14, -0.75).normalize(), L: [0.043, 0.032, 0.025], r: 0.0165 };
  const BONES = [{ parent: -1, at: V(0, 0, 0) }], CHAIN = [];
  [THUMB].concat(FING).forEach((c, k) => {
    const d = k ? V(-Math.sin(c.s), 0, -Math.cos(c.s)) : c.d.clone(), base = V(...c.p);
    const axis = k ? V().crossVectors(d, V(0, -1, 0)).normalize() : V().crossVectors(d, V(0.75, -0.66, -0.05).normalize()).normalize();
    const chain = { d, axis, base, L: c.L, r: k ? [c.r, c.r * 0.93, c.r * 0.85, c.r * 0.74] : [c.r, 0.0121, 0.01, 0.0083], bones: [] };
    let s = 0; for (let j = 0; j < 3; j++) { chain.bones.push(BONES.length); BONES.push({ parent: j ? BONES.length - 1 : 0, at: base.clone().addScaledVector(d, s) }); s += c.L[j]; }
    CHAIN.push(chain);
  });

  function handGeometry() {
    const pos = [], col = [], si = [], sw = [], idx = [], part = [];
    const vert = (p, c, b0, b1, w1, pn) => { pos.push(p.x, p.y, p.z); col.push(c[0], c[1], c[2]); si.push(b0, b1, 0, 0); sw.push(1 - w1, w1, 0, 0); part.push(pn); return pos.length / 3 - 1; };
    const strip = (a, b) => { const n = a.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(a[i], a[j], b[i], a[j], b[j], b[i]); } };
    const fan = (ring, tip, flip) => { const n = ring.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (flip) idx.push(ring[j], ring[i], tip); else idx.push(ring[i], ring[j], tip); } };
    const mixC = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), BASE = [1, 1, 1], PALM = [1.05, 0.965, 0.945], KNUCK = [0.965, 0.845, 0.815], TIP = [1.02, 0.9, 0.885];
    // the palm: a loft from a short stub of forearm (hidden in the cuff) to the knuckles. [z, x, half width, top, bottom]
    const RINGS = [[0.05, 0, 0.024, 0.018, 0.019], [0.022, 0, 0.0255, 0.0185, 0.02], [0.0, 0, 0.027, 0.0165, 0.0185], [-0.018, -0.002, 0.0335, 0.0165, 0.022], [-0.038, -0.003, 0.0395, 0.0158, 0.0215], [-0.058, -0.001, 0.0405, 0.0142, 0.018], [-0.074, 0, 0.0405, 0.0128, 0.0143], [-0.086, 0, 0.0392, 0.0112, 0.0115], [-0.093, -0.002, 0.033, 0.0075, 0.008]];
    let prev = null, first = null;
    RINGS.forEach(([z, cx, hw, t, b]) => {
      const ring = [];
      for (let i = 0; i < 20; i++) {
        const a = i / 20 * PI * 2, c = Math.cos(a), s = Math.sin(a), x = cx + hw * Math.sign(c) * Math.pow(Math.abs(c), 0.8), y = (s >= 0 ? t : -b) * Math.pow(Math.abs(s), 0.85);
        const zz = z + (z < -0.05 ? Math.max(0, x) * 0.4 * Math.min(1, (-z - 0.05) / 0.04) : 0);
        let cc = s < -0.3 ? PALM : BASE; if (s > 0.6 && z < -0.072 && z > -0.092) cc = mixC(BASE, KNUCK, FING.some((f) => Math.abs(x - f.p[0]) < 0.006) ? 0.8 : 0.1);
        ring.push(vert(V(x, y, zz), cc, 0, 0, 0, 0));
      }
      if (prev) strip(prev, ring); else first = ring; prev = ring;
    });
    fan(first, vert(V(0, 0, 0.051), BASE, 0, 0, 0, 0), true); fan(prev, vert(V(-0.001, 0, -0.095), BASE, 0, 0, 0, 0));
    // fingers and thumb
    CHAIN.forEach((c, k) => {
      const [l0, l1, l2] = c.L, total = l0 + l1 + l2, side = V().copy(c.axis).negate(), up = V().crossVectors(side, c.d).normalize(); if (up.y < 0) { up.negate(); side.negate(); }
      const S = k ? [-0.016, -0.006, 0.006, l0 * 0.5, l0 - 0.008, l0 - 0.003, l0 + 0.003, l0 + 0.009, l0 + l1 * 0.55, l0 + l1 - 0.005, l0 + l1, l0 + l1 + 0.005, l0 + l1 + l2 * 0.55, total - 0.005]
        : [-0.012, 0, 0.012, l0 * 0.55, l0 - 0.009, l0 - 0.003, l0 + 0.003, l0 + 0.009, l0 + l1 * 0.55, l0 + l1 - 0.005, l0 + l1, l0 + l1 + 0.005, l0 + l1 + l2 * 0.55, total - 0.006];
      const radius = (s) => { let a = 0; for (let j = 0; j < 3; j++) { if (s <= a + c.L[j] || j === 2) { const u = clamp((s - a) / c.L[j], 0, 1); return (c.r[j] + (c.r[j + 1] - c.r[j]) * u) * (1 - 0.06 * Math.sin(u * PI)); } a += c.L[j]; } };
      const skin = (s) => { let a = 0; const blend = 0.008; for (let j = 0; j < 3; j++) { if (s < a + blend) return [j ? c.bones[j - 1] : 0, c.bones[j], smooth((s - a + blend) / (2 * blend))]; if (s < a + c.L[j] - blend || j === 2) return [c.bones[j], c.bones[j], 0]; a += c.L[j]; } };
      const ringAt = (s, r, lift) => {
        const ring = [], [b0, b1, w] = skin(s);
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * PI * 2, ca = Math.cos(a), sa = Math.sin(a), p = c.base.clone().addScaledVector(c.d, s).addScaledVector(side, ca * r).addScaledVector(up, sa * r * 0.93 + (lift || 0));
          let cc = sa < -0.35 ? PALM : BASE; const nearK = Math.min(Math.abs(s - l0), Math.abs(s - l0 - l1)); if (sa > 0.4 && nearK < 0.0055) cc = KNUCK; else if (s > total - 0.01) cc = TIP;
          ring.push(vert(p, cc, b0, b1, w, k + 1));
        }
        return ring;
      };
      let last = null; S.forEach((s) => { const r = ringAt(s, radius(s)); if (last) strip(last, r); last = r; });
      const rt = radius(total - 0.006); [[total - 0.0015, rt * 0.82], [total + 0.001, rt * 0.52]].forEach(([s, r]) => { const ring = ringAt(s, r); strip(last, ring); last = ring; });
      const [tb0] = skin(total); const tip = vert(c.base.clone().addScaledVector(c.d, total + 0.0022), TIP, tb0, tb0, 0, k + 1);
      // the loft runs along d; make the faces point outwards whichever way side and up turn
      fan(last, tip);
      // nail: a slightly raised patch on the back of the last joint
      const b = c.bones[2], rows = [[total - 0.0145, 0.55, 0.0002], [total - 0.011, 0.66, 0.0007], [total - 0.0055, 0.64, 0.0008], [total - 0.0015, 0.42, 0.0003]]; let pr = null;
      rows.forEach(([s, wide, lift], m) => { const r = radius(Math.min(s, total - 0.006)) * (s > total - 0.002 ? 0.86 : 1), row = []; for (let i = 0; i <= 4; i++) { const a = PI / 2 + (i / 4 - 0.5) * 2 * wide * 1.35, e = (i === 0 || i === 4 ? -0.0004 : lift); row.push(vert(c.base.clone().addScaledVector(c.d, s).addScaledVector(side, Math.cos(a) * (r + e)).addScaledVector(up, Math.sin(a) * (r * 0.93 + e)), m === 3 ? [1.12, 1.04, 1.02] : [1.07, 0.9, 0.93], b, b, 0, 9)); } if (pr) for (let i = 0; i < 4; i++) idx.push(pr[i], row[i], pr[i + 1], pr[i + 1], row[i], row[i + 1]); pr = row; });
    });
    // every closed piece must face outwards: check one triangle of each against its axis
    const P = (i) => V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    const flipPart = [];
    for (let k = 0; k <= 5; k++) {
      let vol = 0; for (let t = 0; t < idx.length; t += 3) { if (part[idx[t]] !== k) continue; const a = P(idx[t]), b = P(idx[t + 1]), c = P(idx[t + 2]); vol += a.dot(b.cross(c)); }
      flipPart[k] = vol < 0;
    }
    for (let t = 0; t < idx.length; t += 3) {
      const k = part[idx[t]]; let flip = flipPart[k];
      if (k === 9) { const a = P(idx[t]), n = P(idx[t + 1]).sub(a).cross(P(idx[t + 2]).sub(a)); flip = n.y < 0; }
      if (flip) { const s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s; }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    // blend the normals where two pieces meet (finger roots, thumb): no hard seams
    const n0 = Float32Array.from(g.attributes.normal.array), n = g.attributes.normal.array, N = part.length, R = 0.0095;
    for (let i = 0; i < N; i++) {
      if (part[i] === 9) continue; let sx = 0, sy = 0, sz = 0, other = false;
      for (let j = 0; j < N; j++) { if (part[j] === part[i] || part[j] === 9) continue; const dx = pos[i * 3] - pos[j * 3], dy = pos[i * 3 + 1] - pos[j * 3 + 1], dz = pos[i * 3 + 2] - pos[j * 3 + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > R) continue; if (n0[i * 3] * n0[j * 3] + n0[i * 3 + 1] * n0[j * 3 + 1] + n0[i * 3 + 2] * n0[j * 3 + 2] < -0.2) continue; const w = 1 - d / R; sx += n0[j * 3] * w; sy += n0[j * 3 + 1] * w; sz += n0[j * 3 + 2] * w; other = true; }
      if (!other) continue; sx += n0[i * 3]; sy += n0[i * 3 + 1]; sz += n0[i * 3 + 2]; const l = Math.hypot(sx, sy, sz) || 1; n[i * 3] = sx / l; n[i * 3 + 1] = sy / l; n[i * 3 + 2] = sz / l;
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    return g;
  }
  function mirrored(g) {
    const m = g.clone(); ['position', 'normal'].forEach((k) => { const a = m.attributes[k].array; for (let i = 0; i < a.length; i += 3) a[i] = -a[i]; });
    const x = m.index.array; for (let t = 0; t < x.length; t += 3) { const s = x[t + 1]; x[t + 1] = x[t + 2]; x[t + 2] = s; } return m;
  }

  /* ================= materials: the light grid is read where the player stands, so hands are dark in dark rooms ================= */
  const uAt = { value: V(0, 1.4, 0) };
  function material(rough) {
    const m = SC.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, userData: { whole: true } })), base = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => { base(s, r); s.uniforms.scAt = uAt; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 scAt;').replace(/scW = q\.xyz[^;]*;/, 'scW = scAt;'); };
    m.customProgramCacheKey = () => 'sc-hand'; return m;
  }
  // drawn into the first twentieth of the depth range: never lost in a wall, and still right among themselves
  const near0 = (r) => r.getContext().depthRange(0, 0.05), near1 = (r) => r.getContext().depthRange(0, 1);

  /* ================= build ================= */
  let root = null, skinMat, sleeveMat, hands = null, lastCol = '';
  const RS = 18, AS = 14; // rings and sides of a sleeve
  function build() {
    root = new THREE.Group(); root.name = 'hands'; skinMat = material(0.6); sleeveMat = material(0.93);
    const gR = handGeometry(), gL = mirrored(gR);
    hands = [1, -1].map((sign) => {
      const mesh = new THREE.SkinnedMesh(sign > 0 ? gR : gL, skinMat), bones = BONES.map(() => new THREE.Bone());
      BONES.forEach((b, i) => { const p = b.parent < 0 ? V(0, 0, 0) : BONES[b.parent].at; bones[i].position.copy(b.at).sub(p); bones[i].position.x *= sign; if (b.parent >= 0) bones[b.parent].add(bones[i]); });
      mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
      const n = (RS + 1) * AS, sg = new THREE.BufferGeometry(), sIdx = [], col = new Float32Array(n * 3);
      for (let i = 0; i < RS; i++) for (let j = 0; j < AS; j++) { const a = i * AS + j, b = i * AS + (j + 1) % AS, c = a + AS, d = b + AS; sIdx.push(a, b, c, b, d, c); }
      for (let i = 0; i <= RS; i++) for (let j = 0; j < AS; j++) { const cuff = i < 6, rib = cuff && i > 0 ? (j % 2 ? 0.8 : 0.9) : 1, v = i === 0 ? 0.5 : i === 6 ? 0.66 : rib, k = (i * AS + j) * 3; col[k] = col[k + 1] = col[k + 2] = v; }
      sg.setIndex(sIdx); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); sg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); sg.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const sleeve = new THREE.Mesh(sg, sleeveMat);
      [mesh, sleeve].forEach((m) => { m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.onBeforeRender = near0; m.onAfterRender = near1; root.add(m); });
      return { sign, mesh, bones, sleeve, base: pose(), now: pose(), tgt: pose(), elbow: V(), shoulder: V(), act: null, fresh: true };
    });
    SC.scene.add(root);
  }
  // a pose: wrist position and rotation (camera space) and 16 finger values: thumb 0..2, then index..little 0..2, then spread
  function pose() { return { p: V(), q: Q(), c: new Float32Array(16) }; }
  function copy(a, b) { a.p.copy(b.p); a.q.copy(b.q); a.c.set(b.c); return a; }
  function mix(a, b, k) { a.p.lerp(b.p, k); a.q.slerp(b.q, k); for (let i = 0; i < 16; i++) a.c[i] += (b.c[i] - a.c[i]) * k; return a; }
  const curls = (thumb, i, m, r, l, spread) => Float32Array.from([].concat(thumb, i, m, r, l, [spread || 0]));
  const RELAX = curls([0.2, 0.3, 0.3], [0.32, 0.5, 0.3], [0.46, 0.64, 0.38], [0.56, 0.72, 0.42], [0.66, 0.76, 0.46], 0);
  const RUN = curls([0.3, 0.4, 0.4], [0.7, 1.0, 0.6], [0.85, 1.1, 0.7], [0.95, 1.15, 0.7], [1.0, 1.2, 0.8]);
  const FIST = curls([0.55, 0.65, 0.75], [1.35, 1.65, 1.15], [1.4, 1.7, 1.15], [1.45, 1.7, 1.15], [1.45, 1.65, 1.1]);
  const POINT = curls([0.55, 0.55, 0.6], [0.05, 0.08, 0.05], [1.25, 1.55, 1.1], [1.35, 1.6, 1.1], [1.4, 1.6, 1.1]);
  const OPEN = curls([0.0, 0.05, 0.05], [0.1, 0.12, 0.08], [0.1, 0.15, 0.1], [0.14, 0.18, 0.1], [0.18, 0.2, 0.1], 1);
  const PINCH = curls([0.45, 0.35, 0.35], [0.7, 0.7, 0.4], [0.9, 1.0, 0.6], [1.1, 1.1, 0.7], [1.2, 1.2, 0.8]);
  const BAR = curls([0.5, 0.45, 0.45], [1.0, 1.2, 0.8], [1.05, 1.25, 0.8], [1.1, 1.3, 0.8], [1.15, 1.3, 0.8]);

  const qa = Q(), qb = Q();
  function setFingers(h, c) {
    CHAIN.forEach((ch, k) => {
      for (let j = 0; j < 3; j++) {
        const bone = h.bones[ch.bones[j]]; qa.setFromAxisAngle(ch.axis, c[k * 3 + j]);
        if (!j && k) { qb.setFromAxisAngle(Y, (FING[k - 1].s + 0.012) * c[15] * 0.9 - (FING[k - 1].s - 0.012) * clamp(c[k * 3] * 0.7, 0, 1) * 0.9); qa.premultiply(qb); }
        if (h.sign < 0) { qa.y = -qa.y; qa.z = -qa.z; }
        bone.quaternion.copy(qa);
      }
    });
  }

  /* ================= sleeves: a tube from the wrist, along the hand, to the elbow and out of the picture ================= */
  const pts = [V(), V(), V(), V(), V()], pc = V(), pt = V(), sx = V(), sy = V(), sn = V(), fw = V();
  // radius along the sleeve: [distance from the wrist, radius]
  const PROF = [[-0.004, 0.0245], [-0.006, 0.0322], [0.004, 0.0338], [0.016, 0.0345], [0.028, 0.0346], [0.04, 0.0352], [0.043, 0.0395], [0.06, 0.042], [0.085, 0.0415], [0.11, 0.044], [0.14, 0.043], [0.175, 0.047], [0.21, 0.049], [0.25, 0.047], [0.3, 0.051], [0.36, 0.053], [0.43, 0.056], [0.52, 0.06], [0.62, 0.062]];
  const bez = (t, a, b, c, d, out) => { const u = 1 - t; return out.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t); };
  const PATH = []; for (let i = 0; i <= 24; i++) PATH.push(V());
  const L24 = new Float32Array(25);
  function sleeve(h) {
    const p = h.now.p, pos = h.sleeve.geometry.attributes.position.array, nor = h.sleeve.geometry.attributes.normal.array;
    fw.set(0, 0, -1).applyQuaternion(h.now.q);
    const back = pts[0].copy(p).addScaledVector(fw, -0.01); // where the cuff starts
    sn.copy(h.shoulder).sub(p).normalize(); pt.copy(fw).multiplyScalar(-0.75).addScaledVector(sn, 0.55).normalize();
    const elbow = h.elbow.copy(p).addScaledVector(pt, 0.25);
    const c1 = pts[1].copy(p).addScaledVector(fw, -0.11), end = pts[3].copy(h.shoulder).sub(elbow).normalize().multiplyScalar(0.34).add(elbow), c2 = pts[2].copy(elbow).multiplyScalar(1.12).addScaledVector(end, -0.12);
    for (let i = 0; i <= 24; i++) { bez(i / 24, back, c1, c2, end, PATH[i]); L24[i] = i ? L24[i - 1] + PATH[i].distanceTo(PATH[i - 1]) : 0; }
    sx.set(1, 0, 0).applyQuaternion(h.now.q); let seg = 0;
    for (let i = 0; i <= RS; i++) {
      const s = PROF[i][0], r = PROF[i][1] * (i < 6 ? 1 : 0.9); while (seg < 23 && L24[seg + 1] < s) seg++;
      const len = L24[seg + 1] - L24[seg] || 1e-4, k = (s - L24[seg]) / len; pc.copy(PATH[seg]).lerp(PATH[seg + 1], k); pt.copy(PATH[seg + 1]).sub(PATH[seg]).normalize();
      sx.addScaledVector(pt, -sx.dot(pt)).normalize(); sy.crossVectors(pt, sx).normalize(); // sy points to the back of the hand
      const flat = i < 6 ? 0.82 : Math.min(1, 0.82 + (s - 0.04) * 2), wr = i > 6 ? 0.0016 * Math.sin(s * 118) : 0;
      for (let j = 0; j < AS; j++) {
        const a = j / AS * PI * 2, ca = Math.cos(a), sa = Math.sin(a), o = (i * AS + j) * 3, rr = r + wr * (1 + sa * 0.5);
        const x = sx.x * ca * rr + sy.x * sa * rr * flat, y = sx.y * ca * rr + sy.y * sa * rr * flat, z = sx.z * ca * rr + sy.z * sa * rr * flat;
        pos[o] = pc.x + x; pos[o + 1] = pc.y + y; pos[o + 2] = pc.z + z;
        const l = Math.hypot(x, y, z) || 1, tilt = i === 1 ? -0.7 : 0; let nx = x / l + pt.x * tilt, ny = y / l + pt.y * tilt, nz = z / l + pt.z * tilt; if (i === 0) { nx = -pt.x; ny = -pt.y; nz = -pt.z; }
        const nl = Math.hypot(nx, ny, nz); nor[o] = nx / nl; nor[o + 1] = ny / nl; nor[o + 2] = nz / nl;
      }
    }
    h.sleeve.geometry.attributes.position.needsUpdate = h.sleeve.geometry.attributes.normal.needsUpdate = true;
  }

  /* ================= how a thing is held: worked out once from its real triangles ================= */
  // triangles of obj, in obj space turned by qh, centred on the middle of its box
  function shapeOf(obj, qh) {
    obj.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), M = new THREE.Matrix4(), v = V(), tri = [], lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9), box = new THREE.Box3();
    obj.traverse((m) => { if (!m.isMesh || !m.visible || !m.geometry.attributes.position) return; const a = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : a.count; M.multiplyMatrices(inv, m.matrixWorld); for (let i = 0; i < n; i++) { v.fromBufferAttribute(a, ix ? ix.getX(i) : i).applyMatrix4(M); box.expandByPoint(v); v.applyQuaternion(qh); tri.push(v.x, v.y, v.z); lo.min(v); hi.max(v); } });
    if (!tri.length) return null;
    const c = V().addVectors(lo, hi).multiplyScalar(0.5), t = new Float32Array(tri.length); for (let i = 0; i < t.length; i += 3) { t[i] = tri[i] - c.x; t[i + 1] = tri[i + 1] - c.y; t[i + 2] = tri[i + 2] - c.z; }
    return { t, c, h: V().subVectors(hi, lo).multiplyScalar(0.5), local: box };
  }
  const RAY = new THREE.Ray(), ta = V(), tb = V(), tc = V(), th = V();
  // how far a ray from o along d travels before it meets the thing (or null)
  function cast(S, o, d) { RAY.set(o, d); let best = null; const t = S.t; for (let i = 0; i < t.length; i += 9) { ta.fromArray(t, i); tb.fromArray(t, i + 3); tc.fromArray(t, i + 6); if (RAY.intersectTriangle(ta, tb, tc, false, th)) { const k = th.distanceTo(o); if (best === null || k < best) best = k; } } return best; }
  const TRI = new THREE.Triangle(), cp = V();
  function nearList(S, at, r) { const out = [], t = S.t; for (let i = 0; i < t.length; i += 9) { TRI.a.fromArray(t, i); TRI.b.fromArray(t, i + 3); TRI.c.fromArray(t, i + 6); TRI.closestPointToPoint(at, cp); if (cp.distanceTo(at) < r) for (let k = 0; k < 9; k++) out.push(t[i + k]); } return out; }
  function touches(list, p, r) { for (let i = 0; i < list.length; i += 9) { TRI.a.fromArray(list, i); TRI.b.fromArray(list, i + 3); TRI.c.fromArray(list, i + 6); TRI.closestPointToPoint(p, cp); if (cp.distanceToSquared(p) < r * r) return true; } return false; }
  // close every finger joint by joint until it meets the thing
  function wrap(list, h, sign, max) {
    const c = new Float32Array(16), jp = V(), end = V(), d = V(), m = V(), qc = Q(), qj = Q(), ax = V();
    CHAIN.forEach((ch, k) => {
      const chain = (angles, from) => { // true when the part of the finger after joint `from` is inside or on the thing
        jp.copy(ch.base); jp.x *= sign; jp.applyQuaternion(h.q).add(h.p); qc.copy(h.q); d.copy(ch.d); d.x *= sign;
        for (let j = 0; j < 3; j++) {
          qj.setFromAxisAngle(ax.copy(ch.axis), angles[j]); if (sign < 0) { qj.y = -qj.y; qj.z = -qj.z; } qc.multiply(qj); m.copy(d).applyQuaternion(qc); end.copy(jp).addScaledVector(m, ch.L[j]);
          if (j >= from) for (const u of [0.55, 1]) { th.copy(jp).lerp(end, u); if (touches(list, th, ch.r[j + 1] * 0.86)) return true; }
          jp.copy(end);
        }
        return false;
      };
      const a = [0, 0, 0], top = k ? max || [1.45, 1.65, 1.1] : [0.8, 0.85, 0.9];
      if (chain(a, 0)) { for (let n = 1; n <= 9; n++) { a[0] = -0.08 * n; if (!chain(a, 0)) break; } } // a finger or thumb that would start inside opens first
      for (let j = 0; j < 3; j++) { for (let n = 0; n < 24; n++) { const v = Math.min(top[j], a[j] + 0.08); if (v === a[j]) break; const was = a[j]; a[j] = v; if (chain(a, j)) { a[j] = was; break; } } }
      // a joint that could not move because the one before it lies on the thing still bends the rest
      c[k * 3] = a[0]; c[k * 3 + 1] = Math.max(a[1], 0.08); c[k * 3 + 2] = Math.max(a[2], 0.06);
    });
    return c;
  }
  // the middle of the thing's cross-section at height y: the handle of a broom or dustpan is not in the middle of its box
  function section(S, y) { const t = S.t, lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (let i = 0; i < t.length; i += 9) for (let e = 0; e < 3; e++) { const a = i + e * 3, b = i + (e + 1) % 3 * 3; if ((t[a + 1] - y) * (t[b + 1] - y) >= 0) continue; const k = (y - t[a + 1]) / (t[b + 1] - t[a + 1]); [0, 2].forEach((j, n) => { const v = t[a + j] + (t[b + j] - t[a + j]) * k; lo[n] = Math.min(lo[n], v); hi[n] = Math.max(hi[n], v); }); } return lo[0] > hi[0] ? V(0, y, 0) : V((lo[0] + hi[0]) / 2, y, (lo[1] + hi[1]) / 2); }
  // put one hand on the thing: palm faces n, fingers along f, palm comes to rest on the surface near the point g
  function place(S, sign, f, n, g, reach, max, palmUp) {
    const out = pose(); aimQ(f, n, out.q); const fn = V(0, 0, -1).applyQuaternion(out.q), nn = V(0, -1, 0).applyQuaternion(out.q), side = V(1, 0, 0).applyQuaternion(out.q), o = V(), back = nn.clone().negate();
    let best = null;
    for (const [df, ds] of [[0, 0], [0.022, 0], [-0.022, 0], [0, 0.022], [0, -0.022], [0.02, 0.02], [-0.02, -0.02]]) { o.copy(g).addScaledVector(fn, df).addScaledVector(side, ds).addScaledVector(back, 1.5); const k = cast(S, o, nn); if (k !== null && (best === null || k < best)) best = k; }
    let depth; // distance of the surface from g, towards the hand
    if (best !== null) depth = 1.5 - best; else depth = Math.abs(nn.x) * S.h.x + Math.abs(nn.y) * S.h.y + Math.abs(nn.z) * S.h.z - g.dot(back);
    const palm = palmUp ? 0.016 : 0.0185;
    out.p.copy(g).addScaledVector(back, depth + palm).addScaledVector(fn, -(reach || 0.055));
    // never let the palm sit inside: push out until the middle of the hand is clear
    const list = nearList(S, out.p, 0.22);
    for (let i = 0; i < 14; i++) { o.copy(out.p).addScaledVector(fn, (reach || 0.055) * 0.8); if (!touches(list, o, palm * 0.9)) break; out.p.addScaledVector(back, 0.004); }
    out.c = wrap(list, out, sign, max);
    return out;
  }
  // decide how the thing is held. Returns {kind, qh (turn of the thing in the view), S, c (middle, camera space), hands: [right, left]}
  function gripFor(rec) {
    const obj = rec.obj, e = new THREE.Euler().setFromQuaternion(rec.quat, 'YXZ'), rel = e.y - pl.yaw;
    const posed = /^(phone|calculator|textbook|notebook|book)$/.test(rec.type), pv = rec.pv, pvp = pv && pv.position.clone(), pvq = pv && pv.quaternion.clone(); if (pv) { pv.position.set(0, 0, 0); pv.quaternion.identity(); }
    const done = (r) => { if (pv) { pv.position.copy(pvp); pv.quaternion.copy(pvq); } return r; };
    let S = shapeOf(obj, Q()); if (!S) return done(null);
    const lh = V().subVectors(S.local.max, S.local.min), name = rec.type + ' ' + rec.name, big = Math.max(lh.x, lh.y, lh.z), flatOnly = lh.y < 0.07;
    const dims = [[lh.x, 0], [lh.y, 1], [lh.z, 2]].sort((a, b) => b[0] - a[0]);
    const tool = /hammer|roller|driver|wrench|pen\b|fork|chalk|laser|brush|drill/i.test(name) && big <= 0.4 && rec.mass < 2.5;
    const stick = tool && !/drill|hairdryer/i.test(name) || (big >= 0.1 && big <= 0.3 && dims[1][0] < (/remote|stapler/i.test(name) ? 0.07 : 0.045) && big > 2.6 * dims[1][0] && rec.mass < 2);
    const pole = !stick && lh.y > 0.55 && Math.max(lh.x, lh.z) < 0.52 && !/coat/i.test(name) && lh.y > 3 * Math.max(lh.x, lh.z);
    const two = !stick && !pole && (big > 0.285 || rec.mass > 6);
    let kind, qh = Q(), H = [null, null];
    let yaw = Math.round((rel + (rec.spin || 0)) / (PI / 2)) * (PI / 2);
    const long = lh.x > lh.z * 1.3 ? 0 : lh.z > lh.x * 1.3 ? 2 : -1;
    if (rec.def.fire) { // a blaster (js/mod/blasters.js): right hand at the grip, left hand under the front
      kind = 'blaster'; S = shapeOf(obj, qh); const at = (q) => V(0, q[0] - S.c.y, -q[1] - S.c.z);
      H[0] = place(S, 1, V(-0.3, 0.05, -1), V(-1, 0, 0.3), at(rec.def.grip), 0.066);
      if (rec.def.fore) H[1] = place(S, -1, V(0.5, 0.15, -1), V(0.25, 1, 0), at(rec.def.fore), 0.05, [1.2, 1.3, 1], true);
    } else if (stick) {
      kind = 'stick'; const ax = dims[0][1], a = V(ax === 0 ? 1 : 0, ax === 1 ? 1 : 0, ax === 2 ? 1 : 0);
      // the wider end (a hammer head) goes up
      const t = S.t, mid = a.dot(S.c); let lo = 0, hi = 0; const o1 = (ax + 1) % 3, o2 = (ax + 2) % 3;
      for (let i = 0; i < t.length; i += 3) { const u = t[i + ax], r = Math.hypot(t[i + o1], t[i + o2]); if (u > big * 0.25) hi = Math.max(hi, r); if (u < -big * 0.25) lo = Math.max(lo, r); } if (lo > hi * 1.05) a.negate(); void mid;
      const want = V(-0.34, 0.8, -0.5).normalize(); qh.setFromUnitVectors(a, want); if (/roller|brush|hammer|wrench/i.test(name)) qh.premultiply(qb.setFromAxisAngle(want, ax === 2 ? 0 : PI / 2));
      S = shapeOf(obj, qh);
      const g = want.clone().multiplyScalar(-big * (big > 0.2 ? 0.27 : 0.12));
      const n = V(-1, -0.15, -0.25).addScaledVector(want, -V(-1, -0.15, -0.25).dot(want)).normalize(), f = V().crossVectors(n, want).normalize(); if (f.z > 0) f.negate();
      H[0] = place(S, 1, f, n, g, 0.075);
    } else if (pole) {
      kind = 'pole'; qh.setFromAxisAngle(Y, yaw); S = shapeOf(obj, qh);
      const y = clamp(S.h.y * 0.1, -0.1, 0.2);
      H[0] = place(S, 1, V(-0.45, 0.15, -1), V(-1, 0, 0.45), section(S, y), 0.075);
      H[1] = place(S, -1, V(0.45, 0.15, -1), V(1, 0, 0.45), section(S, y - 0.2), 0.075);
    } else if (/drill|hairdryer/i.test(name)) { // held by the handle under the body, the long side pointing ahead
      kind = 'grip'; if (long === 0) yaw = Math.sin(rel) < 0 ? -PI / 2 : PI / 2; qh.setFromAxisAngle(Y, yaw); S = shapeOf(obj, qh);
      const y = -S.h.y * 0.3; let z = 0, n = 0; for (let i = -10; i <= 10; i++) { const at = i / 10 * S.h.z; if (cast(S, V(1.5, y, at), V(-1, 0, 0)) !== null) { z += at; n++; } } z = n ? z / n : 0;
      H[0] = place(S, 1, V(-0.3, 0.05, -1), V(-1, 0, 0.3), V(0, y, z), 0.066);
    } else if (two) {
      if (long >= 0 && (flatOnly || lh.y < 0.3 || Math.max(lh.x, lh.z) > 0.8)) yaw = long === 0 ? (Math.cos(rel) < 0 ? PI : 0) : (Math.sin(rel) < 0 ? -PI / 2 : PI / 2);
      qh.setFromAxisAngle(Y, yaw); S = shapeOf(obj, qh); const h = S.h;
      const under = h.y * 2 < 0.2 || h.x > 0.36;
      kind = under ? 'under' : 'sides';
      if (flatOnly) qh.premultiply(qb.setFromAxisAngle(X, 0.3)), S = shapeOf(obj, qh);
      for (const [i, s] of [[0, 1], [1, -1]]) {
        if (under) {
          const x = s * clamp(S.h.x - 0.05, 0.06, 0.34), z = clamp(S.h.z - 0.07, -0.02, 0.2);
          H[i] = place(S, s, V(-s * 0.35, 0, -1), V(0, 1, 0), V(x, -S.h.y * 0.5, z), 0.05, [1.3, 1.4, 1], true);
        } else {
          // the outermost part of the side, not too low: seat of a chair, side of a box
          let best = null; const want = clamp(-0.06, -S.h.y + 0.05, S.h.y - 0.05), z0 = clamp(S.h.z * 0.35, 0, 0.18);
          for (const dy of [0, -0.07, 0.07, -0.14, 0.14, -0.22, 0.22, -0.32]) for (const z of [z0, 0, -z0]) {
            const y = want + dy; if (Math.abs(y) > S.h.y - 0.02) continue; const k = cast(S, th.set(s * 1.5, y, z).clone(), V(-s, 0, 0)); if (k === null) continue;
            const x = 1.5 - k, score = x - Math.abs(dy) * 0.25 - Math.abs(z - z0) * 0.08; if (!best || score > best.score) best = { y, z, score };
          }
          const b = best || { y: want, z: 0 };
          H[i] = place(S, s, V(-s * 0.25, 0.25, -1), V(-s, 0, 0), V(0, b.y, b.z), 0.06, [1.2, 1.3, 1]);
        }
      }
    } else {
      const w = Math.max(lh.x, lh.z), upright = !flatOnly && (rec.def.round === 'cyl' || lh.y > 1.15 * w) && Math.min(lh.x, lh.z) <= 0.12;
      if (upright) {
        kind = 'side'; if (long >= 0) yaw = long === 2 ? (Math.cos(rel) < 0 ? PI : 0) : PI / 2; qh.setFromAxisAngle(Y, yaw); S = shapeOf(obj, qh);
        const y = clamp(-S.h.y * 0.12, -0.03, 0.03);
        H[0] = place(S, 1, V(-0.42, 0.1, -1), V(-1, 0, 0.42), V(0, y, 0), 0.066);
      } else {
        const flat = lh.y < 0.05 && w > 0.09; kind = flat ? 'flat' : 'palm';
        if (flat && long >= 0 && !posed) yaw = long === 2 ? (Math.cos(rel) < 0 ? PI : 0) : PI / 2;
        qh.setFromAxisAngle(Y, yaw); qh.premultiply(qb.setFromAxisAngle(X, posed ? 0 : flat ? 0.45 : 0.15)); S = shapeOf(obj, qh);
        const g = V(clamp(S.h.x - 0.035, -0.01, 0.06), 0, clamp(S.h.z - 0.04, 0, 0.09))
        H[0] = place(S, 1, V(-0.4, flat && !posed ? 0.42 : 0.05, -1), V(0, 1, flat && !posed ? 0.45 : 0.05), g, w < 0.09 ? 0.075 : 0.05, w < 0.09 ? [1.35, 1.5, 1] : [1.1, 1.2, 0.9], true);
      }
    }
    return done({ posed, kind, qh, S, H, two: !!H[1] });
  }
  // where the middle of the held thing is in the view
  function seatOf(g, out, halfH, halfW) {
    const h = g.S.h;
    if (g.kind === 'blaster') return out.set(Math.min(0.15, halfW * 0.2), -0.13 - h.y * 0.55, -0.3 - h.z * 0.72);
    if (g.two) {
      const D = Math.max(0.46 + h.z * 0.75 + Math.min(h.x, 0.5) * 0.35, h.z + 0.28);
      if (g.kind === 'pole') return out.set(Math.min(0.1, halfW * D * 0.35), -0.27, -0.55 - h.z * 0.5);
      return out.set(0, -(h.y + D * (g.kind === 'under' ? 0.3 : 0.07)) - (g.kind === 'under' ? 0.02 : 0), -D);
    }
    const D = 0.4 + h.z * 0.7, x = Math.min(0.17, halfW * D * 0.48 + 0.01);
    if (g.kind === 'stick') return out.set(x, -0.2, -0.42);
    if (g.posed) return out.set(x, -0.23, -0.52);
    if (g.kind === 'grip') return out.set(x, -0.19 + h.y * 0.3, -Math.max(0.44, h.z + 0.3));
    return out.set(x, Math.min(-0.17 - h.y * 0.35, -0.05 - h.y), -D);
  }

  /* ================= the held thing: drawn in the hands, while the physics body stays where the core has it ================= */
  let hold = null, letting = null, grabbed = false, umbrella = null;
  const hooked = new Set();
  function setNear(obj, on) { obj.traverse((m) => { if (!m.isMesh) return; if (on && m.onBeforeRender !== near0) { m.userData.hb = [Object.prototype.hasOwnProperty.call(m, 'onBeforeRender') ? m.onBeforeRender : null, Object.prototype.hasOwnProperty.call(m, 'onAfterRender') ? m.onAfterRender : null]; m.onBeforeRender = near0; m.onAfterRender = near1; hooked.add(m); } else if (!on && m.onBeforeRender === near0 && m.userData.hb) { const [a, b] = m.userData.hb; if (a) m.onBeforeRender = a; else delete m.onBeforeRender; if (b) m.onAfterRender = b; else delete m.onAfterRender; delete m.userData.hb; hooked.delete(m); } }); }
  const home = (rec) => { if (rec.gone || !rec.obj) return; rec.obj.position.set(rec.x, rec.y, rec.z); rec.obj.quaternion.copy(rec.quat); };
  function endLetting() { if (!letting) return; if (letting.rec !== SC.held) { setNear(letting.obj, false); home(letting.rec); } letting = null; }
  function forget() { if (hold) { setNear(hold.obj, false); home(hold.rec); hold = null; } endLetting(); }
  const off = V(), wp = V(), wq = Q(), qi = Q(), camQ = Q();
  // put rec.obj so that the middle of the thing is at centre c (camera space), turned by qv (camera space)
  function drawThing(h, c, qv) {
    const cam = SC.camera; wq.copy(cam.quaternion).multiply(qv); wp.copy(c).applyQuaternion(cam.quaternion).add(cam.position);
    off.copy(h.g.S.c).applyQuaternion(wq); h.obj.position.copy(wp).sub(off); h.obj.quaternion.copy(wq).multiply(h.g.qh);
  }

  /* ================= moments: using, knocking, throwing, putting down ================= */
  let act = null, knockAt = -9, landK = 0, wasGround = true, phase = 0, amp = 0, chargeK = 0, wallK = 0, gad = null;
  const start = (side, dur, fn) => { const h = hands[side]; h.act = { t: 0, dur, fn, from: copy(pose(), h.now) }; };
  const live = () => hands && cfg.on && allowed() && !SC.paused;
  const tmp = pose(), hitP = V();
  function viewOf(p, out) { const cam = SC.camera; return out.copy(p).sub(cam.position).applyQuaternion(qi.copy(cam.quaternion).invert()); }
  // the hand that is free: the left one while the right one holds something
  const freeHand = () => (hold ? (hold.g.two ? -1 : 1) : 0);
  SC.on('use', (r, a) => {
    if (!live() || !r) return;
    if (r === SC.held || (hold && r === hold.rec)) { useHeld(r); return; }
    if (SC.time - knockAt < 0.05) return;
    const side = freeHand(); if (side < 0) return;
    const name = String(r.name || '') + ' ' + (typeof r.tip === 'string' ? r.tip : ''), cam = SC.camera;
    let style = 'press', point = a && a.point;
    if (r.isDoor) { style = 'handle'; const k = r.rot * PI / 180; hitP.set(r.x + Math.cos(k) * (r.lw - 0.1), r.y + 1.03, r.z - Math.sin(k) * (r.lw - 0.1)); if (viewOf(hitP, tb).z < -0.2 && tb.length() < 1.6) point = hitP; }
    else if (/\btap\b|water|valve|knob/i.test(name)) style = 'twist';
    else if (/switch|lever/i.test(name)) style = 'flick';
    else if (/drawer|cupboard|cabinet|locker|window|lid|open|close|pull|take|lift/i.test(name)) style = 'handle';
    if (point) viewOf(point, tb); else tb.set(0, -0.1, -0.6);
    const d = tb.length(); tb.multiplyScalar(clamp(d - 0.11, 0.24, 0.55) / d); const s = hands[side].sign;
    if (tb.z > -0.18) tb.set(s * 0.1, -0.2, -0.4);
    tb.x = clamp(tb.x, -0.3, 0.3); tb.y = clamp(tb.y, -0.34, 0.16);
    const to = pose(), f = V(tb.x - s * 0.24, tb.y + 0.3, tb.z - 0.02).normalize();
    aimQ(f, style === 'handle' ? V(-s, -0.25, 0) : style === 'twist' ? V(-s * 0.3, -1, 0) : V(-s * 0.55, -0.8, 0), to.q);
    to.p.copy(tb).addScaledVector(f, -0.11);
    to.c.set(style === 'press' || style === 'flick' ? POINT : style === 'twist' ? PINCH : OPEN);
    const grip = style === 'handle' ? BAR : null;
    start(side, 0.62, (t, out) => {
      copy(out, to);
      if (t > 0.22 && t < 0.46) {
        const k = Math.sin((t - 0.22) / 0.24 * PI);
        if (style === 'press') out.p.addScaledVector(f, 0.025 * k);
        else if (style === 'flick') out.q.multiply(qb.setFromAxisAngle(X, -0.55 * k));
        else if (style === 'twist') out.q.multiply(qb.setFromAxisAngle(Z, s * 1.0 * k));
        else out.p.z += 0.045 * k;
      }
      if (grip && t > 0.18) { const k = smooth((t - 0.18) / 0.08); for (let i = 0; i < 16; i++) out.c[i] += (grip[i] - out.c[i]) * k; }
      return t < 0.22 ? smooth(t / 0.22) : t < 0.4 ? 1 : 1 - smooth((t - 0.4) / 0.22);
    });
  });
  SC.on('knock', () => {
    if (!live()) return; knockAt = SC.time; const side = freeHand(); if (side < 0) return; const s = hands[side].sign, a = SC.aim;
    const D = clamp((a && a.t ? a.t : 0.7) - 0.14, 0.26, 0.48), to = pose(), f = V(-s * 0.15, 0.95, -0.3).normalize();
    aimQ(f, V(-s * 0.35, 0, -1), to.q); to.p.set(s * 0.12, -0.17, -D); to.c.set(FIST);
    start(side, 0.66, (t, out) => {
      copy(out, to); // two knocks: the knuckles meet the door at 0.14 s and 0.34 s
      const hit = Math.max(1 - Math.abs(t - 0.14) / 0.09, 1 - Math.abs(t - 0.34) / 0.09, 0);
      out.p.z += 0.075 * (1 - smooth(hit)); out.q.multiply(qb.setFromAxisAngle(X, 0.3 * (1 - hit)));
      return t < 0.12 ? smooth(t / 0.12) : t < 0.42 ? 1 : 1 - smooth((t - 0.42) / 0.24);
    });
  });
  let usedT = -9, usedKind = '';
  function useHeld(r) { if (r.busy || r.gs || (r.pv && r.type !== 'of_cup' && /bottle|cup|mug|juice|apple|banana|sandwich/.test(r.type))) return; const n = r.type + ' ' + r.name; usedT = SC.time; usedKind = /bottle|cup|mug|juice|glass|apple|banana|sandwich|drink/i.test(n) ? 'mouth' : /hammer|stamp|wrench/i.test(n) ? 'swing' : 'push'; }
  SC.on('grab', () => { grabbed = true; });
  SC.on('release', (rec) => {
    if (!hold || hold.rec !== rec) return;
    letting = { rec, obj: hold.obj, g: hold.g, t: 0, c: hold.c.clone(), q: hold.q.clone() }; hold = null;
    hands.forEach((h, i) => { if (!letting.g.H[i]) return; const from = copy(pose(), h.now); h.act = { t: 0, dur: 0.42, from, fn: (t, out) => { copy(out, from); const k = smooth(t / 0.2); out.p.y -= 0.09 * k; out.p.z -= 0.05 * k; for (let j = 0; j < 16; j++) out.c[j] += (OPEN[j] - out.c[j]) * k; return 1 - smooth((t - 0.2) / 0.22); } }; });
  });
  SC.on('throw', () => {
    if (!live()) return; const two = letting && letting.g.two;
    [0, 1].forEach((i) => {
      if (i && !two) return; const h = hands[i], s = h.sign, from = copy(pose(), h.now), to = pose();
      aimQ(V(-s * 0.2, two ? 0.1 : -0.25, -1), two ? V(-s, -0.3, 0) : V(-s * 0.2, -1, 0), to.q); to.p.set(s * (two ? 0.17 : 0.08), two ? -0.17 : -0.13, -0.55); to.c.set(OPEN);
      h.act = { t: 0, dur: 0.6, from, fn: (t, out) => { copy(out, from); mix(out, to, smooth(t / 0.13)); if (t > 0.13) out.p.y -= 0.16 * smooth((t - 0.13) / 0.3); return 1 - smooth((t - 0.3) / 0.3); } };
    });
  });

  // a punch with the fist, left and right in turn (js/mod/fight.js)
  SC.on('punch', (n) => {
    if (!live() || hold) return; const side = n ? 1 : 0, h = hands[side], s = h.sign, to = pose(), back = pose(); aimQ(V(-s * 0.12, 0.06, -1), V(-s * 0.25, -1, 0), to.q); to.p.set(s * 0.045, -0.1, -0.56); to.c.set(FIST); copy(back, to); back.p.set(s * 0.17, -0.2, -0.26);
    start(side, 0.36, (t, out) => { copy(out, back); mix(out, to, t < 0.06 ? 0 : t < 0.13 ? smooth((t - 0.06) / 0.07) : 1 - smooth((t - 0.16) / 0.12)); return t < 0.05 ? smooth(t / 0.05) : t < 0.26 ? 1 : 1 - smooth((t - 0.26) / 0.1); });
  });

  /* ================= every frame ================= */
  const F = V(), N = V(), SEAT = V(), qv = Q(), qn = Q(), c0 = V(), q0 = Q(), gp = V(), gq = Q();
  // the toy popper is held by the handle under it, the long stick by its end; [handle in the gadget, fingers, palm]
  const GADGET = { popper: [V(0, -0.085, 0.05), V(-0.4, 0.1, -1), V(-1, 0, 0.4)], stick: [V(0, 0, 0.11), V(-0.1, 0.4, -1), V(-1, 0, 0)] };
  // with hands it is held a little further from the eye than without them
  function gadgetAt(o) { const c = SC.camera; o.position.set(0.17, -0.14, -0.4).applyQuaternion(c.quaternion).add(c.position); o.quaternion.copy(c.quaternion); o.updateMatrixWorld(true); }
  function handleOf(v) { return v.mode === 'push' ? (/truck/i.test(v.name) ? [0.17, 1.13, -0.23] : [0.14, 0.98, -0.6]) : /scooter/i.test(v.name) ? [0.15, 0.93, 0.26] : null; }

  function update(dt) {
    if (!allowed()) return;
    if (!root) { if (!cfg.on) return; build(); }
    if (!cfg.on) { root.visible = false; forget(); hands.forEach((h) => { h.act = null; h.fresh = true; }); return; }
    const key = cfg.skin + ',' + cfg.sleeve; if (key !== lastCol) { lastCol = key; skinMat.color.set(SC.handSkins[clamp(cfg.skin | 0, 0, 4)][1]).convertSRGBToLinear(); sleeveMat.color.set(SC.handSleeves[clamp(cfg.sleeve | 0, 0, 4)][1]).convertSRGBToLinear(); }
    const cam = SC.camera, halfH = Math.tan(cam.fov * PI / 360), halfW = halfH * cam.aspect;
    const sp = Math.hypot(pl.vel.x, pl.vel.z), sit = !!pl.seat, air = !pl.ground && !sit;
    amp += ((air || sit ? 0 : clamp(sp / 2.6, 0, 2)) - amp) * Math.min(1, dt * 7); phase += sp * dt * (sp > 3.6 ? 2.75 : 4.03);
    if (pl.ground && !wasGround) landK = 1; wasGround = pl.ground; landK *= Math.exp(-dt * 6);
    chargeK += ((SC.charge || 0) - chargeK) * Math.min(1, dt * 14);
    const aim = SC.aim; wallK += ((aim && aim.t < 0.75 && !(aim.col && aim.col.ghost) ? clamp((0.75 - aim.t) / 0.5, 0, 1) : 0) - wallK) * Math.min(1, dt * 8);
    const run = clamp(amp - 1, 0, 1), breathe = Math.sin(SC.time * 1.6) * 0.0028, hop = clamp(-pl.vy * 0.011, -0.04, 0.045) - Math.sin(Math.min(1, landK) * PI) * 0.035;

    /* --- the held thing --- */
    // a cap on the head and an open umbrella are placed by their own module
    if (umbrella && (!SC.held || SC.held.obj !== umbrella)) { setNear(umbrella, false); umbrella = null; }
    if (SC.held && SC.held.type === 'umbrella2_open') umbrella = SC.held.obj;
    const held = SC.held && !SC.held.data.worn && SC.held.type !== 'umbrella2_open' ? SC.held : null, swapped = !!(hold && hold.rec.gone);
    if (hold && hold.rec !== held) { if (!hold.rec.gone) { setNear(hold.obj, false); home(hold.rec); } else setNear(hold.obj, false); hold = null; }
    if (held && !hold && held.obj) {
      if (letting && letting.rec === held) letting = null;
      const g = gripFor(held);
      if (g) {
        hold = { rec: held, obj: held.obj, g, t: grabbed && !swapped ? 0 : 1, c: V(), q: Q(), from: V(), fromQ: Q() };
        hold.fromQ.copy(held.obj.quaternion).multiply(qi.copy(g.qh).invert()); hold.from.copy(g.S.c).applyQuaternion(hold.fromQ).add(held.obj.position);
        hands.forEach((h, i) => { if (g.H[i]) h.act = null; });
      }
    }
    grabbed = false;
    let carried = 0;
    if (hold) {
      const g = hold.g, rec = hold.rec; hold.t += dt; setNear(hold.obj, true);
      seatOf(g, SEAT, halfH, halfW);
      SEAT.y += breathe + hop * 0.6 - Math.abs(Math.sin(phase * 0.5)) * 0.01 * amp; SEAT.x += Math.sin(phase * 0.5) * 0.006 * amp;
      { const z0 = SEAT.z; SEAT.z += Math.min(wallK * 0.1, Math.max(0, -SEAT.z - g.S.h.z - 0.24)); const k = SEAT.z / z0; SEAT.y *= k; SEAT.x *= k; } // closer to the eye, same place in the picture
      qv.identity();
      if (chargeK > 0.01) { const k = chargeK; SEAT.z += Math.min(0.065 * k, Math.max(0, -SEAT.z - g.S.h.z - 0.2)); SEAT.y += (g.two ? 0.015 : 0.085) * k; if (!g.two) SEAT.x += 0.025 * k; qv.setFromAxisAngle(X, (g.two ? 0.12 : 0.4) * k); }
      if (rec.kick > 0) { SEAT.z += 0.07 * rec.kick; SEAT.y += 0.012 * rec.kick; qv.multiply(qn.setFromAxisAngle(X, 0.16 * rec.kick)); } if (rec.data.reload > 0) { const k = Math.sin(PI * clamp(rec.data.reload, 0, 1)); SEAT.y -= 0.07 * k; qv.multiply(qn.setFromAxisAngle(X, -0.45 * k)); }
      const u = rec.def.fire ? 9 : SC.time - usedT;
      if (u < 1) {
        if (usedKind === 'mouth') { const k = smooth(u / 0.25) * (1 - smooth((u - 0.65) / 0.35)); SEAT.x += (0.025 - SEAT.x) * k; SEAT.y += (-0.09 - g.S.h.y * 0.5 - SEAT.y) * k; SEAT.z += (Math.min(-0.24, -g.S.h.z - 0.18) - SEAT.z) * k; qv.multiply(qn.setFromAxisAngle(X, 0.85 * k)); }
        else if (usedKind === 'swing') { const k = u < 0.22 ? -smooth(u / 0.22) * 0.5 : u < 0.34 ? -0.5 + 1.5 * smooth((u - 0.22) / 0.12) : 1 - smooth((u - 0.34) / 0.4); qv.multiply(qn.setFromAxisAngle(X, -0.8 * k)); SEAT.z -= 0.08 * Math.max(0, k); SEAT.y -= 0.03 * k; }
        else if (u < 0.45) { const k = Math.sin(u / 0.45 * PI); SEAT.z -= 0.07 * k; SEAT.y += 0.02 * k; qv.multiply(qn.setFromAxisAngle(X, -0.18 * k)); }
      }
      // things that module smallthings holds level to the ground (it adds the tilt of the head itself)
      const level = !g.posed ? 0 : /phone|calculator/.test(rec.type) ? 1 : clamp((((rec.px && rec.px[0]) || 0) - 0.55) * 4, 0, 1);
      if (level) qv.premultiply(qn.setFromAxisAngle(X, -pl.pitch * level));
      // from where it lay into the hands: the hand gets there first, then both come back
      carried = smooth((hold.t - 0.14) / 0.3);
      if (carried < 1) { viewOf(hold.from, c0); q0.copy(cam.quaternion).invert().multiply(hold.fromQ); hold.c.copy(c0).lerp(SEAT, carried); hold.q.copy(q0).slerp(qv, carried); hold.c.y += Math.sin(carried * PI) * 0.05; } else { hold.c.copy(SEAT); hold.q.copy(qv); }
      drawThing(hold, hold.c, hold.q);
    }
    if (letting) {
      const l = letting; l.t += dt; const k = smooth(l.t / 0.16);
      if (l.rec.gone || l.rec === held || k >= 1) endLetting();
      else { qn.copy(l.rec.quat); gp.set(0, l.rec.size.h / 2, 0).applyQuaternion(qn).add(tc.set(l.rec.x, l.rec.y, l.rec.z)); viewOf(gp, c0); q0.copy(cam.quaternion).invert().multiply(qn).multiply(qi.copy(l.g.qh).invert()); c0.lerp(l.c, 1 - k); q0.slerp(l.q, 1 - k); drawThing(l, c0, q0); }
    }

    /* --- the hands --- */
    const riding = SC.fnDebug && SC.fnDebug.riding && SC.fnDebug.riding(), bar = riding && !hold ? handleOf(riding) : null;
    gad = !hold && SC.fnGadget ? SC.fnGadget() : null;
    if (gad) { setNear(gad, true); gadgetAt(gad); }
    const rz = 0.42, rx = Math.min(0.29, halfW * rz * 0.7), ry = -halfH * rz * (cam.aspect < 0.9 ? 1.08 : 1.02);
    hands.forEach((h, i) => {
      const s = h.sign, T = h.tgt, sw = Math.sin(phase * 0.5 + (s > 0 ? 0 : PI)) * Math.min(amp, 1.4);
      // relaxed at the lower corner, swinging with the steps
      T.p.set(s * rx, ry + breathe * (s > 0 ? 1 : 0.8) + hop, -rz);
      F.set(-s * 0.3, 0.34, -1); N.set(-s * 0.85, -0.55, 0.05);
      T.p.z += -sw * (0.035 + run * 0.035) + wallK * 0.1; T.p.y += Math.abs(sw) * 0.012 + run * 0.035 - wallK * 0.015; T.p.x += s * run * 0.01;
      F.y += sw * 0.14 + run * 0.25;
      if (pl.crouch && !sit) { T.p.y += 0.012; T.p.x *= 0.93; }
      if (air) { T.p.x *= 1.05; F.x -= s * 0.1; }
      if (sit) { T.p.set(s * Math.min(0.2, rx * 0.85), ry - 0.012 + breathe, -rz); F.set(-s * 0.3, 0.1, -1); N.set(-s * 0.15, -1, 0); }
      aimQ(F, N, T.q); T.c.set(RELAX); if (run > 0) for (let k = 0; k < 16; k++) T.c[k] += (RUN[k] - T.c[k]) * run; if (air) for (let k = 0; k < 16; k++) T.c[k] += (OPEN[k] - T.c[k]) * 0.4;
      h.shoulder.set(s * Math.min(0.24, halfW * 0.34 + 0.05), -0.52, 0.05);
      let rate = 12, rigid = 0;
      if (bar) { // hands on the handle
        const v = riding; v.f.obj.updateMatrixWorld(true); gp.set(-s * bar[0], bar[1], bar[2]); v.inner.localToWorld(gp); viewOf(gp, c0);
        tc.set(-Math.sin(v.h), -0.35, -Math.cos(v.h)).applyQuaternion(qi); // qi: the inverse of the camera, set by viewOf
        N.set(0, -1, 0).applyQuaternion(qi); aimQ(tc, N, T.q); T.p.copy(c0).addScaledVector(F.set(0, 0, -1).applyQuaternion(T.q), -0.075).addScaledVector(N, -0.028); T.c.set(BAR); rate = 40;
        h.shoulder.set(Math.cos(pl.yaw) * s * 0.2, 0, -Math.sin(pl.yaw) * s * 0.2); h.shoulder.add(cam.position); h.shoulder.y -= 0.3; viewOf(tc.copy(h.shoulder), h.shoulder);
      }
      if (gad && s > 0) {
        const g = GADGET[gad.children.some((m) => m.isMesh && m.material.transparent) ? 'popper' : 'stick']; viewOf(gad.localToWorld(gp.copy(g[0])), c0);
        aimQ(g[1], g[2], T.q); T.p.copy(c0).addScaledVector(F.set(0, 0, -1).applyQuaternion(T.q), -0.072).addScaledVector(N.set(0, -1, 0).applyQuaternion(T.q), -0.03); T.c.set(BAR); rigid = 1;
      }
      const gh = hold && hold.g.H[i];
      if (gh) {
        T.p.copy(gh.p); T.q.copy(gh.q); T.c.set(gh.c); const pv = hold.rec.pv, g = hold.g;
        if (pv) { qi.copy(g.qh).invert(); T.p.add(g.S.c).applyQuaternion(qi).applyQuaternion(pv.quaternion).add(pv.position).applyQuaternion(g.qh).sub(g.S.c); qn.copy(g.qh).multiply(pv.quaternion).multiply(qi); T.q.premultiply(qn); }
        T.p.applyQuaternion(hold.q).add(hold.c); T.q.premultiply(hold.q);
        const d = T.p.length(); if (d > 0.82) T.p.multiplyScalar(0.82 / d);
        rigid = smooth(hold.t / 0.16);
        if (rigid < 1) for (let k = 0; k < 16; k++) T.c[k] += (OPEN[k] - T.c[k]) * (1 - smooth((hold.t - 0.08) / 0.1));
      } else if (hold && !h.act) { // the other hand stays low while one holds something
        T.p.y -= 0.035; T.p.x *= 1.04;
      }
      const hr = hold && hold.g.posed ? hold.rec : null, um = SC.held && SC.held.type === 'umbrella2_open' && SC.held.obj;
      if (hr && hr.pv && hr.pv.children.some((c) => !c.visible)) { // an open book lies on both hands, the thumbs outside the pages
        const z = hr.size, flat = z.h <= z.w, W = flat ? z.w : z.d, D = flat ? z.d : z.h; hr.obj.updateMatrixWorld(true); viewOf(hr.pv.localToWorld(gp.set(s * W * 1.02, z.h / 2 - 0.016, D * 0.08)), c0);
        hr.pv.getWorldQuaternion(gq).premultiply(qi); N.set(0, 1, 0).applyQuaternion(gq); tc.set(s * 0.25, 0, -1).applyQuaternion(gq); aimQ(tc, N, T.q); T.p.copy(c0).addScaledVector(tc.set(0, 0, -1).applyQuaternion(T.q), -0.065).addScaledVector(N, -0.022); T.c.set(OPEN); T.c[15] = 0; rigid = 0; rate = 25; // eased: the hands slide under the pages when the book opens, they do not jump
      } else if (um && s > 0) { // the handle of the open umbrella, which its own module holds over the head
        um.updateMatrixWorld(true); viewOf((SC.held.pv || um).localToWorld(gp.set(0, 0.09, 0)), c0); F.set(-0.6, 0.15, -1); N.set(-1, 0, 0.6); aimQ(F, N, T.q);
        T.p.copy(c0).addScaledVector(F.set(0, 0, -1).applyQuaternion(T.q), -0.075).addScaledVector(N.set(0, -1, 0).applyQuaternion(T.q), -0.022); T.c.set(BAR); rigid = 1; setNear(um, true);
      }
      if (h.fresh) { copy(h.base, T); h.fresh = false; } else mix(h.base, T, rigid >= 1 ? 1 : 1 - Math.exp(-rate * dt));
      if (rigid > 0 && rigid < 1) mix(h.base, T, rigid);
      copy(h.now, h.base);
      const A = h.act;
      if (A) { A.t += dt; if (A.t >= A.dur) h.act = null; else { const w = A.fn(A.t, tmp); if (w > 0) mix(h.now, tmp, Math.min(1, w)); } }
      // keep the wrist out of the near plane
      if (h.now.p.z > -0.16) h.now.p.z = -0.16;
      h.mesh.position.copy(h.now.p); h.mesh.quaternion.copy(h.now.q); setFingers(h, h.now.c); sleeve(h);
    });
    root.position.copy(cam.position); root.quaternion.copy(cam.quaternion);
    uAt.value.set(pl.pos.x, cam.position.y - 0.25, pl.pos.z);
  }

  // called just before every picture, also while the game is paused
  SC.preRender = () => {
    if (!root) return;
    const show = cfg.on && !SC.paused;
    root.visible = show;
    if (hold && cfg.on && !hold.rec.gone) drawThing(hold, hold.c, hold.q); // after every other tick (the lift moves held things too)
    if (gad && show && gad.visible) gadgetAt(gad);
  };
  SC.on('ready', () => { if (!allowed()) return; SC.tick((dt) => { update(dt); }); });
  SC.hands = { get state() { return { hold: hold && { kind: hold.g.kind, two: hold.g.two, t: hold.t }, hands, root }; } };
})();
