/* Windows and doors of the other houses. MADE UP on purpose (the owner asked for them on 31 Dec 2026): neither the scan nor the map knows them. Outline, height
   and roof of the houses stay as measured (js/mod/town.js). How many storeys fit follows from the measured height; where another building or the ground is in the
   way there is no window. The same houses look the same for everybody (fixed random numbers). No signs, names, house numbers or shop fronts.
   One flat piece per window; the depth, frame, glass, curtains, shutters and sill are made in the shader. SC.houses(T, o) is called by town.js:
   o.walls = [x0, z0, x1, z1, normal, length, top(x, z), building, doorway or null, roof slopes], o.tall(x, z) = height of what stands there. */
(function () {
  const SC = window.SC;
  const WIN = 0, DOOR = 1, GARAGE = 2, GLASSDOOR = 3;
  const FRAME = ['#f1f0ec', '#f1f0ec', '#f1f0ec', '#6b4630', '#4a4d50'], SHUT = ['#6b4630', '#7d5636', '#3f5a46', '#8b8f8d', '#7a3b33'], DOORS = ['#6b4630', '#54372a', '#4a4d50', '#7a3b33', '#e8e6e0', '#3f5a46'], GATE = ['#e4e2db', '#8d6a48', '#8b8f92', '#d8d3c6'];
  const srgb = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

  function material(keep) {
    const m = keep(new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 })); m.toneMapped = false;
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { gTop: SC.shell.sky.top, gHor: SC.shell.sky.hor, scSun: SC.uniforms.scSun });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 at, sty; attribute vec3 tint; varying vec3 gW, gN; varying vec4 gA; varying vec4 gS; varying vec3 gC;').replace('#include <project_vertex>', '#include <project_vertex>\ngW = transformed; gN = normal; gA = at; gS = sty; gC = tint;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${SC.shell.EYE}
        uniform vec3 gTop, gHor; uniform float scSun; varying vec3 gW, gN; varying vec4 gA; varying vec4 gS; varying vec3 gC;
        float hh(float a, float b){ vec2 p = fract(vec2(a, b) * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float bar(float e, float w, float px){ return clamp((w - e) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / px); } // a line of half width w, soft and fainter far away
        float inside(vec2 p, vec2 s){ return step(0.0, p.x) * step(p.x, s.x) * step(0.0, p.y) * step(p.y, s.y); }`)
        .replace('#include <map_fragment>', `
        vec3 V = normalize(gW - cameraPosition), n = normalize(gN), t = vec3(n.z, 0.0, -n.x); float vn = max(-dot(V, n), 0.06), kind = floor(gS.x + 0.5), seed = gS.y, side = gS.z, sh = gS.w, day = 0.1 + 0.9 * scSun;
        vec2 u = gA.xy, S = gA.zw; float px = max(fwidth(u.x), fwidth(u.y)) + 0.0015; vec3 col, plaster = vec3(0.88, 0.87, 0.835) * sh;
        if (inside(u, S) < 0.5) { // around the opening: sill or step, shutters or a light edge
          if (u.y < 0.0) { col = kind > 0.5 ? vec3(0.62, 0.61, 0.585) * sh * (1.0 - 0.35 * bar(abs(fract(-u.y / 0.17) - 0.5) * 0.17, 0.012, px)) : mix(vec3(0.8, 0.79, 0.76), vec3(0.42, 0.41, 0.39), smoothstep(-0.045 - px, -0.045 + px, u.y) < 0.5 ? 1.0 : 0.0) * sh; }
          else if (side > 0.3) { float x = u.x < 0.0 ? u.x + side : u.x - S.x; float e = min(min(x, side - x), min(u.y, S.y - u.y)), sl = fract(u.y / 0.055); col = gC * sh * mix(0.78, mix(1.08, 0.62, smoothstep(0.55, 0.95, sl)), min(1.0, 0.03 / px)); col = mix(col, gC * sh, bar(e, 0.05, px)); col *= 1.0 - 0.45 * bar(e, 0.008, px); }
          else col = vec3(0.93, 0.925, 0.9) * sh;
          col *= day;
        } else {
          float deep = kind < 0.5 ? 0.13 : 0.16; vec2 p = u + vec2(dot(V, t), V.y) / vn * deep;
          if (inside(p, S) < 0.5) col = plaster * (p.y > S.y ? 0.5 : p.y < 0.0 ? 1.02 : 0.76) * day; // the sides of the hole in the wall
          else {
            float shade = 1.0 - 0.42 * smoothstep(0.32, 0.0, S.y - p.y) * smoothstep(0.0, 0.2, scSun); // shadow from above
            if (kind > 1.5 && kind < 2.5) { float y = p.y / S.y * 4.0, e = min(fract(y), 1.0 - fract(y)) * S.y / 4.0; col = gC * sh * shade * (0.92 + 0.08 * smoothstep(0.0, 0.5, fract(y))) * (1.0 - 0.45 * bar(e, 0.01, px)) * day; }
            else {
              float glass = 1.0; vec2 cell = S, q = p; float cells = max(1.0, floor(S.x / 0.8 + 0.4)); vec3 fcol = kind < 0.5 && side > 0.3 ? vec3(0.93, 0.92, 0.89) : gC;
              cell.x = S.x / cells; float id = floor(p.x / cell.x); q.x = mod(p.x, cell.x); float fw = 0.065; vec2 e = min(q, cell - q); float fr = max(bar(e.x, fw, px), bar(e.y, fw + 0.01, px)); fr = max(fr, bar(min(p.x, S.x - p.x), 0.075, px));
              if (kind > 0.5 && kind < 1.5) { vec2 a = vec2(S.x * 0.3, S.y * 0.56), b = vec2(S.x * 0.7, S.y * 0.88); glass = inside(p - a, b - a); fr = 1.0 - glass; float g = abs(length(max(abs(p - vec2(S.x * 0.5, S.y * 0.3)) - vec2(S.x * 0.24, S.y * 0.14), 0.0)) - 0.01); fcol *= 1.0 - 0.3 * bar(g, 0.012, px); float knob = length((p - vec2(S.x * 0.12, S.y * 0.48)) * vec2(1.0, 0.45)); fcol = mix(fcol, vec3(0.75), smoothstep(0.035 + px, 0.035, knob)); }
              if (kind > 2.5) { fr = max(fr, bar(abs(p.y - 2.1), 0.05, px)); }
              vec3 R = reflect(V, n); float az = atan(R.x, R.z), f = 1.0 - vn; vec3 sky = mix(gHor, gTop, pow(clamp(R.y * 1.15, 0.0, 1.0), 0.52)); float line = 0.07 + 0.035 * sin(az * 11.0 + seed) + 0.02 * sin(az * 29.0 + 1.0);
              vec3 back = mix(vec3(0.17, 0.2, 0.14), vec3(0.32, 0.36, 0.29), clamp(-R.y * 3.0, 0.0, 1.0)) * day; sky = mix(back, sky, smoothstep(line - 0.02, line + 0.02, R.y));
              float h1 = hh(seed, 3.1), h2 = hh(seed, 7.7), h3 = hh(seed, 1.9); vec3 room = mix(vec3(0.085, 0.09, 0.095), vec3(0.18, 0.175, 0.165), smoothstep(0.5, 1.0, p.y / S.y)); vec3 cloth = vec3(0.8, 0.79, 0.75) * (0.88 + 0.12 * sin(p.x * 70.0) * min(1.0, 0.02 / px));
              float cur = 0.0; if (kind < 0.5) { float o = 0.1 + 0.3 * h2; cur = h1 > 0.72 ? 0.55 : h1 > 0.35 ? step(min(p.x, S.x - p.x), S.x * o) : 0.0; } room = mix(room, cloth, cur);
              float lit = (h3 > 0.62 ? 1.0 : 0.0) * smoothstep(0.35, 0.08, scSun); room = room * (0.1 + 0.9 * scSun) + lit * mix(vec3(0.95, 0.72, 0.4), vec3(1.0, 0.86, 0.62), hh(seed, 5.0)) * (0.55 + 0.4 * p.y / S.y) * (cur > 0.0 ? 0.85 : 0.7); // some people are at home in the evening
              col = mix(room, sky, clamp(0.15 + 0.85 * pow(f, 3.2), 0.0, 0.9) * (1.0 - 0.6 * lit)) * shade;
              float bl = kind < 0.5 && side < 0.3 ? max(0.0, hh(seed, 9.4) - 0.6) * 2.1 : 0.0; if (bl > 0.0 && p.y > S.y * (1.0 - bl)) { col = vec3(0.79, 0.78, 0.75) * sh * shade * (1.0 - 0.28 * bar(abs(fract(p.y / 0.05) - 0.5) * 0.05, 0.008, px)) * day; fr = bar(min(p.x, S.x - p.x), 0.03, px); } // a roller blind partly down
              col = mix(col, fcol * sh * shade * day, fr); } } }
        diffuseColor.rgb = pow(max(col, 0.0), vec3(2.2));`); };
    m.customProgramCacheKey = () => 'town-houses'; return m;
  }

  SC.houses = function (T, o) {
    const by = new Map(), all = []; let n = 0;
    const put = (w, a, y, W, H, kind, seed, side, tint, down) => { // a = where on the wall (m), y = lower edge of the opening, down = how far the piece goes below it
      const [x0, z0, x1, z1, N, L] = w, tx = N[2], tz = -N[0], dir = Math.sign((x1 - x0) * tx + (z1 - z0) * tz) || 1, cx = x0 + (x1 - x0) * a / L + N[0] * 0.002, cz = z0 + (z1 - z0) * a / L + N[2] * 0.002, k = Math.floor(cx / 260) + ',' + Math.floor(cz / 260); void dir;
      let c = by.get(k); if (!c) by.set(k, (c = { p: [], n: [], a: [], s: [], t: [], i: [] })); const q = c.p.length / 3, l = -side, r = W + side, b = -down, u = H + (kind === WIN && side < 0.3 ? side : 0), sh = 0.74 + 0.3 * Math.max(0, N[0] * -0.31 + N[2] * 0.38);
      [[l, b], [r, b], [r, u], [l, u]].forEach(([e, f]) => { const d = e - W / 2; c.p.push(cx + tx * d, y + f, cz + tz * d); c.n.push(N[0], 0, N[2]); c.a.push(e, f, W, H); c.s.push(kind, seed, side, sh); c.t.push(...tint); }); c.i.push(q, q + 1, q + 2, q, q + 2, q + 3); n++; };
    const spot = (w, a) => [w[0] + (w[2] - w[0]) * a / w[5], w[1] + (w[3] - w[1]) * a / w[5]];
    // is there room for something at a (middle), W wide, from y to y + H?
    const free = (w, a, W, y, H, air) => {
      if (a - W / 2 < 0.25 || a + W / 2 > w[5] - 0.25) return false; if (w[8] && a + W / 2 > w[8][0] - 0.5 && a - W / 2 < w[8][1] + 0.5 && y < w[8][2] + 0.4) return false;
      for (const e of [-0.5, 0, 0.5]) { const [x, z] = spot(w, a + e * W); if (w[6](x, z) < y + H + 0.22) return false; for (const d of [0.35, 1.1, air || 1.6]) if (o.tall(x + w[4][0] * d, z + w[4][2] * d) > y - 0.1) return false; if (T.height(x + w[4][0] * 0.4, z + w[4][2] * 0.4) > y - (H > 1.9 ? -0.35 : 0.35)) return false; }
      return true; };
    const ground = (w, a, W) => { let lo = 1e9, hi = -1e9; [-0.5, 0, 0.5].forEach((e) => { const [x, z] = spot(w, a + e * W), h = T.height(x + w[4][0] * 0.3, z + w[4][2] * 0.3); lo = Math.min(lo, h); hi = Math.max(hi, h); }); return [lo, hi]; };

    const groups = new Map(); o.walls.forEach((w) => { (groups.get(w[7]) || groups.set(w[7], []).get(w[7])).push(w); });
    groups.forEach((walls, b) => {
      const r = SC.rng(1000 + Math.round(Math.abs(b.p[0] * 13 + b.p[1] * 7))), pick = (l) => l[Math.floor(r() * l.length)], k = b.k, long = walls.reduce((q, w) => Math.max(q, w[5]), 0), f0 = pick(FRAME), frame = srgb(b.fr || f0), used = [];
      const clash = (w, a, W) => used.some(([v, c, d]) => v === w && Math.abs(a - c) < (W + d) / 2 + 0.3);
      // --- doors first
      const door = (w, a, W, H, kind, tint) => { const [lo, hi] = ground(w, a, W); const y = Math.max(hi + 0.02, Math.min(b.y + 0.15, lo + 0.5)); if (hi - lo > 0.6 || !free(w, a, W, y, H, 2.2) || clash(w, a, W)) return false; put(w, a, y, W, H, kind, r() * 97, kind === GARAGE ? 0.08 : 0.1, srgb(tint), y - lo + 0.15); used.push([w, a, W]); return true; };
      const order = walls.filter((w) => w[5] > 1.5).sort((p, q) => q[5] - p[5]);
      const main = (W, H, kind, tint) => { for (const w of order) for (const f of [0.5, 0.36, 0.64, 0.22, 0.78, 0.12, 0.88]) if (door(w, w[5] * f, W, H, kind, tint)) return w; return null; };
      if (k === 2) { const gate = pick(GATE), w0 = order.find((w) => w[5] > 2.9 && door(w, w[5] > 6 ? 1.75 : w[5] / 2, 2.4, 2, GARAGE, gate)); if (w0) { for (let a = 1.75 + 3; a < w0[5] - 1.4 && w0[5] > 6; a += 3) door(w0, a, 2.4, 2, GARAGE, gate); } else main(0.9, 1.95, DOOR, pick(DOORS)); if (long < 6 || r() < 0.4) return; }
      else if (k === 1) { const w0 = main(1.7, 2.35, GLASSDOOR, '#4a4d50'); if (w0) for (let a = 7; a < w0[5] - 4; a += 16) door(w0, a, 1.7, 2.35, GLASSDOOR, '#4a4d50'); }
      else if (k > 2) main(2, 2.5, GLASSDOOR, '#4a4d50'); else main(1, 2.1, DOOR, pick(DOORS));
      // --- windows
      const shut = k === 0 && r() < 0.4 ? 0.5 : 0, tint = shut ? srgb(pick(SHUT)) : frame, edge = shut || (r() < 0.5 ? 0.1 : 0.02), wide = k > 2 ? 2.2 : k === 1 ? 1.35 + r() * 0.35 : 1 + r() * 0.35, step = Math.max(wide + 2 * edge + 0.7, k > 2 ? 3 : k === 1 ? 2.9 + r() * 0.5 : 2.9 + r() * 0.8), tall = k > 2 ? 1.6 : 1.32, rows = k > 2 ? 3.6 : 2.8;
      walls.forEach((w) => {
        const L = w[5]; if (L < 1.7) return; const e = w[9] ? b.e : w[6](w[0], w[1]) - b.y, ns = Math.max(1, Math.round(e / rows)), fh = e / ns, side = w[9] && w[9](w); let cols = Math.max(1, Math.floor((L - 0.6) / step)); if (side) cols = Math.max(1, Math.min(cols, 3)); const blind = (k === 0 && L < long * 0.6 && r() < 0.18) || (k === 1 && side && r() < 0.25);
        const H = Math.min(tall, fh * 0.5), gone = Array.from({ length: cols }, () => k === 0 && r() < 0.12); if (blind) return;
        for (let i = 0; i < ns + (side ? 2 : 0); i++) for (let c = 0; c < cols; c++) { const seed = r() * 97, small = k === 0 && r() < 0.1; if (gone[c] && i < ns) continue;
          const a = L * (c + 0.5) / cols, W = Math.min(small ? 0.65 : wide, L - 0.8), h = small ? H * 0.6 : H, y = b.y + i * fh + fh * 0.34 + (small ? H * 0.4 : 0), m = small && shut ? 0.02 : edge; if (W < 0.55) continue; if (i === 0 && clash(w, a, W + 2 * m)) continue; if (free(w, a, W + 2 * m, y, h)) put(w, a, y, W, h, WIN, seed, m, m === edge ? tint : [0.93, 0.92, 0.89], 0.075); }
        if (side && cols % 2 === 0) for (let i = ns; i < ns + 2; i++) { const y = b.y + i * fh + fh * 0.34, W = wide; if (free(w, L / 2, W + 2 * edge, y, H) && !free(w, L * 0.5 / cols + (cols / 2 - 1) * L / cols, W + 2 * edge, y, H)) put(w, L / 2, y, W, H, WIN, r() * 97, edge, tint, 0.075); } // one window in the middle under the ridge
      });
    });
    const mat = material(o.keep); by.forEach((c) => { const g = new THREE.BufferGeometry(), f = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); f('position', c.p, 3); f('normal', c.n, 3); f('at', c.a, 4); f('sty', c.s, 4); f('tint', c.t, 3); g.setIndex(c.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(c.i, 1) : new THREE.Uint16BufferAttribute(c.i, 1)); const m = new THREE.Mesh(g, mat); m.name = 'house windows'; m.matrixAutoUpdate = false; o.root.add(m); all.push(m); });
    SC.houses.count = n; return all;
  };
})();
