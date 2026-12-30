/* The building: every room, opening and staircase. Read off the evacuation plans (22.5 px = 1 m) and checked against the
   walk-through photos. All sizes are estimates.
   World: x = east, z = south, y = up, metres. Origin = north-west corner of the dining hall, ground floor level.
   Levels: B basement, G ground floor, F first floor. */
(function () {
  const SC = (window.SC = window.SC || {});
  const LEVEL = (SC.LEVEL = { B: -3.3, G: 0, F: 3.6 });
  const rooms = [], byId = {}, cuts = [], stairs = [], platforms = [];
  // The basement is closed (in development): not built, not loaded, barriers in js/mod/barrier.js.
  // To open it again set true, move school-removed/basement/basement.js back to js/mod/ and add its script line to index.html.
  const BASEMENT = false;

  // room: a rectangle with its own floor, walls and ceiling.
  // o: h height | floor vinyl marble wood tile gym concrete | wall style, sides {n,s,e,w: style} | ceil wood white tile gymroof none
  //    win 'n','se'.. outside windows on those sides | noFloor | holes [[x0,z0,x1,z1]] | custom (a module builds it) | lamps [nx,nz] | dark
  function room(id, name, x0, z0, x1, z1, o) {
    o = o || {};
    const L = id[0], r = Object.assign({ id, name, L, y: LEVEL[L], x0, z0, x1, z1, h: L === 'B' ? 2.6 : 3, floor: 'vinyl', wall: 'plain', ceil: 'white', sides: {}, holes: [], kind: 'room' }, o);
    r.w = x1 - x0; r.d = z1 - z0;
    rooms.push(r); byId[id] = r;
    return r;
  }
  // cut: a box taken out of every wall it touches. y0, y1 are heights above the floor of level L.
  // kind: gap (nothing), glass (pane), door (see door()), rail (railing 1.1 m high), window (outside window)
  function cut(L, x0, z0, x1, z1, y0, y1, kind, o) {
    const c = Object.assign({ id: 'c' + cuts.length, L, x0, z0, x1, z1, y0: LEVEL[L] + y0, y1: LEVEL[L] + y1, kind }, o);
    cuts.push(c);
    return c;
  }
  // door: x, z = middle of the opening; run 'x' = the wall runs east-west, 'z' = north-south; w = clear width.
  // look: white wood glass fire blast mesh wc exit | o: number, label, locked, open, hinge -1|1, into -1|1 (swings to -/+ side), double
  function door(id, x, z, run, w, look, o) {
    const L = id[0], T = 0.32, c = run === 'x' ? cut(L, x - w / 2, z - T, x + w / 2, z + T, 0, (o && o.top) || 2.1, 'door') : cut(L, x - T, z - w / 2, x + T, z + w / 2, 0, (o && o.top) || 2.1, 'door');
    Object.assign(c, { door: true, name: id, run, w, look, x, z, hinge: 1, into: 1, double: w > 1.35 }, o);
    return c;
  }
  const gap = (L, x0, z0, x1, z1, y1) => cut(L, x0, z0, x1, z1, 0, y1 == null ? 3 : y1, 'gap');
  // glass strip above the wall between a room and the corridor
  const transom = (L, x0, z0, x1, z1) => cut(L, x0, z0, x1, z1, 2.2, 2.92, 'glass', { frame: true });
  // stairs: type u (two flights, half landing), straight, spiral
  const stair = (id, o) => { stairs.push(Object.assign({ id }, o)); };

  /* ================================ GROUND FLOOR ================================ */
  const C = { kind: 'corridor', ceil: 'wood', wall: 'orange' };
  room('G-CN', 'North corridor', -3, -3, 26, 0, C);
  room('G-CW', 'West corridor', -3, 0, 0, 28.4, Object.assign({}, C, { sides: { w: 'panel', e: 'stars' } }));
  room('G-CE', 'East corridor', 23, 0, 26, 22.5, C);
  room('G-CS', 'South corridor', 0, 22.5, 26, 25.3, Object.assign({}, C, { sides: { s: 'panel' } }));
  room('G-CSW', 'South-west corridor', -10.4, 26.2, -3, 28.4, Object.assign({}, C, { wall: 'plain' }));
  gap('G', -3.0, -0.2, 0, 0.2); gap('G', 23, -0.2, 26, 0.2); gap('G', -0.2, 22.5, 0.2, 25.3); gap('G', 23, 22.3, 26, 22.7); gap('G', -3.2, 26.2, -2.8, 28.4);

  // Dining hall: two storeys high, open to three corridors below and to the gallery above
  room('G-DIN', 'Dining hall', 0, 0, 23, 11.3, { h: 6.7, kind: 'hall', ceil: 'none', wall: 'plain', floor: 'vinyl', lamps: [5, 3] });
  gap('G', 2.2, -0.2, 11, 0.2, 2.9); gap('G', 11.8, -0.2, 20.8, 0.2, 2.9);
  gap('G', -0.2, 2.2, 0.2, 10.9, 2.9); gap('G', 22.8, 2.2, 23.2, 10.9, 2.9);
  room('G-LIB', 'Library', 0, 11.5, 11.6, 22.5, { ceil: 'tile', kind: 'library', holes: [], lamps: [3, 3] });
  door('G-LIB1', 2.6, 11.4, 'x', 0.95, 'white', { label: 'KNJIŽNICA' });
  [[4.6, 5.7], [6.3, 7.4], [8, 9.1]].forEach(([a, b]) => cut('G', a, 11.1, b, 11.7, 1.05, 2.0, 'glass', { frame: true }));
  room('G-289', 'Lecture room 289', 11.8, 11.5, 23, 22.5, { ceil: 'tile', kind: 'lecture', lamps: [3, 3] });
  door('G-289a', 23, 13, 'z', 1.8, 'wood', { number: '289', into: -1 }); door('G-289b', 17.4, 22.5, 'x', 1.8, 'wood', { number: '289', into: -1 });

  // West side
  const CL = { kind: 'classroom', ceil: 'tile', lamps: [3, 2] };
  room('G-284', 'Classroom 284', -13, 0.2, -3.2, 7.9, Object.assign({}, CL, { win: 'w' })); door('G-284', -3.1, 2.3, 'z', 0.95, 'white', { number: '284', into: -1 }); transom('G', -3.4, 3, -2.8, 7.7);
  room('G-283A', 'Preparation room', -13, 8.1, -3.2, 10.8, { win: 'w', ceil: 'tile', kind: 'office' }); door('G-283A', -3.1, 9.5, 'z', 0.95, 'white', { into: -1 });
  room('G-283', 'Classroom 283', -13, 11, -3.2, 15.3, Object.assign({}, CL, { win: 'w' })); door('G-283', -3.1, 12.2, 'z', 0.95, 'white', { number: '283', into: -1 }); transom('G', -3.4, 12.9, -2.8, 15.1);
  room('G-282', 'Classroom 282', -13, 15.5, -3.2, 22.9, Object.assign({}, CL, { win: 'w' })); door('G-282', -3.1, 17.2, 'z', 0.95, 'white', { number: '282', into: -1 }); transom('G', -3.4, 17.9, -2.8, 22.7);
  room('G-WCW', 'Toilets, south-west', -12.1, 23.1, -9.1, 26, { wall: 'wctile', floor: 'tile', kind: 'wc' }); door('G-WCW', -9.7, 26.1, 'x', 0.9, 'wc', { label: 'WC', into: -1, hinge: -1 }); door('G-WCWw', -8.3, 26.1, 'x', 0.9, 'wc', { label: 'WC', woman: true, locked: true, lockText: "The women's toilet is closed." });
  room('G-279', 'Room 279', -13, 26.2, -10.6, 28.4, { win: 'w', kind: 'store' }); door('G-279', -10.5, 27.3, 'z', 0.9, 'wood', { number: '279', into: -1 });
  room('G-278', 'Classroom 278', -12.8, 28.6, -2.6, 36.5, Object.assign({}, CL, { win: 's' })); door('G-278', -5.2, 28.5, 'x', 0.95, 'white', { number: '278' }); transom('G', -10.2, 28.2, -5.9, 28.8);
  room('G-MIC', 'Link corridor to MIC', -2.4, 28.6, 0.2, 38, { kind: 'corridor', ceil: 'white' }); door('G-MIC', -1.2, 28.5, 'x', 1.7, 'fire', { open: true }); door('G-MICx', -1.1, 38, 'x', 1.7, 'exit');
  room('G-275', 'Classroom 275', 0.6, 25.5, 8.1, 35.3, Object.assign({}, CL, { win: 's', lamps: [2, 3] })); door('G-275', 2.6, 25.4, 'x', 0.95, 'white', { number: '275' }); transom('G', 3.3, 25.1, 7.9, 25.7);
  room('G-275B', 'Store 275', 8.3, 25.5, 10.6, 32.6, { kind: 'store', win: 's' }); door('G-275B', 8.2, 26.6, 'z', 0.85, 'wood', { into: -1 });
  room('G-274', 'Classroom 274', 10.8, 25.5, 19.1, 32.6, Object.assign({}, CL, { win: 's' })); door('G-274', 12.4, 25.4, 'x', 0.95, 'white', { number: '274' }); transom('G', 13.1, 25.1, 18.9, 25.7);
  room('G-274B', 'Star room', 19.3, 25.5, 22.8, 32.4, { kind: 'office', win: 's' }); door('G-274B', 20.7, 25.4, 'x', 0.95, 'star', { label: 'star' });

  // East side: the fab lab (built by its module from the finished 3D lab), offices, 253
  room('G-LAB', 'Fab lab', 26.3, 0.3, 33.3, 7.6, { custom: true, kind: 'lab', h: 3.2, lamps: [3, 3] });
  room('G-LABX', 'Fab lab annex', 33.3, 0.3, 36.5, 7.6, { custom: true, kind: 'lab', h: 3.2, lamps: [1, 3] });
  room('G-LABO', 'Fab lab office', 34.2, 7.96, 39, 15.16, { custom: true, kind: 'lab', h: 2.6, dim: 0.82, lamps: [2, 3] });
  cut('G', 25.7, 2.3, 26.35, 3.4, 0, 2.1, 'gap', { lab: true }); cut('G', 25.7, 3.4, 26.35, 7.4, 2.05, 2.95, 'glass');
  room('G-VZ1', 'Electrical maintenance', 26.2, 7.8, 32.8, 9.3, { kind: 'office', win: 'e' }); door('G-VZ1', 26.1, 8.5, 'z', 0.9, 'wood', { label: 'ELEKTRO VZDRŽEVANJE' });
  room('G-VZ2', 'Maintenance', 26.2, 9.5, 32.8, 11, { kind: 'store', win: 'e' }); door('G-VZ2', 26.1, 10.2, 'z', 0.9, 'wood', { label: 'VZDRŽEVANJE' });
  room('G-VSS', 'Staff room', 26.2, 11.2, 32.7, 14.6, { kind: 'office', win: 'e' }); door('G-VSS', 26.1, 13.9, 'z', 0.9, 'wood', { label: 'ZBORNICA' }); transom('G', 25.8, 11.4, 26.4, 13.2);
  room('G-253', 'Classroom 253', 26.2, 14.8, 32.7, 21.9, Object.assign({}, CL, { win: 'e' })); door('G-253', 26.1, 16.2, 'z', 0.95, 'wood', { number: '253' }); transom('G', 25.8, 16.9, 26.4, 21.7);
  door('G-FE', 24.5, 11.6, 'x', 2.6, 'fire', { open: true, wall: true, L2: 'G' });

  // North side
  room('G-LOB', 'Entrance hall', -6, -12.4, -0.2, -3.2, { floor: 'marble', ceil: 'wood', wall: 'orange', kind: 'lobby', lamps: [2, 3] });
  door('G-LOBd', -1.4, -3.1, 'x', 2.4, 'fire', { open: true });
  room('G-ENT', 'Main entrance', -10, -10, -6.2, -5.6, { floor: 'marble', ceil: 'wood', kind: 'lobby', win: 'ns' });
  door('G-ENTi', -6.1, -7.8, 'z', 2.2, 'glass', { into: -1 }); door('G-ENTo', -10, -7.8, 'z', 2.2, 'exit', { into: -1 });
  room('G-STM', 'Main stairs to the basement', 0, -8.4, 8.6, -3.2, { noFloor: true, h: 3, ceil: 'wood', wall: 'greyhalf', kind: 'stairs' });
  const stmCut = cut('G', -0.35, -8.4, 0.15, -3.2, 0, 3, 'gap'); // opening from the entrance hall to the stairs down
  room('G-N1', 'Porter and archive', 0, -12.2, 7.7, -8.6, { kind: 'office', win: 'n' }); door('G-N1', -0.1, -10.5, 'z', 0.9, 'wood', { into: 1 });

  // management corridor behind the entrance hall
  room('G-MG', 'Management corridor', -5.5, -18.4, -3.7, -12.6, { floor: 'wood', kind: 'corridor' }); door('G-MG', -4.6, -12.5, 'x', 1.6, 'fire', { open: true, into: -1 });
  room('G-MG2', 'Management corridor, north', -3.7, -18.4, 8.3, -16.6, { floor: 'wood', kind: 'corridor' }); gap('G', -3.9, -18.4, -3.5, -16.6);
  room('G-207', 'Office 207', -13.5, -22.5, -8.7, -16, { kind: 'office', win: 'wn' });
  room('G-208', 'Office 208', -8.5, -24, -3.8, -18.6, { kind: 'office', win: 'n' }); door('G-208', -4.8, -18.5, 'x', 0.9, 'wood', { number: '208', into: -1 }); door('G-207', -8.6, -20.5, 'z', 0.9, 'wood', { number: '207', into: -1 });
  room('G-209', 'Office 209', -3.6, -24, 1, -18.6, { kind: 'office', win: 'n' }); door('G-209', -1.8, -18.5, 'x', 0.9, 'wood', { number: '209', into: -1 });
  room('G-210', 'Meeting room', 1.2, -24, 8.3, -18.6, { kind: 'office', win: 'n' }); door('G-210', 4.6, -18.5, 'x', 0.9, 'wood', { into: -1 });

  // East wing (electrical), ground floor
  room('G-EW', 'East wing corridor', 23.3, -5.7, 64.6, -3, { kind: 'corridor', ceil: 'wood', wall: 'brick', lamps: [14, 1] });
  gap('G', 23.3, -3.2, 26, -2.8); door('G-EXN', 24.7, -5.7, 'x', 2.2, 'exit', { into: -1 });
  door('G-FEW', 36.9, -4.35, 'z', 2.5, 'fire', { open: true, wall: true });
  room('G-E1', 'Practical training office', 26.4, -12, 28.9, -5.9, { kind: 'office', win: 'n' }); door('G-E1', 27.4, -5.8, 'x', 0.9, 'wood', { into: -1 });
  room('G-E2', 'Office', 29.1, -12, 33.8, -5.9, { kind: 'office', win: 'n' }); door('G-E2', 32.6, -5.8, 'x', 0.9, 'wood', { into: -1 });
  room('G-E3', 'Store', 34, -12, 36.4, -5.9, { kind: 'store', win: 'n' }); door('G-E3', 35.2, -5.8, 'x', 0.9, 'wood', { into: -1 });
  room('G-WCE', 'Toilets, east wing', 33.3, -2.8, 36.3, 0, { wall: 'wctile', floor: 'tile', kind: 'wc' }); door('G-WCE', 33.9, -2.9, 'x', 0.9, 'wc', { label: 'WC' }); door('G-WCEw', 31.3, -2.9, 'x', 0.9, 'wc', { label: 'WC', woman: true, locked: true, lockText: "The women's toilet is closed." });
  [['240', 37.2], ['241', 47.2], ['242', 57.2]].forEach(([n, x]) => { room('G-' + n, 'Classroom ' + n, x, -13.9, x + 7.3, -5.9, Object.assign({}, CL, { win: 'n' })); door('G-' + n, x + 1.6, -5.8, 'x', 1.45, 'wood', { number: n, into: -1 }); transom('G', x + 2.6, -6.1, x + 7.1, -5.5); });
  [['246', 37.2], ['245', 47.2], ['244', 57.2]].forEach(([n, x]) => { room('G-' + n, 'Electrical lab ' + n, x, -2.8, x + 7.3, 4.7, Object.assign({}, CL, { win: 's', kind: 'elab' })); door('G-' + n, x + 5.7, -2.9, 'x', 1.45, 'wood', { number: n }); transom('G', x + 0.2, -3.2, x + 4.7, -2.6); });
  room('G-LIFT', 'Lift', 64.8, -5.3, 66.6, -3.4, { custom: true, kind: 'lift', h: 2.5 }); cut('G', 64.4, -4.9, 65, -3.8, 0, 2.1, 'gap', { lift: true });

  // South wing (mechanical workshops), ground floor
  room('G-SW', 'South wing corridor', 26, 22.5, 28.6, 70, { kind: 'corridor', ceil: 'wood', wall: 'brick', lamps: [1, 16] });
  gap('G', 25.8, 22.5, 26.2, 25.3); door('G-EXE', 28.6, 23.4, 'z', 1.6, 'exit'); door('G-EXS', 27.3, 70, 'x', 2.2, 'exit');
  room('G-259', 'Workshop 259', 28.8, 24.6, 39, 31.6, { kind: 'workshop', win: 'es', floor: 'concrete', lamps: [3, 2] }); door('G-259', 28.7, 29.9, 'z', 1.45, 'wood', { number: '259' }); transom('G', 28.4, 24.8, 29, 29);
  room('G-259B', 'Tool store', 28.8, 31.8, 36, 34.5, { kind: 'store', floor: 'concrete', win: 'e' }); door('G-259B', 28.7, 33, 'z', 0.95, 'wood', {});
  room('G-WCS', 'Toilets, south wing', 23, 31.5, 25.8, 34.5, { wall: 'wctile', floor: 'tile', kind: 'wc' }); door('G-WCS', 25.9, 32.1, 'z', 0.9, 'wc', { label: 'WC', into: -1 }); door('G-WCSw', 25.9, 30.75, 'z', 0.9, 'wc', { label: 'WC', woman: true, locked: true, lockText: "The women's toilet is closed." });
  const ZS = [34.7, 44, 53.8, 63.2];
  ['269', '268', '267', '266'].forEach((n, i) => { const z = ZS[i]; room('G-' + n, 'Workshop ' + n, 18.5, z, 25.8, z + 6.8, { kind: 'workshop', win: 'w', floor: 'concrete', lamps: [2, 2] }); door('G-' + n, 25.9, z + 1.6, 'z', 1.45, 'wood', { number: n, into: -1 }); transom('G', 25.6, z + 2.6, 26.2, z + 6.6); });
  ['261', '262', '263', '264'].forEach((n, i) => { const z = ZS[i]; room('G-' + n, 'Workshop ' + n, 28.8, z, 36, z + 6.8, { kind: 'workshop', win: 'e', floor: 'concrete', lamps: [2, 2] }); door('G-' + n, 28.7, z + 1.6, 'z', 1.45, 'wood', { number: n }); transom('G', 28.4, z + 2.6, 29, z + 6.6); });

  /* ================================ FIRST FLOOR ================================ */
  room('F-CN', 'North gallery', -3, -3, 26, 0, C);
  room('F-CW', 'West gallery', -3, 0, 0, 28.4, Object.assign({}, C, { sides: { w: 'panel' } }));
  room('F-CE', 'East gallery', 23, 0, 26, 22.5, Object.assign({}, C, { sides: { e: 'panel' } }));
  room('F-CS', 'South corridor, upstairs', 0, 22.5, 26, 25.3, Object.assign({}, C, { sides: { s: 'panel' } }));
  room('F-CSW', 'South-west corridor, upstairs', -10.4, 26.2, -3, 28.4, Object.assign({}, C, { wall: 'plain' }));
  gap('F', -3.0, -0.2, 0, 0.2); gap('F', 23, -0.2, 26, 0.2); gap('F', -0.2, 22.5, 0.2, 25.3); gap('F', 23, 22.3, 26, 22.7); gap('F', -3.2, 26.2, -2.8, 28.4);
  // open to the dining hall
  cut('F', 0.6, -0.2, 11, 0.2, 0, 2.9, 'rail'); cut('F', 12, -0.2, 22.4, 0.2, 0, 2.9, 'rail'); cut('F', -0.2, 0.6, 0.2, 10.8, 0, 2.9, 'rail'); cut('F', 22.8, 0.6, 23.2, 10.8, 0, 2.9, 'rail');
  room('F-CIT', 'Reading room', 0, 11.5, 11.6, 22.5, { kind: 'library', ceil: 'tile', lamps: [3, 3] }); door('F-CIT', 0, 14, 'z', 0.95, 'wood', { label: 'ČITALNICA', T: 0.01 }); // T: thin frame, the two rooms share one wall plane
  cut('F', 1.2, 11.1, 10.6, 11.7, 0.9, 2.8, 'glass', { frame: true });
  room('F-AMF', 'Amphitheatre', 11.8, 11.5, 23, 22.5, { kind: 'amphi', h: 4, ceil: 'tile', lamps: [3, 3] }); door('F-AMF', 20.9, 22.5, 'x', 1.8, 'wood', { into: 1, label: 'AMFITEATER', T: 0.01 }); door('F-AMF2', 23, 13, 'z', 0.95, 'wood', { into: -1, T: 0.01 });
  room('F-313', 'Classroom 313', -1.5, -11.9, 6.3, -3.2, Object.assign({}, CL, { win: 'n' })); door('F-313', 0.4, -3.1, 'x', 0.95, 'white', { number: '313', into: -1 }); transom('F', 1.1, -3.4, 6.1, -2.8);
  room('F-314', 'Classroom 314', 6.5, -11.9, 14.4, -3.2, Object.assign({}, CL, { win: 'n' })); door('F-314', 8.4, -3.1, 'x', 0.95, 'white', { number: '314', into: -1 }); transom('F', 9.1, -3.4, 14.2, -2.8);
  room('F-315', 'Classroom 315', 14.6, -11.9, 22.6, -3.2, Object.assign({}, CL, { win: 'n' })); door('F-315', 21.6, -3.1, 'x', 0.95, 'white', { number: '315', into: -1 }); transom('F', 14.8, -3.4, 20.9, -2.8);
  [['358', 0.2, 7.5], ['357', 7.7, 15.1], ['356', 15.3, 22.9]].forEach(([n, a, b]) => { room('F-' + n, 'Classroom ' + n, -13, a, -3.2, b, Object.assign({}, CL, { win: 'w' })); door('F-' + n, -3.1, a + 1.6, 'z', 0.95, 'white', { number: n, into: -1 }); transom('F', -3.4, a + 2.3, -2.8, b - 0.2); });
  [['330', 0.2, 7.4], ['331', 7.6, 14.8], ['332', 15, 22.2]].forEach(([n, a, b]) => { room('F-' + n, 'Classroom ' + n, 26.2, a, 34, b, Object.assign({}, CL, { win: 'e' })); door('F-' + n, 26.1, b - 1.4, 'z', 0.95, 'white', { number: n }); transom('F', 25.8, a + 0.2, 26.4, b - 2.1); });
  room('F-347', 'Room 347', 19.3, 25.5, 22.8, 32.4, { kind: 'office', win: 's' }); door('F-347', 21.8, 25.4, 'x', 0.95, 'wood', { number: '347' });
  room('F-348', 'Classroom 348', 10.8, 25.5, 19.1, 32.6, Object.assign({}, CL, { win: 's' })); door('F-348', 12.4, 25.4, 'x', 0.95, 'white', { number: '348' }); transom('F', 13.1, 25.1, 18.9, 25.7);
  room('F-350', 'Classroom 350', 0.6, 25.5, 8.1, 35.3, Object.assign({}, CL, { win: 's', lamps: [2, 3] })); door('F-350', 2.6, 25.4, 'x', 0.95, 'white', { number: '350' }); transom('F', 3.3, 25.1, 7.9, 25.7);
  room('F-WCW', 'Toilets, south-west upstairs', -12.1, 23.1, -9.1, 26, { wall: 'wctile', floor: 'tile', kind: 'wc' }); door('F-WCW', -9.7, 26.1, 'x', 0.9, 'wc', { label: 'WC', into: -1, hinge: -1 }); door('F-WCWw', -8.3, 26.1, 'x', 0.9, 'wc', { label: 'WC', woman: true, locked: true, lockText: "The women's toilet is closed." });
  room('F-352', 'Classroom 352', -12.8, 28.6, -2.6, 36.5, Object.assign({}, CL, { win: 's' })); door('F-352', -5.2, 28.5, 'x', 0.95, 'white', { number: '352' }); transom('F', -10.2, 28.2, -5.9, 28.8);
  // administration in the north-west
  room('F-ADM', 'Administration corridor', -6, -16, -3.2, 0, { kind: 'corridor', ceil: 'wood', sides: { w: 'black' }, turnFrom: -3, ceilTo: -3 }); gap('F', -3.3, -3, -2.9, 0); // south of z -3 it is one open place with the north gallery
  room('F-HEAD', 'Head teacher\u2019s office', -11, -4.4, -6.2, 0, { kind: 'office', win: 'w' }); door('F-HEAD', -6.1, -1.05, 'z', 0.95, 'white', { into: -1, label: 'RAVNATELJICA', tone: 'white' });
  room('F-ZBO', 'Teachers\u2019 room', -16, -13, -6.2, -4.6, { kind: 'staff', win: 'wn', lamps: [3, 2] }); door('F-ZBO', -6.1, -8.5, 'z', 1.45, 'wood', { into: -1, label: 'ZBORNICA' });
  // east wing upstairs
  room('F-EW', 'East wing corridor, upstairs', 23.3, -5.7, 64.6, -3, { kind: 'corridor', ceil: 'wood', wall: 'panel', win: 'n', winSpan: [23.6, 26.1], lamps: [14, 1] }); gap('F', 23.3, -3.2, 26, -2.8);
  room('F-316', 'Classroom 316', 26.4, -13.9, 34.4, -5.9, Object.assign({}, CL, { win: 'n' })); door('F-316', 33, -5.8, 'x', 0.95, 'white', { number: '316', into: -1 }); transom('F', 26.6, -6.1, 32.3, -5.5);
  [['317', 37.2], ['319', 47.2], ['321', 57.2]].forEach(([n, x]) => { room('F-' + n, 'Classroom ' + n, x, -13.9, x + 7.3, -5.9, Object.assign({}, CL, { win: 'n' })); door('F-' + n, x + 5.9, -5.8, 'x', 0.95, 'white', { number: n, into: -1 }); transom('F', x + 0.2, -6.1, x + 5.2, -5.5); });
  [['327', 37.2], ['325', 47.2], ['323', 57.2]].forEach(([n, x]) => { room('F-' + n, 'Classroom ' + n, x, -2.8, x + 7.3, 4.7, Object.assign({}, CL, { win: 's' })); door('F-' + n, x + 1.4, -2.9, 'x', 0.95, 'white', { number: n }); transom('F', x + 2.1, -3.2, x + 7.1, -2.6); });
  room('F-WCE', 'Toilets, east wing upstairs', 33.3, -2.8, 36.3, 0, { wall: 'wctile', floor: 'tile', kind: 'wc' }); door('F-WCE', 33.9, -2.9, 'x', 0.9, 'wc', { label: 'WC' }); door('F-WCEw', 31.3, -2.9, 'x', 0.9, 'wc', { label: 'WC', woman: true, locked: true, lockText: "The women's toilet is closed." });
  room('F-LIFT', 'Lift, upstairs', 64.8, -5.3, 66.6, -3.4, { custom: true, kind: 'lift', h: 2.5 }); cut('F', 64.4, -4.9, 65, -3.8, 0, 2.1, 'gap', { lift: true });
  // south wing upstairs with the terrace
  room('F-SW', 'South wing corridor, upstairs', 26, 22.5, 28.6, 61, { kind: 'corridor', ceil: 'wood', wall: 'panel', lamps: [1, 13] }); gap('F', 25.8, 22.5, 26.2, 25.3);
  room('F-333', 'Classroom 333', 28.8, 24.6, 36.6, 31.6, Object.assign({}, CL, { win: 'e' })); door('F-333', 28.7, 30.6, 'z', 0.95, 'white', { number: '333' }); transom('F', 28.4, 24.8, 29, 29.9);
  room('F-WCS', 'Toilets, south wing upstairs', 23, 31.5, 25.8, 34.5, { wall: 'wctile', floor: 'tile', kind: 'wc' }); door('F-WCS', 25.9, 32.1, 'z', 0.9, 'wc', { label: 'WC', into: -1 }); door('F-WCSw', 25.9, 30.75, 'z', 0.9, 'wc', { label: 'WC', woman: true, locked: true, lockText: "The women's toilet is closed." });
  [['345', 0], ['343', 1], ['341', 2]].forEach(([n, i]) => { const z = ZS[i]; room('F-' + n, 'Classroom ' + n, 18.5, z, 25.8, z + 6.8, Object.assign({}, CL, { win: 'w' })); door('F-' + n, 25.9, z + 5.6, 'z', 0.95, 'white', { number: n, into: -1 }); transom('F', 25.6, z + 0.2, 26.2, z + 4.9); });
  [['335', 0], ['337', 1], ['339', 2]].forEach(([n, i]) => { const z = ZS[i]; room('F-' + n, 'Classroom ' + n, 28.8, z, 36, z + 6.8, Object.assign({}, CL, { win: 'e' })); door('F-' + n, 28.7, z + 5.6, 'z', 0.95, 'white', { number: n }); transom('F', 28.4, z + 0.2, 29, z + 4.9); });
  door('F-TER', 27.3, 61, 'x', 2.2, 'exit');

  /* ================================ BASEMENT ================================ */
  const BC = { kind: 'corridor', ceil: 'slats', wall: 'cream' };
  room('B-LOB', 'Locker hall', 8.6, -9, 14, -3, Object.assign({}, BC, { lamps: [2, 2] }));
  room('B-CN', 'Basement corridor, north', 5.4, -3, 26, 0, Object.assign({}, BC, { lamps: [7, 1] })); gap('B', 8.6, -3.2, 14, -2.8, 2.6);
  room('B-CM', 'Basement corridor, middle', 6.8, 0, 9.6, 22.5, Object.assign({}, BC, { lamps: [1, 7] })); gap('B', 6.8, -0.2, 9.6, 0.2, 2.6);
  room('B-CS', 'Basement corridor, south', -3, 22.5, 26, 25.3, Object.assign({}, BC, { lamps: [9, 1] })); gap('B', 6.8, 22.3, 9.6, 22.7, 2.6);
  room('B-STM', 'Foot of the main stairs', 0, -8.4, 8.4, -3.2, { noFloor: true, h: 3.3, ceil: 'none', wall: 'greyhalf', kind: 'stairs' }); cut('B', 8.2, -8.4, 8.8, -3.2, 0, 2.6, 'gap');
  room('B-R1', 'Music and drum room', 9.8, 0.2, 17, 11, { kind: 'store', floor: 'concrete' }); door('B-R1', 13, 0.1, 'x', 1.6, 'steel', {});
  room('B-S1', 'Shelter, north-east', 17.2, 0.2, 25.8, 11, { kind: 'shelter', floor: 'concrete' }); door('B-S1', 20.5, 0.1, 'x', 1.5, 'blast', { open: true, into: -1 });
  room('B-S2', 'Shelter, south-east', 17.2, 11.2, 25.8, 22.3, { kind: 'shelter', floor: 'concrete' }); door('B-S2', 20.5, 22.4, 'x', 1.5, 'mesh', {});
  room('B-S3', 'Shelter, west', -3, 11.2, 6.6, 22.3, { kind: 'shelter', floor: 'concrete' }); door('B-S3', 1.5, 22.4, 'x', 1.5, 'blast', { open: true });
  room('B-S4', 'Boiler room', -3, 0.2, 6.6, 11, { kind: 'boiler', floor: 'concrete' }); door('B-S4', 6.7, 6, 'z', 1, 'wood', { into: -1 });

  /* ================================ STAIRCASES ================================ */
  // Shafts: one room per level without a floor; the stairs fill them. entry = the side you walk in from.
  [['NE', 26.2, -2.8, 30.5, 0, 'w'], ['SE', 23, 25.5, 25.8, 29.9, 'n'], ['SW', -7.4, 23.1, -3.2, 26, 'e']].forEach(([n, x0, z0, x1, z1, e]) => {
    ['B', 'G', 'F'].forEach((L) => {
      room(L + '-ST' + n, 'Stairs ' + n, x0, z0, x1, z1, { noFloor: true, h: L === 'B' ? 3.3 : L === 'G' ? 3.6 : 3, ceil: L === 'F' ? 'white' : 'none', wall: L === 'B' ? 'orangehalf' : L === 'G' ? 'bluehalf' : 'greyhalf', kind: 'stairs', lamps: [1, 1] });
      const H = L === 'B' ? 2.6 : 3;
      if (e === 'w') cut(L, x0 - 0.35, z0, x0 + 0.15, z1, 0, H, 'gap'); if (e === 'e') cut(L, x1 - 0.15, z0, x1 + 0.35, z1, 0, H, 'gap'); if (e === 'n') cut(L, x0, z0 - 0.35, x1, z0 + 0.15, 0, H, 'gap');
    });
    stair(n + '1', { type: 'u', x0, z0, x1, z1, entry: e, y0: LEVEL.B, y1: LEVEL.G }); stair(n + '2', { type: 'u', x0, z0, x1, z1, entry: e, y0: LEVEL.G, y1: LEVEL.F });
  });
  stair('main', { type: 'straight', x0: 0, z0: -8.4, x1: 8.5, z1: -3.2, dir: 'e', y0: LEVEL.G, y1: LEVEL.B, land: [3.3, 4.7] }); // walks down towards the east
  stair('spiral', { type: 'spiral', x: 1.6, z: 16.2, r: 1.05, y0: LEVEL.G, y1: LEVEL.F, a0: 0, turn: 330 });
  byId['F-CIT'].holes.push([0.5, 15.1, 2.7, 17.3]);
  // F-CIT: its south-west corner is slanted off and belongs to the west gallery (js/mod/halls1.js)
  byId['F-CIT'].notch = { to: 'F-CW', has: (x, z) => z - x > 21.6 && z < 22.5 };

  /* ================================ FOR NOW ONLY THE INSIDE ================================
     The outside, the kitchen, the sports rooms and what stood in the classrooms are in the folder school-removed.
     inside: windows are frosted, the doors to the outside are locked, there is no ground, sky or facade. bare: rooms that stay empty. */
  SC.bare = (r) => /^(classroom|elab|workshop)$/.test(r.kind) || r.id === 'G-259B';
  if (!BASEMENT) { // taken out in place, so the arrays stay the same ones
    const strip = (a, drop) => { for (let i = a.length - 1; i >= 0; i--) if (drop(a[i])) a.splice(i, 1); };
    strip(rooms, (r) => { if (r.L !== 'B' && r.id !== 'G-STM') return false; delete byId[r.id]; return true; });
    strip(cuts, (c) => c.L === 'B' || c === stmCut);
    strip(stairs, (s) => s.y0 === LEVEL.B || s.y1 === LEVEL.B);
  }
  SC.plan = { inside: true, town: true, /* the surroundings, js/mod/town.js; false: bright panes and locked doors as before */ basement: BASEMENT, LEVEL, rooms, byId, cuts, stairs, platforms, room, cut, door, gap, stair };
})();
