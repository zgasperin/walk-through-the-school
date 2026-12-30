/* Playing with friends: connection and what is shared.
   SC.net.host(look) / join(code, look) / leave() / kick(id) / setLook(look); SC.net.state, code, me, players; SC.on('net', e => ...).
   One player is the host, the others connect only to him and he passes everything on (PeerJS; ?net=local: BroadcastChannel, for tests).
   Every loose thing is moved by exactly one computer (who grabbed, threw or pushed it last). Everything received is checked.
   Alone, nothing here runs per frame and nothing contacts a server. */
(function () {
  const SC = window.SC, P = SC.plan, pl = SC.player;
  const LOCAL = new URLSearchParams(location.search).get('net') === 'local', CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', PRE = 'wtts1-', MAXP = 8, MAXLEN = 16000, DELAY = 120, TICK = 80;
  const players = new Map();
  const net = (SC.net = { state: 'off', code: '', me: null, players, stats: { out: 0, in: 0 } });
  const now = () => performance.now(), rand = (n) => { let s = ''; const b = new Uint8Array(1); while (s.length < n) { crypto.getRandomValues(b); if (b[0] < 248) s += CODE[b[0] % 31]; } return s; };
  const emit = (type, o) => SC.emit('net', Object.assign({ type }, o));
  const setState = (s) => { if (net.state !== s) { net.state = s; emit('state'); } };
  const live = () => net.state === 'host' || net.state === 'guest', isHost = () => net.state === 'host';

  /* ---------- names (never taken from the net) ---------- */
  const COLOURS = ['Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Orange', 'Pink', 'Grey'], ANIMALS = ['fox', 'owl', 'cat', 'bear', 'frog', 'panda', 'otter', 'hare'];
  net.nameOf = (l) => (SC.friends && SC.friends.name ? SC.friends.name(l) : COLOURS[l.colour % COLOURS.length] + ' ' + ANIMALS[l.animal % ANIMALS.length]);

  /* ---------- checking what comes in ---------- */
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, num = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), BAD = /^(__proto__|constructor|prototype)$/;
  const cleanLook = (l) => { const o = {}; ['animal', 'colour', 'skin', 'sleeve'].forEach((k) => { o[k] = isObj(l) && int(l[k], 0, 31) ? l[k] : 0; }); return o; };
  const NID = /^[A-Za-z0-9_:#~>+.-]{1,64}$/, isNid = (v) => typeof v === 'string' && NID.test(v), isId = (v) => typeof v === 'string' && /^p\d{1,6}$/.test(v);
  let box = null;
  function bounds() { if (box) return box; const b = [1e9, -16, 1e9, -1e9, 30, -1e9]; P.rooms.forEach((r) => { b[0] = Math.min(b[0], r.x0); b[2] = Math.min(b[2], r.z0); b[3] = Math.max(b[3], r.x1); b[5] = Math.max(b[5], r.z1); }); b[0] -= 30; b[2] -= 30; b[3] += 30; b[5] += 30; if (P.town) { b[0] = -520; b[1] = -95; b[2] = -525; b[3] = 570; b[4] = 60; b[5] = 565; } return (box = b); }
  const inside = (x, y, z) => { const b = bounds(); return num(x, b[0], b[3]) && num(y, b[1], b[4]) && num(z, b[2], b[5]); };
  const isPose = (p) => Array.isArray(p) && p.length === 7 && inside(p[0], p[1], p[2]) && p.slice(3).every((v) => num(v, -1.01, 1.01)) && Math.abs(Math.hypot(p[3], p[4], p[5], p[6]) - 1) < 0.05;
  const r3 = (v) => Math.round(v * 1000) / 1000, r4 = (v) => Math.round(v * 10000) / 10000;

  /* ---------- the world as it is here ---------- */
  const byNid = new Map(), fixNid = new Map(), gone = new Set(), fresh = [], mine = new Set(); // removed nids, things to announce, my own announced
  let fixAt = 0, furnished = false, seq = 0, applying = 0, used = [], doors = null, lit = null, fobRec = null;
  let lit0 = null;
  SC.on('world', () => { doors = P.cuts.map((c) => (c.door ? !!c.open : null)); lit = P.rooms.map((r) => r.lit !== false); lit0 = lit.slice(); });
  const index = (r) => { if (r.nid) { byNid.set(r.nid, r); if (r.type === 'key_fob') fobRec = r; } };
  SC.on('furnished', () => {
    furnished = true; SC.things.forEach((r) => { if (!r.nid && !r.late) r.nid = 'x:' + r.type + ':' + r.home.map((v) => Math.round(v * 100)).join(':'); else if (!r.nid && r.type === 'fn_cushion') r.nid = 'x:fn_cushion'; index(r); });
    SC.things.forEach(atHome);
  });
  // anything done in this page: who joins a room must have a school as it was built (see net.join)
  let touched = false, been = false;
  const touch = () => { touched = true; }, byPlay = () => { if (furnished && SC.playing && !applying) touched = true; };
  ['grab', 'throw', 'use', 'door'].forEach((e) => SC.on(e, touch));
  const waiting = new Map(); // nid -> events of the host for a thing that a replayed use has not made yet
  SC.on('put', (r) => {
    byPlay(); if (r.nid) { index(r); if (SC.useCtx) made.push(r); if (SC.remoteUse) theirs.push([r, SC.useCtx && SC.useCtx.by]); const w = waiting.get(r.nid); if (w) { waiting.delete(r.nid); setTimeout(() => { if (net.state === 'guest') w.forEach(([from, e]) => fromHostEvent(from, e)); }, 0); } } else if (furnished) fresh.push(r);
  });
  SC.on('remove', (r) => { byPlay(); if (!r.nid) return; byNid.delete(r.nid); mine.delete(r.nid); if (r.type === 'key_fob') return; gone.add(r.nid); if (furnished && live() && synced && !SC.remoteUse && !applying) say(['x', r.nid]); });
  const fixture = (nid) => { for (; fixAt < SC.fixtures.length; fixAt++) { const f = SC.fixtures[fixAt]; if (f.nid) fixNid.set(f.nid, f); } return fixNid.get(nid); };
  const UP = new THREE.Vector3(0, 1, 0), QA = new THREE.Quaternion(), QB = new THREE.Quaternion();
  const quatOf = (r) => r.quat || QA.setFromAxisAngle(UP, r.rot * Math.PI / 180);
  const poseOf = (r) => { const q = quatOf(r); return [r3(r.x), r3(r.y), r3(r.z), r4(q.x), r4(q.y), r4(q.z), r4(q.w)]; };
  const homeOf = (r) => { const h = r.home, q = QB.setFromAxisAngle(UP, h[3] * Math.PI / 180); return [h[0], h[1], h[2], q.x, q.y, q.z, q.w]; };
  const differs = (a, b, d) => Math.abs(a[0] - b[0]) > d || Math.abs(a[1] - b[1]) > d || Math.abs(a[2] - b[2]) > d || 1 - Math.abs(a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6]) > d / 40;
  // put a thing somewhere without physics
  function setPose(r, p) {
    if (!r.obj) SC.promote(r); SC.unbody(r); r.x = p[0]; r.y = p[1]; r.z = p[2]; r.quat.set(p[3], p[4], p[5], p[6]).normalize(); r.obj.position.set(r.x, r.y, r.z); r.obj.quaternion.copy(r.quat);
    if (!r.room || r.room.id !== 'LOCKER') r.room = SC.roomAt(r.x, r.y + 0.2, r.z) || SC.OUT;
  }
  const pinned = (r) => r.loosen || r.def.loosen || null; // a notice on the wall, a thing on a hook: fixed until somebody takes it, then it is loose for everybody
  const following = new Set();
  function unfollow(r) { r.follow = false; r.samples = null; r.moving = false; following.delete(r); }
  function follow(r, from) { r.owner = from; r.follow = true; r.sending = r.claimed = false; r.pending = 0; r.lastS = now(); r.samples = []; r.finT = -1; following.add(r); if (!r.obj) SC.promote(r); SC.unbody(r); }
  function letGoOf(r) { if (SC.held === r) { SC.drop(); r.netHeld = false; } }

  /* ---------- fixtures and things that are shared when used ---------- */
  const SHARED = new Set(['Steel cabinet', 'Closet', 'Window', 'Fridge', 'Water tap', 'Tap', 'Leaking tap', 'Wash basin', 'Toilet', 'Flush', 'Urinal', 'Hand dryer', 'Mirror lamps', 'Desk lamp', 'Reading lamp', 'Lantern', 'Lamp test board', 'Stage light', 'Smoke machine', 'Film projector', 'Overhead projector', 'Confetti cannon', 'Microwave', 'Globe', 'Model of the planets', 'Poster',
    'Desk drawer', 'Filing cabinet', 'Sample drawer', 'Tool drawer', 'Safe', 'Key cabinet', 'Old chest', 'Showcase', 'Curtains', 'Curtain', 'Curtain rope', 'Blackboard', 'Floor hatch', 'Folding wall', 'Trapdoor', 'Trapdoor lever', 'Fab lab', 'Office door',
    'Computer', 'Big screen', 'Television', 'Lectern', 'Bookshelf', 'Desk bell', 'School bell button', 'Lunch gong', 'Gong']);
  const SHARED_THINGS = new Set(['cupboard', 'monitor', 'tablet_keyboard', 'laptop', 'monitor_arm', 'pc_desktop', 'pc_tower', 'open_pc', 'magnifier_lamp', 'lattice_lamp', 'solder_station', 'solder_iron_stand', 'filter_unit', 'air_purifier', 'air_conditioner', 'reflow_oven', 'power_adapter_box']);
  // state of those that can tell it: a use that changed nothing is not sent, and one that is already so here is not run again
  const probe = (o) => (o.cells ? o.cells.map((q) => (q.open ? 'o' : 'c') + (q.locked ? 'l' : '') + (q.dig ? q.dig.join('') : '')).join('.') : o.isOpen ? (o.isOpen(0) ? 'o' : 'c') + (o.isOpen(1) ? 'o' : 'c') : null);
  function shareable(o) {
    if (!o || !o.nid) return false; if (o.kind === 'thing') return SHARED_THINGS.has(o.type) && !!o.def.use && (o.fixed || o.type === 'cupboard');
    return !!o.use && !o.isDoor && !!(o.cells || o.isOpen || o.shared || (typeof o.name === 'string' && SHARED.has(o.name)));
  }
  net.shareable = shareable;
  let made = [], theirs = [];
  const SHORT = new Set(['Urinal', 'Flush', 'Smoke machine', 'Confetti cannon', 'Globe', 'Model of the planets', 'Desk bell', 'Gong', 'Lunch gong', 'School bell button']); // over in a moment: nothing for those who join later
  const useLog = (ev, from) => { const o = byNid.get(ev[1]) || fixture(ev[1]); if (o && SHORT.has(o.name)) return; used.push([from, ev]); if (used.length > 400) used.shift(); };
  SC.netUse = function (o, a, run) {
    if (!shareable(o)) return run();
    const before = probe(o); if (before == null && SC.held) return run(); // using something with a full hand means something else there
    const put = mark(), l = (a && a.local) || { x: 0, y: 0, z: 0 }, p = (a && a.point) || l; made = []; SC.as(o, false, run);
    made.forEach((r) => { if (!r.gone) r.np = poseOf(r); }); made = [];
    const after = probe(o); if (before != null && before === after) return;
    const ev = ['u', o.nid, [l.x, l.y, l.z].map(r3), [p.x, p.y, p.z].map(r3), after || 0]; useLog(ev, net.me); put(ev);
  };
  function replay(ev, from) {
    const [, nid, l, p, want] = ev; if (!isNid(nid) || !Array.isArray(l) || l.length !== 3 || !l.every((v) => num(v, -40, 40)) || !Array.isArray(p) || p.length !== 3 || !p.every((v) => num(v, -200, 200)) || !(want === 0 || (typeof want === 'string' && want.length < 600))) return false;
    const o = byNid.get(nid) || fixture(nid); if (!shareable(o) || o.gone) return false;
    if (want && probe(o) === want) return true;
    const hit = { ref: o, t: 1, local: { x: l[0], y: l[1], z: l[2] }, point: new THREE.Vector3(p[0], p[1], p[2]) }; o.by = from; made = [];
    try { SC.as(o, true, () => { if (o.kind === 'thing') o.def.use(o, hit); else o.use(o, hit); }); } catch (e) { console.warn('net use ' + nid, e.message); }
    made.forEach((r) => { if (!r.gone) r.np = poseOf(r); }); made = []; return true;
  }

  /* ---------- doors, lights, key fob ---------- */
  function setDoor(i, v) {
    const c = P.cuts[i]; if (!c.leaves || !!c.opened === v || (c.locked && v)) return; doors[i] = v; const lock = c.locked; c.locked = false; SC.as(null, true, () => SC.useDoor(c)); c.locked = lock; // a locked door stays shut, whatever arrives
  }
  function setLit(i, v) { lit[i] = v; const r = P.rooms[i]; if ((r.lit !== false) !== v) SC.setLights(r, v); }
  function takeFob(from) {
    if (!SC.keyfob || SC.keyfob.has() || !fobRec) return; applying++; SC.as(null, true, () => SC.types.key_fob.onGrab(fobRec)); applying--;
    gone.delete(fobRec.nid); const p = players.get(from); if (p) SC.say(net.nameOf(p.look) + ' found the key fob. All classrooms, labs and workshops are open.', 5);
  }
  SC.on('fob', () => { if (live() && synced && !SC.remoteUse && !applying) say(['k']); });
  // A state that is the same for everybody, for things that are not simply used (lift, vehicles, secret bookcase ...).
  // net.share('lift', () => value, (value, from) => {...}): get() gives a small JSON value, set() CHECKS it (it comes from the net; return false to refuse) and shows it without effects on this player.
  const states = new Map();
  // at(value) (optional): [x,y,z] of what the value is about; a guest may then change it only from near there
  net.share = (key, get, set, at) => { const v = JSON.stringify(get()); states.set(key, { get, set, at, last: v, start: v }); };
  function setState2(key, v, from) {
    const q = typeof key === 'string' && states.get(key); if (!q || JSON.stringify(v === undefined ? null : v).length > 400) return false;
    let ok = false; try { ok = SC.as(null, true, () => q.set(v, from)) !== false; } catch (e) { console.warn('net share ' + key, e.message); } q.last = JSON.stringify(q.get()); return ok;
  }
  function watch() { // what changed here since the last look
    states.forEach((q, k) => { const v = q.get(), j = JSON.stringify(v); if (j !== q.last) { q.last = j; say(['v', k, v]); } });
    P.cuts.forEach((c, i) => { if (c.leaves && !!c.opened !== doors[i]) { doors[i] = !!c.opened; say(['d', i, +doors[i]]); } });
    P.rooms.forEach((r, i) => { const v = r.lit !== false; if (v !== lit[i]) { lit[i] = v; say(['i', i, +v]); } });
  }

  /* ---------- new things ---------- */
  // Only what the game itself makes while playing: these, and the small loose things of the school (drawers, boxes and bags give them back).
  const SPAWNS = new Set(('shop_energy shop_gum shop_crisps shop_choc shop_roll shop_water school_bag bl_zapper bl_rattler bl_thumper bl_paintbomb bl_slimebomb bl_confetti apple backpack ball_small banana banana_peel bandage_roll book bottle calculator cap chalk cup drink_can en_sheet eraser_sponge extinguisher2 fl_brush fl_driver fl_hammer fl_keyring fl_pliers fl_print fl_tape fl_wrench fn_ball fn_balloon fn_cushion fn_plane folder glass_cup h1_picture h1_sheet juice_box kt_coin kt_cup lib_paper lift_duck lk_duck lk_musicbox lk_note lk_oldsandwich lk_squeaky lunch_tray mug notebook of_coin of_cup of_driver of_key of_letter of_page of_roller of_sheet of_stamp of_wrench paper_ball paper_football paper_plane paper_towel pen pencil_case phone plant_loose plant_pot ruler_set rubik sandwich scarf school_bag scissors st_bunny st_chicken st_crown st_flowers st_foil st_tophat stapler tape_roll tennis_ball textbook umbrella2 umbrella2_open water_bottle wc_towel xmas_bauble').split(' '));
  const BIG = { h1_picture: 1.6, h1_sheet: 1, fl_print: 0.6, fn_balloon: 0.9, fn_ball: 0.3 }; // sizes made up while playing
  const PROPS = ['tx', 'c', 'v', 'i', 'n', 's', 'l', 'e', 't', 'f', 'live'], EXCLUDE = new Set(['key_fob', 'nuke_key', 'hydrant_nozzle', 'shard']), KEY = /^[A-Za-z0-9_]{1,12}$/, COLOR = /^#[0-9a-fA-F]{6}$/;
  const homes = new Map(), dims = (s) => [s.w, s.h, s.d].sort((a, b) => b - a);
  // how a type is at home: largest size, largest numbers, and whether it is a small loose thing
  function atHome(r) {
    if (r.late) return; let h = homes.get(r.type); if (!h) homes.set(r.type, (h = { size: [0, 0, 0], nums: {}, keys: new Set(), small: false }));
    const d = dims(r.size); d.forEach((v, i) => { h.size[i] = Math.max(h.size[i], v); }); if (!r.fixed && d[0] <= 0.65 && r.mass < 8) h.small = true;
    for (const [k, v] of Object.entries(r.it.props || {})) { h.keys.add(k); if (typeof v === 'number') h.nums[k] = Math.max(h.nums[k] || 0, Math.abs(v)); }
  }
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const known = (t) => typeof t === 'string' && has(window.RE.catalog, t) && !EXCLUDE.has(t) && (SPAWNS.has(t) || !!(homes.get(t) || {}).small);
  // the value of one prop of a type, or undefined: builders loop over numbers, so these must stay near what is usual
  function prop(type, k, v) {
    const cat = window.RE.catalog[type].props || {}, h = homes.get(type); if (BAD.test(k) || !KEY.test(k) || !(has(cat, k) || PROPS.includes(k) || (h && h.keys.has(k)))) return undefined;
    if (typeof v === 'boolean') return v;
    if (typeof v === 'string') { if (!/^[\w #.-]{0,24}$/.test(v)) return undefined; if (v.trim() === '' || isNaN(Number(v))) return v; if (typeof cat[k] === 'number') return undefined; }
    else if (typeof v !== 'number') return undefined;
    const most = Math.max(16, 1.5 * Math.max(Math.abs(Number(cat[k]) || 0), (h && h.nums[k]) || 0)); return Math.abs(Number(v)) <= most ? v : undefined;
  }
  function describe(r) {
    const o = { size: [r.size.w, r.size.h, r.size.d].map(r3), colors: {}, props: {}, mass: r3(r.mass), rot: r3(r.rot % 360) };
    for (const [k, v] of Object.entries(r.it.colors || {})) if (KEY.test(k) && COLOR.test(v)) o.colors[k] = v;
    for (const [k, v] of Object.entries(r.it.props || {})) if (Object.keys(o.props).length < 12 && prop(r.type, k, v) !== undefined) o.props[k] = v;
    return o;
  }
  function cleanOpts(type, o) {
    if (!known(type) || !isObj(o) || !Array.isArray(o.size) || o.size.length !== 3 || !o.size.every((v) => num(v, 0.0035, 3.001)) || !num(o.mass, 0.01, 90) || !num(o.rot, -360, 360) || !isObj(o.colors) || !isObj(o.props) || JSON.stringify(o).length > 1000) return null;
    const cat = dims(window.RE.catalog[type].size), h = homes.get(type), big = BIG[type] || 0, d = o.size.slice().sort((a, b) => b - a);
    if (d.some((v, i) => v > Math.max(1.5 * Math.max(cat[i], h ? h.size[i] : 0), big) + 0.005)) return null;
    const colors = {}, props = {}; if (Object.keys(o.props).length > 12 || Object.keys(o.colors).length > 12) return null;
    for (const [k, v] of Object.entries(o.colors)) { if (BAD.test(k) || !KEY.test(k) || typeof v !== 'string' || !COLOR.test(v)) return null; colors[k] = v; }
    for (const [k, v] of Object.entries(o.props)) { const q = prop(type, k, v); if (q === undefined) return null; props[k] = q; }
    return { size: o.size.slice(), colors, props, mass: o.mass, rot: o.rot };
  }
  net.spawnable = (r) => !!cleanOpts(r.type, describe(r)); // for net-test.mjs
  // second line: whatever got through must not be a heavy thing to draw
  function heavy(o) { let n = 0, v = 0; o.traverse((m) => { if (m.isMesh) { n++; v += m.geometry.attributes.position.count; } }); return n > 300 || v > 60000; }
  function make(nid, type, o, pose) {
    if (byNid.has(nid) || gone.has(nid)) return; const room = SC.roomAt(pose[0], pose[1] + 0.1, pose[2]) || SC.OUT, n = (room.inst || []).length, k = fresh.length;
    applying++; const r = SC.put(type, pose[0], pose[1], pose[2], o.rot, o, room); applying--; fresh.length = k; if (!r) return;
    r.nid = nid; byNid.set(nid, r); SC.promote(r); if (room.inst) room.inst.splice(n).forEach((m) => { room.props.remove(m); if (m.dispose) m.dispose(); });
    if (heavy(r.obj)) { applying++; SC.remove(r); applying--; return; }
    setPose(r, pose); r.np = pose;
  }
  function announce() {
    while (fresh.length) {
      const r = fresh[0]; if (r.gone || r.nid || !known(r.type)) { fresh.shift(); continue; }
      if (mine.size >= 120 || !cleanOpts(r.type, describe(r))) { fresh.shift(); continue; } // more, and odd things, stay on this computer
      fresh.shift(); r.nid = net.me + '~' + ++seq; byNid.set(r.nid, r); mine.add(r.nid); r.owner = net.me; r.np = poseOf(r); r.sending = SC.looseThings.has(r);
      say(['n', r.nid, r.type, describe(r), r.np]);
    }
  }

  /* ---------- what one person can do ---------- */
  // [a second, burst]: removing others' things, one's own, claiming, claiming far away (pushed by something), doors and uses, lights (a fire drill), shared states, new things, effects, map jumps, ignored messages
  const RATE = { rm: [3, 15], own: [10, 60], claim: [15, 60], far: [2, 30], act: [5, 20], light: [10, 40], state: [40, 120], spawn: [10, 160], fx: [5, 20], jump: [1, 2], bad: [5, 150], fire: [2, 10], shot: [14, 40], boom: [3, 9], punch: [4, 8], hp: [8, 30] };
  function take(who, k) { const [rate, burst] = RATE[k], t = now(), bk = who.bk || (who.bk = {}), b = bk[k] || (bk[k] = [burst, t]); b[0] = Math.min(burst, b[0] + (t - b[1]) / 1000 * rate); b[1] = t; if (b[0] < 1) return false; b[0]--; return true; }
  let lenient = 0, alive = 0;
  function beat() { const t = now(); if (alive && t - alive > 2000) lenient = t + 2000; alive = t; } // after a stall of this computer everything arrives at once
  // was this guest within R metres of there in the last seconds?
  const near = (p, x, y, z, R) => now() < lenient || p.trail.some((q) => Math.hypot(q[1] - x, q[3] - z) <= R && Math.abs(q[2] - y) <= 5);
  // ignore a message; back = what puts the sender right again. Far over the limits: out.
  function refused(l, back) { net.stats.refused = (net.stats.refused || 0) + 1; if (back) l.out.push(...back); if (!take(l, 'bad')) cut(l, 'flood'); }
  function cut(l, why) { send(l, ['no', why]); dropGuest(l); }
  function fall(r) { if (r.gone || r.fixed || r === SC.held) return; SC.bodyOf(r); if (r.b) r.b.wakeUp(); } // nobody moves it any more: it must not hang in the air
  function takeOver(r) { unfollow(r); r.heldBy = null; r.owner = net.me; r.sending = true; r.claimed = false; r.np = poseOf(r); say(['o', r.nid, 0, r.np]); fall(r); }

  /* ---------- connections ---------- */
  let T = null, run = 0, links = new Map(), hostLink = null, out = [], synced = false, look = cleanLook(), hostId = 'p0', nextP = 1, banned = new Set(), token = rand(16), seen = null;
  // one message to one link
  const send = (l, msg, u) => { const s = JSON.stringify(msg); if (s.length > MAXLEN) return; net.stats.out += s.length; l.send(s, u); };
  // a reliable event of mine: the host puts his id in front and queues it for every guest
  function say(ev) { if (isHost()) queue([net.me, ...ev]); else if (hostLink) out.push(ev); }
  // remembers this place in what goes out, for an event that must come before what happens next
  function mark() {
    if (isHost()) { const at = [...links.keys()].map((l) => [l, l.out.length]); return (ev) => at.forEach(([l, n]) => { if (l.id) l.out.splice(n, 0, [net.me, ...ev]); }); }
    const at = out.length; return (ev) => { if (hostLink && synced) out.splice(at, 0, ev); };
  }
  function queue(ev, except) { links.forEach((l) => { if (l.id && l !== except) l.out.push(ev); }); }
  function flush(l, list) {
    while (list.length && l) { let n = 0, size = 8; const part = []; while (n < list.length && n < 200) { const s = JSON.stringify(list[n]).length + 1; if (n && size + s > 12000) break; size += s; part.push(list[n++]); } list.splice(0, n); send(l, ['R', part]); if (n) break; }
  }
  const roster = () => [...players.values()].map((p) => [p.id, p.look, +p.host]);
  function addPlayer(id, lk, host) {
    const p = { id, host, look: cleanLook(lk), pos: new THREE.Vector3(0, -100, 0), yaw: 0, pitch: 0, crouch: false, sit: false, away: false, held: null, speed: 0, room: null, samples: [], hitAt: 0, trail: [], hp: 100 };
    players.set(id, p); emit('join', { player: p }); return p;
  }
  function removePlayer(id) {
    const p = players.get(id); if (!p) return; players.delete(id);
    byNid.forEach((r) => { if (r.heldBy === id) r.heldBy = null; if (r.owner === id) { if (isHost()) takeOver(r); else { unfollow(r); r.owner = null; } } });
    emit('leave', { player: p });
  }

  /* ---------- the host ---------- */
  function accept(link) {
    if (links.size > 16) { link.close(); return; }
    const l = Object.assign(link, { id: null, out: [], at: now(), seen: now(), rate: [0, 0, 0, 0], spawned: new Set() }); links.set(l, l);
    l.onmsg = (s, u) => fromGuest(l, s, u); l.onclose = () => dropGuest(l);
  }
  function dropGuest(l) { if (!links.delete(l)) return; l.close(); if (!l.id) return; const id = l.id; queue([hostId, 'q', id]); removePlayer(id); }
  function refuse(l, why) { send(l, ['no', why]); links.delete(l); setTimeout(() => l.close(), 400); }
  function fromGuest(l, s, u) {
    if (!links.has(l)) return; beat(); const t = now(); if (t - l.rate[0] > 10000) l.rate = [t, 0, 0, 0]; if (++l.rate[u ? 2 : 1] > (u ? 1000 : 600)) return cut(l, 'flood'); // over 10 s: after a stall it all comes at once
    if (typeof s !== 'string' || s.length > MAXLEN) return; net.stats.in += s.length; let m; try { m = JSON.parse(s); } catch (e) { return; } if (!Array.isArray(m)) return; l.seen = t;
    if (!l.id) {
      if (m[0] !== 'hello') return; const tok = typeof m[3] === 'string' ? m[3].slice(0, 32) : '';
      if (m[1] !== version()) return refuse(l, 'version'); if (banned.has(tok) || banned.has(l.key)) return refuse(l, 'kicked'); if (players.size >= MAXP - 1) return refuse(l, 'full');
      l.id = 'p' + nextP++; l.token = tok; send(l, ['welcome', l.id, net.me, roster().concat([[net.me, look, 1]])]);
      l.out = snapshot(); const p = addPlayer(l.id, m[2], false); l.p = p; queue([hostId, 'j', l.id, p.look], l); return;
    }
    const id = l.id, p = players.get(id); if (!p) return;
    if (m[0] === 'P') { if (state(p, m.slice(1))) links.forEach((q) => { if (q.id && q !== l) send(q, ['P', id, ...m.slice(1, 10)], true); }); return; }
    if (m[0] === 'S') { const ok = things(id, m[1], m[2]); if (ok.length) links.forEach((q) => { if (q.id && q !== l) send(q, ['S', id, m[1], ok], true); }); return; }
    if (m[0] === 'bye') return dropGuest(l);
    if (m[0] !== 'R' || !Array.isArray(m[1])) return; if (m[1].length > 250 || (l.rate[3] += m[1].length) > 1800) return cut(l, 'flood');
    for (const e of m[1]) { if (!Array.isArray(e) || e.length > 8 || !links.has(l)) continue; try { fromGuestEvent(l, p, e); } catch (x) { console.warn('net event', x.message); } }
  }
  function fromGuestEvent(l, p, e) {
    const id = l.id, pass = (ev) => queue([id, ...ev], l), back = (ev) => [[hostId, ...ev]];
    switch (e[0]) {
      case 'o': { const [, nid, held, pose] = e; if (!isNid(nid) || !(held === 0 || held === 1) || !isPose(pose)) return; const r = byNid.get(nid); if (!r || (r.fixed && !pinned(r))) return;
        if ((r.heldBy && r.heldBy !== id) || r === SC.held) { l.out.push([hostId, 'dn', nid, r === SC.held ? net.me : r.heldBy]); return; }
        const own = r.owner === id, close = near(p, r.x, r.y, r.z, 9);
        const ok = held ? close && near(p, pose[0], pose[1], pose[2], 9) && take(l, 'claim') : own ? take(l, 'claim') : Math.hypot(pose[0] - r.x, pose[1] - r.y, pose[2] - r.z) < 6 && (close ? take(l, 'claim') : near(p, r.x, r.y, r.z, 40) && take(l, 'far'));
        if (!ok) { const o = r.owner && r.owner !== id ? r.owner : net.me, L = back(['dn', nid, o]); if (o === net.me && !r.sending) L.push([hostId, 'f', nid, poseOf(r), 0]); return refused(l, L); }
        if (r.fixed) pinned(r)(r); claimed(r, id, held, pose); l.out.push([hostId, 'ok', nid]); pass(['o', nid, held, pose]); return; }
      case 'f': { const [, nid, pose, t] = e; const r = isNid(nid) && byNid.get(nid); if (!r || r.owner !== id || !isPose(pose) || !num(t, 0, 1e12)) return; final(r, pose, t); pass(['f', nid, pose, t]); return; }
      case 'n': { const [, nid, type, opts, pose] = e; if (typeof nid !== 'string' || !new RegExp('^' + id + '~\\d{1,7}$').test(nid) || !isPose(pose) || byNid.has(nid) || gone.has(nid)) return; const o = cleanOpts(type, opts); if (!o) return;
        l.spawned.forEach((k) => { if (gone.has(k)) l.spawned.delete(k); }); if (l.spawned.size >= 150 || !take(l, 'spawn')) return refused(l);
        make(nid, type, o, pose); const r = byNid.get(nid); if (r) { l.spawned.add(nid); r.owner = id; r.opts = o; pass(['n', nid, type, o, pose]); } return; }
      case 'x': { const r = isNid(e[1]) && byNid.get(e[1]); if (!r) return; const made1 = r.nid.startsWith(id + '~');
        if (!(made1 ? take(l, 'own') : (r.owner === id || near(p, r.x, r.y, r.z, 9)) && take(l, 'rm'))) return refused(l);
        if (remove(e[1])) pass(['x', e[1]]); return; }
      case 'd': { if (!int(e[1], 0, P.cuts.length - 1) || !P.cuts[e[1]].leaves || !(e[2] === 0 || e[2] === 1)) return; const c = P.cuts[e[1]];
        if (!!c.opened !== !!e[2] && !(near(p, c.x, c.y0, c.z, 9) && take(l, 'act'))) return refused(l, back(['d', e[1], +!!c.opened]));
        setDoor(e[1], !!e[2]); if (!!c.opened === !!e[2]) pass(['d', e[1], e[2]]); return; }
      case 'i': { if (!int(e[1], 0, P.rooms.length - 1) || !(e[2] === 0 || e[2] === 1)) return; const q = P.rooms[e[1]];
        // the room, or one that a switch or the fire drill near the player also changes
        const ok = now() < lenient || p.trail.some((t) => Math.hypot(Math.max(q.x0 - t[1], 0, t[1] - q.x1), Math.max(q.z0 - t[3], 0, t[3] - q.z1)) < 35);
        if (!ok || !take(l, 'light')) return refused(l, back(['i', e[1], +(q.lit !== false)])); setLit(e[1], !!e[2]); pass(['i', e[1], e[2]]); return; }
      case 'v': { const q = typeof e[1] === 'string' && states.get(e[1]); if (!q) return; let at = null; try { at = q.at && q.at(e[2]); } catch (x) { return; }
        if ((at && !near(p, at[0], at[1], at[2], 9)) || !take(l, 'state')) return refused(l, back(['v', e[1], q.get()]));
        if (setState2(e[1], e[2], id)) pass(['v', e[1], e[2]]); return; }
      case 'g': { const [, nid, k] = e, r = isNid(nid) && byNid.get(nid); if (!r || !SC.fire || !(k === 0 || k === 1)) return; const h = p.held && byNid.get(p.held);
        const ok = near(p, r.x, r.y, r.z, k ? 6 : 10) && (!k || now() < lenient || !!h && h.type === 'lighter') && r !== SC.held && !r.heldBy && take(l, 'fire') && fire(nid, k, 0);
        if (!ok) return refused(l, back(['g', nid, SC.fire.list.has(r) ? 1 : 0])); pass(['g', nid, k]); return; }
      case 'p': { const [, to, dx, dz] = e; if (!(to === 0 || isId(to)) || !num(dx, -1, 1) || !num(dz, -1, 1)) return; if (!take(l, 'punch')) return refused(l);
        const v = to === 0 ? null : to === net.me ? pl : players.get(to); if (to && (!v || !(now() < lenient || p.trail.some((q) => now() - q[0] < 700 && Math.hypot(q[1] - v.pos.x, q[3] - v.pos.z) < 3.4 && Math.abs(q[2] - v.pos.y) < 2) || p.trail.length && Math.hypot(p.trail[p.trail.length - 1][1] - v.pos.x, p.trail[p.trail.length - 1][3] - v.pos.z) < 3.4))) return refused(l); punched(p, to, dx, dz); pass(['p', to, dx, dz]); return; }
      case 's': { const [, k, o, h, to] = e; if (!isShot(e)) return; const q = p.held && byNid.get(p.held), v = to === 0 ? null : to === net.me ? pl : players.get(to);
        if (!(near(p, o[0], o[1], o[2], 4) && (now() < lenient || (!!q && !!SC.blasters && SC.blasters.kindOf(q) === k)) && (to === 0 || (!!v && Math.hypot(h[0] - v.pos.x, h[2] - v.pos.z) < 2.5 && Math.abs(h[1] - v.pos.y - 0.9) < 2.5)) && take(l, 'shot'))) return refused(l); shot(p, e); pass(['s', k, o, h, to]); return; }
      case 'm': if (!isBoom(e)) return; if (!(near(p, e[2], e[3], e[4], 60) && take(l, 'boom'))) return refused(l); emit('boom', { player: p, k: e[1], at: e.slice(2, 5) }); pass(e.slice(0, 5)); return;
      case 'hp': if (!int(e[1], 0, 100) || !take(l, 'hp')) return refused(l); p.hp = e[1]; pass(['hp', e[1]]); return;
      case 'k': { if (!fobRec || !SC.keyfob || SC.keyfob.has()) return; if (!(near(p, fobRec.x, fobRec.y, fobRec.z, 5) && take(l, 'act'))) return refused(l); takeFob(id); pass(['k']); return; }
      case 'u': { const o = isNid(e[1]) && (byNid.get(e[1]) || fixture(e[1])); if (!o) return; if (!(near(p, o.x, o.y, o.z, 10) && take(l, 'act'))) return refused(l); if (replay(e, id)) { const ev = e.slice(0, 5); useLog(ev, id); pass(ev); } return; }
      case 'b': { if (!isBreak(e)) return; if (!(near(p, e[1], e[2], e[3], 40) && take(l, 'fx'))) return refused(l); breakHere(e); pass(e.slice(0, 7)); return; }
      case 'l': if (!take(l, 'fx')) return refused(l); p.look = cleanLook(e[1]); emit('look', { player: p }); pass(['l', p.look]); return;
      case 'h': { const [, to, dx, dz, power] = e; if (!isId(to) || !num(dx, -1, 1) || !num(dz, -1, 1) || !num(power, 0, 1)) return; if (!take(l, 'fx')) return refused(l);
        if (to === net.me) hitMe(p, dx, dz, power); else { const v = players.get(to); if (v) { links.forEach((q) => { if (q.id === to) q.out.push([id, 'h', to, dx, dz, power]); }); emit('hit', { player: v, power }); } } return; }
    }
  }
  // a shot of a blaster and a bang (js/mod/blasters.js): who shoots says where it went and whom it hit; dents, paint and damage are worked out on every computer
  const isSpot = (q) => Array.isArray(q) && q.length === 3 && inside(q[0], q[1], q[2]), isShot = (e) => int(e[1], 0, 2) && isSpot(e[2]) && isSpot(e[3]) && (e[4] === 0 || isId(e[4])), isBoom = (e) => int(e[1], 0, 3) && inside(e[2], e[3], e[4]);
  function shot(p, e) { emit('shot', { player: p, k: e[1], o: e[2], h: e[3], to: e[4], me: e[4] === net.me }); }
  net.shot = (k, o, h, to) => { if (live() && synced) say(['s', k, o.map(r3), h.map(r3), to || 0]); };
  net.boom = (k, at) => { if (live() && synced) say(['m', k, ...at.map(r3)]); };
  // a mug or plate broke: the others see the same, with pieces that nobody can pick up (js/mod/smallthings.js)
  const CHIPS = ['glass', 'china', 'clay', 'soil'];
  const isBreak = (e) => inside(e[1], e[2], e[3]) && CHIPS.includes(e[4]) && int(e[5], 1, 8) && num(e[6], 0, 0.3);
  function breakHere(e) { if (SC.breakAt) SC.as(null, false, () => SC.breakAt(e[1], e[2], e[3], e[4], e[5], e[6])); }
  // a fire that somebody lit or put out (js/mod/fire.js); that a thing is burnt down arrives as its removal
  net.burn = (r, k) => { if (live() && synced && !SC.remoteUse && r.nid) say(['g', r.nid, k ? 1 : 0]); };
  const fire = (nid, k, age) => { const r = isNid(nid) && byNid.get(nid); return !!r && !!SC.fire && SC.fire.set(r, k, age); };
  net.broke = (x, y, z, m, n, spread) => { if (live() && synced && !SC.remoteUse) say(['b', r3(x), r3(y), r3(z), m, n, r3(spread)]); };
  function remove(nid) {
    const r = isNid(nid) && byNid.get(nid); if (!r || r.type === 'key_fob' || (r.fixed && !r.def.use)) return false; applying++; unfollow(r); SC.remove(r); applying--; return true;
  }
  // everything that is not as at the start, for somebody who comes later
  function snapshot() {
    const L = [], H = net.me, add = (ev, from) => L.push([from || H, ...ev]);
    if (SC.keyfob && SC.keyfob.has()) add(['k']); // before the doors it unlocks
    P.cuts.forEach((c, i) => { if (c.leaves && !!c.opened !== !!c.open) add(['d', i, +!!c.opened]); });
    P.rooms.forEach((r, i) => { if (r.lit === false) add(['i', i, 0]); });
    states.forEach((q, k) => { const v = q.get(); if (JSON.stringify(v) !== q.start) add(['v', k, v]); });
    used.forEach(([from, ev]) => add(ev, from));
    byNid.forEach((r) => { if (r.nid.indexOf('~') > 0 && r.nid.indexOf('>') < 0) add(['n', r.nid, r.type, describe(r), poseOf(r)], r.owner); });
    SC.looseThings.forEach((r) => {
      if (r.gone || !r.nid) return; const pose = poseOf(r), holder = r === SC.held ? H : r.heldBy;
      if (holder) add(['o', r.nid, 1, pose], holder); else if (differs(pose, homeOf(r), 0.015) || r.owner) { const o = r.owner || H; add(['o', r.nid, 0, pose], o); if (!r.follow && !r.sending) add(['f', r.nid, pose, 0], o); }
    });
    gone.forEach((nid) => add(['x', nid])); if (SC.fire) SC.fire.list.forEach((r) => { if (r.nid) add(['g', r.nid, 1, Math.round(r.burn.t)]); }); if (SC.fight && SC.fight.hp < 100) add(['hp', SC.fight.hp]); players.forEach((p) => { if (p.hp < 100) add(['hp', p.hp], p.id); }); add(['e']); return L;
  }

  /* ---------- the guest ---------- */
  let mentioned = null;
  function fromHost(s, u) {
    if (typeof s !== 'string' || s.length > MAXLEN) return; net.stats.in += s.length; let m; try { m = JSON.parse(s); } catch (e) { return; } if (!Array.isArray(m)) return; seen = now();
    if (m[0] === 'no') return fail(m[1] === 'full' ? 'That room is full.' : m[1] === 'version' ? 'That room uses another version of the game. Reload the page on both computers.' : m[1] === 'kicked' ? 'The host removed you from this room.' : m[1] === 'flood' ? 'Your game sent too many messages at once, so you are out of the room. You can join again.' : m[1] === 'silent' ? 'Your game was quiet for too long, so you are out of the room. You can join again.' : 'The host closed the room.');
    if (m[0] === 'welcome' && net.state === 'connecting') {
      if (!isId(m[1]) || !isId(m[2]) || !Array.isArray(m[3])) return fail('The room sent something wrong.'); net.me = m[1]; hostId = m[2]; synced = false; mentioned = new Set(); out = [];
      been = true; setState('guest'); m[3].slice(0, MAXP).forEach((q) => { if (Array.isArray(q) && isId(q[0]) && q[0] !== net.me) addPlayer(q[0], q[1], q[0] === hostId); }); return;
    }
    if (net.state !== 'guest') return;
    if (m[0] === 'P') { const p = players.get(m[1]); if (p) state(p, m.slice(2)); return; }
    if (m[0] === 'S') { if (players.has(m[1])) things(m[1], m[2], m[3]); return; }
    if (m[0] !== 'R' || !Array.isArray(m[1])) return;
    for (const e of m[1].slice(0, 250)) { if (!Array.isArray(e) || e.length > 9 || !isId(e[0])) continue; try { fromHostEvent(e[0], e.slice(1)); } catch (x) { console.warn('net event', x.message); } }
  }
  function fromHostEvent(from, e) {
    const note = (k) => { if (mentioned) mentioned.add(k); };
    // a drawer opened again here fills a moment later: keep what the host says about its things until then
    if ((e[0] === 'o' || e[0] === 'f' || e[0] === 'x') && isNid(e[1]) && e[1].indexOf('>') > 0 && !byNid.has(e[1]) && !gone.has(e[1])) { const w = waiting.get(e[1]) || []; if (w.length < 8 && waiting.size < 400) { w.push([from, e]); waiting.set(e[1], w); } note(e[1]); return; }
    switch (e[0]) {
      case 'o': { const [, nid, held, pose] = e; const r = isNid(nid) && byNid.get(nid); if (!r || (r.fixed && !pinned(r)) || !(held === 0 || held === 1) || !isPose(pose)) return; note(nid);
        if (from === net.me || r.pending > now()) return; if (r.fixed) pinned(r)(r); if (r === SC.held) { if (!held) return; letGoOf(r); } claimed(r, from, held, pose); return; }
      case 'f': { const [, nid, pose, t] = e; const r = isNid(nid) && byNid.get(nid); if (r && r.owner === from && isPose(pose) && num(t, 0, 1e12)) final(r, pose, t); return; }
      case 'ok': { const r = isNid(e[1]) && byNid.get(e[1]); if (r) r.pending = 0; return; }
      case 'dn': { const r = isNid(e[1]) && byNid.get(e[1]); if (!r || !isId(e[2])) return; r.pending = 0; letGoOf(r); r.netHeld = false; follow(r, e[2]); r.heldBy = e[2]; return; }
      case 'n': { const [, nid, type, opts, pose] = e; if (!isNid(nid) || !isPose(pose)) return; const o = cleanOpts(type, opts); if (!o) return; note(nid); make(nid, type, o, pose); const r = byNid.get(nid); if (r) r.owner = from; return; }
      case 'x': note(e[1]); remove(e[1]); return;
      case 'd': if (int(e[1], 0, P.cuts.length - 1) && P.cuts[e[1]].leaves) { note('d' + e[1]); setDoor(e[1], !!e[2]); } return;
      case 'i': if (int(e[1], 0, P.rooms.length - 1)) { note('i' + e[1]); setLit(e[1], !!e[2]); } return;
      case 'v': setState2(e[1], e[2], from); return;
      case 'g': if ((e[2] === 0 || e[2] === 1) && (e[3] === undefined || num(e[3], 0, 60))) fire(e[1], e[2], e[3] || 0); return;
      case 'p': { const p = players.get(from); if (p && (e[1] === 0 || isId(e[1])) && num(e[2], -1, 1) && num(e[3], -1, 1)) punched(p, e[1], e[2], e[3]); return; }
      case 's': { const p = players.get(from); if (p && isShot(e)) shot(p, e); return; }
      case 'm': { const p = players.get(from); if (p && isBoom(e)) emit('boom', { player: p, k: e[1], at: e.slice(2, 5) }); return; }
      case 'hp': { const p = players.get(from); if (p && int(e[1], 0, 100)) p.hp = e[1]; return; }
      case 'k': takeFob(from); return;
      case 'u': replay(e, from); return;
      case 'b': if (isBreak(e)) breakHere(e); return;
      case 'code': if (from === hostId && typeof e[1] === 'string' && e[1].length === 6 && [...e[1]].every((c) => CODE.indexOf(c) >= 0)) { net.code = e[1]; emit('state'); } return;
      case 'j': if (isId(e[1]) && e[1] !== net.me && !players.has(e[1]) && players.size < MAXP) addPlayer(e[1], e[2], false); return;
      case 'q': if (isId(e[1])) removePlayer(e[1]); return;
      case 'l': { const p = players.get(from); if (p) { p.look = cleanLook(e[1]); emit('look', { player: p }); } return; }
      case 'h': { const p = players.get(from), [, to, dx, dz, power] = e; if (p && to === net.me && num(dx, -1, 1) && num(dz, -1, 1) && num(power, 0, 1)) hitMe(p, dx, dz, power); return; }
      case 'e': if (mentioned) caughtUp(); return;
    }
  }
  // what was different here before joining goes back to how the room has it
  function caughtUp() {
    SC.looseThings.forEach((r) => { if (r.gone || !r.nid || mentioned.has(r.nid) || r === SC.held || r.follow || r.nid.indexOf('>') > 0) return; const h = homeOf(r); if (differs(poseOf(r), h, 0.015)) { setPose(r, h); r.np = h; r.moving = false; } });
    P.cuts.forEach((c, i) => { if (c.leaves && !mentioned.has('d' + i)) setDoor(i, !!c.open); });
    P.rooms.forEach((r, i) => { if (!mentioned.has('i' + i)) setLit(i, true); });
    doors = P.cuts.map((c) => (c.door ? !!c.opened : null)); lit = P.rooms.map((r) => r.lit !== false); mentioned = null; synced = true;
    SC.things.forEach((r) => { if (!r.nid) fresh.push(r); });
  }

  /* ---------- players and moving things ---------- */
  function state(p, m) {
    const [t, x, y, z, yaw, pitch, flags, held, speed] = m; if (!num(t, 0, 1e12) || !inside(x, y, z) || !num(yaw, -1e4, 1e4) || !num(pitch, -1.6, 1.6) || !int(flags, 0, 7) || !(held === 0 || isNid(held)) || !num(speed, 0, 30) || t <= p.t) return false;
    if (isHost()) {
      const q = p.trail[p.trail.length - 1], dt = q ? Math.min(2, (now() - q[0]) / 1000) : 0; if (q && Math.hypot(x - q[1], y - q[2], z - q[3]) > 3 + 12 * dt && !take(p, 'jump')) return false;
      p.trail.push([now(), x, y, z]); while (p.trail.length > 1 && now() - p.trail[0][0] > 3000) p.trail.shift();
    }
    p.t = t; p.crouch = !!(flags & 1); p.sit = !!(flags & 2); p.away = !!(flags & 4); p.held = held || null; p.speed = speed; p.pitch = pitch;
    const last = p.samples[p.samples.length - 1]; if (!last || Math.hypot(x - last[1], y - last[2], z - last[3]) > 4) { p.samples = []; p.pos.set(x, y, z); p.yaw = yaw; }
    else if (now() - last[0] > 200) p.samples = [[now() - DELAY, ...last.slice(1)]]; // stood still: the step starts now
    p.samples.push([now(), x, y, z, yaw]); if (p.samples.length > 30) p.samples.shift(); return true;
  }
  function claimed(r, id, held, pose) {
    const p = players.get(id);
    if (held && p) { const o = p.holding; p.holding = r; if (o && o !== r && !o.gone && o.heldBy === id) { o.heldBy = null; if (isHost()) takeOver(o); } }
    if (!r.follow || r.owner !== id) follow(r, id); r.heldBy = held ? id : null; r.lastS = now(); if (!r.samples.length) r.samples.push([now() - DELAY, poseOf(r)]); r.samples.push([now(), pose, false]);
  }
  function final(r, pose, t) { if (!r.follow) { if (differs(poseOf(r), pose, 0.001)) setPose(r, pose); r.np = pose; return; } r.finT = t; r.heldBy = null; r.samples.push([now(), pose, true]); }
  function things(from, t, list) {
    if (!num(t, 0, 1e12) || !Array.isArray(list) || list.length > 40) return [];
    return list.filter((s) => {
      if (!Array.isArray(s) || s.length !== 2 || !isNid(s[0]) || !isPose(s[1])) return false; const r = byNid.get(s[0]); if (!r || r.owner !== from || t <= r.finT) return false;
      if (!r.follow) { const held = r.heldBy; follow(r, from); r.heldBy = held; r.samples.push([now() - DELAY, poseOf(r)]); }
      r.lastS = now(); r.samples.push([now(), s[1], false]); if (r.samples.length > 30) r.samples.shift(); return true;
    });
  }
  const mix = (a, b, k) => a + (b - a) * k, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function smooth() {
    const t = now() - DELAY;
    players.forEach((p) => {
      const s = p.samples; if (!s.length) return; while (s.length > 1 && s[1][0] <= t) s.shift(); const a = s[0], b = s[1], k = b ? Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0] || 1))) : 0;
      if (b) { p.pos.set(mix(a[1], b[1], k), mix(a[2], b[2], k), mix(a[3], b[3], k)); p.yaw = a[4] + wrap(b[4] - a[4]) * k; } else if (t >= a[0]) { p.pos.set(a[1], a[2], a[3]); p.yaw = a[4]; }
      p.room = SC.roomAt(p.pos.x, p.pos.y + 0.4, p.pos.z) || SC.OUT;
    });
    following.forEach((r) => {
      if (r.gone) { following.delete(r); return; } const s = r.samples;
      while (s.length > 1 && s[1][0] <= t) s.shift();
      if (s.length) {
        const a = s[0], b = s[1];
        if (b) { const k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0] || 1))), A = a[1], B = b[1]; QA.set(A[3], A[4], A[5], A[6]).slerp(QB.set(B[3], B[4], B[5], B[6]), k); setPose(r, [mix(A[0], B[0], k), mix(A[1], B[1], k), mix(A[2], B[2], k), QA.x, QA.y, QA.z, QA.w]); r.moving = true; }
        else if (t >= a[0]) { if (differs(poseOf(r), a[1], 0.0005)) setPose(r, a[1]); r.np = a[1]; if (a[2]) { unfollow(r); return; } r.moving = false; }
      }
      if (!r.heldBy && now() - r.lastS > 1500) { r.np = poseOf(r); unfollow(r); }
    });
  }
  // what I move: claim it, then send it until it lies still
  function own() {
    const list = [];
    SC.looseThings.forEach((r) => {
      if (r.gone || !r.nid || (r.follow && r !== SC.held)) return; const pose = poseOf(r), np = r.np || (r.np = homeOf(r));
      if (r === SC.held) { if (!r.netHeld) { unfollow(r); r.netHeld = true; claim(r, 1, pose); } else if (differs(pose, np, 0.004)) { r.np = pose; list.push([r.nid, pose]); } return; }
      if (r.netHeld) { r.netHeld = false; claim(r, 0, pose); return; }
      const asleep = !r.b || r.b.sleepState === 2;
      if (r.sending && r.owner === net.me) { if (asleep) { r.sending = false; r.np = pose; say(['f', r.nid, pose, Math.round(now())]); } else if (differs(pose, np, 0.004)) { r.np = pose; list.push([r.nid, pose]); } }
      else if (differs(pose, np, 0.02)) claim(r, 0, pose);
    });
    return list;
  }
  function claim(r, held, pose) { r.owner = net.me; r.sending = true; r.heldBy = null; r.np = pose; if (!isHost()) r.pending = now() + 3000; say(['o', r.nid, held, pose]); }

  let lastP = '', lastPAt = 0;
  function mineState() {
    const flags = (pl.crouch ? 1 : 0) | (pl.seat ? 2 : 0) | (SC.paused || document.hidden ? 4 : 0), under = pl.seat ? SC.floorAt(pl.pos.x, pl.pos.z, pl.seat.y - 0.7, 0.2) : -Infinity, y = under === -Infinity ? pl.pos.y : under; // the floor under the player, also while sitting
    const s = [r3(pl.pos.x), r3(y), r3(pl.pos.z), r3(pl.yaw), r3(pl.pitch), flags, SC.held && SC.held.nid ? SC.held.nid : 0, r3(Math.min(29, Math.hypot(pl.vel.x, pl.vel.z)))];
    const k = s.join(); if (k === lastP && now() - lastPAt < 1000) return null; lastP = k; lastPAt = now(); return [Math.round(now()), ...s];
  }

  /* ---------- a thrown thing hits a friend ---------- */
  const thrown = new Map(); // thing -> [time, x, y, z]
  SC.on('throw', (r) => { if (live()) thrown.set(r, [now(), r.x, r.y, r.z]); });
  function hits() {
    thrown.forEach((s, r) => {
      if (r.gone || r.follow || !r.b || now() - s[0] > 4000) { thrown.delete(r); return; }
      const h = r.size.h / 2, x0 = s[1], z0 = s[3], y0 = s[2] + h, x1 = r.x, z1 = r.z, y1 = r.y + h, v = r.b.velocity, speed = v.norm(); s[1] = r.x; s[2] = r.y; s[3] = r.z; if (speed < 3 || r === SC.held) return;
      for (const p of players.values()) {
        const dx = x1 - x0, dz = z1 - z0, L = dx * dx + dz * dz, k = L > 1e-8 ? Math.max(0, Math.min(1, ((p.pos.x - x0) * dx + (p.pos.z - z0) * dz) / L)) : 1, cx = x0 + dx * k, cz = z0 + dz * k, cy = y0 + (y1 - y0) * k, R = 0.3 + Math.min(r.size.w, r.size.d) / 2;
        if (Math.hypot(cx - p.pos.x, cz - p.pos.z) > R || cy < p.pos.y || cy > p.pos.y + (p.crouch || p.sit ? 1.2 : 1.7)) continue;
        let nx = cx - p.pos.x, nz = cz - p.pos.z; const d = Math.hypot(nx, nz) || 1; nx /= d; nz /= d; const vn = v.x * nx + v.z * nz; if (vn >= 0) continue;
        v.x = (v.x - 1.6 * vn * nx) * 0.5; v.z = (v.z - 1.6 * vn * nz) * 0.5; v.y *= 0.5; r.b.position.x = p.pos.x + nx * (R + 0.02); r.b.position.z = p.pos.z + nz * (R + 0.02);
        if (now() - p.hitAt > 1000) { p.hitAt = now(); const power = r3(Math.min(1, speed / 14)); sendHit(p.id, -nx, -nz, power); emit('hit', { player: p, power }); } // player = the friend who was hit
        thrown.delete(r); return;
      }
    });
  }
  function sendHit(to, dx, dz, power) { if (isHost()) links.forEach((q) => { if (q.id === to) q.out.push([net.me, 'h', to, r3(dx), r3(dz), power]); }); else say(['h', to, r3(dx), r3(dz), power]); }
  // punches and health (js/mod/fight.js). to = id of the friend, 0 = into the air
  net.punch = (to, dx, dz) => { if (live() && synced) say(['p', to || 0, r3(dx), r3(dz)]); };
  net.hp = (v) => { if (live() && synced) say(['hp', v]); };
  net.emitHit = (p) => emit('hit', { player: p, power: 0.45 });
  function punched(p, to, dx, dz) { if (to === net.me) hitMe(p, dx, dz, 0.35, true); else if (to && players.get(to)) emit('hit', { player: players.get(to), power: 0.45 }); emit('punch', { player: p, me: to === net.me }); }
  let hitAt = -1e9;
  function hitMe(from, dx, dz, power, often) {
    if (!often && now() - hitAt < 1000) return; hitAt = now(); const d = Math.hypot(dx, dz) || 1;
    pl.vel.x += dx / d * (1 + 2.5 * power); pl.vel.z += dz / d * (1 + 2.5 * power); SC.sound('drop', { at: [pl.pos.x, pl.pos.y + 1.2, pl.pos.z], vol: 0.35 });
    if (!SC.reduced && !pl.seat) SC.animate(0.5, (k) => { pl.roll = Math.sin(k * 18) * (1 - k) * 0.06 * (0.4 + power); }, () => { pl.roll = 0; });
    emit('hit', { player: null, from, power }); // I was hit
  }

  /* ---------- the clock: a worker, so that it also ticks in a hidden tab ---------- */
  let clock = null, offTick = null, raf = 0, lastTick = 0, lastHb = 0, stepSeen = 0, stepAt = 0;
  function keepGoing() { // the world goes on while this player has a menu open or looks at another tab
    const t = now(); if (SC.time !== stepSeen) { stepSeen = SC.time; stepAt = t; return; }
    if ((SC.paused || document.hidden) && t - stepAt > 14) { SC.step(Math.min(0.05, (t - stepAt) / 1000)); stepSeen = SC.time; stepAt = t; }
  }
  function frame() { raf = requestAnimationFrame(frame); keepGoing(); }
  function tick() {
    if (net.state === 'off') return; const t = now(); if (document.hidden) { keepGoing(); smooth(); } // no picture is drawn then
    theirs.splice(0).forEach(([r, by]) => { if (!r.gone && SC.looseThings.has(r) && by) follow(r, by); });
    if (t - lastTick < TICK) return; beat(); if (lastTick && t - lastTick > 3000) { seen = t; links.forEach((l) => { l.seen = t; }); } lastTick = t; const hb = t - lastHb > 2000; if (hb) lastHb = t;
    if (isHost()) {
      links.forEach((l) => { if (l.id ? t - l.seen > 20000 : t - l.at > 15000) cut(l, 'silent'); else if (hb && l.id) send(l, ['hb']); });
      watch(); announce(); const list = own(), me = mineState();
      links.forEach((l) => { if (!l.id) return; flush(l, l.out); if (me) send(l, ['P', net.me, ...me], true); for (let i = 0; i < list.length; i += 40) send(l, ['S', net.me, Math.round(t), list.slice(i, i + 40)], true); });
    } else if (net.state === 'guest') {
      if (t - seen > 20000) return fail('The connection to the host was lost.');
      if (hb) send(hostLink, ['hb']); const me = mineState(); if (me) send(hostLink, ['P', ...me], true);
      if (!synced) return; watch(); announce(); const list = own(); flush(hostLink, out); for (let i = 0; i < list.length; i += 40) send(hostLink, ['S', Math.round(t), list.slice(i, i + 40)], true);
    }
  }
  function begin() {
    lastTick = lastHb = alive = lenient = 0; stepSeen = SC.time; stepAt = now(); offTick = SC.tick(hits);
    try { clock = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),30)'], { type: 'text/javascript' }))); clock.onmessage = tick; } catch (e) { const i = setInterval(tick, 30); clock = { terminate: () => clearInterval(i) }; }
    raf = requestAnimationFrame(frame);
  }

  // the others and what they move are smoothed once for every picture, also while a menu is open
  const render = SC.render; SC.render = () => { if (clock && !document.hidden) smooth(); render(); };

  /* ---------- transports: {host(code, onLink, done(err)), join(code, done(err, link)), close()} ---------- */
  function localT() {
    let bc = null; const open = new Map(), me = rand(10);
    const link = (key) => { const l = { key, send: (d, u) => { if (open.has(key)) bc.postMessage({ k: 'm', from: me, to: key, u: !!u, d }); }, close: () => { if (open.delete(key)) bc.postMessage({ k: 'x', from: me, to: key }); } }; open.set(key, l); return l; };
    const handle = (m) => { const l = m.to === me && open.get(m.from); if (!l) return; if (m.k === 'm') { if (l.onmsg) l.onmsg(m.d, m.u); } else if (m.k === 'x') { open.delete(m.from); if (l.onclose) l.onclose(); } };
    return {
      host(code, onLink, done) {
        bc = new BroadcastChannel(PRE + code); let taken = false, up = false; this.retire = () => { up = false; this.old = true; };
        bc.onmessage = (e) => { const m = e.data; if (m.k === 'probe') { if (up || this.old) bc.postMessage({ k: 'taken', to: m.from }); } else if (m.k === 'taken' && m.to === me) taken = true; else if (m.k === 'c' && up) { onLink(link(m.from)); bc.postMessage({ k: 'a', to: m.from, from: me }); } else handle(m); };
        bc.postMessage({ k: 'probe', from: me }); setTimeout(() => { up = !taken; done(taken ? 'unavailable-id' : null); }, 200);
      },
      join(code, done) {
        bc = new BroadcastChannel(PRE + code); let got = false;
        bc.onmessage = (e) => { const m = e.data; if (m.k === 'a' && m.to === me && !got) { got = true; done(null, link(m.from)); } else handle(m); };
        bc.postMessage({ k: 'c', from: me }); setTimeout(() => { if (!got) done('peer-unavailable'); }, 3000);
      },
      close() { if (!bc) return; [...open.values()].forEach((l) => l.close()); bc.close(); bc = null; },
    };
  }
  let lib = null;
  const loadPeer = () => lib || (lib = new Promise((ok, no) => { if (window.Peer) return ok(); const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = () => ok(); s.onerror = () => { lib = null; s.remove(); no(); }; document.head.append(s); }));
  function peerT() {
    let peer = null, closed = false, again = 0, old = false;
    const keep = (p) => p.on('disconnected', () => { clearTimeout(again); again = setTimeout(() => { if (!closed && !old && !p.destroyed && p.disconnected) try { p.reconnect(); } catch (e) { /* next time */ } }, 2000); });
    function link(key, r, u) {
      let dead = false; const l = { key, send: (d, fast) => { const c = fast ? u : r; if (c.open) try { c.send(d); } catch (e) { /* closing */ } }, close: () => { if (dead) return; dead = true; setTimeout(() => { try { r.close(); u.close(); } catch (e) { /* gone */ } }, 300); } };
      const end = () => { if (dead) return; l.close(); if (l.onclose) l.onclose(); };
      [r, u].forEach((c) => { c.on('data', (d) => { if (!dead && l.onmsg) l.onmsg(d, c === u); }); c.on('close', end); c.on('error', end); }); return l;
    }
    const make = (id, done) => loadPeer().then(() => { if (closed) return; peer = id ? new window.Peer(id, { debug: 0 }) : new window.Peer({ debug: 0 }); keep(peer); done(); }, () => done('network'));
    return {
      host(code, onLink, done) {
        make(PRE + code, (err) => {
          if (err) return done(err); let up = false; const half = new Map();
          peer.on('open', () => { if (!up) { up = true; done(null); } }); peer.on('error', (e) => { if (!up) done(e.type); });
          peer.on('connection', (c) => { if (old || c.serialization !== 'raw' || (c.label !== 'r' && c.label !== 'u') || half.size > 16) { c.close(); return; } c.on('open', () => { const h = half.get(c.peer) || {}; h[c.label] = c; half.set(c.peer, h); if (h.r && h.u) { half.delete(c.peer); onLink(link(c.peer, h.r, h.u)); } }); });
        });
      },
      join(code, done) {
        make(null, (err) => {
          if (err) return done(err); let up = false, did = false; peer.on('error', (e) => { if (!up) done(e.type); });
          peer.on('open', () => {
            if (did || !peer) return; did = true; const id = PRE + code, r = peer.connect(id, { label: 'r', reliable: true, serialization: 'raw' }), u = peer.connect(id, { label: 'u', reliable: false, serialization: 'raw' }); let n = 0;
            const ready = () => { if (++n === 2) { up = true; done(null, link(id, r, u)); } }; r.on('open', ready); u.on('open', ready);
          });
        });
      },
      retire() { old = true; clearTimeout(again); if (peer) peer.disconnect(); }, // the open connections stay
      close() { closed = true; clearTimeout(again); const p = peer; peer = null; if (p) setTimeout(() => p.destroy(), 500); },
    };
  }

  /* ---------- host, join, leave ---------- */
  let timer = 0, wasPlaying, retired = [], recode = 0;
  // the token that tells a removed player from the others; in the test every frame is a computer of its own
  const FRAME = LOCAL && window.frameElement ? ':' + window.frameElement.id : '', RK = 'wtts-rejoin' + FRAME;
  try { const box = LOCAL ? sessionStorage : localStorage, k = 'wtts-token' + FRAME, v = box.getItem(k); if (v && /^[A-Z0-9]{16}$/.test(v)) token = v; else box.setItem(k, token); } catch (e) { /* storage is not allowed here */ }
  // a join that waited for the page to load again
  try { const v = JSON.parse(sessionStorage.getItem(RK)); sessionStorage.removeItem(RK); if (v && typeof v.c === 'string' && Date.now() - v.t < 120000) net.pending = { code: v.c, look: cleanLook(v.l) }; } catch (e) { /* none */ }
  function changed() { // what is not as it was built ('' = nothing)
    if (been || touched) return been ? 'room' : 'used'; if (SC.fire && SC.fire.list.size) return 'fire';
    for (const r of SC.looseThings) if (!r.gone && r.nid && r.nid.indexOf('~') < 0 && differs(poseOf(r), homeOf(r), 0.03)) return 'moved ' + r.nid;
    if (P.cuts.some((c) => c.leaves && !!c.opened !== !!c.open) || (lit0 && P.rooms.some((r, i) => (r.lit !== false) !== lit0[i]))) return 'door or light';
    for (const [k, q] of states) if (JSON.stringify(q.get()) !== q.start) return 'state ' + k; return '';
  }
  net.changed = changed;
  const version = () => 'mp8.' + P.rooms.length + '.' + P.cuts.length + '.' + ((window.SC_LAYOUT && window.SC_LAYOUT.saved) || '') + '.' + SC.fixtures.filter((f) => f.nid && f.nid.indexOf('>') < 0).length;
  // the school must be complete first; it is furnished faster while somebody waits for it
  function whenReady(me, go) {
    if (furnished) return go(); if (wasPlaying === undefined) wasPlaying = SC.playing; SC.playing = false;
    const wait = () => { if (me !== run) return; if (!furnished) return setTimeout(wait, 100); SC.playing = wasPlaying || SC.playing; wasPlaying = undefined; go(); }; wait();
  }
  const WHY = { 'peer-unavailable': 'No room has that code. Check the letters and try again.', network: 'No connection to the internet or to the meeting server.', 'server-error': 'The meeting server does not answer. Try again in a moment.', 'socket-error': 'The meeting server does not answer. Try again in a moment.', 'socket-closed': 'The meeting server does not answer. Try again in a moment.', 'browser-incompatible': 'This browser cannot play with friends.' };
  const why = (e) => WHY[e] || 'The connection did not work. Try again.';
  function fail(text) { stop(); emit('error', { text }); }
  function stop() {
    run++; clearTimeout(timer); if (wasPlaying !== undefined) { SC.playing = wasPlaying || SC.playing; wasPlaying = undefined; }
    if (clock) clock.terminate(); clock = null; cancelAnimationFrame(raf); if (offTick) offTick(); offTick = null;
    const hang = new Set(following); byNid.forEach((r) => { if (r.heldBy) hang.add(r); });
    [...following].forEach(unfollow); byNid.forEach((r) => { r.heldBy = r.owner = null; r.netHeld = r.sending = false; r.pending = 0; }); thrown.clear(); hang.forEach(fall); waiting.clear();
    retired.forEach((t) => t.close()); retired = []; recode++; net.note = ''; net.preparing = false;
    if (T) T.close(); T = null; links = new Map(); hostLink = null; out = []; synced = false; mentioned = null; mine.clear(); pl.roll = 0;
    players.clear(); // no 'leave' events: the state says that all are gone
    net.code = ''; net.me = null; setState('off');
  }
  function connecting() { stop(); setState('connecting'); begin(); return run; }
  // the world may hold things of an earlier room: nobody may get a name that is taken
  function freshIds() { [...byNid.keys(), ...gone].forEach((k) => { const m = /^p(\d{1,6})~(\d{1,7})/.exec(k); if (!m) return; nextP = Math.max(nextP, +m[1] + 1); if (m[1] === '0') seq = Math.max(seq, +m[2]); }); }
  net.host = function (lk) {
    look = cleanLook(lk); const me = connecting(); banned = new Set();
    whenReady(me, () => {
      let tries = 0; timer = setTimeout(() => { if (me === run) fail('It took too long. Check the internet connection and try again.'); }, 15000);
      const open = () => {
        const code = rand(6), t = (T = LOCAL ? localT() : peerT());
        t.host(code, (l) => { if (me === run) accept(l); }, (err) => {
          if (me !== run || t !== T) return;
          if (err === 'unavailable-id' && ++tries < 5) { t.close(); open(); return; } if (err) return fail(why(err));
          clearTimeout(timer); net.code = code; net.me = hostId = 'p0'; freshIds(); synced = been = true; setState('host');
          doors = P.cuts.map((c) => (c.door ? !!c.opened : null)); lit = P.rooms.map((r) => r.lit !== false); SC.things.forEach((r) => { if (!r.nid) fresh.push(r); });
        });
      };
      open();
    });
  };
  net.join = function (code, lk) {
    look = cleanLook(lk); code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 6 || [...code].some((c) => CODE.indexOf(c) < 0)) { stop(); emit('error', { text: 'A code has 6 letters and numbers. Check it and try again.' }); return; }
    if (!net.pending && changed()) { // a guest always starts with a school as it was built
      try {
        sessionStorage.setItem(RK, JSON.stringify({ c: code, l: look, t: Date.now() }));
        stop(); net.preparing = true; setState('connecting'); location.reload(); return;
      } catch (e) { /* no storage: join as it is */ }
    }
    const again = !!net.pending; net.pending = null;
    const me = connecting(); net.code = code; net.preparing = again && !furnished;
    whenReady(me, () => {
      if (net.preparing) { net.preparing = false; emit('state'); }
      timer = setTimeout(() => { if (me === run && net.state === 'connecting') fail('It took too long. Check the code and the internet connection.'); }, 15000);
      const t = (T = LOCAL ? localT() : peerT());
      t.join(code, (err, l) => {
        if (me !== run) return; if (err) return fail(why(err));
        hostLink = l; seen = now(); l.onmsg = (s, u) => { if (me === run) fromHost(s, u); }; l.onclose = () => { if (me === run) fail('The host left the game.'); };
        send(l, ['hello', version(), look, token]);
      });
    });
  };
  net.leave = function () { if (net.state === 'off') return; if (isHost()) links.forEach((l) => send(l, ['no', 'closed'])); else if (hostLink) send(hostLink, ['bye']); stop(); };
  net.kick = function (id) { if (!isHost()) return; links.forEach((l) => { if (l.id !== id) return; banned.add(l.token); banned.add(l.key); refuse(l, 'kicked'); queue([hostId, 'q', id]); removePlayer(id); newCode(); }); };
  // after a removal the old code and link lead nowhere; who is here stays connected
  net.newCode = () => { if (isHost()) newCode(); };
  function newCode() {
    const me = run, n = ++recode; let tries = 0;
    const open = () => {
      const code = rand(6), t = LOCAL ? localT() : peerT();
      t.host(code, (l) => { if (me === run) accept(l); }, (err) => {
        if (me !== run || n !== recode) return t.close();
        if (err) { t.close(); if (++tries < 4) open(); else SC.say('Removed. The room keeps its code.', 5); return; }
        if (T.retire) T.retire(); retired.push(T); T = t; net.code = code; net.note = 'Removed. The room has a new code.'; queue([hostId, 'code', code]); SC.say(net.note, 5); emit('state');
      });
    };
    open();
  }
  net.setLook = function (lk) { look = cleanLook(lk); if (live()) say(['l', look]); };
  addEventListener('pagehide', () => net.leave());
  // for net-test.mjs: a message as it is, the way a changed game could send it
  net.raw = (s, u) => { if (hostLink) hostLink.send(s, u); };
})();
