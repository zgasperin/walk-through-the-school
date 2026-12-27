/* Shared geometry/material kit. Everything hangs off window.RE. Units: metres. */
(function () {
  const RE = (window.RE = window.RE || {});
  RE.builders = RE.builders || {}; // type -> (item, K) => THREE.Group
  RE.catalog = RE.catalog || {};   // type -> {label, category, size:{w,h,d}, colors:{slot:hex}, mount, props}

  const FINISH = {
    matte: { rough: 0.95, metal: 0 },
    satin: { rough: 0.55, metal: 0 },
    gloss: { rough: 0.15, metal: 0 },
    metal: { rough: 0.35, metal: 0.85 },
    wood: { rough: 0.7, metal: 0, tex: 'wood' },
    glass: { rough: 0.05, metal: 0, opacity: 0.25 },
  };
  const mats = new Map(), texs = new Map(), geos = new Map();

  function canvasTex(key, w, h, draw, repeat) {
    if (texs.has(key)) return texs.get(key);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    texs.set(key, t);
    return t;
  }

  const TEX = {
    // greyscale-ish textures multiplied by the material colour
    wood: () => canvasTex('wood', 256, 256, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) {
        g.strokeStyle = 'rgba(90,60,30,' + (0.05 + Math.random() * 0.12) + ')';
        const y = Math.random() * h; g.beginPath(); g.moveTo(0, y);
        g.bezierCurveTo(w * 0.3, y + 5, w * 0.6, y - 5, w, y); g.stroke();
      }
    }, true),
    speckle: () => canvasTex('speckle', 256, 256, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 5000; i++) {
        g.fillStyle = Math.random() < 0.6 ? 'rgba(80,78,84,.13)' : 'rgba(255,255,255,.8)';
        g.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6);
      }
    }, true),
  };

  /* ---------- surface patterns (lib/surfaces.js, lib/surface-map.js), only for things with props.tx ---------- */
  let cur = null; // the thing (or {type}) that is being built with patterns, or null
  RE.tx = (type, fn) => { const p = cur; cur = { type }; try { return fn(); } finally { cur = p; } };
  RE.txAs = (type, fn) => (cur ? RE.tx(type, fn) : fn()); // another kind of part, only inside a patterned build
  function surfFor(color, o) { // layer number or null
    if (!cur || !RE.surf || !RE.surfOf) return null;
    let id = null;
    try { id = RE.surfOf(cur.type, color, o); } catch (e) { console.error('surfOf', cur.type, e); }
    if (typeof id === 'string') id = RE.surf.index[id];
    return typeof id === 'number' && id >= 0 && id < RE.surf.ids.length ? id : null;
  }
  const h1 = (n) => { const q = Math.sin(n) * 43758.5453; return q - Math.floor(q); };
  // sfU = (u, v, layer) of one part, from its real size in metres. M: part -> the space it is merged into.
  function sfWrite(out, at, g, M, layer) {
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, e = M.elements, q = g.parameters || {};
    const s = [Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])], T = (RE.surf.tile && RE.surf.tile[layer]) || 1;
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox, ex = [(b.max.x - b.min.x) * s[0], (b.max.y - b.min.y) * s[1], (b.max.z - b.min.z) * s[2]];
    const seed = e[12] * 12.9898 + e[13] * 78.233 + e[14] * 37.719 + s[0] * 3.11 + s[1] * 5.07 + s[2] * 7.13, ou = h1(seed), ov = h1(seed + 1.7);
    const turns = (len) => { const k = len / T; return k >= 1 ? Math.round(k) : k; }; // whole tiles around, so there is no seam
    let kind = null, L = 0, C = 0; // round parts: length and circumference
    if (uv) {
      if (g.type === 'CylinderGeometry') { kind = 'cyl'; L = ex[1]; C = 2 * Math.PI * ((q.radiusTop + q.radiusBottom) / 2) * (s[0] + s[2]) / 2; }
      else if (g.type === 'SphereGeometry') { kind = 'sph'; L = Math.PI * q.radius * s[1]; C = 2 * Math.PI * q.radius * (s[0] + s[2]) / 2; }
      else if (g.type === 'TorusGeometry') { kind = 'tor'; const k = (s[0] + s[1]) / 2; L = q.arc * q.radius * k; C = 2 * Math.PI * q.tube * k; }
      else if (g.type === 'TubeGeometry') { kind = 'tor'; L = q.path.getLength() * s[0]; C = 2 * Math.PI * q.radius * s[0]; }
      else if (g.type === 'LatheGeometry') { kind = 'lat'; L = ex[1]; C = Math.PI * (ex[0] + ex[2]) / 2; }
    }
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * s[0], y = p.getY(i) * s[1], z = p.getZ(i) * s[2];
      let u, v;
      if (kind === 'tor') { u = uv.getX(i) * L / T; v = uv.getY(i) * turns(C); }
      else if (kind && !(kind === 'cyl' && n && Math.abs(n.getY(i)) > 0.99)) { u = uv.getY(i) * L / T; v = uv.getX(i) * turns(C); }
      else if (g.userData.sfSkew) { u = (x + z * 0.6) / T; v = (y + z * 0.8) / T; } // small curved shapes: one slanted projection, no breaks
      else { // flat: seen along the face normal, u along the longer side of the part (the grain)
        const nx = n ? Math.abs(n.getX(i)) / (s[0] || 1) : 0, ny = n ? Math.abs(n.getY(i)) / (s[1] || 1) : 1, nz = n ? Math.abs(n.getZ(i)) / (s[2] || 1) : 0;
        let a = 0, c = 1; // in-plane axes, horizontal ones first
        if (ny >= nx && ny >= nz) c = 2; else if (nx >= nz) a = 2;
        if (ex[c] > ex[a] * 1.001) { const t = a; a = c; c = t; }
        u = (a === 0 ? x : a === 1 ? y : z) / T; v = (c === 0 ? x : c === 1 ? y : z) / T;
      }
      const k = (at + i) * 3; out[k] = u + ou; out[k + 1] = v + ov; out[k + 2] = layer;
    }
  }
  // patterned meshes that are not merged by bake(): give them their own geometry with sfU
  RE.sfFill = (root) => root.traverse((o) => {
    if (!o.isMesh || !RE.surf) return;
    const layer = o.material && o.material.userData.surf, g = o.geometry;
    if (layer == null || g.attributes.sfU || !g.attributes.position) return;
    const c = new THREE.BufferGeometry(), a = new Float32Array(g.attributes.position.count * 3), M = new THREE.Matrix4().compose(o.position, o.quaternion, o.scale);
    sfWrite(a, 0, g, M, layer);
    c.index = g.index; c.attributes = Object.assign({}, g.attributes); c.userData = g.userData; c.boundingSphere = g.boundingSphere; c.drawRange = g.drawRange; c.groups = g.groups;
    c.setAttribute('sfU', new THREE.BufferAttribute(a, 3)); o.geometry = c;
  });

  // color: hex string. opts: rough, metal, opacity, emissive (hex), glow (0..n), tex ('wood'|'speckle'), map (THREE.Texture), side
  function mat(color, o) {
    o = o || {};
    const sf = surfFor(color, o);
    const key = [color, o.rough, o.metal, o.opacity, o.emissive, o.glow, o.tex, o.map && o.map.uuid, o.side].join('|') + (sf == null ? '' : '|s' + sf);
    let m = mats.get(key);
    if (m) return m;
    m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color).convertSRGBToLinear(),
      roughness: o.rough == null ? 0.7 : o.rough,
      metalness: o.metal || 0,
    });
    if (o.opacity != null && o.opacity < 1) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = false; }
    if (o.emissive) { m.emissive = new THREE.Color(o.emissive).convertSRGBToLinear(); m.emissiveIntensity = o.glow == null ? 1 : o.glow; }
    if (o.map) m.map = o.map; else if (o.tex && sf == null) m.map = TEX[o.tex](); // the pattern replaces the old grain picture
    if (sf != null) m.userData.surf = sf;
    if (o.side) m.side = o.side;
    mats.set(key, m);
    return m;
  }

  // Material for an editable colour slot of an item; the item's finish applies to slot 'main'.
  function slot(item, name, o) {
    const def = (RE.catalog[item.type] || {}).colors || {};
    const c = (item.colors && item.colors[name]) || def[name] || '#cccccc';
    const f = name === 'main' && item.finish && FINISH[item.finish];
    return mat(c, Object.assign({}, o, f || null, { slot: name }));
  }

  function geo(key, make) { let g = geos.get(key); if (!g) { g = make(); geos.set(key, g); } return g; }

  function add(parent, g, m, x, y, z, sx, sy, sz, o) {
    const me = new THREE.Mesh(g, m);
    me.position.set(x, y, z); me.scale.set(sx, sy, sz);
    if (o && o.rot) me.rotation.set(o.rot[0] || 0, o.rot[1] || 0, o.rot[2] || 0); // radians
    parent.add(me);
    return me;
  }
  // Box: x,z = centre, y = BOTTOM. opts.rot = [rx,ry,rz] radians about the box centre.
  function box(parent, w, h, d, x, y, z, m, o) {
    return add(parent, geo('box', () => new THREE.BoxGeometry(1, 1, 1)), m, x, y + h / 2, z, w, h, d, o);
  }
  // Cylinder/cone: x,y,z = CENTRE. o.axis 'x'|'y'(default)|'z', o.seg, o.r2 = top radius, o.open
  function cyl(parent, r, len, x, y, z, m, o) {
    o = o || {};
    const seg = o.seg || 16, k = o.r2 == null ? 1 : +(o.r2 / r).toFixed(3);
    const g = geo('cyl' + seg + '_' + k + '_' + !!o.open, () => new THREE.CylinderGeometry(k, 1, 1, seg, 1, !!o.open));
    const rot = o.rot || (o.axis === 'x' ? [0, 0, Math.PI / 2] : o.axis === 'z' ? [Math.PI / 2, 0, 0] : null);
    return add(parent, g, m, x, y, z, r, len, r, { rot });
  }
  function sphere(parent, r, x, y, z, m, o) {
    const g = geo('sph', () => new THREE.SphereGeometry(1, 16, 12));
    const s = (o && o.scale) || [1, 1, 1];
    return add(parent, g, m, x, y, z, r * s[0], r * s[1], r * s[2], o);
  }
  function torus(parent, R, r, x, y, z, m, o) {
    const g = geo('tor' + (r / R).toFixed(3), () => new THREE.TorusGeometry(1, r / R, 8, 28));
    return add(parent, g, m, x, y, z, R, R, R, o); // ring lies in the XY plane
  }
  // Round bar between two points [x,y,z]
  function rod(parent, a, b, r, m, seg) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const me = cyl(parent, r, L, 0, 0, 0, m, { seg: seg || 8 });
    me.position.copy(A).addScaledVector(d, 0.5);
    me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return me;
  }
  // Bent tube/cable through points [[x,y,z],...]
  function tube(parent, pts, r, m, o) {
    o = o || {};
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), !!o.closed, 'catmullrom', o.tension == null ? 0.5 : o.tension);
    const me = new THREE.Mesh(new THREE.TubeGeometry(c, o.steps || pts.length * 5, r, o.seg || 6, !!o.closed), m);
    parent.add(me);
    return me;
  }
  // Extruded 2D outline. pts [[x,z],...] in plan, thickness h, bottom at y.
  function slab(parent, pts, h, y, m) {
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1])));
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 8 });
    g.rotateX(-Math.PI / 2);
    const me = new THREE.Mesh(g, m);
    me.position.y = y;
    parent.add(me);
    return me;
  }
  // Flat printed panel (labels, control panels, holes). draw(ctx, w, h). Faces +Z unless rot given. x,y,z = centre.
  function decal(parent, w, h, x, y, z, key, draw, o) {
    o = o || {};
    const px = o.px || 256, ph = Math.max(8, Math.round((px * h) / w));
    const t = canvasTex('decal:' + key, px, ph, draw);
    const was = cur; cur = null; // printed panels stay as they are
    const me = new THREE.Mesh(geo('plane', () => new THREE.PlaneGeometry(1, 1)),
      mat('#ffffff', { map: t, rough: o.rough == null ? 0.7 : o.rough, emissive: o.emissive, glow: o.glow, opacity: o.alpha ? 0.999 : undefined }));
    cur = was;
    me.position.set(x, y, z); me.scale.set(w, h, 1);
    if (o.rot) me.rotation.set(...o.rot);
    me.translateZ(0.001); // clear of the face behind, or the two flicker from far away
    parent.add(me);
    return me;
  }

  // Merge every plain mesh of a group into one mesh per material (few draw calls per object).
  function bake(group) {
    group.updateMatrixWorld(true);
    const inv = group.matrixWorld.clone().invert(), by = new Map(), keep = [];
    group.traverse((o) => {
      if (!o.isMesh) return;
      if (o.isInstancedMesh || o.userData.noBake) { keep.push(o); return; }
      if (!by.has(o.material)) by.set(o.material, []);
      by.get(o.material).push(o);
    });
    const out = new THREE.Group();
    keep.forEach((o) => { const m = inv.clone().multiply(o.matrixWorld); m.decompose(o.position, o.quaternion, o.scale); out.add(o); RE.sfFill(o); });
    const v = new THREE.Vector3(), nm = new THREE.Matrix3(), M = new THREE.Matrix4();
    by.forEach((list, material) => {
      let nv = 0, ni = 0;
      list.forEach((o) => { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2);
      const sf = RE.surf ? material.userData.surf : null, S = sf == null ? null : new Float32Array(nv * 3);
      const I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      let vo = 0, io = 0;
      list.forEach((o) => {
        const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
        M.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(M);
        const flip = M.determinant() < 0;
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, (vo + i) * 3);
          if (n) v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, (vo + i) * 3);
          if (u) { U[(vo + i) * 2] = u.getX(i); U[(vo + i) * 2 + 1] = u.getY(i); }
        }
        if (S) { if (g.attributes.sfU) S.set(g.attributes.sfU.array.subarray(0, p.count * 3), vo * 3); else sfWrite(S, vo, g, M, sf); } // baked before: keep
        const c = g.index ? g.index.count : p.count;
        for (let i = 0; i < c; i++) I[io + i] = vo + (g.index ? g.index.getX(i) : i);
        if (flip) for (let i = 0; i + 2 < c; i += 3) { const t = I[io + i]; I[io + i] = I[io + i + 1]; I[io + i + 1] = t; }
        vo += p.count; io += c;
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      if (S) g.setAttribute('sfU', new THREE.BufferAttribute(S, 3));
      g.setIndex(new THREE.BufferAttribute(I, 1));
      const me = new THREE.Mesh(g, material);
      me.castShadow = !material.transparent; me.receiveShadow = !material.transparent;
      me.userData.owned = true; // geometry may be disposed with the object
      out.add(me);
    });
    return out;
  }

  const K = (RE.kit = { mat, slot, box, cyl, sphere, torus, rod, tube, slab, decal, bake, geo, canvasTex, FINISH });

  // item -> positioned, baked Object3D (used by the engine)
  RE.buildItem = function (item) {
    let g; const was = cur; cur = item.props && item.props.tx ? item : null;
    try { g = (RE.builders[item.type] || RE.builders.box)(item, K); }
    catch (e) { console.error('builder failed', item.type, e); g = new THREE.Group(); K.box(g, item.size.w, item.size.h, item.size.d, 0, 0, 0, K.mat('#ff00ff')); }
    cur = was;
    return bake(g);
  };
  RE.builders.box = function (item) {
    const g = new THREE.Group(), s = item.size;
    K.box(g, s.w, s.h, s.d, 0, 0, 0, K.slot(item, 'main', { rough: 0.75 }));
    return g;
  };
  RE.catalog.box = { label: 'Block', category: 'Basics', size: { w: 0.5, h: 0.5, d: 0.5 }, colors: { main: '#c9c9c4' }, mount: 'floor' };
})();
