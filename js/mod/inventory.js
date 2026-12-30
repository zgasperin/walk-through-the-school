/* Pockets, backpack and money. Three pockets; with a backpack on the back (hold a backpack or school bag, press 0) nine places and bigger things fit.
   Keys 1 to 9: put what is held into that place, or take out what is in it (both at once: swap). 0: put the backpack on or take it off.
   What is in a pocket is no longer in the world: it is written down (kind, size, colours, props, data) and made again when it comes out, so friends
   simply see it disappear and appear. Coins go into the purse. SC.inv: slots, wearing, money, pay(n), earn(n), stash(rec), add(o). */
(function () {
  const SC = window.SC, SMALL = 3, BIG = 9, BAG = /^(backpack|school_bag)$/, slots = Array(BIG).fill(null); let bag = null, money = 10, bar = null, purse = null, cells = [], sig = '', busy = 0;
  const cap = () => (bag ? BIG : SMALL), clone = (o) => JSON.parse(JSON.stringify(o || {}));
  function pack(r) { const s = r.size, d = {}; Object.keys(r.data || {}).forEach((k) => { const v = r.data[k]; if (v == null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') d[k] = v; }); return { type: r.type, label: r.def.fire || r.def.pocketName ? r.def.label : r.name, o: { size: [s.w, s.h, s.d], colors: clone(r.it.colors), props: clone(r.it.props), name: r.name, mass: r.mass, data: d } }; }
  // why it does not fit, or ''
  function no(r) {
    const m = Math.max(r.size.w, r.size.h, r.size.d); if (BAG.test(r.type)) return 'Press 0 to put it on your back.';
    if (/^(key_fob|hydrant_nozzle|umbrella2_open)$/.test(r.type) || (r.burn && r.burn.on) || r.data.fuse || r.data.worn || r.data.spray) return 'That cannot go into a pocket.';
    if (SC.net && SC.net.state !== 'off' && !SC.net.spawnable(r)) return 'That cannot go into a pocket while you play with friends.';
    if (m > (bag ? 0.8 : 0.42) || r.mass > (bag ? 6 : 2.5)) return bag ? 'Too big for the backpack.' : 'Too big for a pocket. A backpack holds more.'; return '';
  }
  const picture = new Map(); // little pictures of the things, drawn once for each kind and colour
  function icon(p) {
    const key = p.type + JSON.stringify([p.o.colors, p.o.props]); if (picture.has(key)) return picture.get(key); let url = '';
    try {
      const obj = window.RE.buildItem({ id: 'x', type: p.type, name: p.type, size: { w: p.o.size[0], h: p.o.size[1], d: p.o.size[2] }, colors: p.o.colors, props: p.o.props }), sc = new THREE.Scene(), n = 96, c = new THREE.PerspectiveCamera(26, 1, 0.01, 20), t = new THREE.WebGLRenderTarget(n, n), R = SC.renderer, was = R.getRenderTarget(), al = R.getClearAlpha(), cc = R.getClearColor(new THREE.Color());
      obj.traverse((m) => { if (m.isMesh) SC.patch(m.material); }); sc.environment = SC.scene.environment; sc.add(obj, new THREE.HemisphereLight(0xffffff, 0x999999, 0.8)); const d = new THREE.DirectionalLight(0xffffff, 0.7); d.position.set(2, 3, 4); sc.add(d); obj.rotation.y = p.o.size[2] > p.o.size[0] * 1.6 ? 1.35 : 0.5;
      const b = new THREE.Box3().setFromObject(obj), q = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2; c.position.set(q.x, q.y + r * 1.6, q.z + r * 4.4); c.lookAt(q); t.texture.encoding = THREE.sRGBEncoding; R.setRenderTarget(t); R.setClearColor(0, 0); R.clear(); R.render(sc, c); const px = new Uint8Array(n * n * 4); R.readRenderTargetPixels(t, 0, 0, n, n, px); R.setRenderTarget(was); R.setClearColor(cc, al); t.dispose();
      const cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'), im = g.createImageData(n, n); for (let y = 0; y < n; y++) im.data.set(px.subarray((n - 1 - y) * n * 4, (n - y) * n * 4), y * n * 4); g.putImageData(im, 0, 0); url = cv.toDataURL();
    } catch (e) { console.warn('inventory picture', e.message); }
    picture.set(key, url); return url;
  }
  function give(p) { const c = SC.camera, d = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), y = Math.max(SC.player.pos.y + 0.6, c.position.y - 0.35), r = SC.spawn(p.type, c.position.x + d.x * 0.45, y, c.position.z + d.z * 0.45, Object.assign({ rot: 0 }, clone(p.o))); if (r) SC.grab(r); return r; }
  function key(i) {
    if (busy > SC.time || SC.remoteUse || (SC.fight && SC.fight.down) || (SC.nuke && SC.nuke.away)) return; if (i >= cap()) { SC.say('You need a backpack for more places. Hold one and press 0.'); return; }
    const h = SC.held, p = slots[i]; if (!h && !p) { SC.say('Place ' + (i + 1) + ' is empty.'); return; } if (h) { if (h.type === 'kt_coin' && !p) { coin(h); return; } const w = no(h); if (w) { SC.say(w); return; } }
    busy = SC.time + 0.25; const q = h ? pack(h) : null; if (h) SC.remove(h); slots[i] = q; SC.sound(q ? 'soft' : 'pick', { vol: 0.5 }); if (p) give(p); draw();
  }
  function coin(r) { SC.remove(r); money++; SC.sound('coin', { vol: 0.6 }); SC.say('1 euro into your purse.'); draw(); }
  function back() {
    if (SC.remoteUse) return; const h = SC.held; if (h && BAG.test(h.type)) { if (bag) { SC.say('You already wear a backpack.'); return; } if (SC.net && SC.net.state !== 'off' && !SC.net.spawnable(h)) { SC.say('That one cannot be worn while you play with friends.'); return; } bag = pack(h); SC.remove(h); SC.sound('soft', { vol: 0.8 }); SC.say('Backpack on: nine places, and bigger things fit. Press 0 to take it off.', 4); draw(); return; }
    if (!bag) { SC.say('Hold a backpack or a school bag, then press 0 to put it on.'); return; } if (h) { SC.say('Put down what you are holding first (Q).'); return; }
    if (slots.slice(SMALL).some(Boolean)) { SC.say('Empty places 4 to 9 first.'); return; } if (slots.some((p) => p && (Math.max(...p.o.size) > 0.42 || p.o.mass > 2.5))) { SC.say('Something in it is too big for your pockets. Take it out first.'); return; } const p = bag; bag = null; give(p); draw();
  }
  function stash(r) { const w = no(r); if (w) return false; const i = slots.findIndex((p, k) => !p && k < cap()); if (i < 0) return false; slots[i] = pack(r); SC.remove(r); draw(); return true; }

  /* ---------- on the screen ---------- */
  function screen() {
    const hud = document.querySelector('#ui .hud'); if (!hud) return false; const st = document.createElement('style');
    st.textContent = '#ui .inv{position:absolute;right:calc(14px + var(--sr,0px));bottom:calc(14px + var(--sb,0px));display:flex;gap:5px;align-items:flex-end;pointer-events:none}#ui .inv button{pointer-events:auto;position:relative;width:46px;height:46px;padding:0;border-radius:9px;border:2px solid rgb(255 255 255/.45);background:rgb(15 17 19/.62) center/40px no-repeat;color:#fff;cursor:pointer}#ui .inv button.full{border-color:#fff;background-color:rgb(15 17 19/.82)}#ui .inv button i{position:absolute;left:4px;top:1px;font:700 12px/1.2 system-ui,sans-serif;font-style:normal;text-shadow:0 1px 2px #000}#ui .inv button b{position:absolute;right:3px;bottom:1px;font:700 11px/1.2 system-ui,sans-serif;text-shadow:0 1px 2px #000}#ui .purse{height:28px;padding:0 10px;border-radius:14px;background:rgb(15 17 19/.8);border:2px solid #f0c419;color:#fff;font:700 15px/24px system-ui,sans-serif}'
      + '@media (max-width:1060px){#ui .inv{bottom:auto;top:calc(66px + var(--st,0px));flex-wrap:wrap;justify-content:flex-end;max-width:min(330px,60vw)}#ui .inv button{width:40px;height:40px;background-size:34px}}#ui.touch .inv{bottom:auto;top:calc(66px + var(--st,0px));flex-direction:column;align-items:flex-end;max-width:none}@media (max-height:640px){#ui.touch .inv{flex-direction:row;flex-wrap:wrap;justify-content:flex-end;max-width:235px}#ui.touch .inv button{width:34px;height:34px}}#ui .inv .fast{height:28px;padding:0 10px;border-radius:14px;background:#1d4fd8;border:2px solid #ffd02e;color:#fff;font:700 14px/24px system-ui,sans-serif;white-space:nowrap}'; document.head.append(st);
    bar = document.createElement('div'); bar.className = 'inv'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Pockets'); purse = document.createElement('div'); purse.className = 'purse'; bar.append(purse);
    for (let i = 0; i < BIG; i++) { const b = document.createElement('button'), n = document.createElement('i'), c = document.createElement('b'); b.type = 'button'; b.tabIndex = -1; n.textContent = i + 1; b.append(n, c); b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); key(i); }); bar.append(b); cells.push(b); }
    const o = document.createElement('button'); o.type = 'button'; o.tabIndex = -1; o.className = 'bag'; o.append(document.createElement('i')); o.firstChild.textContent = '0'; o.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); back(); }); bar.append(o); cells.push(o); hud.append(bar); return true;
  }
  function draw() {
    if (!bar && !screen()) return; const s = JSON.stringify([money, bag && bag.type, slots.map((p) => p && [p.type, p.o.colors, p.o.props, p.o.data])]); if (s === sig) return; sig = s; purse.textContent = money + ' €'; purse.setAttribute('aria-label', money + ' euros');
    cells.forEach((b, i) => { const p = i < BIG ? slots[i] : bag; b.hidden = i < BIG ? i >= cap() : !bag; b.style.display = b.hidden ? 'none' : ''; b.className = (p ? 'full' : '') + (i === BIG ? ' bag' : ''); const u = p ? icon(p) : ''; b.style.backgroundImage = u ? 'url(' + u + ')' : 'none'; b.title = p ? p.label : 'Empty'; b.setAttribute('aria-label', (i < BIG ? 'Place ' + (i + 1) : 'Backpack') + ': ' + (p ? p.label : 'empty')); if (i < BIG) { const d = p && p.o.data; b.lastChild.textContent = d && d.left != null && d.left !== 1 ? d.left : d && d.ammo != null ? d.ammo : ''; } });
  }
  for (let i = 0; i < BIG; i++) SC.keyMapLater = (SC.keyMapLater || []).concat([['Digit' + (i + 1), () => key(i)]]);
  SC.keyMapLater.push(['Digit0', back]); SC.on('ready', () => { SC.keyMapLater.forEach(([k, f]) => { SC.keyMap[k] = (d) => { if (d) f(); }; }); ['backpack'].forEach((t) => { const d = SC.types[t] || SC.type(t, {}); if (!d.useHeld) { d.useHeld = back; d.heldTip = 'E: put on'; } }); });
  SC.tick(() => { if (!bar) { sig = ''; draw(); } });
  SC.on('start', () => { sig = ''; draw(); });
  SC.inv = { slots, get wearing() { return !!bag; }, get money() { return money; }, get size() { return cap(); }, pay(n) { if (money < n) return false; money -= n; draw(); return true; }, earn(n) { money += n; draw(); }, key, back, stash, no, draw };
})();
