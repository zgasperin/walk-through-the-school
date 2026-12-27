/* Collision shapes, weights and fixed types of the objects taken over from the fab lab. */
(function () {
  const SC = window.SC;
  const FIXED = new Set(['lab_bench', 'desk', 'workbench', 'kallax', 'wall_shelf', 'corner_shelf', 'tall_cabinet', 'cabinet', 'printer_tower', 'electrical_cabinet',
    'server_rack', 'radiator', 'pegboard', 'hex_pegboard', 'letters', 'cable_trunking', 'cable_board', 'cable_duct_v', 'extraction_duct', 'platform_step', 'light_switch',
    'wall_socket', 'emergency_button', 'lift_table', 'lockers', 'high_cabinet', 'coat_rack', 'drawer_tower', 'office_desk', 'floor_strip', 'striped_rug', 'projector', 'smoke_detector', 'scrap_pile', 'recycling_bin', 'mop_bucket']);
  const MASS = { futon_chair: 16, office_chair: 10, side_table: 12, electric_motor: 9, flange_box: 7, soil_sack: 9, foam_block: 0.6, hose_tub: 5, monitor_arm: 9, plc_board: 5, leaning_screen: 4, leaning_plank: 4, air_conditioner: 11, blue_poster: 0.3, lattice_lamp: 0.4, umbrella: 0.5, drink_can: 0.05, paper_ball: 0.05, card_piece: 0.15, offcut: 0.2, plastic_bag: 0.05, paper_cup: 0.05, chair: 5, chair_stack: 14, swivel_chair: 9, stool: 4, flip_table: 24, whiteboard_stand: 14, coat_stand: 5, step_ladder: 4, glovebox: 26, lpkf_s63: 34, lpkf_e33: 12, xtool_p2s: 36,
    filter_unit: 24, printer_large: 22, printer_enclosed: 14, printer_open: 6, printer_mini: 5, plush_yellow: 0.3, foam_panel: 1, paper_roll: 5, panel_leaning: 8, metal_poles: 5, mdf_box: 5, vacuum: 7, trash_bin: 3,
    backpack: 4, coat_hook_tree: 1.5, sign: 0.3, papers: 0.2, plywood_sheet: 0.8, trophy_row: 2, shelf_robots: 4, air_purifier: 6, vise: 9, fire_extinguisher: 9 };
  const ROUND = new Set(['bottle', 'black_pipe', 'paper_roll', 'copper_spool', 'cup', 'stool', 'speaker_cone', 'drink_can', 'paper_cup']);
  // Boxes [w, h, d, x, yBottom, z] in the object's own space
  function shapesOf(it) {
    const { w, h, d } = it.size, p = it.props || {};
    const legs = (top) => [[0.05, top, d * 0.8, -(w / 2 - 0.035), 0, 0], [0.05, top, d * 0.8, w / 2 - 0.035, 0, 0]];
    switch (it.type) {
      case 'lab_bench': {
        const con = p.console !== false, top = con ? h - 0.3 : h;
        return [[w, 0.04, d, 0, top - 0.04, 0], ...legs(top - 0.04)].concat(con ? [[w, 0.3, 0.28, 0, top, -d / 2 + 0.14]] : []);
      }
      case 'desk': case 'workbench': case 'office_desk': return [[w, 0.04, d, 0, h - 0.04, 0], ...legs(h - 0.04)];
      case 'flip_table':
        if ((+p.tilt || 0) > 45) return [[w, h, d * 0.5, 0, 0, 0]];
        return [[w, 0.035, d, 0, h - 0.035, 0], [0.07, h - 0.035, d * 0.9, -(w / 2 - 0.16), 0, 0], [0.07, h - 0.035, d * 0.9, w / 2 - 0.16, 0, 0]];
      case 'kallax': case 'high_cabinet': { // boards and filled cells, so that things can lie inside
        const hc = it.type === 'high_cabinet', C1 = hc ? 1 : Math.max(1, p.cols | 0 || 1), R = Math.max(1, p.rows | 0 || 1), O = hc ? 0.018 : 0.038, I = 0.015, cw = (w - 2 * O - (C1 - 1) * I) / C1, ch = (h - 2 * O - (R - 1) * I) / R;
        const out = [[O, h, d, -(w - O) / 2, 0, 0], [O, h, d, (w - O) / 2, 0, 0], [w, h, 0.01, 0, 0, -d / 2 + 0.005]];
        if (hc) return out.concat([[w, h * 0.32, d, 0, 0, 0], [w, 0.018, d, 0, h * 0.5, 0], [w, h * 0.315, d, 0, h * 0.685, 0]]);
        for (let r = 0; r <= R; r++) out.push([w - 2 * O, r === 0 || r === R ? O : I, d, 0, r === 0 ? 0 : r === R ? h - O : O + r * ch + (r - 1) * I, 0]);
        for (let c = 1; c < C1; c++) out.push([I, h - 2 * O, d, -w / 2 + O + c * cw + (c - 0.5) * I, O, 0]);
        for (let r = 0; r < R; r++) for (let c = 0; c < C1; c++) if ((p.bins || [])[r * C1 + c]) out.push([cw, ch, d - 0.02, -w / 2 + O + c * (cw + I) + cw / 2, h - O - r * (ch + I) - ch, 0]);
        return out;
      }
      case 'printer_open': return [[0.3, 0.082, 0.34, -0.02, 0, 0.01], [0.33, h - 0.082, 0.07, -0.02, 0.082, -0.055]]; // base and portal; screen and waste box stick out without collision
      case 'printer_mini': return [[0.16, 0.082, 0.28, -0.01, 0, 0.015], [0.17, 0.17, 0.05, 0.055, 0, -0.133], [0.1, h - 0.082, 0.05, 0.09, 0.082, -0.07]]; // base with plate, spool, upright; the arm and head are not solid
      case 'monitor_arm': return [[w, h * 0.58, d * 0.35, 0, h * 0.42, d * 0.25], [0.1, h * 0.6, 0.1, 0, 0, -d * 0.25]];
      case 'coat_rack': return [[w, 0.04, d, 0, h - 0.045, 0], [w, 0.03, d, 0, 0.125, 0], [0.03, h, d, -w / 2 + 0.015, 0, 0], [0.03, h, d, w / 2 - 0.015, 0, 0], [w * 0.8, h * 0.4, d * 0.5, 0, h * 0.45, 0]];
      case 'futon_chair': return [[w, h * 0.48, d * 0.95, 0, 0, 0.02], [w, h * 0.5, 0.24, 0, h * 0.48, -d / 2 + 0.14]];
      case 'office_chair': return [[w * 0.85, h * 0.42, d * 0.8, 0, 0, 0], [w * 0.75, h * 0.56, 0.1, 0, h * 0.42, -d / 2 + 0.08]];
      case 'side_table': return [[w, 0.024, d, 0, h - 0.024, 0], [0.1, h - 0.024, 0.1, 0, 0, -d * 0.2], [w * 0.85, 0.02, d * 0.85, 0, 0, 0]];
      case 'chair': case 'swivel_chair': return [[w * 0.88, h * 0.55, d * 0.86, 0, 0, 0.02], [w * 0.84, h * 0.45, 0.07, 0, h * 0.55, -d / 2 + 0.06]];
      case 'chair_stack': return [[w * 0.9, h * 0.62, d * 0.88, 0, 0, 0.02], [w * 0.85, h * 0.38, 0.14, 0, h * 0.62, -d / 2 + 0.1]];
      case 'whiteboard_stand': return [[w, h * 0.62, 0.05, 0, h * 0.38, 0], [0.05, h * 0.38, d, -(w / 2 - 0.03), 0, 0], [0.05, h * 0.38, d, w / 2 - 0.03, 0, 0]];
      case 'coat_stand': return [[w, 0.05, d, 0, 0, 0], [0.12, h - 0.05, 0.12, 0, 0.05, 0]];
      case 'corner_shelf': {
        const s = p.side === 'left' ? -1 : 1, k = +p.depth || 0.25;
        return [[w, h, k, 0, 0, -d / 2 + k / 2], [k, h, d, s * (w / 2 - k / 2), 0, 0]];
      }
      case 'trash_bin': { // open at the top, so things can land in it
        const t = 0.02, H = h * 0.86;
        return [[w, h * 0.5, d, 0, 0, 0], [w, H, t, 0, 0, d / 2 - t / 2], [w, H, t, 0, 0, -d / 2 + t / 2], [t, H, d, w / 2 - t / 2, 0, 0], [t, H, d, -w / 2 + t / 2, 0, 0]];
      }
      case 'recycling_bin': { const t = 0.03; return [[w, h * 0.3, d, 0, 0, 0], [w, h, t, 0, 0, d / 2 - t / 2], [w, h, t, 0, 0, -d / 2 + t / 2], [t, h, d, w / 2 - t / 2, 0, 0], [t, h, d, -w / 2 + t / 2, 0, 0]]; }
      case 'scrap_pile': return [[w * 0.8, h * 0.5, d * 0.8, 0, 0, 0]];
      case 'cable_board': return [[w, h * 0.7, 0.03, 0, h * 0.3, -d / 2 + 0.015]];
      default: return [[w, h, d, 0, 0, 0]];
    }
  }
  SC.defaultShapes = shapesOf; SC.roundTypes = ROUND;
  FIXED.forEach((t) => SC.type(t, { fixed: true })); Object.keys(MASS).forEach((t) => SC.type(t, { mass: MASS[t] }));
})();
