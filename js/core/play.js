/* Play: things in the rooms, doors, physics near the player, walking, picking up, throwing and using. */
(function () {
  const SC = window.SC, RE = window.RE, K = RE.kit, P = SC.plan, PI = Math.PI, DEG = PI / 180, clamp = SC.clamp;
  const V = () => new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), REACH = 2.6, R0 = 0.24;

  /* ---------- events ---------- */
  const subs = {}; SC.on = (e, f) => { (subs[e] = subs[e] || []).push(f); }; SC.emit = (e, a, b) => { (subs[e] || []).forEach((f) => { try { f(a, b); } catch (x) { console.error('event ' + e, x); } }); };
  const ticks = []; SC.tick = (f) => { ticks.push(f); return () => { const i = ticks.indexOf(f); if (i >= 0) ticks.splice(i, 1); }; };
  // js/mod/net.js: a use() of another player is run again here (SC.remoteUse: no effects on this player). SC.useCtx = what is being used, so that what it makes gets the same nid everywhere.
  SC.as = (ctx, remote, fn) => { const c = SC.useCtx, r = SC.remoteUse; SC.useCtx = ctx; SC.remoteUse = remote; try { return fn(); } finally { SC.useCtx = c; SC.remoteUse = r; } };
  const later = (f) => { const c = SC.useCtx, r = SC.remoteUse; return f && (c || r) ? (a) => SC.as(c, r, () => f(a)) : f; };
  SC.after = (s, f) => { f = later(f); let t = 0; const off = SC.tick((dt) => { t += dt; if (t >= s) { off(); f(); } }); return off; };
  // run f(k) with k 0..1 over s seconds, then end()
  SC.animate = (s, f, end) => { f = later(f); end = later(end); let t = 0; const off = SC.tick((dt) => { t = Math.min(1, t + dt / s); f(t * t * (3 - 2 * t)); if (t >= 1) { off(); if (end) end(); } }); return off; };
  SC.sounds = SC.sounds || {}; SC.sound = (n, o) => { if (SC.remoteUse && !(o && o.at)) return; if (SC.playSound) SC.playSound(n, o || {}); };
  SC.say = (t, s) => { if (!SC.remoteUse && SC.ui && SC.ui.say) SC.ui.say(t, s); };

  /* ---------- kinds of things ---------- */
  // SC.type('ball', {label, size:[w,h,d], colors, props, build(g,w,h,d,S,p,item), mass, round:'ball'|'cyl', fixed, bounce, roll, shapes(item), tip, use(rec,hit), useHeld(rec), hit(rec,speed,other)})
  const types = (SC.types = {});
  SC.type = function (name, d) {
    const had = types[name] || (types[name] = {}), old = RE.catalog[name];
    Object.assign(had, d);
    if (d.build || !old) RE.catalog[name] = { label: d.label || name, category: 'School', size: d.size ? { w: d.size[0], h: d.size[1], d: d.size[2] } : (old || { size: { w: 0.3, h: 0.3, d: 0.3 } }).size, colors: d.colors || { main: '#cccccc' }, mount: 'floor', props: d.props || {} };
    if (d.build) RE.builders[name] = (it) => { const g = new THREE.Group(), s = it.size; d.build(g, s.w, s.h, s.d, (n, o) => K.slot(it, n, o), Object.assign({}, d.props, it.props), it); return g; };
    return had;
  };
  const templates = new Map();
  function template(it) {
    const key = it.type + JSON.stringify([it.size, it.colors, it.props]); let t = templates.get(key);
    if (!t) { const o = RE.buildItem(it); o.traverse((m) => { if (m.isMesh) { SC.patch(m.material); m.castShadow = m.receiveShadow = false; m.updateMatrix(); } }); t = { key, obj: o, parts: o.children.filter((m) => m.isMesh) }; templates.set(key, t); }
    return t;
  }
  let seq = 1; const recs = (SC.things = new Map());
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = new THREE.Vector3(1, 1, 1), T1 = V();
  // Put a thing into the world. o: {size:[w,h,d], colors, props, name, fixed, data}. Returns its record.
  // nid: the same name for the same thing on every computer (js/mod/net.js). Things made while a room is furnished get 'room:number', the rest gets it from net.js.
  let filling = null; const nid = (rec, c) => { if (filling) { const n = (filling.nseq = filling.nseq || {}); n[c] = (n[c] || 0) + 1; rec.nid = filling.id + c + n[c]; } else if (SC.useCtx) { const u = SC.useCtx; rec.nid = u.nid + '>' + (u.useN = (u.useN || 0) + 1); } return rec; };
  SC.tx = SC.tx !== false; // surface patterns (lib/surfaces.js) on everything
  if (!SC.tx) { const tx0 = RE.tx; RE.tx = (t, fn) => (/^(mod:|door:(?!frame-lab)|cupboard$)/.test(t) ? fn() : tx0(t, fn)); } // switched off: only the fab lab keeps them
  SC.put = function (type, x, y, z, rot, o, room) {
    o = o || {}; if (SC.tx && !(o.props && 'tx' in o.props)) o = Object.assign({}, o, { props: Object.assign({}, o.props, { tx: 1 }) }); const cat = RE.catalog[type]; if (!cat) { console.warn('unknown type', type); return null; }
    const d = types[type] || {}, sz = o.size ? { w: o.size[0], h: o.size[1], d: o.size[2] } : Object.assign({}, cat.size);
    const it = { id: 'x', type, name: o.name || cat.label, size: sz, colors: Object.assign({}, cat.colors, o.colors), props: Object.assign({}, cat.props, o.props) }; if (o.finish) it.finish = o.finish;
    const rec = { id: 't' + seq++, kind: 'thing', type, def: d, it, size: sz, name: it.name, room: room || SC.roomAt(x, y + 0.1, z) || SC.OUT, x, y, z, rot: rot || 0, fixed: o.fixed != null ? o.fixed : !!d.fixed, mass: o.mass || d.mass || clamp(sz.w * sz.h * sz.d * 130, 0.15, 60), data: o.data || {}, home: [x, y, z, rot || 0] };
    nid(rec, ':'); rec.tpl = template(it); recs.set(rec.id, rec); solids(rec);
    if (rec.room.live) instance(rec.room, [rec]); else (rec.room.pending = rec.room.pending || []).push(rec);
    if (!filling) SC.emit('put', rec);
    return rec;
  };
  const shapesOf = (rec) => { const d = rec.def, it = rec.it, s = rec.size; if (d.shapes) return typeof d.shapes === 'function' ? d.shapes(it, s.w, s.h, s.d) : d.shapes; return SC.defaultShapes ? SC.defaultShapes(it) : [[s.w, s.h, s.d, 0, 0, 0]]; };
  function solids(rec) { rec.cols = shapesOf(rec).map((b) => SC.solidAt(rec.x, rec.y, rec.z, rec.rot, b, { ref: rec })); }
  function unsolid(rec) { (rec.cols || []).forEach(SC.delSolid); rec.cols = null; }
  function instance(room, list) { // one instanced mesh per template part and room
    const by = new Map(); list.forEach((r) => { if (r.gone || r.obj) return; (by.get(r.tpl) || by.set(r.tpl, []).get(r.tpl)).push(r); });
    by.forEach((l, t) => t.parts.forEach((p) => {
      const m = new THREE.InstancedMesh(p.geometry, p.material, l.length); m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = false;
      l.forEach((r, i) => { M4.compose(T1.set(r.x, r.y, r.z), Q.setFromAxisAngle(Y, r.rot * DEG), S1).multiply(p.matrix); m.setMatrixAt(i, M4); (r.inst = r.inst || []).push([m, i]); });
      const b = new THREE.Box3(); l.forEach((r) => { const e = Math.max(r.size.w, r.size.d) + 0.2; b.expandByPoint(T1.set(r.x - e, r.y - 0.1, r.z - e)); b.expandByPoint(T1.set(r.x + e, r.y + r.size.h + 0.1, r.z + e)); });
      m.userData.box = b; room.props.add(m); (room.inst = room.inst || []).push(m);
    }));
  }
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  // Take a thing out of the instanced batch and give it its own mesh, so it can move freely.
  function promote(rec) {
    if (rec.obj) return rec.obj;
    (rec.inst || []).forEach(([m, i]) => { m.setMatrixAt(i, ZERO); m.instanceMatrix.needsUpdate = true; }); rec.inst = null;
    rec.obj = rec.tpl.obj.clone(true); rec.obj.position.set(rec.x, rec.y, rec.z); rec.obj.rotation.y = rec.rot * DEG; rec.quat = new THREE.Quaternion().setFromAxisAngle(Y, rec.rot * DEG); SC.loose.add(rec.obj); unsolid(rec); rec.loose = true; loose.add(rec); return rec.obj;
  }
  SC.promote = promote; const loose = (SC.looseThings = new Set());
  SC.remove = function (rec) { if (!rec || rec.gone) return; rec.gone = true; if (held === rec) held = null; (rec.inst || []).forEach(([m, i]) => { m.setMatrixAt(i, ZERO); m.instanceMatrix.needsUpdate = true; }); unsolid(rec); if (rec.obj) SC.loose.remove(rec.obj); if (rec.b) { world.removeBody(rec.b); rec.b = null; } loose.delete(rec); recs.delete(rec.id); SC.emit('remove', rec); };
  // A new loose thing that can fly at once, for example a snack out of a machine. v = [x,y,z] speed.
  SC.spawn = function (type, x, y, z, o, v) { const r = SC.put(type, x, y, z, (o && o.rot) || 0, o); if (!r) return null; promote(r); body(r); if (v) r.b.velocity.set(v[0], v[1], v[2]); r.b.wakeUp(); return r; };

  /* ---------- fixtures: things with moving parts that stay where they are ---------- */
  // SC.fixture({name, x,y,z, rot, obj, boxes:[[w,h,d,x,y,z]], pick:[w,h,d,x,y,z], solid=true, tip, use(f,hit), hit(f,rec,speed), room})
  SC.fixtures = [];
  SC.fixture = function (f) {
    SC.fixtures.push(f);
    f.kind = 'fixture'; nid(f, '#'); f.rot = f.rot || 0; f.room = f.room || SC.roomAt(f.x, f.y + 0.2, f.z) || SC.OUT;
    if (f.obj) { RE.sfFill(f.obj); f.obj.position.set(f.x, f.y, f.z); f.obj.rotation.y = f.rot * DEG; f.obj.traverse((m) => { if (m.isMesh) SC.patch(m.material); }); (f.room.props || SC.scene).add(f.obj); }
    f.setBoxes = (list) => { (f.cols || []).forEach((c) => { SC.delSolid(c); if (c.b) { world && world.removeBody(c.b); c.b = null; } }); f.cols = (list || []).map((b) => SC.solidAt(f.x, f.y, f.z, f.rot, b, { ref: f, ghost: f.solid === false })); };
    f.setBoxes(f.boxes || (f.pick ? [f.pick] : [])); if (f.pick && f.boxes) f.cols.push(SC.solidAt(f.x, f.y, f.z, f.rot, f.pick, { ref: f, ghost: true }));
    return f;
  };

  /* ---------- doors ---------- */
  // SC.doorLooks[look](g, w, h, c) draws one leaf: hinge at x = 0, leaf towards +x, thickness around z = 0, bottom at y = 0.
  SC.doorLooks = SC.doorLooks || {};
  const plain = (col) => (g, w, h) => { K.box(g, w, h, 0.045, w / 2, 0, 0, K.mat(col, { rough: 0.55 })); [-1, 1].forEach((s) => { K.box(g, 0.13, 0.02, 0.02, w - 0.11, 1.03, s * 0.055, K.mat('#b9bec0', { rough: 0.3, metal: 0.7 })); K.box(g, 0.035, 0.2, 0.008, w - 0.06, 0.93, s * 0.026, K.mat('#b9bec0', { rough: 0.3, metal: 0.7 })); }); };
  const framed = (col, gl) => (g, w, h) => { const m = K.mat(col, { rough: 0.45 }), b = 0.09; K.box(g, b, h, 0.05, b / 2, 0, 0, m); K.box(g, b, h, 0.05, w - b / 2, 0, 0, m); [[0, 0.12], [0.98, 0.09], [h - b, b]].forEach(([y, t]) => K.box(g, w - 2 * b, t, 0.05, w / 2, y, 0, m)); K.box(g, w - 2 * b, h - 0.2, 0.01, w / 2, 0.1, 0, gl || K.mat('#a9bcc6', { rough: 0.05, opacity: 0.18 })); [-1, 1].forEach((s) => K.box(g, 0.13, 0.02, 0.02, w - 0.1, 1.05, s * 0.055, K.mat('#b9bec0', { rough: 0.3, metal: 0.7 }))); };
  const LOOK0 = { white: plain('#dcd5c9'), wood: plain('#b06f2f'), wc: plain('#b58a55'), steel: plain('#26302b'), star: plain('#2a2d30'), barn: plain('#a3672d'), blast: plain('#d9cfa9'), fire: framed('#1d1a19'), exit: framed('#1d1a19'), glass: framed('#c9ccc9'), mesh: framed('#21352b') };
  function buildDoors() {
    P.cuts.forEach((c) => {
      if (!c.door) return;
      const al = c.run === 'x', T = c.T != null ? c.T : c.wall ? 0.05 : 0.11, frame = new THREE.Group(), tx = (n, fn) => (SC.tx ? RE.tx(n, fn) : fn()), dark = tx(c.lab ? 'door:frame-lab' : 'door:frame', () => K.mat(/white|wc|wood/.test(c.look) ? '#1f1c1a' : c.look === 'barn' ? '#8a5a2c' : '#1d1a19', { rough: 0.5 })), y0 = c.y0, H = c.y1 - c.y0, a = (al ? c.x : c.z) - c.w / 2, b = a + c.w, F = (u0, u1, y, h) => (al ? K.box(frame, u1 - u0, h, T * 2 + 0.03, (u0 + u1) / 2, y0 + y, c.z, dark) : K.box(frame, T * 2 + 0.03, h, u1 - u0, c.x, y0 + y, (u0 + u1) / 2, dark));
      F(a, a + 0.045, 0, H); F(b - 0.045, b, 0, H); F(a + 0.045, b - 0.045, H - 0.045, 0.045);
      // the stop the closed leaf rests against, on the side it does not open to: without it one looks through the slit around the leaf
      if (c.look !== 'blast') { const s0 = 0.027, s1 = Math.min(0.045, T + 0.012), sm = -c.into * (s0 + s1) / 2, S = (u0, u1, y, h) => (al ? K.box(frame, u1 - u0, h, s1 - s0, (u0 + u1) / 2, y0 + y, c.z + sm, dark) : K.box(frame, s1 - s0, h, u1 - u0, c.x + sm, y0 + y, (u0 + u1) / 2, dark)); S(a + 0.044, a + 0.057, 0, H - 0.046); S(b - 0.057, b - 0.044, 0, H - 0.046); S(a + 0.057, b - 0.057, H - 0.059, 0.013); }
      const fb = K.bake(frame); c.group.add(fb);
      if (al) { SC.solid(a, y0, c.z - T, a + 0.045, y0 + H, c.z + T); SC.solid(b - 0.045, y0, c.z - T, b, y0 + H, c.z + T); } else { SC.solid(c.x - T, y0, a, c.x + T, y0 + H, a + 0.045); SC.solid(c.x - T, y0, b - 0.045, c.x + T, y0 + H, b); }
      const n = c.double ? 2 : 1, lw = (c.w - 0.09) / n - 0.004, lh = H - 0.055, look = SC.doorLooks[c.look] || LOOK0[c.look] || LOOK0.wood, off = 0; c.leaves = [];
      for (let i = 0; i < n; i++) {
        const h = n === 2 ? (i ? -1 : 1) : c.hinge, g = new THREE.Group(); tx('door:' + c.look, () => look(g, lw, lh, c, i)); if (n === 2 && i === 1 && !/wood|blast/.test(c.look)) K.box(g, 0.03, lh - 0.01, 0.008, lw + 0.002, 0, c.into * (al ? 1 : -1) * 0.032, dark); /* covers the slit between two leaves */ const leaf = new THREE.Group(); const bk = K.bake(g); bk.traverse((m) => { if (m.isMesh) SC.patch(m.material); }); leaf.add(bk);
        // h = 1: hinge at the low end of the opening. The leaf is turned around instead of mirrored when it hangs at the high end.
        const u = h > 0 ? a + 0.047 : b - 0.047, base = al ? (h > 0 ? 0 : 180) : (h > 0 ? -90 : 90), dirSign = (al ? (h > 0 ? -1 : 1) : (h > 0 ? 1 : -1)) * c.into, x = al ? u : c.x, z = al ? c.z : u;
        const f = SC.fixture({ name: c.label && c.label !== 'star' ? c.label : c.number ? 'Door ' + c.number : 'Door', isDoor: true, cut: c, x, y: y0 + 0.008, z, rot: base, obj: leaf, lw, lh, base, sgn: dirSign, k: 0, room: c.a === SC.OUT ? c.b : c.a, boxes: [[lw, lh, 0.05, lw / 2, 0, 0]], pick: null, use: () => useDoor(c), hit: (q, r, v) => { SC.sound('knock', { at: [x, y0 + 1, z], vol: clamp(v / 8, 0.1, 1) }); } });
        Object.defineProperty(f, 'tip', { configurable: true, get: () => (c.locked ? 'Locked. E: knock' : c.opened ? 'E: close' : 'E: open') });
        f.obj.parent.remove(f.obj); f.obj.userData.moving = true; c.group.add(f.obj); c.leaves.push(f);
      }
      c.k = 0; if (c.open) { c.k = 1; c.opened = c.ajar = true; setDoor(c, 1); }
    });
  }
  function setDoor(c, k) { c.k = k; c.ajar = k > 0.02; c.leaves.forEach((f) => { f.rot = f.base + f.sgn * k * (c.max || 92); f.obj.rotation.y = f.rot * DEG; f.setBoxes([[f.lw, f.lh, 0.05, f.lw / 2, 0, 0]]); }); visDue = true; }
  function useDoor(c) {
    const at = [c.x, c.y0 + 1, c.z];
    if (c.locked) { SC.sound('knock', { at, n: 2 }); SC.say(c.lockText || 'Locked'); SC.emit('knock', c); return; }
    c.opened = !c.opened; if (c.stop) c.stop(); const k0 = c.k, k1 = c.opened ? 1 : 0; SC.sound(c.opened ? 'door' : 'doorclose', { at, look: c.look }); SC.emit('door', c);
    let t = 0, jam = 0; const dur = c.look === 'blast' ? 1.8 : 0.55, off = SC.tick((dt) => { const was = c.k, t1 = Math.min(1, t + dt / dur); setDoor(c, k0 + (k1 - k0) * t1 * t1 * (3 - 2 * t1)); if (SC.doorStuck(c.leaves)) { const me = squeeze() > 0.06; setDoor(c, was); jam += dt; if (k1 && me && jam > 0.5) { off(); c.stop = null; useDoor(c); } return; } /* it opens onto the player, who is caught in a corner: back again */ t = t1; if (t >= 1) { off(); c.stop = null; } }); c.stop = off;
  }
  // Somebody stands where the leaf goes: the player, or a friend (his place on this computer). The door waits, so nobody ends up inside a closed door.
  SC.doorStuck = (leaves) => squeeze() > 0.06 || !!(SC.net && SC.net.players) && [...SC.net.players.values()].some((p) => leaves.some((f) => (f.cols || []).some((o) => { if (o.y + o.hy < p.pos.y + 0.3 || o.y - o.hy > p.pos.y + 1.5) return false; const dx = p.pos.x - o.x, dz = p.pos.z - o.z; return Math.abs(dx * o.c - dz * o.s) < o.hx + 0.14 && Math.abs(dx * o.s + dz * o.c) < o.hz + 0.14; })));
  SC.useDoor = useDoor; SC.setDoor = setDoor;

  /* ---------- physics near the player ---------- */
  let C = null, world = null, active = new Set(), acc = 0, needT = 0;
  function solidBody(o) { if (o.b) return; const b = new C.Body({ mass: 0 }); b.addShape(new C.Box(new C.Vec3(o.hx, o.hy, o.hz))); b.position.set(o.x, o.y, o.z); if (o.s) b.quaternion.setFromAxisAngle(new C.Vec3(0, 1, 0), Math.atan2(o.s, o.c)); b.col = o; b.material = world.defaultMaterial; if (o.ref && o.ref.kind === 'fixture') b.fix = o.ref; o.b = b; world.addBody(b); }
  function body(rec) {
    if (rec.b || rec.gone || rec.follow) return rec.b; // follow: another computer moves it
    const s = rec.size, d = rec.def, b = new C.Body({ mass: rec.fixed ? 0 : rec.mass }), g = 0.004;
    if (d.round === 'ball') b.addShape(new C.Sphere(s.h / 2)); else if (d.round === 'cyl' || (SC.roundTypes && SC.roundTypes.has(rec.type))) { const q = new C.Quaternion(); q.setFromAxisAngle(new C.Vec3(1, 0, 0), -PI / 2); b.addShape(new C.Cylinder(Math.min(s.w, s.d) / 2, Math.min(s.w, s.d) / 2, s.h - g, 10), new C.Vec3(0, 0, 0), q); }
    else shapesOf(rec).forEach(([w, h, dd, x, y, z]) => b.addShape(new C.Box(new C.Vec3(Math.max(0.004, w / 2 - g), Math.max(0.004, h / 2 - g), Math.max(0.004, dd / 2 - g))), new C.Vec3(x, y + h / 2 - s.h / 2, z)));
    if (rec.obj) { b.quaternion.set(rec.quat.x, rec.quat.y, rec.quat.z, rec.quat.w); T1.set(0, s.h / 2, 0).applyQuaternion(rec.quat); b.position.set(rec.x + T1.x, rec.y + T1.y, rec.z + T1.z); } else { b.quaternion.setFromAxisAngle(new C.Vec3(0, 1, 0), rec.rot * DEG); b.position.set(rec.x, rec.y + s.h / 2, rec.z); }
    b.linearDamping = d.round === 'ball' ? 0.12 : 0.04; b.angularDamping = d.round === 'ball' ? 0.22 : d.roll ? 0.05 : 0.12; b.allowSleep = true; b.sleepSpeedLimit = 0.16; b.sleepTimeLimit = 0.35; b.rec = rec; b.material = world.defaultMaterial; if (d.bounce) b.material = d.bounce > 0.6 ? bouncy : springy;
    b.addEventListener('collide', (e) => { let v = 0; try { v = Math.abs(e.contact.getImpactVelocityAlongNormal()); } catch (x) { return; } if (v < 0.5) return; hits.push([rec, e.body, v]); });
    rec.b = b; world.addBody(b); if (!rec.fixed) b.sleep(); return b;
  }
  const hits = []; let bouncy, springy;
  SC.bodyOf = (r) => body(r); SC.unbody = (r) => { if (r.b) { world.removeBody(r.b); r.b = null; } active.delete(r); };
  function drop(o) { if (o.kind === 'thing') { if (o.b) { if (o.obj) keep(o); world.removeBody(o.b); o.b = null; } } else if (o.b) { world.removeBody(o.b); o.b = null; } }
  function keep(rec) { const b = rec.b, q = rec.quat; q.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); T1.set(0, -rec.size.h / 2, 0).applyQuaternion(q); rec.x = b.position.x + T1.x; rec.y = b.position.y + T1.y; rec.z = b.position.z + T1.z; rec.obj.position.set(rec.x, rec.y, rec.z); rec.obj.quaternion.copy(q); }
  function refresh() { // which walls and things take part
    const want = new Set(), p = pl.pos, add = (x, z, r, y) => SC.near(x, z, r, (o) => { if (o.ghost || o.y - o.hy > y + 4.5 || o.y + o.hy < y - 3) return; if (o.ref && o.ref.kind === 'thing') want.add(o.ref); else want.add(o); });
    add(p.x, p.z, 5, p.y); loose.forEach((r) => { if (r === held || (r.b && r.b.sleepState !== 2)) add(r.x, r.z, 2.6, r.y); if (Math.abs(r.x - p.x) < 7 && Math.abs(r.z - p.z) < 7 && Math.abs(r.y - p.y) < 5) want.add(r); else if (r.b && r.b.sleepState !== 2) want.add(r); });
    if (held) want.add(held);
    active.forEach((o) => { if (!want.has(o) || o.gone) drop(o); }); want.forEach((o) => { if (o.kind === 'thing') body(o); else if (o.keys) solidBody(o); }); active = want;
  }
  // cannon looks only at where a thing is, not at the way it came: a small fast thing would jump through a wall or a closed door.
  // So a thing that would skip is stopped where its path first meets something solid, and bounced from there.
  function sweep(h) {
    loose.forEach((r) => { const b = r.b; if (!b || r === held || b.sleepState === 2 || !b.mass) return; const v = b.velocity, dx = v.x * h, dy = v.y * h, dz = v.z * h, m = Math.min(r.size.w, r.size.h, r.size.d) / 2; if (dx * dx + dy * dy + dz * dz < Math.pow(Math.min(m, 0.05) + 0.02, 2)) return;
      const p = b.position; let best = 1, at = null;
      SC.near(p.x + dx / 2, p.z + dz / 2, 0.3, (o) => { if (o.ghost || o.walk || (o.ref && o.ref.kind === 'thing')) return; const x = p.x - o.x, z = p.z - o.z, t = rayBox(x * o.c - z * o.s, p.y - o.y, x * o.s + z * o.c, dx * o.c - dz * o.s, dy, dx * o.s + dz * o.c, o.hx + m, o.hy + m, o.hz + m); if (t > 0 && t < best) { best = t; at = o; } });
      if (!at) return; p.x += dx * best; p.y += dy * best; p.z += dz * best;
      const o = at, x = p.x - o.x, z = p.z - o.z, l = [x * o.c - z * o.s, p.y - o.y, x * o.s + z * o.c], gap = [o.hx, o.hy, o.hz].map((q, i) => q + m - Math.abs(l[i])), k = gap.indexOf(Math.min(...gap)), sg = Math.sign(l[k]) || 1, n = k === 0 ? [o.c * sg, 0, -o.s * sg] : k === 1 ? [0, sg, 0] : [o.s * sg, 0, o.c * sg], vn = v.x * n[0] + v.y * n[1] + v.z * n[2];
      if (vn >= 0) return; const e = (r.def.bounce || 0.2) + 1; v.x = (v.x - e * vn * n[0]) * 0.8; v.y = (v.y - e * vn * n[1]) * 0.8; v.z = (v.z - e * vn * n[2]) * 0.8; if (-vn > 0.5) hits.push([r, { fix: o.ref }, -vn]); });
  }
  function physics(dt) {
    needT -= dt; if (needT <= 0) { needT = 0.12; refresh(); }
    let fast = 0; loose.forEach((r) => { if (r.b && r.b.sleepState !== 2) fast = Math.max(fast, r.b.velocity.norm()); });
    const h = fast > 5 ? 1 / 120 : 1 / 60; acc += dt; let n = 0;
    while (acc >= h && n++ < 6) { if (held) carry(); sweep(h); world.step(h); acc -= h; } if (n >= 6) acc = 0;
    hits.splice(0).forEach(([r, o, v]) => { const other = o.rec || o.fix; if (r.gone) return; if (r.b && r.b.mass > 0 && !r.obj && r.b.sleepState !== 2) promote(r); if (r !== held) SC.emit('hit', { rec: r, speed: v, other, body: o }); if (r.def.hit) r.def.hit(r, v, other); if (other && other.kind === 'fixture' && other.hit && v > 1) other.hit(other, r, v); });
    active.forEach((r) => { if (r.kind !== 'thing' || !r.b || r.fixed) return; if (r.b.sleepState === 2) { if (r.moving) { keep(r); r.moving = false; r.room = SC.roomAt(r.x, r.y + 0.2, r.z) || SC.OUT; } return; } if (!r.obj) { const q = r.b.position; if (Math.hypot(q.x - r.x, q.y - r.size.h / 2 - r.y, q.z - r.z) < 0.004) return; promote(r); needT = 0; } r.moving = true; keep(r); if (r.y < (SC.plan.town ? -90 : -12)) { SC.emit('lost', r); r.b.position.set(pl.pos.x, pl.pos.y + 1.2, pl.pos.z); r.b.velocity.set(0, 0, 0); } });
  }

  /* ---------- player ---------- */
  const pl = (SC.player = { pos: new THREE.Vector3(-3, 0, -7), vel: new THREE.Vector3(), vy: 0, yaw: -PI / 2, pitch: -0.05, eye: 1.65, speed: 2.6, run: 5, ground: true, seat: null, room: null, crouch: false, hooks: [] });
  const keys = (SC.keys = new Set()), stick = (SC.stick = { x: 0, z: 0 });
  const free = (o) => o.walk || o.ghost || (o.ref && o.ref.kind === 'thing' && o.ref === held);
  function pushOut(p, y) { // the player is an upright cylinder against yaw boxes
    const top = y + (pl.crouch ? 1.05 : 1.7);
    SC.near(p.x, p.z, R0 + 0.05, (o) => {
      if (free(o) || o.y + o.hy < y + 0.32 || o.y - o.hy > top) return;
      const dx = p.x - o.x, dz = p.z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c, qx = clamp(lx, -o.hx, o.hx), qz = clamp(lz, -o.hz, o.hz); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez), push;
      if (d >= R0) return; if (d < 1e-5) { const a = o.hx - Math.abs(lx), b = o.hz - Math.abs(lz); if (a < b) { ex = Math.sign(lx) || 1; ez = 0; push = a + R0; } else { ex = 0; ez = Math.sign(lz) || 1; push = b + R0; } } else { ex /= d; ez /= d; push = R0 - d; }
      const r = o.ref; if (r && r.kind === 'thing' && !r.fixed && r.b && r.mass < 45) shove(r, -(ex * o.c + ez * o.s), -(-ex * o.s + ez * o.c));
      p.x += (ex * o.c + ez * o.s) * push; p.z += (-ex * o.s + ez * o.c) * push;
    });
    loose.forEach((r) => { if (r === held || r.gone || Math.abs(r.x - p.x) > 1.6 || Math.abs(r.z - p.z) > 1.6) return; const h = Math.max(r.size.h, r.size.w * 0.5), rad = Math.min(r.size.w, r.size.d) * 0.45; if (r.y + h < y + 0.05 || r.y > top) return; const dx = p.x - r.x, dz = p.z - r.z, d = Math.hypot(dx, dz) || 1e-3, m = R0 + rad; if (d >= m) return; shove(r, -dx / d, -dz / d); if (r.mass > 3 && h > 0.35) { p.x += dx / d * (m - d) * 0.7; p.z += dz / d * (m - d) * 0.7; } });
  }
  // how deep the player would still stick in something after being pushed out: a door waits instead of squeezing him into a wall
  function squeeze() { const p = pl.pos.clone(), y = pl.pos.y, top = y + (pl.crouch ? 1.05 : 1.7); let m = 0; for (let i = 0; i < 4; i++) pushOut(p, y); SC.near(p.x, p.z, R0 + 0.05, (o) => { if (free(o) || o.y + o.hy < y + 0.32 || o.y - o.hy > top) return; const dx = p.x - o.x, dz = p.z - o.z, ex = Math.abs(dx * o.c - dz * o.s) - o.hx, ez = Math.abs(dx * o.s + dz * o.c) - o.hz; m = Math.max(m, R0 - (ex < 0 && ez < 0 ? Math.max(ex, ez) : Math.hypot(Math.max(ex, 0), Math.max(ez, 0)))); }); return m; }
  function shove(r, x, z) { if (!r.b) return; const v = pl.vel.x * x + pl.vel.z * z; if (v < 0.15) return; const k = v * clamp(1.15 - r.mass / 45, 0.08, 1) * (r.def.round === 'ball' ? 1.5 : r.def.roll ? 0.9 : 0.55), cur = r.b.velocity.x * x + r.b.velocity.z * z; if (cur > k) return; r.b.wakeUp(); r.b.velocity.x += x * (k - cur); r.b.velocity.z += z * (k - cur); if (r.def.round === 'ball') r.b.velocity.y += 0.25 * k; }
  function move(dt) {
    const has = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0); let f = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown') - stick.z, s = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + stick.x; const L = Math.hypot(f, s); if (L > 1) { f /= L; s /= L; }
    if (pl.seat) { if (L > 0.3 || keys.has('Space')) { if (pl.seatT > 0.4) SC.stand(); } else { pl.seatT += dt; const q = pl.seat; pl.pos.x += (q.x - pl.pos.x) * Math.min(1, dt * 9); pl.pos.z += (q.z - pl.pos.z) * Math.min(1, dt * 9); pl.eyeY = q.y; pl.vel.set(0, 0, 0); return; } }
    for (const h of pl.hooks) if (h(dt, f, s)) return; // a vehicle or lift has taken over
    const c = (pl.crouch = keys.has('KeyC') || pl.forceCrouch), v = c ? 1.3 : keys.has('ShiftLeft') || keys.has('ShiftRight') || pl.sprint ? pl.run : pl.speed, sin = Math.sin(pl.yaw), cos = Math.cos(pl.yaw), k = 1 - Math.exp(-(pl.ground ? 12 : 3) * dt);
    pl.vel.x += ((-sin * f + cos * s) * v - pl.vel.x) * k; pl.vel.z += ((-cos * f - sin * s) * v - pl.vel.z) * k;
    if (pl.boost > 1 && !c) { const q = Math.hypot(pl.vel.x, pl.vel.z), m = v * pl.boost, g = Math.hypot(f, s); if (g > 0.1 && q < m) { const k2 = 1 + Math.min(m / Math.max(q, 0.5) - 1, dt * 9); pl.vel.x *= k2; pl.vel.z *= k2; } } // energy drink, js/mod/shop.js
    const sx = pl.pos.x, sz = pl.pos.z, steps = Math.max(1, Math.ceil(Math.hypot(pl.vel.x, pl.vel.z) * dt / 0.12));
    for (let i = 0; i < steps; i++) { const ox = pl.pos.x, oz = pl.pos.z; pl.pos.x += pl.vel.x * dt / steps; pl.pos.z += pl.vel.z * dt / steps; pushOut(pl.pos, pl.pos.y); if (SC.floorAt(pl.pos.x, pl.pos.z, pl.pos.y) === -Infinity) { pl.pos.x = ox; pl.pos.z = oz; } }
    const g = SC.floorAt(pl.pos.x, pl.pos.z, pl.pos.y, pl.ground ? 0.55 : 0.3);
    if (pl.ground && pl.vy <= 0 && pl.pos.y - g < 0.5) { const slope = g - SC.floorAt(sx, sz, pl.pos.y, 0.55); if (Math.abs(slope) <= Math.min(0.12, 1.4 * Math.hypot(pl.pos.x - sx, pl.pos.z - sz))) pl.pos.y += slope * 0.65; const d = g - pl.pos.y; pl.pos.y += Math.abs(d) < 0.002 ? d : d * Math.min(1, dt * 16); } else {
      const was = pl.vy, oy = pl.pos.y; pl.vy -= 9.82 * dt; pl.pos.y += pl.vy * dt; if (pl.pos.y <= g) { if (!pl.ground && g - oy > 0.02) camOff = oy - g; pl.pos.y = g; pl.vy = 0; if (!pl.ground && was < -2.5) SC.sound('land', { vol: clamp(-was / 9, 0.2, 1) }); pl.ground = true; } else pl.ground = false;
    }
    if (pl.pos.y < (SC.plan.town ? -90 : -15)) SC.teleport(-3, 0, -7);
    const sp = Math.hypot(pl.vel.x, pl.vel.z); if (pl.ground && sp > 0.6) { stepD += sp * dt; if (stepD > (sp > 3.6 ? 1.15 : 0.78)) { stepD = 0; const r = pl.room; SC.sound('step', { vol: sp > 3.6 ? 0.5 : 0.28, floor: r && !r.outdoor ? r.floor : 'grass' }); } }
    bob += sp * dt;
  }
  let stepD = 0, bob = 0, eyeNow = 1.65, camOff = 0;
  SC.jump = () => { if (pl.seat) { SC.stand(); return; } if (pl.ground) { pl.vy = 3.4; pl.ground = false; pl.pos.y += 0.01; } };
  SC.teleport = (x, y, z, yaw) => { if (SC.remoteUse) return; SC.stand(); pl.pos.set(x, y, z); pl.vel.set(0, 0, 0); pl.vy = 0; pl.ground = true; if (yaw != null) pl.yaw = yaw; needT = 0; visDue = true; eyeNow = pl.eye; };
  SC.sit = (x, y, z, yaw, o) => { if (SC.remoteUse) return; const was = pl.seat; if (!was) pl.back = pl.pos.clone(); else { pl.seat = null; if (was.leave) was.leave(); } /* from one seat to the next: the first one is free again */ pl.seat = Object.assign({ x, y, z, yaw }, o); pl.seatT = 0; if (yaw != null) turnTo(yaw); SC.sound('sit', { at: [x, y, z], vol: 0.4 }); };
  SC.stand = () => { if (SC.remoteUse || !pl.seat) return; const s = pl.seat; pl.seat = null; if (pl.back) { pl.pos.x = pl.back.x; pl.pos.z = pl.back.z; pl.pos.y = pl.back.y; } if (s.leave) s.leave(); };
  function turnTo(yaw) { const a = pl.yaw, d = Math.atan2(Math.sin(yaw - a), Math.cos(yaw - a)); SC.animate(0.35, (k) => { pl.yaw = a + d * k; }); }
  SC.look = (dx, dy, s) => { pl.yaw -= dx * s; pl.pitch = clamp(pl.pitch - dy * s, -1.5, 1.5); };

  /* ---------- aiming ---------- */
  const ro = V(), rd = V(), lo = V(), ld = V(), iq = new THREE.Quaternion();
  function rayBox(ox, oy, oz, dx, dy, dz, hx, hy, hz) { let t0 = 0, t1 = 1e9; for (const [o, d, h] of [[ox, dx, hx], [oy, dy, hy], [oz, dz, hz]]) { if (Math.abs(d) < 1e-8) { if (Math.abs(o) > h) return -1; continue; } let a = (-h - o) / d, b = (h - o) / d; if (a > b) { const t = a; a = b; b = t; } t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return -1; } return t0; }
  const DIR = new THREE.Vector3();
  // What is in front: {ref (thing | fixture | undefined for a wall), t, point, local (in the space of a fixture)}
  SC.pick = function (far, org, dir, solid) { // solid: only what stops a shot
    far = far || REACH; ro.copy(org || SC.camera.position); rd.copy(dir || DIR.set(0, 0, -1).applyQuaternion(SC.camera.quaternion)); let best = null, bt = far; const seen = new Set();
    for (let s = 0; s <= far + 1; s += 1) SC.near(ro.x + rd.x * s, ro.z + rd.z * s, 1, (o) => {
      if (seen.has(o)) return; seen.add(o); if ((o.ref && o.ref === held) || (solid && o.ghost)) return; const x = ro.x - o.x, z = ro.z - o.z;
      const t = rayBox(x * o.c - z * o.s, ro.y - o.y, x * o.s + z * o.c, rd.x * o.c - rd.z * o.s, rd.y, rd.x * o.s + rd.z * o.c, o.hx, o.hy, o.hz); if (t >= 0 && t < bt - (o.ghost ? -0.02 : 0)) { bt = t; best = { ref: o.ref, col: o, t }; }
    });
    loose.forEach((r) => { if (r === held || r.gone || Math.abs(r.x - ro.x) > far + 2 || Math.abs(r.z - ro.z) > far + 2) return; iq.copy(r.quat).invert(); lo.set(ro.x - r.x, ro.y - r.y, ro.z - r.z).applyQuaternion(iq); ld.copy(rd).applyQuaternion(iq); const e = Math.max(0.02, 0.07 - Math.min(r.size.w, r.size.h, r.size.d) / 2), t = rayBox(lo.x, lo.y - r.size.h / 2, lo.z, ld.x, ld.y, ld.z, r.size.w / 2 + e, r.size.h / 2 + e, r.size.d / 2 + e); if (t >= 0 && t < bt) { bt = t; best = { ref: r, t }; } });
    if (best && (!best.ref || (best.ref.kind === 'thing' && best.ref.fixed && !best.ref.def.use)) && !org) { // help with small things close to the crosshair
      let bd = 0.12; const try1 = (r, y) => { if (r.gone || r === held || r.fixed || Math.max(r.size.w, r.size.h, r.size.d) > 0.45) return; const x = r.x - ro.x, h = y - ro.y, z = r.z - ro.z, a = x * rd.x + h * rd.y + z * rd.z; if (a < 0.2 || a > best.t + 0.2) return; const d = Math.sqrt(Math.max(0, x * x + h * h + z * z - a * a)) - Math.min(r.size.w, r.size.h, r.size.d) / 2; if (d < bd) { bd = d; best.ref = r; } };
      const px = ro.x + rd.x * best.t, pz = ro.z + rd.z * best.t; SC.near(px, pz, 0.6, (o) => { if (o.ref && o.ref.kind === 'thing') try1(o.ref, o.y); }); loose.forEach((r) => try1(r, r.y + r.size.h / 2));
    }
    if (best) { best.point = new THREE.Vector3().copy(ro).addScaledVector(rd, best.t); const f = best.ref; if (f && f.kind === 'fixture') { const a = f.rot * DEG, c = Math.cos(a), s = Math.sin(a), x = best.point.x - f.x, z = best.point.z - f.z; best.local = { x: x * c - z * s, y: best.point.y - f.y, z: x * s + z * c }; } else if (f && f.x != null) best.local = { x: best.point.x - f.x, y: best.point.y - f.y, z: best.point.z - f.z }; }
    return best;
  };

  /* ---------- hands ---------- */
  let held = null, relYaw = 0, charge = 0, charging = false; const vA = V(), vB = V(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(); let aim = null, aimT = 0;
  Object.defineProperties(SC, { held: { get: () => (SC.remoteUse ? null : held) }, aim: { get: () => aim }, charge: { get: () => (charging ? charge : 0) }, world: { get: () => world }, CANNON: { get: () => C } });
  SC.canGrab = (r) => !!r && r.kind === 'thing' && !r.fixed && r.mass < 60 && !r.def.noGrab && !r.noGrab && !r.heldBy;
  SC.grab = function (r) { if (SC.remoteUse || held || !SC.canGrab(r) || pl.seat && r.mass > 8) return false; if (r.def.onGrab && r.def.onGrab(r) === false) return false; r.follow = false; promote(r); body(r); active.add(r); held = r; r.b.allowSleep = false; r.b.wakeUp(); const e = new THREE.Euler().setFromQuaternion(r.quat, 'YXZ'); relYaw = e.y - pl.yaw; SC.wakeNear(r); SC.sound('pick', { vol: 0.3 }); SC.emit('grab', r); needT = 0; return true; };
  SC.wakeNear = (r) => SC.near(r.x, r.z, Math.max(r.size.w, r.size.d) / 2 + 0.1, (o) => { const q = o.ref; if (q && q.kind === 'thing' && q !== r && !q.fixed && q.y > r.y - 0.05 && q.y < r.y + r.size.h + 0.15) { if (body(q)) { active.add(q); q.b.wakeUp(); } } });
  function letGo() { const r = held; if (!r) return null; held = null; charging = false; if (r.b) { r.b.allowSleep = true; r.b.wakeUp(); } SC.emit('release', r); return r; }
  SC.drop = () => { if (SC.remoteUse) return null; const r = letGo(); if (r && r.b) { r.b.velocity.scale(0.15, r.b.velocity); r.b.angularVelocity.set(0, 0, 0); } return r; };
  SC.throwHeld = function (p) { const r = letGo(); if (!r || !r.b) return; const v = (3 + 13 * p) / Math.sqrt(1 + r.mass / 6), b = r.b; vA.set(0, 0, -1).applyQuaternion(SC.camera.quaternion); b.velocity.set(vA.x * v + pl.vel.x * 0.7, vA.y * v + 0.9 + 0.7 * p, vA.z * v + pl.vel.z * 0.7); const s = (r.def.round === 'ball' ? -3 : 2 + 5 * p) / Math.sqrt(1 + r.mass / 3); b.angularVelocity.set(vA.z * s, 0, -vA.x * s); r.thrown = { x: r.x, y: r.y, z: r.z, t: SC.time }; SC.sound('throw', { vol: 0.25 + 0.4 * p }); SC.emit('throw', r, p); };
  const eA = new THREE.Euler();
  function carry() { const r = held, b = r.b, s = r.size; if (!b) return; vA.set(0, 0, -1).applyQuaternion(SC.camera.quaternion); const dist = 0.42 + Math.max(s.w, s.d) * 0.62 + s.h * 0.12 - charge * 0.12; vB.copy(SC.camera.position).addScaledVector(vA, dist); vB.y -= 0.17 + Math.min(0.5, s.h * 0.4); vB.y = Math.max(vB.y, pl.pos.y + s.h / 2 + 0.03); vB.x -= b.position.x; vB.y -= b.position.y; vB.z -= b.position.z; if (vB.length() > 2.4) { SC.drop(); return; } vB.multiplyScalar(14); const L = vB.length(); if (L > 10) vB.multiplyScalar(10 / L); b.velocity.set(vB.x + pl.vel.x, vB.y, vB.z + pl.vel.z); if (r.def.fire) qA.setFromEuler(eA.set(pl.pitch, pl.yaw, 0, 'YXZ')); else qA.setFromAxisAngle(Y, pl.yaw + relYaw + (r.spin || 0)); qB.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w).invert(); qA.multiply(qB); if (qA.w < 0) qA.set(-qA.x, -qA.y, -qA.z, -qA.w); const a = 2 * Math.acos(clamp(qA.w, -1, 1)), k = Math.sqrt(1 - qA.w * qA.w); if (k > 1e-3) b.angularVelocity.set(qA.x / k * a * 10, qA.y / k * a * 10, qA.z / k * a * 10); else b.angularVelocity.set(0, 0, 0); }
  const stunned = () => (SC.fight && SC.fight.down) || (SC.nuke && SC.nuke.away); // knocked out, or looking at the school from outside
  SC.press = () => { if (stunned()) return; if (held && held.def.fire) { SC.trigger = true; return; } if (held) { charging = true; charge = 0; return; } const a = SC.pick(); if (SC.fight && SC.fight.press(a)) return; if (a && SC.canGrab(a.ref)) SC.grab(a.ref); else if (a && a.ref) SC.use(); };
  SC.trigger = false; // js/mod/blasters.js
  SC.release = () => { SC.trigger = false; if (charging && held) SC.throwHeld(charge < 0.12 ? 0.3 : charge); charging = false; charge = 0; };
  // E: use what is held if it can be used, otherwise what is in front
  SC.use = function () {
    if (stunned()) return;
    const a = SC.pick(), r = a && a.ref;
    const run = (o, u) => { if (SC.netUse) SC.netUse(o, a, u); else u(); SC.emit('use', o, a); }; // net.js shares some of these
    if (r && r.heldBy) return; if (r && !held && r.burn && r.burn.on) { SC.say('Careful, it is burning!'); return; }
    if (r && r.kind === 'fixture' && r.use) { run(r, () => r.use(r, a)); return; }
    if (held) { if (held.def.useHeld) { held.def.useHeld(held, a); SC.emit('use', held, a); } else SC.drop(); return; }
    if (!r) return; if (r.kind === 'thing') { if (r.def.use) run(r, () => r.def.use(r, a)); else if (SC.canGrab(r)) SC.grab(r); }
  };
  SC.tipFor = function (a) { const r = a && a.ref; if (!held && r && r.heldBy) return { name: r.name, tip: 'Somebody is holding this' }; if (!held && r && r.burn && r.burn.on) return { name: r.name, tip: 'It is burning!' }; if (held && held.def.fire) return { name: held.name, tip: 'click: shoot, E: reload, Q: put down', held: true }; if (held) { const u = held.def.useHeld ? (held.def.heldTip || 'E: use') + ', ' : ''; return { name: held.name, tip: u + 'hold the button to throw, Q: put down', held: true }; } if (!r) return null; const f = (t) => (typeof t === 'function' ? t(r, a) : t); if (r.kind === 'fixture') { const t = f(r.tip); return r.use || t ? { name: f(r.name), tip: t || 'E: use' } : null; } const g = SC.canGrab(r), t = f(r.def.tip); if (!g && !r.def.use) return null; return { name: r.name, tip: [r.def.use ? t || 'E: use' : null, g ? 'click: pick up' : null].filter(Boolean).join(', ') }; };

  /* ---------- filling the rooms ---------- */
  const fills = {}; // room id -> [fn]
  // SC.fill('G-284', (R) => {...}) or a function (room) => boolean, or a list of ids. Coordinates in R are metres from the north-west corner.
  SC.fill = (sel, fn, prio) => { const m = /\/([\w-]+)\.js/.exec((document.currentScript || {}).src || ''); (fills.list = fills.list || []).push({ sel, fn, prio: prio || 0, mod: 'mod:' + (m ? m[1] : 'other') }); };
  function helper(r) {
    return { r, w: r.x1 - r.x0, d: r.z1 - r.z0, h: r.h, x0: r.x0, z0: r.z0, y0: r.y, rng: SC.rng(SC.hash(r.id)),
      put: (t, x, y, z, rot, o) => SC.put(t, r.x0 + x, r.y + y, r.z0 + z, rot, o, r),
      fixture: (f) => SC.fixture(Object.assign({}, f, { x: r.x0 + f.x, y: r.y + (f.y || 0), z: r.z0 + f.z, room: r })),
      // still scenery: build(g) draws into a group whose origin is the room corner. boxes = colliders [x0,y0,z0,x1,y1,z1] in room coordinates
      scene: (build, boxes) => { const g = new THREE.Group(); build(g, K); const b = K.bake(g); b.traverse((m) => { if (m.isMesh) { SC.patch(m.material); m.castShadow = false; } }); b.position.set(r.x0, r.y, r.z0); b.updateMatrixWorld(true); (r.arch || r.group).add(b); (boxes || []).forEach((q) => SC.solid(r.x0 + q[0], r.y + q[1], r.z0 + q[2], r.x0 + q[3], r.y + q[4], r.z0 + q[5])); return b; },
      // moving or glowing scenery that must not be merged
      add: (obj, x, y, z, rot) => { RE.sfFill(obj); obj.position.set(r.x0 + (x || 0), r.y + (y || 0), r.z0 + (z || 0)); if (rot) obj.rotation.y = rot * DEG; obj.traverse((m) => { if (m.isMesh) SC.patch(m.material); }); r.props.add(obj); return obj; },
      solid: (a, b, c, d, e, f, o) => SC.solid(r.x0 + a, r.y + b, r.z0 + c, r.x0 + d, r.y + e, r.z0 + f, o), platform: (a, c, d, f, y) => { SC.addFloor(r.x0 + a, r.z0 + c, r.x0 + d, r.z0 + f, r.y + y); SC.solid(r.x0 + a, r.y, r.z0 + c, r.x0 + d, r.y + y, r.z0 + f, { walk: true }); },
      doors: P.cuts.filter((c) => c.door && (c.a === r || c.b === r)), cuts: r.links };
  }
  function fillRoom(r) { if (r.filled) return; r.filled = true; if (SC.bare && SC.bare(r)) return; const R = helper(r); (fills.list || []).filter((f) => (typeof f.sel === 'function' ? f.sel(r) : Array.isArray(f.sel) ? f.sel.indexOf(r.id) >= 0 : f.sel === r.id)).sort((a, b) => a.prio - b.prio).forEach((f) => { const was = filling; filling = r; try { if (SC.tx) RE.tx(f.mod, () => f.fn(R, r)); else f.fn(R, r); } catch (e) { console.error('fill ' + r.id, e); } finally { filling = was; } }); }
  function reveal(r) { if (r.live) return; fillRoom(r); r.live = true; const l = r.pending || []; r.pending = null; instance(r, l); }
  SC.reveal = reveal; SC.fillRoom = fillRoom;

  /* ---------- loop ---------- */
  let visDue = true, visT = 0, last = 0, lastPos = V(); SC.time = 0; SC.paused = false;
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4();
  function frame(now) {
    SC.raf = requestAnimationFrame(frame); const dt = clamp((now - last) / 1000, 0.001, 0.05); last = now; if (SC.paused) { SC.camera.updateMatrixWorld(); SC.render(); return; } SC.step(dt); SC.render();
  }
  SC.step = function (dt) {
    SC.time += dt; move(dt); if (charging) charge = Math.min(1, charge + dt / 0.85);
    const cam = SC.camera; eyeNow += ((pl.crouch ? 0.95 : pl.eye) - eyeNow) * Math.min(1, dt * 10); camOff *= Math.exp(-dt / 0.04); cam.position.set(pl.pos.x, pl.seat ? cam.position.y + (pl.seat.y - cam.position.y) * Math.min(1, dt * 9) : pl.pos.y + eyeNow + camOff + (pl.ground && !SC.reduced ? Math.sin(bob * 7) * 0.012 : 0), pl.pos.z); cam.rotation.set(pl.pitch, pl.yaw, pl.roll || 0, 'YXZ'); cam.updateMatrixWorld();
    const r = SC.roomAt(pl.pos.x, pl.pos.y + 0.4, pl.pos.z) || SC.OUT; if (r !== pl.room) { const o = pl.room; pl.room = r; visDue = true; SC.emit('room', r, o); }
    physics(dt); for (const f of ticks.slice()) { try { f(dt, SC.time); } catch (e) { console.error('tick', e); ticks.splice(ticks.indexOf(f), 1); } }
    visT -= dt; if (visDue || (visT <= 0 && lastPos.distanceToSquared(pl.pos) > 0.6)) { visDue = false; visT = 0.25; lastPos.copy(pl.pos); SC.updateVisible(r, pl.pos.x, pl.pos.z); }
    aimT -= dt; if (aimT <= 0) { aimT = 0.08; aim = SC.pick(); SC.emit('aim', aim); }
  };
  SC.render = function () {
    const cam = SC.camera; pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
    SC.updateDrawn(pl.room || SC.OUT);
    // only what is drawn needs fresh matrices
    SC.scene.children.forEach((o) => { if (o.visible) o.updateMatrixWorld(); });
    P.rooms.forEach((r) => { if (r.inst && r.props.visible && r.draw) r.inst.forEach((m) => { m.visible = frustum.intersectsBox(m.userData.box); }); });
    loose.forEach((r) => { if (r.obj) r.obj.visible = r === held || (r.room === SC.OUT ? !!SC.OUT.draw : r.room.draw > 1) || r.moving; });
    if (SC.warm && !SC.warm.ok()) return; // js/core/warm.js: the graphics card is not ready for this picture yet
    if (SC.preRender) SC.preRender(); // js/mod/hands.js
    if (SC.town && SC.town.ready) SC.town.frame(); // js/mod/town.js
    if (SC.cull) SC.cull(cam); // js/core/cull.js
    SC.renderer.render(SC.scene, cam);
  };

  /* ---------- start ---------- */
  SC.boot = function (box) {
    const ren = (SC.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!SC.shot })); ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, SC.maxPR || 1.5)); ren.outputEncoding = THREE.sRGBEncoding; ren.toneMapping = THREE.NoToneMapping; ren.setClearColor(0x8a857c, 1); /* neutral: hairline gaps do not flash. The sky is a dome made by js/mod/outside.js */ box.append(ren.domElement); SC.canvas = ren.domElement;
    const sc = (SC.scene = new THREE.Scene()); sc.matrixWorldAutoUpdate = sc.autoUpdate = false; SC.camera = new THREE.PerspectiveCamera(72, 1, 0.05, SC.plan.town ? 900 : 260); SC.loose = new THREE.Group(); sc.add(SC.loose); if (SC.plan.town) sc.fog = new THREE.Fog(new THREE.Color('#cfe1ee').convertSRGBToLinear(), 260, 760);
    sc.add(new THREE.HemisphereLight(0x8a8a8a, 0xffffff, 0.2)); const sun = (SC.sun = new THREE.DirectionalLight(0xfffaf2, 0.4)); sun.position.set(-5, 14, 6); const f = new THREE.DirectionalLight(0xf2f6ff, 0.18); f.position.set(6, -5, -7); sc.add(sun, f);
    const s = new THREE.Scene(), g = new THREE.BoxGeometry(10, 10, 10), b = (v) => new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.BackSide }); s.add(new THREE.Mesh(g, [b(0.55), b(0.62), b(0.68), b(0.24), b(0.62), b(0.55)])); const pg = new THREE.PMREMGenerator(ren); sc.environment = pg.fromScene(s, 0.03).texture; pg.dispose();
    const size = () => { const w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight; ren.setSize(w, h, false); SC.camera.aspect = w / h; SC.camera.fov = SC.fov || (w < h ? 84 : 72); SC.camera.updateProjectionMatrix(); }; size(); addEventListener('resize', size); if (window.ResizeObserver) new ResizeObserver(size).observe(box);
    C = window.CANNON; world = new C.World(); world.gravity.set(0, -9.82, 0); world.broadphase = new C.NaiveBroadphase(); world.solver.iterations = 16; world.solver.tolerance = 0.001; world.allowSleep = true; const m = world.defaultContactMaterial; m.friction = 0.42; m.restitution = 0.16; m.contactEquationStiffness = 2e7; m.contactEquationRelaxation = 4;
    bouncy = new C.Material('ball'); springy = new C.Material('spring'); world.addContactMaterial(new C.ContactMaterial(world.defaultMaterial, bouncy, { friction: 0.45, restitution: 0.76 })); world.addContactMaterial(new C.ContactMaterial(world.defaultMaterial, springy, { friction: 0.4, restitution: 0.45 }));
    SC.emit('before'); SC.buildWorld(); P.rooms.concat(SC.OUT).forEach((r) => { r.reveal = () => reveal(r); }); buildDoors(); SC.mergeTrim(); SC.emit('world'); P.rooms.filter((r) => r.custom || r.outdoor).concat(SC.OUT).forEach(fillRoom);
    reveal(SC.OUT); const q = P.rooms.slice(); let lazy = 0; SC.idle = SC.tick(() => { // the rest is furnished bit by bit, nearest first
      if (SC.playing && ++lazy % 5) return;
      if (!q.length) { SC.idle(); SC.emit('furnished'); return; } let bi = 0, bd = 1e9; q.forEach((r, i) => { const d = Math.hypot((r.x0 + r.x1) / 2 - pl.pos.x, (r.z0 + r.z1) / 2 - pl.pos.z) + Math.abs(r.y - pl.pos.y) * 4; if (d < bd) { bd = d; bi = i; } }); reveal(q.splice(bi, 1)[0]); });
    SC.emit('ready');
  };
  SC.on('play', () => { SC.playing = true; });
  SC.start = () => { last = performance.now(); if (!SC.raf) SC.raf = requestAnimationFrame(frame); };
})();
