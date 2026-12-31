/* Interface: crosshair, hints, messages, start screen, menu with settings and help, map with teleporting, touch buttons,
   the page for playing with friends (SC.net, js/mod/net.js and friends.js).
   Other modules may use: SC.ui.say(text, sec), SC.ui.openMap(), SC.ui.openMenu(view), SC.ui.close(), SC.ui.go(roomId), SC.ui.spot(room),
   SC.helpLines = [['L', 'torch'], ...] (extra keys shown in the help). Every teleport from here emits 'teleport' (room). */
(function () {
  const SC = window.SC, P = SC.plan, pl = SC.player, SHOT = !!window.SCSHOT;
  const LV = P.basement === false ? ['G', 'F'] : ['B', 'G', 'F'], LNAME = { B: 'Basement', G: 'Ground floor', F: 'First floor' }, root = document.getElementById('ui');
  const mq = matchMedia('(pointer: coarse)'); let touch = mq.matches;

  /* ---------- small helpers ---------- */
  function el(tag, o, ...kids) {
    const e = document.createElement(tag); o = o || {};
    for (const k in o) { if (k === 'on') for (const n in o.on) e.addEventListener(n, o.on[n]); else if (k === 'cls') e.className = o[k]; else if (k in e && k !== 'list') e[k] = o[k]; else e.setAttribute(k, o[k]); }
    e.append(...kids.flat().filter((x) => x != null)); return e;
  }
  const btn = (text, fn, o) => el('button', Object.assign({ type: 'button', cls: 'b', on: { click: fn } }, o), text);
  const kbd = (t) => el('kbd', {}, t);
  const plainText = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const pretty = (r) => (r.name || '').replace('Stairs NE', 'Stairs, north-east').replace('Stairs SE', 'Stairs, south-east').replace('Stairs SW', 'Stairs, south-west');
  const levelOf = (r) => (r && LNAME[r.L]) || '';

  /* ---------- saved settings ---------- */
  const DEF = { sens: 1, fov: 72, vol: 0.8, pr: 1.5, bob: null, hands: true, skin: 1, sleeve: 0, line: true, tx: true }, KEY = 'school-walk';
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
  const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
  const set = { sens: num(saved.sens, 0.2, 3, DEF.sens), fov: num(saved.fov, 55, 100, DEF.fov), vol: num(saved.vol, 0, 1, typeof SC.volume === 'number' ? SC.volume : DEF.vol), pr: num(saved.pr, 0.75, 3, DEF.pr), bob: typeof saved.bob === 'boolean' ? saved.bob : null, hands: typeof saved.hands === 'boolean' ? saved.hands : DEF.hands, skin: Math.round(num(saved.skin, 0, 4, DEF.skin)), sleeve: Math.round(num(saved.sleeve, 0, 4, DEF.sleeve)), tx: typeof saved.tx === 'boolean' ? saved.tx : DEF.tx, line: saved.line !== false, animal: Math.round(num(saved.animal, 0, 7, SHOT ? 0 : Math.floor(Math.random() * 8))), colour: Math.round(num(saved.colour, 0, 7, SHOT ? 4 : Math.floor(Math.random() * 8))) };
  if (!set.tx) SC.tx = false; // read before the school is built
  const applyHands = () => { if (SC.handsCfg) Object.assign(SC.handsCfg, { on: set.hands, skin: set.skin, sleeve: set.sleeve }); }; if (!SHOT) applyHands(); // js/mod/hands.js
  const found = new Set(Array.isArray(saved.found) ? saved.found.filter((x) => typeof x === 'string').slice(0, 500) : []);
  const save = () => { if (SHOT) return; try { localStorage.setItem(KEY, JSON.stringify(Object.assign({ found: [...found] }, set))); } catch (e) { /* storage is not allowed here */ } };
  const dpr = () => window.devicePixelRatio || 1;
  const applyFov = () => { const c = SC.camera; if (!c) return; c.fov = set.fov + (c.aspect < 1 ? 12 : 0); c.updateProjectionMatrix(); };
  const applyPr = () => { SC.maxPR = set.pr; if (SC.renderer) SC.renderer.setPixelRatio(set.pr < 1 ? set.pr * Math.min(1, dpr()) : Math.min(dpr(), set.pr)); };
  SC.volume = set.vol; if (!SHOT) SC.maxPR = set.pr;
  const look0 = SC.look; SC.look = (x, y, s) => look0(x, y, s * set.sens);

  /* ---------- style ---------- */
  document.head.append(el('style', {}, `
#tip,#cross{display:none!important}
#ui{--a:#e07a1c;--a2:#f39a45;--ink:#17120c;--p:rgb(19 21 24/.94);--l:rgb(255 255 255/.16);--m:#c3c8ce;--sl:env(safe-area-inset-left,0px);--sr:env(safe-area-inset-right,0px);--st:env(safe-area-inset-top,0px);--sb:env(safe-area-inset-bottom,0px);
 position:fixed;inset:0;z-index:10;pointer-events:none;color-scheme:dark;color:#fff;font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#ui h1,#ui h2,#ui h3,#ui p{margin:0}
#ui button,#ui input{font:inherit;color:inherit}
#ui :focus-visible{outline:3px solid #fff;outline-offset:2px;box-shadow:0 0 0 7px rgb(0 0 0/.6)}
#ui .b{min-height:48px;padding:10px 18px;border:1px solid var(--l);border-radius:12px;background:rgb(255 255 255/.09);cursor:pointer;text-align:left;font-weight:550;touch-action:manipulation}
#ui .b:hover{background:rgb(255 255 255/.18)}
#ui .b.go{background:var(--a);border-color:var(--a);color:var(--ink);font-weight:700}
#ui .b.go:hover{background:var(--a2)}
#ui .b[aria-pressed=true],#ui .b[aria-checked=true]{background:var(--a);border-color:var(--a);color:var(--ink)}
#ui .b:disabled{opacity:.6;cursor:default}
#ui kbd{display:inline-block;min-width:26px;padding:1px 7px;border-radius:6px;background:#f3f4f5;color:#17191c;font:650 14px/22px system-ui,"Segoe UI",sans-serif;text-align:center;white-space:nowrap}
/* playing */
#ui .hud{position:absolute;inset:0}
#ui .hud.off{visibility:hidden}
#ui .x{position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-22px;overflow:visible}
#ui .x *{fill:none;stroke-linecap:round}
#ui .x .dot{fill:#fff;stroke:rgb(0 0 0/.6);stroke-width:1.5}
#ui .x .r0{stroke:rgb(0 0 0/.55);stroke-width:5.5}
#ui .x .r1{stroke:var(--a2);stroke-width:3}
#ui .x .ring{opacity:0;transform:scale(.5);transform-origin:22px 22px;transition:transform .12s,opacity .12s}
#ui .x.use .ring,#ui .x.grab .ring{opacity:1;transform:none}
#ui .x.grab circle.r0,#ui .x.grab circle.r1{stroke-dasharray:12 11.56;stroke-dashoffset:6}
#ui .x.use .dot{fill:var(--a2)}
#ui .pow{position:absolute;left:50%;top:calc(50% + 40px);width:140px;height:12px;margin-left:-70px;border-radius:6px;background:rgb(15 17 19/.75);border:2px solid rgb(255 255 255/.85);overflow:hidden;opacity:0}
#ui .pow i{display:block;height:100%;background:var(--a);transform-origin:0 0;transform:scaleX(0)}
#ui .pow.on{opacity:1}
#ui .low{position:absolute;left:50%;bottom:calc(6vh + var(--sb));transform:translateX(-50%);width:max-content;max-width:min(620px,calc(100vw - 32px));display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center}
#ui .pill{padding:8px 16px;border-radius:14px;background:rgb(19 21 24/.8)}
#ui .hint{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;justify-content:center}
#ui .hint b{font-weight:650}
#ui .hint span{color:#e6e9ec}
#ui .hint kbd{margin-right:3px}
#ui .msg{font-size:17px;border-left:4px solid var(--a);text-align:left}
#ui .room{position:absolute;left:50%;top:calc(5vh + var(--st));transform:translateX(-50%);width:max-content;max-width:calc(100vw - 150px);text-align:center;opacity:0;transition:opacity .7s}
#ui .room.on{opacity:1;transition-duration:.25s}
#ui .room b{display:block;font-size:clamp(20px,2.4vw,30px);line-height:1.2;font-weight:650}
#ui .room span{font-size:15px;color:#e6e9ec}
/* touch */
#ui .pads{display:none}
#ui.touch .pads{display:block}
#ui .pads .b{position:absolute;pointer-events:auto;width:72px;height:60px;padding:4px;text-align:center;background:rgb(19 21 24/.66);border-color:rgb(255 255 255/.45);font-size:15px;line-height:1.15;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#ui .pads .b:active{background:rgb(80 84 90/.9)}
#ui .pads .b.go,#ui .pads .b[aria-pressed=true]{background:var(--a);border-color:#fff;color:var(--ink)}
#ui .pads .knob{position:absolute;width:110px;height:110px;margin:-55px;border-radius:50%;border:2px solid rgb(255 255 255/.55);background:rgb(19 21 24/.28)}
#ui .pads .knob i{position:absolute;left:33px;top:33px;width:40px;height:40px;border-radius:50%;background:rgb(255 255 255/.75)}
#ui.touch .room{top:calc(72px + var(--st));max-width:calc(100vw - 32px)}
#ui.touch .low{bottom:calc(172px + var(--sb));max-width:calc(100vw - 32px)}
@media (max-height:480px){#ui.touch .low{bottom:calc(14px + var(--sb));max-width:calc(100vw - 420px)}}
/* playing with friends */
#ui .net{position:absolute;left:calc(12px + var(--sl));top:calc(12px + var(--st));font-size:15px;font-variant-numeric:tabular-nums;max-width:calc(100vw - 180px);white-space:nowrap}
#ui.lined:not(.touch) .room{top:calc(64px + var(--st))}
#ui .start .quiet{font-size:17px;min-height:48px;padding:10px 24px;text-align:center;align-self:flex-start;margin-top:-10px}
@media (max-width:640px){#ui .start .quiet{align-self:stretch}}
#ui h3{font-size:18px;line-height:1.3}
#ui .me{display:flex;flex-wrap:wrap;justify-content:center;gap:12px 20px;align-items:center}
#ui .me figure{margin:0;width:120px;text-align:center;font-weight:650}
#ui .me figure img{display:block;width:120px;height:190px}
#ui .picks{display:grid;gap:12px}
#ui .rounds{display:grid;grid-template-columns:repeat(4,56px);gap:8px}
#ui .rounds button{width:56px;height:56px;padding:0;border-radius:50%;border:2px solid rgb(255 255 255/.3);background:rgb(255 255 255/.09);cursor:pointer;touch-action:manipulation;display:grid;place-items:center;font-size:26px;font-weight:800}
#ui .rounds button:hover{border-color:#fff}
#ui .rounds button[aria-pressed=true]{border:3px solid #fff;box-shadow:0 0 0 3px var(--a)}
#ui .rounds img{width:52px;height:52px;pointer-events:none}
#ui .join{display:flex;gap:8px}
#ui .join input{flex:1;min-width:0;height:52px;padding:0 14px;border-radius:12px;border:1px solid rgb(255 255 255/.5);background:#0e1012;font:700 24px/1 ui-monospace,Consolas,monospace;letter-spacing:.12em;text-transform:uppercase}
#ui .join input::placeholder{color:#aab1b8;opacity:1;font:400 16px system-ui,"Segoe UI",sans-serif;letter-spacing:0;text-transform:none}
#ui .join .b{text-align:center}
#ui .code{font:800 clamp(34px,11vw,52px)/1.15 ui-monospace,Consolas,monospace;letter-spacing:.14em;text-align:center;user-select:all;-webkit-user-select:all}
#ui .two{display:flex;flex-wrap:wrap;gap:8px}
#ui .two .b{flex:1;text-align:center}
#ui .warn{padding:10px 14px;border-radius:12px;background:#4a2a12;border:1px solid var(--a2)}
#ui .who{margin:0;padding:0;list-style:none}
#ui .who li{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;min-height:48px;border-top:1px solid var(--l)}
#ui .who li i{width:18px;height:18px;border-radius:50%;border:2px solid #fff}
#ui .who li span{flex:1}
#ui .who li .b{min-height:40px;padding:6px 14px}
#ui .link{width:100%;height:44px;padding:0 10px;border-radius:10px;border:1px solid rgb(255 255 255/.4);background:#0e1012;font-size:15px}
#ui .box>*{flex-shrink:0}
/* panels */
#ui .veil{position:absolute;inset:0;pointer-events:auto;background:rgb(10 11 13/.45);display:grid;place-items:center;padding:calc(12px + var(--st)) calc(12px + var(--sr)) calc(12px + var(--sb)) calc(12px + var(--sl));overflow:auto}
#ui .box{width:min(480px,100%);max-height:100%;overflow:auto;padding:24px;border-radius:20px;background:var(--p);border:1px solid var(--l);display:flex;flex-direction:column;gap:12px;overscroll-behavior:contain}
#ui .box.ask{width:min(620px,100%)}
#ui .ask .list{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}
#ui .ask .list .b{display:flex;align-items:center;gap:12px}
#ui .ask .list span{flex:1}
#ui .ask .list small{display:block;font-size:14px;font-weight:450;opacity:.78}
#ui .box h2{font-size:26px;line-height:1.2;font-weight:700}
#ui .top{display:flex;align-items:center;gap:12px}
#ui .top h2{flex:1}
#ui .back{text-align:center}
#ui .mut{color:var(--m);font-size:15px}
#ui .set{display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center;padding:8px 0;border-top:1px solid var(--l)}
#ui .set output{color:var(--m);font-variant-numeric:tabular-nums}
#ui .set input[type=range]{grid-column:1/-1;width:100%;height:32px;margin:0;accent-color:var(--a);cursor:pointer}
#ui .set .seg{grid-column:1/-1}
#ui .seg{display:flex;flex-wrap:wrap;gap:8px}
#ui .seg .b{padding:8px 14px;text-align:center}
#ui .chk{display:flex;align-items:center;gap:12px;min-height:48px;border-top:1px solid var(--l);cursor:pointer}
#ui .chk input{width:24px;height:24px;margin:0;accent-color:var(--a)}
#ui .keys{display:grid;grid-template-columns:auto 1fr;gap:8px 16px;align-items:baseline;margin:0}
#ui .keys dt,#ui .keys dd{margin:0}
#ui .keys dt{display:flex;flex-wrap:wrap;gap:4px;max-width:150px}
#ui .chips{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;list-style:none}
#ui .chips li{padding:4px 12px;border-radius:99px;background:rgb(255 255 255/.12);font-size:15px}
/* start */
#ui .start{position:absolute;inset:0;pointer-events:auto;overflow:auto;background:linear-gradient(90deg,rgb(14 16 18/.95) 0,rgb(14 16 18/.9) min(560px,60%),rgb(14 16 18/.12) min(980px,100%))}
#ui .start.wait{background:#121416}
#ui .start .in{box-sizing:border-box;min-height:100%;width:min(600px,100%);padding:calc(28px + var(--st)) clamp(20px,4vw,56px) calc(28px + var(--sb)) calc(clamp(20px,4vw,72px) + var(--sl));display:flex;flex-direction:column;justify-content:center;gap:22px}
#ui .start h1{font-size:clamp(34px,5vw,54px);line-height:1.06;font-weight:750;letter-spacing:-.02em;text-wrap:balance}
#ui .start h2{font-size:17px;font-weight:650;margin-bottom:10px}
#ui .start .lead{font-size:18px;color:#e2e5e8;max-width:32em}
#ui .start .big{font-size:20px;min-height:60px;padding:12px 44px;text-align:center;align-self:flex-start;border-radius:16px}
#ui .start .seg .b{min-height:48px;font-size:15px;padding:8px 14px}
@media (max-width:640px){#ui .start{background:rgb(14 16 18/.88)}#ui .start .in{justify-content:flex-start;gap:18px}#ui .start .big{align-self:stretch}}
/* map */
#ui .map{width:min(1500px,100%);height:100%;padding:16px;display:grid;grid-template:auto 1fr auto/300px 1fr;gap:12px 16px;overflow:hidden}
#ui .map .head{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px}
#ui .map h2{flex:1;font-size:22px}
#ui .map .seg .b{padding:8px 16px}
#ui .side{display:flex;flex-direction:column;gap:10px;min-height:0;grid-row:2/4}
#ui .side input{width:100%;height:48px;padding:0 14px;border-radius:12px;border:1px solid rgb(255 255 255/.4);background:#0e1012;font-size:16px}
#ui .side input::placeholder{color:#b3b9c0;opacity:1}
#ui .rooms{flex:1;min-height:0;overflow:auto;margin:0;padding:4px;list-style:none;overscroll-behavior:contain}
#ui .rooms .b{width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:48px;padding:8px 12px;border-color:transparent;background:none;font-weight:450}
#ui .rooms .b:hover,#ui .rooms .b:focus-visible{background:rgb(255 255 255/.14)}
#ui .rooms .b.cur{background:rgb(224 122 28/.28)}
#ui .rooms .b span{color:var(--m);font-size:14px;white-space:nowrap}
#ui .plan{position:relative;min-height:0;min-width:0;border-radius:14px;overflow:hidden;background:#0d0f11;border:1px solid var(--l)}
#ui .plan canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
#ui .plan canvas.hit{cursor:pointer}
#ui .zoom{position:absolute;right:10px;bottom:10px;display:flex;flex-direction:column;gap:8px}
#ui .zoom .b{width:48px;padding:0;text-align:center;font-size:22px;background:rgb(19 21 24/.88)}
#ui .tag{position:absolute;left:0;top:0;pointer-events:none;padding:5px 12px;border-radius:9px;background:#fff;color:#17191c;font-size:15px;font-weight:600;white-space:nowrap}
#ui .key{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:14px;color:#dfe3e7;grid-column:2}
#ui .key i{display:inline-block;width:14px;height:14px;margin-right:6px;border-radius:4px;vertical-align:-2px}
@media (max-height:480px) and (min-width:560px){#ui .start .in{flex-flow:row wrap;justify-content:flex-start;align-content:flex-start;align-items:center;gap:10px 12px}#ui .start .in>*{flex:0 0 100%}#ui .start h1{font-size:26px}#ui .start .lead{display:none}#ui .start .in>.big,#ui .start .in>.quiet{flex:0 1 auto;align-self:center;margin:0}}
@media (max-height:480px) and (min-width:600px){#ui .veil.full{padding:0}#ui .map{height:100%;border-radius:0;border:0;grid-template:auto 1fr/230px 1fr;gap:8px 12px;padding:calc(8px + var(--st)) calc(12px + var(--sr)) calc(8px + var(--sb)) calc(12px + var(--sl))}#ui .side{grid-row:2}#ui .key{display:none}}
@media (max-width:820px) and (min-height:481px),(max-width:599px){#ui .veil.full{padding:0}#ui .map{height:100%;border-radius:0;border:0;padding:calc(12px + var(--st)) calc(12px + var(--sr)) calc(12px + var(--sb)) calc(12px + var(--sl));grid-template:auto auto 1fr auto/1fr;gap:10px}#ui .side{grid-row:auto;position:relative}#ui .key{grid-column:auto;gap:2px 12px}
 #ui .rooms{position:absolute;z-index:2;left:0;right:0;top:54px;max-height:46vh;background:#1b1e22;border:1px solid var(--l);border-radius:12px;box-shadow:0 12px 30px rgb(0 0 0/.5)}#ui .map.nolist .rooms{display:none}#ui .map .seg{order:3;width:100%;flex-wrap:nowrap}#ui .map .seg .b{flex:1;padding:8px 4px;font-size:15px}}
@media (prefers-reduced-motion:reduce){#ui *{transition:none!important}}`));

  /* ---------- head-up display ---------- */
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'x'); svg.setAttribute('viewBox', '0 0 44 44'); svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = '<g class="ring"><circle class="r0" cx="22" cy="22" r="15"/><circle class="r1" cx="22" cy="22" r="15"/></g><circle class="dot" cx="22" cy="22" r="3.2"/>';
  const bar = el('i'), pow = el('div', { cls: 'pow', 'aria-hidden': 'true' }, bar), hint = el('div', { cls: 'pill hint', hidden: true }), msg = el('div', { cls: 'pill msg', hidden: true }), msgBox = el('div', { role: 'status', 'aria-live': 'polite' }, msg);
  const roomB = el('b'), roomS = el('span'), roomE = el('div', { cls: 'room pill', role: 'status' }, roomB, roomS), pads = el('div', { cls: 'pads' }), low = el('div', { cls: 'low' }, msgBox, hint), netLine = el('div', { cls: 'pill net', hidden: true }), hud = el('div', { cls: 'hud' }, svg, pow, roomE, netLine, low, pads);
  root.append(hud);

  let msgT = 0;
  function say(text, sec) { clearTimeout(msgT); if (!text) { msg.hidden = true; return; } text = String(text); msg.textContent = text; msg.hidden = false; msgT = setTimeout(() => { msg.hidden = true; }, 1000 * (sec || Math.max(2.4, Math.min(9, 1.4 + text.length * 0.055)))); }

  // "E: open, click: pick up" becomes key caps with words. After three uses of the same hint only the key caps stay.
  const known = new Map(), WORDS = 3; let tipKey = null, tipSig = null;
  const CAP = /^(.*?)\b(hold click|click|Space|[A-Z])\s*:\s*(.+)$/, TOUCH = { E: 'Use', click: 'Tap', 'hold click': 'Hold Throw', Q: 'Put down' };
  function parts(tip) { return String(tip || '').replace('hold the button to throw', 'hold click: throw').split(/,\s+(?=[^,]*:)/).map((s) => { const m = s.match(CAP); return m ? { pre: m[1].trim(), key: m[2], word: m[3] } : { pre: s }; }); }
  function kindOf(r) { return r.isDoor ? 'door' : r.type || nameOf(r).replace(/\d+/g, '#'); }
  function nameOf(r) { let n = r.name; try { if (typeof n === 'function') n = n(r, SC.aim); } catch (e) { n = ''; } return String(n || (r.def && r.def.label) || 'Thing'); }
  function showTip(a) {
    let t = null; try { t = SC.tipFor(a); } catch (e) { t = null; }
    const r = SC.held || (a && a.ref), g = !SC.held && r && r.kind === 'thing' && SC.canGrab(r) && !r.def.use;
    const key = t ? (t.held ? 'held' : kindOf(r)) + '|' + t.tip : null, short = key && (known.get(key) || 0) >= WORDS, sig = t ? t.name + '|' + key + '|' + short + touch : null;
    if (sig === tipSig) return; tipSig = sig; tipKey = key;
    svg.setAttribute('class', 'x' + (t && !t.held ? (g ? ' grab' : ' use') : '')); hint.hidden = !t; hint.textContent = ''; if (!t) return;
    hint.append(el('b', {}, String(t.name || '')));
    parts(t.tip).forEach((p) => {
      if (!p.key) { if (p.pre && !short) hint.append(el('span', {}, p.pre)); return; }
      const cap = touch ? TOUCH[p.key] || p.key : p.key, w = touch && /^(put down|throw|use)$/.test(p.word) ? '' : p.word, s = el('span', {}); if (p.pre) s.append(p.pre + ' '); s.append(kbd(cap)); if (!short && w) s.append(' ' + w); hint.append(s);
    });
  }
  const learn = () => { if (tipKey) known.set(tipKey, (known.get(tipKey) || 0) + 1); };
  SC.on('aim', showTip); SC.on('grab', learn); SC.on('throw', () => known.set('t', 1));
  SC.on('release', () => { learn(); });
  SC.on('use', (r) => { learn(); if (!r) return; const n = r.isDoor ? 'Door' : nameOf(r).replace(/\s*\d+$/, '').trim(); if (n && !found.has(n)) { found.add(n); save(); } });

  let roomT = 0, roomLast = '';
  function showRoom(r) {
    if (!r) return; const n = r === SC.OUT ? 'Outside' : pretty(r), k = n + r.L; if (k === roomLast) return; roomLast = k; if (SHOT && !SC.ui.showRooms) return;
    roomB.textContent = n; roomS.textContent = r === SC.OUT ? '' : levelOf(r); roomE.classList.add('on'); clearTimeout(roomT); roomT = setTimeout(() => roomE.classList.remove('on'), 2600);
  }
  SC.on('room', (r) => { if (begun) showRoom(r); });

  /* ---------- touch buttons ---------- */
  const at = (r, b) => ({ style: `right:calc(${r}px + var(--sr));bottom:calc(${b}px + var(--sb))` });
  const pad = (text, place, down, up) => { const b = el('button', Object.assign({ type: 'button', cls: 'b' }, place), text), e = (ev) => { ev.preventDefault(); if (up) up(); };
    b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); try { b.setPointerCapture(ev.pointerId); } catch (x) { /* fine */ } down(); }); b.addEventListener('pointerup', e); b.addEventListener('pointercancel', e); b.addEventListener('contextmenu', (ev) => ev.preventDefault());
    b.addEventListener('click', (ev) => { if (ev.detail === 0) { down(); if (up) setTimeout(up, 60); } }); pads.append(b); return b; };
  const pThrow = pad('Pick up', at(12, 86), () => SC.press(), () => SC.release()), pUse = pad('Use', at(92, 86), () => SC.use()), pJump = pad('Jump', at(12, 16), () => SC.jump());
  const pDrop = pad('Put down', at(172, 86), () => SC.drop()), pRun = pad('Run', at(92, 16), () => { pl.sprint = !pl.sprint; pRun.setAttribute('aria-pressed', !!pl.sprint); }); pRun.setAttribute('aria-pressed', 'false');
  const topAt = (r) => ({ style: `right:calc(${r}px + var(--sr));top:calc(12px + var(--st));height:48px;width:64px` });
  // these two open a panel, so they act when the finger is lifted (otherwise the panel would get the click)
  [['Menu', 12, () => openMenu()], ['Map', 84, () => openMap()]].forEach(([t, r, f]) => pads.append(btn(t, f, topAt(r))));
  pDrop.hidden = true;
  const knobI = el('i'), knob = el('div', { cls: 'knob', hidden: true }, knobI); pads.append(knob);
  const setTouch = (v) => { touch = v; root.classList.toggle('touch', v); tipSig = undefined; }; setTouch(touch); mq.addEventListener('change', () => { setTouch(mq.matches); fillKeys(); });
  function watchKnob() {
    let id = null; const cv = SC.canvas, end = (e) => { for (const t of e.changedTouches) if (t.identifier === id) { id = null; knob.hidden = true; } };
    cv.addEventListener('touchstart', (e) => { for (const t of e.changedTouches) if (id == null && t.clientX < innerWidth * 0.45) { id = t.identifier; knob.style.left = t.clientX + 'px'; knob.style.top = t.clientY + 'px'; knobI.style.transform = ''; knob.hidden = false; } }, { passive: true });
    cv.addEventListener('touchmove', () => { if (id != null) knobI.style.transform = `translate(${SC.stick.x * 40}px,${SC.stick.z * 40}px)`; }, { passive: true });
    cv.addEventListener('touchend', end); cv.addEventListener('touchcancel', end);
  }
  let lastC = 0, lastHeld;
  SC.tick(() => {
    const c = SC.charge; if (c !== lastC) { lastC = c; pow.classList.toggle('on', c > 0.02); bar.style.transform = `scaleX(${c})`; }
    if (touch && lastHeld !== SC.held) { lastHeld = SC.held; pDrop.hidden = !lastHeld; pThrow.textContent = lastHeld ? 'Throw' : 'Pick up'; }
    if (touch && !lastHeld && SC.fight) { const t = SC.fight.target(SC.aim) ? 'Punch' : 'Pick up'; if (pThrow.textContent !== t) pThrow.textContent = t; }
  });

  /* ---------- panels and pause ---------- */
  let begun = SHOT, open = null, panel = null, ready = false, lockSeen = false, lockLost = 0, refused = false, told = 0;
  function setOpen(name, node) {
    if (panel) panel.remove(); panel = node || null; open = name; SC.paused = !!name; SC.keys.clear(); SC.stick.x = SC.stick.z = 0; hud.inert = !!name; hud.classList.toggle('off', !!name);
    if (name) { if (SC.charge > 0 && SC.held) { const r = SC.held; SC.drop(); SC.grab(r); } if (SC.locked && SC.locked()) { try { document.exitPointerLock(); } catch (e) { /* fine */ } } }
    if (node) { root.append(node); const f = node.querySelector('[data-first]'); if (f) f.focus({ preventScroll: true }); }
  }
  function resume() {
    if (!begun) { openStart(); return; }
    setOpen(null); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); if (SC.lock) SC.lock();
    if (!touch && !SHOT && told < 3) setTimeout(() => { if (!open && !SC.locked() && ++told) say(refused || !lockSeen ? 'Hold the mouse button and drag to look around' : 'Click the picture to look around with the mouse', 4); }, 450);
  }
  document.addEventListener('pointerlockchange', () => { if (SC.locked()) { lockSeen = true; refused = false; return; } lockLost = performance.now(); if (begun && !open && !SC.paused) openMenu(); });
  document.addEventListener('pointerlockerror', () => { if (!lockSeen) refused = true; });

  const typing = (e) => e.target.closest && e.target.closest('input:not([type=range]):not([type=checkbox]),textarea,select');
  if (!SHOT) addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code, eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (open) {
      if (c === 'Escape') { if (e.repeat || performance.now() - lockLost < 250) return; eat(); if (open === 'start') return; if (open === 'menu' && view !== 'main') back(); else resume(); return; }
      if (open !== 'map' || typing(e)) return;
      if (c === 'KeyM') { eat(); if (!e.repeat) resume(); return; }
      const d = { Digit1: 0, Digit2: 1, Digit3: 2 }[c]; if (d != null) { eat(); if (LV[d]) setLevel(LV[d]); return; }
      if (c === 'Equal' || c === 'NumpadAdd') { eat(); zoomBy(1.35); } else if (c === 'Minus' || c === 'NumpadSubtract') { eat(); zoomBy(1 / 1.35); }
      return;
    }
    if (!begun || SC.paused || typing(e)) return;
    if (c === 'Escape' || c === 'KeyM' || c === 'Tab' || c === 'KeyH') { if (c === 'Tab' && e.shiftKey) return; eat(); if (e.repeat) return; if (c === 'Escape') { if (performance.now() - lockLost > 250) openMenu(); } else if (c === 'KeyH') openMenu('help'); else openMap(); }
  }, true);

  /* ---------- keys and touches explained ---------- */
  const keyLists = new Set();
  function controls(full) {
    const L = touch ? [[['Left side'], 'drag to walk'], [['Right side'], 'drag to look around'], [['Tap'], 'pick up, or use the thing in the middle'], [['Hold Throw'], 'throw harder'], [['Use'], 'open doors, press buttons, sit down']]
      : [[['W', 'A', 'S', 'D'], 'walk'], [['Mouse'], 'look around'], [['E'], 'use: doors, switches, chairs'], [['Click'], 'pick up; hold and let go to throw; with empty hands: punch'], [['M'], 'map, go to any room'], [['Esc'], 'menu']];
    if (full && !touch) L.splice(1, 5, [['Mouse'], 'look around'], [['E'], 'use the thing in the middle: open doors, press buttons, sit down'], [['Click'], 'pick up a thing, or punch with empty hands'], [['Hold click'], 'throw what you hold; longer is harder'], [['Q'], 'put it down gently'], [['F'], 'the same as click'], [['Space'], 'jump, stand up'], [['Shift'], 'run'], [['C'], 'crouch'], [['M', 'Tab'], 'map'], [['H'], 'this help'], [['Esc'], 'menu']);
    if (full && !touch && !SC.helpLines) [['L', 'torch'], ['G', 'choose a gadget'], ['R', 'use the gadget, or pull a far thing to you'], ['V', 'hold: slow motion'], ['T', 'target board'], ['B', 'hold: blow up a balloon']].forEach((h) => { if (SC.keyMap && SC.keyMap['Key' + h[0]]) L.push([[h[0]], h[1]]); }); // keys of js/mod/fun.js
    if (full) (SC.helpLines || []).forEach((h) => L.push([[].concat(h[0]).map(String), String(h[1])]));
    return L;
  }
  function keyList(full) { const d = el('dl', { cls: 'keys' }); d.full = full; keyLists.add(d); fill(d); return d; }
  const fill = (d) => { d.textContent = ''; controls(d.full).forEach(([k, t]) => d.append(el('dt', {}, k.map(kbd)), el('dd', {}, t))); };
  function fillKeys() { keyLists.forEach((d) => (d.isConnected ? fill(d) : keyLists.delete(d))); }

  /* ---------- start screen ---------- */
  const PLACES = [['G-LOB', 'Entrance hall'], ['G-DIN', 'Dining hall'], ['G-LAB', 'Fab lab'], ['G-LIB', 'Library'], ['B-GYM', 'Sports hall'], ['F-CS', 'First floor'], ['B-LOB', 'Locker hall'], ['F-TER', 'Roof terrace']].filter(([id]) => P.byId[id]);
  let place = 'G-LOB', stateText = 'Building the school\u2026', failed = false;
  function openStart() {
    const go1 = btn(ready ? 'Start' : stateText, begin, { cls: 'b go big', disabled: !ready }), chips = PLACES.map(([id, n]) => { const b = btn(n, () => { place = id; chips.forEach((q) => q.setAttribute('aria-pressed', q === b)); if (ready) go(id, true); }, { 'aria-pressed': String(id === place), disabled: failed }); return b; });
    go1.dataset.first = '1';
    setOpen('start', el('div', { cls: 'start' + (ready ? '' : ' wait'), role: 'dialog', 'aria-label': 'Start' }, el('div', { cls: 'in' },
      el('h1', {}, 'Walk through the school'), el('p', { cls: 'lead' }, 'Go anywhere you like. Open doors, press buttons, pick things up and throw them.'),
      el('div', { role: 'group', 'aria-label': 'Starting place' }, el('h2', {}, 'Where do you want to start?'), el('div', { cls: 'seg' }, chips, btn('Choose on the map', () => { if (ready) openMap(); }, { disabled: failed }))),
      go1, btn('Play with friends', () => { if (ready) openMenu('friends'); }, { cls: 'b quiet', disabled: !ready }), keyList(false))));
    panel.start = go1;
  }
  function begin() { if (!ready) return; begun = true; resume(); roomLast = ''; showRoom(pl.room); SC.emit('play'); }
  // while the start screen is open the school is furnished in the background and the camera turns slowly
  let idleT = 0;
  function idle(now) { if (begun) return; requestAnimationFrame(idle); const dt = Math.min(0.05, (now - idleT) / 1000 || 0.016); idleT = now; if (!SC.reduced && open === 'start') pl.yaw -= dt * 0.05; SC.step(dt); }
  if (!SHOT) {
    openStart(); const boot = document.getElementById('boot');
    new MutationObserver(() => { const t = boot.textContent; if (/could not/.test(t)) { failed = true; stateText = 'The school could not be started'; if (!panel) return; panel.start.textContent = stateText; panel.start.after(el('p', { role: 'alert' }, t + '. This page needs WebGL: try another browser, or turn on hardware acceleration.')); } }).observe(boot, { childList: true, characterData: true, subtree: true });
  }
  SC.on('ready', () => {
    applyFov(); if (!SHOT) applyPr(); if (set.bob != null) SC.reduced = !set.bob; if (window.ResizeObserver) new ResizeObserver(() => { applyFov(); }).observe(document.getElementById('view')); addEventListener('resize', () => { applyFov(); if (!SHOT) applyPr(); }); watchKnob();
  });
  SC.on('start', () => { if (SHOT) return; ready = true; go(place, true); openStart(); const again = SC.net && SC.net.pending; if (invite != null || again) { openMenu('friends'); const j = box.querySelector('[data-k=join]'); if (j) j.focus({ preventScroll: true }); } requestAnimationFrame(idle); if (again) { code = again.code; SC.net.join(again.code, again.look); refresh(); } });

  /* ---------- a safe place to stand in a room ---------- */
  const TAU = Math.PI * 2, yawTo = (dx, dz) => Math.atan2(-dx, -dz);
  function blocked(x, y, z) {
    let b = false; const R = 0.3;
    SC.near(x, z, R + 0.05, (o) => { if (b || o.walk || o.ghost || o.y + o.hy < y + 0.32 || o.y - o.hy > y + 1.75) return; const dx = x - o.x, dz = z - o.z, lx = Math.abs(dx * o.c - dz * o.s) - o.hx, lz = Math.abs(dx * o.s + dz * o.c) - o.hz; if (Math.hypot(Math.max(0, lx), Math.max(0, lz)) < R) b = true; });
    if (!b) SC.looseThings.forEach((r) => { if (!r.gone && r !== SC.held && Math.hypot(r.x - x, r.z - z) < R + Math.min(r.size.w, r.size.d) * 0.45 && r.y < y + 1.7 && r.y + r.size.h > y + 0.3) b = true; });
    return b;
  }
  function stand(x, z, y, up) { const f = SC.floorAt(x, z, y, up == null ? 0.45 : up); return f === -Infinity || f < y - 0.6 || blocked(x, f, z) ? null : f; }
  function ways(x, y, z) { let n = 0; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; let ok = true; for (const d of [0.35, 0.7, 1]) { const f = stand(x + Math.cos(a) * d, z + Math.sin(a) * d, y); if (f == null || Math.abs(f - y) > 0.5) { ok = false; break; } } if (ok) n++; } return n; }
  const holds = (r, x, z, e) => x > r.x0 + e && x < r.x1 - e && z > r.z0 + e && z < r.z1 - e;
  function spot(r) { // {x, y, z, yaw}
    if (SC.reveal) SC.reveal(r); const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    const ways2 = (r.links || []).filter((c) => !c.virtual && (c.kind === 'door' || c.kind === 'gap') && Math.abs(c.y0 - r.y) < 0.3 && c.y1 - c.y0 > 1.8).sort((a, b) => (b.kind === 'door') - (a.kind === 'door'));
    const mid = (c) => ({ x: Math.max((c.x0 + c.x1) / 2, -1e9), z: (c.z0 + c.z1) / 2 }), inward = (c) => { const m = mid(c); return c.alongX ? [0, cz > m.z ? 1 : -1] : [cx > m.x ? 1 : -1, 0]; };
    const face = (x, z, n) => { const dx = cx - x, dz = cz - z; return Math.hypot(dx, dz) > 1.2 ? yawTo(dx, dz) : n ? yawTo(n[0], n[1]) : 0; };
    const grid = (ax, az, need, up) => { // nearest free place to ax, az
      const st = Math.max(0.4, Math.sqrt(r.w * r.d) / 26), l = []; for (let x = r.x0 + 0.4; x <= r.x1 - 0.4; x += st) for (let z = r.z0 + 0.4; z <= r.z1 - 0.4; z += st) l.push([x, z, Math.hypot(x - ax, z - az)]); l.sort((a, b) => a[2] - b[2]);
      for (const [x, z] of l) { const f = stand(x, z, r.y, up); if (f != null && ways(x, f, z) >= need) return { x, y: f, z }; } return null; };
    const outside = () => { for (const c of ways2) { const n = inward(c), m = mid(c); if ((c.a === r ? c.b : c.a).noFloor) continue; for (const d of [0.7, 1, 1.4, 1.8]) { const x = m.x - n[0] * d, z = m.z - n[1] * d, f = stand(x, z, r.y); if (f != null && ways(x, f, z) >= 2) return { x, y: f, z, yaw: yawTo(n[0], n[1]) }; } } return null; };
    let s = null;
    if (r.noFloor || r.kind === 'lift') { s = outside(); if (s) return s; }
    const long = Math.max(r.w, r.d) > 2 * Math.min(r.w, r.d);
    if (r.kind === 'corridor' && long) { s = grid(cx, cz, 5) || grid(cx, cz, 3); if (s) { s.yaw = r.w > r.d ? (cx < 10 ? yawTo(1, 0) : yawTo(-1, 0)) : cz < 10 ? yawTo(0, 1) : yawTo(0, -1); return s; } }
    for (const need of [5, 3]) for (const c of ways2) { const n = inward(c), m = mid(c); for (const d of [1.1, 1.4, 0.9, 1.8, 2.3]) for (const o of [0, 0.4, -0.4, 0.8, -0.8]) { const x = m.x + n[0] * d + (c.alongX ? o : 0), z = m.z + n[1] * d + (c.alongX ? 0 : o); if (!holds(r, x, z, 0.3)) continue; const f = stand(x, z, r.y); if (f != null && ways(x, f, z) >= need) return { x, y: f, z, yaw: face(x, z, n) }; } }
    const a = ways2.length ? mid(ways2[0]) : { x: cx, z: cz }; s = grid(a.x, a.z, 3) || grid(a.x, a.z, 3, 2) || grid(a.x, a.z, 1, 2);
    if (s) { s.yaw = face(s.x, s.z); return s; }
    return outside();
  }
  function atDoor(c, r) { // in front of a locked door, looking at it
    const al = c.run === 'x', n = al ? [0, (r.z0 + r.z1) / 2 > c.z ? -1 : 1] : [(r.x0 + r.x1) / 2 > c.x ? -1 : 1, 0];
    for (const need of [3, 1]) for (const d of [1, 1.3, 0.8, 1.6]) for (const o of [0, 0.3, -0.3, 0.6, -0.6]) { const x = c.x + n[0] * d + (al ? o : 0), z = c.z + n[1] * d + (al ? 0 : o), f = stand(x, z, c.y0); if (f != null && ways(x, f, z) >= need) return { x, y: f, z, yaw: yawTo(c.x - x, c.z - z) }; }
    return null;
  }
  function go(id, quiet) {
    let r = typeof id === 'string' ? P.byId[id] : id, shut = null; for (let i = 0; r && i < 4; i++) { const c = SC.lockedDoor && SC.lockedDoor(r); if (!c) break; const o = c.a === r ? c.b : c.a; if (SC.lockedDoor(o)) { r = o; continue; } shut = c; break; } // behind several locked doors: the outermost
    if (shut && SC.reveal) SC.reveal(shut.a === r ? shut.b : shut.a); const s = r && (shut ? atDoor(shut, r) : spot(r)); if (!s) { if (!quiet) say('There is no free place to stand in that room'); return false; }
    if (SC.held) SC.drop(); pl.pitch = -0.04; SC.teleport(s.x, s.y, s.z, s.yaw); SC.emit('teleport', r); if (!quiet) { roomLast = ''; if (pl.room === r) showRoom(r); if (shut) say(shut.lockText || 'Locked'); } return s;
  }

  /* ---------- menu ---------- */
  let view = 'main', box = null;
  // a question with a list of answers (the barkeeper): {title, text, items: [{name, note, right, off, on}]}; keys 1 to 9 choose
  function ask(o) {
    const pickOne = (i) => { const q = o.items[i]; if (!q || q.off || open !== 'ask') return; resume(); q.on(); }, list = o.items.map((q, i) => btn(q.name, () => pickOne(i), { cls: 'b', disabled: !!q.off })); list.forEach((b, i) => { const q = o.items[i]; b.textContent = ''; b.append(el('kbd', {}, String(i + 1)), el('span', {}, q.name, q.note ? el('small', {}, q.note) : ''), el('b', {}, q.right || '')); });
    const b = el('div', { cls: 'box ask', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title }, el('div', { cls: 'top' }, el('h2', {}, o.title), btn('Close', resume, { cls: 'b back', 'data-first': '1' })), el('p', {}, o.text), el('div', { cls: 'list' }, list)); setOpen('ask', el('div', { cls: 'veil' }, b)); askPick = pickOne;
  }
  let askPick = null; addEventListener('keydown', (e) => { if (open !== 'ask' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (m) { e.preventDefault(); e.stopImmediatePropagation(); askPick(+m[1] - 1); } }, true);
  function openMenu(v) { box = el('div', { cls: 'box', role: 'dialog', 'aria-modal': 'true' }); setOpen('menu', el('div', { cls: 'veil' }, box)); menuView(v || 'main'); }
  function menuView(v) {
    view = v; box.textContent = ''; box.scrollTop = 0; const add = (...k) => box.append(...k);
    const head = (t) => { box.setAttribute('aria-label', t); add(el('div', { cls: 'top' }, el('h2', {}, t), v === 'main' ? '' : btn('Back', back, { cls: 'b back', 'data-first': '1', 'data-k': 'back' }))); };
    if (v === 'main') {
      head('Paused'); add(btn('Continue', resume, { cls: 'b go', 'data-first': '1' }), btn('Map', () => openMap()), btn(online() ? 'Play with friends (room ' + SC.net.code + ')' : 'Play with friends', () => menuView('friends')), btn('Settings', () => menuView('settings')), btn('Help', () => menuView('help')), btn('Things you have tried (' + found.size + ')', () => menuView('found')), btn('Put everything back', () => menuView('reset')));
    } else if (v === 'help') {
      head('Help'); add(keyList(true));
      if (!touch) add(el('p', { cls: 'mut' }, refused || !lockSeen ? 'If the mouse is not caught by the page, hold the mouse button and drag to look around. A short click still picks things up.' : 'Esc lets the mouse go. Click the picture to catch it again.'));
      add(el('p', { cls: 'mut' }, 'The ring in the middle shows what you can touch: a broken ring means pick up, a full ring means use.'), el('p', { cls: 'mut' }, 'Keys 1, 2 and 3 are your pockets: they put away what you hold or take it out again. Hold a backpack or a school bag and press 0 to wear it, then you have nine places. The cafe across the street from the main entrance sells drinks and snacks: press E at the counter.'), el('p', { cls: 'mut' }, 'Surroundings: map data © OpenStreetMap contributors (ODbL), heights from the LiDAR scan of the Slovenian Environment Agency.'));
    } else if (v === 'found') {
      head('Things you have tried'); if (!found.size) add(el('p', { cls: 'mut' }, 'Nothing yet. Point at something and ' + (touch ? 'press Use.' : 'press E.')));
      else add(el('p', { cls: 'mut' }, found.size === 1 ? '1 kind of thing so far.' : found.size + ' different kinds of things so far.'), el('ul', { cls: 'chips' }, [...found].sort((a, b) => a.localeCompare(b)).map((n) => el('li', {}, n))));
    } else if (v === 'reset') {
      head('Put everything back?'); add(el('p', {}, 'The school is built again, with every thing in its first place. You start at the entrance.'), online() ? el('p', { cls: 'warn' }, 'You are playing with friends. This leaves the room first.' + (SC.net.state === 'host' ? ' You made the room, so it closes for everybody.' : '')) : null, btn(online() ? 'Yes, leave the room and put everything back' : 'Yes, put everything back', () => { if (SC.net && SC.net.state !== 'off') SC.net.leave(); location.reload(); }, { cls: 'b go' }), btn('No, keep it as it is', () => menuView('main')));
    } else if (v === 'friends') {
      friendsPage(head, add);
    } else {
      head('Settings');
      const range = (name, min, max, step, val, show, fn) => { const o = el('output', {}, show(val)), i = el('input', { type: 'range', min, max, step, 'aria-label': name }); i.value = val; i.addEventListener('input', () => { const x = +i.value; o.textContent = show(x); fn(x); save(); }); add(el('div', { cls: 'set' }, el('span', {}, name), o, i)); return i; };
      const choice = (name, list, cur, fn) => { const bs = list.map(([t, x]) => btn(t, () => { bs.forEach((q, i) => q.setAttribute('aria-pressed', String(list[i][1] === x))); fn(x); save(); }, { 'aria-pressed': String(x === cur) })); add(el('div', { cls: 'set', role: 'group', 'aria-label': name }, el('span', {}, name), el('span'), el('div', { cls: 'seg' }, bs))); };
      const pc = (x) => Math.round(x * 100) + '%';
      range(touch ? 'Speed of looking around' : 'Mouse speed', 0.2, 3, 0.05, set.sens, pc, (x) => { set.sens = x; });
      range('Field of view', 55, 100, 1, set.fov, (x) => x + '\u00b0', (x) => { set.fov = x; applyFov(); });
      range('Volume', 0, 1, 0.05, set.vol, pc, (x) => { set.vol = SC.volume = x; SC.emit('volume', x); });
      const q = [['Fast', 0.75], ['Normal', 1], ['Sharp', 1.5], ['Best', 2]].filter(([, x]) => x <= 1 || x <= Math.ceil(dpr() * 2) / 2), cur = q.reduce((a, b) => (Math.abs(b[1] - set.pr) < Math.abs(a[1] - set.pr) ? b : a))[1];
      choice('Picture quality', q, cur, (x) => { set.pr = x; applyPr(); });
      choice('Surface textures (after reload)', [['On', true], ['Off', false]], set.tx, (x) => { set.tx = x; });
      if (typeof SC.setTime === 'function') timeRow(range, choice);
      const c = el('input', { type: 'checkbox', checked: !SC.reduced }); c.addEventListener('change', () => { set.bob = c.checked; SC.reduced = !c.checked; save(); }); add(el('label', { cls: 'chk' }, c, 'Head moves while walking'));
      if (SC.net) { const l = el('input', { type: 'checkbox', checked: set.line }); l.addEventListener('change', () => { set.line = l.checked; showLine(); save(); }); add(el('label', { cls: 'chk' }, l, 'Show room code and number of players')); }
      if (SC.handSkins) {
        const pick = (k) => (x) => { set[k] = x; applyHands(); };
        choice('Hands', [['On', true], ['Off', false]], set.hands, pick('hands'));
        choice('Skin tone', SC.handSkins.map(([n], i) => [n, i]), set.skin, (x) => { pick('skin')(x); tellLook(); });
        choice('Sleeve colour', SC.handSleeves.map(([n], i) => [n, i]), set.sleeve, pick('sleeve'));
      }
    }
    if (v !== 'main' || document.activeElement === document.body || !box.contains(document.activeElement)) { const f = box.querySelector('[data-first]'); if (f) f.focus({ preventScroll: true }); }
  }
  let hour = 10, hourT = 0;
  function timeRow(range) { const h = typeof SC.hour === 'number' ? SC.hour : hour; range('Time of day', 0, 23.5, 0.5, h, (x) => String(Math.floor(x) % 24).padStart(2, '0') + ':' + (x % 1 ? '30' : '00'), (x) => { hour = x; if (hourT) return; hourT = setTimeout(() => { hourT = 0; try { SC.setTime(hour); } catch (e) { console.error('setTime', e); } }, 80); }); }

  /* ---------- playing with friends ---------- */
  const F = SC.friends, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let invite = new URLSearchParams(location.search).get('join'), code = tidy(invite || ''), codeNote = '', netErr = '', picking = false, asking = null, linkNote = '';
  function tidy(t) { const m = /[?&]join=([^&#\s]*)/i.exec(t); return (m ? m[1] : t).toUpperCase().replace(/[\s\-\u2010-\u2015_.]/g, '').slice(0, 12); }
  const online = () => !!SC.net && (SC.net.state === 'host' || SC.net.state === 'guest');
  const myLook = () => ({ animal: set.animal, colour: set.colour, skin: set.skin, sleeve: set.sleeve });
  const tellLook = () => { if (SC.net && SC.net.state !== 'off' && SC.net.setLook) SC.net.setLook(myLook()); };
  const back = () => { asking = null; picking = false; if (begun) menuView('main'); else openStart(); };
  const play = () => (begun ? resume() : begin());
  const forget = () => { if (invite == null) return; invite = null; try { const u = new URL(location.href); u.searchParams.delete('join'); history.replaceState(null, '', u); } catch (e) { /* the address stays */ } };
  function refresh() { // draw the page again and keep the place of the keyboard
    if (open !== 'menu' || (view !== 'friends' && view !== 'main' && view !== 'reset')) return;
    const a = document.activeElement, k = a && a.getAttribute && a.getAttribute('data-k'), top = box.scrollTop; menuView(view); box.scrollTop = top;
    const n = k && box.querySelector('[data-k="' + k + '"]'); if (n) n.focus({ preventScroll: true }); else if (k) { const d = box.querySelector('[data-first-net]'); if (d) d.focus({ preventScroll: true }); }
  }
  function showLine() {
    const on = set.line && online(); netLine.hidden = !on; root.classList.toggle('lined', on); if (!on) return;
    const n = 1 + (SC.net.players ? SC.net.players.size : 0); netLine.textContent = SC.net.code + ' \u00b7 ' + n + (n === 1 ? ' player' : ' players');
  }
  SC.on('net', (e) => {
    if (!e) return;
    if (e.type === 'error') { netErr = String(e.text || 'Something went wrong with the connection.'); if (!open) say(netErr, 7); }
    if (online()) { forget(); if (e.type === 'state') netErr = ''; } else asking = null;
    showLine(); refresh();
  });
  function start(kind) {
    netErr = ''; codeNote = '';
    if (kind === 'join') {
      code = tidy(code);
      if (/[O01IL]/.test(code)) codeNote = 'Codes never use O, 0, I, 1 or L. Please look at the code again.';
      else if (code.length !== 6) codeNote = 'A code has 6 letters and numbers.';
      else if ([...code].some((c) => !ABC.includes(c))) codeNote = 'A code has only letters and numbers.';
      if (codeNote) { refresh(); const i = box.querySelector('[data-k=code]'); if (i) i.focus(); return; }
    }
    save(); try { if (kind === 'join') SC.net.join(code, myLook()); else SC.net.host(myLook()); } catch (e) { console.error('net', e); netErr = 'The connection could not be started.'; }
    refresh(); const f = box.querySelector('[data-first-net]') || box.querySelector('[data-first]'); if (f) f.focus({ preventScroll: true });
  }
  function picker() {
    const look = myLook(), pic = (l, w, h, part) => (F && F.picture ? F.picture(l, w, h, part) : '');
    const choose = (k, i) => () => { set[k] = i; save(); tellLook(); refresh(); };
    const animals = F.animals.map((n, i) => btn('', choose('animal', i), { cls: '', title: n, 'aria-label': n, 'aria-pressed': String(i === set.animal), 'data-k': 'a' + i }));
    animals.forEach((b, i) => b.append(el('img', { src: pic(Object.assign({}, look, { animal: i }), 52, 52, 'head'), alt: '' })));
    const colours = F.colours.map(([n, hex], i) => btn(i === set.colour ? '\u2713' : '', choose('colour', i), { cls: '', title: n, 'aria-label': n, 'aria-pressed': String(i === set.colour), 'data-k': 'c' + i, style: 'background:' + hex + ';color:' + (i === 2 || i === 7 || i === 1 || i === 6 ? '#111' : '#fff') }));
    return el('div', { cls: 'me' }, el('figure', {}, el('img', { src: pic(look, 120, 190, 'body'), alt: '' }), el('figcaption', { role: 'status' }, F.name(look))),
      el('div', { cls: 'picks' }, el('div', { cls: 'rounds', role: 'group', 'aria-label': 'Animal' }, animals), el('div', { cls: 'rounds', role: 'group', 'aria-label': 'Colour' }, colours)));
  }
  const honest = () => el('p', { cls: 'mut' }, 'Only play with people you know: the computers connect directly, so the others can see your internet address.');
  function friendsPage(head, add) {
    const net = SC.net;
    if (!net || !net.host || !F) { head('Play with friends'); add(el('p', {}, 'Playing with friends does not work here.')); return; }
    if (net.state === 'connecting') {
      head('Play with friends'); add(el('p', { role: 'status' }, net.preparing ? 'Getting the school ready\u2026' : 'Connecting\u2026'), btn('Cancel', () => { net.leave(); netErr = ''; refresh(); }, { 'data-first-net': '1', 'data-k': 'cancel' })); return;
    }
    if (online()) { roomPage(head, add, net); return; }
    if (netErr) {
      head('That did not work'); add(el('p', { cls: 'warn', role: 'alert' }, netErr), btn('Try again', () => { netErr = ''; refresh(); const f = box.querySelector('[data-k=code]'); if (f && code) f.focus(); }, { cls: 'b go', 'data-first-net': '1', 'data-k': 'again' })); return;
    }
    const linked = invite != null;
    head(linked ? 'Join your friends' : 'Play with friends'); const you = [el('h3', {}, 'This is you'), picker()];
    const input = el('input', { type: 'text', value: code, placeholder: '6 letters and numbers', 'aria-label': 'Room code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, enterKeyHint: 'go', 'data-k': 'code' });
    input.addEventListener('input', () => { const t = tidy(input.value); if (input.value !== t) input.value = t; code = t; });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); start('join'); } });
    const join = [el('h3', {}, linked ? 'Room code' : 'Join a room'), el('div', { cls: 'join' }, input, btn('Join', () => start('join'), { cls: linked ? 'b go' : 'b', 'data-k': 'join' })), codeNote ? el('p', { cls: 'warn', role: 'alert' }, codeNote) : null];
    const make = btn(linked ? 'Make my own room instead' : 'Make a room', () => { forget(); start('host'); }, { cls: linked ? 'b' : 'b go', 'data-k': 'host' });
    (linked ? [...join, ...you, honest(), make] : [...you, make, ...join, honest()]).forEach((n) => { if (n) add(n); });
  }
  function roomPage(head, add, net) {
    const host = net.state === 'host', link = location.origin + location.pathname + '?join=' + net.code, others = net.players ? [...net.players.values()] : [];
    head(host ? 'Your room' : 'You are in a room'); if (netErr) add(el('p', { cls: 'warn', role: 'alert' }, netErr)); if (net.note) add(el('p', { role: 'status' }, net.note));
    add(el('div', { cls: 'code', 'aria-label': 'Room code ' + String(net.code).split('').join(' ') }, net.code));
    const shown = el('input', { cls: 'link', type: 'text', readOnly: true, value: link, 'aria-label': 'Link to the room', 'data-k': 'link' });
    const copy = () => { const no = () => { linkNote = net.code; refresh(); const i = box.querySelector('[data-k=link]'); if (i) { i.focus(); i.select(); } }; if (!navigator.clipboard) { no(); return; } navigator.clipboard.writeText(link).then(() => say('Link copied'), no); copyB.textContent = 'Link copied'; };
    const copyB = btn('Copy link', copy, { 'data-k': 'copy' });
    add(el('div', { cls: 'two' }, copyB, navigator.share ? btn('Share', () => { navigator.share({ title: 'Walk through the school', url: link }).catch(() => {}); }, { 'data-k': 'share' }) : null));
    if (linkNote === net.code) add(el('p', { cls: 'mut' }, 'Copying is not allowed here. Copy this link yourself:'), shown);
    if (host) add(el('p', {}, 'Send the link to your friends. They must open it while you are playing.'));
    add(btn(begun ? 'Continue' : ready ? 'Start playing' : stateText, play, { cls: 'b go', disabled: !begun && !ready, 'data-first-net': '1', 'data-k': 'play' }));
    const row = (look, mark, extra) => el('li', {}, el('i', { style: 'background:' + F.colours[(look && look.colour) || 0][1] }), el('span', {}, F.name(look) + mark), extra);
    add(el('h3', {}, 'Players: ' + (others.length + 1)), el('ul', { cls: 'who' }, row(myLook(), host ? ' (you, made the room)' : ' (you)'),
      others.map((p) => row(p.look, p.host ? ' (made the room)' : '', !host ? null : asking === p.id ? [el('b', {}, 'Remove?'), btn('Yes', () => { asking = null; net.kick(p.id); refresh(); }, { 'data-k': 'yes' }), btn('No', () => { asking = null; refresh(); }, { 'data-k': 'no' })] : btn('Remove', () => { asking = p.id; refresh(); const n = box.querySelector('[data-k=no]'); if (n) n.focus(); }, { 'data-k': 'r' + String(p.id).replace(/[^\w-]/g, ''), 'aria-label': 'Remove ' + F.name(p.look) })))));
    if (!others.length) add(el('p', { cls: 'mut' }, 'Nobody else is here yet.'));
    add(btn(picking ? 'Done choosing' : 'Change animal or colour', () => { picking = !picking; refresh(); }, { 'aria-expanded': String(picking), 'data-k': 'pick' })); if (picking) add(picker());
    add(btn('Leave room', () => { net.leave(); netErr = ''; asking = null; showLine(); refresh(); }, { 'data-k': 'leave' }));
    if (host) add(el('p', { cls: 'mut' }, 'If you leave, the room closes for everybody.'));
    add(honest());
  }

  /* ---------- map ---------- */
  const GROUPS = [['Corridors', '#59616b', ['corridor', 'lobby']], ['Classrooms', '#35597c', ['classroom', 'lecture', 'amphi']], ['Labs and workshops', '#2f6b62', ['lab', 'elab', 'workshop']], ['Library and dining', '#7a5a2b', ['library', 'hall', 'canteen', 'kitchen', 'gym', 'terrace']], ['Offices', '#64507c', ['office', 'staff']], ['Toilets', '#2b6f86', ['wc']], ['Stairs and lift', '#8a8f96', ['stairs', 'lift']], ['Other', '#4a4641', []]];
  const colour = {}; GROUPS.forEach(([, c, l]) => l.forEach((k) => { colour[k] = c; })); const colOf = (r) => colour[r.kind] || GROUPS[7][1];
  const shortName = (r) => { const m = r.name.match(/\b\d{3}\b/); return m ? m[0] : r.kind === 'wc' ? 'WC' : r.kind === 'stairs' ? '' : r.name.replace(/ \(.*|, (north|upstairs|middle|south).*$/, ''); };
  const levelNow = () => (pl.room && pl.room.secret ? 'G' : 0) || (pl.room && pl.room.L) || (pl.pos.y > 3 ? 'F' : pl.pos.y < -1.5 ? 'B' : 'G');
  let level = 'G', cv = null, cx2 = null, hover = null, sees = { x: 0, z: 0, s: 5 }, fitS = 5, mapUi = null, drawn = '', userView = false;
  const bounds = (L) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; P.rooms.forEach((r) => { if (r.L !== L || r.away) return; a = Math.min(a, r.x0); b = Math.min(b, r.z0); c = Math.max(c, r.x1); d = Math.max(d, r.z1); }); return [a - 2, b - 2, c + 2, d + 2]; };
  function fitView() { const [a, b, c, d] = bounds(level), w = cv.clientWidth || 300, h = cv.clientHeight || 300; fitS = Math.min(w / (c - a), h / (d - b)); sees = { x: (a + c) / 2, z: (b + d) / 2, s: fitS }; userView = false; }
  function clampView() { const [a, b, c, d] = bounds(level); sees.s = Math.max(fitS, Math.min(60, sees.s)); const hw = cv.clientWidth / 2 / sees.s, hh = cv.clientHeight / 2 / sees.s; sees.x = c - a < hw * 2 ? (a + c) / 2 : Math.max(a + hw, Math.min(c - hw, sees.x)); sees.z = d - b < hh * 2 ? (b + d) / 2 : Math.max(b + hh, Math.min(d - hh, sees.z)); }
  function zoomBy(k, px, py) { const w = cv.clientWidth, h = cv.clientHeight; if (px == null) { px = w / 2; py = h / 2; } const x = sees.x + (px - w / 2) / sees.s, z = sees.z + (py - h / 2) / sees.s; sees.s = Math.max(fitS, Math.min(60, sees.s * k)); sees.x = x - (px - w / 2) / sees.s; sees.z = z - (py - h / 2) / sees.s; userView = sees.s > fitS * 1.01; clampView(); drawMap(); }
  const roomUnder = (px, py) => { const x = sees.x + (px - cv.clientWidth / 2) / sees.s, z = sees.z + (py - cv.clientHeight / 2) / sees.s; let best = null; P.rooms.forEach((r) => { if (r.L === level && holds(r, x, z, -0.12) && (!best || r.w * r.d < best.w * best.d)) best = r; }); return best; };
  function drawMap() {
    if (!cv) return; const w = cv.clientWidth, h = cv.clientHeight, q = Math.min(3, dpr()); if (cv.width !== Math.round(w * q) || cv.height !== Math.round(h * q)) { cv.width = Math.round(w * q); cv.height = Math.round(h * q); }
    const g = cx2, s = sees.s, X = (x) => (x - sees.x) * s + w / 2, Z = (z) => (z - sees.z) * s + h / 2, rect = (x0, z0, x1, z1) => g.fillRect(X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s), rooms = P.rooms.filter((r) => r.L === level), wall = Math.max(0.12, 0.6 / s), L0 = P.LEVEL[level];
    g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h);
    g.fillStyle = '#d5dade'; rooms.forEach((r) => rect(r.x0 - wall, r.z0 - wall, r.x1 + wall, r.z1 + wall));
    if (level === 'F') { const d = P.byId['G-DIN']; g.fillStyle = '#d5dade'; rect(d.x0 - wall, d.z0 - wall, d.x1 + wall, d.z1 + wall); g.fillStyle = '#1d2024'; rect(d.x0, d.z0, d.x1, d.z1); g.save(); g.beginPath(); g.rect(X(d.x0), Z(d.z0), d.w * s, d.d * s); g.clip(); g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 1; g.beginPath(); for (let i = -12; i < 24; i += 1.2) { g.moveTo(X(i), Z(d.z1)); g.lineTo(X(i + 11.3), Z(d.z0)); } g.stroke(); g.restore(); }
    rooms.forEach((r) => { g.fillStyle = colOf(r); rect(r.x0, r.z0, r.x1, r.z1); });
    // openings through the walls
    P.cuts.forEach((c) => {
      if (c.L !== level || Math.abs(c.y0 - L0) > 1.2 || c.virtual) return; const al = c.alongX != null ? c.alongX : c.x1 - c.x0 > c.z1 - c.z0;
      if (c.kind === 'gap' && c.y0 - L0 < 0.1) { const r = c.a && c.a !== SC.OUT ? c.a : c.b; g.fillStyle = r ? colOf(r) : '#59616b'; const mx = (c.x0 + c.x1) / 2, mz = (c.z0 + c.z1) / 2; if (al) rect(c.x0, mz - 0.2, c.x1, mz + 0.2); else rect(mx - 0.2, c.z0, mx + 0.2, c.z1); }
      else if (c.kind === 'glass' || c.kind === 'rail') { g.fillStyle = c.kind === 'rail' ? '#4fa9cf' : '#7fc0e0'; const mx = (c.x0 + c.x1) / 2, mz = (c.z0 + c.z1) / 2; if (al) rect(c.x0, mz - 0.1, c.x1, mz + 0.1); else rect(mx - 0.1, c.z0, mx + 0.1, c.z1); }
      else if (c.door) { const n = c.double ? 2 : 1, lw = c.w / n; g.fillStyle = '#23272b'; if (al) rect(c.x - c.w / 2, c.z - 0.12, c.x + c.w / 2, c.z + 0.12); else rect(c.x - 0.12, c.z - c.w / 2, c.x + 0.12, c.z + c.w / 2);
        if (s < 5 || c.wall) return; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, s * 0.05); g.beginPath();
        for (let i = 0; i < n; i++) { const e = n === 2 ? (i ? 1 : -1) : -c.hinge, hx = al ? c.x + e * c.w / 2 : c.x, hz = al ? c.z : c.z + e * c.w / 2, a0 = al ? (e > 0 ? Math.PI : 0) : e > 0 ? -Math.PI / 2 : Math.PI / 2, a1 = al ? (c.into > 0 ? Math.PI / 2 : -Math.PI / 2) : c.into > 0 ? 0 : Math.PI; let d = a1 - a0; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; g.moveTo(X(hx), Z(hz)); g.lineTo(X(hx + Math.cos(a1) * lw), Z(hz + Math.sin(a1) * lw)); if (s > 9) { g.arc(X(hx), Z(hz), lw * s, a1, a1 - d, d > 0); } }
        g.stroke(); }
    });
    // stairs
    g.strokeStyle = '#23272b'; g.lineWidth = Math.max(0.7, Math.min(1.6, s * 0.06)); g.beginPath();
    P.stairs.forEach((t) => {
      if (Math.min(t.y0, t.y1) > L0 + 0.1 || Math.max(t.y0, t.y1) < L0 - 0.1) return;
      if (t.type === 'spiral') { g.moveTo(X(t.x) + t.r * s, Z(t.z)); g.arc(X(t.x), Z(t.z), t.r * s, 0, TAU); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.moveTo(X(t.x), Z(t.z)); g.lineTo(X(t.x + Math.cos(a) * t.r), Z(t.z + Math.sin(a) * t.r)); } return; }
      const al = t.type === 'straight' || t.entry === 'w' || t.entry === 'e', a = al ? t.x0 : t.z0, b = al ? t.x1 : t.z1, st = Math.max(0.3, 3.2 / s); for (let u = a + 0.3; u < b - 0.9; u += st) { if (al) { g.moveTo(X(u), Z(t.z0)); g.lineTo(X(u), Z(t.z1)); } else { g.moveTo(X(t.x0), Z(u)); g.lineTo(X(t.x1), Z(u)); } }
      const m = al ? (t.z0 + t.z1) / 2 : (t.x0 + t.x1) / 2; if (al) { g.moveTo(X(t.x0), Z(m)); g.lineTo(X(t.x1), Z(m)); } else { g.moveTo(X(m), Z(t.z0)); g.lineTo(X(m), Z(t.z1)); }
    }); g.stroke();
    if (hover && hover.L === level) { g.fillStyle = 'rgba(255,255,255,.22)'; rect(hover.x0, hover.z0, hover.x1, hover.z1); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(X(hover.x0), Z(hover.z0), hover.w * s, hover.d * s); }
    // names, only where they fit
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 3;
    rooms.forEach((r) => {
      let t = shortName(r); if (!t) return; const W = r.w * s - (/^\d+$/.test(t) ? 3 : 8), H = r.d * s - 4, f = Math.max(14, Math.min(20, s * 1.5)); g.font = `600 ${f}px system-ui,"Segoe UI",sans-serif`; const x = X((r.x0 + r.x1) / 2), z = Z((r.z0 + r.z1) / 2), tw = g.measureText(t).width, ws = t.split(' ');
      if (tw <= W && f <= H) { g.fillText(t, x, z); return; }
      if (ws.length > 1 && f * 2.3 <= H) { let k = 1, bw = 1e9; for (let i = 1; i < ws.length; i++) { const m = Math.max(g.measureText(ws.slice(0, i).join(' ')).width, g.measureText(ws.slice(i).join(' ')).width); if (m < bw) { bw = m; k = i; } } if (bw <= W) { g.fillText(ws.slice(0, k).join(' '), x, z - f * 0.58); g.fillText(ws.slice(k).join(' '), x, z + f * 0.58); return; } }
      if (tw <= H - 4 && f <= W + 6) { g.save(); g.translate(x, z); g.rotate(-Math.PI / 2); g.fillText(t, 0, 0); g.restore(); }
    });
    g.shadowBlur = 0;
    // the player
    if (levelNow() === level) {
      const x = X(pl.pos.x), z = Z(pl.pos.z), a = Math.atan2(-Math.cos(pl.yaw), -Math.sin(pl.yaw)), R = 46, gr = g.createRadialGradient(x, z, 4, x, z, R); gr.addColorStop(0, 'rgba(255,170,90,.85)'); gr.addColorStop(1, 'rgba(255,170,90,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, z); g.arc(x, z, R, a - 0.55, a + 0.55); g.fill(); g.beginPath(); g.arc(x, z, 9, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(x, z, 6.5, 0, TAU); g.fillStyle = '#e07a1c'; g.fill();
    }
    drawn = [pl.pos.x.toFixed(1), pl.pos.z.toFixed(1), pl.yaw.toFixed(2), w, h].join();
  }
  function setLevel(L) { level = L; hover = null; mapUi.tag.hidden = true; mapUi.tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(LV[i] === L))); fitView(); drawMap(); if (!mapUi.find.value) listRooms(); }
  const travel = (r) => { if (!go(r)) { mapUi.tag.hidden = true; return; } if (begun) resume(); else begin(); };
  function listRooms() {
    const q = plainText(mapUi.find.value.trim()), words = q.split(/\s+/).filter(Boolean);
    const text = (r) => r.key || (r.key = plainText([pretty(r), r.id.slice(2), levelOf(r), ...P.cuts.filter((c) => c.name === r.id && c.label).map((c) => c.label)].join(' ')));
    const named = (r) => +words.some((w) => (' ' + plainText(pretty(r))).includes(' ' + w));
    const l = P.rooms.filter((r) => !r.secret && (words.length ? words.every((w) => (' ' + text(r)).includes(' ' + w)) : r.L === level)).sort((a, b) => (words.length ? named(b) - named(a) : 0) || pretty(a).localeCompare(pretty(b), 'en', { numeric: true }));
    mapUi.box.classList.toggle('nolist', !words.length); mapUi.first = words.length ? l[0] : null; mapUi.list.textContent = ''; mapUi.count.textContent = words.length ? (l.length === 1 ? '1 room found' : l.length + ' rooms found') : '';
    if (!l.length) mapUi.list.append(el('li', { cls: 'mut', style: 'padding:12px' }, 'No room with that name.'));
    l.forEach((r) => { const show = (v) => () => { hover = v && r.L === level ? r : null; drawMap(); }; mapUi.list.append(el('li', {}, el('button', { type: 'button', cls: 'b' + (r === pl.room ? ' cur' : ''), on: { click: () => travel(r), pointerenter: show(true), pointerleave: show(false), focus: show(true), blur: show(false) } }, pretty(r), words.length ? el('span', {}, levelOf(r)) : r === pl.room ? el('span', {}, 'you are here') : null))); });
  }
  function openMap(L) {
    level = LV.includes(L) ? L : levelNow(); hover = null; cv = el('canvas', { role: 'img', 'aria-label': 'Floor plan. The list of rooms next to it does the same with the keyboard.' }); cx2 = cv.getContext('2d', { willReadFrequently: false });
    const tabs = LV.map((k) => btn(LNAME[k], () => setLevel(k), { cls: 'b', 'aria-pressed': String(k === level) })), find = el('input', { type: 'text', placeholder: 'Find a room', 'aria-label': 'Find a room', autocomplete: 'off', spellcheck: false, enterKeyHint: 'go' }), list = el('ul', { cls: 'rooms', 'aria-label': 'Rooms' }), tag = el('div', { cls: 'tag', hidden: true }), count = el('p', { cls: 'mut', role: 'status', style: 'position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden' });
    const plan = el('div', { cls: 'plan' }, cv, tag, el('div', { cls: 'zoom' }, btn('+', () => zoomBy(1.5), { 'aria-label': 'Zoom in' }), btn('\u2212', () => zoomBy(1 / 1.5), { 'aria-label': 'Zoom out' })));
    const b = el('div', { cls: 'box map nolist', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Map' }, el('div', { cls: 'head' }, el('h2', {}, 'Map'), el('div', { cls: 'seg', role: 'group', 'aria-label': 'Floor' }, tabs), btn(begun ? 'Close' : 'Back', resume, { cls: 'b back', 'data-first': '1' })), el('div', { cls: 'side' }, find, count, list), plan, el('p', { cls: 'key' }, GROUPS.map(([n, c]) => el('span', {}, el('i', { style: 'background:' + c }), n)), el('span', {}, el('i', { style: 'background:#e07a1c;border:2px solid #fff;border-radius:50%' }), 'You')));
    mapUi = { tabs, find, list, tag, count, box: b, first: null };
    setOpen('map', el('div', { cls: 'veil full' }, b)); find.addEventListener('input', listRooms); find.addEventListener('keydown', (e) => { if (e.key === 'Enter' && mapUi.first) { e.preventDefault(); travel(mapUi.first); } });
    listRooms(); fitView(); drawMap(); pointers(plan, tag); const mine = cv;
    if (window.ResizeObserver) new ResizeObserver(() => { if (cv !== mine || open !== 'map') return; const keep = userView, v = sees; fitView(); if (keep) { sees = v; userView = true; clampView(); } drawMap(); }).observe(plan);
    const live = () => { if (cv !== mine || open !== 'map') return; requestAnimationFrame(live); const k = [pl.pos.x.toFixed(1), pl.pos.z.toFixed(1), pl.yaw.toFixed(2), cv.clientWidth, cv.clientHeight].join(); if (k !== drawn) drawMap(); }; if (!SHOT) requestAnimationFrame(live);
  }
  function pointers(plan, tag) { // drag, wheel and two fingers move the plan; a click travels
    const down = new Map(); let moved = false, gap = 0; const xy = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const label = (r, x, y) => { cv.classList.toggle('hit', !!r); tag.hidden = !r; if (r) { tag.textContent = pretty(r); const w = tag.offsetWidth; tag.style.transform = `translate(${Math.max(4, Math.min(cv.clientWidth - w - 4, x + 14))}px,${y > 48 ? y - 40 : y + 18}px)`; } if (r !== hover) { hover = r; drawMap(); } };
    cv.addEventListener('pointerdown', (e) => { if (e.button) return; cv.setPointerCapture(e.pointerId); if (!down.size) moved = false; down.set(e.pointerId, xy(e)); if (down.size === 2) { moved = true; const [a, b] = [...down.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    cv.addEventListener('pointermove', (e) => {
      const p = xy(e), o = down.get(e.pointerId); if (!o) { if (e.pointerType !== 'touch') label(roomUnder(p[0], p[1]), p[0], p[1]); return; }
      if (down.size === 1) { const dx = p[0] - o[0], dy = p[1] - o[1]; if (!moved && Math.hypot(dx, dy) < 7) return; moved = true; sees.x -= dx / sees.s; sees.z -= dy / sees.s; clampView(); down.set(e.pointerId, p); label(null); drawMap(); }
      else { down.set(e.pointerId, p); const [a, b] = [...down.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap > 0 && d > 0) zoomBy(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = d; }
    });
    const up = (e) => { if (!down.delete(e.pointerId) || e.type !== 'pointerup' || moved || down.size) return; const p = xy(e), r = roomUnder(p[0], p[1]); if (r) travel(r); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { if (!down.size) label(null); });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); const p = xy(e); zoomBy(Math.exp(-Math.max(-300, Math.min(300, e.deltaY * (e.deltaMode ? 33 : 1))) * 0.0016), p[0], p[1]); }, { passive: false });
  }

  showLine();
  SC.ui = { say, ask, openMap, openMenu, close: resume, go, spot, touch: setTouch, start: openStart, showRooms: false, get open() { return open; } };
})();
