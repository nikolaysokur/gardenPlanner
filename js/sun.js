// Положення сонця за наближеними формулами Astronomical Almanac (похибка близько 0,01°) і тіні на рівній землі.
import { absRect, sectionsOf, isRound } from './model.js';
import { heightOf, sectionHeight } from './cropdb.js';
const R = Math.PI / 180;

/** date: Date. Повертає висоту над обрієм та азимут (від півночі за годинниковою), градуси. */
export function sunAt(lat, lon, date) {
  const n = date.getTime() / 864e5 - 10957.5, L = 280.46 + .9856474 * n, g = (357.528 + .9856003 * n) * R; // доби від J2000
  const l = (L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, e = (23.439 - 4e-7 * n) * R, d = Math.asin(Math.sin(e) * Math.sin(l));
  const eq = ((L - Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / R) % 360 + 540) % 360 - 180, h = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600; // рівняння часу, градуси
  const ha = (h * 15 + eq + lon - 180) * R, la = lat * R;
  const alt = Math.asin(Math.sin(la) * Math.sin(d) + Math.cos(la) * Math.cos(d) * Math.cos(ha));
  const az = Math.atan2(-Math.cos(d) * Math.sin(ha), Math.sin(d) * Math.cos(la) - Math.cos(d) * Math.sin(la) * Math.cos(ha));
  return { alt: alt / R, az: (az / R + 360) % 360 };
}
/** Схід і захід місцевого дня (хвилини від півночі) або null. Обрій −0,833°, як у NOAA. */
export function dayLight(lat, lon, at) {
  let up = null, down = null, was = sunAt(lat, lon, at(0)).alt > -.833;
  for (let m = 2; m <= 1440; m += 2) { const now = sunAt(lat, lon, at(m)).alt > -.833; if (now && !was) up = m - 1; if (!now && was) down = m - 1; was = now; }
  return { up, down };
}
/** Напрямок на сонце в осях плану: north — куди показує північ, градуси від верху. */
export const sunDir = (az, north) => { const t = (az + north) * R; return [Math.sin(t), -Math.cos(t)]; };

function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = l => { const h = []; for (const q of l) { while (h.length > 1 && cross(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(p), ...half([...p].reverse())];
}
/**
 * Тіні на землі: [{ poly } | { at, a, b, turn }], base: власна основа (її тінь не затемнює), soft: прозора теплиця.
 * Крона це еліпсоїд, решта прямокутні тіла. Тінь на сусідніх дахах і рослинах не піднімається.
 */
export function shadows(p, { alt, az }) {
  if (alt <= 0.5) return [];
  const cot = Math.min(1 / Math.tan(alt * R), 40), [sx, sy] = sunDir(az, p.plot.north), dx = -sx * cot, dy = -sy * cot, out = [];
  const box = (r, h, extra = {}) => { if (h <= 0) return; const c = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]]; out.push({ poly: hull([...c, ...c.map(q => [q[0] + dx * h, q[1] + dy * h])]), base: r, ...extra }); };
  const blob = (x, y, r, h, low) => { const b = (h - low) / 2, m = (h + low) / 2; out.push({ at: [x + dx * m, y + dy * m], a: Math.hypot(r, b * cot), b: r, turn: Math.atan2(dy, dx), stem: [[x, y], [x + dx * m, y + dy * m]] }); };
  for (const o of p.objects) {
    const h = heightOf(p, o), r = absRect(p, o), layer = p.layers[{ tree: 'garden', bush: 'garden', bed: 'beds', tank: 'water', building: 'builds', greenhouse: 'builds' }[o.type]]; if (layer?.hide) continue;
    if (o.type === 'tree' || o.type === 'bush') blob(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, h, h * (o.type === 'tree' ? .25 : .05));
    else if (o.type === 'tank' && isRound(o)) { const c = Array.from({ length: 24 }, (_, i) => [r.x + r.w / 2 + r.w / 2 * Math.cos(i * Math.PI / 12), r.y + r.w / 2 + r.w / 2 * Math.sin(i * Math.PI / 12)]); out.push({ poly: hull([...c, ...c.map(q => [q[0] + dx * h, q[1] + dy * h])]) }); }
    else if (o.type === 'building' || o.type === 'tank') box(r, h, { solid: true }); else if (o.type === 'greenhouse') box(r, h, { soft: true });
    else if (o.type === 'bed') { box(r, h); for (const s of sectionsOf(p, o.id)) box({ x: r.x + s.x, y: r.y + s.y, w: s.w, h: s.h }, h + sectionHeight(p, s)); }
  }
  return out;
}
