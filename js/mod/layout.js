/* The saved layout (layout-data.js): things moved, removed and added with the editor. Runs always, also online.
   Without data, or with odd data, nothing changes. */
(function () {
  const SC = window.SC, RE = window.RE, DEG = Math.PI / 180;
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), fin = Number.isFinite;
  const spot = (m) => isObj(m) && fin(m.x) && fin(m.y) && fin(m.z) && fin(m.rot);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  let data = null;
  function D() { // layout-data.js is loaded after this file, so it is read when first needed
    if (data) return data; const d = isObj(window.SC_LAYOUT) ? window.SC_LAYOUT : {};
    return (data = { version: 1, saved: d.saved || '', moves: isObj(d.moves) ? d.moves : {}, removed: isObj(d.removed) ? d.removed : {}, added: Array.isArray(d.added) ? d.added : [] });
  }
  const used = new Set(), gone = [], shifted = [], counts = { moved: 0, removed: 0, added: 0, skipped: 0 };
  let done = false, spawning = 0, adding = null;
  const keyFor = (room, type, x, y, z) => room.id + '|' + type + '|' + x.toFixed(3) + '|' + y.toFixed(3) + '|' + z.toFixed(3);
  // the cushion lies on whichever bench is there, so its place (and key) follows the bench
  const find = (map, key, type) => (has(map, key) ? key : type === 'fn_cushion' ? Object.keys(map).find((k) => k.indexOf('|fn_cushion|') > 0) : undefined);

  const put = SC.put, spawn = SC.spawn;
  SC.spawn = function () { spawning++; try { return spawn.apply(this, arguments); } finally { spawning--; } };
  SC.put = function (type, x, y, z, rot, o, room) {
    if (!fin(x) || !fin(y) || !fin(z)) return put.apply(this, arguments);
    const from = room || SC.roomAt(x, y + 0.1, z) || SC.OUT;
    let key = adding || keyFor(from, type, x, y, z), remove = false, away = null, moved = false;
    if (!done && !spawning) { // furnishing: things made later by playing are left alone
      const d = D(), r = find(d.removed, key, type), m = find(d.moves, key, type);
      if (r !== undefined && d.removed[r] === true && type !== 'key_fob') { used.add(r); remove = true; key = r; }
      if (m !== undefined && spot(d.moves[m])) {
        const q = d.moves[m]; used.add(m); key = m; moved = true; x = q.x; y = q.y; z = q.z; rot = q.rot;
        const to = SC.roomAt(x, y + 0.1, z) || from;
        // the fab lab draws its own things in one batch per room: there the room is changed after the room is furnished
        if (to !== from && /^G-LAB[OX]?$/.test(from.id)) { away = to; room = from; } else room = to;
      }
    }
    const rec = put.call(this, type, x, y, z, rot, o, room);
    if (!rec) return rec;
    rec.key = key; if (done || spawning) rec.late = true;
    if (moved) counts.moved++;
    if (remove) gone.push(rec); else if (away) shifted.push([rec, from, away]);
    return rec;
  };

  // give a record its own batch in another room (as SC.put would have done)
  function rehome(rec, from, to) {
    if (rec.gone || rec.obj) return;
    (rec.inst || []).forEach(([m, i]) => { m.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); if (m.instanceMatrix) m.instanceMatrix.needsUpdate = true; });
    rec.inst = []; rec.room = to; if (from.pending) from.pending = from.pending.filter((r) => r !== rec);
    const at = new THREE.Matrix4().compose(new THREE.Vector3(rec.x, rec.y, rec.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rec.rot * DEG), new THREE.Vector3(1, 1, 1));
    const e = Math.max(rec.size.w, rec.size.d) + 0.2, box = new THREE.Box3(new THREE.Vector3(rec.x - e, rec.y - 0.1, rec.z - e), new THREE.Vector3(rec.x + e, rec.y + rec.size.h + 0.1, rec.z + e));
    rec.tpl.parts.forEach((p) => {
      const m = new THREE.InstancedMesh(p.geometry, p.material, 1); m.frustumCulled = false; m.matrixAutoUpdate = false; m.setMatrixAt(0, at.clone().multiply(p.matrix)); m.userData.box = box;
      to.props.add(m); (to.inst = to.inst || []).push(m); rec.inst.push([m, 0]);
    });
  }
  // only when the code that made a thing has finished with it
  function flush() {
    if (gone.length) gone.splice(0).forEach((r) => { if (r.gone) return; SC.remove(r); counts.removed++; });
    if (shifted.length) shifted.splice(0).forEach((q) => rehome(q[0], q[1], q[2]));
  }
  SC.fill(() => true, flush, 1e6); // after all fills of a room
  SC.on('furnished', () => { flush(); done = true; });

  SC.on('world', () => {
    D().added.forEach((a) => {
      try {
        if (!spot(a) || typeof a.type !== 'string' || !a.id) { counts.skipped++; return; }
        if (!has(RE.catalog, a.type)) { counts.skipped++; console.warn('layout: unknown type ' + a.type); return; }
        const size = Array.isArray(a.size) && a.size.length === 3 && a.size.every((v) => v > 0 && fin(v)) ? a.size : undefined;
        adding = 'add:' + a.id;
        const room = (a.room === 'OUT' ? SC.OUT : SC.plan.byId[a.room]) || SC.roomAt(a.x, a.y + 0.1, a.z) || SC.OUT;
        if (SC.put(a.type, a.x, a.y, a.z, a.rot, { size, colors: a.colors, props: Object.assign({}, a.props), name: a.name || undefined }, room)) counts.added++;
      } catch (e) { counts.skipped++; console.warn('layout: could not add ' + a.type, e); }
      finally { adding = null; }
    });
  });

  SC.layout = {
    get data() { return D(); },
    counts,
    keyOf: (rec) => (rec && rec.key) || null,
    // saved moves and removals that matched nothing (meaningful once the school is furnished)
    unused: () => [...new Set(Object.keys(D().moves).concat(Object.keys(D().removed)))].filter((k) => !used.has(k)),
  };
})();
