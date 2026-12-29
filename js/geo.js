// Координати мапи та місцеві метри. Чисті функції, без браузера.
import { round, area, simple } from './geometry.js';

/** Web Mercator, 0..1; Y вниз. */
export const toMerc = ([lat, lon]) => { const s = Math.sin(lat * Math.PI / 180); return [lon / 360 + .5, .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; };
export const fromMerc = ([x, y]) => [Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI, (x - .5) * 360];

/** Точки [широта, довгота] у метри (схід праворуч, північ угорі) від першої точки, еліпсоїд WGS84. */
export function toMetres(pts) {
  const [la, lo] = pts[0], f = pts.reduce((s, q) => s + q[0], 0) / pts.length * Math.PI / 180;
  const ky = 111132.92 - 559.82 * Math.cos(2 * f) + 1.175 * Math.cos(4 * f), kx = 111412.84 * Math.cos(f) - 93.5 * Math.cos(3 * f) + .118 * Math.cos(5 * f);
  return pts.map(([a, b]) => [(b - lo) * kx, -(a - la) * ky]);
}
/**
 * Контур плану з кутів на мапі. План повертається так, щоб найдовша сторона стала рівно
 * (найменшим поворотом, до 45°), а стрілка півночі показує справжній напрямок.
 */
export function planFromMap(coords) {
  const p = toMetres(coords); let best = 0, turn = 0;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L <= best) return;
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]), q = Math.PI / 2; best = L; turn = Math.round(t / q) * q - t;
  });
  const c = Math.cos(turn), s = Math.sin(turn), r = p.map(([x, y]) => [x * c - y * s, x * s + y * c]);
  const x0 = Math.min(...r.map(q => q[0])), y0 = Math.min(...r.map(q => q[1]));
  return { outline: r.map(([x, y]) => [round(x - x0, 2), round(y - y0, 2)]), north: round((turn * 180 / Math.PI + 360) % 360, 1) % 360 };
}
const ok = (a, b) => Math.abs(a) <= 85 && Math.abs(b) <= 180;
/** Рядок «49.84, 24.03» або посилання Google Maps → [широта, довгота] або null. */
export function parseCoord(t) {
  const m = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(t) || /[@=/](-?\d+\.\d+),\+?(-?\d+\.\d+)/.exec(t) || /^\s*\(?\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*\)?\s*$/.exec(t) || /^\s*(-?\d+,\d+)\s*[;\s]\s*(-?\d+,\d+)\s*$/.exec(t);
  if (!m) return null; const a = +m[1].replace(',', '.'), b = +m[2].replace(',', '.');
  return ok(a, b) ? [a, b] : null;
}
/** Кілька кутів, по одному в рядку. Повертає { pts } або { error }. */
export function parseCorners(text) {
  const rows = text.split('\n').filter(r => r.trim()), pts = rows.map(parseCoord), i = pts.indexOf(null);
  if (i >= 0) return { error: `Рядок ${i + 1} не схожий на координати. Приклад: 49.84195, 24.03156` };
  return pts.length < 3 ? { error: 'Потрібно щонайменше три кути, кожен з нового рядка' } : { pts };
}
/** Чому контур не можна застосувати (або ''). */
export function mapProblem(coords) {
  if (coords.length < 3) return `Поставте ще кути: ${3 - coords.length}`;
  const { outline: o } = planFromMap(coords);
  if (!simple(o)) return 'Сторони перетинаються: ставте кути по черзі, обходячи ділянку';
  if (area(o) < 1) return 'Контур замалий';
  return Math.max(...o.flat()) > 1000 ? 'Ділянка більша за 1000 м' : '';
}
