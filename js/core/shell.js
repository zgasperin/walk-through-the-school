/* Shell: how the school looks from outside. The heights and slopes of the roofs are measured (roofs.js, from the laser scan). From the owner's photos through the
   windows (122617741, 122422058, 122159104): smooth, light walls, red-brown sheet metal on the edges and on the low roof beside the south-east exit, a ribbed white
   barrel of plastic over the way at the north-east exit, and the terrace with square slabs and a light grey railing. From the pictures of the front on the school's
   own website (looked at, not copied): light concrete, dark red ribbed metal from the windows of the first floor up to the roof, also under the windows over the
   entrance and on the closed block north of it, dark windows in one band, round windows. The name and the sign on the wall are left out on purpose.
   Not known, so left plain: the top of the high roofs, details of the back.
   Called by world.js (buildOutside); everything goes into the group of the outside. SC.shell.build(M, subtract) */
(function () {
  const SC = window.SC, P = SC.plan, K = window.RE.kit, S = (SC.shell = { wall: '#d2d4d2', metal: '#8a5755', deck: 3.62 });
  const OUT = 0.31, IN = 0.1, BAND = 0.4, EDGE = 0.1, UNDER = 2.99, SIDE = ['w', 'n', 'e', 's']; // UNDER: where the outer walls of the first floor end
  const rects = (l, e) => P.rooms.filter((r) => r.L === l && !r.away).map((r) => [r.x0 - e, r.z0 - e, r.x1 + e, r.z1 + e]);
  const hit = (l, x, z) => l.some((q) => x > q[0] && x < q[2] && z > q[1] && z < q[3]);
  // which sides of a box look outside: [west, north, east, south]
  function sides(b, all) { const [x0, z0, x1, z1] = b, n = 24, t = (f) => { for (let i = 0; i < n; i++) if (!hit(all, ...f((i + 0.5) / n))) return true; return false; }; return [t((u) => [x0 - 0.4, z0 + (z1 - z0) * u]), t((u) => [x0 + (x1 - x0) * u, z0 - 0.4]), t((u) => [x1 + 0.4, z0 + (z1 - z0) * u]), t((u) => [x0 + (x1 - x0) * u, z1 + 0.4])]; }
  const grow = (b, s, o, i) => [b[0] - (s[0] ? o : i), b[1] - (s[1] ? o : i), b[2] + (s[2] ? o : i), b[3] + (s[3] ? o : i)];
  /* ---------- materials ---------- */
  // soft noise that repeats without a seam: list of [cells, strength]
  function cloud(n, r, list) { const out = new Float32Array(n * n), sm = (t) => t * t * (3 - 2 * t); list.forEach(([kx, ky, w]) => { const v = Array.from({ length: kx * ky }, () => r() - 0.5); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = x / n * kx, b = y / n * ky, X = Math.floor(a), Y = Math.floor(b), u = sm(a - X), q = sm(b - Y), h = (i, j) => v[(j % ky) * kx + i % kx]; out[y * n + x] += w * ((h(X, Y) * (1 - u) + h(X + 1, Y) * u) * (1 - q) + (h(X, Y + 1) * (1 - u) + h(X + 1, Y + 1) * u) * q); } }); return out; }
  function paint(g, n, base, f) { const d = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const k = f(i % n, Math.floor(i / n), i); for (let c = 0; c < 3; c++) d.data[i * 4 + c] = Math.max(0, Math.min(255, base[c] * k)); d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); }
  let mats = null;
  S.mats = () => { if (mats) return mats; const r = SC.rng(31);
    const conc = K.canvasTex('shell:conc', 512, 512, (g, n) => { const big = cloud(n, r, [[3, 3, 0.1], [7, 9, 0.07], [30, 30, 0.035]]), run = cloud(n, r, [[60, 3, 0.09], [140, 5, 0.05]]), fine = cloud(n, r, [[256, 256, 0.05]]); paint(g, n, [203, 202, 196], (x, y, i) => 1 + big[i] + Math.min(0, run[i]) + fine[i]); g.fillStyle = 'rgba(70,68,62,.10)'; for (let y = 0; y < n; y += n / 5) g.fillRect(0, y, n, 1); for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(60,58,54,' + (0.1 + 0.2 * r()) + ')'; g.fillRect(r() * n, r() * n, 1.4, 1.4); } }, true);
    const ribs = K.canvasTex('shell:ribs', 256, 256, (g, n) => { const dirt = cloud(n, r, [[8, 2, 0.12], [40, 3, 0.08]]); paint(g, n, [122, 38, 39], (x, y, i) => { const u = (x % 32) / 32; return (u < 0.1 ? 0.5 : u < 0.2 ? 0.72 : u < 0.52 ? 0.93 : u < 0.62 ? 1.32 : u < 0.72 ? 1.12 : 1) * (1 + dirt[i]); }); }, true); // eight ribs, 1.6 m
    const clad = K.canvasTex('shell:clad', 256, 256, (g, n) => { const dirt = cloud(n, r, [[10, 2, 0.2], [48, 3, 0.16]]); paint(g, n, [139, 134, 126], (x, y, i) => { const u = (x % 21.34) / 21.34; return (u < 0.1 ? 0.55 : u < 0.2 ? 0.8 : u > 0.86 ? 1.12 : 1) * (1 + dirt[i]); }); }, true); // weathered grey boards over the entrance (owner's pictures, 31 Dec 2026; they used to be red)
    [conc, ribs, clad].forEach((t) => { t.anisotropy = 8; });
    return (mats = { conc: K.mat('#ffffff', { rough: 0.93, map: conc }), ribs: K.mat('#ffffff', { rough: 0.5, map: ribs }), clad: K.mat('#ffffff', { rough: 0.9, map: clad }), edge: K.mat('#6f2a29', { rough: 0.55 }), dark: K.mat('#2b2624', { rough: 0.45 }), soffit: K.mat('#5b2624', { rough: 0.8 }) }); };
  // Windows seen from outside: what is in the glass is the sky of the moment and the trees opposite, the more the flatter one looks at it. town.js sets the colours.
  // three.js tells MeshBasicMaterial nothing about the place of the camera (cameraPosition stays 0, 0, 0): put this behind #include <common> in the fragment shader
  S.EYE = '\n#define cameraPosition (-(viewMatrix[3].xyz * mat3(viewMatrix)))\n';
  S.sky = { top: { value: new THREE.Color('#3f7dbf') }, hor: { value: new THREE.Color('#cfe1ee') } };
  S.glass = function () {
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 6 }); /* its edges lie just behind the wall: from far away the wall wins */ m.userData.whole = true; m.toneMapped = false;
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { gTop: S.sky.top, gHor: S.sky.hor, scSun: SC.uniforms.scSun });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 pane; varying vec3 gW, gN; varying vec2 gU;').replace('#include <project_vertex>', '#include <project_vertex>\ngW = transformed; gN = normal; gU = pane;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${S.EYE}
        uniform vec3 gTop, gHor; uniform float scSun; varying vec3 gW, gN; varying vec2 gU;
        float gH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`)
        .replace('#include <map_fragment>', `
        vec3 V = normalize(gW - cameraPosition), n = normalize(gN), R = reflect(V, n); float az = atan(R.x, R.z), f = 1.0 - abs(dot(V, n));
        vec3 sky = mix(gHor, gTop, pow(clamp(R.y * 1.15, 0.0, 1.0), 0.52)); float line = 0.05 + 0.035 * sin(az * 11.0) + 0.02 * sin(az * 29.0 + 1.0) + 0.012 * sin(az * 71.0);
        vec3 back = mix(vec3(0.15, 0.2, 0.12), vec3(0.3, 0.36, 0.26), clamp(-R.y * 3.0, 0.0, 1.0)) * (0.1 + 0.9 * scSun); sky = mix(back, sky, smoothstep(line - 0.012, line + 0.012, R.y));
        float h = gH(vec2(floor(gU.x), floor((gW.y + 0.5) / 3.6) + 3.0)); /* one curtain per pane and storey */
        vec2 q = fract(gU); vec3 room = mix(vec3(0.10, 0.105, 0.11), vec3(0.2, 0.2, 0.195), smoothstep(0.55, 1.0, q.y) * 0.6); // the lighter ceiling far inside
        if (h > 0.62 && gU.x >= 0.0) { // panes with a negative number have no curtains
          float c = smoothstep(0.0, 0.03, q.x - (h - 0.62) * 1.6); room = mix(vec3(0.62, 0.61, 0.57) * (0.86 + 0.14 * sin(q.x * 95.0)), room, h > 0.9 ? 0.0 : c); } // curtains
        room *= 0.12 + 0.88 * scSun; vec3 col = mix(room, sky, clamp(0.17 + 0.83 * pow(f, 3.2), 0.0, 0.9));
        vec2 e = min(q, 1.0 - q) * vec2(1.45, 1.8), w = fwidth(gU) * vec2(1.45, 1.8); float fr = 1.0 - min(smoothstep(0.055, 0.055 + w.x + 0.004, e.x), smoothstep(0.06, 0.06 + w.y + 0.004, e.y)); col = mix(col, vec3(0.13, 0.115, 0.105) * (0.15 + 0.85 * scSun), fr);
        diffuseColor.rgb = pow(col, vec3(2.2));`); };
    m.customProgramCacheKey = () => 'shell-glass'; return m;
  };

  S.build = function (M, subtract) {
    const { conc: wall, ribs, clad, edge: metal, dark, soffit } = S.mats(), GREY = /^F-(HEAD|ZBO)$/, brown = K.mat(S.metal, { rough: 0.6 }), top = K.mat('#8f8d88', { rough: 1, tex: 'speckle' });
    const slabs = K.mat('#ffffff', { rough: 0.95, map: K.canvasTex('shell:slabs', 256, 256, (g, W) => { const r = SC.rng(12); g.fillStyle = '#5f6358'; g.fillRect(0, 0, W, W); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 150 + r() * 14; g.fillStyle = `rgb(${v},${v - 1},${v - 5})`; g.fillRect(i * 64 + 1.5, j * 64 + 1.5, 61, 61); } for (let i = 0; i < 5200; i++) { g.fillStyle = r() < 0.5 ? 'rgba(70,68,62,.35)' : 'rgba(235,233,225,.35)'; g.fillRect(r() * W, r() * W, 1.6, 1.6); } }, true) });
    const F = rects('F', 0), G = rects('G', 0), up = (x0, z0, x1, z1, y, m, n, uv) => M.quad(m, [x0, y(x0, z0), z0], [x1, y(x1, z0), z0], [x1, y(x1, z1), z1], [x0, y(x0, z1), z1], n, uv && [[x0 / uv, z0 / uv], [x1 / uv, z0 / uv], [x1 / uv, z1 / uv], [x0 / uv, z1 / uv]]);
    const walkOn = (r, h) => { const y = h(r[0], r[1]); if (Math.abs(h((r[0] + r[2]) / 2, (r[1] + r[3]) / 2) - y) + Math.abs(h(r[2], r[3]) - y) + Math.abs(h(r[2], r[1]) - y) < 0.01) SC.addFloor(...r, y); else SC.addRamp({ x0: r[0], z0: r[1], x1: r[2], z1: r[3], at: h }); };
    const face = (m, x0, z0, x1, z1, a, z, n, k) => M.quad(m, [x0, a(x0, z0), z0], [x1, a(x1, z1), z1], [x1, z(x1, z1), z1], [x0, z(x0, z0), z0], n, k && [[(x0 + z0) / k, a(x0, z0) / k], [(x1 + z1) / k, a(x1, z1) / k], [(x1 + z1) / k, z(x1, z1) / k], [(x0 + z0) / k, z(x0, z0) / k]]);
    const ring = (q, a, z, m, k) => { face(m, q[0], q[1], q[2], q[1], a, z, [0, 0, -1], k); face(m, q[0], q[3], q[2], q[3], a, z, [0, 0, 1], k); face(m, q[0], q[1], q[0], q[3], a, z, [-1, 0, 0], k); face(m, q[2], q[1], q[2], q[3], a, z, [1, 0, 0], k); };
    const wide = (b, s, o) => [b[0] - (s[0] ? o[0] : IN), b[1] - (s[1] ? o[1] : IN), b[2] + (s[2] ? o[2] : IN), b[3] + (s[3] ? o[3] : IN)];
    // A block with a roof: b = its box, h(x, z) = top, from y0. On the sides in band ({w: height of its lower edge}) red ribbed metal stands out in front of the wall
    function block(b, s, h, y0, band, m, uv, skin2, skin3) {
      const w = grow(b, s, OUT, IN), r = wide(b, s, SIDE.map((q) => OUT + (band && band[q] ? BAND : 0.03))), low = (x, z) => h(x, z) - EDGE, sk = skin2 || wall; ring(w, () => y0, low, sk, sk === ribs ? 1.6 : 6); ring(r, low, h, metal); up(r[0], r[1], r[2], r[3], h, m, [0, 1, 0], uv);
      if (band) SIDE.forEach((q, i) => { if (!band[q] || !s[i]) return; const y = () => band[q], B = r.slice(); if (i === 0) B[2] = w[0]; if (i === 1) B[3] = w[1]; if (i === 2) B[0] = w[2]; if (i === 3) B[1] = w[3]; ring(B, y, low, skin3 || ribs, 1.6); up(B[0], B[1], B[2], B[3], y, soffit, [0, -1, 0]); });
      // to walk on; and for things that fall on it strips, because the boxes of the collision are level
      walkOn(r, h);
      const dx = Math.abs(h(w[2], 0) - h(w[0], 0)), dz = Math.abs(h(0, w[3]) - h(0, w[1])), along = dx > dz, n = Math.max(1, Math.ceil(Math.max(dx, dz) / 0.12)), a = along ? w[0] : w[1], c = along ? w[2] : w[3];
      for (let i = 0; i < n; i++) { const u0 = a + (c - a) * i / n, u1 = a + (c - a) * (i + 1) / n, y = along ? h((u0 + u1) / 2, w[1]) : h(w[0], (u0 + u1) / 2); if (along) SC.solid(u0, y0, w[1], u1, y, w[3], { walk: true }); else SC.solid(w[0], y0, u0, w[2], y, u1, { walk: true }); }
    }
    const plane = (r, c) => { const w = r.x1 - r.x0, d = r.z1 - r.z0, a = (c[1] - c[0] + c[2] - c[3]) / 2 / w, b = (c[3] - c[0] + c[2] - c[1]) / 2 / d, m = (c[0] + c[1] + c[2] + c[3]) / 4; return (x, z) => m + a * (x - (r.x0 + r.x1) / 2) + b * (z - (r.z0 + r.z1) / 2); };
    const din = P.byId['G-DIN'], ter = P.cuts.find((c) => c.name === 'F-TER'), edge = ter ? (ter.z0 + ter.z1) / 2 : 1e9, decks = [];
    P.rooms.forEach((r) => {
      if (r.away || r.outdoor || r.L === 'B' || (r.custom && r.kind === 'lab')) return; const c = SC.roofs[r.id], b = [r.x0, r.z0, r.x1, r.z1], win = {}; (r.windows || []).forEach((q) => { if (q.side) win[q.side] = q.y1 + 0.04; });
      if (r.L === 'F' || r === din) { block(b, r === din ? [false, false, false, false] : sides(b, F.concat([[din.x0, din.z0, din.x1, din.z1]])), plane(r, c), r.y + r.h + 0.27, r === din ? null : win, top, 0, null, GREY.test(r.id) ? clad : null); return; }
      // ground floor: the parts with nothing above them. South of the terrace door they are the terrace.
      subtract(b, rects('F', 0.3).concat([[din.x0, din.z0, din.x1, din.z1]])).forEach((q) => {
        const parts = q[1] < edge && q[3] > edge + 0.2 ? [[q[0], q[1], q[2], edge], [q[0], edge, q[2], q[3]]] : [q];
        parts.forEach((p) => { if (p[2] - p[0] < 0.05 || p[3] - p[1] < 0.05) return; const deck = p[1] >= edge - 0.01, h = deck ? S.deck : c ? c[0] : 4.12, s = sides(p, G.concat(F)); block(p, s, () => h, 3.31, null, deck ? slabs : top, deck ? 2 : 0, /^G-20/.test(r.id) ? ribs : null); if (deck) decks.push(grow(p, s, OUT, IN)); });
      });
    });
    // the underside of what stands out over the ground floor
    P.rooms.filter((r) => r.L === 'F' && !r.away).forEach((r) => { const b = [r.x0, r.z0, r.x1, r.z1]; subtract(grow(b, sides(b, F), 0.3, IN), rects('G', 0.05)).forEach((q) => { if (q[2] - q[0] > 0.02 && q[3] - q[1] > 0.02) up(...q, () => UNDER, /^F-(HEAD|ZBO|ADM)$/.test(r.id) ? dark : wall, [0, -1, 0]); }); });
    bands();

    // Dark panels between the windows of the first floor, so that they make one band; red metal under the windows over the entrance.
    function bands() {
      P.rooms.forEach((r) => { if (r.L !== 'F' || r.away || !r.windows) return; SIDE.forEach((q, i) => { const l = r.windows.filter((w) => w.side === q); if (!l.length) return; const al = i % 2 === 1, s = i < 2 ? -1 : 1, at = [r.x0, r.z0, r.x1, r.z1][i] + s * 0.312, a = al ? r.x0 : r.z0, b = al ? r.x1 : r.z1, n = [[-1, 0, 0], [0, 0, -1], [1, 0, 0], [0, 0, 1]][i];
        const put = (m, u0, u1, y0, y1, d, k) => { if (u1 - u0 > 0.02) { const c = at + s * d; if (al) face(m, u0, c, u1, c, () => y0, () => y1, n, k); else face(m, c, u0, c, u1, () => y0, () => y1, n, k); } };
        let u = a - 0.1; l.sort((p, w) => (al ? p.x0 - w.x0 : p.z0 - w.z0)).forEach((w) => { put(dark, u, al ? w.x0 : w.z0, w.y0, w.y1 + 0.05, 0); u = al ? w.x1 : w.z1; }); put(dark, u, b + 0.1, l[0].y0, l[0].y1 + 0.05, 0);
        if (GREY.test(r.id)) put(clad, a - 0.3, b + 0.3, UNDER - 0.02, l[0].y0 - 0.03, 0.004, 1.6);
      }); });
    }

    const g = new THREE.Group();
    // railing of the terrace: along every edge with nothing behind it
    const RA = K.mat('#aeb9bd', { rough: 0.45, metal: 0.25 }), y = S.deck, near = rects('F', 0.35); let run = null; const runs = [];
    decks.forEach((d) => [[d[0], d[1], d[2], d[1], 0, -1], [d[0], d[3], d[2], d[3], 0, 1], [d[0], d[1], d[0], d[3], -1, 0], [d[2], d[1], d[2], d[3], 1, 0]].forEach(([x0, z0, x1, z1, nx, nz]) => {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 0.1)); run = null;
      for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, free = !hit(decks, x + nx * 0.15, z + nz * 0.15) && !hit(near, x + nx * 0.15, z + nz * 0.15) && !hit(near, x, z); if (free && run) run[1] = (i + 1) / n; else if (free) { run = [i / n, (i + 1) / n, x0, z0, x1, z1, nx, nz, L]; runs.push(run); } else run = null; }
    }));
    runs.forEach(([a, b, x0, z0, x1, z1, nx, nz, L]) => {
      const len = (b - a) * L; if (len < 0.3) return; const X = (u) => x0 + (x1 - x0) * u - nx * 0.12, Z = (u) => z0 + (z1 - z0) * u - nz * 0.12, m = (a + b) / 2, al = Math.abs(x1 - x0) > Math.abs(z1 - z0), bar = (h, yy, t) => K.box(g, al ? len : t, h, al ? t : len, X(m), y + yy, Z(m), RA);
      bar(0.04, 0.12, 0.03); bar(0.04, 1.0, 0.05); K.box(g, al ? len : 0.3, 0.05, al ? 0.3 : len, X(m), y, Z(m), brown);
      const n = Math.max(1, Math.round(len / 0.12)), k = Math.max(1, Math.round(len / 1.8)); for (let i = 0; i <= n; i++) { const u = a + (b - a) * (0.02 + 0.96 * i / n); K.box(g, 0.014, 0.86, 0.014, X(u), y + 0.15, Z(u), RA); } for (let i = 0; i <= k; i++) { const u = a + (b - a) * (0.01 + 0.98 * i / k); K.box(g, 0.05, 1.0, 0.05, X(u), y, Z(u), RA); }
      if (al) SC.solid(X(a), y, Z(m) - 0.05, X(b), y + 1.15, Z(m) + 0.05); else SC.solid(X(m) - 0.05, y, Z(a), X(m) + 0.05, y + 1.15, Z(b));
    });
    // the low roof beside the south-east exit: ribbed sheet metal, falls from 3.9 to 3.2 m (measured)
    { const x0 = 28.92, x1 = 36, z0 = 22.52, z1 = 24.29, a = Math.atan2(0.7, x1 - x0), L = Math.hypot(0.7, x1 - x0), xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, r = { rot: [0, 0, -a] }; K.box(g, L, 0.06, z1 - z0, xm, 3.52, zm, brown, r); for (let z = z0 + 0.12; z < z1; z += 0.22) K.box(g, L, 0.035, 0.06, xm + 0.004, 3.58, z, brown, r); for (let i = 0; i < 6; i++) { const u0 = x0 + (x1 - x0) * i / 6, u1 = x0 + (x1 - x0) * (i + 1) / 6, h = 3.93 - 0.7 * (i + 0.5) / 6; SC.solid(u0, h - 0.12, z0, u1, h, z1, { walk: true }); } walkOn([x0, z0, x1, z1], (x) => 3.93 - 0.7 * (x - x0) / (x1 - x0)); }
    // the barrel over the way at the north-east exit: 4.2 m high in the middle (measured)
    { const x0 = 22.92, x1 = 26.08, z0 = -13.9, z1 = -6.03, w = (x1 - x0) / 2, rise = 0.85, low = 4.2 - rise, R = (w * w + rise * rise) / 2 / rise, a = Math.asin(w / R), n = 14, white = K.mat('#e6e8e3', { rough: 0.45, side: THREE.DoubleSide }), rib = K.mat('#cfd2cb', { rough: 0.5 });
      const arc = new THREE.CylinderGeometry(R, R, z1 - z0, n, 1, true, Math.PI - a, 2 * a); arc.rotateX(Math.PI / 2); const m = new THREE.Mesh(arc, white); m.position.set((x0 + x1) / 2, 4.2 - R, (z0 + z1) / 2); m.updateMatrix(); m.geometry.computeBoundingBox(); if (m.geometry.boundingBox.max.y < R - 0.05) { arc.rotateZ(Math.PI); } g.add(m);
      for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 15) for (let i = 0; i < n; i++) { const p = -a + 2 * a * i / n, q = -a + 2 * a * (i + 1) / n, A = [Math.sin(p) * R, Math.cos(p) * R], B = [Math.sin(q) * R, Math.cos(q) * R]; K.box(g, Math.hypot(B[0] - A[0], B[1] - A[1]) + 0.01, 0.05, 0.07, (x0 + x1) / 2 + (A[0] + B[0]) / 2, 4.2 - R + (A[1] + B[1]) / 2 - 0.02, z, rib, { rot: [0, 0, Math.atan2(B[1] - A[1], B[0] - A[0])] }); }
      [x0 + 0.04, x1 - 0.04].forEach((x) => K.box(g, 0.08, 0.16, z1 - z0, x, low - 0.1, (z0 + z1) / 2, brown)); SC.solid(x0, low - 0.05, z0, x1, 4.15, z1, { walk: true }); walkOn([x0, z0, x1, z1], (x) => 4.2 - R + Math.sqrt(R * R - (x - (x0 + x1) / 2) ** 2)); }
    const b = K.bake(g); b.name = 'shell'; b.matrixAutoUpdate = false; b.traverse((q) => { if (q.isMesh) { SC.patch(q.material); q.castShadow = q.receiveShadow = false; } }); SC.OUT.group.add(b);
  };
})();
