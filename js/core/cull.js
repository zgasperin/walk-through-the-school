/* Cull: draws only what can be seen. world.js (updateDrawn) follows the doors and other openings from the player's room and leaves the
   parts of the picture through which a room can be seen in r.rects. Here every mesh of the rooms is left out that is in none of them.
   It uses the layer of a mesh (0 = draw, 1 = left out), never its `visible`: that belongs to the modules. A second camera (the mirrors in
   toilets.js) switches layer 1 on. SC.cullOn = false draws everything as before. */
(function () {
  const SC = window.SC, P = SC.plan, vp = new THREE.Matrix4(), box = new THREE.Box3(), one = new THREE.Box3(), M = new THREE.Matrix4(), W = 0.02, E = 0.004;
  SC.cullOn = true; const ON = 1, OFF = 2; let e = vp.elements, stat = (SC.cullStat = { tested: 0, off: 0 });

  // the box of a mesh in its own space; instances that are scaled away do not count
  function ownBox(m, q) {
    const g = m.geometry, p = g.attributes.position; if (!g.boundingBox || (q.g === g && q.pv !== p.version)) g.computeBoundingBox(); q.g = g; q.pv = p.version;
    if (!m.isInstancedMesh) return q.b.copy(g.boundingBox);
    q.iv = m.instanceMatrix.version; q.n = m.count; q.b.makeEmpty();
    for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); const a = M.elements; if (Math.abs(a[0]) + Math.abs(a[1]) + Math.abs(a[2]) < 1e-9 && Math.abs(a[4]) + Math.abs(a[5]) + Math.abs(a[6]) < 1e-9) continue; q.b.union(one.copy(g.boundingBox).applyMatrix4(M)); }
    return q.b;
  }
  function look(m) {
    let q = m.cullInfo, dirty = false; if (!q) q = m.cullInfo = { b: new THREE.Box3(), w: new THREE.Box3(), a: NaN, c: 0, d: 0, e: 0, f: 0, x: 0, y: 0, z: 0, rooms: [], g: null };
    if (q.g !== m.geometry || q.pv !== m.geometry.attributes.position.version || (m.isInstancedMesh && (q.iv !== m.instanceMatrix.version || q.n !== m.count))) { ownBox(m, q); dirty = true; }
    const a = m.matrixWorld.elements; if (a[12] !== q.x || a[13] !== q.y || a[14] !== q.z || a[0] !== q.a || a[1] !== q.c || a[2] !== q.d || a[5] !== q.e || a[6] !== q.f) dirty = true; // moved, turned or scaled
    if (dirty) { // the box in the world and the rooms it touches: a railing or a sign may belong to one room and hang in the next one
      q.x = a[12]; q.y = a[13]; q.z = a[14]; q.a = a[0]; q.c = a[1]; q.d = a[2]; q.e = a[5]; q.f = a[6]; q.w.copy(q.b); if (!q.b.isEmpty()) q.w.applyMatrix4(m.matrixWorld); const n = q.w.min, x = q.w.max;
      q.rooms = q.b.isEmpty() ? [] : P.rooms.filter((r) => n.x < r.x1 + 0.35 && x.x > r.x0 - 0.35 && n.z < r.z1 + 0.35 && x.z > r.z0 - 0.35 && n.y < r.y + r.h + 0.6 && x.y > r.y - 0.4);
    }
    return q;
  }
  const S = new Float64Array(24), EDGE = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7]; let x0, y0, x1, y1;
  const add = (x, y, w) => { x /= w; y /= w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
  function screen(b) { // the box in the picture (-1..1), cut off at the camera; false = behind it
    let front = 0; x0 = y0 = 9e9; x1 = y1 = -9e9;
    const n = b.min, u = b.max; for (let i = 0; i < 8; i++) { const x = i & 1 ? u.x : n.x, y = i & 2 ? u.y : n.y, z = i & 4 ? u.z : n.z, w = e[3] * x + e[7] * y + e[11] * z + e[15], k = i * 3; S[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; S[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; S[k + 2] = w; if (w > W) { front++; const X = S[k] / w, Y = S[k + 1] / w; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; } }
    if (!front) return false;
    if (front < 8) for (let i = 0; i < 24; i += 2) { const a = EDGE[i] * 3, c = EDGE[i + 1] * 3, wa = S[a + 2], wc = S[c + 2]; if ((wa > W) !== (wc > W)) { const t = (W - wa) / (wc - wa); add(S[a] + (S[c] - S[a]) * t, S[a + 1] + (S[c + 1] - S[a + 1]) * t, W); } }
    return x1 > -1 - E && x0 < 1 + E && y1 > -1 - E && y0 < 1 + E;
  }
  function seen(m) {
    const q = look(m); if (q.b.isEmpty()) return false; if (!screen(q.w)) return false; let any = false;
    for (const r of q.rooms) { if (!r.draw) continue; any = true; if (!r.rects) return true; for (const k of r.rects) if (x1 > k[0] - E && x0 < k[2] + E && y1 > k[1] - E && y0 < k[3] + E) return true; }
    return !any; // stands in no room that is drawn: not ours to judge
  }
  // the outside seen from a room: only what lies behind a window or a glass door (rects of SC.OUT). Out there itself the camera's own test is enough.
  function seenOut(m) { const q = look(m); if (q.b.isEmpty() || !screen(q.w)) return false; for (const k of SC.OUT.rects) if (x1 > k[0] - E && x0 < k[2] + E && y1 > k[1] - E && y0 < k[3] + E) return true; return false; }
  function walkOut(o) { if (!o.visible) return; if (mine(o)) { const on = seenOut(o); o.layers.mask = on ? ON : OFF; stat.tested++; if (!on) stat.off++; } const c = o.children; for (let i = 0; i < c.length; i++) walkOut(c[i]); }
  let outCut = false;
  const mine = (m) => m.isMesh && !m.isSkinnedMesh && (m.frustumCulled || m.isInstancedMesh) && !m.userData.noCull;
  function walk(o) { if (!o.visible) return; if (mine(o)) { const on = !SC.cullOn || seen(o); o.layers.mask = on ? ON : OFF; stat.tested++; if (!on) stat.off++; } const c = o.children; for (let i = 0; i < c.length; i++) walk(c[i]); }
  // something that left its room while it was not drawn (taken along, put on the camera) must be drawn again
  function free(o) { if (o.isMesh && o.layers.mask === OFF) o.layers.mask = ON; const c = o.children; for (let i = 0; i < c.length; i++) free(c[i]); }
  let roots = null;
  // called by SC.render when all matrices are fresh
  SC.cull = function (cam) {
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); e = vp.elements; stat.tested = stat.off = 0;
    if (!roots) { roots = new Set([SC.loose]); P.rooms.concat(P.cuts, P.stairs).forEach((q) => { if (q.group) roots.add(q.group); }); SC.sharedParts.forEach((q) => roots.add(q)); if (SC.OUT.group) roots.add(SC.OUT.group); }
    SC.scene.children.forEach((o) => { if (!roots.has(o)) free(o); });
    for (const r of P.rooms) if (r.draw && r.group) walk(r.group);
    const G = SC.OUT.group; if (G && SC.OUT.draw) { if (SC.cullOn && SC.OUT.rects) { walkOut(G); outCut = true; } else if (outCut) { free(G); outCut = false; } }
    SC.sharedParts.forEach(walk); for (const c of P.cuts) if (c.group) walk(c.group); for (const s of P.stairs) if (s.group) walk(s.group);
  };
  SC.sharedParts = SC.sharedParts || [];
})();
