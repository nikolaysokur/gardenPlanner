import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../js/model.js'; import { CROPS, SOURCES, TYPES } from '../js/catalog.js';
const mk = () => { const p = M.createProject({ w: 50, h: 100, year: 2027 }); const g = M.addObject(p, 'greenhouse', { x: 2, y: 3, w: 4, h: 12 }); const b = M.addObject(p, 'bed', { x: 3, y: 4, w: 1, h: 4 }); return { p, g, b }; };

test('приклад без попереджень', () => {
  const p = M.sampleProject(); const b = p.objects.find(o => o.name === 'Картопля'); assert.deepEqual([M.layoutOf(p, M.wholeSection(p, b)).plants, +(b.w * b.h).toFixed(1)], [72, 18.7]); // числа зі зразка
  assert.deepEqual(M.warnings(p), []);
});
test('теплиця переміщується разом із грядкою', () => {
  const { p, g, b } = mk(); assert.equal(b.parentId, g.id);
  M.setRect(p, g, { x: 10, y: 20, w: 4, h: 12 }); const r = M.absRect(p, b); assert.deepEqual([r.x, r.y], [11, 21]);
});
test('зміна лівої стіни теплиці не зсуває грядку', () => {
  const { p, g, b } = mk(); M.setRect(p, g, { x: 1, y: 3, w: 5, h: 12 }); assert.equal(M.absRect(p, b).x, 3);
});
test('грядка, винесена з теплиці, стає самостійною', () => {
  const { p, b } = mk(); M.setRect(p, b, { x: 20, y: 20, w: 1, h: 4 }); M.reparent(p, b);
  assert.equal(b.parentId, null); assert.deepEqual([b.x, b.y], [20, 20]);
});
test('поділ і зміна розміру грядки: секції без щілин і накладань', () => {
  const { p, b } = mk(); const s = M.addSection(p, b), n = M.splitSection(p, s);
  assert.equal(M.freeSlot(p, b), null); assert.equal(M.addSection(p, b), null);
  M.setRect(p, b, { ...M.absRect(p, b), h: 3.333 });
  assert.equal(+(s.y + s.h).toFixed(3), n.y); assert.equal(+(n.y + n.h).toFixed(3), 3.333);
});
test('чотири повороти теплиці повертають усе на місце, кількість стала', () => {
  const { p, g, b } = mk(); const s = M.addSection(p, b, 'pepper', { x: 0, y: 0, w: 1, h: 2.5 }); const was = JSON.stringify(p), n = M.layoutOf(p, s).holes;
  for (let i = 0; i < 4; i++) { M.rotate90(p, g); assert.equal(M.layoutOf(p, s).holes, n); assert.ok(b.x >= 0 && b.x + b.w <= g.w); }
  assert.equal(JSON.stringify(p), was);
});
test('сезони: грядки спільні, секції окремі', () => {
  const { p, b } = mk(); M.addSection(p, b); const first = p.activeSeasonId; const copy = M.addSeason(p, 2028, first);
  assert.equal(M.sectionsOf(p, b.id).length, 1); p.sections.find(s => s.seasonId === copy.id).cropId = 'onion';
  assert.equal(M.sectionsOf(p, b.id, first)[0].cropId, 'tomato'); M.addSeason(p, 2029); assert.equal(M.stats(p).plants, 0);
});
test('видалення теплиці прибирає вміст, копія має власні id', () => {
  const { p, g, b } = mk(); M.addSection(p, b); M.duplicate(p, g);
  assert.equal(p.objects.length, 4); assert.equal(p.sections.length, 2); M.parseProject(JSON.stringify(p));
  M.removeItem(p, g.id); assert.equal(p.objects.length, 2); assert.equal(p.sections.length, 1);
});
test('попередження: межа, стіна, накладання', () => {
  const { p } = mk(); M.addObject(p, 'bed', { x: 5, y: 10, w: 3, h: 1 }); M.addObject(p, 'bed', { x: 49, y: 5, w: 3, h: 1 }); M.addObject(p, 'bed', { x: 49, y: 5.5, w: 1, h: 1 });
  const t = M.warnings(p).map(w => w.text).join('\n'); assert.match(t, /стіну/); assert.match(t, /межі ділянки/); assert.match(t, /накладається/);
});
test('JSON: туди й назад без змін', () => { const p = M.sampleProject(); assert.deepEqual(M.parseProject(JSON.stringify(p)), p); });
test('пошкоджені файли відхиляються', () => {
  const bad = f => { const p = M.sampleProject(); f(p); assert.throws(() => M.parseProject(JSON.stringify(p)), Error); };
  assert.throws(() => M.parseProject('{'), /JSON/); assert.throws(() => M.parseProject('{}'), /планувальника/);
  bad(p => p.schemaVersion = 9); bad(p => p.sections[0].rowSpacing = 0); bad(p => p.sections[0].bedId = 'x'); bad(p => p.objects[1].id = p.objects[0].id);
  bad(p => p.objects[0].parentId = p.objects[0].id); bad(p => p.objects[0].id = '"><img>'); bad(p => p.seasons = []); bad(p => p.objects[0].w = null);
});
test('каталог: кожна культура має джерело', () => { for (const c of CROPS) if (c.id !== 'custom') assert.ok(SOURCES[c.src] || c.flower && /умовна/.test(c.note), c.id); });

