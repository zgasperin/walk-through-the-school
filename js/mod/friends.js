/* Playing with friends: how the others look and their name tags (the menu page is in js/mod/ui.js).
   SC.friends.name(look) -> 'Blue fox', .animals, .colours, .picture(look, w, h, 'head'|'body') -> picture address, .update(dt) */
(function () {
  const SC = window.SC, PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const ANIMALS = ['fox', 'bear', 'cat', 'rabbit', 'owl', 'frog', 'panda', 'duck'];
  // name, hoodie, name tag (light enough to read on the dark pill)
  const COLOURS = [['Red', '#cc332e', '#ff8f87'], ['Orange', '#ef7a12', '#ffb057'], ['Yellow', '#f0cc28', '#ffe14d'], ['Green', '#2f9e49', '#72e38a'], ['Blue', '#2b68d0', '#86baff'], ['Purple', '#8446bd', '#d3a3ff'], ['Pink', '#ee77b0', '#ffa3d0'], ['White', '#e6e4de', '#ffffff']];
  const int = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0);
  const plain = (look) => COLOURS[int(look && look.colour, 8)][0] + ' ' + ANIMALS[int(look && look.animal, 8)];
  // two with the same animal and colour: whoever came later is "Red fox 2"
  let myLook = null;
  const seqOf = (id) => +String(id).slice(1) || 0;
  function name(look, id) {
    const net = SC.net, base = plain(look); if (!net || !net.players) return base;
    if (id == null) net.players.forEach((p) => { if (p.look === look) id = p.id; });
    if (id == null) return base;
    let n = 1; net.players.forEach((p) => { if (seqOf(p.id) < seqOf(id) && plain(p.look) === base) n++; });
    if (myLook && net.me && net.me !== id && seqOf(net.me) < seqOf(id) && plain(myLook) === base) n++;
    return n > 1 ? base + ' ' + n : base;
  }
  // the own look, to number the others (net.js keeps it to itself); it may load after this file, so this waits for 'ready'
  if (SC.on) SC.on('ready', () => { if (SC.net) ['host', 'join', 'setLook'].forEach((k) => { const f = SC.net[k]; if (f) SC.net[k] = (...a) => { myLook = k === 'join' ? a[1] : a[0]; return f(...a); }; }); });

  /* ---------- for the things friends share (vehicles, lift, seats ...), used by the modules that own them ---------- */
  const poses = [], before = [], gone = [], shared = new Map();
  const isRider = (v) => v === 0 || (typeof v === 'string' && /^p\d{1,6}$/.test(v));
  // get() / set(value, from, reset) like SC.net.share; on joining a room everything goes back to the start first
  function sync(key, get, set, at) {
    if (!SC.net || !SC.net.share) return;
    shared.set(key, { set, start: JSON.stringify(get()) }); SC.net.share(key, get, (v, from) => set(v, from, false), at);
  }
  // may this sender take or give back something that 'cur' is using? Only the host decides; guests take what the host passes on.
  const mayUse = (v, cur, from) => isRider(v) && (!SC.net || SC.net.state !== 'host' || ((!cur || cur === from) && (!v || v === from)));
  const skinOf = (look) => { const l = SC.handSkins || [['', '#e2b08f']]; return l[int(look && look.skin, l.length)][1]; };
  const TALL = [0.04, 0, 0.03, 0.15, 0, 0, 0, 0]; // how much higher than usual the ears reach

  /* ---------- the figure: one skinned mesh with coloured corners, front towards -z ---------- */
  // bones: 0 hips, 1 chest, 2 head, 3 4 left arm, 5 6 right arm, 7 8 9 left leg, 10 11 12 right leg
  const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 8, 0, 10, 11];
  const REST = [[0, 0.9, 0], [0, 0.9, 0], [0, 1.34, 0], [-0.235, 1.27, 0], [-0.25, 1.01, 0], [0.235, 1.27, 0], [0.25, 1.01, 0], [-0.095, 0.9, 0], [-0.095, 0.49, 0], [-0.095, 0.08, 0], [0.095, 0.9, 0], [0.095, 0.49, 0], [0.095, 0.08, 0]];
  const HY = 1.52, HC = new THREE.Vector3(0, HY, 0); // middle of the head
  const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
  const unit = {}; // shared round shapes
  const ball = (s) => unit['s' + s] || (unit['s' + s] = new THREE.SphereGeometry(1, s, Math.max(5, Math.round(s * 0.7))));

  function figure(look) {
    const P = [], N = [], C = [], B = [], I = [], M = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), Q = new THREE.Quaternion(), col = new THREE.Color();
    function add(bone, geo, colour, pos, scale, quat) {
      M.compose(pos, quat || Q.identity(), scale); nm.getNormalMatrix(M); col.set(colour).convertSRGBToLinear();
      const p = geo.attributes.position, n = geo.attributes.normal, at = P.length / 3;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); C.push(col.r, col.g, col.b); B.push(bone); }
      for (let i = 0; i < geo.index.count; i++) I.push(at + geo.index.getX(i));
    }
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const oval = (bone, c, x, y, z, rx, ry, rz, seg, rz0, rx0) => add(bone, ball(seg || 10), c, V(x, y, z), V(rx, ry, rz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx0 || 0, 0, rz0 || 0)));
    // round bar from a to b with radius ra -> rb
    function limb(bone, c, a, b, ra, rb, seg, flat) {
      const A = V(...a), D = V(...b).sub(A), L = D.length(), g = new THREE.CylinderGeometry(rb, ra, L, seg || 10, 1, true);
      add(bone, g, c, A.addScaledVector(D, 0.5), V(1, 1, flat || 1), new THREE.Quaternion().setFromUnitVectors(UP, D.normalize())); g.dispose();
    }
    function cone(bone, c, a, b, r, flat, seg) { const A = V(...a), D = V(...b).sub(A), L = D.length(), g = new THREE.ConeGeometry(r, L, seg || 10, 1, false); const q = new THREE.Quaternion().setFromUnitVectors(UP, D.clone().normalize()); add(bone, g, c, A.addScaledVector(D, 0.5), V(1, 1, flat || 1), q); g.dispose(); }

    const man = !!look.man, hood = man ? '#e8e5dc' : COLOURS[int(look.colour, 8)][1], dark = shade(hood, 0.72), skin = man ? '#dfa684' : skinOf(look), jeans = man ? '#2a2c33' : '#2b3040', shoe = man ? '#2a2624' : '#d9d7d2', sole = '#55585e', low = man ? skin : hood; // man: the barkeeper (cafe.js), short sleeves, no hood
    // chest and hoodie
    limb(1, hood, [0, 0.9, 0], [0, 1.27, 0], 0.168, 0.2, 16, 0.66);
    oval(1, hood, 0, 1.262, 0, 0.245, 0.092, 0.132, 14);
    limb(1, dark, [0, 0.875, 0], [0, 0.925, 0], 0.176, 0.174, 16, 0.68);
    if (man) { // belly, apron over it, bow at the back
      const ap = '#2f5a46', tie = '#234536'; oval(1, hood, 0, 1.01, -0.09, 0.24, 0.2, 0.225, 28); oval(1, ap, 0, 1.02, -0.125, 0.2, 0.195, 0.212, 32); limb(1, ap, [0, 1.1, -0.17], [0, 1.24, -0.13], 0.11, 0.085, 14, 0.4); limb(1, tie, [0, 0.955, 0], [0, 0.99, 0], 0.222, 0.224, 20, 0.86); [-1, 1].forEach((s) => { limb(1, tie, [s * 0.075, 1.2, -0.175], [s * 0.075, 1.33, -0.075], 0.012, 0.012, 6); oval(1, tie, s * 0.045, 0.97, 0.15, 0.045, 0.024, 0.014, 8); }); oval(0, ap, 0, 0.74, -0.095, 0.16, 0.2, 0.045, 16); oval(0, tie, 0, 0.76, -0.138, 0.07, 0.05, 0.012, 10);
    } else {
    oval(1, shade(hood, 0.86), 0, 1.02, -0.1, 0.12, 0.055, 0.022, 12); // front pocket
    oval(1, dark, 0, 1.235, 0.11, 0.12, 0.092, 0.038, 14); } // the hood hanging at the back
    oval(1, dark, 0, 1.34, 0, 0.125, 0.04, 0.115, 14); // collar
    if (!man) [-1, 1].forEach((s) => limb(1, '#f2efe8', [s * 0.035, 1.3, -0.128], [s * 0.048, 1.17, -0.134], 0.007, 0.007, 5));
    oval(0, jeans, 0, 0.885, 0, 0.165, 0.08, 0.108, 12);
    // arms and legs
    [-1, 1].forEach((s) => {
      const a = s < 0 ? 3 : 5, l = s < 0 ? 7 : 10, x = s * 0.235, ex = s * 0.25, wx = s * 0.256, lx = s * 0.095;
      oval(a, hood, x, 1.265, 0, 0.076, 0.076, 0.076);
      limb(a, hood, [x, 1.265, 0], [ex, 1.01, 0], 0.074, 0.057);
      oval(a + 1, low, ex, 1.01, 0, man ? 0.05 : 0.057, 0.057, man ? 0.05 : 0.057);
      limb(a + 1, low, [ex, 1.01, 0], [wx, 0.8, 0], man ? 0.049 : 0.056, man ? 0.038 : 0.049);
      if (man) limb(a, dark, [ex - s * 0.002, 1.055, 0], [ex, 1.03, 0], 0.063, 0.063); else limb(a + 1, dark, [wx, 0.815, 0], [wx, 0.77, 0], 0.052, 0.05);
      oval(a + 1, skin, wx, 0.727, -0.004, 0.034, 0.058, 0.043);
      oval(a + 1, skin, wx - s * 0.008, 0.742, -0.043, 0.016, 0.033, 0.017, 8);
      oval(l, jeans, lx, 0.885, 0, 0.083, 0.083, 0.083);
      limb(l, jeans, [lx, 0.89, 0], [lx, 0.49, 0], 0.086, 0.064);
      oval(l + 1, jeans, lx, 0.49, 0, 0.064, 0.064, 0.064);
      limb(l + 1, jeans, [lx, 0.49, 0], [lx, 0.095, 0], 0.063, 0.05);
      oval(l + 2, shoe, lx, 0.064, -0.038, 0.07, 0.056, 0.128, 12);
      oval(l + 2, sole, lx, 0.027, -0.038, 0.074, 0.027, 0.134, 12);
    });

    // the animal helmet
    const kind = int(look.animal, 8), R = kind === 5 ? [0.218, 0.168, 0.19] : [0.198, 0.188, 0.188];
    const main = ['#e2701d', '#855433', '#8d939c', '#e4ded4', '#9a6a3c', '#62b23c', '#f0eee8', '#f6cc2e'][kind], black = '#1c1a1c', white = '#f7f4ec', pink = '#e89aa0';
    if (man) { // bald, round cheeks, grey moustache, friendly face
      const hair = '#6d665e', lip = '#b8694f', H = HY - 0.01; limb(2, skin, [0, 1.3, 0], [0, 1.42, 0], 0.075, 0.08, 14); oval(2, skin, 0, H, 0, 0.142, 0.168, 0.155, 24); oval(2, skin, 0, H - 0.085, -0.03, 0.12, 0.085, 0.115, 18); oval(2, '#eebb9b', 0, H + 0.1, -0.045, 0.085, 0.045, 0.08, 14);
      [-1, 1].forEach((s) => { oval(2, skin, s * 0.144, H - 0.01, 0.005, 0.02, 0.042, 0.03, 10); oval(2, '#ffffff', s * 0.05, H + 0.022, -0.137, 0.026, 0.021, 0.014, 12); oval(2, '#3b2a1e', s * 0.049, H + 0.021, -0.149, 0.012, 0.013, 0.006, 10); limb(2, hair, [s * 0.026, H + 0.07, -0.146], [s * 0.056, H + 0.078, -0.138], 0.008, 0.009, 6); limb(2, hair, [s * 0.056, H + 0.078, -0.138], [s * 0.088, H + 0.06, -0.122], 0.009, 0.005, 6); oval(2, '#e2947a', s * 0.078, H - 0.04, -0.118, 0.03, 0.024, 0.018, 10); limb(2, hair, [s * 0.006, H - 0.056, -0.16], [s * 0.05, H - 0.066, -0.146], 0.015, 0.011, 8); limb(2, hair, [s * 0.05, H - 0.066, -0.146], [s * 0.078, H - 0.052, -0.13], 0.011, 0.004, 7); }); oval(2, '#d99477', 0, H - 0.018, -0.165, 0.025, 0.026, 0.026, 12); [-3, -2, -1, 1, 2, 3].forEach((i) => limb(2, lip, [i * 0.015, H - 0.106 + i * i * 0.0028, -0.149 + i * i * 0.0012], [(i - Math.sign(i)) * 0.015, H - 0.106 + (Math.abs(i) - 1) ** 2 * 0.0028, -0.149 + (Math.abs(i) - 1) ** 2 * 0.0012], 0.0075, 0.0075, 6)); // a smile
      return done(); }
    oval(2, main, 0, HY, 0, R[0], R[1], R[2], 20);
    // point on the face: a to the side, e up (radians), lift outwards
    const on = (a, e, lift) => { const d = V(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); return { p: V(d.x * (R[0] + lift), HY + d.y * (R[1] + lift), d.z * (R[2] + lift)), n: V(d.x / R[0], d.y / R[1], d.z / R[2]).normalize() }; };
    const spot = (c, a, e, w, h, t, lift, turn) => { const s = on(a, e, lift || 0), q = new THREE.Quaternion().setFromUnitVectors(Z, s.n); if (turn) q.multiply(new THREE.Quaternion().setFromAxisAngle(Z, turn)); add(2, ball(10), c, s.p, V(w, h, t), q); };
    const eyes = (a, e, r, lift) => [-1, 1].forEach((s) => { spot(black, s * a, e, r, r * 1.15, r * 0.6, lift); spot(white, s * a - 0.035, e + 0.05, r * 0.3, r * 0.3, r * 0.2, (lift || 0) + r * 0.56); });
    const pointed = (c, inner, x, h, r, lean) => [-1, 1].forEach((s) => { const a = [s * x, HY + 0.12, 0], b = [s * (x + lean), HY + 0.12 + h, 0]; cone(2, c, a, b, r, 0.55); if (inner) cone(2, inner, [a[0], a[1] + 0.015, -r * 0.36], [b[0] - s * lean * 0.2, b[1] - h * 0.2, -r * 0.2], r * 0.6, 0.45); });
    const round = (c, inner, x, y, r) => [-1, 1].forEach((s) => { oval(2, c, s * x, HY + y, 0, r, r, r * 0.55, 12); if (inner) oval(2, inner, s * x, HY + y, -r * 0.45, r * 0.6, r * 0.6, r * 0.22, 10); });
    if (kind === 0) { // fox
      pointed(main, '#3a2418', 0.115, 0.17, 0.082, 0.035);
      [-1, 1].forEach((s) => spot(white, s * 0.56, -0.42, 0.093, 0.068, 0.02, -0.006, s * 0.35));
      cone(2, white, [0, HY - 0.055, -0.14], [0, HY - 0.068, -0.285], 0.082, 0.8, 14);
      oval(2, black, 0, HY - 0.064, -0.275, 0.028, 0.022, 0.022); eyes(0.4, 0.13, 0.027);
    } else if (kind === 1) { // bear
      round(main, '#c59468', 0.145, 0.15, 0.072);
      oval(2, '#d5ac80', 0, HY - 0.055, -0.16, 0.092, 0.07, 0.07, 14);
      oval(2, black, 0, HY - 0.028, -0.228, 0.037, 0.026, 0.02); limb(2, black, [0, HY - 0.035, -0.23], [0, HY - 0.082, -0.222], 0.006, 0.006, 5); eyes(0.38, 0.15, 0.025);
    } else if (kind === 2) { // cat
      pointed(main, pink, 0.125, 0.14, 0.078, 0.022);
      [-1, 1].forEach((s) => { oval(2, white, s * 0.038, HY - 0.06, -0.172, 0.048, 0.038, 0.032, 12); [-1, 0, 1].forEach((k) => limb(2, '#2e2c30', [s * 0.055, HY - 0.055 + k * 0.012, -0.2], [s * 0.23, HY - 0.05 + k * 0.042, -0.14], 0.0035, 0.002, 4)); });
      oval(2, pink, 0, HY - 0.032, -0.203, 0.022, 0.015, 0.014); eyes(0.38, 0.12, 0.03);
      [-0.28, 0, 0.28].forEach((a) => spot('#5e636c', a, 0.66, 0.011, 0.045, 0.008));
    } else if (kind === 3) { // rabbit
      [-1, 1].forEach((s) => { oval(2, main, s * 0.085, HY + 0.265, 0.01, 0.048, 0.13, 0.03, 14, -s * 0.13); oval(2, pink, s * 0.085, HY + 0.265, -0.019, 0.027, 0.1, 0.009, 10, -s * 0.13); });
      [-1, 1].forEach((s) => oval(2, white, s * 0.035, HY - 0.06, -0.172, 0.045, 0.036, 0.028, 12));
      oval(2, pink, 0, HY - 0.028, -0.196, 0.024, 0.017, 0.014); [-1, 1].forEach((s) => oval(2, '#ffffff', s * 0.012, HY - 0.105, -0.17, 0.011, 0.022, 0.008, 8)); eyes(0.4, 0.13, 0.028);
    } else if (kind === 4) { // owl
      [-1, 1].forEach((s) => { spot('#e9d4ae', s * 0.36, 0.06, 0.092, 0.098, 0.022, -0.008); cone(2, '#6d4524', [s * 0.12, HY + 0.12, -0.02], [s * 0.2, HY + 0.24, -0.02], 0.05, 0.6); });
      eyes(0.36, 0.08, 0.04, 0.012); cone(2, '#f09a1c', [0, HY - 0.015, -0.185], [0, HY - 0.095, -0.235], 0.033, 0.8, 8);
      [[0, -0.55], [-0.3, -0.75], [0.3, -0.75], [0, -0.95]].forEach(([a, e]) => spot('#e9d4ae', a, e, 0.022, 0.016, 0.01));
    } else if (kind === 5) { // frog
      [-1, 1].forEach((s) => { oval(2, main, s * 0.11, HY + 0.135, -0.055, 0.075, 0.075, 0.07, 14); oval(2, white, s * 0.11, HY + 0.145, -0.108, 0.048, 0.05, 0.025, 12); oval(2, black, s * 0.108, HY + 0.145, -0.131, 0.026, 0.03, 0.01, 10); spot('#f08a8a', s * 0.72, -0.2, 0.03, 0.022, 0.006); spot(black, s * 0.09, 0.06, 0.008, 0.008, 0.005, 0.001); });
      const m = []; for (let i = -5; i <= 5; i++) { const a = i * 0.16; m.push(on(a, -0.34 + a * a * 0.3, 0.001).p.toArray()); }
      for (let i = 1; i < m.length; i++) limb(2, '#2c4a1c', m[i - 1], m[i], 0.008, 0.008, 5);
      spot('#c8e89a', 0, -0.75, 0.11, 0.05, 0.012, -0.004);
    } else if (kind === 6) { // panda
      round(black, null, 0.145, 0.15, 0.07);
      [-1, 1].forEach((s) => spot(black, s * 0.42, 0.06, 0.047, 0.062, 0.018, -0.004, s * 0.6));
      [-1, 1].forEach((s) => { spot(white, s * 0.39, 0.1, 0.018, 0.019, 0.008, 0.014); spot(black, s * 0.385, 0.09, 0.01, 0.012, 0.006, 0.022); });
      oval(2, white, 0, HY - 0.062, -0.16, 0.078, 0.056, 0.05, 14); oval(2, black, 0, HY - 0.04, -0.21, 0.031, 0.022, 0.016); limb(2, black, [0, HY - 0.05, -0.211], [0, HY - 0.085, -0.205], 0.0055, 0.0055, 5);
    } else { // duck
      oval(2, '#f28a17', 0, HY - 0.035, -0.205, 0.095, 0.028, 0.09, 16, 0, -0.06); oval(2, '#d96f0c', 0, HY - 0.072, -0.188, 0.078, 0.022, 0.072, 14, 0, 0.05);
      [-1, 1].forEach((s) => oval(2, '#a85208', s * 0.028, HY - 0.009, -0.23, 0.008, 0.005, 0.012, 6));
      [[-0.028, 0.5], [0, 0], [0.03, -0.55]].forEach(([x, t]) => oval(2, main, x, HY + 0.2, 0.01, 0.016, 0.05, 0.016, 8, t)); eyes(0.4, 0.17, 0.028);
    }

    return done();
    function done() { const g = new THREE.BufferGeometry(), n = B.length, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    B.forEach((b, i) => { si[i * 4] = b; sw[i * 4] = 1; });
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(I);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.3);
    return g; }
  }
  const geos = new Map();
  const geoOf = (look) => { const k = [int(look.animal, 8), int(look.colour, 8), skinOf(look)].join(); let g = geos.get(k); if (!g) { if (geos.size > 60) { geos.forEach((q) => q.dispose()); geos.clear(); avs.forEach((a) => { a.mesh.geometry = null; a.key = ''; }); } geos.set(k, (g = figure(look))); } return g; };

  function skinned(geo, mat) {
    const mesh = new THREE.SkinnedMesh(geo, mat), bones = REST.map(() => new THREE.Bone());
    bones.forEach((b, i) => { const p = PARENT[i], r = REST[i], q = p < 0 ? [0, 0, 0] : REST[p]; b.position.set(r[0] - q[0], r[1] - q[1], r[2] - q[2]); (p < 0 ? mesh : bones[p]).add(b); });
    mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = mesh.receiveShadow = false;
    return { mesh, bones };
  }
  // somebody who belongs to the house (cafe.js): the owner moves the bones himself
  function person(look) { const root = new THREE.Group(), s = skinned(figure(look), material()); root.add(s.mesh); return { root, mesh: s.mesh, bones: s.bones }; }
  let mat = null;
  const whole = (m) => { m.userData.whole = true; return m; }; // no holes in people (core/world.js, ruin)
  const material = () => mat || (mat = SC.patch(whole(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }))));

  /* ---------- name tag: a picture that is always the same size on the screen ---------- */
  function paintTag(a, look, away, hp) {
    const c = a.canvas, g = c.getContext('2d'), text = a.name, font = '700 36px system-ui,"Segoe UI",sans-serif', small = '600 26px system-ui,"Segoe UI",sans-serif';
    g.font = font; const w1 = g.measureText(text).width; g.font = small; const w2 = away ? g.measureText('Away').width + 16 : 0, w = Math.ceil(w1 + w2 + 44);
    c.width = w; c.height = 84; g.fillStyle = 'rgba(14,16,19,.9)'; const r = 28;
    g.beginPath(); g.moveTo(r + 2, 2); g.arcTo(w - 2, 2, w - 2, 58, r); g.arcTo(w - 2, 58, 2, 58, r); g.arcTo(2, 58, 2, 2, r); g.arcTo(2, 2, w - 2, 2, r); g.fill();
    g.textBaseline = 'middle'; g.font = font; g.fillStyle = COLOURS[int(look.colour, 8)][2]; g.fillText(text, 22, 32);
    if (away) { g.font = small; g.fillStyle = '#c9ced4'; g.fillText('Away', 22 + w1 + 16, 32); }
    g.fillStyle = 'rgba(14,16,19,.9)'; g.fillRect(18, 62, w - 36, 18); g.fillStyle = hp <= 30 ? '#e2503f' : hp <= 60 ? '#e0a020' : '#45c46a'; g.fillRect(21, 65, (w - 42) * hp / 100, 12); // health
    if (a.tex) a.tex.dispose(); a.tex = new THREE.CanvasTexture(c); a.tex.encoding = THREE.sRGBEncoding; a.tex.minFilter = THREE.LinearFilter; a.tex.generateMipmaps = false; a.tag.material.map = a.tex; a.tag.material.needsUpdate = true; a.aspect = w / 84;
  }

  /* ---------- the friends in the school ---------- */
  const avs = new Map(); let clock = 0;
  function make(p) {
    const root = new THREE.Group(), turn = new THREE.Group(), s = skinned(geoOf(p.look || {}), material());
    turn.add(s.mesh); root.add(turn); const tag = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, toneMapped: false, fog: false }));
    tag.center.set(0.5, 0); tag.renderOrder = 20; root.add(tag); SC.scene.add(root);
    return { root, turn, mesh: s.mesh, bones: s.bones, ghost: null, name: '', seat: null, seatAt: new THREE.Vector3(1e9, 0, 0), seatT: 0, reach: [], tag, canvas: document.createElement('canvas'), tex: null, key: '', tagKey: '', yaw: p.yaw || 0, phase: 0, speed: 0, last: new THREE.Vector3().copy(p.pos), pose: null, born: 0, gone: 0, hit: 0, power: 0, heldId: null, held: null, heldWait: 0, see: true, seeWait: avs.size * 0.04, room: null, t: avs.size * 1.7 };
  }
  function free(a) { SC.scene.remove(a.root); if (a.tex) a.tex.dispose(); a.tag.material.dispose(); if (a.ghost) a.ghost.dispose(); a.mesh.skeleton.dispose(); }

  /* ---------- what is below a friend who sits, and what is in his hands ---------- */
  const q1 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), UPY = new THREE.Vector3(0, 1, 0);
  const quatOf = (r) => r.quat || q1.setFromAxisAngle(UPY, r.rot * PI / 180);
  const boxesOf = (r) => { const d = r.def || {}, s = r.size; if (d.shapes) return typeof d.shapes === 'function' ? d.shapes(r.it, s.w, s.h, s.d) : d.shapes; return SC.defaultShapes ? SC.defaultShapes(r.it) : [[s.w, s.h, s.d, 0, 0, 0]]; };
  // height of the seat over the floor the friend's feet are on
  function seatUnder(x, y, z) {
    let top = 0; const see = (h) => { if (h - y > 0.12 && h - y < 0.95 && h - y > top) top = h - y; };
    SC.near(x, z, 0.3, (o) => { if (o.ghost || (o.ref && o.ref.kind === 'thing')) return; const dx = x - o.x, dz = z - o.z; if (Math.abs(dx * o.c - dz * o.s) < o.hx + 0.03 && Math.abs(dx * o.s + dz * o.c) < o.hz + 0.03) see(o.y + o.hy); });
    SC.things.forEach((r) => {
      if (r.gone || Math.abs(r.x - x) > 2 || Math.abs(r.z - z) > 2 || Math.abs(r.y - y) > 1 || r.size.h < 0.25) return;
      v1.set(x - r.x, 0, z - r.z).applyQuaternion(quatOf(r).clone().invert());
      boxesOf(r).forEach(([w, h, d, bx, by, bz]) => { if (Math.abs(v1.x - bx) < w / 2 + 0.03 && Math.abs(v1.z - bz) < d / 2 + 0.03) see(r.y + by + h); });
    });
    return top || 0.46;
  }
  // nearest point of a thing to p (world), written into out
  function nearest(r, p, out) {
    const q = quatOf(r).clone(), inv = q.clone().invert(), l = v1.set(p.x - r.x, p.y - r.y, p.z - r.z).applyQuaternion(inv); let best = 1e9;
    boxesOf(r).forEach(([w, h, d, x, y, z]) => { v2.set(clamp(l.x, x - w / 2, x + w / 2), clamp(l.y, y, y + h), clamp(l.z, z - d / 2, z + d / 2)); const e = v2.distanceTo(l); if (e < best) { best = e; out.copy(v2); } });
    return out.applyQuaternion(q).add(v2.set(r.x, r.y, r.z));
  }
  // both arms to two points in the world: upper arm U and lower arm L are set so that the palm arrives there
  const ARM = [-1, 1].map((s) => ({ U: new THREE.Vector3(s * 0.015, -0.26, 0), L: new THREE.Vector3(s * 0.006, -0.283, -0.004), i: s < 0 ? 3 : 5 }));
  function hands(a, targets) {
    const b = a.bones; a.reach.length = 0;
    ARM.forEach((A, n) => {
      const sh = b[A.i], el = b[A.i + 1], to = sh.parent.worldToLocal(v3.copy(targets[n])).sub(sh.position);
      let d = to.length(); if (d > 0.54) { sh.position.addScaledVector(to, Math.min(0.13, d - 0.54) / d); d -= Math.min(0.13, d - 0.54); }
      d = clamp(d, 0.2, 0.543); const bend = Math.acos(clamp((d * d - A.U.lengthSq() - A.L.lengthSq() - 2 * A.U.x * A.L.x) / (2 * A.U.y * A.L.y), -1, 1));
      el.rotation.set(bend, 0, 0); v1.copy(A.L).applyEuler(el.rotation).add(A.U).normalize(); sh.quaternion.setFromUnitVectors(v1, to.normalize());
      sh.updateMatrixWorld(true); a.reach[n] = el.localToWorld(v1.copy(A.L)).distanceTo(targets[n]);
    });
  }
  const want = [new THREE.Vector3(), new THREE.Vector3()], shoulder = new THREE.Vector3();
  function grip(a, r) { // put both hands on the thing; lean towards it if it is far
    const b = a.bones; let far = 0;
    for (let pass = 0; pass < 2; pass++) {
      a.root.updateMatrixWorld(true); far = 0;
      for (let n = 0; n < 2; n++) { shoulder.set((n ? 1 : -1) * 0.2, 0, -0.1); b[3 + n * 2].getWorldPosition(v3); shoulder.applyAxisAngle(UPY, a.turn.rotation.y).add(v3); nearest(r, shoulder, want[n]); far = Math.max(far, want[n].distanceTo(v3)); }
      if (pass || far < 0.55) break; const lean = Math.min(0.5, (far - 0.54) / 0.34); b[1].rotation.x -= lean; b[2].rotation.x += lean;
    }
    hands(a, want);
  }
  const clearAll = () => { avs.forEach(free); avs.clear(); };

  // joint angles for what the friend does now; positive x turns a hanging arm or leg forwards, a negative z turn lifts the left arm outwards
  const KEYS = ['hip', 'lean', 'lh', 'lk', 'rh', 'rk', 'ls', 'le', 'rs', 're', 'lz', 'rz', 'hx'];
  function goal(a, p, air) {
    const g = { hip: 0, lean: 0, lh: 0, lk: 0, rh: 0, rk: 0, ls: 0, le: 0.12, rs: 0, re: 0.12, lz: -0.05, rz: 0.05, hx: clamp(p.pitch || 0, -0.65, 0.7) };
    if (p.sit) { // hips on the seat, feet on the floor; high seats: they hang; low seats: the legs go forward
      const hip = clamp((p.seat || 0.46) + 0.085, 0.2, 1.05), th = 1.5 + clamp((0.42 - hip) * 2, 0, 0.45), c = (hip - 0.08 - 0.41 * Math.cos(th)) / 0.41, shin = Math.acos(clamp(c, 0.1, 1));
      Object.assign(g, { hip, lh: th, lk: shin - th, rh: th, rk: shin - th, ls: 0.45, rs: 0.45, le: 0.6, re: 0.6, lean: 0.04 });
    }
    else if (p.away) Object.assign(g, { hip: 0.19, lh: 2.15, lk: -2.05, rh: 2.15, rk: -2.05, ls: 0.95, rs: 0.95, le: 0.45, re: 0.45, lean: -0.12, hx: -0.2, lz: 0.1, rz: -0.1 });
    else if (p.crouch) Object.assign(g, { lh: 1.35, lk: -2.25, rh: 1.2, rk: -2.1, ls: 0.6, rs: 0.6, le: 0.7, re: 0.7, lean: -0.5 });
    else if (air) Object.assign(g, { hip: 0.9, lh: 0.75, lk: -1.3, rh: 0.25, rk: -0.7, ls: 0.5, rs: 0.5, lz: -0.55, rz: 0.55 });
    if (!g.hip) g.hip = 0.08 + Math.max(0.41 * (Math.cos(g.lh) + Math.cos(g.lh + g.lk)), 0.41 * (Math.cos(g.rh) + Math.cos(g.rh + g.rk)));
    return g;
  }
  function animate(a, p, dt, snap) {
    const pos = p.pos, dx = pos.x - a.last.x, dz = pos.z - a.last.z, far = Math.hypot(dx, dz), dist = far > 1.5 ? 0 : far; a.last.copy(pos);
    const measured = dt > 0.001 ? dist / dt : 0, want = typeof p.speed === 'number' && isFinite(p.speed) ? p.speed : measured; a.speed += (Math.min(6, want) - a.speed) * Math.min(1, dt * 10); if (snap) a.speed = Math.min(6, want);
    const sitting = p.sit || p.away, moving = !sitting && a.speed > 0.15;
    // the body follows the head; while walking it turns the way it goes
    const yaw = p.yaw || 0; let aim = a.yaw, back = 1;
    if (moving && dist > 0.0005) { let off = wrap(Math.atan2(-dx, -dz) - yaw); if (Math.abs(off) > 1.8) off = wrap(off + PI); aim = yaw + clamp(off, -0.9, 0.9); if (Math.cos(Math.atan2(-dx, -dz) - aim) < 0) back = -1; a.back = back; }
    else if (moving) back = a.back || 1;
    else if (p.held != null || p.sit) aim = yaw; else if (Math.abs(wrap(yaw - a.yaw)) > 0.7) a.turning = true;
    if (!moving && a.turning) { aim = yaw; if (Math.abs(wrap(yaw - a.yaw)) < 0.08) a.turning = false; }
    a.yaw = snap ? (moving ? aim : yaw) : a.yaw + wrap(aim - a.yaw) * Math.min(1, dt * (moving ? 10 : 6));
    if (Math.abs(wrap(yaw - a.yaw)) > 1.3) a.yaw = yaw - Math.sign(wrap(yaw - a.yaw)) * 1.3;
    const floor = SC.floorAt ? SC.floorAt(pos.x, pos.z, pos.y, 0.45) : pos.y, air = !sitting && !p.stand && floor !== -Infinity && pos.y - floor > 0.2;
    const g = goal(a, p, air), k = snap || !a.pose ? 1 : 1 - Math.exp(-dt * 11), q = a.pose || (a.pose = g);
    KEYS.forEach((n) => { q[n] += (g[n] - q[n]) * k; });
    const o = Object.assign({}, q);
    // walking: the foot on the ground moves back as fast as the body moves on
    const walk = sitting || air ? 0 : clamp(a.speed / 0.7, 0, 1);
    if (walk > 0.01) {
      const amp = clamp(0.22 + a.speed * 0.11, 0, p.crouch ? 0.34 : 0.72), sa = Math.sin(amp);
      a.phase = (a.phase + back * 2 * PI * dist / (4 * 0.82 * Math.max(0.22, sa))) % (PI * 2);
      const s = Math.sin(a.phase), c = Math.cos(a.phase) * back, tri = Math.asin(0.96 * s) / Math.asin(0.96), th = Math.asin(sa * tri) * walk, lift = (p.crouch ? 0.5 : 0.55 + a.speed * 0.13) * walk;
      o.lh += th; o.rh -= th; const bl = Math.max(0, c) * lift, br = Math.max(0, -c) * lift; o.lk -= bl; o.rk -= br; o.lh += bl * 0.4; o.rh += br * 0.4;
      o.ls -= th * 0.8; o.rs += th * 0.8; o.le += walk * (0.2 + a.speed * 0.14); o.re += walk * (0.2 + a.speed * 0.14); if (!p.crouch) o.lean -= walk * a.speed * 0.028;
      if (!p.crouch) o.hip = 0.08 + Math.max(0.41 * (Math.cos(o.lh) + Math.cos(o.lh + o.lk)), 0.41 * (Math.cos(o.rh) + Math.cos(o.rh + o.rk)));
    }
    // something in the hands: both arms towards it
    if (p.held !== a.heldId) { a.heldId = p.held; a.held = null; a.heldWait = 0; }
    if (p.held != null) {
      a.heldWait -= dt; if ((!a.held || a.held.gone) && a.heldWait <= 0) { a.heldWait = 0.5; a.held = SC.things ? [...SC.things.values()].find((r) => r.nid === p.held) || null : null; }
      o.ls = o.rs = 1.15 - o.lean; o.le = o.re = 0.3; o.lz = 0.2; o.rz = -0.2; // until the thing is found
    }
    a.t += dt; const breath = Math.sin(a.t * 1.7);
    if (a.hit > 0) { a.hit = Math.max(0, a.hit - dt); const e = Math.sin(PI * (1 - a.hit / 0.6)) * a.power; o.lean += e * 0.45; o.hx += e * 0.3; o.lz -= e * 0.8; o.rz += e * 0.8; o.ls += e * 0.6; o.rs += e * 0.6; }
    if (a.punch > 0) { a.punch = Math.max(0, a.punch - dt); const e = Math.sin(PI * clamp(1 - a.punch / 0.34, 0, 1)); if (a.left) { o.ls += (1.5 - o.lean - o.ls) * e; o.le += (0.05 - o.le) * e; o.lz += 0.18 * e; } else { o.rs += (1.5 - o.lean - o.rs) * e; o.re += (0.05 - o.re) * e; o.rz -= 0.18 * e; } o.lean -= 0.12 * e; }
    const b = a.bones, hr = clamp(wrap(yaw - a.yaw), -1.3, 1.3);
    b[3].position.set(REST[3][0], REST[3][1] - REST[1][1], 0); b[5].position.set(REST[5][0], REST[5][1] - REST[1][1], 0);
    b[0].position.y = o.hip; b[1].rotation.x = o.lean; b[1].position.y = walk > 0.5 ? 0 : breath * 0.004;
    b[2].rotation.set(o.hx - o.lean, hr, 0, 'YXZ');
    b[3].rotation.set(o.ls, 0, o.lz - (walk ? 0 : breath * 0.012)); b[5].rotation.set(o.rs, 0, o.rz + (walk ? 0 : breath * 0.012)); b[4].rotation.x = o.le; b[6].rotation.x = o.re;
    b[7].rotation.x = o.lh; b[8].rotation.x = o.lk; b[10].rotation.x = o.rh; b[11].rotation.x = o.rk;
    // feet stay flat on the floor, but not in the air or with the knees up
    const flat = p.away && !p.sit ? 0.9 : 1; b[9].rotation.x = -(o.lh + o.lk) * flat; b[12].rotation.x = -(o.rh + o.rk) * flat;
    return o.hip;
  }

  const from = new THREE.Vector3(), dir = new THREE.Vector3();
  function lineFree(cam, x, y, z) { dir.set(x, y, z).sub(cam); const d = dir.length(); if (d < 0.6 || !SC.pick) return true; dir.divideScalar(d); from.copy(cam); const h = SC.pick(d - 0.25, from, dir); return !h || !!(h.ref && h.ref.kind === 'thing'); }

  function update(dt) {
    const net = SC.net, players = net && net.state !== 'off' && net.players;
    if (!players || !players.size) { if (avs.size && !(net && net.state !== 'off')) clearAll(); if (!avs.size) return; }
    if (!SC.scene) return; clock += dt;
    before.forEach((f) => f(dt)); // vehicles first: they are placed under their riders
    const cam = SC.camera.position, pl = SC.player, proj = SC.camera.projectionMatrix.elements[5], H = (SC.canvas && SC.canvas.clientHeight) || innerHeight;
    if (players) players.forEach((p, id) => {
      if (!p || !p.pos) return; let a = avs.get(id), snap = false;
      if (a && a.gone) { free(a); avs.delete(id); a = null; }
      if (!a) { a = make(p); avs.set(id, a); snap = true; a.born = a.pop ? 0 : 1; }
      const look = p.look || {}, key = [look.animal, look.colour, look.skin].join();
      if (key !== a.key) { a.key = key; a.mesh.geometry = geoOf(look); }
      a.name = name(look, id); const hp = p.hp == null ? 100 : p.hp, tk = key + !!p.away + a.name + Math.ceil(hp / 5); if (tk !== a.tagKey) { a.tagKey = tk; paintTag(a, look, !!p.away, hp); }
      let o = null; for (const f of poses) if ((o = f(p))) break; o = o || {};
      const q = { pos: a.at || (a.at = new THREE.Vector3()), yaw: o.yaw != null ? o.yaw : p.yaw, pitch: p.pitch, speed: o.speed != null ? o.speed : p.speed, sit: o.sit != null ? o.sit : p.sit, crouch: p.crouch && !o.sit, away: p.away, held: p.held, stand: o.stand, seat: 0 };
      q.pos.set(o.x != null ? o.x : p.pos.x, o.y != null ? o.y : p.pos.y, o.z != null ? o.z : p.pos.z);
      if (q.sit) {
        if (o.seatY != null) q.seat = o.seatY - q.pos.y;
        else { a.seatT -= dt; if (a.seatT <= 0 || a.seatAt.distanceToSquared(q.pos) > 0.003) { a.seatT = 0.5; a.seatAt.copy(q.pos); a.seat = seatUnder(q.pos.x, q.pos.y, q.pos.z); } q.seat = a.seat; }
      }
      a.root.position.copy(q.pos); a.root.position.y += o.dy || 0; a.pose0 = q;
      // only drawn when the room it is in is drawn
      if (!a.room || a.roomAtX === undefined || Math.abs(p.pos.x - a.roomAtX) + Math.abs(p.pos.z - a.roomAtZ) + Math.abs(p.pos.y - a.roomAtY) > 0.15) { a.room = SC.roomAt(p.pos.x, p.pos.y + 0.4, p.pos.z) || SC.OUT; a.roomAtX = p.pos.x; a.roomAtY = p.pos.y; a.roomAtZ = p.pos.z; }
      const vis = a.room === pl.room || a.room.draw > 0;
      if (!vis) { a.root.visible = false; a.last.copy(p.pos); a.hidden = true; return; }
      if (a.hidden) { a.hidden = false; snap = true; } a.root.visible = true;
      const hip = animate(a, q, dt, snap);
      if (o.yaw != null) a.yaw = o.yaw; else if (p.held != null) a.yaw = p.yaw;
      a.turn.rotation.order = 'YXZ'; a.turn.rotation.y = a.yaw; a.down = (a.down || 0) + ((hp === 0 ? 1 : 0) - (a.down || 0)) * Math.min(1, dt * 9); a.turn.rotation.x = a.down * PI / 2; a.turn.position.y = a.down * 0.17; // knocked out: on the back
      if (a.born < 1) a.born = Math.min(1, a.born + dt / 0.3);
      const s = a.born < 1 ? Math.max(0.01, 1 + 2.4 * Math.pow(a.born - 1, 3) + 1.4 * Math.pow(a.born - 1, 2)) : 1; a.turn.scale.setScalar(s);
      // name tag
      const top = hip + 0.99 + TALL[int(look.animal, 8)] - (p.crouch && !p.sit ? 0.07 : 0); a.tag.position.set(0, top, 0);
      const d = Math.hypot(p.pos.x - cam.x, p.pos.y + top - cam.y, p.pos.z - cam.z);
      // somebody inside the own head is not drawn
      const at = a.root.position, near = Math.hypot(at.x - cam.x, cam.y - clamp(cam.y, at.y, at.y + hip + 0.85), at.z - cam.z), solid = clamp((near - 0.5) / 0.4, 0, 1);
      a.turn.visible = solid > 0.01;
      if (solid < 1) { if (!a.ghost) a.ghost = SC.patch(whole(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, transparent: true }))); a.ghost.opacity = solid; a.mesh.material = a.ghost; } else a.mesh.material = material();
      a.seeWait -= dt; if (a.seeWait <= 0 || snap) { a.seeWait = 0.25; a.see = d < 26 && (lineFree(cam, p.pos.x, p.pos.y + top + 0.05, p.pos.z) || lineFree(cam, p.pos.x, p.pos.y + top - 0.45, p.pos.z)); }
      const fade = clamp((25 - d) / 5, 0, 1); a.tag.visible = a.see && fade > 0 && near >= 0.9; a.tag.material.opacity = fade;
      const px = (innerWidth < 500 || H < 500 ? 21 : 26) * (d > 15 ? 15 / d : 1), sy = 2.8 * px / (H * proj); a.tag.scale.set(sy * a.aspect, sy, 1);
      a.reach.length = 0;
      if (o.reach) { a.root.updateMatrixWorld(true); hands(a, o.reach); } else if (p.held != null && a.held && !a.held.gone) grip(a, a.held);
      a.root.updateMatrixWorld(true);
    });
    aside();
    avs.forEach((a, id) => { // those who left shrink away
      if (players && players.has(id)) return; a.gone += dt; const s = 1 - a.gone / 0.22;
      if (s <= 0 || !players) { free(a); avs.delete(id); return; } a.turn.scale.setScalar(s); a.tag.visible = false; a.root.updateMatrixWorld(true);
    });
  }

  /* ---------- everybody starts at the same place: who joins steps aside ---------- */
  let step = 0;
  function aside() {
    if (!step) return; const net = SC.net, pl = SC.player, me = pl.pos; if (net.state !== 'guest') { step = 0; return; }
    let known = net.players.size > 0; net.players.forEach((p) => { if (p.pos.y < -50) known = false; });
    if (!known && performance.now() - step < 3000) return; step = 0; if (pl.seat) return;
    const crowded = (x, y, z, d) => [...net.players.values()].some((p) => Math.abs(p.pos.y - y) < 1.2 && Math.hypot(p.pos.x - x, p.pos.z - z) < d);
    if (!crowded(me.x, me.y, me.z, 0.8)) return;
    const taken = (x, y, z) => { let b = false; SC.near(x, z, 0.35, (o) => { if (b || o.walk || o.ghost || o.y + o.hy < y + 0.32 || o.y - o.hy > y + 1.75) return; const dx = x - o.x, dz = z - o.z; if (Math.hypot(Math.max(0, Math.abs(dx * o.c - dz * o.s) - o.hx), Math.max(0, Math.abs(dx * o.s + dz * o.c) - o.hz)) < 0.3) b = true; }); return b; };
    const n = seqOf(net.me), room = SC.roomAt(me.x, me.y + 0.4, me.z);
    for (const need of [true, false]) for (const d of [1.2, 1.5, 1, 1.9]) for (let i = 0; i < 12; i++) {
      const a = pl.yaw + PI / 2 + (i + n * 3) * PI / 6, x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d, y = SC.floorAt(x, z, me.y, 0.4);
      if (Math.abs(y - me.y) > 0.4 || (need && SC.roomAt(x, y + 0.4, z) !== room) || taken(x, y, z) || taken((x + me.x) / 2, y, (z + me.z) / 2) || crowded(x, y, z, 0.8)) continue;
      SC.teleport(x, y, z, Math.atan2(x - me.x, z - me.z)); return; // turned towards the place where the others are
    }
  }

  // drawn with every picture, also while a menu is open. SC.render is wrapped: it is there before any module, in whatever order they load
  let last = 0; const render = SC.render;
  SC.render = () => {
    if (avs.size || (SC.net && SC.net.players && SC.net.players.size)) {
      const now = performance.now(), dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0; last = now;
      try { update(dt); } catch (e) { console.error('friends', e); clearAll(); SC.render = render; }
    } else last = 0;
    if (render) render();
  };

  /* ---------- join, leave, hit ---------- */
  let since = 0, was = 'off';
  if (SC.on) SC.on('net', (e) => {
    if (!e) return; const net = SC.net, state = net ? net.state : 'off';
    if (state !== was) {
      if (state === 'guest') { since = step = performance.now(); shared.forEach((q) => SC.as(null, true, () => q.set(JSON.parse(q.start), 'p0', true))); }
      if (state === 'off') { clearAll(); gone.forEach((f) => f(null)); }
      was = state;
    }
    const p = e.player; if (!p) return;
    if (e.type === 'leave') gone.forEach((f) => f(p.id));
    if (e.type === 'join' || e.type === 'leave') {
      if (performance.now() - since < 1500) return; // those who were there already
      SC.say(name(p.look, p.id) + (e.type === 'join' ? ' joined' : ' left')); SC.sound(e.type === 'join' ? 'friend_in' : 'friend_out', { vol: 0.7 });
      if (e.type === 'join' && p.pos && SC.scene && !avs.has(p.id)) { const a = make(p); a.born = 0; a.pop = true; avs.set(p.id, a); }
    } else if (e.type === 'punch') { const a = avs.get(p.id); if (a) { a.punch = 0.34; a.left = !a.left; if (!e.me) SC.sound('throw', { at: [p.pos.x, p.pos.y + 1.2, p.pos.z], vol: 0.25 }); }
    } else if (e.type === 'hit') { const a = avs.get(p.id); if (a) { a.hit = 0.6; a.power = 0.35 + 0.65 * clamp(+e.power || 0, 0, 1); } }
  });

  /* ---------- little pictures of the figure for the menu ---------- */
  const shots = new Map(); let studio = null;
  function picture(look, w, h, part) {
    const key = [look.animal, look.colour, look.skin, w, h, part].join(); if (shots.has(key)) return shots.get(key);
    const ren = SC.renderer; if (!ren) return ''; let url = '';
    try {
      if (!studio) { const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffffff, 0.7); sun.position.set(-1.5, 2, -3); scene.add(new THREE.HemisphereLight(0xffffff, 0x777068, 0.65), sun); const s = skinned(geoOf(look), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })); s.mesh.frustumCulled = false; scene.add(s.mesh); studio = { scene, mesh: s.mesh, cam: new THREE.PerspectiveCamera(22, 1, 0.1, 20) }; }
      const q = 2, W = w * q, H = h * q, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }); rt.texture.encoding = THREE.sRGBEncoding;
      studio.mesh.geometry = geoOf(look); const cam = studio.cam, head = part === 'head', y = head ? 1.59 : 0.97, span = head ? 0.66 : 2.04, d = span / 2 / Math.tan(cam.fov * PI / 360);
      cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(-d * (head ? 0.2 : 0.3), y + d * 0.08, -d); cam.lookAt(0, y, 0); studio.scene.updateMatrixWorld(true);
      const col = ren.getClearColor(new THREE.Color()), al = ren.getClearAlpha(), was = ren.getRenderTarget(); ren.setRenderTarget(rt); ren.setClearColor(0x000000, 0); ren.clear(); ren.render(studio.scene, cam);
      const px = new Uint8Array(W * H * 4); ren.readRenderTargetPixels(rt, 0, 0, W, H, px); ren.setRenderTarget(was); ren.setClearColor(col, al); rt.dispose();
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), img = g.createImageData(W, H);
      for (let r = 0; r < H; r++) img.data.set(px.subarray((H - 1 - r) * W * 4, (H - r) * W * 4), r * W * 4);
      g.putImageData(img, 0, 0); url = c.toDataURL('image/png'); shots.set(key, url);
    } catch (e) { console.error('picture', e); }
    return url;
  }

  SC.friends = { animals: ANIMALS, colours: COLOURS, name, picture, update, figure, person, list: avs, sync, mayUse, isRider, poses, before, gone };
})();
