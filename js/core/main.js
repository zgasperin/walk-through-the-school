/* Start-up, input and the ?shot= mode used for test pictures. */
(function () {
  const SC = window.SC, pl = SC.player, $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search);
  SC.shot = q.has('shot'); SC.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  SC.locked = () => document.pointerLockElement === SC.canvas;
  SC.lock = () => { if (SC.shot || matchMedia('(pointer: coarse)').matches || SC.locked()) return; try { const p = SC.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* drag to look instead */ } };
  SC.keyMap = {}; // modules: SC.keyMap.KeyM = (down) => {...}
  function input() {
    const typing = (e) => e.target.closest && e.target.closest('input,textarea,select,[contenteditable],dialog');
    addEventListener('keydown', (e) => {
      if (typing(e) || SC.paused || e.ctrlKey || e.metaKey) return; const c = e.code;
      if (c === 'Space' && e.target.closest && e.target.closest('button') && !SC.locked()) return;
      if (/^(Arrow|Space)/.test(c)) e.preventDefault(); if (e.repeat) return; SC.keys.add(c);
      if (SC.keyMap[c]) { SC.keyMap[c](true); return; }
      if (c === 'KeyE') SC.use(); else if (c === 'KeyF') SC.press(); else if (c === 'KeyQ') SC.drop(); else if (c === 'Space') SC.jump();
    });
    addEventListener('keyup', (e) => { SC.keys.delete(e.code); if (SC.keyMap[e.code]) SC.keyMap[e.code](false); if (e.code === 'KeyF') SC.release(); });
    addEventListener('blur', () => { SC.keys.clear(); SC.release(); });
    let had = false, d = null; const cv = SC.canvas;
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      if (SC.locked()) { had = true; if (e.button === 0) SC.press(); else if (e.button === 2) SC.drop(); return; }
      d = { x: e.clientX, y: e.clientY, moved: false }; cv.setPointerCapture(e.pointerId);
    });
    addEventListener('pointermove', (e) => {
      if (SC.locked()) SC.look(SC.clamp(e.movementX || 0, -200, 200), SC.clamp(e.movementY || 0, -200, 200), 0.0022);
      else if (d && e.pointerType !== 'touch') { const x = e.clientX - d.x, y = e.clientY - d.y; if (Math.hypot(x, y) > 4) d.moved = true; if (d.moved) { SC.look(-x, -y, -0.004); d.x = e.clientX; d.y = e.clientY; } }
    });
    addEventListener('pointerup', (e) => {
      if (e.pointerType === 'touch') return;
      if (SC.locked()) { if (e.button === 0) SC.release(); return; }
      if (d && !d.moved && e.target === cv) { if (!had) { SC.press(); setTimeout(SC.release, 60); } SC.lock(); }
      d = null;
    });
    // touch: left half walks, right half looks, a tap picks up or throws
    const tt = new Map();
    cv.addEventListener('touchstart', (e) => { e.preventDefault(); for (const t of e.changedTouches) tt.set(t.identifier, { x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, walk: t.clientX < innerWidth * 0.45, t: performance.now() }); }, { passive: false });
    cv.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) { const k = tt.get(t.identifier); if (!k) continue; if (k.walk) { SC.stick.x = SC.clamp((t.clientX - k.x0) / 55, -1, 1); SC.stick.z = SC.clamp((t.clientY - k.y0) / 55, -1, 1); } else SC.look(t.clientX - k.x, t.clientY - k.y, 0.0055); k.x = t.clientX; k.y = t.clientY; } }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) { const k = tt.get(t.identifier); tt.delete(t.identifier); if (!k) continue; if (k.walk) SC.stick.x = SC.stick.z = 0; if (Math.hypot(t.clientX - k.x0, t.clientY - k.y0) < 10 && performance.now() - k.t < 260) { SC.press(); setTimeout(SC.release, 60); } } };
    cv.addEventListener('touchend', end); cv.addEventListener('touchcancel', end);
  }
  // Very small display; js/mod/ui.js replaces it by setting SC.ui.
  function hud() { if (SC.ui) return; SC.on('aim', (a) => { const t = SC.tipFor(a); $('tip').textContent = t ? t.name + '. ' + (t.tip || '') : ''; $('cross').className = t ? 'on' : ''; }); }
  function pose() { const [x, y, z, h, p] = q.get('at').split(',').map(Number); pl.pos.set(x, y, z); pl.vy = 0; pl.vel.set(0, 0, 0); pl.yaw = -(h || 0) * Math.PI / 180; pl.pitch = (p || 0) * Math.PI / 180; } // h: 0 north, 90 east
  addEventListener('load', () => {
    const err = (SC.errors = []);
    addEventListener('error', (e) => err.push(e.message + ' ' + (e.filename || '').split('/').pop() + ':' + e.lineno));
    const ce = console.error; console.error = function () { err.push([...arguments].map((x) => (x && x.stack ? x.stack.split('\n').slice(0, 3).join(' | ') : String(x))).join(' ')); ce.apply(console, arguments); };
    try { SC.boot($('view')); } catch (e) { console.error(e); $('boot').textContent = 'The school could not be started: ' + e.message; throw e; }
    if (q.has('at')) pose(); else if (q.has('room')) { const r = SC.plan.byId[q.get('room')]; SC.teleport((r.x0 + r.x1) / 2, r.y, (r.z0 + r.z1) / 2, 0); }
    if (SC.shot) { // furnish everything, run ?do=, let it settle, run ?then=, draw one picture
      const run = (k) => { if (!q.has(k)) return null; try { return (0, eval)(q.get(k)); } catch (e) { err.push(k + ': ' + e.message); return null; } };
      let done = false, i = 0; SC.on('furnished', () => { done = true; }); while (!done && i++ < 1000) SC.step(0.0001);
      if (q.has('at')) pose();
      const a = run('do'), n = +(q.get('steps') || 20); for (let k = 0; k < n; k++) SC.step(1 / 60);
      const b = run('then'); SC.step(1 / 60); SC.render(); $('boot').hidden = true; hud();
      const s = SC.renderer.info.render, pre = document.createElement('pre'); pre.id = 'log';
      pre.textContent = JSON.stringify({ room: pl.room.id, pos: pl.pos.toArray().map((v) => +v.toFixed(2)), calls: s.calls, tris: s.triangles, things: SC.things.size, do: a, then: b, errors: err });
      const im = new Image(); im.src = SC.canvas.toDataURL('image/png'); im.style.cssText = 'position:fixed;inset:0;width:100%;height:100%'; SC.canvas.replaceWith(im); // headless browsers do not photograph the WebGL canvas
      document.body.append(pre); document.title = 'done'; return;
    }
    input(); hud(); $('boot').hidden = true; SC.start(); SC.emit('start');
    SC.step(0.001); // puts the camera to the player before the first picture is drawn, also while the start menu is open
  });
})();
