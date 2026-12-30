/* Health and punching. Everybody has 100 points of health (bar at the bottom left, friends have one on their name tag).
   With empty hands a click hits: a friend in front, the wall or the air. Ten hits knock somebody out for three seconds, then he starts
   again at the entrance. Health comes back by itself after a few seconds. No blood: it is a cartoon.
   Each player decides about his own health; net.js carries punches ('p') and health ('hp'), and the host checks the distance. */
(function () {
  const SC = window.SC, pl = SC.player, clamp = SC.clamp, HIT = 10, REACH = 1.9;
  let hp = 100, down = 0, guard = 0, calm = 0, cool = 0, side = 0, sent = 100, sentT = 0, shown = -1, bar = null, red = null, ko = null;
  const online = () => !!SC.net && (SC.net.state === 'host' || SC.net.state === 'guest');

  /* ---------- on the screen ---------- */
  function screen() {
    const hud = document.querySelector('#ui .hud'); if (!hud) return false; const st = document.createElement('style');
    st.textContent = '#ui .hp{position:absolute;left:calc(14px + var(--sl));bottom:calc(14px + var(--sb));width:min(210px,42vw);height:26px;border-radius:13px;background:rgb(15 17 19/.8);border:2px solid rgb(255 255 255/.8);overflow:hidden}@media (max-width:1060px){#ui:not(.touch) .hp{bottom:auto;top:calc(66px + var(--st))}}@media (max-height:480px){#ui.touch .hp{width:170px}}#ui .hp i{position:absolute;inset:0;transform-origin:0 0;background:#2fa84f;transition:transform .2s}#ui .hp.mid i{background:#c98a10}#ui .hp.bad i{background:#cf3a2c}#ui .hp b{position:absolute;inset:0;display:grid;place-items:center;font-size:15px;font-weight:700;color:#fff;text-shadow:0 1px 3px #000}'
      + '.sc-red{position:fixed;inset:0;z-index:3;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,transparent 45%,rgb(200 30 20/.75) 100%)}.sc-ko{position:fixed;inset:0;z-index:3;pointer-events:none;display:grid;place-items:center;text-align:center;background:rgb(12 10 14/.62);color:#fff;font:700 clamp(28px,5vw,54px)/1.2 system-ui,"Segoe UI",sans-serif}.sc-ko span{display:block;font-size:.45em;font-weight:500;margin-top:.5em}';
    document.head.append(st); bar = document.createElement('div'); bar.className = 'hp'; bar.setAttribute('role', 'meter'); bar.setAttribute('aria-label', 'Health'); bar.setAttribute('aria-valuemin', 0); bar.setAttribute('aria-valuemax', 100); bar.append(document.createElement('i'), document.createElement('b')); hud.append(bar);
    red = document.createElement('div'); red.className = 'sc-red'; document.body.append(red); return true;
  }
  function draw() {
    const v = Math.ceil(hp); if (v === shown || (!bar && !screen())) return; shown = v; bar.firstChild.style.transform = `scaleX(${v / 100})`; bar.lastChild.textContent = 'Health ' + v; bar.className = 'hp' + (v <= 30 ? ' bad' : v <= 60 ? ' mid' : ''); bar.setAttribute('aria-valuenow', v);
  }
  function flash(k) { if (!red && !screen()) return; red.style.transition = 'none'; red.style.opacity = SC.reduced ? k * 0.4 : k; void red.offsetWidth; red.style.transition = 'opacity .6s'; red.style.opacity = 0; }

  /* ---------- being hit ---------- */
  function hurt(n, by) {
    if (down || guard > 0 || SC.shot) return false; hp = Math.max(0, hp - n); calm = 0; flash(0.9); if (hp <= 0) knockOut(by); draw(); return true;
  }
  function knockOut(by) {
    down = 3; if (SC.held) SC.drop(); if (pl.seat) SC.stand(); if (SC.fnLetOff) SC.fnLetOff('gone'); SC.keys.clear(); SC.sound('land', { vol: 0.6 });
    ko = document.createElement('div'); ko.className = 'sc-ko'; ko.setAttribute('role', 'status'); const d = document.createElement('div'), s = document.createElement('span'); d.textContent = 'Knocked out!'; s.textContent = (by ? 'By ' + by + '. ' : '') + 'You start again at the entrance.'; d.append(s); ko.append(d); document.body.append(ko);
  }
  function wake() {
    down = 0; if (ko) ko.remove(); ko = null; pl.eye = 1.65; pl.roll = 0; hp = 100; guard = 2.5; const r = SC.plan.byId['G-LOB'], s = SC.ui && SC.ui.spot ? SC.ui.spot(r) : null; if (s) SC.teleport(s.x, s.y, s.z, s.yaw); draw();
  }
  const lying = (dt) => { if (!down) return false; const g = SC.floorAt(pl.pos.x, pl.pos.z, pl.pos.y, 0.3); if (g > -50) pl.pos.y = Math.max(g, pl.pos.y - 5 * dt); pl.vel.set(0, 0, 0); pl.vy = 0; pl.eye = 0.35; if (!SC.reduced) pl.roll = (pl.roll || 0) + (0.7 - (pl.roll || 0)) * Math.min(1, dt * 6); return true; };
  pl.hooks.unshift(lying);

  /* ---------- hitting ---------- */
  const dir = new THREE.Vector3();
  function target(a) { // the friend in front of the player, if nothing stands between
    if (!online() || !SC.net.players.size) return null; const c = SC.camera.position; dir.set(0, 0, -1).applyQuaternion(SC.camera.quaternion); const h = Math.hypot(dir.x, dir.z) || 1e-3; let best = null, bd = REACH;
    SC.net.players.forEach((p) => {
      if (p.hp === 0 || p.pos.y < -50) return; const x = p.pos.x - c.x, z = p.pos.z - c.z, d = Math.hypot(x, z); if (d > bd) return; const along = (x * dir.x + z * dir.z) / h, off = Math.abs(x * dir.z - z * dir.x) / h; if (along <= 0.05 || off > 0.42 || (a && a.ref && (along < 0.35 || dir.y < -0.6))) return; // what he aims at goes first, unless the friend really stands in front of it
      const y = c.y + dir.y / h * Math.max(0.1, along); if (y < p.pos.y - 0.1 || y > p.pos.y + 1.95) return; if (a && a.t < (along - 0.4) / Math.max(0.2, h)) return; bd = d; best = p;
    });
    return best;
  }
  // called for every click with empty hands; true = it was a punch
  function press(a) {
    const t = target(a); if (!t && a && a.ref) return false; if (cool > 0) return true; cool = 0.36; side = 1 - side; SC.emit('punch', side); SC.sound('throw', { vol: 0.3 });
    if (t) {
      const c = SC.camera.position, x = t.pos.x - c.x, z = t.pos.z - c.z, d = Math.hypot(x, z) || 1; SC.after(0.1, () => SC.sound('punch', { at: [t.pos.x, t.pos.y + 1.2, t.pos.z], vol: 0.7 })); SC.net.punch(t.id, x / d, z / d); SC.net.emitHit(t);
    } else { if (a && a.t < 1.1) SC.after(0.1, () => SC.sound('punch', { vol: 0.3 })); if (online()) SC.net.punch(0, 0, 0); }
    return true;
  }
  SC.on('net', (e) => { // a friend's punch
    if (e.type === 'punch' && e.me) { SC.sound('punch', { at: [pl.pos.x, pl.pos.y + 1.2, pl.pos.z], vol: 0.8 }); hurt(HIT, SC.net.nameOf(e.player.look)); }
    if (e.type === 'state' && !online()) sent = 100;
  });
  SC.tick((dt) => {
    cool = Math.max(0, cool - dt); guard = Math.max(0, guard - dt); calm += dt; if (down) { down = Math.max(0, down - dt); if (!down) wake(); } else if (hp < 100 && calm > 6) hp = Math.min(100, hp + 12 * dt);
    draw(); sentT -= dt; const v = Math.ceil(hp); if (online() && v !== sent && sentT <= 0 && (Math.abs(v - sent) >= 5 || v === 0 || v === 100)) { sent = v; sentT = 0.15; SC.net.hp(v); }
  });
  SC.fight = { press, hurt, target, heal(n) { if (down) return; hp = Math.min(100, hp + n); draw(); }, set(v) { hp = clamp(v, 1, 100); calm = 0; draw(); }, get hp() { return Math.ceil(hp); }, get down() { return down > 0; }, wake() { if (down) wake(); } };
})();
