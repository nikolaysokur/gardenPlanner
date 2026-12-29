// Генерація лунок (розділ 7.2 ТЗ). Лунки зберігаються рядами, а не по одній:
// ряд = початок + кількість. Тому 50 соток рахуються і малюються швидко.
import { halfPlanes, clip, clipLine, EPS } from './geometry.js';

export const MIN_SPACING = 0.02;
const mod = (a, b) => ((a % b) + b) % b;

/**
 * poly: опуклий контур секції, вже обрізаний грядкою.
 * direction: кут рядів у градусах (0 = вздовж осі X).
 * Без centered сітка починається від краю внутрішньої зони, як у контрольному прикладі ТЗ.
 */
export function layoutHoles(poly, p) {
  const { rowSpacing: rs, holeSpacing: hs, margin = 0, plantsPerHole = 1 } = p;
  if (!(rs >= MIN_SPACING && hs >= MIN_SPACING)) throw new RangeError('Крок має бути не менше 2 см');
  if (!(Number.isInteger(plantsPerHole) && plantsPerHole > 0)) throw new RangeError('Рослин у лунці: ціле число від 1');
  if (![].concat(margin).every(m => m >= 0)) throw new RangeError("Відступ не може бути від'ємним");

  const a = mod(p.direction || 0, 180) * Math.PI / 180;
  const snap = v => Math.abs(v) < 1e-12 ? 0 : v;
  const dx = snap(Math.cos(a)), dy = snap(Math.sin(a));
  const flip = dx - dy < 0 ? -1 : 1; // щоб перший ряд був зверху або зліва
  const nx = -dy * flip, ny = dx * flip;
  const res = { rows: [], dx, dy, step: hs, holes: 0, plants: 0 };

  const planes = halfPlanes(poly, margin);
  const inner = clip(poly, planes);
  if (!inner.length) return res;
  const us = inner.map(([x, y]) => x * dx + y * dy), vs = inner.map(([x, y]) => x * nx + y * ny);
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
  const lead = (len, step) => p.centered ? (len - Math.floor((len + EPS) / step) * step) / 2 : 0;
  const start = (lo, len, step, off) => {
    const s = lead(len, step) + (off || 0);
    return off ? lo + mod(s, step) : lo + s;
  };
  const uStart = start(u0, u1 - u0, hs, p.offsetHole);
  const vStart = start(v0, v1 - v0, rs, p.offsetRow);

  for (let i = 0; ; i++) {
    const v = vStart + i * rs;
    if (v > v1 + EPS) break;
    const seg = clipLine(planes, nx * v, ny * v, dx, dy);
    if (!seg) continue;
    const k0 = Math.ceil((seg[0] - uStart - EPS) / hs), k1 = Math.floor((seg[1] - uStart + EPS) / hs);
    if (k1 < k0) continue;
    const u = uStart + k0 * hs, n = k1 - k0 + 1;
    res.rows.push({ x: nx * v + dx * u, y: ny * v + dy * u, n });
    res.holes += n;
  }
  res.plants = res.holes * plantsPerHole;
  return res;
}
/** Усі координати лунок; для тестів і майбутнього експорту. */
export const holePoints = l => l.rows.flatMap(r =>
  Array.from({ length: r.n }, (_, i) => [r.x + l.dx * l.step * i, r.y + l.dy * l.step * i]));
