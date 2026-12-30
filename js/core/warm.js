/* Warm: gets the graphics card ready in the background, so that the picture does not stop.
   1. Every kind of material needs a small program on the graphics card (about 60 in this school, 0.1 to 0.2 s each). three.js makes one when something is
      drawn for the first time and waits for it, so the picture stood still at the start and in the door of many rooms. Here all of them are started at
      once and nobody waits: the card makes several at the same time while the start menu is open. Works with three.js r147 (it uses its insides:
      renderer.properties and program.getUniforms). A browser that cannot tell when a program is ready does it the old way.
   2. Signs, posters and screens are painted by the processor, not by the graphics card: they have to be copied into a texture anyway, and copying them
      back from the card took 0.5 s at the start. A canvas that takes its picture from the card says { willReadFrequently: false } (mirror, map).
   SC.warm.ok(): asked before a picture is drawn. SC.warmOn = false before the start switches 1 off. */
(function () {
  const SC = window.SC, P = SC.plan, DONE = 0x91b1, NOW = () => performance.now();

  /* ---------- 2: painting ---------- */
  const context = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, o) { return context.call(this, kind, kind === '2d' ? Object.assign({ willReadFrequently: true }, o) : o); };

  /* ---------- 1: programs ---------- */
  const W = (SC.warm = { hold: false, waiting: 0, made: 0 }); let R, gl, off = false, dry = false, lights = null, all = 0; // all: 1 = every room is furnished, 2 = and was looked at
  let list = [];
  const queue = [], first = [], spare = [], seen = new WeakMap(), pending = [], need = new Set(); // first: things in the picture, queue: the others, spare: things whose programs are known already, only three.js has to connect them (about 0.5 ms each), pending: programs the card is working on, need: those the picture waits for
  const fake = { isScene: true, isObject3D: true, environment: null, fog: null, traverse(f) { this.list.forEach(f); }, traverseVisible(f) { lights.forEach(f); }, list: [] };
  // everything that decides which program a material needs on this thing (as in three.js, getProgramCacheKey). Should something be missing here, that program is made when it is drawn, as before.
  const shape = (o, inst) => { const a = o.geometry.attributes; return (inst ? (o.instanceColor ? 2 : 1) : 0) + (a.color ? 4 * a.color.itemSize : 0) + (a.uv ? 32 : 0) + (a.uv2 ? 64 : 0) + (a.normal ? 128 : 0) + (a.tangent ? 256 : 0) + (o.isSkinnedMesh ? 512 : 0) + (o.isPoints ? 1024 : 0) + (o.isSprite ? 2048 : 0); };
  const sig = (m, k) => [m.type, k, m.isShaderMaterial ? m.uuid : m.customProgramCacheKey(), m.side, +m.transparent, m.blending, +m.fog, +!!m.vertexColors, +!!m.flatShading, m.alphaTest > 0 ? 1 : 0, +!!m.premultipliedAlpha, +!!m.dithering, +!!m.toneMapped,
    +!!m.map, +!!m.normalMap, +!!m.bumpMap, +!!m.roughnessMap, +!!m.metalnessMap, +!!m.emissiveMap, +!!m.alphaMap, +!!m.aoMap, +!!m.lightMap, +!!m.envMap, m.clearcoat > 0 ? 1 : 0, m.transmission > 0 ? 1 : 0, +!!m.sizeAttenuation, +!!m.stencilWrite].join();
  W.sig = (o, m) => sig(m, shape(o, o.isInstancedMesh));
  const known = new Set(), had = new WeakSet(), pics = []; // pics: pictures the card does not have yet
  function add(o) {
    if (!o.material || !o.geometry || o.userData.warm) return; const l = Array.isArray(o.material) ? o.material : [o.material], k = shape(o, o.isInstancedMesh); let fresh = false, other = false;
    for (const m of l) { let s = seen.get(m); if (!s) seen.set(m, (s = new Set())); if (s.has(k)) continue; if (!s.size) for (const n of ['map', 'emissiveMap', 'normalMap', 'alphaMap']) if (m[n] && !had.has(m[n])) { had.add(m[n]); pics.push(m[n]); } s.add(k); other = true; const g = sig(m, k); if (!known.has(g)) { known.add(g); fresh = true; } }
    if (fresh) list.push(o); else if (other) spare.push(o); if (!o.isInstancedMesh || list !== queue || Array.isArray(o.material)) return;
    const g = sig(o.material, shape(o, false)); if (!known.has(g)) { known.add(g); list.push(new THREE.Mesh(o.geometry, o.material)); } // the same thing when somebody takes it in his hand
  }
  const find = (o, inPicture) => { list = inPicture ? first : queue; if (inPicture) o.traverseVisible(add); else o.traverse(add); };
  // another kind of the same materials: around(true) and around(false) switch it on and off for the moment (world.js: the ruin)
  W.put = (l, around) => { if (off || !R || !W.step) return false; queue.push(...l.map((of) => ({ of, around }))); W.waiting = queue.length + pending.length; go(); return true; };
  const go = () => { if (!W.running) { W.running = true; requestAnimationFrame(W.step); } };
  function start(list, wanted, around) { // starts the programs of these things without waiting for them
    const had = new Set(R.info.programs), check = R.debug.checkShaderErrors, get = gl.getProgramParameter;
    fake.list = list; fake.environment = SC.scene.environment; fake.fog = SC.scene.fog; if (!lights) { lights = []; SC.scene.traverseVisible((o) => { if (o.isLight) lights.push(o); }); }
    R.debug.checkShaderErrors = false; gl.getProgramParameter = (p, n) => (n === gl.ACTIVE_UNIFORMS || n === gl.ACTIVE_ATTRIBUTES ? 0 : get.call(gl, p, n)); // the questions that would wait
    dry = true; if (around) around(true); try { R.compile(fake, SC.camera); } finally { dry = false; if (around) around(false); delete gl.getProgramParameter; R.debug.checkShaderErrors = check; fake.list = []; }
    R.info.programs.forEach((p) => { // ask again, properly, when it is needed
      if (had.has(p)) return; const none = p.getUniforms(), Uniforms = none.constructor; let real = null; p.getUniforms = () => (dry ? none : real || (real = new Uniforms(gl, p.program))); // in a round like this another material may ask too: it must not keep the empty answer pending.push(p); W.made++; if (wanted) need.add(p);
    });
    list.forEach((o) => [].concat(o.material).forEach((m) => { const q = R.properties.get(m); q.currentProgram = undefined; q.__version = undefined; })); // three.js connects the material again when it draws it
  }
  const isDone = (p) => !p.program || gl.getProgramParameter(p.program, DONE);
  const ask = []; // ready, but three.js has not asked for its inputs yet. The answer comes at once only when the card is not busy with others.
  // one new program for each picture: the card translates them one after the other before it can work on several, and the page would wait for that
  function some(l, wanted) { const t = NOW(), n = W.made; while (l.length && W.made === n && NOW() - t < 4) { const o = l.shift(); if (o.isObject3D) start([o], wanted); else start([o.of], wanted, o.around); } }
  let turn = 0; const drawn = (o) => [].concat(o.material).every((m) => R.properties.get(m).currentProgram);
  function tick() {
    const t = NOW(); if (first.length) some(first, true); else if (!need.size) some(queue);
    if (pending.length) { if (pending.every(isDone)) ask.push(...pending.splice(0)); }
    else while (ask.length && NOW() - t < 4) { const p = ask.shift(); if (!p.program) continue; if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) console.error('warm: a material program does not work', p.name, gl.getProgramInfoLog(p.program)); else { p.getUniforms(); p.getAttributes(); } }
    W.waiting = pending.length + queue.length + first.length + ask.length; if (W.waiting) return;
    if (pics.length && all === 2 && (!SC.playing || ++turn % 8 === 0)) { const p = pics.shift(); if (p.image && p.version > 0 && !p.isRenderTargetTexture) R.initTexture(p); return; }
    const stop = t + (SC.playing ? 2 : 6); while (spare.length && NOW() < stop) { const o = spare.shift(); if (!drawn(o)) start([o]); }
  }
  const live = new Set();
  function rooms() { if (all) { all = 2; find(SC.scene); return; } for (const r of P.rooms) if (r.live && r.group && !live.has(r)) { live.add(r); find(r.group); } }

  SC.on('start', () => {
    R = SC.renderer; gl = R.getContext(); off = SC.shot || SC.warmOn === false || !R.properties || !gl.getExtension('KHR_parallel_shader_compile'); if (off) return;
    W.step = () => { if (all < 2) rooms(); tick(); W.running = all < 2 || W.waiting > 0 || spare.length + pics.length > 0; if (W.running) requestAnimationFrame(W.step); else W.hold = false; };
    t0 = NOW(); W.hold = true; go();
  });
  /* Asked by SC.render when it is known what will be drawn: may it be drawn now? Behind the start menu a picture waits for its programs (the last one
     stays); rooms are still being furnished, so it is looked at every time. In the game nothing waits: a program that is missing is made at once, as before. */
  let t0 = 0;
  W.ok = () => {
    if (!W.running || !W.step) return true; if (SC.playing || NOW() - t0 > 12000) { W.hold = false; return true; }
    find(SC.scene, true); need.forEach((p) => { if (isDone(p)) need.delete(p); }); W.hold = need.size > 0 || first.length > 0; return !W.hold;
  };
  SC.on('furnished', () => { if (off || !R) return; all = 1; go(); });
})();