const v1 = { app: 'garden-planner', schemaVersion: 1, id: 'p1', name: 'Старий', plot: { w: 10, h: 10 }, seasons: [{ id: 's', year: 2027, name: '2027' }], activeSeasonId: 's',
  objects: [{ id: 'b', type: 'bed', parentId: null, name: 'Г', x: 1, y: 1, w: 4, h: 1 }],
  sections: [{ id: 'q', bedId: 'b', seasonId: 's', x: 0, y: 0, w: 4, h: 1, cropId: 'pepper', customName: '', variety: '', rowSpacing: .5, holeSpacing: .5, margin: .25, color: '#e8792b', plantsPerHole: 2, direction: 0, centered: false, offsetRow: 0, offsetHole: 0 }] };
test('план першої версії відкривається з тими самими 16/32', () => {
  const p = M.parseProject(JSON.stringify(v1)); assert.equal(p.schemaVersion, 2); assert.deepEqual(p.sections[0].margins, [.25, .25, .25, .25]);
  const l = M.layoutOf(p, p.sections[0]); assert.deepEqual([l.holes, l.plants], [16, 32]); assert.deepEqual(M.parseProject(JSON.stringify(p)), p);
});
test('відступи з чотирьох боків діють окремо і повертаються з грядкою', () => {
  const p = M.parseProject(v1), s = p.sections[0], pts = () => { const l = M.layoutOf(p, s); return l.rows.flatMap(r => [[r.x, r.y], [r.x + l.dx * l.step * (r.n - 1), r.y + l.dy * l.step * (r.n - 1)]]); };
  s.margins = [.1, 1, .4, .5]; let q = pts();
  assert.ok(q.every(([x, y]) => x >= .5 - 1e-6 && x <= 3 + 1e-6 && y >= .1 - 1e-6 && y <= .6 + 1e-6)); const n = M.layoutOf(p, s).holes; assert.equal(n, 12);
  M.rotate90(p, p.objects[0]); assert.deepEqual(s.margins, [.5, .1, 1, .4]); assert.equal(M.layoutOf(p, s).holes, n);
});
test('покос: нічого не рахується двічі, доріжки окремо', () => {
  const p = M.createProject({ w: 20, h: 10 }); p.plot.base = 'lawn'; assert.equal(M.surfaces(p).total, 200);
  M.addObject(p, 'cover', { x: 0, y: 0, w: 10, h: 5 }); M.addObject(p, 'cover', { x: 5, y: 0, w: 10, h: 5 }); assert.equal(M.surfaces(p).total, 200);
  const path = M.addObject(p, 'path', { x: 0, y: 4, w: 20, h: 1 }); let s = M.surfaces(p); assert.deepEqual([s.path, s.lawn], [20, 180]);
  path.material = 'gravel'; s = M.surfaces(p); assert.deepEqual([s.path, s.lawn], [0, 180]);
  M.addObject(p, 'building', { x: 1, y: 6, w: 4, h: 3 }); M.addObject(p, 'bed', { x: 18, y: 6, w: 4, h: 1 }); assert.equal(M.surfaces(p).lawn, 166);
  M.addObject(p, 'tank', { x: 14, y: 7, w: 1, h: 1.2 }); assert.ok(Math.abs(M.surfaces(p).lawn - 164.8) < 1e-9); p.objects.pop();
  M.addObject(p, 'tank', { x: 8, y: 7, w: 2, h: 2 }, 'Бочка', { shape: 'round' }); s = M.surfaces(p); assert.ok(Math.abs(s.lawn - (166 - Math.PI)) < 1e-9); assert.ok(Math.abs(s.distance - s.total / .4) < 1e-9);
});
test('усі види об\'єктів зберігаються й копіюються', () => {
  const p = M.createProject(); for (const t of Object.keys(TYPES)) t === 'pipe' ? M.addPipe(p, [[1, 1], [3, 1], [3, 4]]) : M.addObject(p, t, { x: 2, y: 2, w: 3, h: 3 });
  for (const o of [...p.objects]) M.duplicate(p, o); assert.deepEqual(M.parseProject(JSON.stringify(p)), p);
});

