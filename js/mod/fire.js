/* Lighter and fire. A lighter in the hand sets loose things on fire (E): they get black, spread the fire a little and turn into ash.
   The school itself, metal, glass and china do not burn. Extinguishers and the fire hose put a fire out (safety.js calls SC.fire.douse).
   With friends: whoever lights or puts out something tells the others (net.js, event 'g'); only the host lets a fire spread and end. */
(function () {
  const SC = window.SC, K = SC.K, P = SC.plan, clamp = SC.clamp, rnd = Math.random, pl = SC.player;
  const MAX = 24, GEN = 3, burning = new Set(), say = (t, s) => SC.say(t, s);
  const lead = () => !SC.net || SC.net.state !== 'guest'; // who decides what the fire does next

  /* ---------- what burns ---------- */
  const NEVER = /^(bl_\w+|key_fob|nuke_key|lighter|hydrant_nozzle|shard|cupboard|extinguisher2|fire_extinguisher)$|stone|concrete|brick/, WET = /water_bottle|juice|aquarium/;
  const secs = (r) => clamp(5 + 4.5 * Math.sqrt(r.mass || 0.2), 6, 32);
  // something that cannot fall stands on it: it would hang in the air
  function carries(r) {
    const w = Math.max(r.size.w, r.size.d) / 2, y = r.y + r.size.h; let on = false;
    SC.near(r.x, r.z, w, (o) => { const q = o.ref; if (on || !q || q === r || !(q.kind === 'fixture' || q.fixed)) return; if (Math.abs(o.y - o.hy - y) < 0.06 && Math.hypot(o.x - r.x, o.z - r.z) < w) on = true; }); return on;
  }
  function burns(r) {
    if (!r || r.kind !== 'thing' || r.gone || r.fixed || r.mass >= 60 || NEVER.test(r.type) || WET.test(r.type) || r.def.noGrab) return false;
    if (r.canBurn === undefined) { const c = SC.synth && SC.synth.classify ? SC.synth.classify(r)[1] : 'wood'; r.canBurn = !/clink|china|metal|glass/.test(c); }
    return r.canBurn && !carries(r);
  }

  /* ---------- flames and smoke: one cloud of points. Alpha 0 = light only, 1 = covers what is behind it ---------- */
  const NP = 1000, bits = []; let cloud = null;
  const bit = (o) => { if (bits.length >= NP) bits.shift(); o.t = 0; bits.push(o); };
  function flame(x, y, z, s) { bit({ k: 0, x, y, z, vx: (rnd() - 0.5) * 0.16, vy: 0.45 + rnd() * 0.5 + s * 0.7, vz: (rnd() - 0.5) * 0.16, s: s * (0.75 + rnd() * 0.5), life: 0.45 + rnd() * 0.35 }); }
  function smoke(x, y, z, s, top) { bit({ k: 1, x, y, z, vx: (rnd() - 0.5) * 0.14, vy: 0.55 + rnd() * 0.3, vz: (rnd() - 0.5) * 0.14, s, life: 2 + rnd() * 1.2, top }); }
  function spark(x, y, z) { bit({ k: 2, x, y, z, vx: (rnd() - 0.5) * 0.7, vy: 1.1 + rnd() * 0.9, vz: (rnd() - 0.5) * 0.7, s: 0.018, life: 0.7 + rnd() * 0.5 }); }
  function draw(dt) {
    if (!cloud) {
      if (!bits.length) return; const g = new THREE.BufferGeometry(), at = (n, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(NP * k), k)); at('position', 3); at('pc', 4); at('ps', 1);
      cloud = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uH: { value: 700 } },
        vertexShader: 'attribute vec4 pc; attribute float ps; uniform float uH; varying vec4 v; void main(){ v = pc; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(ps * uH / max(0.15, -m.z), uH * 0.9); gl_Position = projectionMatrix * m; }',
        fragmentShader: 'varying vec4 v; void main(){ float a = smoothstep(1.0, 0.0, length(gl_PointCoord - 0.5) * 2.0); if (a < 0.01) discard; gl_FragColor = v * a; }' })); // colour times cover already
      cloud.frustumCulled = false; cloud.renderOrder = 5; SC.scene.add(cloud);
    }
    const a = cloud.geometry.attributes; let n = 0; for (let i = bits.length - 1; i >= 0; i--) { bits[i].t += dt; if (bits[i].t > bits[i].life) bits.splice(i, 1); }
    const put = (q) => {
      const u = q.t / q.life; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; let c, s = q.s;
      if (q.k === 0) { const e = Math.min(1, u * 6) * (1 - u), hot = 1 - u; c = [e * 1.0, e * (0.32 + 0.5 * hot), e * (0.04 + 0.3 * hot * hot), e * 0.62]; s *= 1.05 - 0.6 * u; }
      else if (q.k === 1) { if (q.top && q.y > q.top) { q.y = q.top; q.vy = 0; } const e = 0.3 * Math.min(1, u * 4) * (1 - u); c = [e * 0.2, e * 0.19, e * 0.18, e]; s *= 1 + 2.2 * u; }
      else { const e = 1 - u; q.vy -= 0.8 * dt; c = [e, e * 0.6, e * 0.15, 0]; }
      a.position.setXYZ(n, q.x, q.y, q.z); a.pc.setXYZW(n, c[0], c[1], c[2], c[3]); a.ps.setX(n, s); n++;
    };
    bits.forEach((q) => { if (q.k === 1) put(q); }); bits.forEach((q) => { if (q.k !== 1) put(q); }); // the flames in front of their own smoke
    cloud.visible = n > 0; cloud.geometry.setDrawRange(0, n); a.position.needsUpdate = a.pc.needsUpdate = a.ps.needsUpdate = true; cloud.material.uniforms.uH.value = SC.renderer.domElement.height * SC.camera.projectionMatrix.elements[5] / 2;
  }

  /* ---------- ash on the floor ---------- */
  const piles = []; let ashGeo = null, ashMat = null, ashN = 0;
  function ash(r) {
    if (r.room && r.room.kind === 'lift') return; // the floor there drives away
    const y = SC.floorAt(r.x, r.z, r.y + 0.1, 0.3); if (!(y > -50)) return;
    if (!ashGeo) {
      ashGeo = new THREE.CircleGeometry(1, 20); ashGeo.rotateX(-Math.PI / 2); const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 6, 64, 64, 62); q.addColorStop(0, 'rgba(18,16,15,.95)'); q.addColorStop(0.55, 'rgba(38,35,33,.75)'); q.addColorStop(1, 'rgba(50,47,45,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 90; i++) { const a = rnd() * 6.3, d = rnd() * 40; g.fillStyle = rnd() < 0.5 ? 'rgba(150,146,140,.55)' : 'rgba(10,9,9,.7)'; g.fillRect(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1 + rnd() * 3, 1 + rnd() * 2); }
      ashMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    }
    const m = piles.length < 40 ? new THREE.Mesh(ashGeo, ashMat) : piles.shift(), s = clamp(Math.max(r.size.w, r.size.d) * 0.55, 0.09, 0.7); if (!m.parent) SC.scene.add(m); piles.push(m);
    m.scale.set(s, 1, s * (0.75 + rnd() * 0.25)); m.rotation.y = rnd() * 6.3; m.position.set(r.x, y + 0.006 + (ashN++ % 12) * 0.0004, r.z); m.userData.room = r.room;
  }

  /* ---------- one burning thing ---------- */
  function char(r, k, glow) { // k: 0 as new .. 1 black
    const f = r.burn; if (!f.mats) { f.mats = []; const copy = (m) => { const c = m.clone(); c.userData = m.userData.surf == null ? {} : { surf: m.userData.surf }; SC.patch(c); f.mats.push({ c, col: c.color && c.color.clone(), em: c.emissive && c.emissive.clone() }); return c; }; r.obj.traverse((m) => { if (m.isMesh && m.material) m.material = Array.isArray(m.material) ? m.material.map(copy) : copy(m.material); }); }
    f.mats.forEach((q) => { if (q.col) q.c.color.copy(q.col).lerp(BLACK, k); if (q.em) q.c.emissive.copy(q.em).multiplyScalar(1 - k).lerp(GLOW, glow); });
  }
  const BLACK = new THREE.Color(0.012, 0.01, 0.009), GLOW = new THREE.Color(0.9, 0.2, 0.02);
  // k 1 = burns, 0 = put out. age = how long already. Returns whether it is so now.
  function set(r, k, age, gen) {
    if (!r || r.gone) return false;
    if (!k) { if (!burning.has(r)) return true; burning.delete(r); r.burn.on = false; r.noGrab = r.burn.noGrab; r.obj.scale.setScalar(1); char(r, r.burn.k, 0); for (let i = 0; i < 6; i++) smoke(r.x + (rnd() - 0.5) * r.size.w, r.y + r.size.h * 0.6, r.z + (rnd() - 0.5) * r.size.d, 0.22, top(r)); SC.sound('spray', { at: [r.x, r.y, r.z], vol: 0.25 }); return true; }
    if (burning.has(r)) return true; if (burning.size >= MAX || !burns(r)) return false; if (SC.held === r) SC.drop();
    SC.promote(r); const f = r.burn || (r.burn = { t: 0, k: 0, mats: null }); f.on = true; f.t = Math.max(f.t, age || 0); f.dur = secs(r); f.gen = gen || 0; f.wet = 0; f.q = 0; f.sq = 0; f.snd = 0; f.noGrab = r.noGrab; r.noGrab = true; burning.add(r);
    SC.sound('whoosh', { at: [r.x, r.y, r.z], vol: 0.35 }); return true;
  }
  const top = (r) => (r.room && r.room !== SC.OUT && r.room.h ? r.room.y + r.room.h - 0.12 : 0);
  const drawn = (r) => r.room === pl.room || r.room === SC.OUT || (r.room && r.room.draw > 0);
  const tell = (r, k) => { if (SC.net && SC.net.burn) SC.net.burn(r, k); };
  function end(r) { // only where it is decided; the others hear that the thing is gone
    ash(r); const s = pl.seat; if (s && (s.rec === r || Math.hypot(s.x - r.x, s.z - r.z) < 0.35 && Math.abs(s.y - r.y) < 1.6)) SC.stand(); SC.wakeNear(r); SC.remove(r);
  }
  SC.on('remove', (r) => { if (!r.burn) return; if (burning.delete(r)) { if (!lead()) { ash(r); const s = pl.seat; if (s && s.rec === r) SC.stand(); SC.wakeNear(r); } SC.sound('crumble', { at: [r.x, r.y, r.z], vol: 0.2 }); } if (r.burn.mats) r.burn.mats.forEach((q) => q.c.dispose()); });

  /* ---------- how it spreads ---------- */
  let spreadT = 0, crackT = 0;
  function spread() {
    for (const r of [...burning]) {
      const f = r.burn; if (f.gen >= GEN || f.t < f.dur * 0.3 || f.t > f.dur * 0.9 || burning.size >= MAX - 6 || rnd() > 0.35) continue; // room for more lighters
      const w = Math.max(r.size.w, r.size.d) / 2, near = new Set(), y1 = r.y + r.size.h + 0.45;
      const look = (q) => { if (!q || q === r || q.kind !== 'thing' || q.gone || q.fixed || q.heldBy || q === SC.held || burning.has(q)) return; const gap = Math.hypot(q.x - r.x, q.z - r.z) - w - Math.min(q.size.w, q.size.d) / 2; if (gap < 0.22 && q.y < y1 && q.y + q.size.h > r.y - 0.1) near.add(q); };
      SC.near(r.x, r.z, w + 0.25, (o) => look(o.ref)); SC.looseThings.forEach(look);
      const l = [...near].filter(burns); if (!l.length) continue; const q = l[Math.floor(rnd() * l.length)]; if (set(q, 1, 0, f.gen + 1)) tell(q, 1);
    }
  }
  SC.tick((dt) => {
    if (lit > 0) { lit -= dt; if (lit <= 0 || SC.held !== lighter) { lit = 0; if (lighter && lighter.fl) lighter.fl.visible = false; } else lighter.fl.scale.set(1, 0.85 + rnd() * 0.3, 1); }
    piles.forEach((m) => { const r = m.userData.room; m.visible = !r || r === SC.OUT || r === pl.room || r.draw > 0; });
    if (burning.size) {
      const share = Math.min(1, 9 / burning.size) * (SC.reduced ? 0.5 : 1), boss = lead();
      for (const r of [...burning]) {
        const f = r.burn; f.t += dt; if (!boss) f.t = Math.min(f.t, f.dur * 0.97); if (f.t >= f.dur) { end(r); continue; } if (f.wet > 0) f.wet = Math.max(0, f.wet - dt * 0.25);
        const u = f.t / f.dur, big = Math.min(1, f.t / 1.6) * (u > 0.8 ? 1 - (u - 0.8) * 3.2 : 1); f.k = Math.min(1, u * 1.7); if (!drawn(r)) continue;
        char(r, f.k, big * (0.1 + 0.08 * rnd())); const sh = u > 0.75 ? 1 - (u - 0.75) * 2.2 : 1; r.obj.scale.set(0.5 + sh / 2, sh, 0.5 + sh / 2);
        const s = r.size, w = s.w, d = s.d, area = Math.sqrt(w * d), up = r.quat ? Math.abs(new THREE.Vector3(0, 1, 0).applyQuaternion(r.quat).y) : 1, h = s.h * up + Math.max(w, d) * (1 - up);
        f.q += dt * (34 + 90 * Math.min(1, area)) * big * share; const px = () => r.x + (rnd() - 0.5) * w * 0.8, pz = () => r.z + (rnd() - 0.5) * d * 0.8;
        while (f.q > 1) { f.q--; flame(px(), r.y + h * sh * (0.15 + 0.8 * rnd()), pz(), clamp(0.13 + area * 0.5, 0.13, 0.48) * (0.5 + big / 2)); if (rnd() < 0.04) spark(px(), r.y + h * 0.7, pz()); }
        f.sq += dt * (3 + 5 * Math.min(1, area)) * share; while (f.sq > 1) { f.sq--; smoke(px(), r.y + h * sh + 0.15, pz(), 0.16 + area * 0.25, top(r)); }
        f.snd -= dt; if (f.snd <= 0 && SC.time > crackT && Math.hypot(r.x - pl.pos.x, r.z - pl.pos.z) < 16) { crackT = SC.time + 0.09; // many fires together do not need more sounds than a few
          f.snd = 0.12 + rnd() * 0.5; SC.sound('crackle', { at: [r.x, r.y, r.z], vol: 0.1 + 0.25 * Math.min(1, area) }); }
      }
      if (boss) { spreadT += dt; if (spreadT > 0.5) { spreadT = 0; spread(); } }
    }
    if (bits.length || (cloud && cloud.visible)) draw(dt);
  });

  /* ---------- foam and water: o = nozzle, d = direction ---------- */
  function douse(o, d, range, dt) {
    for (const r of [...burning]) {
      const x = r.x - o.x, y = r.y + r.size.h / 2 - o.y, z = r.z - o.z, a = x * d.x + y * d.y + z * d.z; if (a < -0.2 || a > range + 1) continue; if (Math.sqrt(Math.max(0, x * x + y * y + z * z - a * a)) > 0.3 + 0.16 * Math.max(0, a) + Math.max(r.size.w, r.size.d, r.size.h) * 0.5) continue;
      r.burn.wet += dt * 1.25; if (r.burn.wet > 0.7 && set(r, 0)) tell(r, 0);
    }
  }

  /* ---------- the lighter ---------- */
  let lighter = null, lit = 0, said = false;
  SC.type('lighter', { label: 'Lighter', size: [0.028, 0.082, 0.016], colors: { main: '#d8332b' }, mass: 0.05, sound: 'plastic', heldTip: 'E: set on fire', tip: 'click: pick up',
    build(g, w, h, d, S) {
      const m = S('main', { rough: 0.25 }), st = K.mat('#c3c7ca', { rough: 0.25, metal: 0.8 }), k = K.mat('#26282b', { rough: 0.6 });
      K.box(g, w, h * 0.7, d, 0, 0, 0, m); K.box(g, w * 0.96, h * 0.17, d * 0.96, 0, h * 0.7, 0, st); K.cyl(g, 0.0062, d * 0.7, w * 0.2, h * 0.89, 0, k, { axis: 'z', seg: 12 }); K.box(g, w * 0.34, 0.005, d * 0.8, w * 0.36, h * 0.81, 0, k);
    },
    useHeld(r, a) {
      lighter = r; lit = 1.6; if (!r.fl) { r.fl = new THREE.Mesh(K.geo('fire:lighter', () => { const q = new THREE.SphereGeometry(1, 10, 8); q.scale(0.0065, 0.019, 0.0065); q.translate(0, 0.016, 0); return q; }), new THREE.MeshBasicMaterial({ color: '#ffb13c', transparent: true, opacity: 0.92 })); r.fl.position.set(-r.size.w * 0.2, r.size.h * 0.87, 0); } if (r.fl.parent !== r.obj) r.obj.add(r.fl); r.fl.visible = true;
      SC.sound('click', { vol: 0.5 }); const q = a && a.ref;
      if (!a) { say('Point at something close to set it on fire.'); return; }
      if (!q || q.kind !== 'thing') { say(q ? 'That does not burn.' : 'The school itself does not burn.'); return; }
      if (burning.has(q)) { say('It is burning already.'); return; }
      if (burning.size >= MAX) { say('That is enough fire for now.'); return; }
      if (q.heldBy || (q.data && q.data.rider) || !set(q, 1)) { say(q.name + ' does not burn.'); return; }
      tell(q, 1); if (!said) { said = true; say('It burns! Fire extinguishers hang in the red boxes in the corridors.', 5); }
    } });
  // two on the white desk in the fab lab office, beside the key fob
  const O = P.byId['G-LABO']; SC.fill('G-LABO', (R) => { [[37.8, 8.36, 20, '#d8332b'], [37.68, 8.62, -35, '#2f7fd0']].forEach(([x, z, rot, main]) => R.put('lighter', x - O.x0, 0.842 - O.y, z - O.z0, rot, { colors: { main } })); }, 99);

  // a small flame and smoke on the floor, only to look at (js/mod/nuke.js)
  const puff = (x, y, z) => { flame(x, y + 0.05, z, 0.12 + rnd() * 0.12); if (rnd() < 0.3) smoke(x, y + 0.2, z, 0.25, 0); if (rnd() < 0.25) spark(x, y + 0.1, z); };
  SC.fire = { list: burning, set, burns, douse, piles, puff };
})();
