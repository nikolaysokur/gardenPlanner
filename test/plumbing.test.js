import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../js/model.js'; import { irrigation } from '../js/water.js'; import { threads, join, toThread } from '../js/plumbing.js';
const plan = (...pipes) => { const p = M.createProject({ w: 30, h: 30 }); p.water.reserve = 0; pipes.forEach(([pts, d = 25, kind = 'pe']) => M.addPipe(p, pts, d, { kind })); return p; };
const part = (p, x, y, o) => M.addObject(p, 'part', { x: x - .15, y: y - .15, w: .3, h: .3 }, 'К', o);
const at = (p, x, y) => irrigation(p).joints.find(j => Math.hypot(j.at[0] - x, j.at[1] - y) < .05).items;
const A = [[2, 2], [8, 2]];

test('різьби: протилежні сходяться, однакові через ніпель або муфту, різні через перехідник', () => {
  assert.deepEqual(threads({ g: 'f', s: '3/4' }, { g: 'm', s: '3/4' }), []); assert.match(threads({ g: 'f', s: '1' }, { g: 'f', s: '1' })[0], /Ніпель 1" \(ЗР–ЗР\)/); assert.match(threads({ g: 'm', s: '1' }, { g: 'm', s: '1' })[0], /ВР–ВР/);
  assert.deepEqual(threads({ g: 'm', s: '3/4' }, { g: 'f', s: '1' }), ['Перехідник різьбовий 1" ЗР × 3/4" ВР']);
  assert.deepEqual(toThread({ k: 'pe', d: 25 }, { g: 'f', s: '3/4' }), ['Муфта затискна 25 × 3/4" ЗР']);
  assert.deepEqual(toThread({ k: 'pe', d: 20 }, { g: 'f', s: '1' }), ['Муфта затискна 20 × 1/2" ЗР', 'Перехідник різьбовий 1" ЗР × 1/2" ВР']);
});
test('кінець, пряме з’єднання, згин, інший діаметр', () => {
  assert.deepEqual(at(plan([A]), 8, 2), ['Заглушка затискна 25']); assert.deepEqual(at(plan([A], [[[8, 2], [14, 2]]]), 8, 2), ['Муфта затискна 25']);
  assert.deepEqual(at(plan([A], [[[8, 2], [8, 9]]]), 8, 2), ['Кутик затискний 25']); assert.deepEqual(at(plan([A, 32], [[[8, 2], [14, 2]]]), 8, 2), ['Муфта затискна перехідна 32×25']);
});
test('трійники: рівний, перехідний, врізка крапельної трубки, інший матеріал', () => {
  const T = [[5, 2], [5, 8]]; assert.deepEqual(at(plan([A], [T]), 5, 2), ['Трійник затискний 25']); assert.deepEqual(at(plan([A, 32], [T, 25]), 5, 2), ['Трійник перехідний 32×25×32']);
  assert.deepEqual(at(plan([A], [T, 16, 'drip']), 5, 2), ['Стартовий з’єднувач трубки 16 для врізки в трубу']);
  assert.deepEqual(at(plan([A], [T, 19, 'hose']), 5, 2), ['Трійник затискний 25 × 3/4" ВР', 'Штуцер для шланга 19 × 3/4" ЗР', 'Хомут для шланга 19']);
  assert.deepEqual(at(plan([A], [[[8, 2], [14, 2]]], [[[8, 2], [8, 8]]]), 8, 2), ['Трійник затискний 25']); // три кінці
});
test('кран: різьбовий дає дві муфти, затискний жодної, посеред труби так само', () => {
  const two = () => plan([A], [[[8, 2], [14, 2]]]); let p = two(); part(p, 8, 2, { kind: 'valve', ends: 'ff', size: '3/4' });
  assert.deepEqual(at(p, 8, 2), ['Кран кульовий 3/4" ВР–ВР', 'Муфта затискна 25 × 3/4" ЗР', 'Муфта затискна 25 × 3/4" ЗР']);
  p = two(); part(p, 8, 2, { kind: 'valve', ends: 'comp' }); assert.deepEqual(at(p, 8, 2), ['Кран кульовий затискний 25']);
  p = plan([A]); part(p, 5, 2, { kind: 'filter', ends: 'mm', size: '1' }); assert.deepEqual(at(p, 5, 2), ['Фільтр 1" ЗР–ЗР', 'Муфта затискна 25 × 1" ВР', 'Муфта затискна 25 × 1" ВР']);
  p = plan(); part(p, 5, 2, {}); assert.equal(irrigation(p).joints[0].bad, true);
});
test('єврокуб, бочка, кран на стіні', () => {
  const src = (type, extra) => { const p = plan([[[3, 1], [9, 1]], 32]); M.addObject(p, type, { x: 2, y: .4, w: 1, h: 1.2 }, 'Д', extra); return at(p, 3, 1); };
  assert.deepEqual(src('tank', { shape: 'cube' }), ['Перехідник для єврокуба S60×6 × 1" ЗР', 'Муфта затискна 32 × 1" ВР']);
  assert.deepEqual(src('tap', { size: '3/4', gender: 'm' }), ['Муфта затискна 32 × 3/4" ВР']);
});
test('заміна вузла вручну', () => {
  let p = plan([A]); part(p, 8, 2, { kind: 'fit', variant: 'elbowf', size: '1/2' }); assert.deepEqual(at(p, 8, 2), ['Кутик затискний 25 × 1/2" ВР']);
  p = plan([A, 32], [[[5, 2], [5, 8]], 20]); part(p, 5, 2, { kind: 'fit', variant: 'saddle' }); assert.deepEqual(at(p, 5, 2), ['Сідло (врізка) 32 × 1" ВР', 'Муфта затискна 20 × 1/2" ЗР', 'Перехідник різьбовий 1" ЗР × 1/2" ВР']);
});
test('крапельна трубка додає витрату, старі труби відкриваються як ПЕ', () => {
  const p = plan([[[0, 1], [10, 1]], 16, 'drip']); Object.assign(p.objects[0], { step: .5, flow: 2 }); const t = irrigation(p); assert.deepEqual([t.emitters, t.flow], [20, 40]); assert.deepEqual(M.parseProject(JSON.stringify(p)), p);
  const q = plan([A]); delete q.objects[0].kind; delete q.objects[0].pn; assert.equal(M.parseProject(JSON.stringify(q)).objects[0].kind, 'pe');
});
