/* World: turns the plan into geometry, colliders, light and room visibility. */
(function () {
  const SC = window.SC, RE = window.RE, K = RE.kit, P = SC.plan, PI = Math.PI;
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  SC.K = K; SC.clamp = clamp;
  SC.rng = (n) => { n = (Math.abs(n | 0) % 2147483646) + 1; return () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; };
  SC.hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h) + 1; };

  /* ---------- light: a 0.5 m grid per level, sampled by every material ---------- */
  const G = 0.5, LX = -20, LZ = -64, NX = 180, NZ = 282, light = new Uint8Array(NX * NZ * 3 * 4).fill(128);
  for (let i = 3; i < light.length; i += 4) light[i] = 255;
  const ltex = new THREE.DataTexture(light, NX, NZ * 3, THREE.RGBAFormat);
  ltex.minFilter = ltex.magFilter = THREE.LinearFilter; ltex.needsUpdate = true;
  const U = (SC.uniforms = { scL: { value: ltex }, scGain: { value: 1 }, scSun: { value: 1 }, scRuin: { value: 0 } });
  // second program variant for materials with a surface pattern (userData.surf): reads the array texture of lib/surfaces.js
  let sfU = null;
  function surfShader(s) {
    const S = RE.surf, N = S.ids.length;
    sfU = sfU || { sfT: { value: S.texture() }, sfB: { value: Float32Array.from(S.bump) } };
    Object.assign(s.uniforms, sfU);
    s.vertexShader = 'attribute vec3 sfU; varying vec3 vSf;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSf = sfU;');
    s.fragmentShader = `precision mediump sampler2DArray; uniform sampler2DArray sfT; uniform float sfB[${N}]; varying vec3 vSf;\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sfL = floor(vSf.z + 0.5);
        vec4 sfS = mix(vec4(128.0 / 255.0), texture(sfT, vec3(vSf.xy, max(sfL, 0.0))), step(0.0, sfL));
        diffuseColor.rgb *= 1.0 + (sfS.r * (255.0 / 128.0) - 1.0) * mix(1.0, 0.6, smoothstep(0.66, 0.88, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))));`) // pale things get dirty quickly: half the contrast
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * sfS.a * (255.0 / 128.0), 0.04, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition); vec2 t1 = dFdx(vSf.xy), t2 = dFdy(vSf.xy);
          vec3 q2 = cross(p2, normal), q1 = cross(normal, p1), T = q2 * t1.x + q1 * t2.x, B = q2 * t1.y + q1 * t2.y;
          float m = max(dot(T, T), dot(B, B));
          if (m > 1e-24 && sfL >= 0.0) { vec2 k = (sfS.gb * 255.0 - 128.0) / 127.0 * sfB[int(sfL)]; normal = normalize(normal - (T * k.x + B * k.y) * inversesqrt(m)); } }`);
  }
  /* The ruin after the secret button (js/mod/nuke.js): broken plaster with burnt brick behind it, everything dark and dusty.
     Walls stay closed, because the rooms behind them are not drawn; only glass, lamps and the ceilings under the roof get real holes. Only while it is
     needed: a shader that can leave out dots is slower. scRuin 0..1 = how broken. Materials with userData.whole (players, hands) stay whole. */
  let ruined = false, trying = false, blots = null; const uBlot = { value: null }; // trying: js/core/warm.js prepares the broken kinds while the school is still whole
  const broken = (m) => !m.userData.whole && (m.userData.ruin || ((ruined || trying) && !m.userData.fine));
  SC.ruinKey = (m) => (broken(m) ? '-ruin' : ''); // for materials with their own customProgramCacheKey
  function blotTex() { // soft spots that repeat without a seam
    if (blots) return blots; const n = 128, d = new Uint8Array(n * n * 4), r = SC.rng(19), g = [4, 9, 22].map((k) => ({ k, v: Array.from({ length: k * k }, () => r()) })), sm = (t) => t * t * (3 - 2 * t);
    const at = (q, x, y) => { const a = x * q.k, b = y * q.k, X = Math.floor(a), Y = Math.floor(b), u = sm(a - X), w = sm(b - Y), h = (i, j) => q.v[(j % q.k) * q.k + i % q.k]; return (h(X, Y) * (1 - u) + h(X + 1, Y) * u) * (1 - w) + (h(X, Y + 1) * (1 - u) + h(X + 1, Y + 1) * u) * w; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = at(g[0], x / n, y / n) * 0.55 + at(g[1], x / n, y / n) * 0.3 + at(g[2], x / n, y / n) * 0.15, o = (y * n + x) * 4; d[o] = d[o + 1] = d[o + 2] = Math.round(v * 255); d[o + 3] = 255; }
    blots = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); blots.wrapS = blots.wrapT = THREE.RepeatWrapping; blots.minFilter = blots.magFilter = THREE.LinearFilter; blots.needsUpdate = true; return blots;
  }
  // 2: glass and lamps break, 1: walls (Mesher) show brick, 0: everything else is burnt black. A number for one shader, not three shaders: preparing them takes time
  const ruinKind = (m) => (m.transparent || (m.emissive && m.emissiveIntensity > 0.2 && m.emissive.r + m.emissive.g + m.emissive.b > 0.3) ? 2 : m.userData.wall ? 1 : 0);
  function ruinShader(s) {
    uBlot.value = blotTex();
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float scRuin, scKind; uniform sampler2D scBlot;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec3 rn = cross(dFdx(scW), dFdy(scW)); float rF = step(0.6 * length(rn), abs(rn.y)), rL = 9.0, rH = 0.0;
        vec2 ru = mix(vec2(scW.x + scW.z, scW.y), scW.xz, rF);
        float rV = texture2D(scBlot, ru * 0.115 + scW.y * 0.013 * rF).r * 0.72 + texture2D(scBlot, ru * 0.47 + 0.3).r * 0.28;
        if (rF < 0.5 || cameraPosition.y < scW.y) rL = mix(1.05, 0.56 - 0.04 * rF, scRuin);
        if (rV > rL) { if (scKind > 1.5 || (scKind > 0.5 && rF > 0.5 && scW.y > 6.0)) discard; rH = 1.0; }`)
      .replace(/(vec3 outgoingLight = [^;]*;)/, (q) => q + `
        outgoingLight = outgoingLight * mix(vec3(1.0), vec3(0.62, 0.5, 0.42) * (0.55 + 0.6 * rV), scRuin);
        float rS = texture2D(scBlot, ru * 0.31 + 0.6).r; vec2 rW = fwidth(ru); // these need the neighbouring dots, so not inside the if
        if (rH > 0.5) {
          vec3 rB = vec3(0.045, 0.038, 0.034) * (0.6 + rS);
          if (scKind > 0.5) { if (rF < 0.5) { // brick
            vec2 b = vec2(ru.x / 0.26, scW.y / 0.085); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 w = vec2(rW.x / 0.26, rW.y / 0.085), e = fract(b); float far = clamp(1.6 - 2.5 * max(w.x, w.y), 0.0, 1.0), j = max(step(e.x, 0.05), step(e.y, 0.15)) * far, h = mix(0.5, fract(sin(dot(floor(b), vec2(12.99, 78.23))) * 4375.5), far);
            rB = mix(vec3(0.3, 0.115, 0.065) * (0.55 + 0.75 * h), vec3(0.17, 0.15, 0.13), j) * (0.25 + 1.1 * rS);
          } else { // concrete with its steel bars
            vec2 b = scW.xz / 0.24, e = fract(b); float far = clamp(1.6 - 4.0 * max(rW.x, rW.y) / 0.24, 0.0, 1.0); rB = mix(vec3(0.15, 0.135, 0.12) * (0.4 + rS), vec3(0.16, 0.06, 0.03), max(step(e.x, 0.07), step(e.y, 0.07)) * far * 0.8);
          } }
          outgoingLight = rB * scLight() * mix(0.3, 1.0, smoothstep(rL, rL + 0.05, rV)); // in the shade of the edge
        }
        outgoingLight += vec3(1.0, 0.3, 0.05) * smoothstep(rL - 0.02, rL, rV) * (1.0 - smoothstep(rL, rL + 0.02, rV)) * scRuin;`);
  }
  SC.ruin = (on) => { if (ruined === on) return; ruined = on; const seen = new Set(); SC.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { if (m.userData && m.userData.sc && !m.userData.whole && !m.userData.ruin && !m.userData.fine && !seen.has(m)) { seen.add(m); m.needsUpdate = true; } }); }); };
  // The graphics card needs a moment for every new kind of material: SC.ruinWarm() prepares the next one (one for each kind the school uses now, broken
  // and whole), so that neither the bang nor the way back stops the picture. Returns false when all are ready. They are kept for the next time.
  let kinds = null; const ready = new Set();
  function warmMesh(o, m, how) { const c = m.clone(); c.userData = m.userData.surf == null ? {} : { surf: m.userData.surf }; if (m.userData.wall) c.userData.wall = true; c.userData[how] = true; patch(c); const w = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, c, 1) : new THREE.Mesh(o.geometry, c); if (o.isInstancedMesh && o.instanceColor) w.setColorAt(0, new THREE.Color(1, 1, 1)); w.userData.warm = true; return w; }
  // the broken kinds of all materials at once, in the background (js/core/warm.js): first those that were seen already, then those of rooms nobody has been in. The whole kinds are ready anyway.
  function warmAll() {
    const P2 = SC.renderer.properties, soon = [], later = []; SC.scene.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || !o.material || o.userData.warm) return; let fresh = false, seen = false; [].concat(o.material).forEach((m) => { if (!m.userData.sc || m.userData.whole || m.userData.ruin || m.userData.fine) return; if (P2.get(m).currentProgram) seen = true; const key = SC.warm.sig(o, m); if (!ready.has(key)) { ready.add(key); fresh = true; } }); if (fresh) (seen ? soon : later).push(o); });
    SC.warm.put(soon.concat(later), (on) => { trying = on; });
  }
  let atOnce = false;
  SC.ruinWarm = () => {
    if (atOnce) { if (SC.warm.waiting > 0) return true; return (atOnce = false); }
    if (!kinds && SC.warm && SC.warm.step) { warmAll(); atOnce = true; return true; }
    if (!kinds) { kinds = []; const P2 = SC.renderer.properties, seen = new Set(); SC.scene.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || !o.material || o.userData.warm) return; [].concat(o.material).forEach((m) => { if (!m.userData.sc || m.userData.whole || m.userData.ruin) return; const p = P2 && P2.get(m).currentProgram; if (!p) return; const key = p.cacheKey; if (seen.has(key) || ready.has(key)) return; seen.add(key); kinds.push([o, m, key, 'ruin'], [o, m, key, 'fine']); }); }); }
    if (SC.warmed) SC.warmed.visible = false; const k = kinds.shift(); if (!k) { kinds = null; return false; }
    const [o, m, key, how] = k, w = warmMesh(o, m, how); ready.add(key); w.frustumCulled = false; w.matrixAutoUpdate = false; w.matrix.makeScale(0, 0, 0); w.matrixWorld.copy(w.matrix); SC.scene.add(w); SC.warmed = w; return true;
  };
  function patch(m) {
    if (!m || m.userData.sc || !(m.isMeshStandardMaterial || m.isMeshPhongMaterial || m.isMeshLambertMaterial)) return m;
    m.userData.sc = true;
    const sf = m.userData.surf != null && m.isMeshStandardMaterial && !!RE.surf;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { scBlot: uBlot, scKind: { value: ruinKind(m) } }); // the last two are for the ruin: always there, because three.js keeps one set for all programs of a material
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 scW;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          { vec4 q = vec4(transformed, 1.0); vec3 n = normal;
          #ifdef USE_INSTANCING
            q = instanceMatrix * q; n = mat3(instanceMatrix) * n;
          #endif
          q = modelMatrix * q; n = mat3(modelMatrix) * n; scW = q.xyz + n / max(length(n), 1e-5) * 0.28; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 scW; uniform sampler2D scL; uniform float scGain;
          vec3 scLight() { float l = scW.y < -0.35 ? 0.0 : scW.y < 3.35 ? 1.0 : 2.0;
            vec2 g = vec2((scW.x - ${LX.toFixed(1)}) / ${G}, clamp((scW.z - ${LZ.toFixed(1)}) / ${G}, 0.6, ${(NZ - 0.6).toFixed(1)}));
            return texture2D(scL, vec2(g.x / ${NX}.0, (g.y + l * ${NZ}.0) / ${NZ * 3}.0)).rgb * 2.0 * scGain; }`)
        .replace(/vec3 outgoingLight = ([^;]*?)\s*\+\s*totalEmissiveRadiance;/, 'vec3 outgoingLight = ($1) * scLight() + totalEmissiveRadiance;');
      if (sf) { surfShader(s); s.fragmentShader = s.fragmentShader.replace(/(vec3 outgoingLight = [^;]*;)/, '$1\n{ float h = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); if (h > 0.6) outgoingLight *= (0.6 + 0.4 * (1.0 - exp((0.6 - h) / 0.4))) / h; }'); } // bright whites keep their detail
      if (broken(m)) ruinShader(s);
    };
    m.customProgramCacheKey = () => (sf ? 'sc-sf' : 'sc') + (broken(m) ? '-ruin' : '');
    return m;
  }
  SC.patch = patch;
  /* Surface pattern for a piece of the building (setting "Surface textures"): a copy of the material with its own pattern.
     u, v: metres per repeat of the pattern; swap: its grain runs along the picture's v; cm: metres of one floor or ceiling picture. */
  const skins = new Map();
  function skin(m, name, u, v, swap, cm) {
    if (SC.tx === false || !RE.surf || m.userData.surf != null) return m;
    const key = [m.uuid, name, u, v, swap, cm].join(); let s = skins.get(key);
    if (!s) { s = m.clone(); const l = RE.surf.index[name]; s.userData = { surf: l, sfM: { u: u || RE.surf.tile[l], v: v || u || RE.surf.tile[l], swap: !!swap, cm: cm || 0 } }; skins.set(key, patch(s)); }
    return s;
  }
  SC.skin = skin;
  // sfU of building quads from their place in metres, so that neighbouring pieces fit together
  function skinUV(q, m) {
    const d = m.userData.sfM, l = m.userData.surf, out = new Float32Array(q.p.length);
    for (let i = 0, k = 0; k < q.p.length; i++, k += 3) {
      const x = q.p[k], y = q.p[k + 1], z = q.p[k + 2], nx = q.n[k], ny = q.n[k + 1], nz = q.n[k + 2], flat = Math.abs(ny) > 0.7, h = Math.hypot(nx, nz) || 1;
      let a = flat ? x : (x * nz - z * nx) / h, b = flat ? z : y;
      if (d.cm) { a = q.t[i * 2] * d.cm; b = q.t[i * 2 + 1] * d.cm; }
      out[k] = (d.swap ? b : a) / d.u; out[k + 1] = (d.swap ? a : b) / d.v; out[k + 2] = l;
    }
    return out;
  }
  const mat0 = K.mat; K.mat = function (c, o) { return patch(mat0(c, o)); };
  const slot0 = K.slot; K.slot = function (i, n, o) { return patch(slot0(i, n, o)); };
  const decal0 = K.decal; K.decal = function () { const m = decal0.apply(null, arguments); patch(m.material); return m; };
  const bi0 = RE.buildItem; RE.buildItem = function (it) { const o = bi0(it); o.traverse((m) => { if (m.isMesh) patch(m.material); }); return o; };

  const LI = { B: 0, G: 1, F: 2 };
  const cell = (l, i, j) => ((l * NZ + j) * NX + i) * 4;
  function setCell(l, i, j, r, g, b) { const k = cell(l, i, j); light[k] = clamp(r * 128, 0, 255); light[k + 1] = clamp(g * 128, 0, 255); light[k + 2] = clamp(b * 128, 0, 255); }
  function bakeRoom(r) {
    const i0 = Math.max(0, Math.floor((r.x0 - LX) / G)), i1 = Math.min(NX - 1, Math.ceil((r.x1 - LX) / G)), j0 = Math.max(0, Math.floor((r.z0 - LZ) / G)), j1 = Math.min(NZ - 1, Math.ceil((r.z1 - LZ) / G));
    const lv = [LI[r.L]]; if (r.y + r.h > P.LEVEL.G + 1 && r.L === 'B' && !r.secret) lv.push(1); if (r.y + r.h > P.LEVEL.F + 1 && r.L !== 'F') lv.push(2);
    const on = r.lit !== false, tint = r.tint || [1, 0.985, 0.95], sun = U.scSun.value, reach = r.h > 5 ? 9 : r.kind === 'corridor' ? 2.6 : 3.4;
    const wins = r.windows || [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = clamp(LX + (i + 0.5) * G, r.x0, r.x1), z = clamp(LZ + (j + 0.5) * G, r.z0, r.z1);
      let a = r.outdoor ? 1.05 * sun + 0.12 : 0.2, d = 0;
      if (!r.outdoor && on) for (const p of r.lampPos) { const q = (x - p[0]) * (x - p[0]) + (z - p[1]) * (z - p[1]); a += (r.glow || 0.62) / (1 + q / (reach * 0.55)); }
      if (!r.outdoor) for (const w of wins) { const u = Math.max(w.x0 - x, 0, x - w.x1), v = Math.max(w.z0 - z, 0, z - w.z1); d = Math.max(d, 0.55 / (1 + (u * u + v * v) / 7)); }
      a = r.outdoor ? a : Math.min(on ? 1.12 : 0.6, a) * (r.dim || 1); d *= sun;
      lv.forEach((l) => setCell(l, i, j, a * (on ? tint[0] : 0.85) + d * 0.92, a * (on ? tint[1] : 0.92) + d * 0.97, a * (on ? tint[2] : 1.05) + d * 1.05));
    }
    ltex.needsUpdate = true;
  }
  function bakeOutside() { const s = U.scSun.value, a = 1.08 * s + 0.1; for (let l = 0; l < 3; l++) for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) setCell(l, i, j, a, a, a * (1 + 0.12 * (1 - s))); }
  SC.relight = (r) => { bakeRoom(r); if (r.lampMat) r.lampMat.emissiveIntensity = r.lit === false ? 0 : 0.95; };
  SC.relightAll = () => { bakeOutside(); P.rooms.forEach(bakeRoom); };
  SC.setLights = (r, on) => { r.lit = !!on; SC.relight(r); };

  /* ---------- colliders: yaw boxes in a 2 m hash ---------- */
  const H = 2, grid = new Map(), hk = (i, j) => i * 4096 + j;
  // solid: {x,y,z centre, hx,hy,hz, c,s (yaw), walk (stairs and floors: not a wall for the player), ref}
  function hashAdd(o, list) { const ex = Math.abs(o.c) * o.hx + Math.abs(o.s) * o.hz, ez = Math.abs(o.s) * o.hx + Math.abs(o.c) * o.hz; o.keys = []; for (let i = Math.floor((o.x - ex) / H); i <= Math.floor((o.x + ex) / H); i++) for (let j = Math.floor((o.z - ez) / H); j <= Math.floor((o.z + ez) / H); j++) { const k = hk(i, j); o.keys.push(k); let c = grid.get(k); if (!c) grid.set(k, (c = new Set())); c.add(o); } }
  function hashDel(o) { (o.keys || []).forEach((k) => { const c = grid.get(k); if (c) c.delete(o); }); o.keys = null; }
  SC.addSolid = (o) => { if (o.c == null) { o.c = 1; o.s = 0; } hashAdd(o); return o; };
  SC.delSolid = hashDel;
  SC.solid = (x0, y0, z0, x1, y1, z1, o) => (x1 - x0 < 1e-3 || y1 - y0 < 1e-3 || z1 - z0 < 1e-3 ? null : SC.addSolid(Object.assign({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hy: (y1 - y0) / 2, hz: (z1 - z0) / 2 }, o)));
  // Box given in the space of something standing at x,y,z with rotation rot (degrees): [w,h,d, x,yBottom,z]
  SC.solidAt = (x, y, z, rot, b, o) => { const a = rot * PI / 180, c = Math.cos(a), s = Math.sin(a); return SC.addSolid(Object.assign({ x: x + b[3] * c + b[5] * s, y: y + b[4] + b[1] / 2, z: z - b[3] * s + b[5] * c, hx: b[0] / 2, hy: b[1] / 2, hz: b[2] / 2, c, s }, o)); };
  SC.near = (x, z, r, fn) => { const seen = new Set(); for (let i = Math.floor((x - r) / H); i <= Math.floor((x + r) / H); i++) for (let j = Math.floor((z - r) / H); j <= Math.floor((z + r) / H); j++) { const c = grid.get(hk(i, j)); if (c) c.forEach((o) => { if (!seen.has(o)) { seen.add(o); fn(o); } }); } };

  /* ---------- floors ---------- */
  const floors = [], ramps = [], fgrid = new Map();
  SC.addFloor = (x0, z0, x1, z1, y) => { const f = { x0, z0, x1, z1, y }; floors.push(f); for (let i = Math.floor(x0 / 4); i <= Math.floor(x1 / 4); i++) for (let j = Math.floor(z0 / 4); j <= Math.floor(z1 / 4); j++) { const k = hk(i, j); (fgrid.get(k) || fgrid.set(k, []).get(k)).push(f); } return f; };
  SC.terrain = null; // js/mod/town.js: height of the ground outside
  SC.addRamp = (o) => { ramps.push(o); return o; }; // {x0,z0,x1,z1, at(x,z) -> y | null}
  // Highest place to stand at x,z that is not more than `step` above y.
  SC.floorAt = function (x, z, y, step) {
    const lim = y + (step == null ? 0.55 : step); let best = -Infinity;
    const l = fgrid.get(hk(Math.floor(x / 4), Math.floor(z / 4)));
    if (l) for (const f of l) if (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1 && f.y <= lim && f.y > best) best = f.y;
    if (SC.terrain) { const h = SC.terrain(x, z, y); if (h > best && (h <= lim || y > h - 9)) best = h; } // outside there is nothing under the ground: on a steep slope it lifts you, however far it rises
    for (const r of ramps) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) { const h = r.at(x, z, y); if (h != null && h <= lim && h > best) best = h; }
    return best;
  };
  function subtract(rect, holes) { let out = [rect]; holes.forEach((h) => { const nx = []; out.forEach((r) => { const [a, b, c, d] = r, x0 = Math.max(a, h[0]), z0 = Math.max(b, h[1]), x1 = Math.min(c, h[2]), z1 = Math.min(d, h[3]); if (x0 >= x1 - 1e-6 || z0 >= z1 - 1e-6) { nx.push(r); return; } if (z0 > b) nx.push([a, b, c, z0]); if (z1 < d) nx.push([a, z1, c, d]); if (x0 > a) nx.push([a, z0, x0, z1]); if (x1 < c) nx.push([x1, z0, c, z1]); }); out = nx.filter((r) => r[2] - r[0] > 0.01 && r[3] - r[1] > 0.01); }); return out; }
  SC.subtract = subtract;

  /* ---------- textures: walls 4 x 3 m, floors and ceilings in metres ---------- */
  const T = (k, w, h, f) => { const t = K.canvasTex('sc:' + k, w, h, f, true); t.anisotropy = 8; return t; };
  const speck = (g, W, H, n, cols, s, seed) => { const r = SC.rng(seed || 5); for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(r() * W, r() * H, s + r() * s, s * 0.6 + r() * s); } };
  const band = (g, W, H, list) => list.forEach(([y0, y1, c]) => { g.fillStyle = c; g.fillRect(0, H - y1 / 3 * H, W, (y1 - y0) / 3 * H + 1); }); // heights in metres from the floor
  const blocks = (g, W, H, y0, y1, line, bw, bh) => { g.strokeStyle = line; g.lineWidth = 5; let n = 0; for (let y = y0; y < y1 - 0.01; y += bh, n++) { const p = H - y / 3 * H, q = H - Math.min(y1, y + bh) / 3 * H; g.beginPath(); g.moveTo(0, p); g.lineTo(W, p); g.stroke(); for (let x = n % 2 ? bw / 2 : 0; x <= 4; x += bw) { g.beginPath(); g.moveTo(x / 4 * W, p); g.lineTo(x / 4 * W, q); g.stroke(); } } };
  const WALLS = {
    plain: (g, W, H) => band(g, W, H, [[0, 1.6, '#d9d5cb'], [1.6, 3, '#e6e3db']]),
    orange: (g, W, H) => { band(g, W, H, [[0, 0.98, '#cfd0cb'], [0.98, 1.95, '#e07a1c'], [1.95, 3, '#e8e6e0']]); },
    stars: (g, W, H) => { band(g, W, H, [[0, 0.98, '#a9a69e'], [0.98, 1.1, '#d8b24a'], [1.1, 1.95, '#ece9e2'], [1.95, 2.07, '#d8b24a'], [2.07, 3, '#a9a69e']]); const st = (x, y, r, f) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = g.strokeStyle = '#a07a2c'; g.lineWidth = 5; if (f) g.fill(); else g.stroke(); }; for (let i = 0; i < 7; i++) st(W * (i + 0.5) / 7, H * 0.49, i % 2 ? H * 0.055 : H * 0.085, i % 2); },
    panel: (g, W, H) => { band(g, W, H, [[0, 0.1, '#22211f'], [0.1, 2.12, '#dcd5c9'], [2.12, 2.22, '#22211f'], [2.22, 3, '#e6e3db']]); g.fillStyle = 'rgba(120,100,80,.07)'; for (let i = 0; i < 26; i++) g.fillRect(0, H * 0.29 + i * H * 0.0262, W, 3); g.fillStyle = '#b9b2a6'; g.fillRect(W * 0.5, H * 0.293, 3, H * 0.67); },
    brick: (g, W, H) => { band(g, W, H, [[0, 0.08, '#4a4743'], [0.08, 2.12, '#d8d3c6'], [2.12, 2.22, '#22211f'], [2.22, 3, '#e0dcd2']]); blocks(g, W, H, 0.1, 2.12, '#6a675f', 0.5, 0.2); },
    cream: (g, W, H) => { band(g, W, H, [[0, 3, '#d9cfa9']]); band(g, W, H, [[0, 0.08, '#4a4743']]); },
    green: (g, W, H) => { band(g, W, H, [[0, 0.08, '#3c3a36'], [0.08, 3, '#4e9a33']]); },
    black: (g, W, H) => band(g, W, H, [[0, 3, '#232326']]),
    greyhalf: (g, W, H) => band(g, W, H, [[0, 0.1, '#33363a'], [0.1, 1.5, '#a9a6a0'], [1.5, 3, '#dedbd3']]),
    orangehalf: (g, W, H) => band(g, W, H, [[0, 0.1, '#33363a'], [0.1, 1.5, '#e07a1c'], [1.5, 3, '#dedbd3']]),
    bluehalf: (g, W, H) => band(g, W, H, [[0, 0.1, '#33363a'], [0.1, 1.5, '#2f80bd'], [1.5, 3, '#dedbd3']]),
    wctile: (g, W, H) => { band(g, W, H, [[0, 1.05, '#2b2a2c'], [1.05, 2.1, '#dccbb0'], [2.1, 3, '#ebe8e1']]); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2; for (let y = 0; y < 2.1; y += 0.3) { g.beginPath(); g.moveTo(0, H - y / 3 * H); g.lineTo(W, H - y / 3 * H); g.stroke(); } for (let x = 0; x < 4; x += 0.6) { g.beginPath(); g.moveTo(x / 4 * W, H); g.lineTo(x / 4 * W, H * 0.3); g.stroke(); } },
    gym: (g, W, H) => { band(g, W, H, [[0, 2.6, '#2f7a4f'], [2.6, 3, '#dedbd3']]); },
  };
  SC.wallStyle = (name, draw) => { WALLS[name] = draw; }; // modules may add styles before the world is built
  const wallMat = (s) => skin(K.mat('#ffffff', { map: T('w:' + s, 1024, 768, WALLS[s] || WALLS.plain), rough: 0.75 }), s === 'wctile' ? 'gloss' : 'paint');
  SC.wallMat = wallMat;
  const FLOORS = {
    vinyl: [2, '#b9ab93', 0.32, (g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); const r = SC.rng(3); for (let i = 0; i < 1500; i++) { g.fillStyle = ['rgba(70,55,35,.055)', 'rgba(255,255,255,.16)', 'rgba(95,80,60,.05)'][i % 3]; g.fillRect(r() * W, r() * H, 1 + r() * 1.6, 12 + r() * 60); } }],
    marble: [2, '#55565a', 0.25, (g, W, H) => { g.fillStyle = '#e8e8ea'; g.fillRect(0, 0, W, H); const r = SC.rng(8); for (let i = 0; i < 90; i++) { g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.55)' : 'rgba(40,40,46,.35)'; g.lineWidth = 0.6 + r() * 2.4; let x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.35) * 90; y += (r() - 0.4) * 70; g.lineTo(x, y); } g.stroke(); } g.strokeStyle = 'rgba(20,20,22,.5)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.strokeRect(i * W / 4, 0, 0.1, H); g.strokeRect(0, i * H / 4, W, 0.1); } }],
    wood: [1.6, '#a9713f', 0.4, (g, W, H) => { const r = SC.rng(4); for (let i = 0; i < 12; i++) { const c = 200 + r() * 55; g.fillStyle = `rgb(${c},${c * 0.95},${c * 0.88})`; g.fillRect(i * W / 12, 0, W / 12, H); g.fillStyle = 'rgba(40,20,5,.35)'; g.fillRect(i * W / 12, 0, 1.5, H); } speck(g, W, H, 700, ['rgba(70,40,15,.10)'], 2, 6); }],
    tile: [1.2, '#8d8480', 0.4, (g, W, H) => { g.fillStyle = '#f4f2ef'; g.fillRect(0, 0, W, H); speck(g, W, H, 1500, ['rgba(80,70,65,.10)', 'rgba(255,255,255,.4)'], 2, 7); g.strokeStyle = 'rgba(40,36,34,.55)'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.strokeRect(i * W / 4, 0, 0.1, H); g.strokeRect(0, i * H / 4, W, 0.1); } }],
    gym: [2.4, '#b98a55', 0.28, (g, W, H) => { const r = SC.rng(12); for (let j = 0; j < 20; j++) for (let i = -1; i < 4; i++) { const c = 205 + r() * 50, x = (i + (j % 3) / 3) * W / 3; g.fillStyle = `rgb(${c},${c * 0.96},${c * 0.9})`; g.fillRect(x, j * H / 20, W / 3, H / 20); g.fillStyle = 'rgba(50,25,8,.3)'; g.fillRect(x, j * H / 20, 1, H / 20); g.fillRect(x, j * H / 20, W / 3, 1); } }],
    concrete: [3, '#8f8f8a', 0.85, (g, W, H) => { g.fillStyle = '#f0f0ec'; g.fillRect(0, 0, W, H); speck(g, W, H, 9000, ['rgba(60,60,58,.10)', 'rgba(255,255,255,.35)', 'rgba(110,100,85,.10)'], 2, 9); }],
    paving: [2, '#a39d92', 0.9, (g, W, H) => { g.fillStyle = '#f0eee8'; g.fillRect(0, 0, W, H); speck(g, W, H, 4000, ['rgba(70,66,60,.10)', 'rgba(255,255,255,.3)'], 2, 10); g.strokeStyle = 'rgba(60,56,50,.55)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.strokeRect(i * W / 4, 0, 0.1, H); g.strokeRect(0, i * H / 4, W, 0.1); } }],
  };
  const CEILS = {
    wood: [2.4, '#8a5535', 0.55, (g, W, H) => { const r = SC.rng(21); for (let i = 0; i < 8; i++) { const c = 190 + r() * 60; g.fillStyle = `rgb(${c},${c * 0.94},${c * 0.88})`; g.fillRect(0, i * H / 8, W, H / 8); g.fillStyle = 'rgba(25,10,4,.45)'; g.fillRect(0, i * H / 8, W, 2); } speck(g, W, H, 900, ['rgba(60,25,8,.10)'], 3, 22); }],
    slats: [1.2, '#8f5d38', 0.6, (g, W, H) => { const r = SC.rng(23); for (let i = 0; i < 10; i++) { const c = 190 + r() * 60; g.fillStyle = `rgb(${c},${c * 0.93},${c * 0.84})`; g.fillRect(i * W / 10, 0, W / 10, H); g.fillStyle = 'rgba(14,6,2,.85)'; g.fillRect(i * W / 10, 0, 7, H); } }],
    tile: [1.2, '#e9e8e3', 0.95, (g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); speck(g, W, H, 1800, ['rgba(120,115,105,.22)'], 2, 24); g.strokeStyle = 'rgba(90,88,84,.55)'; g.lineWidth = 5; [0, 0.5, 1].forEach((p) => { g.strokeRect(p * W, 0, 0.1, H); g.strokeRect(0, p * H, W, 0.1); }); }],
    white: [2, '#e8e6e0', 0.95, (g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }],
    gymroof: [3, '#b9b19c', 0.8, (g, W, H) => { g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(60,54,44,.30)'; for (let i = 0; i < 12; i++) g.fillRect(i * W / 12, 0, 4, H); }],
  };
  // calmer pictures of vinyl and stone floors when the fine detail comes from the surface pattern (same overall colour)
  const blobs = (g, W, H, n, cols, r0, r1, seed) => { const r = SC.rng(seed); for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, q = r0 + r() * (r1 - r0), c = cols[i % cols.length]; for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) { const a = x + dx, b = y + dy; if (a + q < 0 || a - q > W || b + q < 0 || b - q > H) continue; const gr = g.createRadialGradient(a, b, 0, a, b, q); gr.addColorStop(0, `rgba(${c})`); gr.addColorStop(1, `rgba(${c.replace(/[^,]+$/, '0')})`); g.fillStyle = gr; g.fillRect(a - q, b - q, q * 2, q * 2); } } };
  const CALM = {
    vinyl: (g, W, H) => { g.fillStyle = '#fbfbfa'; g.fillRect(0, 0, W, H); blobs(g, W, H, 90, ['90,72,48,.022', '255,255,255,.4'], 18, 60, 3); speck(g, W, H, 2600, ['rgba(70,55,35,.11)', 'rgba(255,255,255,.6)', 'rgba(110,90,65,.09)'], 1.4, 13); },
    marble: (g, W, H) => { g.fillStyle = '#e8e8ea'; g.fillRect(0, 0, W, H); blobs(g, W, H, 90, ['40,40,48,.12', '255,255,255,.28'], 20, 70, 8); speck(g, W, H, 2400, ['rgba(30,30,36,.22)', 'rgba(255,255,255,.7)', 'rgba(70,64,60,.16)'], 1.5, 18); g.strokeStyle = 'rgba(20,20,22,.5)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.strokeRect(i * W / 4, 0, 0.1, H); g.strokeRect(0, i * H / 4, W, 0.1); } },
  };
  // pattern, metres per repeat along and across, grain along the picture's v
  const FSKIN = { vinyl: ['lino', 2], marble: ['stone', 0.5], wood: ['plank', 1.6, 1.6 / 3, true], tile: ['stone', 0.3], gym: ['plank', 1.6, 0.48], concrete: ['rubber', 0.8], paving: ['stone', 0.5] };
  const CSKIN = { wood: ['plank', 1.6, 1.2], slats: ['plank', 1.6, 0.48, true], tile: ['tile', 0.6], white: ['paint'], gymroof: ['powder', 0.8] };
  const surf = (set, pre, s) => {
    const k = set[s] ? s : Object.keys(set)[0], d = set[k], on = SC.tx !== false && !!RE.surf, calm = on && set === FLOORS && CALM[k], p = (set === FLOORS ? FSKIN : CSKIN)[k], m = K.mat(d[1], { map: T(pre + (calm ? 'c:' : '') + s, 512, 512, calm || d[3]), rough: d[2] });
    return p ? skin(m, p[0], p[1], p[2], p[3], d[0]) : m;
  };
  SC.floorMat = (s) => surf(FLOORS, 'f:', s); SC.floorScale = (s) => (FLOORS[s] || FLOORS.vinyl)[0];

  /* ---------- quad collector ---------- */
  function Mesher() { this.by = new Map(); }
  Mesher.prototype.quad = function (m, a, b, c, d, n, uv) {
    let q = this.by.get(m); if (!q) this.by.set(m, (q = { p: [], n: [], t: [], i: [] }));
    const o = q.p.length / 3, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const s = (e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2];
    [a, b, c, d].forEach((v, k) => { q.p.push(v[0], v[1], v[2]); q.n.push(n[0], n[1], n[2]); q.t.push(uv ? uv[k][0] : 0, uv ? uv[k][1] : 0); });
    if (s >= 0) q.i.push(o, o + 1, o + 2, o, o + 2, o + 3); else q.i.push(o, o + 2, o + 1, o, o + 3, o + 2);
  };
  Mesher.prototype.build = function () { const g = new THREE.Group(); this.by.forEach((q, m) => { const b = new THREE.BufferGeometry(), pic = m.map && m.map.image; if (pic && pic.width === 1024 && pic.height === 768) m = skin(m, 'paint'); /* wall pictures of other modules */ m.userData.wall = true; if (m.userData.sfM) b.setAttribute('sfU', new THREE.BufferAttribute(skinUV(q, m), 3)); b.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(q.t, 2)); b.setIndex(q.i); const me = new THREE.Mesh(b, m); me.matrixAutoUpdate = false; g.add(me); }); return g; };
  SC.Mesher = Mesher;

  /* ---------- rooms ---------- */
  const inside = (r, x, z, e) => x > r.x0 - (e || 0) && x < r.x1 + (e || 0) && z > r.z0 - (e || 0) && z < r.z1 + (e || 0);
  const roomsAt = { B: [], G: [], F: [] }; P.rooms.forEach((r) => roomsAt[r.L].push(r));
  // a closet in the wall belongs to the corridor it opens to: {x0,x1,z0,z1,y,room} (halls1.js)
  const nooks = (P.nooks = []);
  SC.roomAt = function (x, y, z) { let best = null; for (const n of nooks) if (x > n.x0 && x < n.x1 && z > n.z0 && z < n.z1 && y > n.y - 0.3 && y < n.y + 2.3) return n.room; for (const r of P.rooms) if (inside(r, x, z, 0.12) && y > r.y - 0.7 && y < r.y + r.h + 0.25 && (!best || r.y > best.y)) best = r.notch && r.notch.has(x, z) ? P.byId[r.notch.to] : r; return best; }; // notch: a corner that belongs to the neighbour
  const OUT = (SC.OUT = { id: 'OUT', name: 'Outside', outdoor: true, links: [], x0: -60, z0: -90, x1: 100, z1: 110, y: -0.05, h: 40, lampPos: [] });
  const cutBox = (c, a) => c.x1 > a[0] && c.x0 < a[2] && c.z1 > a[1] && c.z0 < a[3];
  // a cut opens a wall only if it passes through its face; a cut that only ends at the wall would slice a strip off the corner
  const through = (c, alongX, at) => (alongX ? c.z0 : c.x0) < at - 0.02 && (alongX ? c.z1 : c.x1) > at + 0.02;
  // the staircase an opening leads into; buildCuts lines such an opening (sides and top) through both walls
  const stairOf = (c) => c.kind === 'gap' && P.rooms.find((q) => q.kind === 'stairs' && q.L === c.L && c.x1 - q.x0 > 0.1 && q.x1 - c.x0 > 0.1 && c.z1 - q.z0 > 0.1 && q.z1 - c.z0 > 0.1);

  const nearby = (r) => (r.nb = r.nb || P.rooms.filter((q) => q.y < r.y + r.h - 0.5 && q.y + q.h > r.y + 0.8));
  function buildWalls(r, M) {
    const facade = P.town ? SC.shell.mats().conc : K.mat('#d8d3c7', { rough: 0.9 }), facade2 = P.town ? facade : K.mat('#b9602b', { rough: 0.85 }), rev = K.mat('#cfccc4', { rough: 0.81 }); Object.assign(rev, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }); // sides of an opening: where a wall lies in the same plane, the wall wins (no flicker)
    const reveal = skin(rev, 'paint');
    r.windows = [];
    [['n', r.x0, r.x1, r.z0, -1], ['s', r.x0, r.x1, r.z1, 1], ['w', r.z0, r.z1, r.x0, -1], ['e', r.z0, r.z1, r.x1, 1]].forEach(([side, a, b, at, dir]) => {
      const alongX = side === 'n' || side === 's', earth = r.L === 'B' && r.kind !== 'gym';
      // which parts of this side look outside
      const seg = []; let cur = null;
      for (let u = a + 0.125; u < b; u += 0.25) { const x = alongX ? u : at + dir * 0.4, z = alongX ? at + dir * 0.4 : u, ext = !earth && !nearby(r).some((q) => q !== r && inside(q, x, z, 0.05)); if (!cur || cur.ext !== ext) { if (cur) cur.b = u - 0.125; cur = { a: u - 0.125, b, ext }; seg.push(cur); } }
      seg[0].a = a; seg[seg.length - 1].b = b;
      const style = r.sides[side] || r.wall, wm = wallMat(style), full = r.h, yb = r.y, yt = r.y + full;
      seg.forEach((sg) => {
        const t = sg.ext ? 0.3 : 0.1, o0 = dir > 0 ? at : at - t, o1 = dir > 0 ? at + t : at;
        const box = alongX ? [sg.a + 0.01, o0 + 0.03, sg.b - 0.01, o1 - 0.03] : [o0 + 0.03, sg.a + 0.01, o1 - 0.03, sg.b - 0.01];
        const cs = P.cuts.filter((c) => cutBox(c, box) && c.y1 > yb + 0.001 && c.y0 < yt - 0.001 && !c.wall && through(c, alongX, at)).map((c) => ({ lined: !!stairOf(c), u0: Math.max(sg.a, alongX ? c.x0 : c.z0), u1: Math.min(sg.b, alongX ? c.x1 : c.z1), y0: c.y0, y1: Math.min(c.y1, yt) }));
        if (sg.ext && r.win && r.win.indexOf(side) >= 0) {
          let w0 = sg.a + 0.45, w1 = sg.b - 0.45; if (r.winSpan) { w0 = Math.max(w0, r.winSpan[0]); w1 = Math.min(w1, r.winSpan[1]); }
          if (w1 - w0 > 0.7) { const c = { u0: w0, u1: w1, y0: yb + 0.95, y1: yb + Math.min(full - 0.25, 2.75) }; cs.push(c); const lo = at + dir * 0.12, hi = at + dir * 0.2; r.windows.push(Object.assign(alongX ? { x0: w0, x1: w1, z0: Math.min(lo, hi), z1: Math.max(lo, hi) } : { z0: w0, z1: w1, x0: Math.min(lo, hi), x1: Math.max(lo, hi) }, { y0: c.y0, y1: c.y1, alongX, side })); }
        }
        const uq = (l) => { l = l.sort((p, q) => p - q); return l.filter((v, i) => !i || v - l[i - 1] > 1e-4); };
        const us = uq([sg.a, sg.b].concat(...cs.map((c) => [c.u0, c.u1])).map((v) => clamp(v, sg.a, sg.b))), ys = uq([yb, yt].concat(...cs.map((c) => [c.y0, c.y1])).map((v) => clamp(v, yb, yt)));
        const open = (i, j) => { if (i < 0 || j < 0 || i >= us.length - 1 || j >= ys.length - 1) return i < 0 || i >= us.length - 1 ? false : false; const u = (us[i] + us[i + 1]) / 2, y = (ys[j] + ys[j + 1]) / 2; return cs.some((c) => u > c.u0 && u < c.u1 && y > c.y0 && y < c.y1); };
        const pt = (u, y, n) => (alongX ? [u, y, n] : [n, y, u]), N = (k) => (alongX ? [0, 0, k] : [k, 0, 0]), Ua = (k) => (alongX ? [k, 0, 0] : [0, 0, k]);
        const inn = at, out = at + dir * t, uv = (u, y) => [(alongX ? (dir < 0 ? u : -u) : dir < 0 ? -u : u) / 4, Math.min((y - yb) / 3, r.h > 3.05 && r.kind !== 'gym' ? 0.995 : 9)];
        for (let i = 0; i < us.length - 1; i++) {
          let run = null;
          for (let j = 0; j < ys.length - 1; j++) {
            const u0 = us[i], u1 = us[i + 1], y0 = ys[j], y1 = ys[j + 1];
            if (open(i, j)) {
              if (cs.some((c) => c.lined && u0 >= c.u0 - 1e-3 && u1 <= c.u1 + 1e-3 && y0 >= c.y0 - 1e-3 && y1 <= c.y1 + 1e-3)) { run = null; continue; }
              if (!open(i - 1, j) && i > 0) M.quad(reveal, pt(u0, y0, inn), pt(u0, y1, inn), pt(u0, y1, out), pt(u0, y0, out), Ua(1));
              if (!open(i + 1, j) && i < us.length - 2) M.quad(reveal, pt(u1, y0, inn), pt(u1, y1, inn), pt(u1, y1, out), pt(u1, y0, out), Ua(-1));
              if (j > 0 && !open(i, j - 1)) M.quad(reveal, pt(u0, y0, inn), pt(u1, y0, inn), pt(u1, y0, out), pt(u0, y0, out), [0, 1, 0]);
              if (j < ys.length - 2 && !open(i, j + 1)) M.quad(reveal, pt(u0, y1, inn), pt(u1, y1, inn), pt(u1, y1, out), pt(u0, y1, out), [0, -1, 0]);
              run = null; continue;
            }
            // split at 3 m so tall rooms do not stretch the pattern
            const parts = r.h > 3.05 && y0 < yb + 3 && y1 > yb + 3 ? [[y0, yb + 3], [yb + 3, y1]] : [[y0, y1]];
            parts.forEach(([p, q]) => M.quad(p >= yb + 3 - 1e-3 && r.kind !== 'stairs' ? skin(K.mat(r.kind === 'gym' ? '#d9d5ca' : '#e6e3db', { rough: 0.85 }), 'paint') : wm, pt(u0, p, inn), pt(u1, p, inn), pt(u1, q, inn), pt(u0, q, inn), N(-dir), [uv(u0, p), uv(u1, p), uv(u1, q), uv(u0, q)]));
            if (sg.ext) { const e0 = i === 0 && sg.a === a ? 0.3 : 0, e1 = i === us.length - 2 && sg.b === b ? 0.3 : 0, lo = y0 <= yb + 0.01 ? y0 - (r.L === 'F' ? 0.62 : 0.1) : y0, hi = y1 + (y1 > yt - 0.01 ? 0.6 : 0); const wallOut = (p, q, w) => (SC.outMesher).quad(y0 > yb + 2.7 || y1 < yb + 0.96 ? facade2 : facade, pt(p, w, out), pt(q, w, out), pt(q, hi, out), pt(p, hi, out), N(dir), [[p / 6, w / 6], [q / 6, w / 6], [q / 6, hi / 6], [p / 6, hi / 6]]);
              // above the fab lab annex the outer wall is also the annex's inner wall: it starts over the ceiling there, otherwise both flicker
              const X = P.byId['G-LABX'], p = u0 - e0, q = u1 + e1, k = X && r.L === 'F' && alongX && lo < 3.3 && Math.abs(out - X.z0) < 0.02 && p < X.x1 && q > X.x0 ? Math.min(q, X.x1 + 0.3) : null; if (k == null) wallOut(p, q, lo); else { wallOut(p, k, 3.3); if (q > k) wallOut(k, q, lo); } }
            if (run && Math.abs(run.y1 - y0) < 1e-4) run.y1 = y1; else { run = { u0, u1, y0, y1 }; runs.push(run); }
          }
        }
        runs.splice(0).forEach((k) => { const ya = k.y0 <= yb + 0.01 ? yb - 0.3 : k.y0, yc = k.y1 >= yt - 0.01 ? yt + 0.3 : k.y1; if (alongX) SC.solid(k.u0, ya, o0, k.u1, yc, o1); else SC.solid(o0, ya, k.u0, o1, yc, k.u1); });
      });
    });
  }
  const runs = [];

  function lampGrid(r) {
    const n = r.lamps || [Math.max(1, Math.round(r.w / 3.4)), Math.max(1, Math.round(r.d / 3.4))], out = [];
    for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) out.push([r.x0 + r.w * (i + 0.5) / n[0], r.z0 + r.d * (j + 0.5) / n[1]]);
    return out;
  }
  function buildRoom(r) {
    r.group = new THREE.Group(); r.arch = new THREE.Group(); r.props = new THREE.Group(); r.group.add(r.arch, r.props); r.links = r.links || []; r.lampPos = r.outdoor ? [] : lampGrid(r); r.solids = [];
    [r.group, r.arch, r.props].forEach((o) => { o.matrixAutoUpdate = false; });
    SC.scene.add(r.group);
    if (r.custom) { r.windows = r.windows || []; if (!r.outdoor || r.floorless) { /* the module adds floor and walls */ } if (r.kind === 'terrace') { SC.addFloor(r.x0, r.z0, r.x1, r.z1, r.y); SC.solid(r.x0, r.y - 0.3, r.z0, r.x1, r.y, r.z1, { walk: true }); } return; }
    const M = new Mesher();
    buildWalls(r, M);
    const fs = SC.floorScale(r.floor), fm = SC.floorMat(r.floor), uv = (s) => (x, z) => [x / s, -z / s], f = uv(fs);
    if (!r.noFloor) subtract([r.x0, r.z0, r.x1, r.z1], r.holes).forEach(([a, b, c, d]) => {
      M.quad(fm, [a, r.y, b], [c, r.y, b], [c, r.y, d], [a, r.y, d], [0, 1, 0], [f(a, b), f(c, b), f(c, d), f(a, d)]);
      SC.addFloor(a, b, c, d, r.y); SC.solid(a, r.y - 0.3, b, c, r.y, d, { walk: true });
    });
    if (r.ceil !== 'none') {
      const s = (CEILS[r.ceil] || CEILS.white)[0], g = uv(s), y = r.y + r.h, turn = r.w > r.d && r.kind === 'corridor';
      const q = (x, z) => (turn ? [z / s, x / s] : g(x, z));
      const tf = r.turnFrom == null ? r.z1 : r.turnFrom, cq = (x0, z0, x1, z1, f) => { M.quad(surf(CEILS, 'c:', r.ceil), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], [f(x0, z0), f(x1, z0), f(x1, z1), f(x0, z1)]); SC.solid(x0, y, z0, x1, y + 0.12, z1, { walk: true }); };
      cq(r.x0, r.z0, r.x1, tf, q); if (tf < r.z1) cq(r.x0, tf, r.ceilTo == null ? r.x1 : r.ceilTo, r.z1, (x, z) => [z / s, x / s]); // south of turnFrom the planks run like in the corridor next door
    }
    r.arch.add(M.build());
    if (r.ceil !== 'none' && !r.noLamps) {
      const m = (r.lampMat = patch(new THREE.MeshStandardMaterial({ color: 0x9a9a98, emissive: 0xf4f8ff, emissiveIntensity: 0.95, roughness: 0.6 }))), g = new THREE.Group(), rim = skin(K.mat('#d9d8d3', { rough: 0.5 }), 'powder'), big = r.ceil === 'tile';
      r.lampPos.forEach(([x, z]) => { const along = r.w > r.d || z > r.turnFrom, w = big ? 0.58 : along ? 1.15 : 0.32, d = big ? 0.58 : along ? 0.32 : 1.15, y = r.y + r.h; if (r.h > 5) { K.box(g, 1.3, 0.09, 0.4, x, y - 0.5, z, rim); K.box(g, 1.2, 0.01, 0.32, x, y - 0.51, z, m); return; } K.box(g, w + 0.08, 0.03, d + 0.08, x, y - 0.03, z, rim); K.box(g, w, 0.008, d, x, y - 0.037, z, m); });
      const b = K.bake(g); b.children.forEach((c) => { c.castShadow = c.receiveShadow = false; }); r.arch.add(b);
    }
    r.windows.forEach((w) => glazing(r.arch, w, { colour: P.town && r.kind === 'corridor' ? '#d9d8d3' : '#2d2a28' /* white frames: photos 122617741, 122536992 */, mull: 1.45, bar: 0.07, pane: P.inside && !P.town && frosted() }));
  }

  /* ---------- glass, frames, rails ---------- */
  const glassMat = () => K.mat('#9fb6c4', { rough: 0.05, metal: 0.1, opacity: 0.16 });
  function glazing(parent, w, o) {
    const g = new THREE.Group(), m = skin(K.mat(o.colour || '#1f1d1c', { rough: 0.5 }), 'powder'), al = w.alongX, a = al ? w.x0 : w.z0, b = al ? w.x1 : w.z1, c = al ? (w.z0 + w.z1) / 2 : (w.x0 + w.x1) / 2, t = o.t || 0.07, k = o.bar || 0.05;
    const B = (u0, u1, y0, y1, th, mm) => (al ? K.box(g, u1 - u0, y1 - y0, th, (u0 + u1) / 2, y0, c, mm) : K.box(g, th, y1 - y0, u1 - u0, c, y0, (u0 + u1) / 2, mm));
    B(a, b, w.y0, w.y0 + k, t, m); B(a, b, w.y1 - k, w.y1, t, m); B(a, a + k, w.y0, w.y1, t, m); B(b - k, b, w.y0, w.y1, t, m);
    const n = Math.max(1, Math.round((b - a) / (o.mull || 1.6))); for (let i = 1; i < n; i++) { const u = a + (b - a) * i / n; B(u - k / 2, u + k / 2, w.y0, w.y1, t, m); }
    for (let i = 0; i < n; i++) B(a + (b - a) * i / n, a + (b - a) * (i + 1) / n, w.y0, w.y1, 0.012, o.pane || glassMat()); // one pane per field: js/mod/glass.js breaks them one by one
    const baked = K.bake(g); baked.children.forEach((q) => { q.castShadow = false; }); parent.add(baked);
    const s = al ? SC.solid(a, w.y0, c - 0.03, b, w.y1, c + 0.03, { glass: true }) : SC.solid(c - 0.03, w.y0, a, c + 0.03, w.y1, b, { glass: true });
    return { group: baked, solid: s };
  }
  SC.glazing = glazing;
  const frosted = (SC.frosted = () => K.mat('#dfe6ea', { rough: 0.9, emissive: '#e6eef4', glow: 0.5 })); // bright panes that hide what is not built
  function octagon(parent, c) { // display window with an eight-sided black frame
    const g = new THREE.Group(), x = (c.x0 + c.x1) / 2, y = (c.y0 + c.y1) / 2, z = (c.z0 + c.z1) / 2, R = Math.min(c.x1 - c.x0, c.y1 - c.y0) / 2, pts = (r) => Array.from({ length: 8 }, (_, i) => { const a = PI / 8 + i * PI / 4; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
    const sh = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector2(a * (c.x1 - c.x0) / 2, b * (c.y1 - c.y0) / 2))); sh.holes.push(new THREE.Path(pts(R * 0.98)));
    const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: false }), skin(K.mat('#e07a1c', { rough: 0.75 }), 'paint')); plate.position.set(x, y, z - 0.11); g.add(plate);
    const fr = new THREE.Shape(pts(R * 1.12)); fr.holes.push(new THREE.Path(pts(R * 0.86))); [0.11, -0.15].forEach((d) => { const f = new THREE.Mesh(new THREE.ExtrudeGeometry(fr, { depth: 0.04, bevelEnabled: false }), skin(K.mat('#17181a', { rough: 0.5 }), 'powder')); f.position.set(x, y, z + d); g.add(f); });
    const p = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts(R * 0.95))), K.mat('#9fb6c4', { rough: 0.05, metal: 0.1, opacity: 0.16, side: THREE.DoubleSide })); p.position.set(x, y, z); g.add(p);
    parent.add(K.bake(g)); SC.solid(c.x0, c.y0, z - 0.11, c.x1, c.y1, z + 0.11);
  }
  const RAIL = () => skin(K.mat('#2f8fb5', { rough: 0.35, metal: 0.2 }), 'powder');
  function rail(parent, c) { // white kerb with a black bench on it, blue tubes above
    const g = new THREE.Group(), al = c.x1 - c.x0 > c.z1 - c.z0, a = al ? c.x0 : c.z0, b = al ? c.x1 : c.z1, m = al ? (c.z0 + c.z1) / 2 : (c.x0 + c.x1) / 2, B = (u0, u1, y, h, off, th, mm) => (al ? K.box(g, u1 - u0, h, th, (u0 + u1) / 2, c.y0 + y, m + off, mm) : K.box(g, th, h, u1 - u0, m + off, c.y0 + y, (u0 + u1) / 2, mm));
    B(a, b, 0, 0.34, 0, 0.36, skin(K.mat('#dedbd3', { rough: 0.85 }), 'paint')); B(a, b, 0.34, 0.06, 0, 0.44, skin(K.mat('#1b1a1a', { rough: 0.45 }), 'laminate'));
    const R = (u0, y0, u1, y1) => K.rod(g, al ? [u0, c.y0 + y0, m] : [m, c.y0 + y0, u0], al ? [u1, c.y0 + y1, m] : [m, c.y0 + y1, u1], 0.02, RAIL(), 7);
    [0.62, 0.86, 1.1].forEach((y) => R(a + 0.03, y, b - 0.03, y)); const n = Math.max(1, Math.round((b - a) / 1.6)); for (let i = 0; i <= n; i++) { const u = a + 0.05 + (b - a - 0.1) * i / n; R(u, 0.38, u, 1.1); }
    parent.add(K.bake(g)); if (al) SC.solid(a, c.y0, m - 0.18, b, c.y0 + 1.12, m + 0.18); else SC.solid(m - 0.18, c.y0, a, m + 0.18, c.y0 + 1.12, b);
  }
  function buildCuts() {
    P.cuts.forEach((c) => {
      const al = c.run ? c.run === 'x' : c.x1 - c.x0 > c.z1 - c.z0 || c.kind === 'window'; c.alongX = al;
      const x = (c.x0 + c.x1) / 2, z = (c.z0 + c.z1) / 2, y = Math.max(c.y0, P.LEVEL[c.L]) + 0.2, e = al ? (c.z1 - c.z0) / 2 + 0.3 : (c.x1 - c.x0) / 2 + 0.3;
      const wide = (s) => SC.roomAt(al ? x : x + s * e, y, al ? z + s * e : z);
      const A = wide(-1) || OUT, B = wide(1) || OUT; c.a = A; c.b = B; if (c.wall) c.a = c.b = SC.roomAt(x, y, z) || A;
      c.group = new THREE.Group(); c.group.matrixAutoUpdate = false; SC.scene.add(c.group);
      if (A !== B && !c.wall) { A.links.push(c); B.links.push(c); }
      if (P.inside && !(P.town && (c.L === 'G' || c.name === 'F-TER')) && (A === OUT) !== (B === OUT) && !c.wall && !c.lab && !c.lift) { // nothing is built behind it: a bright pane, and the door stays locked
        const s = A === OUT ? -0.3 : 0.3, g = new THREE.Group(), w = al ? c.x1 - c.x0 : 0.02, d = al ? 0.02 : c.z1 - c.z0, px = al ? x : x + s, pz = al ? z + s : z; K.box(g, w, c.y1 - c.y0, d, px, c.y0, pz, frosted()); c.group.add(K.bake(g)); SC.solid(px - w / 2, c.y0, pz - d / 2, px + w / 2, c.y1, pz + d / 2);
        if (c.door) { c.locked = true; c.open = false; c.lockText = c.lockText || 'Locked. For now you can only walk around inside.'; }
      }
      const flat = Object.assign({ alongX: al }, c);
      if (c.kind === 'glass') glazing(c.group, flat, { mull: 1.7 }); else if (c.kind === 'window') glazing(c.group, flat, { colour: '#c9c7c0', mull: 1.1 });
      else if (c.kind === 'octagon') octagon(c.group, c); else if (c.kind === 'rail') rail(c.group, c);
      if ((c.kind === 'gap' || c.kind === 'door') && Math.abs(c.y0 - P.LEVEL[c.L]) < 0.01 && !(A.noFloor && B.noFloor)) { // floor through the wall
        const M = new Mesher(), fl = (A.floor && !A.noFloor ? A : B).floor || 'paving', m = SC.floorMat(fl), s = SC.floorScale(fl), y1 = c.y0 - 0.003, f = (p, q) => [p / s, -q / s];
        const holes = [A, B].filter((r) => r !== OUT && r.noFloor).map((r) => [r.x0, r.z0, r.x1, r.z1]);
        subtract([c.x0, c.z0, c.x1, c.z1], holes).forEach(([a0, b0, a1, b1]) => { M.quad(m, [a0, y1, b0], [a1, y1, b0], [a1, y1, b1], [a0, y1, b1], [0, 1, 0], [f(a0, b0), f(a1, b0), f(a1, b1), f(a0, b1)]); SC.addFloor(a0, b0, a1, b1, c.y0); SC.solid(a0, c.y0 - 0.3, b0, a1, c.y0 - 0.003, b1, { walk: true }); });
        c.group.add(M.build());
      }
      const st = stairOf(c), hall = st === A ? B : A;
      if (st && hall !== OUT) { // sides and top of the way into a staircase, from the corridor's wall face to the stairs' one
        const M = new Mesher(), far = st === B, side = al ? (far ? 's' : 'n') : far ? 'e' : 'w', m = wallMat(hall.sides[side] || hall.wall);
        const p = al ? (far ? hall.z1 : hall.z0) : far ? hall.x1 : hall.x0, q = al ? (far ? st.z0 : st.z1) : far ? st.x0 : st.x1, d = Math.abs(q - p) / 4;
        const u0 = al ? Math.max(c.x0, st.x0) : Math.max(c.z0, st.z0), u1 = al ? Math.min(c.x1, st.x1) : Math.min(c.z1, st.z1), y0 = c.y0 - 0.004, y1 = Math.min(c.y1, hall.y + hall.h), v = (y1 - y0) / 3;
        const pt = (u, y, n) => (al ? [u, y, n] : [n, y, u]);
        [[u0, 1], [u1, -1]].forEach(([u, k]) => M.quad(m, pt(u, y0, p), pt(u, y0, q), pt(u, y1, q), pt(u, y1, p), al ? [k, 0, 0] : [0, 0, k], [[0, 0], [d, 0], [d, v], [0, v]]));
        M.quad(m, pt(u0, y1, p), pt(u1, y1, p), pt(u1, y1, q), pt(u0, y1, q), [0, -1, 0], [[0, 0.995], [(u1 - u0) / 4, 0.995], [(u1 - u0) / 4, 0.995], [0, 0.995]]);
        c.group.add(M.build());
      }
      if (c.wall) { // a door set across a corridor: glass above and beside
        const r = c.a, u0 = al ? r.x0 : r.z0, u1 = al ? r.x1 : r.z1, w0 = (al ? c.x : c.z) - c.w / 2, w1 = w0 + c.w, box = (a, b, y0, y1) => { if (b - a < 0.06) return; glazing(c.group, al ? { alongX: true, x0: a, x1: b, z0: c.z - 0.04, z1: c.z + 0.04, y0, y1 } : { alongX: false, z0: a, z1: b, x0: c.x - 0.04, x1: c.x + 0.04, y0, y1 }, { mull: 2 }); };
        box(u0, u1, c.y1, r.y + r.h); box(u0, w0, r.y, c.y1); box(w1, u1, r.y, c.y1);
      }
    });
  }

  function linkLevels() {
    const join = (a, b) => { a = P.byId[a]; b = P.byId[b]; if (!a || !b) return; const c = { kind: 'gap', L: a.L, x0: Math.max(a.x0, b.x0), x1: Math.min(a.x1, b.x1), z0: Math.max(a.z0, b.z0), z1: Math.min(a.z1, b.z1), y0: a.y, y1: b.y, a, b, virtual: true }; a.links.push(c); b.links.push(c); };
    ['NE', 'SE', 'SW'].forEach((n) => { join('B-ST' + n, 'G-ST' + n); join('G-ST' + n, 'F-ST' + n); }); join('B-STM', 'G-STM'); join('G-LIB', 'F-CIT');
  }
  // Glass, frames and thresholds of all openings, merged per room to keep the number of draw calls low
  function mergeTrim() {
    const by = new Map(); P.cuts.forEach((c) => { const r = c.a === OUT ? c.b : c.a; if (!by.has(r)) by.set(r, []); by.get(r).push(c); });
    trims = []; by.forEach((l, r) => { const g = new THREE.Group(); l.forEach((c) => { c.group.children.slice().forEach((k) => { if (!k.userData.moving) g.add(k); }); }); const b = K.bake(g); b.matrixAutoUpdate = false; b.children.forEach((m) => { m.castShadow = m.receiveShadow = false; }); SC.scene.add(b); SC.sharedParts.push(b); trims.push({ g: b, rooms: Array.from(new Set(l.map((c) => c.a).concat(l.map((c) => c.b)))).filter((q) => q !== OUT) }); });
  }
  let trims = []; SC.mergeTrim = mergeTrim;

  /* ---------- stairs ---------- */
  // 0 below -w, u above w, a smooth bend between: stair ramps start and end without a kink
  const soft = (u, w) => (u <= -w ? 0 : u >= w ? u : (u + w) * (u + w) / (4 * w));
  function buildStair(s) {
    // stone treads: with patterns a plain speckled stone (the floor picture would be squeezed on a narrow step)
    const g = new THREE.Group(), dark = SC.tx !== false && RE.surf ? skin(K.mat('#505155', { rough: 0.25 }), 'worktop') : SC.floorMat('marble'), lightM = skin(K.mat('#cfcbc2', { rough: 0.8 }), 'paint'), R = RAIL();
    const mid = (s.y0 + s.y1) / 2, room = SC.roomAt(s.type === 'spiral' ? s.x : (s.x0 + s.x1) / 2, Math.min(s.y0, s.y1) + 0.5, s.type === 'spiral' ? s.z : (s.z0 + s.z1) / 2);
    const step = (x0, z0, x1, z1, top, rise) => { K.box(g, x1 - x0, 0.035, z1 - z0, (x0 + x1) / 2, top - 0.035, (z0 + z1) / 2, dark); K.box(g, x1 - x0 - 0.004, rise + 0.08, z1 - z0 - 0.004, (x0 + x1) / 2, top - rise - 0.115, (z0 + z1) / 2, lightM); SC.solid(x0, top - rise - 0.1, z0, x1, top, z1, { walk: true }); };
    if (s.type === 'u') {
      const e = s.entry, alongX = e === 'w' || e === 'e', D = alongX ? s.x1 - s.x0 : s.z1 - s.z0, W = alongX ? s.z1 - s.z0 : s.x1 - s.x0, A0 = 0.25, A1 = D - 1.15, n = Math.round((s.y1 - s.y0) / 2 / 0.165);
      const X = (a, b) => (e === 'w' ? [s.x0 + a, s.z0 + b] : e === 'e' ? [s.x1 - a, s.z1 - b] : e === 'n' ? [s.x1 - b, s.z0 + a] : [s.x0 + b, s.z1 - a]);
      const rect = (a0, a1, b0, b1) => { const p = X(a0, b0), q = X(a1, b1); return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])]; };
      const depth = (x, z) => (e === 'w' ? x - s.x0 : e === 'e' ? s.x1 - x : e === 'n' ? z - s.z0 : s.z1 - z);
      const rise = (mid - s.y0) / n, go = (A1 - A0) / n;
      for (let i = 0; i < n; i++) { step(...rect(A0 + i * go, A0 + (i + 1) * go, 0.02, W / 2 - 0.05), s.y0 + (i + 1) * rise, rise); step(...rect(A1 - (i + 1) * go, A1 - i * go, W / 2 + 0.05, W - 0.02), mid + (i + 1) * rise, rise); }
      const plat = (r, y) => { K.box(g, r[2] - r[0], 0.16, r[3] - r[1], (r[0] + r[2]) / 2, y - 0.16, (r[1] + r[3]) / 2, dark); SC.addFloor(...r, y); SC.solid(r[0], y - 0.16, r[1], r[2], y, r[3], { walk: true }); };
      plat(rect(A1, D, 0, W), mid); plat(rect(-0.02, A0, W / 2, W), s.y1); plat(rect(-0.02, A0, 0, W / 2), s.y1); if (s.y0 === (P.basement ? P.LEVEL.B : P.LEVEL.G)) { plat(rect(0, D, 0, W), s.y0); } // the lowest flight also lays the floor of the shaft
      // half a step ahead of the nosing line, so that the feet meet each step top in its middle; u = way travelled upwards
      const f1 = rect(A0 - go, A1, 0, W / 2), f2 = rect(A0, A1 + go, W / 2, W), up = (u) => rise / go * (soft(u, go / 2) - soft(u - (A1 - A0), go / 2));
      SC.addRamp({ x0: f1[0], z0: f1[1], x1: f1[2], z1: f1[3], at: (x, z) => s.y0 + up(depth(x, z) - (A0 - go / 2)) }); SC.addRamp({ x0: f2[0], z0: f2[1], x1: f2[2], z1: f2[3], at: (x, z) => mid + up(A1 + go / 2 - depth(x, z)) });
      const at = (a, b, y) => { const p = X(a, b); return [p[0], y, p[1]]; };
      [0.55, 0.8, 1.02].forEach((h) => { K.rod(g, at(A0, W / 2 - 0.04, s.y0 + h), at(A1, W / 2 - 0.04, mid + h), 0.018, R, 7); K.rod(g, at(A1, W / 2 + 0.04, mid + h), at(A0, W / 2 + 0.04, s.y1 + h), 0.018, R, 7); K.rod(g, at(A1, W / 2 - 0.04, mid + h), at(A1, W / 2 + 0.04, mid + h), 0.018, R, 7); });
      for (let i = 0; i <= 3; i++) { const a = A0 + (A1 - A0) * i / 3; K.rod(g, at(a, W / 2 - 0.04, s.y0 + (mid - s.y0) * i / 3), at(a, W / 2 - 0.04, s.y0 + (mid - s.y0) * i / 3 + 1.02), 0.016, R, 6); K.rod(g, at(a, W / 2 + 0.04, s.y1 - (s.y1 - mid) * i / 3), at(a, W / 2 + 0.04, s.y1 - (s.y1 - mid) * i / 3 + 1.02), 0.016, R, 6); }
      K.rod(g, at(A0, 0.07, s.y0 + 0.95), at(A1, 0.07, mid + 0.95), 0.02, R, 7); K.rod(g, at(A1, W - 0.07, mid + 0.95), at(A0, W - 0.07, s.y1 + 0.95), 0.02, R, 7);
      if (s.y1 === P.LEVEL.F) { // upstairs the half over the lower flight is open: a railing along that edge
        const a = 0.17, b1 = W / 2 + 0.03, y = s.y1, q = rect(a - 0.04, a + 0.04, 0, W / 2 + 0.05);
        [0.4, 0.75, 1.1].forEach((h) => K.rod(g, at(a, 0.02, y + h), at(a, b1, y + h), 0.022, R, 8)); [0.06, W / 4, b1 - 0.02].forEach((b) => K.rod(g, at(a, b, y), at(a, b, y + 1.1), 0.022, R, 8));
        SC.solid(q[0], y, q[1], q[2], y + 1.12, q[3]);
      }
      for (let i = 0; i < 4; i++) { const r = rect(A0 + (A1 - A0) * i / 4, A0 + (A1 - A0) * (i + 1) / 4, W / 2 - 0.05, W / 2 + 0.05), y0 = s.y0 + (mid - s.y0) * i / 4; SC.solid(r[0], y0, r[1], r[2], y0 + 1.1, r[3]); const y1 = s.y1 - (s.y1 - mid) * (i + 1) / 4; SC.solid(r[0], y1, r[1], r[2], y1 + 1.3, r[3]); }
    } else if (s.type === 'straight') {
      const H = s.y0 - s.y1, a0 = 0.3, [l0, l1] = s.land, D = s.x1 - s.x0, n = Math.round(H / 0.165), n1 = Math.round(n * (l0 - a0) / (l0 - a0 + D - l1)), n2 = n - n1, r = H / n, yl = s.y0 - n1 * r;
      for (let i = 0; i < n1; i++) step(s.x0 + a0 + (l0 - a0) * i / n1, s.z0, s.x0 + a0 + (l0 - a0) * (i + 1) / n1, s.z1, s.y0 - (i + 1) * r + (i === n1 - 1 ? 0 : 0), r); for (let i = 0; i < n2; i++) step(s.x0 + l1 + (D - l1) * i / n2, s.z0, s.x0 + l1 + (D - l1) * (i + 1) / n2, s.z1, yl - (i + 1) * r, r);
      const plat = (x0, x1, y) => { K.box(g, x1 - x0, 0.16, s.z1 - s.z0, (x0 + x1) / 2, y - 0.16, (s.z0 + s.z1) / 2, dark); SC.addFloor(x0, s.z0, x1, s.z1, y); SC.solid(x0, y - 0.16, s.z0, x1, y, s.z1, { walk: true }); };
      plat(s.x0 - 0.35, s.x0 + a0, s.y0); plat(s.x0 + l0, s.x0 + l1, yl); plat(s.x1 - 0.1, s.x1 + 0.12, s.y1);
      SC.addRamp({ x0: s.x0, z0: s.z0, x1: s.x1, z1: s.z1, at: (x) => { const a = x - s.x0; return a < a0 ? s.y0 : a < l0 ? s.y0 - (a - a0) / (l0 - a0) * (s.y0 - yl) : a < l1 ? yl : yl - (a - l1) / (D - l1) * (yl - s.y1); } });
      const zs = [s.z0 + 0.08, (s.z0 + s.z1) / 2, s.z1 - 0.08], ln = [[a0, s.y0], [l0, yl], [l1, yl], [D, s.y1]];
      zs.forEach((z, q) => { (q === 1 ? [0.5, 0.95] : [0.95]).forEach((h) => { for (let i = 0; i < 3; i++) K.rod(g, [s.x0 + ln[i][0], ln[i][1] + h, z], [s.x0 + ln[i + 1][0], ln[i + 1][1] + h, z], 0.022, R, 8); }); ln.forEach(([a, y]) => { if (q === 1) K.rod(g, [s.x0 + a, y, z], [s.x0 + a, y + 0.95, z], 0.02, R, 7); }); });
      for (let i = 0; i < 6; i++) { const a = D * i / 6, b = D * (i + 1) / 6, y = s.y0 - H * (i + 1) / 6; SC.solid(s.x0 + a, y, zs[1] - 0.05, s.x0 + b, y + 1.35, zs[1] + 0.05); }
    } else {
      const n = 21, H = s.y1 - s.y0, D2 = PI / 180; K.cyl(g, 0.07, H + 1, s.x, s.y0 + (H + 1) / 2, s.z, skin(K.mat('#2b2c2e', { rough: 0.5 }), 'powder'));
      for (let i = 0; i < n; i++) { const a = (s.a0 + s.turn * (i + 0.5) / n) * D2, y = s.y0 + H * (i + 1) / n, o = new THREE.Group(); o.position.set(s.x, y, s.z); o.rotation.y = -a; K.slab(o, [[0.05, -0.05], [s.r, -0.17], [s.r, 0.17], [0.05, 0.05]], 0.045, -0.045, skin(K.mat('#a9713f', { rough: 0.5, tex: 'wood' }), 'ply')); g.add(o); K.rod(g, [s.x + Math.cos(a) * s.r, y, s.z + Math.sin(a) * s.r], [s.x + Math.cos(a) * s.r, y + 0.95, s.z + Math.sin(a) * s.r], 0.011, R, 6); if (i) { const p = (s.a0 + s.turn * (i - 0.5) / n) * D2; K.rod(g, [s.x + Math.cos(p) * s.r, y - H / n + 0.95, s.z + Math.sin(p) * s.r], [s.x + Math.cos(a) * s.r, y + 0.95, s.z + Math.sin(a) * s.r], 0.018, R, 6); } }
      const w = s.turn / n / 2, line = (a) => s.y0 + H / s.turn * (soft(a + w, w) - soft(a + w - s.turn, w)); // height at angle a
      SC.addRamp({ x0: s.x - s.r, z0: s.z - s.r, x1: s.x + s.r, z1: s.z + s.r, at: (x, z, y) => { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz); if (d > s.r + 0.05 || d < 0.05) return null; let a = Math.atan2(dz, dx) / D2 - s.a0; a = ((a % 360) + 360) % 360; if (a > s.turn) { if (y > s.y1 - 0.6 || a <= (s.turn + 360) / 2) return s.y1; a -= 360; } return line(a); } });
      // The outer railing is solid from the end of the entrance to its last post. It stands a little outside the drawn bars, so
      // that nobody is pushed while climbing, and starts just below the steps, so that one can walk under the high ones.
      for (let i = 0, m = 28, from = 40, to = s.turn - w, da = (to - from) / m, rc = s.r + 0.095; i < m; i++) { // thick towards the outside, so that a fast ball does not slip through
        const a = (s.a0 + from + da * (i + 0.5)) * D2, y0 = line(from + da * i) - 0.25, y1 = line(from + da * (i + 1)) + 1.3;
        SC.addSolid({ x: s.x + Math.cos(a) * rc, y: (y0 + y1) / 2, z: s.z + Math.sin(a) * rc, hx: rc * Math.sin(da * D2 / 2) + 0.006, hy: (y1 - y0) / 2, hz: 0.045, c: -Math.sin(a), s: -Math.cos(a) });
      }
      SC.solid(s.x - 0.08, s.y0, s.z - 0.08, s.x + 0.08, s.y1 + 1, s.z + 0.08);
      const h = room && P.byId['F-CIT'].holes[0]; if (h) [[h[0], h[1], h[2], h[1] + 0.05], [h[0], h[3] - 0.05, h[2], h[3]], [h[0], h[1], h[0] + 0.05, h[3]]].forEach((b, i) => { const o = [[0, -0.045], [0, 0.045], [-0.045, 0]][i]; SC.solid(b[0] + o[0], s.y1, b[1] + o[1], b[2] + o[0], s.y1 + 1, b[3] + o[1]); /* clear of the climber */ [0.35, 0.65, 0.98].forEach((y) => K.box(g, b[2] - b[0], 0.035, b[3] - b[1], (b[0] + b[2]) / 2, s.y1 + y, (b[1] + b[3]) / 2, R)); });
    }
    const b = K.bake(g); b.children.forEach((c) => { c.castShadow = false; }); s.group = b; SC.scene.add(b); s.rooms = P.rooms.filter((r) => s.type === 'spiral' ? r.id === 'G-LIB' || r.id === 'F-CIT' : r.kind === 'stairs' && Math.abs(r.x0 - s.x0) < 0.2 && Math.abs(r.z0 - s.z0) < 0.2);
  }

  /* ---------- ground and roofs ---------- */
  function buildOutside() {
    OUT.group = new THREE.Group(); OUT.arch = OUT.group; OUT.props = new THREE.Group(); OUT.group.add(OUT.props); OUT.group.matrixAutoUpdate = false; SC.scene.add(OUT.group); if (P.inside && !P.town) { SC.ground = -0.05; return; } if (P.town) Object.assign(OUT, { x0: -520, x1: 570, z0: -525, z1: 565, h: 120 });
    const M = SC.outMesher, foot = P.rooms.filter((r) => (r.L === 'G' && r.id !== 'G-LABX' && r.id !== 'G-LABO') || r.kind === 'gym').map((r) => [r.x0 - 0.12, r.z0 - 0.12, r.x1 + 0.12, r.z1 + 0.12]);
    foot.push([33, 0.1, 36.9, 7.8], [34, 7.8, 39.2, 15.4]);
    const m = K.mat('#7d9a58', { rough: 1, map: T('grass', 512, 512, (g, W, H) => { g.fillStyle = '#e9efdc'; g.fillRect(0, 0, W, H); speck(g, W, H, 9000, ['rgba(40,60,20,.18)', 'rgba(255,255,230,.25)', 'rgba(90,100,40,.18)'], 2, 31); }) });
    SC.ground = -0.05;
    if (!P.town) subtract([OUT.x0, OUT.z0, OUT.x1, OUT.z1], foot).forEach(([a, b, c, d]) => { M.quad(m, [a, -0.05, b], [c, -0.05, b], [c, -0.05, d], [a, -0.05, d], [0, 1, 0], [[a / 3, b / 3], [c / 3, b / 3], [c / 3, d / 3], [a / 3, d / 3]]); SC.addFloor(a, b, c, d, -0.05); SC.solid(a, -1.2, b, c, -0.05, d, { walk: true }); });
    const roof = K.mat('#8f8d88', { rough: 1, tex: 'speckle' });
    if (P.town) SC.shell.build(M, subtract); else P.rooms.forEach((r) => { // shell.js: the real roofs, the terrace and the undersides
      if (r.away || r.outdoor || (r.L === 'B' && r.kind !== 'gym') || (r.custom && r.kind === 'lab')) return;
      const top = r.y + r.h, above = r.L === 'G' && r.h < 5 ? roomsAt.F.map((q) => [q.x0 - 0.2, q.z0 - 0.2, q.x1 + 0.2, q.z1 + 0.2]) : [], din = P.byId['G-DIN'];
      if (r.L === 'G' && r !== din) above.push([din.x0, din.z0, din.x1, din.z1]);
      subtract([r.x0 - 0.31, r.z0 - 0.31, r.x1 + 0.31, r.z1 + 0.31], above).forEach(([a, b, c, d]) => { M.quad(roof, [a, top + 0.4, b], [c, top + 0.4, b], [c, top + 0.4, d], [a, top + 0.4, d], [0, 1, 0], [[a, b], [c, b], [c, d], [a, d]]); SC.solid(a, top + 0.15, b, c, top + 0.4, d, { walk: true }); });
    });
    if (P.town) outerPanes();
    const shell = M.build(); shell.name = 'facade'; shell.traverse((m) => { m.userData.noCull = true; }); /* a few big flat parts: always drawn */ OUT.group.add(shell);
  }
  /* Seen from outside every window is a dark, closed pane in the plane of the facade, so the rooms behind need not be drawn. It faces outwards only: from
     the room one looks through. One quad per field between two bars; js/mod/glass.js takes it away when the glass breaks (r.openWin: now one can look in). */
  const outer = (SC.outerPanes = { list: [], mesh: null });
  function outerPanes() {
    const pos = [], nor = [], uv = [], ix = []; P.rooms.forEach((r) => (r.windows || []).forEach((w) => { const s = w.side, d = s === 'n' || s === 'w' ? -1 : 1, al = w.alongX, c = (al ? (w.z0 + w.z1) / 2 : (w.x0 + w.x1) / 2) + d * 0.135, a = al ? w.x0 : w.z0, b = al ? w.x1 : w.z1, n = Math.max(1, Math.round((b - a) / 1.45));
      for (let i = 0; i < n; i++) { const u0 = a + (b - a) * i / n, u1 = a + (b - a) * (i + 1) / n, o = pos.length / 3, p = (u, y) => pos.push(al ? u : c, y, al ? c : u), e0 = i ? 0 : 0.03, e1 = i < n - 1 ? 0 : 0.03; p(u0 - e0, w.y0 - 0.03); p(u1 + e1, w.y0 - 0.03); p(u1 + e1, w.y1 + 0.03); p(u0 - e0, w.y1 + 0.03); /* reaches behind the wall, or one sees past its edge from the side */ for (let k = 0; k < 4; k++) nor.push(al ? 0 : d, 0, al ? d : 0); uv.push(0, 0, 1, 0, 1, 1, 0, 1); const flip = al ? d > 0 : d < 0; outer.list.push({ room: r, u: (u0 + u1) / 2, y: (w.y0 + w.y1) / 2, c, al, at: ix.length }); ix.push(...(flip ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2])); } }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); { const pn = []; for (let i = 0; i < uv.length; i += 8) for (let k = 0; k < 4; k++) pn.push((i / 8) * 2 + (uv[i + k * 2] > 0.5 ? 0.9999 : 0.0001), uv[i + k * 2 + 1] > 0.5 ? 0.9999 : 0.0001); g.setAttribute('pane', new THREE.Float32BufferAttribute(pn, 2)); }
    if (P.town) { outer.mesh = new THREE.Mesh(g, SC.shell.glass()); OUT.group.add(outer.mesh); return; }
    outer.mesh = new THREE.Mesh(g, K.mat('#ffffff', { rough: 0.25, map: T('outpane', 128, 128, (q, W, H) => { const l = q.createLinearGradient(0, 0, W, H); l.addColorStop(0, '#5d6f7c'); l.addColorStop(0.5, '#3f4d58'); l.addColorStop(1, '#4d5d69'); q.fillStyle = l; q.fillRect(0, 0, W, H); q.strokeStyle = '#2d2a28'; q.lineWidth = 9; q.strokeRect(0, 0, W, H); }) })); OUT.group.add(outer.mesh);
  }

  /* ---------- which rooms can be seen ---------- */
  const seeThrough = (c) => !c.shut && (c.kind !== 'door' || c.seen || c.ajar || /glass|fire|exit|mesh/.test(c.look)); // shut: a secret door (js/mod/secret.js)
  const within = (c, x, z) => !c.lift && x > c.x0 - 0.06 && x < c.x1 + 0.06 && z > c.z0 - 0.06 && z < c.z1 + 0.06; // in the doorway of a closed door both sides are drawn
  let shown = new Set(); SC.visible = shown;
  SC.updateVisible = function (from, x, z) {
    const seen = new Map([[from, 2]]), q = [[from, 0]]; let guard = 0;
    while (q.length && guard++ < 900) {
      const [r, dep] = q.shift(), lv = seen.get(r);
      for (const c of r.links) {
        if (!seeThrough(c) && !(r === from && within(c, x, z))) continue;
        const o = c.a === r ? c.b : c.a, dx = Math.max(c.x0 - x, 0, x - c.x1), dz = Math.max(c.z0 - z, 0, z - c.z1), d = Math.hypot(dx, dz);
        if (d > 75) continue;
        const tr = c.kind === 'glass' && c.y0 - P.LEVEL[c.L] > 2; // glass strips show the room, not what stands in it
        const v = tr ? 1 : d > (o.kind === 'corridor' || o.h > 5 ? 60 : 30) ? 1 : lv;
        if (from !== OUT && r === OUT && o !== OUT) continue; // out of one window and into another: skip
        if ((seen.get(o) || 0) >= v) continue;
        seen.set(o, v); if (dep < 7) q.push([o, dep + 1]); // also beyond a glass strip: shells only (v stays 1)
      }
      if (r.windows && r.windows.length && !seen.has(OUT)) seen.set(OUT, 1);
    }
    if (from === OUT || from.outdoor) P.rooms.forEach((r) => { if (r.windows && r.windows.length && (!P.town || r.openWin) && !seen.has(r)) seen.set(r, Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1)) < 12 ? 2 : 1); });
    if (from.outdoor) seen.set(OUT, 2);
    P.rooms.concat(OUT).forEach((r) => { const v = seen.get(r) || 0; r.seen = v; if (v > 1 && r.reveal) r.reveal(); });
    SC.seenRooms = seen;
  };
  /* What is in the picture: follow the openings from the player's room and narrow the view at each one. */
  const vp = new THREE.Matrix4(), FULL = [-1, -1, 1, 1];
  function project(poly) { // screen rectangle of a flat opening, cut off at the camera plane
    const e = vp.elements, q = poly.map(([x, y, z]) => [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[3] * x + e[7] * y + e[11] * z + e[15]]), W = 0.02; let x0 = 9, y0 = 9, x1 = -9, y1 = -9, any = false;
    const add = (a) => { any = true; const x = a[0] / a[2], y = a[1] / a[2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
    for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; if (a[2] > W) add(a); if ((a[2] > W) !== (b[2] > W)) { const t = (W - a[2]) / (b[2] - a[2]); add([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, W]); } }
    return any ? [x0, y0, x1, y1] : null;
  }
  const clipTo = (a, b) => { if (!a) return null; const r = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]; return r[2] - r[0] > 1e-4 && r[3] - r[1] > 1e-4 ? r : null; };
  function opening(c, cam) {
    const m = 0.12; if (cam.x > c.x0 - 0.45 && cam.x < c.x1 + 0.45 && cam.z > c.z0 - 0.45 && cam.z < c.z1 + 0.45 && cam.y > c.y0 - 0.5 && cam.y < c.y1 + 0.8) return FULL; // standing in it
    const w = c.x1 - c.x0, dp = c.z1 - c.z0; // a virtual link is either a hole between storeys (seen as its top face) or an upright, thin doorway on one floor
    if (c.virtual && Math.min(w, dp) >= 0.5) return project([[c.x0 - m, c.y1, c.z0 - m], [c.x1 + m, c.y1, c.z0 - m], [c.x1 + m, c.y1, c.z1 + m], [c.x0 - m, c.y1, c.z1 + m]]);
    const x = (c.x0 + c.x1) / 2, z = (c.z0 + c.z1) / 2, a = c.y0 - m, b = c.y1 + m;
    const al = c.virtual ? w > dp : c.alongX, face = (e) => (al ? project([[c.x0 - m, a, e], [c.x1 + m, a, e], [c.x1 + m, b, e], [c.x0 - m, b, e]]) : project([[e, a, c.z0 - m - (c.wider || 0)], [e, a, c.z1 + m], [e, b, c.z1 + m], [e, b, c.z0 - m - (c.wider || 0)]]));
    if (c.virtual) return face(al ? z : x); const p = face(al ? c.z0 : c.x0), q = face(al ? c.z1 : c.x1); // both faces of the wall: from close by the front edge shows when the middle does not
    return !p ? q : !q ? p : [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])];
  }
  // a window in the picture: both faces of the wall, a little wider than the hole
  function paneRect(n) { const m = 0.06, y0 = n.y0 - m, y1 = n.y1 + m, f = (e) => project(n.alongX ? [[n.x0 - m, y0, e], [n.x1 + m, y0, e], [n.x1 + m, y1, e], [n.x0 - m, y1, e]] : [[e, y0, n.z0 - m], [e, y0, n.z1 + m], [e, y1, n.z1 + m], [e, y1, n.z0 - m]]), a = f(n.alongX ? n.z0 : n.x0), b = f(n.alongX ? n.z1 : n.x1); return !a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; }
  SC.updateDrawn = function (from, cam) {
    vp.multiplyMatrices(SC.camera.projectionMatrix, SC.camera.matrixWorldInverse); const pos = SC.camera.position, lev = new Map([[from, 2]]), q = [[from, FULL, 0, null]]; let guard = 0;
    const done = new Map(); // per room the rectangles already followed: a new one is skipped only if a single one of them covers it, not their common box
    const visit = (o, w, v, dep, c, go) => { const l = done.get(o); if (o === from || (l && l.some((r) => r[4] >= v && w[0] >= r[0] - 1e-3 && w[1] >= r[1] - 1e-3 && w[2] <= r[2] + 1e-3 && w[3] <= r[3] + 1e-3))) return; const e = [w[0], w[1], w[2], w[3], v]; if (l) l.push(e); else done.set(o, [e]); lev.set(o, Math.max(lev.get(o) || 0, v)); if (go && dep < 12) q.push([o, w, dep + 1, c]); };
    if (from === OUT || from.outdoor) { visit(OUT, FULL, 2, 0, null, false); P.rooms.forEach((r) => { if (r === from || !r.windows || !r.windows.length || (P.town && !r.openWin)) return; const d = Math.hypot(Math.max(r.x0 - pos.x, 0, pos.x - r.x1), Math.max(r.z0 - pos.z, 0, pos.z - r.z1)); if (d > 70) return; for (const w of r.windows) { if (w.side && !(w.side === 'n' ? pos.z < w.z1 : w.side === 's' ? pos.z > w.z0 : w.side === 'w' ? pos.x < w.x1 : pos.x > w.x0)) continue; const k = clipTo(project(w.alongX ? [[w.x0, w.y0, w.z0], [w.x1, w.y0, w.z0], [w.x1, w.y1, w.z0], [w.x0, w.y1, w.z0]] : [[w.x0, w.y0, w.z0], [w.x0, w.y0, w.z1], [w.x0, w.y1, w.z1], [w.x0, w.y1, w.z0]]), FULL); if (k) { visit(r, k, d < 14 ? 2 : 1, 0, null, false); break; } } }); }
    while (q.length && guard++ < 1500) {
      const [r, w, dep, via] = q.shift();
      for (const c of r.links) {
        if (c === via || !seeThrough(c) && !(r === from && within(c, pos.x, pos.z) && pos.y > c.y0 && pos.y < c.y1 + 0.4)) continue; const o = c.a === r ? c.b : c.a; if (r === OUT && from !== OUT && !from.outdoor) continue;
        const k = clipTo(opening(c, pos), w); if (!k) continue;
        const dx = Math.max(c.x0 - pos.x, 0, pos.x - c.x1), dz = Math.max(c.z0 - pos.z, 0, pos.z - c.z1), d = Math.hypot(dx, dz), tr = c.kind === 'glass' && c.y0 - P.LEVEL[c.L] > 2, tiny = (k[2] - k[0]) * (k[3] - k[1]) < 0.0012;
        const v = tr || (tiny && d > 8) || d > (o.kind === 'corridor' || o.h > 5 ? 60 : 30) ? 1 : lev.get(r); visit(o, c.virtual && Math.min(c.x1 - c.x0, c.z1 - c.z0) < 0.5 ? w : k, v, dep, c, true); // beyond a glass strip too: shells only. The openings inside the fab lab are only roughly in the plan: no narrowing there
      }
      if (r.windows && r !== OUT) for (const n of r.windows) { const k = clipTo(paneRect(n), w); if (k) visit(OUT, k, 1, dep, null, false); } // cull.js draws of the outside only what these windows show
    }
    // the openings of the fab lab are not all in the plan: everything that shows there may show the outside too
    const sky = done.get(OUT); if (sky && from !== OUT) for (const r of P.rooms) if (r.custom && r.kind === 'lab' && lev.has(r)) { if (r === from) sky.push([-1, -1, 1, 1, 1]); else sky.push(...(done.get(r) || [])); }
    // a room whose walls are also the walls of its neighbours (r.shellWith) keeps its shell as long as one of them is drawn
    for (const r of P.rooms) if (r.shellWith && !lev.has(r) && r.shellWith.some((o) => lev.has(o))) lev.set(r, 1);
    P.rooms.concat(OUT).forEach((r) => { const v = r === OUT && P.inside && !P.town ? 0 : lev.get(r) || 0; r.draw = v; r.rects = r === from ? null : done.get(r) || null; if (!r.group) return; r.group.visible = v > 0; r.props.visible = v > 1 || r === OUT; });
    P.cuts.forEach((c) => { if (c.group) c.group.visible = !!(c.a.draw || c.b.draw); });
    trims.forEach((t) => { t.g.visible = t.rooms.some((r) => r.draw); });
    P.stairs.forEach((s) => { if (s.group) s.group.visible = s.rooms.some((r) => r.draw); });
  };

  SC.buildWorld = function () {
    SC.outMesher = new Mesher();
    bakeOutside();
    P.rooms.forEach(buildRoom);
    buildCuts(); P.cuts.forEach((c) => { if (c.kind === 'gap' && c.a === P.byId['F-CW'] && c.b === P.byId['F-CS']) c.wider = 0.9; }); /* past the cut-off corner of the reading room (its notch) one looks round the corner */ linkLevels(); P.stairs.forEach(buildStair); buildOutside();
    P.rooms.forEach(bakeRoom);
  };
})();
