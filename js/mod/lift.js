/* The passenger lift at the east end of the corridors G-EW and F-EW: shaft, landings, a moving cabin that carries the player and
   loose things, and the narrow steel cabinet beside it.
   How it moves: walls of the shaft are still colliders over the full height; only the cabin floor, ceiling and button panel move. Every
   frame the player and all loose things in the cabin are shifted by the same amount as the floor, so physics in the cabin stays calm. */
(function () {
  const SC = window.SC, K = SC.K, P = SC.plan, PI = Math.PI, clamp = SC.clamp;
  // World positions: X0 = front of the steel frame, CX = front of the cabin, ZC = middle of the door. Clear door 0.86 x 1.93 m.
  const X0 = 64.7, CX = 65.02, ZC = -4.37, HW = 0.43, DH = 1.93, FLOOR = [0, 3.6], HALF = 1.8, SHAFT0 = -0.3, SHAFT1 = 6.2;
  const N = -0.83, S = 0.87, BACK = 1.44, TOP = 2.2; // inside of the cabin, measured from (CX, ZC)
  const smooth = (k) => k * k * (3 - 2 * k), soft = (k) => k * k * k * (k * (6 * k - 15) + 10);

  /* ---------- materials ---------- */
  // The cabin has its own light value, so it can flicker without baking the light of the rooms again.
  const CAB = { value: new THREE.Color(1.05, 1.04, 1) }, owned = new Map();
  function ownLight(m, key, uni, glsl) {
    const c = m.clone(), sf = m.userData.surf != null; c.userData = sf ? { sc: true, surf: m.userData.surf } : { sc: true };
    c.onBeforeCompile = (s) => {
      if (sf) { m.onBeforeCompile(s); s.fragmentShader = s.fragmentShader.replace('* scLight()', '* ' + glsl[1]); } // keep the surface pattern
      s.uniforms.uLift = uni; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform ' + glsl[0] + ' uLift;')
        .replace(/vec3 outgoingLight = ([^;]*?)\s*\+\s*totalEmissiveRadiance;/, 'vec3 outgoingLight = ($1) * ' + glsl[1] + ' + totalEmissiveRadiance;');
    };
    c.customProgramCacheKey = () => (sf ? key + '-sf' + SC.ruinKey(m) : key); return c;
  }
  const own = (m) => { if (m.isMeshBasicMaterial) return m; let c = owned.get(m); if (!c) { c = ownLight(m, 'liftcab', CAB, ['vec3', 'uLift']); owned.set(m, c); owned.set(c, c); } return c; };
  const ownAll = (g) => { g.traverse((m) => { if (m.isMesh) m.material = own(m.material); }); return g; };

  const grain = (g, W, H, n, a) => { const r = SC.rng(n); for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(20,16,10,${a})`; g.fillRect(r() * W, r() * H, 20 + r() * 120, 1); } };
  const wave = (g, W, y, amp, th, c, seed) => { g.strokeStyle = c; g.lineWidth = th; g.beginPath(); for (let x = -4; x <= W + 4; x += 8) { const p = y + Math.sin(x / W * 5 + seed) * amp + Math.sin(x / W * 13 + seed * 2) * amp * 0.35; if (x < 0) g.moveTo(x, p); else g.lineTo(x, p); } g.stroke(); };
  // Brushed steel with the wavy reflections of the ceiling lamps in the upper part, as in the photos
  function steelTex(key, stops, waves) {
    return K.canvasTex('lift:' + key, 256, 512, (g, W, H) => {
      const l = g.createLinearGradient(0, 0, 0, H); stops.forEach(([p, c]) => l.addColorStop(p, c)); g.fillStyle = l; g.fillRect(0, 0, W, H);
      g.filter = 'blur(3px)'; waves.forEach(([y, a, t, c], i) => wave(g, W, y * H, a, t, c, i * 1.7 + key.length)); g.filter = 'none'; grain(g, W, H, 900, 0.035);
    });
  }
  const steel = (key, stops, waves) => K.mat('#ffffff', { map: steelTex(key, stops, waves), rough: 0.38, metal: 0.3 }); // the picture has its own streaks, a grain across them looks hatched
  const M = {
    leaf: () => steel('leaf', [[0, '#7d7a75'], [0.06, '#b9b8b4'], [0.12, '#77746e'], [0.2, '#8c8983'], [0.34, '#716c64'], [0.6, '#6a645b'], [0.85, '#5d564b'], [1, '#6b6458']], [[0.07, 5, 13, 'rgba(255,255,255,.6)'], [0.125, 4, 5, 'rgba(255,255,255,.4)'], [0.165, 5, 8, 'rgba(30,28,24,.35)'], [0.2, 3, 4, 'rgba(255,255,255,.28)']]),
    frame: () => steel('frame', [[0, '#a5a39e'], [0.1, '#c8c7c3'], [0.2, '#8b8882'], [0.5, '#7d7870'], [1, '#6f695f']], [[0.1, 4, 12, 'rgba(255,255,255,.45)'], [0.17, 4, 6, 'rgba(40,36,32,.3)']]),
    wall: () => K.mat('#ffffff', { map: K.canvasTex('lift:wall', 512, 512, (g, W, H) => { const l = g.createLinearGradient(0, 0, 0, H); [[0, '#aeaca7'], [0.1, '#cfceca'], [0.35, '#9a9791'], [0.8, '#827d75'], [1, '#6b665d']].forEach(([p, c]) => l.addColorStop(p, c)); g.fillStyle = l; g.fillRect(0, 0, W, H); g.filter = 'blur(4px)'; wave(g, W, H * 0.1, 5, 12, 'rgba(255,255,255,.4)', 1); wave(g, W, H * 0.2, 5, 7, 'rgba(255,255,255,.2)', 3); g.filter = 'none'; grain(g, W, H, 1200, 0.04); [0.333, 0.667].forEach((p) => { g.fillStyle = 'rgba(30,28,26,.55)'; g.fillRect(p * W, 0, 2, H); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(p * W + 2, 0, 2, H); }); }), rough: 0.36, metal: 0.3 }),
    dark: () => K.mat('#26251f', { rough: 0.6 }), bar: () => K.mat('#c9cbca', { rough: 0.22, metal: 0.75 }), plate: () => K.mat('#a3a19c', { rough: 0.35, metal: 0.5 }),
  };

  /* ---------- the blue number: one picture for all displays ---------- */
  const GLYPH = { 0: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], 1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'], u: ['00100', '01110', '11111'], d: ['11111', '01110', '00100'] };
  const shown = { key: '', cv: null, tex: null, mat: null };
  function display(text, arrow) {
    const key = text + arrow; if (key === shown.key) return; shown.key = key;
    if (!shown.cv) { shown.cv = document.createElement('canvas'); shown.cv.width = 84; shown.cv.height = 144; shown.tex = new THREE.CanvasTexture(shown.cv); shown.tex.encoding = THREE.sRGBEncoding; shown.mat = new THREE.MeshBasicMaterial({ map: shown.tex }); }
    const g = shown.cv.getContext('2d'), dots = (rows, y0) => rows.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === '1') { g.beginPath(); g.arc(18 + i * 12, y0 + j * 12, 4.8, 0, 7); g.fill(); } });
    g.fillStyle = '#05060d'; g.fillRect(0, 0, 84, 144); g.fillStyle = '#4a5cff'; if (arrow) dots(GLYPH[arrow], 14); if (GLYPH[text]) dots(GLYPH[text], 60); else if (text) { g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 42, 98); }
    shown.tex.needsUpdate = true;
  }
  const flat = new THREE.PlaneGeometry(1, 1);
  function screen(g, w, h, x, y, z, ry) { const m = new THREE.Mesh(flat, shown.mat); m.position.set(x, y, z); m.scale.set(w, h, 1); m.rotation.y = ry; g.add(m); return m; }
  const glowRing = () => new THREE.MeshBasicMaterial({ color: 0x5a78ff });
  let ringMat; const ring = (g, r, x, y, z, ry) => { const m = new THREE.Mesh(K.geo('liftring', () => new THREE.TorusGeometry(1, 0.13, 6, 20)), (ringMat = ringMat || glowRing())); m.scale.setScalar(r); m.position.set(x, y, z); m.rotation.y = ry; m.visible = false; g.add(m); return m; };

  /* ---------- buttons in the cabin: position on the panel, u to the right, v = height above the floor ---------- */
  const BTN = [['1', 0, 1.42], ['0', 0, 1.33], ['half', 0, 1.24], ['open', -0.05, 1.13], ['close', 0.05, 1.13], ['bell', -0.05, 1.03], ['music', 0.05, 1.03]].map(([id, u, v]) => ({ id, u, v }));
  const LABEL = { 1: 'E: first floor', 0: 'E: ground floor', half: 'E: floor -\u00bd', open: 'E: open the doors', close: 'E: close the doors', bell: 'E: alarm bell', music: 'E: lift music on or off' };
  const PU = 0.38, PV0 = 0.94, PH = 0.74, PW = 0.22; // panel centre from the cabin front, bottom, height, width
  function icon(g, id, x, y, r) {
    g.save(); g.translate(x, y); g.fillStyle = '#e8e8e6'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = '#4c4a46'; g.lineWidth = 3; g.stroke(); g.fillStyle = g.strokeStyle = id === 'bell' ? '#b32222' : '#1d1d1f'; g.lineWidth = 3;
    const tri = (a, b) => { g.beginPath(); g.moveTo(a, 0); g.lineTo(b, -8); g.lineTo(b, 8); g.fill(); };
    if (id === '0' || id === '1' || id === 'half') { g.font = `bold ${id === 'half' ? 21 : 27}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(id === 'half' ? '-\u00bd' : id, 0, 2); }
    else if (id === 'open') { tri(-15, -4); tri(15, 4); g.fillRect(-1.5, -10, 3, 20); } else if (id === 'close') { tri(-3, -14); tri(3, 14); g.fillRect(-1.5, -10, 3, 20); }
    else if (id === 'bell') { g.beginPath(); g.arc(0, -2, 8, PI, 0); g.lineTo(11, 8); g.lineTo(-11, 8); g.fill(); g.beginPath(); g.arc(0, 11, 3, 0, 7); g.fill(); }
    else { g.beginPath(); g.arc(-6, 8, 4.5, 0, 7); g.arc(8, 5, 4.5, 0, 7); g.fill(); g.beginPath(); g.moveTo(-2.5, 8); g.lineTo(-2.5, -9); g.lineTo(11.5, -12); g.lineTo(11.5, 5); g.stroke(); }
    g.restore();
  }

  /* ---------- state ---------- */
  const st = { state: 'idle', cur: 0, base: 0, y: 0, p: 0, k: 0, half: false, hold: 0, wait: 0, tries: 0, mv: null, wob: 0, wv: 0, light: 1, dim: 1, music: true, t: 0, air: false, beat: 0, note: 0, jumps: 0, flash: 0, tremor: 0 };
  const queue = new Set(), land = [], cuts = [], rooms = [], movers = [], cab = {}; let pl, frontSolid = null, lastStep = -1, alarm = 0;
  const at = () => [CX + 0.7, st.y + 1.2, ZC];
  const see = () => { if (pl.room) SC.updateVisible(pl.room, pl.pos.x, pl.pos.z); };
  const inside = () => pl.pos.x > CX - 0.02 && pl.pos.x < CX + 1.6 && Math.abs(pl.pos.z - ZC) < 1 && Math.abs(pl.pos.y - st.y) < 1.3;
  const inCab = (x, y, z) => x > CX - 0.02 && x < CX + BACK + 0.1 && z > ZC + N - 0.1 && z < ZC + S + 0.1 && y > st.y - 0.25 && y < st.y + TOP + 0.1;

  /* ---------- playing with friends ----------
     The host's lift is the real one. 'lift' is its state (only the host changes it), 'liftreq' the button a friend pressed. A guest's
     own cabin follows the host's, and it is his own cabin that carries him. Alone or as host, `lead()` is true. */
  const STATES = ['idle', 'opening', 'open', 'closing', 'moving', 'half'];
  const lead = () => !(SC.net && SC.net.state === 'guest');
  const q4 = (x) => Math.round(Math.floor(x * 4) * 25) / 100;
  let got = null, req = [0, '']; // last state from the host, last button of a friend
  const stateNow = () => [STATES.indexOf(st.state), st.cur, st.to || 0, st.half ? 1 : 0, (queue.has(0) ? 1 : 0) + (queue.has(1) ? 2 : 0), q4(st.p), st.mv ? q4(st.mv.t) : 0, st.mv ? st.mv.a : 0, st.mv ? st.mv.b : 0, st.legs && st.legs.length ? 1 : 0, st.state === 'half' ? q4(st.ht) : 0];
  const cargoNow = () => parked(CX + 0.75, ZC, 1, (o, f) => inCab(f.x, st.y + 0.1, f.z));
  function follow(v) {
    const int = (x, n) => Number.isInteger(x) && x >= 0 && x < n, lvl = (x) => x === 0 || x === HALF || x === FLOOR[1], num = (x) => typeof x === 'number' && x >= 0 && x <= 10;
    if (!Array.isArray(v) || v.length !== 11 || !int(v[0], 6) || !int(v[1], 2) || !int(v[2], 2) || !int(v[3], 2) || !int(v[4], 4) || !num(v[5]) || v[5] > 1 || !num(v[6]) || !lvl(v[7]) || !lvl(v[8]) || !int(v[9], 2) || !num(v[10])) return false;
    const s = STATES[v[0]], was = st.state, moving = (x) => x === 'moving' || x === 'half';
    if (st.k > 0 && (v[1] !== st.cur || (moving(s) && !moving(was)))) doors(0, true);
    st.cur = v[1]; st.to = v[2]; st.half = !!v[3]; queue.clear(); if (v[4] & 1) queue.add(0); if (v[4] & 2) queue.add(1); st.legs = v[9] ? [FLOOR[st.to]] : [];
    if (moving(s) && !moving(was)) { st.from = 1 - st.to; st.cargo = cargoNow(); st.p = 0; }
    if (moving(was) && !moving(s)) st.carry = true;
    if (was === 'half' && s !== 'half') { light(1); cab.wall.forEach((w) => { w.visible = false; }); st.p = 0; doors(0, false); }
    if (s === 'moving') {
      const T = Math.abs(v[8] - v[7]) > 2 ? 4.2 : 2.6;
      if (was !== 'moving' || !st.mv || st.mv.a !== v[7] || st.mv.b !== v[8]) { st.mv = { a: v[7], b: v[8], T, t: v[6] }; SC.sound('lift', { at: at(), vol: 0.35, len: T - v[6] }); } else if (Math.abs(st.mv.t - v[6]) > 0.4) st.mv.t = v[6];
    } else if (s === 'half') {
      st.mv = null; st.base = HALF; if (was !== 'half' || Math.abs(st.ht - v[10]) > 0.4) st.ht = v[10]; if (was !== 'half') SC.sound('drum', { at: at(), vol: 0.5 });
    } else {
      st.mv = null; st.base = FLOOR[st.cur];
      const p = s === 'idle' ? 0 : s === 'open' ? 1 : s === was && Math.abs(st.p - v[5]) < 0.4 ? st.p : v[5]; st.p = p; doors(smooth(p), true);
      if (s !== was) { if (s === 'opening') { SC.sound('ding', { at: at(), vol: 0.5 }); SC.sound('swish', { at: at(), vol: 0.25 }); } else if (s === 'closing') SC.sound('swish', { at: at(), vol: 0.25 }); }
    }
    st.state = s; return true;
  }
  const ask = (what) => { req = [1 + Math.floor(Math.random() * 1e9), what]; };
  function share() {
    const F = SC.friends; if (!F || !F.sync) return;
    F.sync('lift', () => (lead() ? stateNow() : got || (got = stateNow())), (v, from, reset) => {
      const p = SC.net.players.get(from); if (!reset && !(SC.net.state === 'guest' && p && p.host)) return false; // nobody but the host moves it
      if (!follow(v)) return false; got = v; return true;
    });
    F.sync('liftreq', () => req, (v, from, reset) => {
      if (!Array.isArray(v) || v.length !== 2 || !Number.isInteger(v[0]) || !['', 'c0', 'c1', '0', '1', 'half', 'open', 'close'].includes(v[1])) return false;
      req = v; if (!reset && SC.net.state === 'host' && v[1]) { if (v[1][0] === 'c') call(+v[1][1]); else press(v[1]); }
      return true;
    });
    // a friend in the cabin stands on the cabin that is here
    F.poses.push((p) => (inCab(p.pos.x, st.y, p.pos.z) && Math.abs(p.pos.y - st.y) < 0.7 ? { y: p.pos.y - st.y > 0.3 ? p.pos.y : st.y, stand: true } : null));
  }
  // nobody may stay between the doors while the cabin is away or moving: the host does not know of it at once
  function clearDoorway() {
    const p = pl.pos; if (p.x < X0 + 0.02 || p.x > CX + 0.28 || Math.abs(p.z - ZC) > HW + 0.1 || (st.state !== 'moving' && st.state !== 'half' && !(st.state === 'idle' && st.k === 0 && p.x > X0 + 0.14 && p.x < CX))) return;
    if (Math.abs(p.y - st.y) < 1) p.x = CX + 0.36; else p.x = X0 - 0.32;
  }

  // k: 0 closed, 1 open. The landing doors move only when `withLanding`.
  function doors(k, withLanding) {
    st.k = k; const s = k * HW, w = HW / 2 + 0.01; cab.leaves.forEach((l) => { l[0].position.z = -w - s; l[1].position.z = w + s; });
    const shut = k < 0.6; if (shut && !frontSolid) frontSolid = SC.solid(CX, SHAFT0, ZC - HW, CX + 0.04, SHAFT1, ZC + HW); else if (!shut && frontSolid && withLanding) { SC.delSolid(frontSolid); frontSolid = null; }
    if (withLanding) { const f = land[st.cur], c = cuts[st.cur], a = k > 0.005; f.leaves[0].position.z = -w - s; f.leaves[1].position.z = w + s; if (f.shut !== shut) { f.shut = shut; f.setBoxes(f.frameBoxes.concat(shut ? [f.doorBox] : [])); } if (c.ajar !== a) { c.ajar = a; see(); } }
  }
  // Somebody or something between the doors?
  function blocked() {
    const p = pl.pos; if (p.x > X0 - 0.13 && p.x < CX + 0.27 && Math.abs(p.z - ZC) < HW + 0.1 && Math.abs(p.y - st.y) < 1) return true;
    if (SC.net && SC.net.players) for (const q of SC.net.players.values()) if (q.pos.x > X0 - 0.2 && q.pos.x < CX + 0.3 && Math.abs(q.pos.z - ZC) < HW + 0.2 && Math.abs(q.pos.y - st.y) < 1) return true;
    let hit = false; SC.looseThings.forEach((r) => {
      if (hit || r.gone || Math.abs(r.x - CX) > 2.5 || Math.abs(r.z - ZC) > 2.5) return; let a, b;
      if (r.b) { r.b.computeAABB(); a = r.b.aabb.lowerBound; b = r.b.aabb.upperBound; } else { const e = Math.min(r.size.w, r.size.d) / 2; a = { x: r.x - e, y: r.y, z: r.z - e }; b = { x: r.x + e, y: r.y + r.size.h, z: r.z + e }; }
      if (b.x > X0 + 0.09 && a.x < CX + 0.05 && b.z > ZC - HW && a.z < ZC + HW && b.y > st.y - 0.05 && a.y < st.y + DH) hit = true;
    }); return hit || parked(X0 + 0.2, ZC, 0.5, (o) => { const ex = Math.abs(o.c) * o.hx + Math.abs(o.s) * o.hz, ez = Math.abs(o.s) * o.hx + Math.abs(o.c) * o.hz; return o.x + ex > X0 + 0.09 && o.x - ex < CX + 0.05 && Math.abs(o.z - ZC) < HW + ez; }).size > 0;
  }
  // Fixtures of other modules that stand in the cabin or in the door, for example a parked scooter
  const mine = (f) => f === cab.panel || land.indexOf(f) >= 0;
  function parked(x, z, r, test) { const out = new Set(); SC.near(x, z, r, (o) => { const f = o.ref; if (f && f.kind === 'fixture' && !f.isDoor && !mine(f) && Math.abs(o.y - o.hy - st.y) < 1.2 && test(o, f)) out.add(f); }); return out; }
  function open() { if (st.state === 'moving' || st.state === 'half') return; queue.delete(st.cur); if (st.state === 'open') { st.hold = 5; return; } if (st.state === 'opening') return; if (st.state !== 'closing') SC.sound('ding', { at: at(), vol: 0.5 }); SC.sound('swish', { at: at(), vol: 0.25 }); st.state = 'opening'; }
  function call(l) {
    if (!lead()) { ask('c' + l); return; }
    if (l === st.cur && st.state !== 'moving' && st.state !== 'half') { open(); return; }
    queue.add(l); if (st.state === 'open') st.hold = Math.min(st.hold, 0.7);
  }
  function go(to) {
    const via = st.half; st.half = false; st.state = 'moving'; st.from = st.cur; st.to = to; st.cargo = parked(CX + 0.75, ZC, 1, (o, f) => inCab(f.x, st.y + 0.1, f.z)); st.legs = via ? [HALF, FLOOR[to]] : [FLOOR[to]]; leg();
  }
  function leg() { const b = st.legs.shift(), T = Math.abs(b - st.base) > 2 ? 4.2 : 2.6; st.mv = { a: st.base, b, T, t: 0 }; st.state = 'moving'; SC.sound('lift', { at: at(), vol: 0.35, len: T }); }
  const JOKES = ['Alarm! A voice says: "We are at lunch. Try the stairs."', 'Alarm! Nobody comes, but it sounds great.', 'A voice says: "Have you tried pressing another button?"'];
  function press(id) {
    SC.sound('click', { at: at(), vol: 0.4 }); st.flash = 0.35; st.flashId = id;
    if (!lead() && ['0', '1', 'half', 'open', 'close'].includes(id)) { ask(id); return; }
    if (id === '0' || id === '1') call(+id);
    else if (id === 'half') { if (st.state === 'moving' || st.state === 'half') { SC.sound('buzzer', { at: at(), vol: 0.2 }); return; } st.half = true; queue.add(1 - st.cur); if (st.state === 'open') st.hold = Math.min(st.hold, 0.7); }
    else if (id === 'open') { if (st.state === 'moving' || st.state === 'half') SC.sound('buzzer', { at: at(), vol: 0.2 }); else open(); }
    else if (id === 'close') { if (st.state === 'open') { st.hold = 0; st.tries = 0; } }
    else if (id === 'bell') { for (let i = 0; i < 3; i++) SC.after(0.01 + i * 0.45, () => SC.sound('bell', { at: at(), vol: 0.5 })); SC.say(JOKES[alarm++ % JOKES.length]); }
    else if (id === 'music') { st.music = !st.music; SC.say(st.music ? 'Lift music on' : 'Lift music off'); }
  }

  /* ---------- moving everything that is in the cabin ---------- */
  function shift(dy, there) {
    st.y += dy; cab.obj.position.y = st.y; cab.panel.y = st.y; movers.forEach((o) => { o.y += dy; if (o.b) { o.b.position.y += dy; o.b.aabbNeedsUpdate = true; } });
    if (there) { pl.pos.y += dy; if (pl.seat) { pl.seat.y += dy; pl.eyeY = pl.seat.y; SC.camera.position.y += dy; if (pl.back) pl.back.y += dy; } }
    const room = rooms[st.y > 2.4 ? 1 : 0];
    if (st.state === 'moving' || st.state === 'half' || st.carry) st.cargo.forEach((f) => { f.y += dy; if (f.obj) { f.obj.position.y += dy; if (f.obj.parent === rooms[0].props || f.obj.parent === rooms[1].props) { if (f.obj.parent !== room.props) room.props.add(f.obj); } } if (rooms.indexOf(f.room) >= 0) f.room = room; (f.cols || []).forEach((o) => { o.y += dy; if (o.b) { o.b.position.y += dy; o.b.aabbNeedsUpdate = true; } }); });
    st.carry = false;
    const live = SC.net && (SC.net.state === 'guest' || SC.net.state === 'host'); // with friends each thing is moved by one computer only
    SC.looseThings.forEach((r) => { if (r.gone) return; const held = r === SC.held; if (held ? !there : !inCab(r.x, r.y, r.z) || (live && (r.follow || (!lead() && r.owner !== SC.net.me)))) return; r.y += dy; if (r.obj) r.obj.position.y += dy; if (r.b) { r.b.position.y += dy; r.b.aabbNeedsUpdate = true; } if (!held && st.state === 'moving') r.room = room; });
  }
  function light(v) { st.light = v; CAB.value.setRGB(1.05 * v, 1.04 * v, v); cab.lamp.emissiveIntensity = 0.95 * v; const d = v > 0.7 ? 1 : 0.3; if (d !== st.dim) { st.dim = d; rooms.forEach((r) => { r.dim = d; SC.relight(r); }); } }

  // An invented little bossa nova, MIDI numbers, 0 = pause. Every entry lasts an eighth.
  const TUNE = [76, 0, 74, 72, 0, 71, 72, 0, 67, 0, 0, 69, 0, 72, 0, 0, 74, 0, 72, 69, 0, 68, 69, 0, 65, 0, 0, 67, 0, 71, 0, 0], BASS = [48, 0, 0, 55, 0, 0, 52, 0, 45, 0, 0, 52, 0, 0, 48, 0, 50, 0, 0, 57, 0, 0, 53, 0, 43, 0, 0, 50, 0, 0, 47, 0], hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

  function run(dt) {
    lastStep = SC.time; st.t += dt; const there = inside(), near = there || Math.hypot(pl.pos.x - CX, pl.pos.z - ZC) < 45;
    if (!near && st.state === 'idle' && !queue.size && Math.abs(st.wob) < 1e-4 && Math.abs(st.base - st.y) < 1e-3) return;
    const me = lead(); if (!me) clearDoorway();
    // the doors
    if (st.state === 'opening') { st.p = Math.min(1, st.p + dt / 1.1); doors(smooth(st.p), true); if (st.p >= 1 && me) { st.state = 'open'; st.hold = queue.size ? 2 : 5; } }
    else if (st.state === 'open' && me) { st.hold -= dt; if (st.hold <= 0) { if (blocked()) { st.hold = 1; if (++st.tries === 2) SC.say('The doors cannot close, something is in the way.'); } else { st.state = 'closing'; SC.sound('swish', { at: at(), vol: 0.25 }); } } }
    else if (st.state === 'closing') { if (me && blocked()) { st.state = 'opening'; st.tries++; SC.sound('beep', { at: at(), vol: 0.3 }); } else { st.p = Math.max(0, st.p - dt / 1.3); doors(smooth(st.p), true); if (st.p <= 0 && me) { st.state = 'idle'; st.wait = 0.4; st.tries = 0; SC.sound('metal', { at: at(), vol: 0.12 }); } } }
    else if (st.state === 'idle' && me) { st.wait -= dt; if (st.wait <= 0 && queue.size) { if (queue.has(1 - st.cur)) go(1 - st.cur); else open(); } }
    let v = 0;
    if (st.state === 'moving') {
      const m = st.mv, was = st.base; m.t = Math.min(m.T, m.t + dt); st.base = m.a + (m.b - m.a) * soft(m.t / m.T); v = (st.base - was) / dt;
      if (m.t >= m.T && me) { if (st.legs.length) { st.state = 'half'; st.ht = 0; st.wv -= 0.3; SC.sound('drum', { at: at(), vol: 0.5 }); } else { st.cur = st.to; queue.delete(st.cur); st.mv = null; st.state = 'idle'; st.wait = 9; open(); } }
    } else if (st.state === 'half') { // floor -1/2: the light fails, the doors open a little, there is only a brick wall
      const a = st.ht, b = (st.ht += dt); if (b < 3.6) light(b < 0.25 ? 0.2 : (Math.sin(b * 23) > 0.55 ? 0.6 : 0.24)); else if (a < 3.6) { light(1); st.wv += 0.12; SC.sound('switch', { at: at(), vol: 0.4 }); }
      if (a < 0.5 && b >= 0.5) { SC.sound('ding', { at: at(), vol: 0.3 }); cab.wall.forEach((w) => { w.visible = true; }); if (there) SC.say('Floor -\u00bd. Mind your head.'); } if (Math.floor(a * 3) !== Math.floor(b * 3) && b < 3.4) { st.wv += (Math.floor(b * 3) % 2 ? 1 : -1) * 0.13; SC.sound('metal', { at: at(), vol: 0.15 }); }
      doors(0.72 * smooth(clamp((b - 0.6) / 0.8, 0, 1)) * (1 - smooth(clamp((b - 2.7) / 0.8, 0, 1))), false); if (b >= 4) { cab.wall.forEach((w) => { w.visible = false; }); doors(0, false); if (me) leg(); }
    }
    // jumping makes the cabin wobble, moving makes it tremble
    if (there && !pl.seat) {
      if (pl.pos.y > st.y + 0.42) { pl.pos.y = st.y + 0.42; if (pl.vy > 0.5) { SC.sound('knock', { at: at(), vol: 0.4 }); st.wv += 0.1; } pl.vy = Math.min(0, pl.vy); }
      if (st.air !== !pl.ground) { st.air = !pl.ground; if (st.air) { if (pl.vy > 1) st.wv -= 0.1; } else { st.wv -= 0.26; st.jumps++; SC.sound('metal', { at: at(), vol: 0.2 }); if (st.jumps === 5) SC.say('The lift creaks: please do not bounce.'); } }
    } else { st.air = false; st.jumps = 0; }
    st.wv += (-250 * st.wob - 4.2 * st.wv) * dt; st.wob = clamp(st.wob + st.wv * dt, -0.03, 0.03); if (Math.abs(st.wob) < 2e-5 && Math.abs(st.wv) < 1e-3) st.wob = st.wv = 0;
    const calm = SC.reduced ? 0.15 : 1; st.tremor = (Math.sin(st.t * 47) * 0.0006 + Math.sin(st.t * 31) * 0.0006) * Math.min(1, Math.abs(v)) * calm; const dy = st.base + st.wob * calm + st.tremor - st.y; if (Math.abs(dy) > 1e-6) shift(dy, there);
    cab.obj.rotation.x = SC.reduced ? 0 : st.wob * 0.25;
    // what is shown
    const seen = rooms[0].seen || rooms[1].seen; cab.obj.visible = !!seen; if (seen) { cab.mirror.visible = pl.room === rooms[0] || pl.room === rooms[1] || pl.pos.x > 54; cab.mirror.userData.holes.forEach((h) => { h.visible = cab.mirror.visible; }); cab.stub.visible = st.k > 0 && st.state !== 'half'; }
    display(st.state === 'half' ? '-\u00bd' : st.base > HALF ? '1' : '0', st.state === 'moving' ? (st.mv && st.mv.b > st.mv.a ? 'u' : 'd') : '');
    st.flash -= dt; if (seen) BTN.forEach((b) => { const on = (b.id === '0' && queue.has(0)) || (b.id === '1' && queue.has(1)) || (b.id === 'half' && st.half) || (b.id === 'music' && st.music) || (st.flash > 0 && st.flashId === b.id); if (b.ring.visible !== on) b.ring.visible = on; }); land.forEach((f, l) => { f.ring.visible = queue.has(l) || (l === st.cur && st.state === 'opening'); });
    if (there && st.music) { st.beat -= dt; if (st.beat <= 0) { st.beat += 0.235; if (st.beat < 0) st.beat = 0.235; const slow = st.state === 'half' ? 0.8 : 1, i = st.note++ % 32, a = TUNE[i], b = BASS[i]; if (a) SC.sound('note', { at: at(), vol: 0.11, f: hz(a) * slow, len: 0.32 }); if (b) SC.sound('note', { at: at(), vol: 0.09, f: hz(b) * slow, len: 0.4 }); } }
  }

  /* ---------- building ---------- */
  function leaf(seam, w, h, th) { const g = new THREE.Group(); K.box(g, th, h, w, 0, 0, 0, M.leaf()); if (seam) { K.box(g, 0.004, h, seam === 2 ? 0.01 : 0.03, th / 2 + 0.003, 0, w / 2, M.dark()); K.box(g, 0.002, h, 0.007, -th / 2 - 0.001, 0, w / 2 - 0.0125, M.dark()); } return K.bake(g); }
  function landing(l) {
    const room = P.byId[l ? 'F-EW' : 'G-EW'], y = FLOOR[l], g = new THREE.Group(), fr = M.frame(), dk = M.dark(), pl8 = M.plate(), L = -PI / 2;
    // frame, sill, lining towards the cabin
    K.box(g, 0.1, DH, 0.1, X0 + 0.05, y, -4.85, fr); K.box(g, 0.1, DH, 0.14, X0 + 0.05, y, -3.87, fr); K.box(g, 0.1, 0.17, 1.1, X0 + 0.05, y + DH, -4.35, steel('head', [[0, '#8d8a85'], [0.35, '#e2e1dd'], [0.6, '#b4b2ad'], [1, '#77736c']], [[0.42, 26, 60, 'rgba(255,255,255,.55)'], [0.75, 20, 26, 'rgba(50,46,40,.3)']])); K.box(g, 0.006, 0.012, 0.86, X0 + 0.098, y + DH - 0.006, ZC, dk);
    [-1, 1].forEach((s) => { K.box(g, 0.15, DH, 0.02, X0 + 0.24, y, ZC + s * (HW + 0.01), pl8); K.box(g, 0.004, DH, 0.01, X0 + 0.101, y, ZC + s * (HW - 0.004), dk); }); K.box(g, 0.15, 0.1, 0.9, X0 + 0.24, y + DH, ZC, pl8);
    K.box(g, 0.3, 0.005, HW * 2, X0 + 0.165, y, ZC, pl8); [0.115, 0.15, 0.31].forEach((x) => K.box(g, 0.012, 0.0065, HW * 2, X0 + x, y, ZC, dk)); K.box(g, 0.3, 0.004, 2.3, X0 - 0.13, y, -4.35, K.mat('#c4b8a0', { rough: 0.4 }));
    // red notice (stripes instead of words), call unit
    K.decal(g, 0.075, 0.115, X0 - 0.002, y + 1.46, -3.87, 'lift:notice', (c, W, H) => { c.fillStyle = '#b3201f'; c.fillRect(0, 0, W, H); c.fillStyle = '#f3e9e6'; c.fillRect(W * 0.46, H * 0.1, W * 0.08, H * 0.2); c.fillRect(W * 0.46, H * 0.34, W * 0.08, H * 0.06); [0.52, 0.64, 0.76].forEach((p, i) => c.fillRect(W * (0.18 + i * 0.05), H * p, W * (0.64 - i * 0.1), H * 0.055)); }, { px: 96, rot: [0, L, 0] });
    K.box(g, 0.016, 0.23, 0.082, X0 - 0.006, y + 1.0, -3.87, K.mat('#8f8c86', { rough: 0.35, metal: 0.4 })); K.box(g, 0.004, 0.092, 0.056, X0 - 0.015, y + 1.12, -3.87, K.mat('#0b0c10', { rough: 0.2 }));
    [[1.085, '#d6d6d2'], [1.035, '#a02a26']].forEach(([v, c]) => { K.cyl(g, 0.018, 0.008, X0 - 0.016, y + v, -3.87, K.mat('#d2d3d1', { rough: 0.25, metal: 0.6 }), { axis: 'x', seg: 16 }); K.cyl(g, 0.012, 0.003, X0 - 0.021, y + v, -3.87, K.mat(c, { rough: 0.4 }), { axis: 'x', seg: 12 }); });
    const b = K.bake(g); b.traverse((m) => { m.castShadow = m.receiveShadow = false; }); room.arch.add(b);
    const o = new THREE.Group(), A = new THREE.Group(), B = new THREE.Group(), w = HW + 0.02; A.add(leaf(true, w, DH + 0.02, 0.03)); B.add(leaf(false, w, DH + 0.02, 0.03)); A.position.set(0.125, 0.004, -w / 2); B.position.set(0.13, 0.004, w / 2); o.add(A, B); screen(o, 0.044, 0.08, -0.0175, 1.166, 0.5, L);
    const f = { name: 'Lift', x: X0, y, z: ZC, obj: o, room, frameBoxes: [[0.1, DH, 0.1, 0.045, 0, -0.48], [0.1, DH, 0.14, 0.045, 0, 0.5], [0.1, 0.17, 1.1, 0.045, DH, 0.02]], doorBox: [0.05, DH, HW * 2, 0.125, 0, 0], leaves: [A, B], shut: true };
    f.boxes = f.frameBoxes.concat([f.doorBox]); f.ring = ring(o, 0.02, -0.021, 1.085, 0.5, L);
    f.tip = () => (st.cur === l && /open|opening/.test(st.state) ? 'E: keep the doors open' : queue.has(l) ? 'The lift is coming' : 'E: call the lift'); f.use = () => { SC.sound('click', { at: [X0, y + 1.1, ZC], vol: 0.4 }); call(l); };
    f.hit = (q, r, v) => SC.sound('metal', { at: [X0, y + 1, ZC], vol: clamp(v / 10, 0.05, 0.6) }); land[l] = SC.fixture(f);
  }

  function shaft() {
    const s = (a, b, c, d, y0, y1) => SC.solid(a, y0 == null ? SHAFT0 : y0, b, c, y1 == null ? SHAFT1 : y1, d);
    s(X0 + 0.02, -5.6, 66.9, ZC + N); s(X0 + 0.02, ZC + S, 66.9, -3.1); s(CX + BACK, -5.6, 66.9, -3.1); [[-5.3, ZC - HW], [ZC + HW, -3.4]].forEach(([a, b]) => s(X0 + 0.02, a, CX + 0.07, b)); s(X0 + 0.02, ZC - HW, CX, ZC + HW, DH, 3.3);
    // outside: a plain tower. Only outward faces, so nothing blocks the picture in the mirror.
    const sun = SC.uniforms.scSun, face = ownLight(K.mat('#d8d3c7', { rough: 0.9 }), 'liftout', sun, ['float', '(1.08 * uLift + 0.1)']), band = ownLight(K.mat('#b9602b', { rough: 0.85 }), 'liftout', sun, ['float', '(1.08 * uLift + 0.1)']), cap = ownLight(K.mat('#4b4a47', { rough: 0.6 }), 'liftout', sun, ['float', '(1.08 * uLift + 0.1)']), m = new SC.Mesher();
    [[-0.25, 2.75, face], [2.75, 3.35, band], [3.35, 6.4, face], [6.4, 6.62, cap]].forEach(([a, b, k]) => { const e = k === cap ? 0.04 : 0, x1 = 66.9 + e, z0 = -5.6 - e, z1 = -3.1 + e, x0 = 64.8; m.quad(k, [x0, a, z0], [x1, a, z0], [x1, b, z0], [x0, b, z0], [0, 0, -1]); m.quad(k, [x0, a, z1], [x1, a, z1], [x1, b, z1], [x0, b, z1], [0, 0, 1]); m.quad(k, [x1, a, z0], [x1, a, z1], [x1, b, z1], [x1, b, z0], [1, 0, 0]); });
    const tower = m.build(); window.RE.sfFill(tower); SC.OUT.group.add(tower);
  }

  function cabin() {
    const o = (cab.obj = new THREE.Group()), g = new THREE.Group(), wall = M.wall(), dk = M.dark(), bar = M.bar(), pl8 = M.plate(), mid = (N + S) / 2, wz = S - N, wx = BACK - 0.06;
    K.box(g, BACK, 0.1, wz + 0.04, BACK / 2, -0.1, mid, K.mat('#5a5753', { rough: 0.55, tex: 'speckle' })); [N - 0.01, S + 0.01].forEach((z) => K.box(g, wx, TOP, 0.02, 0.06 + wx / 2, 0, z, wall));
    const back = new THREE.Group(), m0 = N + 0.12, m1 = S - 0.12, y0 = 1.0, y1 = 2.06; // back wall with a hole for the mirror
    [[y0, 0, wz, mid], [TOP - y1, y1, wz, mid], [y1 - y0, y0, 0.12, N + 0.06], [y1 - y0, y0, 0.12, S - 0.06]].forEach(([h, y, w, z]) => K.box(back, 0.02, h, w, BACK + 0.01, y, z, wall));
    [y0, y1 - 0.012].forEach((y) => K.box(back, 0.012, 0.012, m1 - m0, BACK - 0.004, y, mid, bar)); [m0, m1].forEach((z) => K.box(back, 0.012, y1 - y0, 0.012, BACK - 0.004, y0, z, bar)); K.box(back, 0.012, 0.09, wz, BACK - 0.006, 0, mid, dk);
    [[N, -HW], [HW, S]].forEach(([a, b]) => K.box(g, 0.025, TOP, b - a, 0.05, 0, (a + b) / 2, wall)); K.box(g, 0.025, TOP - DH, HW * 2, 0.05, DH, 0, wall);
    [[N, -HW - 0.02], [HW + 0.02, S]].forEach(([a, b]) => K.box(g, 0.003, DH + 0.04, b - a, -0.002, 0, (a + b) / 2, dk)); // behind the pocket of the door leaves: without it one sees out of the school beside a closed door
    [N + 0.006, S - 0.006].forEach((z) => K.box(g, wx, 0.09, 0.012, 0.06 + wx / 2, 0, z, dk)); K.box(g, 0.05, 0.006, HW * 2, 0.035, 0, 0, pl8);
    // ceiling with two light bars
    cab.lamp = new THREE.MeshStandardMaterial({ color: 0x9a9a98, emissive: 0xf6f8ff, emissiveIntensity: 0.95, roughness: 0.6 }); K.box(g, BACK, 0.05, wz + 0.04, BACK / 2, TOP, mid, K.mat('#d9d8d3', { rough: 0.5 })); [N + 0.42, S - 0.42].forEach((z) => { K.box(g, 1.1, 0.012, 0.2, 0.76, TOP - 0.012, z, pl8); K.box(g, 1.04, 0.006, 0.15, 0.76, TOP - 0.017, z, cab.lamp); });
    // handrail along the north and the back wall
    const rz = N + 0.055, rx = BACK - 0.055; K.rod(g, [0.3, 0.9, rz], [rx, 0.9, rz], 0.017, bar, 10); [0.35, 0.85, 1.3].forEach((x) => K.rod(g, [x, 0.9, N], [x, 0.9, rz], 0.009, bar, 6)); K.sphere(g, 0.018, 0.3, 0.9, rz, bar); K.sphere(g, 0.018, rx, 0.9, rz, bar); K.rod(back, [rx, 0.9, rz], [rx, 0.9, S - 0.12], 0.017, bar, 10); [-0.4, 0.1, 0.6].forEach((z) => K.rod(back, [BACK, 0.9, z], [rx, 0.9, z], 0.009, bar, 6)); K.sphere(back, 0.018, rx, 0.9, S - 0.12, bar);
    // button panel on the south wall, close to the door
    K.box(g, PW, PH, 0.016, PU, PV0, S - 0.008, pl8);
    K.decal(g, PW - 0.02, PH - 0.02, PU, PV0 + PH / 2, S - 0.0175, 'lift:panel', (c, W, H) => { const u = W / (PW - 0.02), X = (a) => W / 2 + a * u, Yv = (v) => H - (v - PV0 - 0.01) * u; c.fillStyle = '#8e8c87'; c.fillRect(0, 0, W, H); grain(c, W, H, 260, 0.05); c.fillStyle = '#0b0c10'; c.fillRect(X(-0.045), Yv(1.63), 0.09 * u, 0.13 * u); BTN.forEach((b) => icon(c, b.id, X(b.u), Yv(b.v), 0.029 * u)); c.fillStyle = 'rgba(20,20,20,.5)'; for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(X(-0.04 + i * 0.01), Yv(0.975 - j * 0.01), 2, 0, 7); c.fill(); } }, { px: 220, rot: [0, PI, 0] });
    const body = ownAll(K.bake(g)), bk = ownAll(K.bake(back)); cab.lamp = own(cab.lamp); const signs = new THREE.Group(); screen(signs, 0.056, 0.102, PU, 1.566, S - 0.019, PI); BTN.forEach((b) => { b.ring = ring(signs, 0.03, PU - b.u, b.v, S - 0.019, PI); });
    const w = HW + 0.02, mk = () => { const A = new THREE.Group(), B = new THREE.Group(); A.add(ownAll(leaf(2, w, DH + 0.03, 0.024))); B.add(ownAll(leaf(false, w, DH + 0.03, 0.024))); A.position.set(0.014, 0.002, -w / 2); B.position.set(0.018, 0.002, w / 2); return [A, B]; };
    // the brick wall between the floors, seen only at floor -1/2
    const brick = () => { const q = new THREE.Group(); K.decal(q, HW * 2 + 0.1, TOP, -0.008, TOP / 2, 0, 'lift:brick', (c, W, H) => { const r = SC.rng(77); c.fillStyle = '#8d857a'; c.fillRect(0, 0, W, H); const bw = W / 4, bh = H / 26; for (let j = 0; j < 26; j++) for (let i = -1; i < 5; i++) { const v = 0.8 + r() * 0.35; c.fillStyle = `rgb(${150 * v},${78 * v},${56 * v})`; c.fillRect((i + (j % 2) / 2) * bw + 3, j * bh + 3, bw - 5, bh - 5); } c.strokeStyle = c.fillStyle = 'rgba(245,243,235,.9)'; c.lineWidth = 5; const cx = W * 0.5, cy = H * 0.3; c.beginPath(); c.arc(cx, cy, 44, 0, 7); c.stroke(); c.beginPath(); c.arc(cx, cy + 4, 25, 0.3, PI - 0.3); c.stroke(); [-15, 15].forEach((e) => { c.beginPath(); c.arc(cx + e, cy - 13, 5, 0, 7); c.fill(); }); c.font = 'bold 70px sans-serif'; c.textAlign = 'center'; c.fillText('-\u00bd', cx, cy + 135); }, { px: 384, rot: [0, PI / 2, 0] }); ownAll(q); q.visible = false; return q; };
    cab.leaves = [mk(), mk()]; cab.wall = [brick(), brick()]; o.add(body, bk, signs, cab.leaves[0][0], cab.leaves[0][1], cab.wall[0]);
    // mirror: the same cabin once more, turned inside out behind a hole in the back wall, with a piece of corridor behind its door
    const mir = (cab.mirror = new THREE.Group()), stub = new THREE.Group(); mir.scale.x = -1; mir.position.x = 2 * BACK;
    K.box(stub, 14, 0.02, 2.7, -7.3, -0.025, 0.02, K.mat('#b5a78f', { rough: 0.4 })); K.box(stub, 14, 0.02, 2.7, -7.3, 3, 0.02, K.mat('#7a4a2e', { rough: 0.6 })); [-1.33, 1.37].forEach((z) => K.box(stub, 14, 3, 0.02, -7.3, 0, z, K.mat('#cfc8bb', { rough: 0.8 }))); K.box(stub, 0.02, 3, 2.7, -14.3, 0, 0.02, K.mat('#8d867b', { rough: 0.9 })); [-1.7, -4.7, -7.7, -10.7].forEach((x) => K.box(stub, 1.1, 0.02, 0.3, x, 2.97, 0.02, cab.lamp)); [-1, 1].forEach((s) => K.box(stub, 0.32, DH, 0.02, -0.16, 0, s * (HW + 0.01), pl8)); K.box(stub, 0.4, 1.2, 0.9, -0.2, DH, 0, K.mat('#cfc8bb', { rough: 0.8 }));
    cab.stub = ownAll(K.bake(stub)); mir.add(body.clone(true), signs.children[0].clone(), cab.leaves[1][0], cab.leaves[1][1], cab.wall[1], cab.stub); o.add(mir);
    const pane = new THREE.Mesh(flat, own(K.mat('#b9cdd2', { rough: 0.04, metal: 0.2, opacity: 0.13 }))); pane.position.set(BACK - 0.001, (y0 + y1) / 2, mid); pane.scale.set(m1 - m0, y1 - y0, 1); pane.rotation.y = -PI / 2; o.add(pane);
    // Whatever stands outside behind the mirror must not show in it: mark the visible glass, wipe the depth there, then draw the mirrored cabin.
    const vs = (z) => 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); ' + z + ' }', fs = 'void main() { gl_FragColor = vec4(0.5, 0.5, 0.48, 1.0); }', sten = { stencilWrite: true, stencilRef: 7 };
    const mark = new THREE.ShaderMaterial(Object.assign({ vertexShader: vs(''), fragmentShader: fs, colorWrite: false, depthWrite: false, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }, sten)), wipe = new THREE.ShaderMaterial(Object.assign({ vertexShader: vs('gl_Position.z = gl_Position.w * 0.999999;'), fragmentShader: fs, depthFunc: THREE.AlwaysDepth, stencilFunc: THREE.EqualStencilFunc }, sten));
    [mark, wipe].forEach((m, i) => { const q = new THREE.Mesh(flat, m); q.position.set(BACK + 0.001, (y0 + y1) / 2, mid); q.scale.set(m1 - m0, y1 - y0, 1); q.rotation.y = -PI / 2; q.renderOrder = 11 + i; mir.userData.holes = (mir.userData.holes || []).concat(q); o.add(q); }); mir.traverse((m) => { if (m.isMesh) m.renderOrder = 13; });
    o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; }); o.position.set(CX, 0, ZC); SC.scene.add(o);
    // moving colliders: floor, ceiling, button panel
    movers.push(SC.solid(CX + 0.004, -0.14, ZC + N, CX + BACK, 0, ZC + S, { walk: true }), SC.solid(CX + 0.004, TOP, ZC + N, CX + BACK, TOP + 0.08, ZC + S, { walk: true }));
    const aim = (h) => { if (!h || !h.local) return null; const u = PU - h.local.x, v = h.local.y; let b = null, d = 0.055; BTN.forEach((q) => { const e = Math.hypot(q.u - u, q.v - v); if (e < d) { d = e; b = q; } }); return b; };
    cab.panel = SC.fixture({ name: 'Lift buttons', x: CX, y: 0, z: ZC, room: rooms[0], boxes: [[PW, PH, 0.03, PU, PV0, S - 0.015]], tip: (f, h) => { const b = aim(h); return b ? LABEL[b.id] : 'Look at a button'; }, use: (f, h) => { const b = aim(h); if (b) press(b.id); } }); cab.panel.cols.forEach((c) => movers.push(c));
    SC.addRamp({ x0: X0 + 0.28, z0: ZC + N, x1: CX + BACK, z1: ZC + S, at: (x, z, y) => (Math.abs(y - st.y) < 1.4 ? st.y : null) });
  }

  // Narrow steel cabinet between the lift and classroom 244. What is inside is invented: a mop, a bucket and a duck.
  function cabinet() {
    const room = P.byId['G-EW'], W = 0.56, D = 0.35, H = 2.2, x = 64.6 - D / 2, z = -3.32, g = new THREE.Group(), st1 = M.frame(), inn = K.mat('#8b8983', { rough: 0.5, metal: 0.3 }), dk = M.dark(), t = 0.015;
    K.box(g, D, H, t, 0, 0, -W / 2 + t / 2, st1); K.box(g, D, H, t, 0, 0, W / 2 - t / 2, st1); K.box(g, t, H - 0.002, W - 0.004, D / 2 - t / 2, 0, 0, inn); K.box(g, D - 0.004, t, W - 0.004, 0, H - t - 0.002, 0, st1); K.box(g, D - 0.004, 0.05, W - 0.004, 0, 0.002, 0, inn); K.box(g, D - 0.03, t, W - 0.03, 0.01, 1.5, 0, inn);
    K.rod(g, [0.08, 0.1, 0.14], [0.13, 1.42, 0.18], 0.012, K.mat('#b98a55', { rough: 0.6 }), 8); K.box(g, 0.1, 0.1, 0.22, 0.06, 0.05, 0.13, K.mat('#d9dcd8', { rough: 0.95 })); K.cyl(g, 0.1, 0.24, 0.01, 0.17, -0.12, K.mat('#2f6fae', { rough: 0.5 }), { r2: 0.13, seg: 14, open: false }); K.cyl(g, 0.12, 0.005, 0.01, 0.29, -0.12, K.mat('#1c3f61', { rough: 0.4 }), { seg: 14 });
    const b = K.bake(g); b.position.set(x, 0, z); room.arch.add(b);
    const d = new THREE.Group(); K.box(d, 0.018, H - 0.01, W - 0.004, 0, 0.005, W / 2, M.leaf()); [0.18, 1.05, 2.0].forEach((y) => K.box(d, 0.03, 0.06, 0.02, -0.004, y, 0.01, dk)); K.box(d, 0.02, 0.14, 0.025, -0.014, 1.0, W - 0.06, dk);
    K.decal(d, 0.13, 0.07, -0.0105, 1.62, 0.12, 'lift:tag', (c, w, h) => { c.fillStyle = '#e4e2dd'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3201f'; c.beginPath(); c.moveTo(w * 0.8, h * 0.25); c.lineTo(w * 0.93, h * 0.8); c.lineTo(w * 0.67, h * 0.8); c.fill(); c.fillRect(w * 0.08, h * 0.65, w * 0.35, h * 0.1); }, { px: 128, rot: [0, -PI / 2, 0] });
    const leafG = K.bake(d), o = new THREE.Group(); leafG.position.set(-D / 2 - 0.01, 0, -W / 2); o.add(leafG); let openK = 0, stop = null, is = false;
    const shell = [[D, H, t, 0, 0, -W / 2 + t / 2], [D, H, t, 0, 0, W / 2 - t / 2], [t, H, W, D / 2 - t / 2, 0, 0], [D, t, W, 0, H - t, 0], [D, 0.05, W, 0, 0, 0], [D, t, W, 0, 1.5, 0]], door = [0.02, H, W, -D / 2 - 0.01, 0, 0];
    SC.fixture({ name: 'Steel cabinet', x, y: 0, z, obj: o, room, boxes: shell.concat([door]), tip: () => (is ? 'E: close' : 'E: open'), use: (f) => { is = !is; if (stop) stop(); const a = openK, e = is ? 1 : 0; if (is) f.setBoxes(shell); SC.sound(is ? 'door' : 'doorclose', { at: [x, 1, z], vol: 0.4 }); stop = SC.animate(0.6, (k) => { openK = a + (e - a) * k; leafG.rotation.y = -openK * 1.75; }, () => { stop = null; if (!is) f.setBoxes(shell.concat([door])); }); }, hit: (f, r, v) => SC.sound('metal', { at: [x, 1, z], vol: clamp(v / 10, 0.05, 0.6) }) });
    SC.put('lift_duck', x + 0.02, 1.517, z - 0.06, 285, {}, room);
  }

  const quack = (r) => { const p = [r.x, r.y, r.z]; SC.sound('note', { at: p, f: 1250, len: 0.09, vol: 0.3 }); SC.after(0.1, () => SC.sound('note', { at: p, f: 880, len: 0.12, vol: 0.25 })); };
  SC.type('lift_duck', {
    label: 'Rubber duck', size: [0.13, 0.13, 0.15], colors: { main: '#f2c21c' }, mass: 0.15, bounce: 0.5, tip: 'E: squeeze', use: quack, hit: (r, v) => { if (v > 2) quack(r); },
    build(g, w, h, d, S1) { const m = S1('main', { rough: 0.35 }), o = K.mat('#e8641b', { rough: 0.4 }), k = K.mat('#151515', { rough: 0.2 }); K.sphere(g, 0.045, 0, 0.042, -0.012, m, { scale: [1.35, 0.93, 1.38] }); K.sphere(g, 0.035, 0, 0.094, 0.022, m); K.sphere(g, 0.014, 0, 0.09, 0.06, o, { scale: [1.2, 0.5, 1] }); [-1, 1].forEach((s) => K.sphere(g, 0.006, s * 0.017, 0.105, 0.05, k)); K.sphere(g, 0.018, 0, 0.06, -0.066, m, { scale: [1, 0.7, 0.6] }); },
  });

  /* ---------- registering ---------- */
  SC.on('before', () => {
    // plain white end wall as in the photos; a taller lower room so that no point of the way up lies outside both lift rooms
    SC.wallStyle('liftend', (g, W, H) => { g.fillStyle = '#e2e1dc'; g.fillRect(0, 0, W, H); g.fillStyle = '#6f6455'; g.fillRect(0, H * 0.978, W, H * 0.022); });
    ['G-EW', 'F-EW'].forEach((id) => { const r = P.byId[id]; r.sides = Object.assign({}, r.sides, { e: 'liftend' }); }); P.byId['G-LIFT'].h = 3.4;
  });
  SC.fill('G-LIFT', () => {
    pl = SC.player; rooms.push(P.byId['G-LIFT'], P.byId['F-LIFT']); rooms.forEach((r) => { r.glow = 0.95; SC.relight(r); });
    // the opening counts as a door from now on, so the core shows the lift only while it is open
    ['G', 'F'].forEach((L, i) => { const c = P.cuts.find((q) => q.lift && q.L === L); c.kind = 'door'; c.look = 'lift'; c.ajar = false; cuts[i] = c; });
    display('0', ''); shaft(); cabin(); landing(0); landing(1); cabinet(); doors(0, false); light(1); cab.obj.visible = false; share();
    pl.hooks.unshift((dt) => { run(dt); return false; }); SC.tick((dt) => { if (lastStep !== SC.time) run(dt); }); // sitting or driving: the hooks are skipped
  });
  SC.lift = { call, press, state: st, land, cab, queue };
})();
