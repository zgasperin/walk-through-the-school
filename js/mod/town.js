/* The surroundings of the school, 500 m around it. Everything comes from data/town.*, which school-tools/town/ makes out of the national LiDAR scan and
   open map data: height of the ground, outlines and heights of the buildings, shape of the roofs, places and sizes of the trees, water, zebra
   crossings. Colours of the walls, signs and cars are not in the data, so they are plain or left out; no names. Only the windows and doors of the other houses are made up (houses.js, the owner asked for them). Leaves, blades and stones are only texture.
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
  // seamless noise as bytes; list of [cells, strength]
  function noise(n, seed, list) { const r = SC.rng(seed), o = new Float32Array(n * n), sm = (t) => t * t * (3 - 2 * t); list.forEach(([k, w]) => { const v = Array.from({ length: k * k }, () => r() - 0.5); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = x / n * k, b = y / n * k, X = Math.floor(a), Y = Math.floor(b), u = sm(a - X), q = sm(b - Y), h = (i, j) => v[(j % k) * k + i % k]; o[y * n + x] += w * ((h(X, Y) * (1 - u) + h(X + 1, Y) * u) * (1 - q) + (h(X, Y + 1) * (1 - u) + h(X + 1, Y + 1) * u) * q); } }); return o; }
  // what one sees close to the feet: red = blades of grass from above, green = stones in the asphalt, blue = soft spots
  function detail() {
    return K.canvasTex('town:detail', 512, 512, (g, n) => {
      const r = SC.rng(8), c = document.createElement('canvas'); c.width = c.height = n; const q = c.getContext('2d', { willReadFrequently: true }); q.fillStyle = '#3c3c3c'; q.fillRect(0, 0, n, n); q.lineCap = 'round';
      for (let i = 0; i < 15000; i++) { const x = r() * n, y = r() * n, a = r() * 6.283, l = 5 + r() * 11, v = Math.round(40 + 190 * Math.pow(i / 15000, 0.8) * (0.55 + 0.45 * r())); q.strokeStyle = `rgb(${v},${v},${v})`; q.lineWidth = 0.8 + r() * 0.9; for (const [dx, dy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) { if (x + dx < -16 || x + dx > n + 16 || y + dy < -16 || y + dy > n + 16) continue; q.beginPath(); q.moveTo(x + dx, y + dy); q.quadraticCurveTo(x + dx + Math.cos(a) * l * 0.6, y + dy + Math.sin(a) * l * 0.6, x + dx + Math.cos(a + 0.5) * l, y + dy + Math.sin(a + 0.5) * l); q.stroke(); } }
      const bl = q.getImageData(0, 0, n, n).data, st = noise(n, 9, [[170, 0.9], [256, 0.7], [60, 0.25]]), so = noise(n, 10, [[5, 0.8], [13, 0.5], [34, 0.3]]), d = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { d.data[i * 4] = bl[i * 4]; d.data[i * 4 + 1] = clamp(128 + st[i] * 150, 0, 255); d.data[i * 4 + 2] = clamp(128 + so[i] * 170, 0, 255); d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0);
    }, true);
  }
  function ground(img, img2) {
    const tex = (i) => { const t = new THREE.Texture(i); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.needsUpdate = true; return t; }, map = tex(img), sharp = tex(img2), fine = detail(); fine.encoding = THREE.LinearEncoding; fine.anisotropy = 8;
    const m = keep(new THREE.MeshBasicMaterial({ map })), [bx, bz, bw] = D.near;
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { sharp: { value: sharp }, fine: { value: fine }, box: { value: new THREE.Vector3(bx, bz, bw) }, scSun: SC.uniforms.scSun }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 tW;').replace('#include <project_vertex>', '#include <project_vertex>\ntW = transformed;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + SC.shell.EYE + 'uniform sampler2D sharp, fine; uniform vec3 box; uniform float scSun; varying vec3 tW;').replace('#include <map_fragment>', `#include <map_fragment>
      vec2 nU = (tW.xz - box.xy) / box.z; vec3 nC = texture2D(sharp, vec2(nU.x, 1.0 - nU.y)).rgb; vec2 nE = min(nU, 1.0 - nU); float nK = smoothstep(0.0, 0.05, min(nE.x, nE.y)); diffuseColor.rgb = mix(diffuseColor.rgb, nC, nK);
      vec3 cG = diffuseColor.rgb; float tD = distance(tW, cameraPosition), green = smoothstep(0.03, 0.14, (cG.g - 0.5 * (cG.r + cG.b)) / max(cG.g, 0.004)), k1 = clamp(1.0 - tD / 22.0, 0.0, 1.0), k2 = clamp(1.0 - tD / 90.0, 0.0, 1.0); // grass is what is green
      vec3 d1 = texture2D(fine, tW.xz * 0.62).rgb, d2 = texture2D(fine, tW.zx * 0.171 + 0.3).rgb, d3 = texture2D(fine, tW.xz * 0.037 + 0.6).rgb;
      float gr = (d1.r - 0.4) * 2.1 * k1 + (d2.r - 0.42) * 0.9 * k2 + (d3.b - 0.5) * 0.45, as = (d1.g - 0.5) * 0.95 * k1 + (d2.g - 0.5) * 0.22 * k2 + (d3.b - 0.5) * 0.22 + (d2.b - 0.5) * 0.12;
      diffuseColor.rgb = cG * (1.0 + mix(as, gr, green)) + green * vec3(0.012, 0.008, -0.004) * (d2.b - 0.5) * 2.0; diffuseColor.rgb = max(diffuseColor.rgb, 0.0) * (0.1 + 0.9 * scSun);`); };
    // cells under the school are left out: floors are there, and the secret stairs go through
    const foot = P.rooms.filter((r) => !r.away && (r.L === 'G' || r.secret)).map((r) => [r.x0 - 0.6, r.z0 - 0.6, r.x1 + 0.6, r.z1 + 0.6]), under = (x, z) => foot.some((f) => x > f[0] && x < f[2] && z > f[1] && z < f[3]);
    const C = 65; for (let cj = 0; cj < M - 1; cj += C) for (let ci = 0; ci < M - 1; ci += C) {
      const nx = Math.min(C, M - 1 - ci), nz = Math.min(C, M - 1 - cj), pos = [], uv = [], ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = X0 + (ci + i) * S, z = Z0 + (cj + j) * S; pos.push(x, H[(cj + j) * M + ci + i] / 100, z); uv.push((x - X0) / (2 * D.half), 1 - (z - Z0) / (2 * D.half)); }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + (ci + i) * S, z = Z0 + (cj + j) * S; let all = Math.abs(x - 25) < 90 && Math.abs(z - 25) < 90; for (let a = 0; a <= 4 && all; a++) for (let b = 0; b <= 4 && all; b++) if (!under(x + a, z + b)) all = false; if (all) continue; const o = j * (nx + 1) + i; ix.push(o, o + nx + 1, o + 1, o + 1, o + nx + 1, o + nx + 2); }
      mesh(pos, null, null, ix, m, uv);
    }
  }
  const WALL = lin('#dcd8cf'), ROOF = lin('#9c9891'), SCHOOL = lin('#dddcd6'), solids = []; // solids: walls as [x, z, half length, yaw, y0, y1], made where the player is
  function houses() {
    let cur = null; const walls = []; // walls of the other houses for their windows (houses.js)
    const by = new Map(), chunk = (x, z) => { const k = Math.floor(x / 170) + ',' + Math.floor(z / 170); let c = by.get(k); if (!c) by.set(k, (c = { p: [], n: [], c: [], u: [], i: [] })); return c; };
    const quad = (c, v, n, col) => { const o = c.p.length / 3; const sh = 0.74 + 0.3 * Math.max(0, n[0] * -0.31 + n[1] * 0.87 + n[2] * 0.38); const lo = Math.min(...v.map((q) => q[1])), up = Math.abs(n[1]) > 0.3; v.forEach((q) => { const k = up || q[1] > lo + 0.05 ? sh : sh * 0.72; /* darker towards the ground */ c.p.push(q[0], q[1], q[2]); c.n.push(n[0], n[1], n[2]); c.c.push(col.r * k, col.g * k, col.b * k); if (up) { const h = Math.hypot(n[0], n[2]) || 1, a = h > 0.02 ? (q[0] * n[2] - q[2] * n[0]) / h : q[0], b = h > 0.02 ? (q[0] * n[0] + q[2] * n[2]) / h / Math.max(0.3, n[1]) : q[2]; c.u.push(a / 4, b / 4); } else c.u.push((q[0] * n[2] - q[2] * n[0]) / 4, q[1] / 4); }); /* the side in the sun is lighter */ for (let k = 1; k < v.length - 1; k++) c.i.push(o, o + k, o + k + 1); };
    const facing = (v, n) => { const a = v[0], b = v[1], c = v[2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2] < 0 ? v.slice().reverse() : v; };
    const area = (p) => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a; };
    function body(p, holes, y0, top, col, roofCol, ridge) { // top(x, z): height of the roof at a point of the outline
      { let a = 1e9, c = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); d = Math.min(d, p[i + 1]); e = Math.max(e, p[i + 1]); } const f = [p, top, holes]; for (let i = Math.floor(a / 16); i <= Math.floor(c / 16); i++) for (let j = Math.floor(d / 16); j <= Math.floor(e / 16); j++) { const k = i + ',' + j; (roofs.get(k) || roofs.set(k, []).get(k)).push(f); } }
      let sx = 0, sz = 0; for (let i = 0; i < p.length; i += 2) { sx += p[i]; sz += p[i + 1]; } const c = chunk(sx / p.length * 2, sz / p.length * 2);
      [p].concat(holes || []).forEach((q, k) => { const s = Math.sign(area(q)) * (k ? -1 : 1); for (let i = 0; i < q.length; i += 2) {
        const x0 = q[i], z0 = q[i + 1], x1 = q[(i + 2) % q.length], z1 = q[(i + 3) % q.length], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.02) continue; const n = [(z1 - z0) / L * s, 0, -(x1 - x0) / L * s], low = Math.min(y0, T.height(x0, z0), T.height(x1, z1)) - 0.4;
        const gap = T.doorway && T.doorway(x0, z0, x1, z1, L), seg = (a, b, ya, yb) => { const A = [x0 + (x1 - x0) * a / L, z0 + (z1 - z0) * a / L], B = [x0 + (x1 - x0) * b / L, z0 + (z1 - z0) * b / L], m = ridge && ya < 0 ? ridge.cross(A, B) : null, v = [[A[0], ya == null || ya < -50 ? low : ya, A[1]], [B[0], ya == null || ya < -50 ? low : ya, B[1]], [B[0], yb == null ? top(B[0], B[1]) : yb, B[1]]]; if (m) v.push([m[0], top(m[0], m[1]), m[1]]); v.push([A[0], yb == null ? top(A[0], A[1]) : yb, A[1]]); quad(c, facing(v, n), n, col); };
        if (cur && top(x0, z0) > y0 + 1.5) walls.push([x0, z0, x1, z1, n, L, top, cur, gap, ridge && ridge.end]);
        if (gap) { seg(0, gap[0], -99); seg(gap[1], L, -99); seg(gap[0], gap[1], gap[2]); } else seg(0, L, -99);
        const parts = gap ? [[0, gap[0]], [gap[1], L]] : [[0, L]]; parts.forEach(([a, b]) => { const n2 = Math.max(1, Math.ceil((b - a) / 5)); for (let k2 = 0; k2 < n2; k2++) { const m = a + (b - a) * (k2 + 0.5) / n2; solids.push([x0 + (x1 - x0) * m / L - n[0] * 0.15, z0 + (z1 - z0) * m / L - n[2] * 0.15, (b - a) / n2 / 2, -Math.atan2(z1 - z0, x1 - x0), low, top(x0, z0) + 0.3]); } });
      } });
      if (ridge) return ridge.roof(c, quad, facing, roofCol);
      const V2 = (q) => { const l = []; for (let i = 0; i < q.length; i += 2) l.push(new THREE.Vector2(q[i], q[i + 1])); return l; }, a = V2(p), hs = (holes || []).map(V2), y = top(p[0], p[1]), all = a.concat(...hs), o = c.p.length / 3; let f = []; try { f = THREE.ShapeUtils.triangulateShape(a, hs); } catch (e) { return; }
      all.forEach((q) => { c.p.push(q.x, y, q.y); c.n.push(0, 1, 0); c.c.push(roofCol.r, roofCol.g, roofCol.b); c.u.push(q.x / 4, q.y / 4); }); f.forEach(([i, j, k]) => { const A = all[i], B = all[j], C = all[k], up = (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y) > 0; c.i.push(o + i, o + (up ? j : k), o + (up ? k : j)); });
    }
    // a gable roof over the smallest rectangle around the outline: eaves and ridge as measured
    function gable(b) {
      const ca = Math.cos(b.a), sa = Math.sin(b.a); let u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9; for (let i = 0; i < b.p.length; i += 2) { const u = b.p[i] * ca + b.p[i + 1] * sa, w = -b.p[i] * sa + b.p[i + 1] * ca; u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
      const wm = (w0 + w1) / 2, hw = (w1 - w0) / 2, W = (x, z) => -x * sa + z * ca, top = (x, z) => b.y + b.e + (b.t - b.e) * clamp(1 - Math.abs(W(x, z) - wm) / hw, 0, 1), at = (u, w) => [u * ca - w * sa, u * sa + w * ca], e = 0.35, sl = (b.t - b.e) / hw;
      return { top, end: (v) => Math.abs((v[2] - v[0]) * ca + (v[3] - v[1]) * sa) < v[5] * 0.5, cross: (A, B) => { const a = W(A[0], A[1]) - wm, c = W(B[0], B[1]) - wm; if (a * c >= -0.02) return null; const k = a / (a - c); return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k]; },
        roof(c, quad, facing, col) { const y1 = b.y + b.t + 0.06, y0 = b.y + b.e - sl * e + 0.06, P3 = (u, w, y) => { const q = at(u, w); return [q[0], y, q[1]]; }, l = Math.hypot(1, sl); [[-1, w0 - e], [1, w1 + e]].forEach(([s, w]) => { const v = [P3(u0 - e, w, y0), P3(u1 + e, w, y0), P3(u1 + e, wm, y1), P3(u0 - e, wm, y1)], nh = at(0, s * sl / l), n = [nh[0], 1 / l, nh[1]]; quad(c, facing(v, n), n, col); const d = n.map((q) => -q); quad(c, facing(v.map((q) => [q[0], q[1] - 0.02, q[2]]), d), d, col); }); } };
    }
    // Colours that a picture shows (school's own website): the grey metal building in the south, white walls and dark red roofs in the north. All others: not known, plain.
    const RED = lin('#7c3230'), GREY = lin('#6f757b'), WHITE = lin('#e6e4de'); const look = (b) => { let x = 0, z = 0; for (let i = 0; i < b.p.length; i += 2) { x += b.p[i]; z += b.p[i + 1]; } x /= b.p.length / 2; z /= b.p.length / 2; return x > -14 && x < 16 && z > 42 && z < 76 ? [GREY, ROOF] : z < -50 && z > -98 && x > -15 && x < 71 ? [WHITE, RED] : [WALL, ROOF]; };
    D.buildings.forEach((b) => { const [WALL, ROOF] = look(b); cur = WALL === GREY ? null : b; if (b.t > b.e + 0.01) { const g = gable(b); body(b.p, null, b.y, g.top, WALL, ROOF, g); } else if (b.q) { const n = solids.length; body(b.p, b.h, b.y, () => b.y - 0.9, WALL, ROOF); const low = Math.min(...b.q.map((q) => q[0])); for (let i = n; i < solids.length; i++) solids[i][5] = b.y + low; /* the outline is closed even where the parts leave a slit */ b.q.forEach(([h, p]) => body(p, null, b.y, () => b.y + h, WALL, ROOF)); } else body(b.p, b.h, b.y, () => b.y + b.e, WALL, ROOF); });
    cur = null; D.blocks.forEach((b) => body(b.p, null, -0.05, () => b.e, SCHOOL, ROOF)); // parts of the real school that the game does not have inside
    const lab = [33, 1.8, 36.9, 1.8, 36.9, 7.8, 39.2, 7.8, 39.2, 15.4, 34, 15.4, 34, 7.8, 33, 7.8], n0 = solids.length; body(lab, null, 0.3, () => 3.3, SCHOOL, ROOF); solids.length = n0; // the fab lab seen from outside: its own walls (fablab.js) stop you
    const mat = SC.patch(keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: K.canvasTex('town:plaster', 256, 256, (g, n) => { const a = noise(n, 15, [[3, 0.05], [9, 0.04], [40, 0.05], [128, 0.09]]), d = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = clamp(238 * (1 + a[i]), 0, 255); d.data[i * 4] = v; d.data[i * 4 + 1] = v; d.data[i * 4 + 2] = v * 0.985; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); }, true) }))); by.forEach((c) => mesh(c.p, c.n, c.c, c.i, mat, c.u));
    if (SC.houses) SC.houses(T, { walls, root, keep, tall: (x, z) => roofAt(x, z, 1e6) });
  }
  // Leaves: a picture of a twig on many small cards around the crown. Size and place of every tree are measured, the kind is not known (except the birch).
  function leafTex(birch) {
    return K.canvasTex('town:leaf' + (birch ? 1 : 0), 512, 512, (g, n) => { const r = SC.rng(birch ? 21 : 20); g.clearRect(0, 0, n, n); const c = n / 2;
      const leaf = (x, y, a, l, w, v) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${Math.round(v * (birch ? 1.02 : 0.9))},${Math.round(v * 1.12)},${Math.round(v * 0.62)})`; g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, -w, l / 2, 0); g.quadraticCurveTo(0, w, -l / 2, 0); g.fill(); g.restore(); };
      const N = birch ? 1150 : 950; for (let i = 0; i < N; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * c * 0.86 * (0.72 + 0.28 * Math.sin(a * 5 + 1)), t = i / N; leaf(c + Math.cos(a) * q, c + Math.sin(a) * q * (birch ? 1.05 : 1), r() * 6.283, (birch ? 14 : 21) + r() * 9, (birch ? 7 : 9) + r() * 3, 110 + 110 * t * (0.6 + 0.4 * r())); } });
  }
  function crown(seed, cards, size) {
    const r = SC.rng(seed), p = [], n = [], u = [], c = [], ix = [], X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), q = new THREE.Vector3();
    const lump = Array.from({ length: 7 }, () => new THREE.Vector3(r() - 0.5, r() * 0.9 - 0.4, r() - 0.5).normalize());
    for (let i = 0; i < cards; i++) { const y = 1 - 2 * (i + 0.5) / cards, a = i * 2.39996 + r() * 0.5, l = Math.sqrt(1 - y * y); Z.set(Math.cos(a) * l, y, Math.sin(a) * l); let bulge = 0.8; lump.forEach((k) => { bulge = Math.max(bulge, 0.8 + 0.24 * Math.max(0, Z.dot(k) * 3.2 - 2.2)); }); q.copy(Z).multiplyScalar(bulge * (0.82 + 0.2 * r())); const nn = Z.clone();
      Z.x += (r() - 0.5) * 1.5; Z.y += (r() - 0.5) * 1.5; Z.z += (r() - 0.5) * 1.5; Z.normalize(); X.set(-Z.z, 0, Z.x); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X); const t = r() * 6.283, s = size * (0.8 + 0.45 * r()), cx = Math.cos(t) * s, sx = Math.sin(t) * s, o = p.length / 3, sh = 0.62 + 0.24 * (nn.y + 1) / 1 * 0.9 + 0.12 * r();
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([e, f]) => { const A = e * cx - f * sx, B = e * sx + f * cx; p.push(q.x + X.x * A + Y.x * B, q.y + X.y * A + Y.y * B, q.z + X.z * A + Y.z * B); n.push(nn.x, nn.y, nn.z); u.push((e + 1) / 2, (f + 1) / 2); c.push(sh, sh, sh); }); ix.push(o, o + 1, o + 2, o, o + 2, o + 3, o, o + 2, o + 1, o, o + 3, o + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
  }
  function trees() {
    const list = []; for (let i = 0; i < D.trees.length; i += 4) list.push(D.trees.slice(i, i + 4)); if (D.front) { list.push(D.front.birch.concat(1), D.front.tree.concat(0)); }
    const v = new THREE.Vector3(), M4 = new THREE.Matrix4(), col = new THREE.Color(), leaf = (b) => { const m = SC.patch(keep(new THREE.MeshStandardMaterial({ map: leafTex(b), vertexColors: true, roughness: 0.9, alphaTest: 0.42 }))); return m; };
    const crowns = [crown(3, 64, 0.36), crown(14, 64, 0.36)], core = new THREE.IcosahedronGeometry(0.62, 1), mats = [leaf(false), leaf(true)], dark = SC.patch(keep(new THREE.MeshStandardMaterial({ color: lin('#42562f'), roughness: 1 }))), bark = SC.patch(keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }))), tr = new THREE.CylinderGeometry(0.55, 1, 1, 7, 1, true).translate(0, 0.5, 0);
    // Cells of 130 m. Near ones: crown, dark core and trunk; far ones: the same crowns with few large leaves, core and trunk in one mesh (a quarter of the triangles)
    const plainFar = (seed) => { const a = crown(seed, 20, 0.62), P = [...a.attributes.position.array], N = [...a.attributes.normal.array], U = [...a.attributes.uv.array], C = [...a.attributes.color.array], I = [...a.index.array], put = (g, col) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal, o = P.length / 3; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push(0.5, 0.5); C.push(...col); I.push(o + i); } };
      put(new THREE.IcosahedronGeometry(0.68, 1), [0.42, 0.42, 0.42]); put(new THREE.CylinderGeometry(0.05, 0.08, 1.4, 5, 1, true).translate(0, -0.75, 0), [0.55, 0.32, 0.42]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; }, far = [plainFar(3), plainFar(14)];
    const by = new Map(); list.forEach((t, i) => { const k = Math.floor(t[0] / 130) + ',' + Math.floor(t[1] / 130) + (t[4] ? 'b' : ''); (by.get(k) || by.set(k, []).get(k)).push(i); }); let kind = 0;
    by.forEach((l, key) => { const b = key.endsWith('b'), n = kind++ % 2, c = new THREE.InstancedMesh(crowns[n], mats[b ? 1 : 0], l.length), o = new THREE.InstancedMesh(core, dark, l.length), t = new THREE.InstancedMesh(tr, bark, l.length), box = new THREE.Box3();
      l.forEach((i, k) => { const [x, z, h, r0] = list[i], r = r0 * 1.02, y = T.height(x, z), low = b ? h * 0.16 : Math.min(h * 0.22, 2.4), hh = (h - low) / 2, f = (i * 0.618) % 1, e = (i * 0.377) % 1; M4.makeRotationY(i * 1.7).scale(v.set(r, hh, r)).setPosition(x, y + low + hh, z); c.setMatrixAt(k, M4); o.setMatrixAt(k, M4); c.setColorAt(k, col.setRGB(0.4 + 0.24 * f, 0.47 + 0.16 * e, 0.42 + 0.14 * f)); const w = 0.06 + h * 0.013; t.setMatrixAt(k, M4.makeScale(w, low + hh * 1.1, w).setPosition(x, y - 0.1, z)); t.setColorAt(k, b ? col.setRGB(0.62, 0.61, 0.56) : col.setRGB(0.15 + 0.05 * f, 0.115 + 0.03 * f, 0.08)); box.expandByPoint(v.set(x - r * 1.3, y, z - r * 1.3)); box.expandByPoint(v.set(x + r * 1.3, y + h * 1.1, z + r * 1.3)); solids.push([x, z, w, 0, y - 0.3, y + low + 0.5, w]); });
      let q = null; if (!b) { q = new THREE.InstancedMesh(far[n], mats[0], l.length); q.instanceMatrix = c.instanceMatrix; q.instanceColor = c.instanceColor; }
      [c, o, t, q].forEach((m) => { if (!m) return; m.frustumCulled = false; m.matrixAutoUpdate = false; root.add(m); }); groves.push({ box, near: [c, o, t], far: q, isFar: false }); });
  }
  const boxed = [], groves = [], FAR = 120, roofs = new Map();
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
    u.top.value.copy(keyAt(el, 1)); u.hor.value.copy(keyAt(el, 2)); u.cloud.value.copy(keyAt(el, 4)); SC.shell.sky.top.value.copy(u.top.value); SC.shell.sky.hor.value.copy(u.hor.value); u.glow.value.set(el < 8 ? '#ffb070' : '#fff3d8'); u.sunI.value = clamp((el + 9) / 9, 0, 1); u.star.value = clamp((-4 - el) / 8, 0, 1); u.sun.value.set((-5 * Math.cos(a) - 6 * Math.sin(a)) / 7.8 * ce, Math.sin(el * PI / 180), (6 * Math.cos(a) - 5 * Math.sin(a)) / 7.8 * ce); // at noon the sun stands where the shadows on the ground say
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
  T.frame = () => { if (!root.parent || !SC.OUT.draw) return; const c = SC.camera; fr.setFromProjectionMatrix(pm.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); boxed.forEach((m) => { m.visible = fr.intersectsBox(m.userData.box); });
    groves.forEach((g) => { const on = fr.intersectsBox(g.box); if (on && g.far) { const d = g.box.distanceToPoint(c.position); g.isFar = d > (g.isFar ? FAR - 8 : FAR); } g.near.forEach((m) => { m.visible = on && !g.isFar; }); if (g.far) g.far.visible = on && g.isFar; }); };

  const base = 'data/town'; let early = null;
  if (window.SCSHOT) { early = [new Image(), new Image()]; early[0].src = base + '.jpg'; early[1].src = base + '-near.jpg'; } // test pictures: everything is there before the page says it is loaded
  function now() { const get = (u, bin) => { const x = new XMLHttpRequest(); x.open('GET', u, false); if (bin) x.overrideMimeType('text/plain; charset=x-user-defined'); x.send(); return x.responseText; }, s = get(base + '.bin', true), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; build(JSON.parse(get(base + '.json')), b.buffer, early); }
  async function load() {
    build(...(await Promise.all([fetch(base + '.json').then((r) => r.json()), fetch(base + '.bin').then((r) => r.arrayBuffer()), Promise.all(['.jpg', '-near.jpg'].map((q) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = base + q; })))])));
  }
  function build(j, b, img) {
    D = T.data = j; H = new Int16Array(b); M = D.m; S = D.step; X0 = D.cx - D.half; Z0 = D.cz - D.half; feet = P.rooms.filter((r) => !r.away && (r.L === 'G' || r.secret)).map((r) => [r.x0 - 0.1, r.z0 - 0.1, r.x1 + 0.1, r.z1 + 0.1]);
    hollows(); root.name = 'town'; makeSky(); ground(img[0], img[1]); houses(); trees(); rest(); if (SC.yard) SC.yard(T, { root, solids, keep, lin, mesh, boxed, leafTex, crown, picture: img[1] }); T.solids = solids; solids.forEach((s) => { const k = Math.floor(s[0] / 16) + ',' + Math.floor(s[1] / 16); (cells.get(k) || cells.set(k, []).get(k)).push(s); });
    SC.OUT.group.add(root); root.updateMatrixWorld(true); SC.terrain = (x, z, y) => { if (T.far(x, z) || (under(x, z))) return -Infinity; /* inside the rooms have floors of their own */ const h = T.height(x, z); if (h < -20 && swim(x, z, h)) return -Infinity; return y == null ? h : Math.max(h, roofAt(x, z, y)); }; T.ready = true; SC.setTime(SC.hour); SC.emit('town');
  }
  SC.on('world', () => { if (early) { now(); return; } T.loading = load().catch((e) => { console.error('town', e); }); });
})();
