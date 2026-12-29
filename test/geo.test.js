import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../js/model.js'; import { area, simple, commonArea, rectPoly, inPoly, dist } from '../js/geometry.js';
import { toMetres, planFromMap, parseCoord, parseCorners, toMerc, fromMerc, mapProblem, toPlan, fromPlan } from '../js/geo.js';
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);
const L = [[0, 0], [20, 0], [20, 5], [8, 5], [8, 30], [0, 30]], trap = [[0, 0], [20, 0], [16, 30], [2, 30]];

test('контур: площа перетину, самоперетин, точка всередині', () => {
  near(commonArea(L, rectPoly(4, 0, 10, 10)), 10 * 5 + 4 * 5); near(commonArea(L, rectPoly(10, 6, 5, 5)), 0);
  assert.ok(simple(L) && simple(trap)); assert.ok(!simple([[0, 0], [10, 10], [10, 0], [0, 10]])); assert.ok(!simple([[0, 0], [5, 0], [2, 0]]));
  assert.ok(inPoly([4, 20], L) && !inPoly([12, 20], L) && inPoly([20, 2], L));
});
test('покос рахується лише всередині контуру', () => {
  const p = M.createProject({}); p.plot.base = 'lawn'; M.setOutline(p, trap); near(M.surfaces(p).total, area(trap), 1e-3); near(area(trap), 510);
  M.addObject(p, 'bed', { x: 5, y: 5, w: 2, h: 5 }); near(M.surfaces(p).total, 500, 1e-3);
  M.addObject(p, 'cover', { x: -5, y: -5, w: 50, h: 50 }, 'Газон'); near(M.surfaces(p).total, 500, 1e-3);
  const q = M.createProject({}); q.plot.base = 'lawn'; M.setOutline(q, L); M.addObject(q, 'building', { x: 4, y: 0, w: 10, h: 10 }); near(M.surfaces(q).total, area(L) - 70, 1e-3);
});
test("об'єкт за косою межею дає попередження", () => {
  const p = M.createProject({}); M.setOutline(p, trap); const out = () => M.warnings(p).filter(w => /за межі/.test(w.text)).length;
  M.addObject(p, 'bed', { x: 5, y: 5, w: 2, h: 5 }); assert.equal(out(), 0);
  M.addObject(p, 'bed', { x: 17, y: 25, w: 2, h: 4 }); assert.equal(out(), 1); // у рамці 20 × 30, але поза ділянкою
  M.addPipe(p, [[1, 1], [10, 10]]); assert.equal(out(), 1); M.addPipe(p, [[1, 1], [0.2, 29]]); assert.equal(out(), 2);
});
test("зсув кута за край рамки зберігає місце об'єктів відносно ділянки", () => {
  const p = M.createProject({ w: 20, h: 30 }), b = M.addObject(p, 'bed', { x: 5, y: 5, w: 2, h: 5 }), pipe = M.addPipe(p, [[1, 1], [2, 2]]);
  const d = M.setOutline(p, [[-3, -1], [20, 0], [20, 30], [0, 30]]);
  assert.deepEqual([d.x, d.y, b.x, b.y, p.plot.w, p.plot.h], [-3, -1, 8, 6, 23, 31]); assert.deepEqual(pipe.points[0], [4, 2]);
  assert.deepEqual(M.parseProject(JSON.stringify(p)).plot, p.plot);
  p.plot.outline = [[0, 0], [10, 10], [10, 0], [0, 10]]; assert.throws(() => M.parseProject(JSON.stringify(p)), /контур/);
});
test('довжина сторони', () => { const s = M.setSide(trap, 1, 15); near(dist(s[1], s[2]), 15, 1e-9); assert.deepEqual(s[0], trap[0]); });
test('мапа: метри, поворот, північ', () => {
  // 1° широти на 49° ≈ 111 208 м, 1° довготи ≈ 73 172 м (WGS84)
  const [, a, b] = toMetres([[49, 24], [49.001, 24], [49, 24.001]]); near(a[1], -111.21, .05); near(b[0], 73.17, .05);
  const t = 20 * Math.PI / 180, kx = 73172, ky = 111208, turned = trap.map(([x, y]) => [49 - (x * Math.sin(t) + y * Math.cos(t)) / ky, 24 + (x * Math.cos(t) - y * Math.sin(t)) / kx]);
  const r = planFromMap(turned); near(area(r.outline), 510, 1); r.outline.forEach((q, i) => near(dist(q, r.outline[(i + 1) % 4]), dist(trap[i], trap[(i + 1) % 4]), .05));
  const bearing = Math.min(r.north, 360 - r.north); assert.ok(bearing > 10 && bearing < 30, r.north); assert.equal(mapProblem(turned), '');
  // стрілка: сторона, що на мапі йде на північ, на плані має кут north
  const sq = planFromMap([[49, 24], [49 + 40 / ky, 24], [49 + 40 / ky, 24 + 10 / kx], [49, 24 + 10 / kx]]); assert.equal(sq.north, 0);
  const g = [49.84, 24.03], h = fromMerc(toMerc(g)); near(g[0], h[0], 1e-9); near(g[1], h[1], 1e-9);
});
test('стрілка півночі показує справжню північ', () => {
  const pts = [[49, 24], [49.0002, 24.0001], [49.00015, 24.0004], [48.99995, 24.0003]], r = planFromMap(pts), m = toMetres(pts);
  const ang = (a, b) => Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180 / Math.PI; // за годинниковою від верху
  near(((ang(r.outline[0], r.outline[1]) - ang(m[0], m[1]) - r.north) % 360 + 540) % 360 - 180, 0, .2);
});
test('координати й посилання Google Maps', () => {
  assert.deepEqual(parseCoord('49.84195, 24.03156'), [49.84195, 24.03156]); assert.deepEqual(parseCoord('(49.8, 24.1)'), [49.8, 24.1]); assert.deepEqual(parseCoord('49,8419; 24,0315'), [49.8419, 24.0315]);
  assert.deepEqual(parseCoord('https://www.google.com/maps/@49.8419,24.0315,19z'), [49.8419, 24.0315]); assert.deepEqual(parseCoord('https://www.google.com/maps/place/X/@49.1,24.1,17z/data=!3d49.8419!4d24.0315'), [49.8419, 24.0315]);
  assert.equal(parseCoord('Львів'), null); assert.equal(parseCoord('149.1, 24'), null); assert.match(parseCorners('49.1, 24.1\nабв\n1,2').error, /Рядок 2/); assert.equal(parseCorners('49.1, 24.1\n49.2, 24.1\n\n49.2, 24.2').pts.length, 3);
});
test("прив'язка знімка: кути мапи збігаються з кутами плану, зокрема після зсуву", () => {
  const pts = [[49, 24], [49.0002, 24.0001], [49.00015, 24.0004], [48.99995, 24.0003]], { outline, geo } = planFromMap(pts), p = M.createProject({});
  const same = () => pts.forEach((q, i) => { assert.ok(dist(toPlan(p.plot.geo, q), p.plot.outline[i]) < .02); const b = fromPlan(p.plot.geo, p.plot.outline[i]); near(b[0], q[0], 3e-7); near(b[1], q[1], 3e-7); });
  M.setOutline(p, outline); p.plot.geo = geo; same();
  const l = p.plot.outline.map(q => [...q]); l.push([-5, p.plot.h + 3]); M.setOutline(p, l); same();
  assert.deepEqual(M.parseProject(JSON.stringify(p)).plot.geo, p.plot.geo);
});