test('необроблена земля: окрема площа без грядок, не входить у покос', () => {
  const p = M.createProject({ w: 20, h: 10 }); p.plot.base = 'lawn'; M.addObject(p, 'cover', { x: 0, y: 0, w: 10, h: 10 }, undefined, { material: 'wild' }); M.addObject(p, 'bed', { x: 1, y: 1, w: 2, h: 5 });
  const s = M.surfaces(p); assert.equal(s.wild, 90); assert.equal(s.total, 100); assert.equal(M.parseProject(JSON.stringify(p)).objects[0].material, 'wild');
});

test('засадження площі: кількість, зайняті місця, шаховий порядок, межі', () => {
  const p = M.createProject({ w: 30, h: 30 }), o = { row: 4, step: 3, d: 2, edge: 1 }, a = { x: 0, y: 0, w: 20, h: 10 };
  const s = M.plantSpots(p, a, o).spots; assert.equal(s.length, 7 * 3); assert.deepEqual(s[0], [1, 1]); // 18/3+1 у ряді, 8/4+1 рядів
  assert.equal(M.plantSpots(p, a, { ...o, stagger: true }).spots.length, 7 + 6 + 7);
  M.addObject(p, 'building', { x: 0, y: 0, w: 3, h: 3 }); let r = M.plantSpots(p, a, o); assert.deepEqual([r.spots.length, r.skipped], [20, 1]);
  assert.equal(M.plantSpots(p, { x: 25, y: 0, w: 20, h: 2 }, o).spots.every(q => q[0] <= 29), true); assert.equal(M.plantSpots(p, { x: 0, y: 0, w: 1, h: 1 }, o).spots.length, 0);
  r.spots.forEach(q => M.addPlant(p, { type: 'tree', name: 'Вишня', d: 2 }, q)); assert.equal(M.plantSpots(p, a, o).spots.length, 0); assert.equal(M.warnings(p).length, 0);
});
test('група: рух, копії, вкладене в теплицю не рухається двічі', () => {
  const p = M.createProject({ w: 30, h: 30 }), g = M.addObject(p, 'greenhouse', { x: 1, y: 1, w: 4, h: 6 }), b = M.addObject(p, 'bed', { x: 2, y: 2, w: 1, h: 3 }), t = M.addPlant(p, { type: 'tree', name: 'Слива', d: 2 }, [10, 3]);
  assert.equal(b.parentId, g.id); const ids = M.topIds(p, [g.id, b.id, t.id]); assert.deepEqual(ids, [g.id, t.id]);
  M.moveGroup(p, ids, 1, 2); assert.deepEqual([M.absRect(p, b).x, M.absRect(p, b).y, t.x, t.y], [3, 4, 10, 4]);
  const c = M.duplicateGroup(p, ids); assert.equal(p.objects.length, 6); const A = M.boundsOf(p, ids), B = M.boundsOf(p, c); assert.deepEqual([B.w, B.h, B.x - A.x], [A.w, A.h, A.w + .5]); assert.equal(M.byId(p, c[1]).name, 'Слива');
});
