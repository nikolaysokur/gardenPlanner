// База: висота й урожайність культур, власні сорти. Усі числа орієнтовні, свій сорт має перевагу над довідником.
import { cropById, fruitByName } from './catalog.js';
import { layoutOf, cropName, mixOf, sectionsOf, outside } from './model.js';

export const YIELD_SOURCES = {
  TAMU: { name: 'Texas A&M AgriLife Extension, EHT-077 (урожайність, висота)', url: 'https://aggie-horticulture.tamu.edu/vegetable/files/2013/09/EHT-077.pdf' },
  CU: { name: 'Cornell Cooperative Extension (урожайність овочів)', url: 'https://blogs.cornell.edu/gblblog/files/2022/04/Recommended-spacing-and-expected-yield-for-garden-vegetables-in-New-York-1iozy2c.pdf' },
};
/** Овочі: [висота м, від, до кг/м²]. Перераховано з фунтів на 100 (TAMU) та 10 (Cornell) футів ряду; одне число, якщо джерело одне. */
const V = {
  tomato: [.9, 1.4, 8.5], pepper: [.9, 1.1, 4.9], eggplant: [.9, 1.8, 1.8], cucumber: [.3, 1.2, 1.2], zucchini: [.9, 1.8, 1.8], pumpkin: [.3, .75, .75],
  cabbage: [.45, 2.9, 3.7], broccoli: [.9, 1.9, 2.9], cauliflower: [.9, 1.9, 2.9], onion: [.45, 3.1, 3.1], garlic: [.3, 1.2, 1.2], carrot: [.3, 3.1, 3.9], beet: [.45, 4.6, 5.9],
  radish: [.15], potato: [.6, 1.8, 4.9], batat: [.3, 1.4, 3.3], pea: [.6, .4, .4], bean: [.45, 2, 2.1], corn: [1.8, 5.2, 8.1, 'кач.'], lettuce: [.3, 1.4, 1.4], spinach: [.3, 2.4, 2.4], parsley: [.15, .9, .9],
  strawberry: [.2, .6, .9], raspberry: [1.5, .65, .65], blackberry: [1.5, .45, .6], custom: [.5],
};
/** Сад: [висота м, від, до кг з дорослої рослини], KSU MF352; бушелі й кварти переведено в кілограми приблизно. */
const F = {
  Яблуня: [4, 95, 190], Груша: [4, 23, 68], Вишня: [3.5, 7, 10], Черешня: [5, 20, 41], Слива: [3.5, 25, 51], Персик: [4, 65, 109], Абрикос: [5, 44, 87], Горіх: [9],
  Виноград: [2, 4.5, 9], Малина: [1.5, .9, .9], Ожина: [1.5, .9, 1.2], Смородина: [1.3, 1.8, 3], Аґрус: [1.1, 3.4, 5.4], Лохина: [1.6, 4.5, 4.5],
  Троянда: [1], Півонія: [.75], Гортензія: [1.3], Лаванда: [.5], Жоржина: [1.1], Лілійник: [.8], Хоста: [.6], Хризантема: [.7],
};
const info = (a = []) => ({ height: a[0] ?? .5, lo: a[1] ?? null, hi: a[2] ?? null, unit: a[3] || 'кг' });
export const cropInfo = id => info(V[id] || [cropById(id).h]);
export const fruitInfo = name => { const k = fruitByName(name); return k ? info(F[k.name]) : null; };
/** Ключ культури для сорту: id овочу або «fruit:Назва». */
export const cropKey = o => 'cropId' in o ? o.cropId : `fruit:${fruitByName(o.name)?.name || o.name}`;
export const keyName = k => k.startsWith('fruit:') ? k.slice(6) : cropById(k).name;
const norm = s => (s || '').trim().toLocaleLowerCase('uk');
export const varietyOf = (p, o) => o.variety && (p.varieties || []).find(v => v.crop === cropKey(o) && norm(v.name) === norm(o.variety)) || null;

/** Прогноз для секції: { lo, hi, unit } або null. Густіше за довідник не дає більше з м², рідше не дає більше з рослини. */
export function sectionYield(p, s) {
  const l = mixOf(p, s).map(k => partYield(p, s, k)).filter(Boolean); if (!l.length) return null;
  return { lo: l.reduce((a, y) => a + y.lo, 0), hi: l.reduce((a, y) => a + y.hi, 0), unit: l[0].unit, own: l.every(y => y.own) };
}
/** Частина секції з одним сортом. */
function partYield(p, s, part) {
  const l = part, v = varietyOf(p, { cropId: s.cropId, variety: part.name }), i = cropInfo(s.cropId), c = cropById(s.cropId);
  if (v?.kg) return { lo: l.plants * v.kg, hi: l.plants * v.kg, unit: 'кг', own: true };
  if (i.lo === null) return null;
  const all = layoutOf(p, s).holes || 1, a = Math.min(s.w * s.h * l.holes / all, l.holes * Math.min(s.rowSpacing * s.holeSpacing, c.rowSpacing * c.holeSpacing)); return { lo: a * i.lo, hi: a * i.hi, unit: i.unit };
}
export function plantYield(p, o) {
  const v = varietyOf(p, o); if (v?.kg) return { lo: v.kg, hi: v.kg, unit: 'кг', own: true };
  const i = fruitInfo(o.name); return i && i.lo !== null ? { lo: i.lo, hi: i.hi, unit: 'кг' } : null;
}
/** Усе, що росте цього сезону, по культурах. */
export function harvest(p) {
  const rows = new Map(), add = (n, y) => { if (!y) return; const k = `${n}|${y.unit}`, r = rows.get(k) || { name: n, unit: y.unit, lo: 0, hi: 0 }; r.lo += y.lo; r.hi += y.hi; rows.set(k, r); };
  for (const o of p.objects) if (o.type === 'bed') for (const s of sectionsOf(p, o.id)) for (const k of mixOf(p, s)) add(k.name ? `${cropName(s)}, ${k.name}` : cropName(s), partYield(p, s, k)); else if ((o.type === 'tree' || o.type === 'bush') && !outside(p, o)) add(o.name + (o.variety ? `, ${o.variety}` : ''), plantYield(p, o));
  return [...rows.values()].sort((a, b) => b.hi - a.hi);
}
const BUILT = { house: 6, shed: 2.5, garage: 2.7, kitchen: 3, coop: 2, compost: 1, terrace: 2.7, other: 2.5 };
export const sectionHeight = (p, s) => s.height ?? varietyOf(p, s)?.height ?? cropInfo(s.cropId).height;
/** Висота об'єкта, м. Для грядки це висота борту, рослини додаються окремо. */
export function heightOf(p, o) {
  if (o.height !== undefined) return o.height;
  if (o.type === 'bed') return 0; if (o.type === 'building') return BUILT[o.kind] || 2.5; if (o.type === 'greenhouse') return 2.5; if (o.type === 'tank') return 1.2;
  if (o.type === 'tree' || o.type === 'bush') return varietyOf(p, o)?.height ?? fruitInfo(o.name)?.height ?? Math.round((o.type === 'tree' ? 1.1 : 1) * o.w * 10) / 10;
  return 0;
}
