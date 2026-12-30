/* Breaking glass: panes in walls, glass strips, frosted windows and glass doors break when a blaster hits them or something is thrown hard at
   them. The panes are found in the finished building (all boxes of glass, one per field between two bars), so nothing has to be marked.
   Breaking hides the triangles of the pane, puts jagged rests along the frame, drops shards and takes the collider away. Behind a frosted window
   there is a painted sky; the way out stays closed. Whole again after the secret button (nuke.js, 'rebuilt') and in a new game.
   SC.glass: ray(o, d, max) -> {pane, t, point}, smash(pane, quiet), door(fixture), near([x,y,z], r), mend(), panes. Friends: 'glass:n' in friends.sync. */
(function () {
  const SC = window.SC, P = SC.plan, PI = Math.PI, HARD = 7.5, CHUNK = 90;
  const panes = [], leaves = []; let shards = null, bits = [];
  const G = (SC.glass = { panes, leaves });
  const clearMat = () => SC.K.mat('#7fb0c8', { rough: 0.05, metal: 0.1, opacity: 0.8, side: THREE.DoubleSide });
  const skyMat = () => G.sky || (G.sky = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: SC.K.canvasTex('glass:sky', 512, 256, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#6fb7e8'); q.addColorStop(1, '#d8eef8'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; [[70, 70, 24], [100, 60, 30], [132, 72, 22], [330, 100, 20], [356, 90, 27], [386, 102, 20]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
    [['#7fae6a', 200, 26, 1], ['#5f9450', 222, 16, 2]].forEach(([c, y, a, k]) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / w * 2 * PI * k + k) * a * 0.6); g.lineTo(w, h); g.fill(); });
  }) }));

  /* ---------- finding the panes ---------- */
  function scan() {
    const frost = SC.frosted(), seen = new Set(), v = new THREE.Vector3(), roots = SC.sharedParts.slice(); P.rooms.forEach((r) => { if (r.arch) roots.push(r.arch); });
    roots.forEach((root) => { root.updateMatrixWorld(true); root.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh || seen.has(m)) return; seen.add(m); const mat = m.material, fr = mat === frost; if (!fr && !(mat.transparent && mat.opacity < 0.3)) return;
      const g = m.geometry, a = g.attributes.position, ix = g.index, n = ix ? ix.count : a.count; if (n % 36) return;
      for (let s = 0; s < n; s += 36) {
        const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = s; i < s + 36; i++) { v.fromBufferAttribute(a, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld); [v.x, v.y, v.z].forEach((q, j) => { lo[j] = Math.min(lo[j], q); hi[j] = Math.max(hi[j], q); }); }
        const w = hi[0] - lo[0], h = hi[1] - lo[1], d = hi[2] - lo[2], al = d < w; if (Math.min(w, d) > 0.03 || Math.max(w, d) < 0.15 || h < 0.15) continue;
        panes.push({ al, c: al ? (lo[2] + hi[2]) / 2 : (lo[0] + hi[0]) / 2, u0: al ? lo[0] : lo[2], u1: al ? hi[0] : hi[2], y0: lo[1], y1: hi[1], frost: fr, mesh: m, at: s, root, broken: false });
      }
    }); });
    const key = (p) => [p.y0, p.c, p.u0, p.u1, p.y1, +p.al, +p.frost].map((q) => q.toFixed(2)).join(); panes.forEach((p) => { p.key = key(p); }); panes.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)); // the same order on every computer
    P.cuts.forEach((c) => { if (c.leaves) c.leaves.forEach((f) => leaf(f)); }); SC.fixtures.forEach((f) => { if (!f.isDoor && f.name === 'Fab lab') leaf(f); });
    if (SC.friends && SC.friends.sync) [[panes, 'glass:', smash], [leaves, 'glassdoor:', (l) => door(l.f)]].forEach(([list, name, hit]) => { for (let i = 0; i < list.length; i += CHUNK) { const part = list.slice(i, i + CHUNK);
      SC.friends.sync(name + i / CHUNK, () => part.map((p) => (p.broken ? 1 : 0)).join(''), (s, from, reset) => {
        if (typeof s !== 'string' || s.length !== part.length || !/^[01]+$/.test(s)) return false; part.forEach((p, k) => { if (s[k] === '1') hit(p); else if (reset && p.broken) mendOne(p); }); return true; }); } });
  }
  function leaf(f) { const m = []; f.obj.traverse((q) => { if (q.isMesh && q.material.transparent && q.material.opacity < 0.3) m.push(q); }); if (m.length) { const l = { f, m, broken: false }; f.glass = l; leaves.push(l); } }

  /* ---------- where a line meets glass ---------- */
  G.ray = function (o, d, max) {
    let best = null, bt = max;
    for (const p of panes) { if (p.broken) continue; const dn = p.al ? d.z : d.x; if (Math.abs(dn) < 1e-5) continue; const t = (p.c - (p.al ? o.z : o.x)) / dn; if (t < 0 || t >= bt) continue; const u = (p.al ? o.x + d.x * t : o.z + d.z * t), y = o.y + d.y * t; if (u > p.u0 && u < p.u1 && y > p.y0 && y < p.y1) { bt = t; best = p; } }
    return best && { pane: best, t: bt, point: new THREE.Vector3().copy(d).multiplyScalar(bt).add(o) };
  };
  G.near = (q, r) => panes.filter((p) => { if (p.broken) return false; const u = p.al ? q[0] : q[2], n = (p.al ? q[2] : q[0]) - p.c, a = Math.max(p.u0 - u, 0, u - p.u1), b = Math.max(p.y0 - q[1], 0, q[1] - p.y1); return Math.hypot(a, b, n) < r; });
  // the hole a broken pane left: nothing to make a dent in
  G.hole = (q) => panes.some((p) => p.broken && Math.abs((p.al ? q.z : q.x) - p.c) < 0.2 && (p.al ? q.x : q.z) > p.u0 && (p.al ? q.x : q.z) < p.u1 && q.y > p.y0 && q.y < p.y1);

  /* ---------- breaking ---------- */
  const mid = (p) => (p.al ? [(p.u0 + p.u1) / 2, (p.y0 + p.y1) / 2, p.c] : [p.c, (p.y0 + p.y1) / 2, (p.u0 + p.u1) / 2]);
  function hide(p, on) { // the 12 triangles of the pane
    const a = p.mesh.geometry.attributes.position, ix = p.mesh.geometry.index;
    if (ix) { if (on) p.old = Array.from({ length: 36 }, (_, i) => ix.getX(p.at + i)); for (let i = 0; i < 36; i++) ix.setX(p.at + i, on ? p.old[0] : p.old[i]); ix.needsUpdate = true; }
    else { if (on) p.old = a.array.slice(p.at * 3, (p.at + 36) * 3); for (let i = 0; i < 108; i++) a.array[p.at * 3 + i] = on ? p.old[i % 3] : p.old[i]; a.needsUpdate = true; }
  }
  // the dark pane that closes the same window seen from outside (core/world.js); with it gone one can look into the room
  function outside(p, on) { const o = SC.outerPanes; if (!o || !o.mesh) return; const m = mid(p), q = p.out || (p.out = o.list.find((k) => k.al === p.al && Math.abs(k.c - p.c) < 0.3 && Math.abs(k.y - m[1]) < 0.5 && Math.abs(k.u - (p.al ? m[0] : m[2])) < 0.35)); if (!q) return; const ix = o.mesh.geometry.index; if (!q.old) q.old = Array.from({ length: 6 }, (_, i) => ix.getX(q.at + i)); for (let i = 0; i < 6; i++) ix.setX(q.at + i, on ? q.old[0] : q.old[i]); ix.needsUpdate = true; const r = q.room; r.openWin = Math.max(0, (r.openWin || 0) + (on ? 1 : -1)); }
  function walls(p) { // the collider of a glazing goes from end to end: put one behind every pane that is left
    if (p.frost) return; let s = p.solid;
    if (!s) { const m = mid(p); SC.near(m[0], m[2], 0.4, (o) => { if (!o.glass || o.ref) return; const u = p.al ? o.x : o.z, h = p.al ? o.hx : o.hz, n = Math.abs((p.al ? o.z : o.x) - p.c); if (n < 0.03 && (p.al ? o.hz : o.hx) < 0.05 && p.u0 > u - h - 0.02 && p.u1 < u + h + 0.02 && Math.abs(o.y - m[1]) < 0.1) s = o; }); if (!s) return; }
    const set = s.set || (s.set = { whole: s, list: [], now: [s] }); if (!set.list.length) { const u = p.al ? s.x : s.z, h = p.al ? s.hx : s.hz; set.list = panes.filter((q) => q.al === p.al && !q.frost && Math.abs(q.c - p.c) < 0.03 && q.u0 > u - h - 0.02 && q.u1 < u + h + 0.02 && Math.abs((q.y0 + q.y1) / 2 - s.y) < 0.1); set.list.forEach((q) => { q.solid = s; }); }
    set.now.forEach(SC.delSolid); const left = set.list.filter((q) => !q.broken);
    set.now = left.length === set.list.length ? [SC.addSolid(s)] : left.map((q) => (q.al ? SC.solid(q.u0, q.y0, q.c - 0.03, q.u1, q.y1, q.c + 0.03, { glass: true }) : SC.solid(q.c - 0.03, q.y0, q.u0, q.c + 0.03, q.y1, q.u1, { glass: true })));
  }
  function jags(p, seed) { // sharp pieces along the frame
    const r = SC.rng(SC.hash(seed)), pos = [], w = p.u1 - p.u0, h = p.y1 - p.y0, pt = (u, y) => (p.al ? pos.push(u, y, p.c) : pos.push(p.c, y, u)), cap = Math.min(w, h) * 0.3;
    [[p.u0, p.y0, 1, 0, 0, 1, w], [p.u0, p.y1, 1, 0, 0, -1, w], [p.u0, p.y0, 0, 1, 1, 0, h], [p.u1, p.y0, 0, 1, -1, 0, h]].forEach(([u, y, a, b, na, nb, len]) => { let k = 0; while (k < len - 0.02) { const s = Math.min(len - k, 0.07 + r() * 0.13), l = Math.min(cap, 0.04 + r() * r() * 0.3), m = k + s * (0.2 + r() * 0.6); pt(u + a * k, y + b * k); pt(u + a * (k + s), y + b * (k + s)); pt(u + a * m + na * l, y + b * m + nb * l); k += s; } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
  }
  function rest(p) { // the sharp pieces, and the painted sky behind a frosted window
    const w = p.u1 - p.u0, h = p.y1 - p.y0, g = jags(p, p.key);
    p.rest = new THREE.Group(); p.rest.add(new THREE.Mesh(g, p.frost ? SC.K.mat('#dfe6ea', { rough: 0.9, emissive: '#e6eef4', glow: 0.5, side: THREE.DoubleSide }) : clearMat()));
    if (p.frost) {
      const m = mid(p), out = [1, -1].find((s) => { const q = SC.roomAt(m[0] + (p.al ? 0 : s * 0.5), m[1], m[2] + (p.al ? s * 0.5 : 0)); return !q; }) || 1, c = p.c + out * 0.09, q = new THREE.PlaneGeometry(w, h), uv = q.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (p.u0 + uv.getX(i) * w) / 7, Math.min(1, 0.05 + (uv.getY(i) * h + 0.1) / 2.4));
      const b = new THREE.Mesh(q, skyMat()); if (!p.al) b.rotation.y = -PI / 2; b.position.set(p.al ? m[0] : c, m[1], p.al ? c : m[2]); p.rest.add(b);
    }
    p.root.add(p.rest); p.rest.updateMatrixWorld(true);
  }
  function smash(p) {
    if (p.broken) return; p.broken = true; hide(p, true); outside(p, true); walls(p); rest(p); const m = mid(p), far = Math.hypot(m[0] - SC.player.pos.x, m[2] - SC.player.pos.z);
    if (far < 22) { SC.sound('shatter', { at: m, vol: 0.9 }); fall((r) => { const u = p.u0 + r() * (p.u1 - p.u0), y = p.y0 + r() * (p.y1 - p.y0); return p.al ? [u, y, p.c] : [p.c, y, u]; }, Math.min(44, 10 + Math.round((p.u1 - p.u0) * (p.y1 - p.y0) * 22)), p.frost); }
  }
  function door(f) {
    const l = f.glass; if (!l || l.broken) return; l.broken = true; l.m.forEach((q) => { q.visible = false; });
    if (!l.rests) { l.rests = []; const v = new THREE.Vector3(); l.m.forEach((q) => { const a = q.geometry.attributes.position, ix = q.geometry.index, n = ix ? ix.count : a.count; if (n % 36) return; for (let k = 0; k < n; k += 36) { const b = new THREE.Box3(); for (let i = k; i < k + 36; i++) b.expandByPoint(v.fromBufferAttribute(a, ix ? ix.getX(i) : i)); if (b.max.z - b.min.z > 0.03 || b.max.x - b.min.x < 0.1 || b.max.y - b.min.y < 0.1) continue; const o = new THREE.Mesh(jags({ al: true, c: (b.min.z + b.max.z) / 2, u0: b.min.x, u1: b.max.x, y0: b.min.y, y1: b.max.y }, f.name + k), clearMat()); q.parent.add(o); l.rests.push(o); } }); } l.rests.forEach((q) => { q.visible = true; }); if (f.redraw) f.redraw(); const a = f.rot * PI / 180, w = f.lw || 0.9, h = f.lh || 2, at = (r) => { const x = 0.12 + r() * (w - 0.24); return [f.x + Math.cos(a) * x, f.y + 0.25 + r() * (h - 0.5), f.z - Math.sin(a) * x]; };
    SC.sound('shatter', { at: [f.x + Math.cos(a) * w / 2, f.y + 1.2, f.z - Math.sin(a) * w / 2], vol: 0.9 }); fall(at, 34, false);
  }
  function mendOne(p) { p.broken = false; if (p.f) { p.m.forEach((q) => { q.visible = true; }); (p.rests || []).forEach((q) => { q.visible = false; }); if (p.f.redraw) p.f.redraw(); return; } hide(p, false); outside(p, false); walls(p); if (p.rest) { p.root.remove(p.rest); p.rest.children.forEach((q) => q.geometry.dispose()); p.rest = null; } }
  G.smash = smash; G.door = door; G.mend = () => { panes.concat(leaves).forEach((p) => { if (p.broken) mendOne(p); }); };

  /* ---------- falling pieces: one mesh for all ---------- */
  const NB = 150, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3(), rnd = Math.random; let nextB = 0;
  function fall(at, n) {
    if (!shards) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.4, 0, 0.6, -0.3, 0, 0.05, 0.6, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); shards = new THREE.InstancedMesh(g, SC.patch(new THREE.MeshStandardMaterial({ color: 0x8fbdd2, transparent: true, opacity: 0.8, roughness: 0.1, side: THREE.DoubleSide })), NB); shards.frustumCulled = false; for (let i = 0; i < NB; i++) { bits.push({ life: 0 }); shards.setMatrixAt(i, M.makeScale(0, 0, 0)); } SC.scene.add(shards); }
    for (let i = 0; i < n; i++) { const b = bits[nextB]; nextB = (nextB + 1) % NB; const p = at(rnd); Object.assign(b, { x: p[0], y: p[1], z: p[2], vx: (rnd() - 0.5) * 2.4, vy: rnd() * 1.2, vz: (rnd() - 0.5) * 2.4, s: 0.04 + rnd() * 0.13, r: [rnd() * 6, rnd() * 6, rnd() * 6], w: [(rnd() - 0.5) * 12, (rnd() - 0.5) * 12, (rnd() - 0.5) * 12], life: 3 + rnd() * 2, f: null }); b.f = SC.floorAt(b.x, b.z, b.y, 0.2); }
    shards.visible = true;
  }
  SC.tick((dt) => {
    if (!shards || !shards.visible) return; let any = false;
    bits.forEach((b, i) => { if (b.life <= 0) return; b.life -= dt; any = true; const low = b.y <= b.f + 0.012; if (!low) { b.vy -= 9.8 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; for (let k = 0; k < 3; k++) b.r[k] += b.w[k] * dt; if (b.y <= b.f + 0.012) { b.y = b.f + 0.012; b.r[0] = PI / 2; b.r[1] = 0; } } const s = b.life <= 0 ? 0 : b.s * Math.min(1, b.life * 2); shards.setMatrixAt(i, M.compose(A.set(b.x, b.y, b.z), Q.setFromEuler(E.set(b.r[0], b.r[1], b.r[2])), B.set(s, s, s))); });
    shards.instanceMatrix.needsUpdate = true; if (!any) shards.visible = false;
  });

  /* ---------- something thrown hard ---------- */
  SC.on('hit', ({ rec, speed, other }) => {
    if (speed < HARD || rec.mass < 0.05 || rec.follow || !rec.b) return; if (other && other.glass) { door(other); return; } if (other) return;
    const b = rec.b.position, l = G.near([b.x, b.y, b.z], Math.max(rec.size.w, rec.size.h, rec.size.d) / 2 + 0.16); l.sort((p, q) => Math.abs((p.al ? b.z : b.x) - p.c) - Math.abs((q.al ? b.z : b.x) - q.c)); if (l.length) smash(l[0]);
  });
  SC.on('furnished', () => { try { scan(); } catch (e) { console.error('glass', e); } }); SC.on('rebuilt', G.mend);
})();
