/* The surroundings of the school, 500 m around it. Everything comes from data/town.*, which school-tools/town/ makes out of the national LiDAR scan and
   open map data: height of the ground, outlines and heights of the buildings, shape of the roofs, places and sizes of the trees, water, zebra
   crossings. Nothing is made up: colours of walls, windows, signs, cars and lamps are not in the data, so walls and roofs are plain. No names.
   The ground is one picture with the real sunlight and shadows in it. Behind the water and at the edge nobody can go on (SC.terrain = -Infinity).
   SC.town: ready, data, height(x, z). Switch: SC.plan.town in core/plan.js. */
(function () {
  const SC = window.SC, P = SC.plan, K = SC.K, PI = Math.PI, clamp = SC.clamp; if (!P.town) return;
  const T = (SC.town = { ready: false }), root = new THREE.Group(); let D = null, H = null, M = 0, X0 = 0, Z0 = 0, S = 4, wet = [];
  const lin = (c) => new THREE.Color(c).convertSRGBToLinear(), keep = (m) => { m.userData.whole = true; return m; }; // whole: the ruin after the secret button leaves the town alone

  /* ---------- height of the ground ---------- */
  const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
  T.height = (x, z) => { const u = clamp((x - X0) / S, 0, M - 1.001), w = clamp((z - Z0) / S, 0, M - 1.001), i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, h = (q, r) => H[r * M + q] / 100; return a + b < 1 ? h(i, j) + (h(i + 1, j) - h(i, j)) * a + (h(i, j + 1) - h(i, j)) * b : h(i + 1, j + 1) + (h(i, j + 1) - h(i + 1, j + 1)) * (1 - a) + (h(i + 1, j) - h(i + 1, j + 1)) * (1 - b); };
  const R1 = 500; T.far = (x, z) => Math.hypot(x - D.cx, z - D.cz) > R1;
  const swim = (x, z, h) => wet.some(([y, p, b]) => h < y + 0.25 && x > b[0] && x < b[2] && z > b[1] && z < b[3] && inPoly(p, x, z));

  /* ---------- building it ---------- */
  function mesh(pos, nor, col, ix, mat, uv) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (ix) g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(ix, 1) : new THREE.Uint16BufferAttribute(ix, 1)); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; root.add(m); return m; }
  function ground(img) {
    const map = new THREE.Texture(img); map.encoding = THREE.sRGBEncoding; map.anisotropy = 8; map.needsUpdate = true;
    // close to the feet the picture is too coarse: a fine grain on top
    const grain = K.canvasTex('town:grain', 128, 128, (g, w) => { const r = SC.rng(5), d = g.createImageData(w, w); for (let i = 0; i < w * w; i++) { const v = r() * 255; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); }, true); grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
    const m = keep(new THREE.MeshBasicMaterial({ map })); m.onBeforeCompile = (s) => { s.uniforms.grain = { value: grain }; s.uniforms.scSun = SC.uniforms.scSun; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 tW;').replace('#include <project_vertex>', '#include <project_vertex>\ntW = transformed;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D grain; uniform float scSun; varying vec3 tW;').replace('#include <map_fragment>', '#include <map_fragment>\nfloat tN = clamp(1.0 - distance(tW, cameraPosition) / 40.0, 0.0, 1.0); float tG = (texture2D(grain, tW.xz * 0.41).r - 0.5) * 0.9 + (texture2D(grain, tW.xz * 0.12 + 0.37).r - 0.5) * 0.8 + (texture2D(grain, tW.xz * 0.031 + 0.11).r - 0.5) * 0.5; diffuseColor.rgb *= 1.0 + tG * (0.25 + 0.75 * tN) * (0.1 + 0.9 * scSun);'); };
    // cells under the school are left out: floors are there, and the secret stairs go through
    const foot = P.rooms.filter((r) => !r.away && (r.L === 'G' || r.secret)).map((r) => [r.x0 - 0.6, r.z0 - 0.6, r.x1 + 0.6, r.z1 + 0.6]), under = (x, z) => foot.some((f) => x > f[0] && x < f[2] && z > f[1] && z < f[3]);
    const C = 32; for (let cj = 0; cj < M - 1; cj += C) for (let ci = 0; ci < M - 1; ci += C) {
      const nx = Math.min(C, M - 1 - ci), nz = Math.min(C, M - 1 - cj), pos = [], uv = [], ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = X0 + (ci + i) * S, z = Z0 + (cj + j) * S; pos.push(x, H[(cj + j) * M + ci + i] / 100, z); uv.push((x - X0) / (2 * D.half), 1 - (z - Z0) / (2 * D.half)); }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + (ci + i) * S, z = Z0 + (cj + j) * S; let all = Math.abs(x - 25) < 90 && Math.abs(z - 25) < 90; for (let a = 0; a <= 4 && all; a++) for (let b = 0; b <= 4 && all; b++) if (!under(x + a, z + b)) all = false; if (all) continue; const o = j * (nx + 1) + i; ix.push(o, o + nx + 1, o + 1, o + 1, o + nx + 1, o + nx + 2); }
      mesh(pos, null, null, ix, m, uv);
    }
  }
  const WALL = lin('#dcd8cf'), ROOF = lin('#9c9891'), SCHOOL = lin(SC.shell.wall), solids = []; // solids: walls as [x, z, half length, yaw, y0, y1], made where the player is
  function houses() {
    const by = new Map(), chunk = (x, z) => { const k = Math.floor(x / 170) + ',' + Math.floor(z / 170); let c = by.get(k); if (!c) by.set(k, (c = { p: [], n: [], c: [], i: [] })); return c; };
    const quad = (c, v, n, col) => { const o = c.p.length / 3; const sh = 0.74 + 0.3 * Math.max(0, n[0] * -0.31 + n[1] * 0.87 + n[2] * 0.38); v.forEach((q) => { c.p.push(q[0], q[1], q[2]); c.n.push(n[0], n[1], n[2]); c.c.push(col.r * sh, col.g * sh, col.b * sh); }); /* the side in the sun is lighter */ for (let k = 1; k < v.length - 1; k++) c.i.push(o, o + k, o + k + 1); };
    const facing = (v, n) => { const a = v[0], b = v[1], c = v[2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] < 0 ? v.slice().reverse() : v; };
    const area = (p) => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a; };
    function body(p, holes, y0, top, col, roofCol, ridge) { // top(x, z): height of the roof at a point of the outline
      { let a = 1e9, c = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); d = Math.min(d, p[i + 1]); e = Math.max(e, p[i + 1]); } const f = [p, top, holes]; for (let i = Math.floor(a / 16); i <= Math.floor(c / 16); i++) for (let j = Math.floor(d / 16); j <= Math.floor(e / 16); j++) { const k = i + ',' + j; (roofs.get(k) || roofs.set(k, []).get(k)).push(f); } }
      let sx = 0, sz = 0; for (let i = 0; i < p.length; i += 2) { sx += p[i]; sz += p[i + 1]; } const c = chunk(sx / p.length * 2, sz / p.length * 2);
      [p].concat(holes || []).forEach((q, k) => { const s = Math.sign(area(q)) * (k ? -1 : 1); for (let i = 0; i < q.length; i += 2) {
        const x0 = q[i], z0 = q[i + 1], x1 = q[(i + 2) % q.length], z1 = q[(i + 3) % q.length], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.02) continue; const n = [(z1 - z0) / L * s, 0, -(x1 - x0) / L * s], low = Math.min(y0, T.height(x0, z0), T.height(x1, z1)) - 0.4;
        const gap = T.doorway && T.doorway(x0, z0, x1, z1, L), seg = (a, b, ya, yb) => { const A = [x0 + (x1 - x0) * a / L, z0 + (z1 - z0) * a / L], B = [x0 + (x1 - x0) * b / L, z0 + (z1 - z0) * b / L], m = ridge && ya < 0 ? ridge.cross(A, B) : null, v = [[A[0], ya == null || ya < -50 ? low : ya, A[1]], [B[0], ya == null || ya < -50 ? low : ya, B[1]], [B[0], yb == null ? top(B[0], B[1]) : yb, B[1]]]; if (m) v.push([m[0], top(m[0], m[1]), m[1]]); v.push([A[0], yb == null ? top(A[0], A[1]) : yb, A[1]]); quad(c, facing(v, n), n, col); };
        if (gap) { seg(0, gap[0], -99); seg(gap[1], L, -99); seg(gap[0], gap[1], gap[2]); } else seg(0, L, -99);
        const parts = gap ? [[0, gap[0]], [gap[1], L]] : [[0, L]]; parts.forEach(([a, b]) => { const n2 = Math.max(1, Math.ceil((b - a) / 5)); for (let k2 = 0; k2 < n2; k2++) { const m = a + (b - a) * (k2 + 0.5) / n2; solids.push([x0 + (x1 - x0) * m / L - n[0] * 0.15, z0 + (z1 - z0) * m / L - n[2] * 0.15, (b - a) / n2 / 2, -Math.atan2(z1 - z0, x1 - x0), low, top(x0, z0) + 0.3]); } });
      } });
      if (ridge) return ridge.roof(c, quad, facing, roofCol);
      const V2 = (q) => { const l = []; for (let i = 0; i < q.length; i += 2) l.push(new THREE.Vector2(q[i], q[i + 1])); return l; }, a = V2(p), hs = (holes || []).map(V2), y = top(p[0], p[1]), all = a.concat(...hs), o = c.p.length / 3; let f = []; try { f = THREE.ShapeUtils.triangulateShape(a, hs); } catch (e) { return; }
      all.forEach((q) => { c.p.push(q.x, y, q.y); c.n.push(0, 1, 0); c.c.push(roofCol.r, roofCol.g, roofCol.b); }); f.forEach(([i, j, k]) => { const A = all[i], B = all[j], C = all[k], up = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y) > 0; c.i.push(o + i, o + (up ? j : k), o + (up ? k : j)); });
    }
    // a gable roof over the smallest rectangle around the outline: eaves and ridge as measured
    function gable(b) {
      const ca = Math.cos(b.a), sa = Math.sin(b.a); let u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9; for (let i = 0; i < b.p.length; i += 2) { const u = b.p[i] * ca + b.p[i + 1] * sa, w = -b.p[i] * sa + b.p[i + 1] * ca; u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
      const wm = (w0 + w1) / 2, hw = (w1 - w0) / 2, W = (x, z) => -x * sa + z * ca, top = (x, z) => b.y + b.e + (b.t - b.e) * clamp(1 - Math.abs(W(x, z) - wm) / hw, 0, 1), at = (u, w) => [u * ca - w * sa, u * sa + w * ca], e = 0.35, sl = (b.t - b.e) / hw;
      return { top, cross: (A, B) => { const a = W(A[0], A[1]) - wm, c = W(B[0], B[1]) - wm; if (a * c >= -0.02) return null; const k = a / (a - c); return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k]; },
        roof(c, quad, facing, col) { const y1 = b.y + b.t + 0.06, y0 = b.y + b.e - sl * e + 0.06, P3 = (u, w, y) => { const q = at(u, w); return [q[0], y, q[1]]; }, l = Math.hypot(1, sl); [[-1, w0 - e], [1, w1 + e]].forEach(([s, w]) => { const v = [P3(u0 - e, w, y0), P3(u1 + e, w, y0), P3(u1 + e, wm, y1), P3(u0 - e, wm, y1)], nh = at(0, s * sl / l), n = [nh[0], 1 / l, nh[1]]; quad(c, facing(v, n), n, col); const d = n.map((q) => -q); quad(c, facing(v.map((q) => [q[0], q[1] - 0.02, q[2]]), d), d, col); }); } };
    }
    D.buildings.forEach((b) => { if (b.t > b.e + 0.01) { const g = gable(b); body(b.p, null, b.y, g.top, WALL, ROOF, g); } else if (b.q) { const n = solids.length; body(b.p, b.h, b.y, () => b.y - 0.9, WALL, ROOF); const low = Math.min(...b.q.map((q) => q[0])); for (let i = n; i < solids.length; i++) solids[i][5] = b.y + low; /* the outline is closed even where the parts leave a slit */ b.q.forEach(([h, p]) => body(p, null, b.y, () => b.y + h, WALL, ROOF)); } else body(b.p, b.h, b.y, () => b.y + b.e, WALL, ROOF); });
    D.blocks.forEach((b) => body(b.p, null, -0.05, () => b.e, SCHOOL, ROOF)); // parts of the real school that the game does not have inside
    const lab = [33, 1.8, 36.9, 1.8, 36.9, 7.8, 39.2, 7.8, 39.2, 15.4, 34, 15.4, 34, 7.8, 33, 7.8], n0 = solids.length; body(lab, null, 0.3, () => 3.3, SCHOOL, ROOF); solids.length = n0; // the fab lab seen from outside: its own walls (fablab.js) stop you
    const mat = SC.patch(keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }))); by.forEach((c) => mesh(c.p, c.n, c.c, c.i, mat));
  }
  function trees() {
    const n = D.trees.length / 4, cr = new THREE.IcosahedronGeometry(1, 2), a = cr.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const k = 1 + 0.13 * Math.sin(v.x * 5 + 1) * Math.sin(v.y * 4.3) + 0.09 * Math.sin(v.z * 7 + v.x * 3); a.setXYZ(i, v.x * k, v.y * k, v.z * k); } cr.computeVertexNormals();
    const by = new Map(); for (let i = 0; i < n; i++) { const x = D.trees[i * 4], z = D.trees[i * 4 + 1], k = Math.floor(x / 260) + ',' + Math.floor(z / 260); (by.get(k) || by.set(k, []).get(k)).push(i); }
    const leaf = SC.patch(keep(new THREE.MeshStandardMaterial({ color: lin('#5f7f45'), roughness: 1 }))), bark = SC.patch(keep(new THREE.MeshStandardMaterial({ color: lin('#6d5a48'), roughness: 1 }))), tr = new THREE.CylinderGeometry(0.6, 1, 1, 6, 1, true).translate(0, 0.5, 0), M4 = new THREE.Matrix4();
    by.forEach((l) => { const c = new THREE.InstancedMesh(cr, leaf, l.length), t = new THREE.InstancedMesh(tr, bark, l.length), box = new THREE.Box3(); l.forEach((i, k) => { const x = D.trees[i * 4], z = D.trees[i * 4 + 1], h = D.trees[i * 4 + 2], r = D.trees[i * 4 + 3], y = T.height(x, z), low = Math.min(h * 0.22, 2.4), hh = (h - low) / 2; c.setMatrixAt(k, M4.makeRotationY(i * 1.7).scale(v.set(r, hh, r)).setPosition(x, y + low + hh, z)); const w = 0.06 + h * 0.013; t.setMatrixAt(k, M4.makeScale(w, low + hh * 0.7, w).setPosition(x, y - 0.1, z)); box.expandByPoint(v.set(x - r, y, z - r)); box.expandByPoint(v.set(x + r, y + h, z + r)); solids.push([x, z, w, 0, y - 0.3, y + low + 0.5, w]); }); [c, t].forEach((m) => { m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.box = box; root.add(m); boxed.push(m); }); });
  }
  const boxed = [], roofs = new Map();
  // the roof under the feet of somebody who is up there
  const roofAt = (x, z, y) => { let b = -Infinity; const l = roofs.get(Math.floor(x / 16) + ',' + Math.floor(z / 16)); if (l) for (const [p, top, holes] of l) { const h = top(x, z); if (h <= y + 0.6 && h > b && inPoly(p, x, z) && !(holes || []).some((q) => inPoly(q, x, z))) b = h; } return b; };
  function rest() {
    const zg = []; for (let i = 0; i < D.zebra.length; i += 4) zg.push(D.zebra.slice(i, i + 4)); const p = [], ix = [], white = keep(new THREE.MeshBasicMaterial({ color: lin('#d9d9d4'), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
    zg.forEach(([x, z, a, w]) => { const c = Math.cos(a), s = Math.sin(a), n = Math.floor(w / 1); for (let k = 0; k < n; k++) { const v = -w / 2 + (k + 0.25) * w / n, o = p.length / 3; [[-1.5, v], [1.5, v], [1.5, v + 0.5], [-1.5, v + 0.5]].forEach(([q, r]) => { const X = x + q * c - r * s, Z = z + q * s + r * c; p.push(X, T.height(X, Z) + 0.03, Z); }); ix.push(o, o + 2, o + 1, o, o + 3, o + 2); } }); if (ix.length) mesh(p, null, null, ix, white);
    const g = new THREE.Group(), st = K.mat('#8b9094', { rough: 0.5, metal: 0.3 }), gl = K.mat('#9fb6c4', { rough: 0.05, opacity: 0.3 }); // bus stops: a pole; where the map says so also a shelter
    for (let i = 0; i < D.stops.length; i += 3) { const x = D.stops[i], z = D.stops[i + 1], y = T.height(x, z); K.cyl(g, 0.04, 2.6, x, y + 1.3, z, st, { seg: 8 }); K.box(g, 0.45, 0.45, 0.03, x, y + 2.15, z, st); if (D.stops[i + 2]) { K.box(g, 3, 0.08, 1.4, x, y + 2.35, z + 1.2, st); K.box(g, 3, 2, 0.02, x, y + 0.3, z + 1.85, gl); [-1.45, 1.45].forEach((q) => K.box(g, 0.06, 2.35, 0.06, x + q, y, z + 1.85, st)); solids.push([x, z + 1.85, 1.5, 0, y, y + 2.4, 0.08]); } solids.push([x, z, 0.05, 0, y, y + 2.6, 0.05]); }
    D.barriers.forEach(([k, l, h]) => { const m = K.mat(['#5f7f45', '#8b9094', '#b9b4aa', '#aaa69d'][k], { rough: 0.95 }), t = [0.7, 0.05, 0.22, 0.3][k]; for (let i = 0; i < l.length - 2; i += 2) { const L = Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]); for (let n = Math.max(1, Math.ceil(L / 5)), q = 0; q < n; q++) { const f = (q + 0.5) / n, x = l[i] + (l[i + 2] - l[i]) * f, z = l[i + 1] + (l[i + 3] - l[i + 1]) * f, y = T.height(x, z), a = -Math.atan2(l[i + 3] - l[i + 1], l[i + 2] - l[i]); K.box(g, L / n + 0.02, h + 0.3, t, x, y - 0.3, z, m, { rot: [0, a, 0] }); solids.push([x, z, L / n / 2, a, y - 0.3, y + h, t / 2]); } } });
    const b = K.bake(g); b.traverse((m) => { if (m.isMesh) { SC.patch(m.material); m.matrixAutoUpdate = false; m.updateMatrix(); } }); root.add(b);
    D.water.forEach(([y, q]) => { const l = [], xs = [], zs = []; for (let i = 0; i < q.length; i += 2) { l.push(new THREE.Vector2(q[i], q[i + 1])); xs.push(q[i]); zs.push(q[i + 1]); } wet.push([y, q, [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]]); const f = THREE.ShapeUtils.triangulateShape(l, []), pos = [], ix2 = []; l.forEach((v) => pos.push(v.x, y, v.y)); f.forEach(([i, j, k]) => { const A = l[i], E = l[j], C = l[k], up = (E.y - A.y) * (C.x - A.x) - (E.x - A.x) * (C.y - A.y) > 0; ix2.push(i, up ? j : k, up ? k : j); }); mesh(pos, null, null, ix2, keep(new THREE.MeshBasicMaterial({ color: lin('#6f9a9c') }))); });
  }

  /* ---------- sky with the time of day ---------- */
  let sky = null; const KEYS = [[-16, '#050916', '#121a30', '#0d1220', '#2b3450'], [-7, '#152347', '#4d4a66', '#20263c', '#4a4a63'], [-2, '#2c4676', '#d98d62', '#3d4558', '#b7827a'], [4, '#5583b5', '#f0cfa6', '#77868f', '#f3d9c0'], [13, '#3f7dbf', '#cfe1ee', '#93a6b2', '#ffffff'], [60, '#3a78bd', '#d3e4f0', '#93a6b2', '#ffffff']];
  const keyAt = (e, k) => { let i = 0; while (i < KEYS.length - 2 && e > KEYS[i + 1][0]) i++; const a = KEYS[i], b = KEYS[i + 1]; return new THREE.Color(a[k]).lerp(new THREE.Color(b[k]), clamp((e - a[0]) / (b[0] - a[0]), 0, 1)); };
  function makeSky() {
    const c = () => ({ value: new THREE.Color() });
    sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), keep(new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { top: c(), hor: c(), cloud: c(), glow: c(), sun: { value: new THREE.Vector3(0, 1, 0) }, star: { value: 0 }, sunI: { value: 1 }, t: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, hor, cloud, glow, sun; uniform float star, sunI, t;
        float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float h3(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
        void main(){ vec3 n = normalize(d); float y = n.y; vec3 c = mix(hor, top, pow(clamp(y * 1.15, 0.0, 1.0), 0.52)); float sd = max(dot(n, sun), 0.0), cl = 0.0; c += glow * (pow(sd, 5.0) * 0.28 * (1.0 - clamp(y, 0.0, 1.0)) + pow(sd, 160.0) * 0.16) * sunI;
          if (star > 0.01 && y > 0.0) { vec3 g = n * 75.0, id = floor(g); float r = h3(id); if (r > 0.975) c += star * (0.45 + 0.55 * h3(id + 7.0)) * smoothstep(0.24, 0.02, length(fract(g) - 0.5)); }
          if (y > 0.0) { vec2 p = n.xz / (y + 0.14) * 1.5 + vec2(t * 0.012, t * 0.004); float f = vn(p) * 0.5 + vn(p * 2.1 + 3.0) * 0.27 + vn(p * 4.3 + 9.0) * 0.15 + vn(p * 8.9) * 0.08; cl = smoothstep(0.5, 0.78, f) * smoothstep(0.03, 0.22, y); c = mix(c, cloud * (1.02 - 0.22 * smoothstep(0.6, 0.95, f)), cl * 0.88); }
          c += glow * smoothstep(0.99970, 0.99990, sd) * (1.0 - cl * 0.8) * sunI; gl_FragColor = vec4(c, 1.0); }` })));
    sky.frustumCulled = false; sky.renderOrder = -900; sky.matrixAutoUpdate = false; root.add(sky);
  }
  SC.hour = 11; let sunNow = 1;
  SC.setTime = function (h) {
    h = ((+h || 0) % 24 + 24) % 24; SC.hour = h; if (!sky) return; const w = (h - 12.25) / 24 * 2 * PI, el = (Math.cos(w) - 0.195) * 43, q = clamp((el + 12) / 21, 0, 1), s = 0.05 + 0.95 * q * q * (3 - 2 * q), u = sky.material.uniforms, a = (h - 12.25) * 15 * PI / 180, ce = Math.cos(el * PI / 180);
    u.top.value.copy(keyAt(el, 1)); u.hor.value.copy(keyAt(el, 2)); u.cloud.value.copy(keyAt(el, 4)); u.glow.value.set(el < 8 ? '#ffb070' : '#fff3d8'); u.sunI.value = clamp((el + 9) / 9, 0, 1); u.star.value = clamp((-4 - el) / 8, 0, 1); u.sun.value.set((-5 * Math.cos(a) - 6 * Math.sin(a)) / 7.8 * ce, Math.sin(el * PI / 180), (6 * Math.cos(a) - 5 * Math.sin(a)) / 7.8 * ce); // at noon the sun stands where the shadows on the ground say
    if (SC.scene.fog) SC.scene.fog.color.copy(u.hor.value).convertSRGBToLinear(); if (Math.abs(s - sunNow) > 0.004) { sunNow = s; SC.uniforms.scSun.value = s; SC.relightAll(); }
  };

  /* ---------- walls and ground to bump into, only around the player and what he threw ---------- */
  const live = new Map(), cells = new Map(); let due = 0;
  function near(list) {
    const want = new Set(); list.forEach(([x, z, far]) => { for (let i = -far; i <= far; i++) for (let j = -far; j <= far; j++) want.add((Math.floor(x / 16) + i) + ',' + (Math.floor(z / 16) + j)); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) want.add('g' + (Math.floor(x / 16) + i) + ',' + (Math.floor(z / 16) + j)); }); // walls far around (shots), ground only close by
    live.forEach((l, k) => { if (!want.has(k)) { l.forEach(SC.delSolid); live.delete(k); } });
    want.forEach((k) => { if (live.has(k)) return; const floor = k[0] === 'g', [a, b] = k.slice(+floor).split(',').map(Number), l = (floor ? [] : cells.get(k) || []).map((s) => { const t = s[6] || 0.15; return SC.addSolid({ x: s[0], z: s[1], y: (s[4] + s[5]) / 2, hx: s[2], hy: (s[5] - s[4]) / 2, hz: t, c: Math.cos(s[3]), s: Math.sin(s[3]) }); });
      if (floor) for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const x = a * 16 + i * 2, z = b * 16 + j * 2, h = SC.terrain(x + 1, z + 1); if (h === -Infinity || under(x + 1, z + 1)) continue; l.push(SC.solid(x, h - 1, z, x + 2, h, z + 2, { walk: true })); } live.set(k, l); });
  }
  let feet = [], hollow = null; const HX = -18, HZ = -26, HW = 180, HD = 204; // half metres: places between the rooms that cannot be reached from outside belong to the school too
  const under = (x, z) => { if (x < HX || z < HZ || x >= HX + HW / 2 || z >= HZ + HD / 2) return false; return hollow ? !!hollow[Math.floor((z - HZ) * 2) * HW + Math.floor((x - HX) * 2)] || feet.some((f) => x > f[0] && x < f[2] && z > f[1] && z < f[3]) : feet.some((f) => x > f[0] && x < f[2] && z > f[1] && z < f[3]); };
  function hollows() {
    const g = new Uint8Array(HW * HD).fill(1), q = [], shut = (i, j) => { const x = HX + (i + 0.5) / 2, z = HZ + (j + 0.5) / 2; return feet.some((f) => x > f[0] - 0.3 && x < f[2] + 0.3 && z > f[1] - 0.3 && z < f[3] + 0.3); }, go = (i, j) => { if (i < 0 || j < 0 || i >= HW || j >= HD || !g[j * HW + i] || shut(i, j)) return; g[j * HW + i] = 0; q.push([i, j]); };
    for (let i = 0; i < HW; i++) { go(i, 0); go(i, HD - 1); } for (let j = 0; j < HD; j++) { go(0, j); go(HW - 1, j); } while (q.length) { const [i, j] = q.pop(); go(i + 1, j); go(i - 1, j); go(i, j + 1); go(i, j - 1); }
    for (let j = 0; j < HD; j++) for (let i = 0; i < HW; i++) if (g[j * HW + i]) { const x = HX + (i + 0.5) / 2, z = HZ + (j + 0.5) / 2; if (feet.some((f) => x > f[0] - 0.8 && x < f[2] + 0.8 && z > f[1] - 0.8 && z < f[3] + 0.8) && !feet.some((f) => x > f[0] && x < f[2] && z > f[1] && z < f[3]) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !g[(j + b) * HW + i + a])) g[j * HW + i] = 0; } /* right at the outer walls there is ground */ hollow = g;
  }
  SC.tick((dt) => {
    if (!T.ready) return; if (sky && SC.OUT.draw) sky.material.uniforms.t.value = SC.time; due -= dt; if (due > 0) return; due = 0.25; const p = SC.player.pos, l = []; if (SC.player.room === SC.OUT || edge(p.x, p.z)) l.push([p.x, p.z, 3]);
    SC.looseThings.forEach((r) => { if (l.length < 12 && r.b && r.b.sleepState !== 2 && (r.room === SC.OUT || edge(r.x, r.z)) && Math.hypot(r.x - p.x, r.z - p.z) > 12) l.push([r.x, r.z, 1]); }); near(l);
    if (SC.player.room === SC.OUT && Math.hypot(p.x - D.cx, p.z - D.cz) > R1 - 4 && !(SC.time - said < 8)) { said = SC.time; SC.say('The map ends here.'); }
  });
  let said = -99; const edge = (x, z) => x < -8 || x > 60 || z < -8 || z > 66 || (x > 26 && z > 20) || x > 36;
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4();
  T.frame = () => { if (!root.parent || !SC.OUT.draw) return; const c = SC.camera; fr.setFromProjectionMatrix(pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); boxed.forEach((m) => { m.visible = fr.intersectsBox(m.userData.box); }); };

  const base = 'data/town'; let early = null;
  if (new URLSearchParams(location.search).has('shot')) { early = new Image(); early.src = base + '.jpg'; } // test pictures: everything is there before the page says it is loaded
  function now() { const get = (u, bin) => { const x = new XMLHttpRequest(); x.open('GET', u, false); if (bin) x.overrideMimeType('text/plain; charset=x-user-defined'); x.send(); return x.responseText; }, s = get(base + '.bin', true), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; build(JSON.parse(get(base + '.json')), b.buffer, early); }
  async function load() {
    build(...(await Promise.all([fetch(base + '.json').then((r) => r.json()), fetch(base + '.bin').then((r) => r.arrayBuffer()), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = base + '.jpg'; })])));
  }
  function build(j, b, img) {
    D = T.data = j; H = new Int16Array(b); M = D.m; S = D.step; X0 = D.cx - D.half; Z0 = D.cz - D.half; feet = P.rooms.filter((r) => !r.away && (r.L === 'G' || r.secret)).map((r) => [r.x0 - 0.1, r.z0 - 0.1, r.x1 + 0.1, r.z1 + 0.1]);
    hollows(); root.name = 'town'; makeSky(); ground(img); houses(); trees(); rest(); T.solids = solids; solids.forEach((s) => { const k = Math.floor(s[0] / 16) + ',' + Math.floor(s[1] / 16); (cells.get(k) || cells.set(k, []).get(k)).push(s); });
    SC.OUT.group.add(root); root.updateMatrixWorld(true); SC.terrain = (x, z, y) => { if (T.far(x, z) || (under(x, z))) return -Infinity; /* inside the rooms have floors of their own */ const h = T.height(x, z); if (h < -20 && swim(x, z, h)) return -Infinity; return y == null ? h : Math.max(h, roofAt(x, z, y)); }; T.ready = true; SC.setTime(SC.hour); SC.emit('town');
  }
  SC.on('world', () => { if (early) { now(); return; } T.loading = load().catch((e) => { console.error('town', e); }); });
})();
