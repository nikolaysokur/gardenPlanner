import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../js/model.js'; import { irrigation, autoRoute, dripOf } from '../js/water.js';
const mk = () => { const p = M.createProject({ w: 20, h: 20 }); p.water.reserve = 0; const b = M.addObject(p, 'bed', { x: 5, y: 5, w: 4, h: 1 });
  const s = M.addSection(p, b, 'pepper', undefined, { rowSpacing: .5, holeSpacing: .5, margins: [.25, .25, .25, .25], drip: { every: 1, step: .2, flow: 1.5, side: 'start' } }); return { p, b, s }; };
const got = (t, n) => t.list.find(r => r[0].startsWith(n))?.[1];

test('грядка 4 × 1, два ряди: 8 м стрічки, 40 крапельниць, 60 л/год', () => {
  const { p, s } = mk(), d = dripOf(p, s); assert.equal(d.lines.length, 2); assert.ok(Math.abs(d.tape - 8) < 1e-9); assert.equal(d.emitters, 40); assert.equal(d.flow, 60);
  assert.deepEqual(d.header.map(q => q.map(v => +v.toFixed(3))), [[5, 5.25], [5, 5.75]]);
  s.drip.side = 'end'; assert.equal(+dripOf(p, s).header[0][0].toFixed(3), 9);
  s.drip.every = 2; const e = dripOf(p, s); assert.equal(e.lines.length, 1); assert.equal(+e.header[0][1].toFixed(3), 5.5);
});
test('перелік із ручною трубою, запасом і зонами', () => {
  const { p } = mk(); M.addObject(p, 'tank', { x: 0, y: 0, w: 1, h: 1 }); M.addPipe(p, [[.5, .5], [.5, 5.25], [5, 5.25]], 25);
  p.water.reserve = 10; p.water.supply = 50; const t = irrigation(p);
  assert.equal(t.dry.length, 0); assert.equal(got(t, 'Крапельна'), '9 м'); assert.equal(got(t, 'Труба 25'), '11 м'); assert.equal(got(t, 'Стартові'), '2 шт.'); assert.equal(got(t, 'Кутики'), '1 шт.');
  assert.equal(got(t, 'З’єдн'), '1 шт.'); assert.equal(got(t, 'Заглушки для труб'), '1 шт.'); assert.equal(got(t, 'Підкл'), '1 шт.'); assert.equal(got(t, 'Трійники'), undefined);
  assert.equal(t.zones, 2); assert.equal(t.water, 60); assert.equal(t.volume, 1000);
});
test('непід’єднана грядка суха; труба без джерела не рятує', () => {
  const { p } = mk(); assert.equal(irrigation(p).dry.length, 1); M.addPipe(p, [[1, 5.25], [5, 5.25]]); assert.equal(irrigation(p).dry.length, 2); assert.equal(autoRoute(p), null);
});
test('автоматичні труби під’єднують усе в прикладі', () => {
  const p = M.sampleProject(); p.sections.forEach(s => { s.drip = { ...M.DRIP }; }); assert.ok(irrigation(p).drips.length >= 7); assert.ok(autoRoute(p) > 0); const t = irrigation(p); assert.equal(t.dry.length, 0);
  assert.equal(autoRoute(p), 0); M.parseProject(JSON.stringify(p));
});
