/* Locked rooms. Every classroom, lab and workshop stays locked until the player finds the key fob on the white desk in the fab lab
   office. Storerooms, teachers' offices and the reading room stay locked: the fob does not open them. */
(function () {
  const SC = window.SC, K = SC.K, PI = Math.PI;
  const FOB = /^(classroom|elab|workshop)$/; // kinds of rooms the fob opens
  const SHUT = {}; // door name = room id
  [['G-279', 'G-275B', 'G-VZ2', 'G-E3', 'G-259B'].concat('Locked. This is a storeroom.'), ['G-283A', 'G-208', 'G-209', 'G-E1', 'G-E2', 'F-347'].concat('Locked. This is an office for teachers.'), ['F-CIT', 'Locked. The reading room is closed.']].forEach((l) => l.slice(0, -1).forEach((id) => { SHUT[id] = l[l.length - 1]; }));
  const doors = []; let has = false;

  SC.on('before', () => SC.plan.cuts.forEach((c) => {
    if (!c.door) return; const r = SC.plan.byId[c.name];
    if (SHUT[c.name]) { c.locked = true; c.lockText = SHUT[c.name]; } else if (r && FOB.test(r.kind)) { c.locked = true; c.fob = true; c.lockText = 'Locked. You need a key fob. Maybe there is one in the fab lab.'; doors.push(c); }
  }));
  // The locked door of a room, or null. The map asks this, so that nobody is put behind a locked door.
  SC.lockedDoor = (r) => SC.plan.cuts.find((c) => c.door && c.locked && c.name === r.id) || null;

  function found(rec) {
    if (has) return; has = true; doors.forEach((c) => { c.locked = false; });
    SC.sound('coin', { at: [rec.x, rec.y, rec.z], vol: 0.6 }); SC.after(0.25, () => SC.sound('beep', { vol: 0.5 })); SC.say('You found the key fob! It opens all classrooms, labs and workshops.'); SC.remove(rec); SC.emit('fob');
  }
  SC.on('door', (c) => { if (c.fob && c.opened) SC.sound('beep', { at: [c.x, c.y0 + 1.1, c.z], vol: 0.45 }); });

  SC.type('key_fob', { label: 'Key fob', size: [0.07, 0.014, 0.15], colors: { main: '#1f6fd0' }, mass: 0.05, sound: 'metal', tip: 'E: take it', use: found, onGrab(r) { found(r); return false; },
    build(g, w, h, d, S) {
      const m = S('main', { rough: 0.35 }), steel = K.mat('#b9bec0', { rough: 0.3, metal: 0.7 }), strap = K.mat('#f0c419', { rough: 0.7 });
      K.cyl(g, 0.02, h, 0, h / 2, 0.035, m, { seg: 20 }); K.box(g, 0.026, h, 0.03, 0, 0, 0.012, m); // drop-shaped tag
      K.cyl(g, 0.009, 0.001, 0, h + 0.0005, 0.036, K.mat('#eaf2fb', { rough: 0.4 }), { seg: 14 });
      K.torus(g, 0.014, 0.0016, 0, h / 2, -0.012, steel, { rot: [PI / 2, 0, 0] }); K.box(g, 0.022, 0.004, 0.05, 0, 0.002, -0.049, strap);
    } });
  const LABO = SC.plan.byId['G-LABO'];
  SC.fill('G-LABO', (R) => R.put('key_fob', 37.74 - LABO.x0, 0.842 - LABO.y, 8.52 - LABO.z0, 25), 9);
  SC.keyfob = { has: () => has, doors, shut: SHUT };
})();
