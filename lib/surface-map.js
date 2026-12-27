/* Which part of which thing gets which surface pattern (lib/surfaces.js). RE.surfOf(type, colour, opts) -> layer id or null.
   type: item type or 'arch:...'; colour '#rrggbb' as given to K.mat; opts: what K.mat got (rough, metal, opacity, emissive, glow, tex, map), maybe slot.
   null: glass, lamps, screens, printed labels and everything transparent or glowing. Runs in node too (no browser needed). */
(function () {
  const RE = (window.RE = window.RE || {});

  // what the rules want to know about a colour: l brightness 0..1, s how colourful 0..1, h hue in degrees
  const seen = new Map();
  function look(colour) {
    let c = seen.get(colour); if (c) return c;
    let t = String(colour).replace('#', ''); if (t.length === 3) t = t.replace(/./g, '$&$&');
    const n = typeof colour === 'number' ? colour : /^[0-9a-f]{6}$/i.test(t) ? parseInt(t, 16) : 0x999999;
    const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, hi = Math.max(r, g, b), d = hi - Math.min(r, g, b);
    const h = !d ? 0 : 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4);
    c = { l: 0.3 * r + 0.59 * g + 0.11 * b, s: hi ? d / hi : 0, h }; seen.set(colour, c); return c;
  }
  const dark = (c) => c.l < 0.22;
  const white = (c) => c.l > 0.72 && c.s < 0.2;
  const brown = (c) => c.h >= 18 && c.h <= 48 && c.s > 0.22 && c.l > 0.2 && c.l < 0.86; // wood, plywood, cardboard

  /* ---- walls, floor, ceiling, frames. The old pictures of floor, ceiling and panels stay; this adds the fine detail. ---- */
  function arch(part, c, o, rough, metal) {
    if (metal > 0.4) return 'brushed';
    if (dark(c) && part === 'ceiling') return rough >= 0.9 ? null : 'plastic'; // the dark void above the tiles
    if (part === 'floor-office') return 'grit';
    if (part === 'floor') return c.l < 0.68 && c.s < 0.15 ? 'grit' : 'lino';
    if (part === 'ceiling') return rough >= 0.9 ? 'tile' : o.map || rough === 0.45 ? 'panel' : 'powder';
    if (part === 'panel') return o.map || white(c) ? 'panel' : 'powder';
    if (part !== 'panel' && dark(c) && c.s > 0.2 && rough === 0.55) return 'ply'; // the brown timber door leaf
    if (part === 'frame') return o.map ? 'cloth' : white(c) ? 'gloss' : dark(c) && rough !== 0.45 ? 'plastic' : metal > 0.2 ? 'brushed' : 'powder'; // o.map: blinds
    if (part === 'skirt') return 'plastic';
    // 'wall', and whatever the wall builder makes besides the wall itself
    if (o.map) return rough >= 0.85 ? 'cloth' : 'panel'; // blinds; coated container panels
    if (rough >= 0.9) return c.l > 0.45 ? 'paint' : null; // cut faces on top of walls stay plain
    if (c.h >= 30 && c.h <= 48 && c.l > 0.75 && c.s > 0.05 && rough === 0.55) return 'lino'; // the floor inside a doorway
    if (dark(c)) return rough === 0.45 ? 'powder' : 'plastic'; // dark frames, handles
    if (metal > 0.2) return 'brushed';
    if (white(c)) return rough <= 0.45 ? 'gloss' : rough >= 0.8 ? 'paint' : 'plastic';
    return rough >= 0.75 ? 'plastic' : 'powder';
  }

  /* ---- things. A name: that pattern. A function (colour, rough, metal, opts): its own choice, undefined = the general rule below. ---- */
  const T = {};
  const set = (types, v) => types.split(' ').forEach((t) => { T[t] = v; });

  // benches, desks, tables
  set('lab_bench', (c, r, m, o) => (o.tex === 'speckle' ? 'worktop' : dark(c) ? 'plastic' : c.s > 0.5 ? 'gloss' : 'powder'));
  set('desk', (c, r, m, o) => (o.tex === 'speckle' ? 'worktop' : o.slot === 'main' && dark(c) ? 'rubber' : dark(c) ? 'plastic' : 'powder')); // the black desk is a soldering mat
  set('workbench', (c, r, m, o) => (o.tex === 'wood' ? (white(c) ? 'laminate' : 'wood') : dark(c) ? 'rubber' : 'powder'));
  set('flip_table office_desk side_table', (c, r, m, o) => (o.slot === 'main' || r === 0.45 ? 'laminate' : 'powder'));
  // shelves, cabinets, storage
  // pale storage boxes: the folds of 'cloth' look like stone on white, so they get quiet fibres
  set('kallax', (c, r) => (r >= 0.9 ? (white(c) ? 'paper' : 'cloth') : 'laminate'));
  set('fabric_bin', (c) => (white(c) ? 'paper' : 'cloth'));
  set('cabinet tall_cabinet high_cabinet drawer_tower wall_shelf corner_shelf', (c, r, m, o) => (o.slot === 'bracket' ? 'powder' : o.slot === 'main' || o.slot === 'body' || white(c) ? 'laminate' : r <= 0.55 ? 'gloss' : 'plastic'));
  set('lockers radiator key_box first_aid wall_box filter_unit coat_hook_tree electric_motor vise monitor_arm', 'powder');
  set('drawer_organizer drawer_organizer_black', (c, r) => (r >= 0.9 ? 'card' : 'plastic'));
  set('organizer_cases lid_tub clear_bin plastic_bag piggy_bank soil_sack', 'gloss');
  set('tool_case', 'plastic');
  set('box', (c, r, m, o) => (o.tex === 'wood' ? 'ply' : dark(c) ? 'plastic' : white(c) && r >= 0.7 ? 'card' : 'laminate'));
  // seats and soft things
  set('chair chair_stack', (c, r) => (r >= 0.9 || (r > 0.75 && c.s > 0.3) ? 'fabric' : 'plastic'));
  set('swivel_chair', (c, r) => (r >= 0.9 ? 'cloth' : r >= 0.8 ? 'leather' : 'plastic'));
  set('office_chair', (c, r, m, o) => (o.slot === 'main' || r >= 0.9 ? 'leather' : c.s > 0.5 ? 'cloth' : 'plastic'));
  set('stool', (c, r, m, o) => (o.slot === 'main' || r >= 0.8 ? 'leather' : 'powder'));
  set('backpack futon_chair striped_rug umbrella plush_yellow', 'cloth');
  set('coat_stand', (c, r, m, o) => (r >= 0.8 ? 'cloth' : brown(c) ? 'ply' : 'powder'));
  set('coat_rack', (c, r) => (white(c) && r <= 0.5 ? 'powder' : c.s > 0.5 && c.l > 0.2 ? 'gloss' : 'cloth'));
  set('clogs foam_panel foam_block solder_mat', 'rubber');
  // cardboard, paper, wood
  set('carton box_stack', (c, r) => (dark(c) ? 'plastic' : r <= 0.6 ? 'gloss' : 'card'));
  set('papers sign blue_poster paper_roll', 'paper');
  set('paper_roll_holder', (c) => (white(c) ? 'paper' : 'powder'));
  set('book_stack blue_books', 'paper');
  set('binder', (c) => (white(c) ? 'paper' : 'plastic'));
  set('letters mdf_box desk_divider plywood_sheet', 'ply');
  set('leaning_plank', 'wood');
  set('scrap_pile', (c, r) => (r <= 0.4 ? 'gloss' : 'ply'));
  set('broom', (c, r) => (r >= 0.95 ? null : 'wood'));
  // boards with tools
  set('pegboard', (c, r, m) => (m >= 0.15 ? 'brushed' : r === 0.8 && dark(c) ? 'powder' : r >= 0.9 && brown(c) ? 'card' : brown(c) && r >= 0.7 ? 'ply' : c.s > 0.5 ? 'gloss' : 'plastic'));
  set('hex_pegboard', (c, r, m) => (m >= 0.2 ? 'brushed' : 'plastic'));
  set('whiteboard_stand', (c, r, m, o) => (o.slot === 'main' || r <= 0.3 ? 'laminate' : m > 0.2 ? 'brushed' : 'plastic'));
  set('panel_leaning', (c, r) => (r >= 0.7 ? 'powder' : 'laminate'));
  // metal frames and parts
  set('alu_frame metal_poles floor_strip dustpan', (c) => (dark(c) && c.l < 0.15 ? 'plastic' : 'brushed'));
  set('printer_large', (c, r, m, o) => (o.slot === 'main' ? 'powder' : undefined)); // smooth painted sides
  set('lift_table', (c) => (dark(c) ? 'rubber' : 'powder'));
  set('step_ladder', (c, r, m, o) => (o.slot === 'tread' || dark(c) ? 'rubber' : 'powder'));
  set('extraction_duct', (c, r, m) => (dark(c) ? 'rubber' : 'brushed'));
  set('small_press', (c, r, m, o) => (o.tex === 'wood' ? 'ply' : dark(c) ? 'powder' : 'brushed'));
  set('flange_box plc_board hmi_stand', (c, r, m) => (m >= 0.3 ? 'brushed' : 'plastic'));
  set('copper_spool', (c, r, m) => (m >= 0.3 || (c.h < 30 && c.s > 0.5) ? 'brushed' : 'plastic'));
  // containers
  set('trash_bin', (c, r) => (r >= 0.9 ? 'card' : 'gloss'));
  set('parts_bin crate', (c, r, m) => (m >= 0.2 ? 'brushed' : r >= 0.9 ? 'card' : r <= 0.5 ? 'gloss' : 'plastic'));
  set('bucket', (c, r, m) => (m >= 0.2 ? 'brushed' : r >= 0.95 ? 'cloth' : 'gloss'));
  set('bottle cup can_stack', (c, r, m) => (m >= 0.2 ? 'brushed' : r <= 0.22 && dark(c) ? null : 'gloss'));
  set('hose_tub', (c, r, m, o) => (o.slot === 'main' || dark(c) ? 'rubber' : 'plastic'));
  set('fire_extinguisher red_broom', (c) => (dark(c) ? 'plastic' : 'gloss'));
  // cables
  set('cable_coil', (c) => (dark(c) ? 'rubber' : 'plastic'));
  set('cable_board', (c) => (white(c) ? 'laminate' : dark(c) ? 'rubber' : 'plastic'));
  // machines, electronics, small things
  set('monitor leaning_screen laptop tablet_keyboard', (c, r) => (r <= 0.25 && dark(c) ? null : c.l < 0.04 ? null : 'plastic'));
  set('pc_tower pc_desktop', (c, r) => (r <= 0.2 ? 'gloss' : 'plastic'));
  set('glovebox', (c, r) => (r >= 0.85 ? 'rubber' : white(c) ? 'laminate' : 'plastic'));
  set('xtool_p2s', (c, r, m, o) => (o.slot === 'main' || r === 0.55 ? 'powder' : 'plastic'));
  set('lpkf_s63', (c, r, m, o) => (o.slot === 'main' ? 'gloss' : 'plastic'));
  set('reflow_oven', (c, r, m, o) => (o.tex === 'wood' || brown(c) ? 'ply' : o.slot === 'main' ? 'powder' : 'plastic'));
  set('vacuum', (c, r, m, o) => (o.slot === 'main' ? 'gloss' : o.slot === 'accent' ? 'rubber' : 'plastic'));
  set('air_conditioner air_purifier smoke_detector projector light_switch wall_socket power_strip cable_trunking cable_duct_v emergency_button white_device metal_case', 'plastic');
  set('solder_iron_stand', (c, r) => (r >= 0.9 ? 'rubber' : 'plastic'));
  set('flower_pot', (c, r) => (r === 0.6 ? 'gloss' : null));
  set('glass_teapot glass_tubes', (c) => (dark(c) ? 'plastic' : null));
  // made in the lab
  set('fl_print', 'plastic');
  set('fl_keyring', 'ply');
  set('fl_hammer', (c, r, m, o) => (o.tex === 'wood' || brown(c) ? 'wood' : 'brushed'));
  set('fl_pliers fl_driver', 'gloss');
  set('fl_tape', (c, r) => (r >= 0.8 ? 'card' : 'gloss'));
  set('fl_brush', (c, r) => (r >= 0.9 ? null : 'gloss'));

  RE.surfOf = function (type, colour, o) {
    o = o || {};
    const part = type && type.charCodeAt(4) === 58 && type.startsWith('arch') ? type.slice(5) : null; // 'arch:...'
    if (o.opacity != null && o.opacity < 1) return null;
    if (o.emissive && (o.glow == null ? 1 : o.glow) > 0.15) return null; // the ceiling glows a little (0.1)
    if (o.map && !part) return null; // printed labels and pictures
    const c = look(colour), rough = o.rough == null ? 0.7 : o.rough, metal = o.metal || 0;
    if (part) return arch(part, c, o, rough, metal);
    if (metal > 0.4) return 'brushed';
    const t = T[type];
    if (t !== undefined) { const v = typeof t === 'function' ? t(c, rough, metal, o) : t; if (v !== undefined) return v; }
    // general rules, also for things this list does not know
    if (o.tex === 'wood') return white(c) ? 'laminate' : 'wood';
    if (o.tex === 'speckle') return 'worktop';
    if (rough <= 0.22 && dark(c)) return null; // black glass, screens
    if (metal >= 0.15) return 'powder';
    if (rough >= 0.95) return 'cloth';
    if (brown(c) && rough >= 0.7) return rough >= 0.9 ? 'card' : 'ply';
    return rough <= 0.45 ? 'gloss' : 'plastic';
  };
})();
