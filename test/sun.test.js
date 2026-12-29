import test from 'node:test';
import assert from 'node:assert/strict';
import { sunAt, dayLight, sunDir, shadows } from '../js/sun.js';
import { sectionYield, plantYield, harvest, heightOf, sectionHeight, cropInfo } from '../js/cropdb.js';
import * as M from '../js/model.js';
import { CROPS } from '../js/catalog.js';
const KYIV = [50.45, 30.52], near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} ≠ ${b}`);
const plan = () => M.createProject({ name: 'т', w: 20, h: 20, year: 2026 });

test('висота сонця опівдні: 90° − широта + схилення', () => {
  const top = (y, m, d) => Math.max(...Array.from({ length: 720 }, (_, i) => sunAt(...KYIV, new Date(Date.UTC(y, m - 1, d, 0, i * 2))).alt));
  near(top(2026, 6, 21), 62.99, .1); near(top(2026, 12, 21), 16.11, .1); near(top(2026, 3, 20), 39.5, .1);
});
test('схід і захід у Києві: 21 червня 4:46–21:13 (UTC+3), 21 грудня 7:56–15:56 (UTC+2)', () => {
  const at = (m, z) => t => new Date(Date.UTC(2026, m - 1, 21, -z, t)), a = dayLight(...KYIV, at(6, 3)), b = dayLight(...KYIV, at(12, 2));
  near(a.up, 286, 3); near(a.down, 1273, 3); near(b.up, 476, 3); near(b.down, 956, 3);
});
test('зранку сонце на сході, опівдні на півдні, ввечері на заході', () => {
  near(sunAt(...KYIV, new Date(Date.UTC(2026, 2, 20, 4, 6))).az, 90, 3); near(sunAt(...KYIV, new Date(Date.UTC(2026, 2, 20, 10, 5))).az, 180, 2); near(sunAt(...KYIV, new Date(Date.UTC(2026, 2, 20, 16, 0))).az, 270, 3);
  const [x, y] = sunDir(180, 0); near(x, 0, 1e-9); near(y, 1, 1e-9); // південь унизу плану
  const e = sunDir(90, 90); near(e[1], 1, 1e-9); // північ праворуч: схід унизу
});
test('тінь споруди: довжина висота/tg, сонце з півдня кидає її на північ', () => {
  const p = plan(), o = M.addObject(p, 'building', { x: 5, y: 10, w: 4, h: 4 }, 'Дім', { kind: 'house' }); o.height = 3;
  const [s] = shadows(p, { alt: 45, az: 180 }), ys = s.poly.map(q => q[1]); near(Math.min(...ys), 7, 1e-6); near(Math.max(...ys), 14, 1e-6);
  assert.equal(shadows(p, { alt: -5, az: 0 }).length, 0);
});
test('сусіднє дерево лише дає тінь', () => {
  const p = plan(), t = M.addPlant(p, { type: 'tree', name: 'Яблуня', d: 5 }, [-4, 10]);
  const o = M.byId(p, t?.id ?? p.objects.at(-1).id); assert.ok(M.outside(p, o)); assert.equal(M.warnings(p).length, 0); assert.equal(harvest(p).length, 0); assert.equal(shadows(p, { alt: 30, az: 270 }).length, 1);
  o.x += 10; assert.ok(!M.outside(p, o)); assert.equal(harvest(p).length, 1); assert.equal(heightOf(p, o), 4);
});
test('урожай: довідник за площею, свій сорт за рослинами', () => {
  const p = plan(), b = M.addObject(p, 'bed', { x: 1, y: 1, w: 2, h: 6 }), s = M.addSection(p, b); Object.assign(s, { cropId: 'tomato' }, M.defaultsFor('tomato'));
  const y = sectionYield(p, s), i = cropInfo('tomato'); assert.ok(y.lo > 0 && y.hi <= 12 * i.hi + 1e-6);
  p.varieties.push({ crop: 'tomato', name: 'Де Барао', kg: 4, height: 2, row: null, hole: null, note: '' }); s.variety = 'де барао';
  assert.equal(sectionYield(p, s).lo, M.layoutOf(p, s).plants * 4); assert.equal(sectionHeight(p, s), 2);
  s.height = 1.7; b.height = .3; const q = M.parseProject(JSON.stringify({ ...p })); assert.equal(q.varieties[0].kg, 4); assert.equal(q.sections[0].height, 1.7); assert.equal(q.objects[0].height, .3);
  const old = { ...p }; delete old.varieties; assert.deepEqual(M.parseProject(JSON.stringify(old)).varieties, []);
});
test('кожна культура має висоту', () => { for (const c of CROPS) assert.ok(cropInfo(c.id).height > 0, c.id); });
test('закріплене не рухається групою, копія вільна, замок зберігається у файлі', () => {
  const p = plan(), a = M.addPlant(p, { type: 'tree', name: 'Яблуня', d: 3 }, [5, 5]), b = M.addPlant(p, { type: 'tree', name: 'Груша', d: 3 }, [12, 5]); a.lock = true;
  const x = a.x, y = b.x; M.moveGroup(p, [a.id, b.id], 1, 0); assert.equal(a.x, x); assert.equal(b.x, y + 1);
  assert.equal(M.duplicate(p, a).lock, undefined); const q = M.parseProject(JSON.stringify(p)); assert.equal(q.objects[0].lock, true); assert.equal(q.objects[1].lock, undefined);
  const g = M.addObject(p, 'greenhouse', { x: 1, y: 10, w: 6, h: 6 }), d = M.addObject(p, 'bed', { x: 2, y: 11, w: 1, h: 4 }); assert.equal(d.parentId, g.id); d.lock = true; assert.ok(M.pinned(p, g)); g.lock = true; delete d.lock; assert.ok(!M.pinned(p, d));
});
test('підписи: налаштування зберігається, старі файли без нього відкриваються', () => {
  const p = plan(); assert.equal(M.parseProject(JSON.stringify(p)).labels, undefined); p.labels = { hide: true, alpha: .4 }; assert.deepEqual(M.parseProject(JSON.stringify(p)).labels, { hide: true, alpha: .4 });
});
test('сорти по лунках: підсумки, урожай, поворот, поділ, файл', () => {
  const p = plan(), b = M.addObject(p, 'bed', { x: 1, y: 1, w: 6, h: 2 }), s = M.addSection(p, b); Object.assign(s, { rowSpacing: .5, holeSpacing: .5, margins: [.25, .25, .25, .25] });
  const all = M.holesOf(p, s), n = all.length, left = all.filter(h => h.x < 3).map(h => h.key); assert.equal(n, M.layoutOf(p, s).holes);
  s.variety = 'Рома'; s.marks = [{ name: 'Де Барао', color: '#2f6fde', at: left }, { name: 'Чері', color: '#8e44ad', at: ['99:1'] }];
  const mix = M.mixOf(p, s); assert.deepEqual(mix.map(m => [m.name, m.plants]), [['Рома', n - left.length], ['Де Барао', left.length]]);
  assert.deepEqual(M.stats(p).crops.map(c => c.plants).reduce((a, c) => a + c), n);
  const plain = { ...s, marks: undefined, variety: '' }, whole = sectionYield(p, plain); assert.ok(Math.abs(sectionYield(p, s).hi - whole.hi) < 1e-6);
  p.varieties.push({ crop: s.cropId, name: 'Де Барао', kg: 5, height: null, row: null, hole: null, note: '' }); assert.equal(harvest(p).find(r => /Барао/.test(r.name)).lo, left.length * 5);
  const q = M.parseProject(JSON.stringify(p)); assert.deepEqual(q.sections[0].marks, s.marks);
  M.rotate90(p, b); const top = M.holesOf(p, s).filter(h => s.marks[0].at.includes(h.key)); assert.equal(top.length, left.length); assert.ok(top.every(h => h.y < 3), 'лівий бік став верхнім');
  const k = M.splitSection(p, s); assert.equal(M.marksOf(p, s)[0].keys.length, M.layoutOf(p, s).holes); assert.equal(M.marksOf(p, k)[0].keys.length, 0);
});
test('нотатка об’єкта й посадки зберігається', () => {
  const p = plan(), b = M.addObject(p, 'bed', { x: 1, y: 1, w: 4, h: 1 }), s = M.addSection(p, b, 'tulip'); b.note = 'гній восени'; s.note = 'з ринку';
  const q = M.parseProject(JSON.stringify(p)); assert.equal(q.objects[0].note, 'гній восени'); assert.equal(q.sections[0].note, 'з ринку'); assert.equal(q.sections[0].cropId, 'tulip');
});
test('порядок: верх, низ, крок через перетин, теплиця з грядками, площа газону', () => {
  const p = plan(), a = M.addObject(p, 'bed', { x: 1, y: 1, w: 2, h: 2 }), l = M.addObject(p, 'cover', { x: 0, y: 0, w: 5, h: 5 }), h = M.addObject(p, 'building', { x: 2, y: 2, w: 2, h: 2 }), far = M.addObject(p, 'bed', { x: 10, y: 10, w: 1, h: 1 }), at = () => M.stackOf(p).map(o => o.id);
  assert.deepEqual(at(), [l.id, h.id, a.id, far.id]); const lawn = () => M.surfaces(p).rows.find(r => r.id === l.id).area; assert.ok(Math.abs(lawn() - 18) < 1e-6);
  assert.ok(M.restack(p, [l.id], 'up')); assert.deepEqual(at(), [h.id, l.id, a.id, far.id]); assert.ok(Math.abs(lawn() - 21) < 1e-6);
  assert.ok(M.restack(p, [l.id], 'up')); assert.deepEqual(at(), [h.id, a.id, l.id, far.id]); assert.ok(!M.restack(p, [l.id], 'up'), 'далека грядка не перетинається');
  assert.ok(M.restack(p, [l.id], 'top')); assert.equal(at().at(-1), l.id); assert.ok(!M.restack(p, [l.id], 'top')); assert.deepEqual(M.stackOf(M.parseProject(JSON.stringify(p))).map(o => o.id), at());
  assert.ok(M.restack(p, [l.id], 'bottom')); assert.deepEqual(at(), [l.id, h.id, a.id, far.id]);
  const g = M.addObject(p, 'greenhouse', { x: 12, y: 0, w: 4, h: 6 }), b = M.addObject(p, 'bed', { x: 13, y: 1, w: 1, h: 3 }); assert.equal(b.parentId, g.id); M.restack(p, [g.id], 'top'); assert.deepEqual(at().slice(-2), [g.id, b.id]);
  M.restack(p, [a.id, far.id], 'top'); assert.deepEqual(at().slice(-2), [a.id, far.id]);
});
test('час покосу: 360 м² з LME 180', () => {
  const p = plan(), t = M.mowTime(p, 360); assert.ok(Math.abs(t.distance - 1000) < 1e-6); assert.ok(Math.abs(t.walk - 22) < 1e-6); assert.equal(t.bags, 8); assert.equal(Math.round(t.total), 38);
  p.mowing.bag = 0; assert.equal(M.mowTime(p, 360).bags, 0); const old = JSON.parse(JSON.stringify(p)); delete old.mowing; assert.deepEqual(M.parseProject(old).mowing, M.MOWING); old.mower = .5; assert.equal(M.parseProject(old).mowing.model, 'own');
});
