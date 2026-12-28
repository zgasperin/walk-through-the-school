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
    c = { hex: String(colour).toLowerCase(), l: 0.3 * r + 0.59 * g + 0.11 * b, s: hi ? d / hi : 0, h }; seen.set(colour, c); return c;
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

  /* ==== rest of the school. 'mod:<file>' = scenery and fixtures made in that file's SC.fill; 'door:<look>' = door leaves. One block per agent. ==== */
  // >>> SHELL (world.js, stairs, doors)
  // walls, floors, ceilings and stairs choose their pattern in world.js (SC.skin), door leaves in mod/doors.js
  set('door:frame', (c) => (brown(c) ? 'ply' : 'powder'));
  // <<< SHELL
  // >>> HALLS (halls0 halls1 entrance lockers safety machines barrier lift)
  // For one material that serves several surfaces (palettes, atlases, one-mesh things) the pattern goes into sfU of each
  // part (-1 = plain). sfShare: such a material; with a name, a picture material that has that pattern everywhere.
  const sfOn = () => RE.surf && window.SC && window.SC.tx, sfCopies = new WeakMap();
  const sfId = (n) => (typeof n === 'number' ? n : n ? RE.surf.index[n] : -1);
  RE.sfShare = (m, name) => {
    if (!sfOn()) return m;
    let c = sfCopies.get(m);
    if (!c) { c = m.clone(); c.userData = { surf: sfId(name) }; window.SC.patch(c); sfCopies.set(m, c); sfCopies.set(c, c); }
    return c;
  };
  RE.sfPart = (mesh, name) => { // call before the part is merged or added
    if (!sfOn()) return mesh;
    const m = mesh.material; mesh.material = { userData: { surf: sfId(name) } }; RE.sfFill(mesh); mesh.material = m; return mesh;
  };
  // painted things of the corridors and the hall; undefined = the general rule
  const hall = (c, r, m, o) => {
    if (o.tex === 'wood') return 'ply';
    if (r <= 0.22) return dark(c) ? null : undefined;
    if (m >= 0.15) return undefined;
    if (dark(c)) return r >= 0.95 ? 'fabric' : 'powder';
    return r >= 0.95 ? 'cloth' : r >= 0.55 ? 'paint' : r >= 0.45 ? 'powder' : undefined;
  };
  const own = (type, list, rest) => { T[type] = (c, r, m, o) => (c.hex in list ? list[c.hex] : (rest || hall)(c, r, m, o)); };
  own('mod:halls0', {
    '#b98444': 'cork', '#33373b': 'fabric', '#3c3f43': 'fabric', // pin boards, felt board, loudspeaker cloth
    '#dccbb0': 'gloss', '#bfae92': null, '#f6f4ec': 'paper', '#aab0b2': 'panel', // wall tiles, grout, paper, floor plate
    '#b3a68f': 'lino', '#b9ab93': 'lino', '#d8cfb8': 'lino', // hatch lids: the floor of the corridor
    '#ddd8c6': 'powder', '#d9d6cc': 'powder', '#b4b4ae': 'powder', // radiators and pipes
  });
  own('mod:halls1', {});
  own('mod:entrance', {
    '#e4e8ec': 'laminate', '#f1f2f2': 'laminate', '#d8d3c7': 'laminate', '#6b2430': 'leather', '#f6f3ea': 'paper', '#f6f5f0': 'paper',
    '#3b2a1c': 'grit', '#1b1c1e': 'rubber', '#d3d5d3': 'powder', '#bfc2c1': 'powder', '#4a2a1a': 'ply', '#5e6152': 'powder',
  });
  own('mod:machines', { '#b98748': 'ply', '#a8763a': 'ply', '#1c130c': null, '#59616a': 'gloss', '#e9e8e3': 'paint' }, (c, r) => (r < 0.55 ? undefined : dark(c) ? 'plastic' : 'powder')); // 'powder' looks blotchy on the black cabinets
  own('mod:barrier', {});
  own('mod:lift', { '#5a5753': 'rubber', '#2f6fae': 'gloss' });
  set('bench_black', 'ply'); // black varnished wood (boards and legs share one material)
  set('paper_towel lk_note kt_cup', 'paper');
  set('lk_oldsandwich', 'rubber');
  set('en_ball', 'leather');
  set('en_stand', (c, r, m) => (m >= 0.15 ? undefined : 'powder'));
  // <<< HALLS
  // >>> ROOMS (dining stage library toilets)
  // dining hall: laminate tables, plywood chairs; steel legs are metal and get 'brushed' from the general rule
  set('dining_table', 'laminate');
  set('dining_chair', 'ply');
  set('show_piece tv_remote cleaning_trolley', 'plastic');
  set('paper_football', 'paper');
  set('cleaning_cloth', 'fabric');
  set('yellow_bucket', 'gloss');
  set('mod:dining-sofa', 'leather');
  set('mod:dining', (c, r, m, o) => (brown(c) && !(c.s > 0.8) && r <= 0.65 ? 'ply' : c.h > 90 && c.h < 160 && r >= 0.9 ? null : dark(c) ? 'gloss' : r >= 0.7 ? 'paint' : 'powder'));
  // library: varnished wood, laminate boards, painted steel, woven rugs and cushions
  set('mod:library', (c, r, m, o) => {
    if (c.l < 0.06) return null; // dark gaps and slots
    if (o.tex === 'wood' || (brown(c) && c.s < 0.8 && r < 0.75)) return 'ply';
    if (r >= 0.9 || (c.h < 8 && c.s > 0.7 && r <= 0.4)) return 'fabric'; // rugs, cushions, the red cloth book
    if (c.h > 60 && c.h < 140 && r === 0.8) return null; // leaves
    if (c.h >= 15 && c.h < 25 && c.s > 0.6 && r === 0.8) return null; // flower pots
    if (r === 0.8) return 'paper'; // magazine covers
    if (dark(c)) return 'powder';
    if (r === 0.85 && c.l > 0.7) return 'paint'; // partition, shaft lining
    return c.l > 0.72 ? (brown(c) ? 'ply' : 'laminate') : 'laminate';
  });
  set('lib_beanbag', 'cloth');
  set('lib_pillow', 'fabric');
  set('lib_paper', 'paper');
  set('lib_trolley', 'powder');
  // amphitheatre and lecture room
  set('mod:stage', (c, r, m, o) => {
    if (white(c) && r >= 0.7) return null; // screens, boards stay clean
    if (c.s > 0.6 && c.l > 0.45 && r <= 0.4) return null; // gold trim
    if (r >= 0.9) return dark(c) || c.h > 190 ? 'fabric' : 'cloth'; // carpet and seats; costumes, red cloth
    if (brown(c) || (c.h >= 15 && c.h <= 30 && c.s > 0.5 && r >= 0.45 && r <= 0.65)) return 'ply';
    if (r >= 0.65 && r < 0.75 && dark(c)) return 'paint';
    if (white(c)) return null;
    return r <= 0.35 ? 'gloss' : 'powder';
  });
  set('st_crown st_flowers st_exam', 'paper');
  set('st_tophat st_bunny', 'cloth');
  set('st_chicken', 'rubber');
  set('st_weight', 'powder');
  set('st_foil st_laser', null);
  // toilets: ceramic, paper and chrome stay smooth; only cabin walls and painted pipes get a pattern
  set('mod:toilets', (c, r) => (r === 0.45 && c.l > 0.85 ? 'powder' : null));
  set('wc_roll wc_towel', 'paper');
  set('wc_mop', 'cloth');
  set('wc_hairdryer wc_sign', 'plastic');
  set('wc_bin', 'powder');
  set('wc_bucket', 'gloss');
  set('wc_duck wc_brush', null);
  // <<< ROOMS
  // >>> OFFICES (offices furniture smallthings fun keyfob build-*)
  // c from look() is one object per colour, so a list of colours can be asked for exactly
  const oneOf = (list) => { const s = new Set(list.split(' ').map(look)); return (c) => s.has(c); };
  const sheet = oneOf('#fbfaf5 #f6f4ee #f6f6f2 #e6e3da #f1d9a0 #f0eee6 #f3ead0'), box2 = oneOf('#b98d5b #c49a68 #a97f50 #d8bd8d');
  // offices scenery: wood, paper, cardboard, painted metal and white board; the rest follows the general rules
  set('mod:offices', (c, r, m, o) => (o.tex === 'wood' ? (c.l > 0.7 ? 'ply' : 'wood') : sheet(c) ? 'paper' : box2(c) ? 'card' : white(c) ? 'laminate' : c.s < 0.15 && !dark(c) ? 'powder' : undefined));
  set('mod:offices-steel', 'powder');
  set('mod:offices-cabinet', (c, r, m, o) => (sheet(c) ? 'paper' : c.s > 0.25 && c.l > 0.45 && c.h > 20 && c.h < 50 && !oneOf('#a8987c #c2b49a #b7ad97 #e0d9c8')(c) ? 'card' : dark(c) ? 'plastic' : 'powder'));
  set('mod:offices-pot', (c) => (oneOf('#3b2a1c')(c) ? 'grit' : oneOf('#b5623c')(c) ? 'paint' : 'gloss'));
  set('mod:offices-plain', null);
  set('mod:offices-rug', 'cloth');
  set('mod:offices-wall', (c, r, m, o) => (o.tex === 'wood' ? 'wood' : oneOf('#7a4a28 #1d1a19')(c) ? 'powder' : 'paint'));
  set('mod:fun', (c, r, m, o) => (o.tex === 'speckle' ? 'grit' : dark(c) && r >= 0.7 ? 'rubber' : undefined));
  set('mod:fun-gadget', (c, r) => (r >= 0.7 || oneOf('#e2442f')(c) ? 'rubber' : undefined));
  // things of the offices
  set('of_sheet of_page of_letter', (c, r, m, o) => (o.tex === 'wood' ? undefined : 'paper'));
  set('of_cup', 'gloss');
  set('of_beanbag', 'cloth');
  set('of_swivel', (c, r) => (r >= 0.9 ? 'fabric' : 'plastic'));
  set('of_driver of_helmet of_paint of_key', (c, r, m, o) => (o.slot === 'main' ? 'gloss' : undefined));
  set('of_roller', (c, r, m, o) => (o.slot === 'main' ? 'cloth' : undefined));
  set('of_tube', (c) => (white(c) ? null : undefined));
  // furniture
  set('school_desk dining_table', (c, r, m, o) => (o.slot === 'main' ? 'laminate' : o.slot === 'edge' ? 'ply' : undefined));
  set('school_chair', (c, r, m, o) => (o.tex === 'wood' ? 'ply' : undefined)); // moulded plywood shells, no board joints
  set('armchair sofa2', (c, r, m, o) => (o.slot === 'legs' ? 'gloss' : 'fabric'));
  set('cupboard', 'laminate');
  // small things
  set('textbook notebook book', (c, r) => (r === 0.5 ? 'gloss' : 'paper'));
  set('folder', (c, r) => (r >= 0.9 ? 'paper' : 'plastic'));
  set('paper_plane fn_plane sandwich_paper chalk fn_domino', 'paper');
  set('pencil_case school_bag cap', (c, r) => (r >= 0.8 ? 'fabric' : 'plastic'));
  set('umbrella2 umbrella2_open', (c, r) => (r >= 0.8 ? 'cloth' : undefined));
  set('eraser_sponge', (c, r, m, o) => (o.tex === 'speckle' ? 'rubber' : 'cloth'));
  // food: skin stays smooth or finely speckled, bread is porous, never plastic
  set('apple apple_core', (c, r) => (r > 0.5 && c.l > 0.6 ? 'paper' : null));
  set('banana banana_peel', (c) => (c.l < 0.35 ? null : 'paper'));
  set('sandwich', (c, r) => (r >= 0.85 ? 'rubber' : null));
  set('mug', (c) => (c.l < 0.3 ? null : 'gloss'));
  set('ball_small fn_ball fn_cushion', 'rubber');
  set('fn_balloon', null);
  set('plant_pot plant_loose', (c, r) => (r >= 0.95 ? 'grit' : r === 0.75 ? 'paint' : null));
  set('key_fob', (c) => (brown(c) ? 'plastic' : undefined));
  // <<< OFFICES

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
