import test from 'node:test'; import assert from 'node:assert/strict';
import { rectPoly, area, overlapArea } from '../js/geometry.js';
import { layoutHoles, holePoints } from '../js/planting.js';
const base = { rowSpacing: .5, holeSpacing: .5, margin: .25, plantsPerHole: 2, direction: 0 };
const L = (w, h, o = {}) => layoutHoles(rectPoly(0, 0, w, h), { ...base, ...o });

test('контрольний приклад ТЗ: 16 лунок, 32 рослини, початок (0,25; 0,25)', () => {
  const l = L(4, 1); assert.equal(l.holes, 16); assert.equal(l.plants, 32);
  const pts = holePoints(l); assert.equal(pts.length, 16);
  assert.ok(Math.hypot(pts[0][0] - .25, pts[0][1] - .25) < 1e-9);
  assert.ok(pts.every(([x, y]) => x > .25 - 1e-6 && x < 3.75 + 1e-6 && y > .25 - 1e-6 && y < .75 + 1e-6));
});
test('поворот і зсув контуру не змінюють кількість', () => {
  assert.equal(L(1, 4, { direction: 90 }).holes, 16);
  for (const [x, y] of [[13.37, 7.1], [0.1, 0.2], [99.9, 49.7]]) for (const centered of [true, false])
    assert.equal(layoutHoles(rectPoly(x, y, 4, 1), { ...base, centered }).holes, 16);
  for (const deg of [10, 30, 45, 77, 135]) {
    const a = deg * Math.PI / 180, rot = rectPoly(0, 0, 4, 1).map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
    assert.equal(layoutHoles(rot, { ...base, direction: deg }).holes, 16, `${deg}°`);
  }
});
test('точка на межі відступу дозволена, трохи менша грядка втрачає лунки', () => {
  assert.equal(L(3.99, 1).holes, 14); assert.equal(L(4, .99).holes, 8);
  for (let n = 1; n <= 60; n++) assert.equal(L(n * .1 + .2, .2, { margin: .1, holeSpacing: .1, rowSpacing: .1 }).holes, n + 1);
});
test('вироджена зона: один ряд, одна лунка, порожньо', () => {
  assert.equal(L(4, .5).holes, 8); assert.equal(L(.5, .5).holes, 1); assert.equal(L(4, .4).holes, 0);
});
test('центрування ділить залишок порівну', () => {
  const p = holePoints(L(4.2, 1.2, { centered: true }));
  assert.equal(p.length, 16); assert.ok(Math.abs(p[0][0] - .35) < 1e-9 && Math.abs(p[0][1] - .35) < 1e-9);
});
test('зсув повторюється з кроком', () => {
  assert.equal(L(4, 1, { offsetHole: .5 }).holes, 16); assert.equal(L(4, 1, { offsetHole: -.25 }).holes, 14);
});
test('похилі ряди й трикутник: усі лунки всередині відступу', () => {
  const tri = [[0, 0], [6, 0], [0, 5]];
  for (const direction of [0, 20, 63, 90, 150]) {
    const pts = holePoints(layoutHoles(tri, { ...base, direction, margin: .3, holeSpacing: .37 }));
    assert.ok(pts.length > 20);
    assert.ok(pts.every(([x, y]) => x >= .3 - 1e-6 && y >= .3 - 1e-6 && (30 - 5 * x - 6 * y) / Math.hypot(5, 6) >= .3 - 1e-6));
  }
});
test('неправильні параметри відхиляються', () => {
  for (const o of [{ rowSpacing: 0 }, { holeSpacing: -1 }, { plantsPerHole: 0 }, { plantsPerHole: 1.5 }, { margin: -1 }, { rowSpacing: NaN }]) assert.throws(() => L(4, 1, o), RangeError);
});
test('50 соток з кроком 10 × 10 см: пів мільйона лунок швидко', () => {
  const t = performance.now(), l = L(50, 100, { rowSpacing: .1, holeSpacing: .1, margin: 0 });
  assert.equal(l.holes, 501 * 1001); assert.ok(performance.now() - t < 200);
});
test('площа й накладання; дотик не є накладанням', () => {
  assert.equal(area(rectPoly(1, 1, 5, 10)), 50);
  assert.equal(overlapArea({ x: 0, y: 0, w: 1, h: 1 }, { x: 1, y: 0, w: 1, h: 1 }), 0);
});
