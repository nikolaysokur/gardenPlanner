import * as M from './model.js';
import { round, lineLength, nearest, segments, dist, rectPoly } from './geometry.js';
import { CROPS, SOURCES, cropById, TYPES, PRESETS, LAYERS, LAYER_COLOR, MATERIALS, BUILDINGS, MOWERS, PLANTS, FRUIT, fruitByName, PIPES, TANKS, PIPE_KINDS, PARTS, ENDS, THREADS, VARIANTS, TANK_OUT } from './catalog.js';
import { pipeLabel, defThread, emitOf, partName } from './plumbing.js';
import { store, saveFile } from './storage.js';
import { irrigation, autoRoute, dripOf } from './water.js';
import { draw, handles, knots, corners, readColors, nf } from './render.js';
import { createMap } from './map.js';
import { planFromMap, toPlan, fromPlan } from './geo.js';
import { photo } from './photo.js';
import { createTour } from './tour.js';
import { sunAt, dayLight } from './sun.js';
import { YIELD_SOURCES, cropInfo, fruitInfo, cropKey, keyName, varietyOf, sectionYield, plantYield, harvest, heightOf, sectionHeight } from './cropdb.js';

// Більшість іконок: Lucide (ліцензія ISC)
const ICON = {"bed": "<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/>", "greenhouse": "<path d=\"M3 10a2 2 0 0 1 .7-1.500l7-6a2 2 0 0 1 2.600 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8 21v-6a4 4 0 0 1 8 0v6\"/>", "path": "<circle cx=\"6\" cy=\"19\" r=\"3\"/><path d=\"M9 19h8.500a3.500 3.500 0 0 0 0-7h-11a3.500 3.500 0 0 1 0-7H15\"/><circle cx=\"18\" cy=\"5\" r=\"3\"/>", "cover": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"1\" stroke-dasharray=\"2.500 2.500\"/>", "raspberry": "<circle cx=\"9\" cy=\"12\" r=\"2.500\"/><circle cx=\"15\" cy=\"12\" r=\"2.500\"/><circle cx=\"12\" cy=\"17\" r=\"2.500\"/><path d=\"M12 9V4M12 6c2 0 4-1 4-3M12 7c-2 0-4-1-4-3\"/>", "blackberry": "<circle cx=\"9\" cy=\"12\" r=\"2.500\"/><circle cx=\"15\" cy=\"12\" r=\"2.500\"/><circle cx=\"12\" cy=\"17\" r=\"2.500\"/><path d=\"M12 9V4M8 5h8\"/>", "wild": "<path d=\"M4 4h16v16H4zM4 12l8-8M4 20 20 4M12 20l8-8\"/>", "tree": "<path d=\"M10 10v.2A3 3 0 0 1 8.900 16H5a3 3 0 0 1-1-5.800V10a3 3 0 0 1 6 0ZM7 16v6M13 19v3M12 19h8.300a1 1 0 0 0 .7-1.700L18 14h.3a1 1 0 0 0 .7-1.700L16 9h.2a1 1 0 0 0 .8-1.700L13 3l-1.400 1.500\"/>", "bush": "<path d=\"M8 19a4 4 0 0 1-2.240-7.320A3.500 3.500 0 0 1 9 6.030V6a3 3 0 1 1 6 0v.04a3.500 3.500 0 0 1 3.240 5.650A4 4 0 0 1 16 19ZM12 19v3\"/>", "tank": "<path d=\"M7 16.300c2.200 0 4-1.830 4-4.050 0-1.160-.57-2.260-1.710-3.190S7.290 6.750 7 5.300c-.29 1.450-1.140 2.840-2.290 3.760S3 11.100 3 12.250c0 2.220 1.800 4.050 4 4.050zM12.560 6.600A10.970 10.970 0 0 0 14 3.020c.5 2.500 2 4.900 4 6.500s3 3.500 3 5.500a6.980 6.980 0 0 1-11.910 4.970\"/>", "note": "<path d=\"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z\"/>", "building": "<path d=\"M3 21V8l9-5 9 5v13zM7 21v-8h10v8M7 17h10\"/>", "pipe": "<path d=\"M3 7h8a3 3 0 0 1 3 3v4a3 3 0 0 0 3 3h4M3 5v4M21 15v4\"/>", "tap": "<path d=\"M4 9h9a4 4 0 0 1 4 4v2h-4v-1H4zM9 9V5M6 5h6M15 19v.01\"/>", "sprinkler": "<path d=\"M12 21v-9M8 21h8M12 9V8M7 10 4 8M17 10l3-2M8 6 6 3M16 6l2-3\"/>"};
const FLOWER = '<circle cx="12" cy="9" r="2"/><path d="M12 7a2.500 2.500 0 1 1 1.900 1.200A2.500 2.500 0 1 1 13 11a2.500 2.500 0 1 1-2 0 2.500 2.500 0 1 1-.9-2.800A2.500 2.500 0 1 1 12 7ZM12 13v8M12 18c2 0 4-1 4-3"/>';
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

const $ = id => document.getElementById(id);
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c; };
const cv = $('plan'), ctx = cv.getContext('2d');
let P, sel = null, view = { x: 0, y: 0, s: 20 }, W = 0, H = 0, touch = matchMedia('(pointer:coarse)').matches;
let undo = [], redo = [], autosave = true, dirty = false, frame = 0, timer = 0;
let hand = false; const grid = () => $('snapon').checked ? +$('snap').value : 0;
let trace = null, tab = 'plan', shaping = false; // trace: труба або рулетка; shaping: тягнемо кути ділянки
let multi = [], zone = null, band = null, framing = false, stamp = null; // вибрані рамкою, площа рамки, рамка під час малювання, інструмент, посадка по одному
let mark = null; // { id секції, i номер сорту }: позначення сортів по лунках
const clearModes = () => { mark = null; multi = []; zone = band = null; framing = false; stamp = null; joint = null; };
const setGroup = ids => { multi = M.topIds(P, ids); };
let gar = { name: 'Яблуня', stagger: false }; const garSet = n => { const k = FRUIT.find(q => q.name === n); Object.assign(gar, { name: n, type: k.type, row: k.row, step: k.step, d: k.d, edge: round(k.d / 2) }); }; garSet('Яблуня');
const sun = { on: false, m: 6, d: 15, t: 600 }; let sunPlay = 0;
/** Місце: з прив'язки до мапи, інакше середина України. Час: годинник цього пристрою. */
const place = () => P.plot.geo?.at || [49, 31.5];
const sunDate = t => new Date(P.seasons.find(s => s.id === P.activeSeasonId).year, sun.m - 1, sun.d, 0, 0, t * 60);
const sunNow = () => sunAt(...place(), sunDate(sun.t));
const get = () => M.byId(P, sel);
/** Посадка, яку редагує панель: вибрана секція або єдина секція вибраної грядки. */
const plant = () => { const o = get(); return !o ? null : M.isSection(o) ? o : o.type === 'bed' ? M.wholeSection(P, o) : null; };
const layerOf = o => P.layers[TYPES[M.isSection(o) ? 'bed' : o.type].layer] || {};
const isWater = o => !M.isSection(o) && TYPES[o.type].layer === 'water';
let mode = 'plan', joint = null; // розділ (план або водопровід) і вибраний вузол труб [x, y]
const free = o => !layerOf(o).hide && !layerOf(o).lock && (mode === 'plan' || isWater(o) || M.isSection(o) || o.type === 'bed');
const still = o => mode === 'water' && !isWater(o); // у водопроводі грядку вибирають заради поливу, але не рухають
const gap = () => touch ? 13 : 0;

/* ---------- стан та історія ---------- */
function refresh(panel = true) {
  if (mark && !M.byId(P, mark.id)?.marks?.[mark.i]) mark = null; // після «Скасувати» сорту може вже не бути
  if (!frame) frame = requestAnimationFrame(() => { frame = 0; paint(); });
  if (panel) renderPanel();
}
function touched() {
  clearTimeout(timer);
  $('saved').textContent = 'зберігаю…';
  timer = setTimeout(flush, 250);
}
function flush() {
  clearTimeout(timer); timer = 0;
  if (practice) { $('saved').textContent = 'навчання, ваш план збережено'; return; }
  autosave = store.put(P);
  $('saved').textContent = !autosave ? 'браузер не зберігає, збережіть файл' : 'збережено в браузері';
}
function commit(before) {
  const now = JSON.stringify(P);
  if (before === now) return;
  undo.push(before); if (undo.length > 100) undo.shift();
  redo = []; dirty = true; touched(); refresh();
}
function edit(fn) { const before = JSON.stringify(P); fn(); commit(before); }
function travel(from, to) {
  if (!from.length || drag) return;
  trace = null; to.push(JSON.stringify(P)); P = JSON.parse(from.pop());
  if (!get()) sel = null; setGroup(multi);
  dirty = true; touched(); refresh();
}
const sample = M.sampleProject;
const pickSample = () => { sel = P.objects.find(o => o.name === 'Картопля')?.id || null; refresh(); };
let practice = null; // під час навчання: ваш план і стан редактора, які повернуться після нього
function open(p, { fresh = true } = {}) {
  if (practice && p !== practice.own && p !== practice.play) { practice = null; tour.drop(); }
  clearModes(); P = p; sel = null; trace = null; shaping = false; photo.reset(); sunBar(); tab = 'plan'; undo = []; redo = []; dirty = false; flush(); refresh();
  if (fresh) fit(true);
}
function select(id) { sel = id; shaping = false; clearModes(); if (id) reveal(); $('panel').scrollTop = 0; refresh(); }
let toastTimer;
function toast(t) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { e.hidden = true; }, 4000); }

/* ---------- вигляд ---------- */
function paint() {
  if (!W || !P) return;
  draw(ctx, { p: P, v: view, W, H, dpr: devicePixelRatio || 1, sel: get(), gap: gap(), trace, shaping: shaping && !sel, multi, marking: !!mark, sun: sun.on ? sunNow() : null, plumb: mode === 'water', joint, band: band || zone, ghost: stamp?.at && { ...stamp.at, d: stamp.d }, grid: $('grid').checked, moving: !!drag?.moved && drag.mode !== 'pan', drip: mode === 'water' || tab === 'water' && !sel ? null : n => sel && (n.id === sel || n.o.id === sel) });
  cv.dataset.view = `${view.x},${view.y},${view.s}`; $('north').lastElementChild.style.transform = `rotate(${P.plot.north}deg)`;
  $('chip').textContent = `${P.plot.outline ? `${nf(M.plotArea(P) / 100, 1)} сот.` : `${nf(P.plot.w)} × ${nf(P.plot.h)} м`} · план зверху`; $('chip').hidden = !!trace;
  $('pipebar').hidden = !trace && !stamp && !mark; pickBar(); $('frame').setAttribute('aria-pressed', String(framing)); $('pick').setAttribute('aria-pressed', String(!hand && !trace && !framing && !stamp));
  if (mark) { const m = M.marksOf(P, M.byId(P, mark.id))[mark.i]; $('pipetext').textContent = `${W < 700 ? 'Торкніться рослин.' : 'Торкніться рослин або проведіть по них.'} Позначено: ${m.keys.length}`; $('pipeok').hidden = true; }
  if (stamp) { $('pipetext').textContent = `${$('pipesel').hidden ? `${stamp.name}: торкніться` : 'Торкніться'} місця, де посадити${stamp.n ? `. Уже ${stamp.n}` : ''}`; $('pipeok').hidden = true; $('pipeno').textContent = 'Готово'; } $('ruler').setAttribute('aria-pressed', String(!!trace?.ruler)); $('pick').setAttribute('aria-pressed', String(!hand && !trace && !framing && !stamp)); $('pipeok').textContent = trace?.ruler ? 'Заново' : 'Готово'; $('pipeno').textContent = stamp || mark ? 'Готово' : trace?.ruler ? 'Закрити' : 'Скасувати';
  if (trace?.ruler) { const n = trace.pts.length; $('pipetext').textContent = n > 1 ? `${n > 2 ? 'Разом' : 'Відстань'}: ${nf(lineLength(trace.pts))} м` : n ? 'Торкніться другої точки' : 'Рулетка: торкніться першої точки'; $('pipeok').hidden = n < 2; }
  else if (trace) { $('pipeok').hidden = false; $('pipetext').textContent = trace.pts.length ? `Труба: ${nf(lineLength(trace.pts))} м. Торкніться наступної точки` : 'Торкніться бака, крана або іншої труби'; $('pipeok').disabled = trace.pts.length < 2; }
  $('pname').textContent = P.name; $('undo').disabled = !undo.length; $('redo').disabled = !redo.length;
}
/** Вибір у плашці над планом: що саджати поштучно або який сорт позначати. */
function pickBar() {
  const e = $('pipesel'), s = mark && M.byId(P, mark.id), l = s?.marks ? s.marks.map((m, i) => [i, `${i + 1}. ${m.name}`]) : stamp && !stamp.part && FRUIT.some(k => k.name === stamp.name) ? FRUIT.filter(k => k.type === stamp.type).map(k => [k.name, k.name]) : [];
  e.hidden = !l.length; const h = l.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join(''); if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; } if (l.length) e.value = mark ? mark.i : stamp.name;
}
/** Лунки поруч із відрізком a–b у координатах плану. */
function holesNear(a, b) {
  const s = M.byId(P, mark.id), r = M.absRect(P, M.byId(P, s.bedId)), tap = a === b, l = M.holesOf(P, s).map(h => { const c = [r.x + h.x, r.y + h.y]; return { key: h.key, d: tap ? dist(c, a) : dist(c, nearest(c, a, b)) }; });
  const lim = tap ? Math.max(Math.max(s.rowSpacing, s.holeSpacing) * .55, (touch ? 20 : 12) / view.s) : Math.min(s.rowSpacing, s.holeSpacing) * .5;
  const near = l.filter(h => h.d <= lim); return (tap ? near.sort((x, y) => x.d - y.d).slice(0, 1) : near).map(h => h.key);
}
function paintMark(keys, off) {
  const s = M.byId(P, mark.id), k = new Set(keys); s.marks.forEach(m => { if (m.at.some(q => k.has(q))) m.at = m.at.filter(q => !k.has(q)); }); if (!off) s.marks[mark.i].at.push(...k);
}
const hhmm = t => t === null ? '—' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let sunDay = {};
function sunBar() {
  $('sunbar').hidden = !sun.on; $('sun').setAttribute('aria-pressed', String(sun.on)); if (!sun.on) { cancelAnimationFrame(sunPlay); sunPlay = 0; return; }
  const y = sunDate(0).getFullYear(), days = new Date(y, sun.m, 0).getDate(); sun.d = Math.min(sun.d, days); $('sund').max = days; $('sunm').value = sun.m; $('sund').value = sun.d; $('sunt').value = sun.t; $('sunclock').textContent = hhmm(sun.t); $('sunrun').setAttribute('aria-label', sunPlay ? 'Пауза' : 'Показати добу'); $('sunrun').title = sunPlay ? 'Пауза' : 'Показати добу'; $('sunrun').dataset.on = sunPlay ? '1' : '';
  const key = [...place(), y, sun.m, sun.d].join(); if (sunDay.key !== key) sunDay = { key, ...dayLight(...place(), t => sunDate(t)) };
  const l = sunDay, s = sunNow();
  $('suninfo').textContent = `Схід ${hhmm(l.up)}, захід ${hhmm(l.down)}. ${s.alt > 0 ? `Сонце ${nf(s.alt, 0)}° над обрієм` : 'Сонце за обрієм'}${P.plot.geo ? '' : '. Місце приблизне: обведіть ділянку на мапі'}`;
}
/** Таймлапс: рівно одна доба від поточної години. День іде близько 80 хв за секунду, глибока ніч утричі швидше. */
function sunStart() {
  let left = 1440, was = performance.now();
  const step = now => {
    const go = Math.min(left, Math.min(100, Math.max(0, now - was)) / 1000 * (sunNow().alt < -6 ? 240 : 80)); was = now; left -= go; sun.t = (sun.t + go) % 1440;
    sunPlay = left > 1e-6 ? requestAnimationFrame(step) : 0; if (!sunPlay) sun.t = Math.round(sun.t) % 1440; sunBar(); paint();
  };
  sunPlay = requestAnimationFrame(step); sunBar();
}
function sunStop() { cancelAnimationFrame(sunPlay); sunPlay = 0; sun.t = Math.floor(sun.t); sunBar(); paint(); }
const sunSet = o => { Object.assign(sun, o); sunBar(); refresh(false); };
function fit(content = false) {
  let r = { x: 0, y: 0, w: P.plot.w, h: P.plot.h }; const far = shaping ? [] : P.objects.filter(o => M.outside(P, o)).map(o => M.absRect(P, o));
  if (content ? P.objects.length : far.length) {
    const a = content ? P.objects.map(o => M.absRect(P, o)) : [r, ...far], x = Math.min(...a.map(k => k.x)), y = Math.min(...a.map(k => k.y));
    r = { x, y, w: Math.max(...a.map(k => k.x + k.w)) - x, h: Math.max(...a.map(k => k.y + k.h)) - y };
  }
  const top = W < 500 ? 34 : 60, side = P.plot.outline ? 34 : W < 700 ? 13 : 40, s = Math.max(.2, Math.min((W - side * 2) / r.w, (H - top - 34) / r.h, 200));
  view = { s, x: r.x + r.w / 2 - W / 2 / s, y: r.y + r.h / 2 - (H + top - 34) / 2 / s }; refresh(false);
}
function zoom(k, cx = W / 2, cy = H / 2) {
  const s = Math.min(600, Math.max(.2, view.s * k)), wx = view.x + cx / view.s, wy = view.y + cy / view.s;
  view = { s, x: wx - cx / s, y: wy - cy / s }; refresh(false);
}
function reveal() {
  const r = M.absRect(P, get()), x = (r.x - view.x) * view.s, y = (r.y - view.y) * view.s;
  if (x + r.w * view.s < 40 || y + r.h * view.s < 80 || x > W - 60 || y > H - 60) { view.x = r.x + r.w / 2 - W / 2 / view.s; view.y = r.y + r.h / 2 - H / 2 / view.s; }
}
const resizeWatch = new ResizeObserver(() => {
  const first = !W, d = devicePixelRatio || 1;
  W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * d); cv.height = Math.round(H * d);
  if (first && P) fit(true); else paint();
});

/* ---------- жести ---------- */
const pts = new Map(); let drag = null, pinch = null;
const pos = e => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
const world = q => ({ x: view.x + q.x / view.s, y: view.y + q.y / view.s });
const inside = (o, w) => {
  const slack = (touch ? 14 : 8) / view.s;
  if (o.type === 'pipe') return segments(o.points).some(([a, b]) => dist([w.x, w.y], nearest([w.x, w.y], a, b)) <= slack);
  if (M.isRound(o)) { const r = M.absRect(P, o), d = Math.hypot(w.x - r.x - r.w / 2, w.y - r.y - r.h / 2); return d <= (o.type === 'sprinkler' ? slack * 1.4 : Math.max(r.w / 2, slack)); }
  const r = M.absRect(P, o); return w.x >= r.x && w.x <= r.x + r.w && w.y >= r.y && w.y <= r.y + r.h; };
function hit(w) {
  const rev = [...P.objects].reverse().filter(o => free(o) && inside(o, w));
  for (const t of ['note', 'part', 'tap', 'sprinkler', 'tank', 'pipe']) { const o = rev.find(k => k.type === t); if (o) return o; }
  return M.stackOf(P).reverse().find(o => rev.includes(o)) || null; // клацання вибирає те, що видно зверху
}
function hitHandle(q) {
  const o = get(); if (!o || !free(o) || o.type === 'part' || still(o) || M.pinned(P, o)) return null;
  if (o.type === 'pipe') { const k = knots(o, view).map(h => ({ ...h, d: Math.hypot(h.x - q.x, h.y - q.y) })).sort((a, b) => a.d - b.d || (a.mid ? 1 : -1))[0]; return k.d <= (touch ? 22 : 10) ? { ...k, knot: true, kx: 1, ky: 1 } : null; }
  const r = M.absRect(P, o), w = world(q), lim = touch ? 24 : 10;
  const best = handles(r, view, gap()).map(h => ({ ...h, d: Math.hypot(h.x - q.x, h.y - q.y) })).sort((a, b) => a.d - b.d)[0];
  if (best.d > lim) return null;
  if (touch && inside(o, w) && Math.min(r.w, r.h) * view.s < 48) return null; // малу грядку легше посунути, ніж розтягнути
  return best;
}
/** Прив'язка: спершу до ребер сусідів (8 px), інакше до сітки. */
function snapper(o) {
  const xs = [0, P.plot.w], ys = [0, P.plot.h], sec = !!o && M.isSection(o), bed = sec && M.byId(P, o.bedId);
  const list = sec ? [bed, ...M.sectionsOf(P, o.bedId).filter(s => s !== o)] : P.objects.filter(k => k !== o && k.parentId !== o?.id && k.type !== 'pipe' && k.type !== 'sprinkler');
  for (const k of list) { const r = M.absRect(P, k); xs.push(r.x, r.x + r.w); ys.push(r.y, r.y + r.h); }
  const g = grid(), u = sec ? M.absRect(P, bed) : { x: 0, y: 0 };
  const one = (arr, base) => v => {
    if (g) { const near = arr.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); if (Math.abs(near - v) * view.s < 8) return { v: near, d: Math.abs(near - v), edge: 1 }; }
    const q = g ? base + Math.round((v - base) / g) * g : v; return { v: q, d: Math.abs(q - v), edge: 0 };
  };
  return { x: one(xs, u.x), y: one(ys, u.y) };
}
/** Точка труби: чіпляється до баків, кранів, труб і розподільчих ліній, інакше до сітки. */
function snapPoint(q, skip) {
  const w = [world(q).x, world(q).y]; let best = null;
  for (const n of irrigation(P).nodes) if (n.id !== skip) for (const c of [n.pts[0], n.pts.at(-1), ...(n.pts.length > 1 ? segments(n.pts).map(([a, b]) => nearest(w, a, b)) : [])]) { const d = dist(c, w); if (d * view.s < (touch ? 18 : 11) && (!best || d < best.d - .03)) best = { d, c }; }
  if (best) return best.c.map(v => round(v));
  const g = grid(); return w.map(v => round(g ? Math.round(v / g) * g : v));
}
/** Точка рулетки: чіпляється до кутів, центрів і країв, але не до сітки, щоб не округлювати відстань. */
function rulerPoint(q) {
  const w = [world(q).x, world(q).y], spots = [], edges = [], ring = l => { spots.push(...l); l.forEach((a, i) => edges.push([a, l[(i + 1) % l.length]])); };
  ring(M.plotPoly(P));
  for (const o of P.objects) if (!layerOf(o).hide) { const r = M.absRect(P, o); if (o.points) { spots.push(...o.points); edges.push(...segments(o.points)); } else if (M.isRound(o)) spots.push([r.x + r.w / 2, r.y + r.h / 2]); else ring(rectPoly(r.x, r.y, r.w, r.h)); }
  for (const [l, lim] of [[spots, touch ? 18 : 10], [edges.map(([a, b]) => nearest(w, a, b)), touch ? 12 : 7]]) {
    const b = l.reduce((m, c) => { const d = dist(c, w); return d < m.d ? { d, c } : m; }, { d: lim / view.s }); if (b.c) return b.c.map(v => round(v));
  }
  return w.map(v => round(v));
}
const tracePoint = q => trace.ruler ? rulerPoint(q) : snapPoint(q);
function setRuler(on) { if (on) { setHand(false); clearModes(); shaping = false; sel = null; trace = { ruler: true, pts: [], cur: null }; } else { trace = null; cv.style.cursor = ''; } refresh(); }
/** Кут ділянки під вказівником. */
function hitCorner(q) { const k = corners(P, view).map(h => ({ ...h, d: Math.hypot(h.x - q.x, h.y - q.y) })).sort((a, b) => a.d - b.d || (a.mid ? 1 : -1))[0]; return k.d <= (touch ? 24 : 12) ? k : null; }
/** Новий контур; false, якщо він неможливий. Зсув початку координат компенсуємо виглядом. */
function reshape(pts) { const bad = M.outlineProblem(pts); if (bad) { toast(bad); return false; } edit(() => { const d = M.setOutline(P, pts); view.x -= d.x; view.y -= d.y; }); return true; }
function setFrame(on) { if (on) { setHand(false); trace = null; shaping = false; sel = null; clearModes(); } framing = on; cv.style.cursor = ''; refresh(); }
/** Садити однакові дерева чи кущі дотиками по плану. */
function setStamp(s) { setHand(false); trace = null; shaping = false; sel = null; clearModes(); stamp = s && { type: s.type, name: s.name, d: s.d, n: 0 }; if (s && P.layers.garden) edit(() => { delete P.layers.garden; }); cv.style.cursor = ''; refresh(); }
const framed = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
/** Дерева, кущі й дрібниці досить накрити серединою, решту треба обвести повністю. */
const inBand = r => P.objects.filter(o => {
  if (!free(o) || still(o)) return false; const k = M.absRect(P, o), x = k.x + k.w / 2, y = k.y + k.h / 2;
  return M.isRound(o) || ['tank', 'note'].includes(o.type) ? x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h : k.x >= r.x - .05 && k.y >= r.y - .05 && k.x + k.w <= r.x + r.w + .05 && k.y + k.h <= r.y + r.h + .05;
}).map(o => o.id);
function endFrame(b) {
  band = null; if (b.w * view.s < 8 || b.h * view.s < 8) return refresh();
  const g = grid(), q = v => round(g ? Math.round(v / g) * g : v, 2), z = { x: q(b.x), y: q(b.y), w: q(b.x + b.w) - q(b.x), h: q(b.y + b.h) - q(b.y) };
  setGroup([...multi, ...inBand(b)]); zone = z.w > .2 && z.h > .2 ? z : null; framing = false; sel = null; $('panel').scrollTop = 0; if (W < 700) document.querySelector('main').classList.remove('shut'); refresh();
}
function toggleIn(id) { const cur = sel && !M.isSection(get()) ? [sel] : []; sel = null; zone = null; const l = [...multi, ...cur]; setGroup(l.includes(id) ? l.filter(i => i !== id) : [...l, id]); refresh(); }
const plantArea = () => zone || (get()?.type === 'cover' ? M.absRect(P, get()) : null);
function endTrace(ok) {
  if (trace?.ruler) return setRuler(ok);
  const t = trace; trace = null; cv.style.cursor = '';
  if (ok && t?.pts.length > 1) { edit(() => { sel = M.addPipe(P, t.pts, PIPE_KINDS[t.kind || 'pe'].d, { kind: t.kind || 'pe' }).id; }); select(sel); } else refresh();
}
const pick2 = (a, b, size) => a.edge >= b.edge && (a.edge > b.edge || a.d <= b.d || !a.edge) ? a.v : b.v - size;
function moveDrag(q) {
  const dx = (q.x - drag.at.x) / view.s, dy = (q.y - drag.at.y) / view.s;
  if (drag.mode === 'mark') { const b = world(q), a = drag.last; drag.last = [b.x, b.y]; paintMark(holesNear(a, drag.last), drag.off); return refresh(); }
  if (drag.mode === 'pan') { view.x = drag.view.x - dx; view.y = drag.view.y - dy; return refresh(false); }
  if (drag.mode === 'frame') { band = framed(world(drag.at), world(q)); return refresh(false); }
  if (drag.mode === 'measure') { trace.pts = [drag.start, rulerPoint(q)]; trace.cur = null; return refresh(false); }
  P = JSON.parse(drag.before);
  if (drag.mode === 'group') { const g = grid(), k = v => g ? Math.round(v / g) * g : v; M.moveGroup(P, multi, k(dx), k(dy)); return refresh(); }
  if (drag.mode === 'corner') {
    const l = M.plotPoly(P).map(k => [...k]), { i, mid } = drag.corner, g = grid(), w = [drag.at0[0] + dx, drag.at0[1] + dy].map((v, k) => {
      const near = g ? l.filter((_, j) => mid || j !== i).map(k2 => k2[k]).find(u => Math.abs(u - v) * view.s < 8) : undefined; return round(near ?? (g ? Math.round(v / g) * g : v), 2); });
    if (mid) l.splice(i, 0, w); else l[i] = w;
    drag.pts = l; P.plot.outline = l; return refresh();
  }
  const o = M.byId(P, drag.id), r = drag.rect;
  if (drag.handle?.knot) {
    const c = snapPoint(q, o.id), { i, mid } = drag.handle; mid ? o.points.splice(i, 0, c) : o.points[i] = c; return refresh();
  }
  const s = snapper(o);
  let { x, y, w, h } = r;
  if (drag.mode === 'move') {
    if (Math.abs(dx) * view.s > 2) x = pick2(s.x(r.x + dx), s.x(r.x + dx + w), w);
    if (Math.abs(dy) * view.s > 2) y = pick2(s.y(r.y + dy), s.y(r.y + dy + h), h);
  } else {
    const { kx, ky } = drag.handle, m = M.MIN_SIZE;
    if (kx === 2) w = Math.max(m, s.x(r.x + r.w + dx).v - r.x);
    if (kx === 0) { x = Math.min(r.x + r.w - m, s.x(r.x + dx).v); w = r.x + r.w - x; }
    if (ky === 2) h = Math.max(m, s.y(r.y + r.h + dy).v - r.y);
    if (ky === 0) { y = Math.min(r.y + r.h - m, s.y(r.y + dy).v); h = r.y + r.h - y; }
    if (M.isRound(o)) { // круг росте від протилежного боку
      const D = kx === 1 ? h : ky === 1 ? w : Math.max(w, h);
      x = kx === 0 ? r.x + r.w - D : kx === 1 ? r.x + (r.w - D) / 2 : r.x; y = ky === 0 ? r.y + r.h - D : ky === 1 ? r.y + (r.h - D) / 2 : r.y; w = h = D;
    }
    if (M.isSection(o)) { // край секції не виходить за грядку
      const b = M.absRect(P, M.byId(P, o.bedId)), x2 = Math.min(x + w, b.x + b.w), y2 = Math.min(y + h, b.y + b.h);
      x = Math.max(x, b.x); y = Math.max(y, b.y); w = x2 - x; h = y2 - y;
    }
  }
  M.setRect(P, o, { x, y, w, h }); refresh();
}
function endDrag(cancel) {
  if (!drag) return; const d = drag; drag = null;
  if (d.mode === 'pan' || !d.moved) return;
  if (d.mode === 'mark') { if (cancel) { P = JSON.parse(d.before); return refresh(); } return commit(d.before); }
  if (d.mode === 'frame') { const b = band; band = null; return cancel || !b ? refresh() : endFrame(b); }
  if (d.mode === 'group') { if (cancel) { P = JSON.parse(d.before); return refresh(); } multi.forEach(i => M.reparent(P, M.byId(P, i))); setGroup(multi); zone = null; return commit(d.before); }
  if (d.mode === 'measure') { if (cancel) trace.pts = []; return refresh(false); }
  if (d.mode === 'corner') { P = JSON.parse(d.before); return cancel || !d.pts || !reshape(d.pts) ? refresh() : undefined; }
  if (cancel) { P = JSON.parse(d.before); return refresh(); }
  const o = get();
  if (o.type === 'pipe') { const pts = o.points.filter((q, i, l) => !i || dist(q, l[i - 1]) > .03); if (pts.length > 1) o.points = pts; else P = JSON.parse(d.before); }
  M.reparent(P, get()); commit(d.before);
}
cv.addEventListener('pointerdown', e => {
  if (e.button > 1) return;
  touch = e.pointerType !== 'mouse';
  document.activeElement?.blur?.(); cv.focus({ preventScroll: true });
  try { cv.setPointerCapture(e.pointerId); } catch { /* вказівник уже відпущено */ }
  const q = pos(e); pts.set(e.pointerId, q);
  if (pts.size === 2) {
    endDrag(true); const [a, b] = [...pts.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s: view.s, w: world({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }) }; return;
  }
  if (pts.size > 2) return;
  const corner = e.button === 0 && shaping && !hand && !trace && hitCorner(q), w = world(q), h = e.button === 0 && !trace && !hand && !shaping && !mark && hitHandle(q); let mode2 = 'pan', o = get();
  const top = e.button === 0 && !hand && !trace && !shaping && !stamp ? hit(w) : null, mine = top && (multi.includes(top.id) || multi.includes(top.parentId));
  if (mark) mode2 = e.button === 0 && !hand ? 'mark' : 'pan'; else if (corner) mode2 = 'corner'; else if (e.button === 0 && !hand && !trace && !shaping && !stamp && (framing || e.shiftKey)) mode2 = 'frame'; else if (mine) mode2 = 'group'; else if (stamp) mode2 = 'pan'; else if (trace?.ruler && !touch && !hand && e.button === 0) mode2 = 'measure';
  else if (h) mode2 = 'resize';
  else if (e.button === 0 && !trace && !hand && !shaping) {
    if (o && !free(o)) o = null;
    if (o && M.isSection(o) && inside(o, w)) { const b = M.byId(P, o.bedId); if (o.w >= b.w && o.h >= b.h) o = b; mode2 = 'move'; }
    else if (o && !M.isSection(o) && inside(o, w) && (hit(w) === o || TYPES[o.type].layer === 'covers' && !hit(w))) mode2 = 'move';
    else if (!touch && (o = hit(w)) && o.type !== 'cover') mode2 = 'move'; // газон спершу вибирають, інакше не посунути план
  }
  if (mode2 === 'move' && (still(o) || M.pinned(P, o))) mode2 = 'pan';
  if (mode2 === 'group' && multi.every(i => M.pinned(P, M.byId(P, i)))) mode2 = 'pan';
  const first = mode2 === 'mark' && holesNear(...Array(2).fill([w.x, w.y])), off = first && !!M.byId(P, mark.id).marks[mark.i]?.at.includes(first[0]);
  drag = { mode: mode2, off, last: [w.x, w.y], at: q, view: { ...view }, moved: false, corner, at0: corner && [view.x + corner.x / view.s, view.y + corner.y / view.s], start: mode2 === 'measure' && rulerPoint(q), handle: h, id: o?.id, rect: o && M.absRect(P, o), before: JSON.stringify(P) };
});
cv.addEventListener('pointermove', e => {
  const q = pos(e);
  if (!pts.has(e.pointerId)) {
    if (trace && (trace.ruler ? !trace.done : trace.pts.length)) { trace.cur = tracePoint(q); refresh(false); }
    if (stamp) { stamp.at = world(q); cv.style.cursor = 'crosshair'; return refresh(false); }
    if (framing || mark) { cv.style.cursor = 'crosshair'; return; }
    if (hand) cv.style.cursor = 'grab'; else if (trace) cv.style.cursor = 'crosshair';
    else if (shaping && P) cv.style.cursor = hitCorner(q) ? 'move' : 'grab';
    else if (e.pointerType === 'mouse' && P) { const h = hitHandle(q), o = hit(world(q)); cv.style.cursor = h?.knot ? 'move' : h ? ({ '00': 'nwse', 22: 'nwse', 20: 'nesw', '02': 'nesw', 10: 'ns', 12: 'ns' }[`${h.kx}${h.ky}`] || 'ew') + '-resize' : o && !M.pinned(P, o) && (o.type !== 'cover' || o.id === sel) ? 'move' : 'grab'; }
    return;
  }
  pts.set(e.pointerId, q);
  if (pinch && pts.size >= 2) {
    const [a, b] = [...pts.values()], s = Math.min(600, Math.max(.2, pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d));
    view = { s, x: pinch.w.x - (a.x + b.x) / 2 / s, y: pinch.w.y - (a.y + b.y) / 2 / s }; return refresh(false);
  }
  if (!drag) return;
  if (!drag.moved) {
    if (Math.hypot(q.x - drag.at.x, q.y - drag.at.y) < (touch ? 8 : 3)) return;
    drag.moved = true;
    if (drag.mode === 'move' && drag.id !== sel && !M.isSection(get())) sel = drag.id;
    if (drag.mode === 'move') { sel = drag.id; clearModes(); }
    if (drag.mode === 'frame' && sel) { if (!M.isSection(get())) multi = [sel]; sel = null; }
  }
  moveDrag(q);
});
function up(e) {
  if (!pts.delete(e.pointerId)) return;
  if (pinch) { if (!pts.size) pinch = null; return; }
  const d = drag, cancel = e.type === 'pointercancel'; endDrag(cancel);
  if (d?.mode === 'measure' && d.moved) { if (trace) trace.done = true; return; }
  if (!d || d.moved || cancel || d.handle) return;
  if (hand || shaping) return;
  if (mark) { const w = world(d.at), a = [w.x, w.y], k = holesNear(a, a); if (k.length) edit(() => paintMark(k, d.off)); return; }
  if (stamp?.part) {
    const c = snapPoint(d.at), kind = stamp.part, L = irrigation(P).pipes.filter(n => segments(n.pts).some(([a, b]) => dist(c, nearest(c, a, b)) < .16)); let id;
    edit(() => { id = M.addObject(P, 'part', { x: c[0] - .15, y: c[1] - .15, w: .3, h: .3 }, kind === 'fit' ? 'Фітинг' : PARTS[kind].name, { kind, size: defThread(L.length ? Math.max(...L.map(n => n.o.d)) : 25) }).id; });
    if (!L.length) toast('Поставте на трубу: торкніться самої труби або її кінця'); return select(id);
  }
  if (stamp) { const w = world(d.at); edit(() => M.addPlant(P, stamp, [w.x, w.y].map(v => round(v, 2)))); stamp.n++; if (!touch) stamp.at = null; return refresh(); }
  if (d.mode === 'frame') { const o = hit(world(d.at)); return o ? toggleIn(o.id) : undefined; } // дотик додає або прибирає об'єкт
  if (trace) {
    if (trace.done) { trace.pts = []; trace.done = false; }
    const c = tracePoint(d.at), last = trace.pts.at(-1); trace.cur = null;
    if (last && dist(last, c) < .03 && trace.ruler) { trace.done = trace.pts.length > 1; return refresh(false); }
    if (last && dist(last, c) < .03) return trace.pts.length > 1 ? endTrace(true) : undefined; // дотик по тій самій точці завершує
    trace.pts.push(c); return refresh(false);
  }
  const w = world(d.at), o = hit(w), cur = get(), J = mode === 'water' && (!o || !['part', 'tap', 'tank'].includes(o.type)) && irrigation(P).joints.filter(j => !j.part).map(j => ({ j, d: dist(j.at, [w.x, w.y]) * view.s })).sort((a, b) => a.d - b.d)[0];
  if (J && J.d < (touch ? 20 : 11)) { select(null); joint = J.j.at; return refresh(); }
  const curBed = cur && (cur.bedId || cur.id);
  if (o && o.type === 'bed' && curBed === o.id && !M.wholeSection(P, o)) { // другий дотик по грядці вибирає секцію
    const s = M.sectionsOf(P, o.id).reverse().find(k => inside(k, w)); return select(s && s.id !== sel ? s.id : o.id);
  }
  select(o?.id || null);
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); const q = pos(e); zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * (e.ctrlKey ? .01 : .0022)), q.x, q.y); }, { passive: false });

/* ---------- дії ---------- */
function setHand(v) { hand = v; if (v) { framing = false; stamp = null; } if (trace?.ruler) trace = null; $('hand').setAttribute('aria-pressed', String(v)); $('pick').setAttribute('aria-pressed', String(!v)); }
function setMode(m) { select(null); $('left').classList.toggle('plumb', m === 'water'); trace = null; mode = m; tab = m === 'water' ? 'water' : 'plan'; if (P.layers.water && m === 'water') edit(() => { delete P.layers.water; }); refresh(); }
const freeOut = () => { let i = 1; while (P.objects.some(o => o.name === `Споруда за межею ${i}`)) i++; return `Споруда за межею ${i}`; };
function add(key) {
  const [head2, kind] = key.split(':');
  if (head2 === 'part') { if (stamp?.part === kind) return setStamp(null); setStamp({ name: PARTS[kind].name, d: .3 }); stamp.part = kind; return refresh(); }
  if (head2 === 'pipe' && kind) { const same = trace?.kind === kind; setHand(false); shaping = false; clearModes(); sel = null; trace = same ? null : { kind, pts: [], cur: null }; return refresh(); }
  const preset = PRESETS[key], type = preset?.type || key;
  setHand(false); shaping = false; if (preset?.stamp) return stamp?.name === preset.name || preset.pick && FRUIT.find(k => k.name === stamp?.name)?.flower ? setStamp(null) : setStamp(FRUIT.find(k => k.name === (preset.pick || preset.name)) || preset); clearModes();
  if (key === 'outbuild') { edit(() => { sel = M.addObject(P, 'building', { x: round(P.plot.w + 1), y: round(Math.max(0, P.plot.h / 2 - 4)), w: 8, h: 8 }, freeOut(), { kind: 'house' }).id; }); select(sel); fit(); return toast('Перетягніть споруду туди, де вона стоїть насправді'); }
  const T = TYPES[type]; if (P.layers[T.layer]) edit(() => { delete P.layers[T.layer]; }); // щоб новий об'єкт було видно
  if (type === 'pipe') { if (trace && !trace.ruler) return endTrace(false); sel = null; trace = { pts: [], cur: null }; return refresh(); }
  trace = null;
  const w = Math.min(T.w, P.plot.w), h = Math.min(T.h, P.plot.h), flat = ['cover', 'path', 'note', 'sprinkler'].includes(type);
  const cx = Math.min(P.plot.w, Math.max(0, view.x + W / 2 / view.s)), cy = Math.min(P.plot.h, Math.max(0, view.y + H / 2 / view.s));
  const others = flat ? [] : P.objects.filter(o => ['bed', 'greenhouse', 'building', 'tree', 'bush', 'tank', 'tap'].includes(o.type)).map(o => M.absRect(P, o));
  const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  let rect = null;
  search: for (let k = 0; k <= 60; k++) for (let i = -k; i <= k; i++) for (const [a, b] of [[i, -k], [i, k], [-k, i], [k, i]]) {
    const r = { x: round(Math.round((cx - w / 2 + a * .5) * 2) / 2), y: round(Math.round((cy - h / 2 + b * .5) * 2) / 2), w, h };
    if (!M.onPlot(P, null, r)) continue;
    if (!others.some(o => hits(r, o))) { rect = r; break search; }
  }
  if (!rect) { rect = { x: Math.max(0, round(cx - w / 2, 1)), y: Math.max(0, round(cy - h / 2, 1)), w: Math.min(w, P.plot.w), h: Math.min(h, P.plot.h) }; toast('Поруч немає вільного місця: пересуньте об\'єкт'); }
  edit(() => { sel = M.addObject(P, type, rect, undefined, preset?.type === 'cover' && { material: key }).id; if (preset?.crop) { const b = get(); b.name = M.freeName(P, preset.name); M.addSection(P, b, preset.crop); } }); select(sel);
}
const geoMap = createMap({
  onMove: v => store.geo(P.id, v),
  onApply: (pts, fresh) => {
    const { outline, north, geo } = planFromMap(pts), g = ensureGeo(), near = !fresh && g && Math.max(...toPlan(g, pts[0]).map(Math.abs)) < 2000;
    if (near) { // та сама ділянка: система координат лишається, тож грядки не зсуваються відносно землі
      edit(() => { P.plot.geo = { ...g, show: true }; const d = M.setOutline(P, pts.map(q => toPlan(g, q))); view.x -= d.x; view.y -= d.y; });
      select(null); tab = 'plan'; fit(); return toast('Межі оновлено, об’єкти лишилися на своїх місцях');
    }
    const was = store.geo(P.id);
    if (fresh) { const own = P.varieties; if (timer) flush(); open(M.createProject({ name: 'Моя ділянка з мапи', year: new Date().getFullYear() + (new Date().getMonth() > 8) })); store.geo(P.id, was); P.varieties = own; }
    edit(() => { delete P.plot.geo; M.setOutline(P, outline); P.plot.north = north; P.plot.geo = geo; }); select(null); tab = 'plan'; fit();
    toast(fresh ? 'Створено нову ділянку за мапою' : 'Межі взято з мапи. Повернути можна стрілкою «Скасувати»');
  } });
/** Прив'язка до мапи; для планів, обведених до появи знімка, відновлюється зі збережених кутів. */
function ensureGeo() {
  if (P.plot.geo) return P.plot.geo;
  const l = store.geo(P.id)?.pts, o = P.plot.outline; if (!o || !(l?.length > 2)) return null;
  const { geo, outline } = planFromMap(l), mid = k => { const d = o.map((q, i) => q[k] - outline[i][k]).sort((a, b) => a - b); return d[d.length >> 1]; };
  return o.length === outline.length ? { ...geo, x: round(geo.x + mid(0)), y: round(geo.y + mid(1)) } : geo;
}
photo.onload = () => P && refresh(false);
photo.onfail = () => toast('Знімок не завантажується. Перевірте інтернет або відкрийте планувальник на своєму сайті');
const openMap = () => { if ($('dlg').open) $('dlg').close(); trace = null; clearModes(); const g = ensureGeo(), s = store.geo(P.id); refresh(); geoMap.open(g ? { ...s, pts: M.plotPoly(P).map(q => fromPlan(g, q)) } : s); };
const actions = {
  map: openMap,
  shape: () => { shaping = !shaping; trace = null; clearModes(); setHand(false); if (shaping) fit(); refresh(); },
  cutCorner: i => { const l = M.plotPoly(P).filter((_, k) => k !== +i); l.length > 2 && reshape(l); },
  square: () => { edit(() => { delete P.plot.outline; }); toast('Ділянка знову прямокутна'); },
  close: () => select(null),
  variety: () => { const o = plant() || get(); if (o && (M.isSection(o) || o.type === 'tree' || o.type === 'bush')) dbKey = cropKey(o); dbEdit = o?.variety || ''; dialog('db'); },
  sel: id => select(id),
  addSec: () => { const b = get(); let s; edit(() => { s = M.addSection(P, b); if (s && !M.wholeSection(P, b)) sel = s.id; }); s ? select(sel) : toast('Вільного місця немає: поділіть або зменште секцію'); },
  tab: id => { tab = id; shaping = false; $('panel').scrollTop = 0; refresh(); },
  photo: () => {
    const g = ensureGeo(); if (!g) { renderPanel(); $('layers').querySelector('[data-a=photo]').checked = false; openMap(); return toast('Обведіть ділянку на мапі, і знімок стане під план'); }
    if (!P.plot.geo?.show) photo.reset(); edit(() => { P.plot.geo = { ...g, show: !P.plot.geo?.show }; });
  },
  names: () => edit(() => { const l = P.labels ||= { hide: false, alpha: 1 }; l.hide = !l.hide; }),
  hide: k => edit(() => { const l = P.layers[k] ||= { hide: false, lock: false }; l.hide = !l.hide; if (sel && layerOf(get()).hide) sel = null; }),
  lock: k => edit(() => { const l = P.layers[k] ||= { hide: false, lock: false }; l.lock = !l.lock; }),
  dripAll: () => { edit(() => P.sections.forEach(s => { if (s.seasonId === P.activeSeasonId && !s.drip) s.drip = { ...M.DRIP }; })); toast('Крапельний полив увімкнено на всіх грядках'); },
  route: () => { let n; edit(() => { n = autoRoute(P); }); toast(n === null ? 'Спершу додайте бак або кран' : n ? `Прокладено труб: ${n}. Їх можна пересунути` : 'Усе вже під’єднано'); },
  unroute: () => { edit(() => { P.objects = P.objects.filter(o => o.type !== 'pipe'); }); toast('Труби прибрано. Повернути можна стрілкою «Скасувати»'); },
  copyList: async () => { try { await navigator.clipboard.writeText(irrigation(P).list.map(r => `${r[0]}: ${r[1]}`).join('\n')); toast('Список скопійовано'); } catch { toast('Браузер не дозволив копіювання'); } },
  dripCopy: () => { const s = plant(); edit(() => P.sections.forEach(k => { if (k.seasonId === s.seasonId && k.drip) k.drip = { ...s.drip, side: k.drip.side }; })); toast('Параметри стрічки застосовано до всіх грядок із поливом'); },
  bedIn: () => {
    const g = get(); let ok;
    edit(() => {
      const along = g.h >= g.w, m = Math.min(.5, g.w / 8, g.h / 8), len = (along ? g.h : g.w) - 2 * m, wid = Math.min(1.2, (along ? g.w : g.h) - 2 * m);
      const kids = M.children(P, g.id).filter(k => k.type === 'bed').map(k => along ? [k.x, k.x + k.w] : [k.y, k.y + k.h]);
      let at = m; const total = along ? g.w : g.h;
      while (at + wid <= total + 1e-6 && kids.some(([a, b]) => at < b && at + wid > a)) at = round(at + .1);
      if (at + wid > total + 1e-6) return;
      sel = M.addObject(P, 'bed', along ? { x: g.x + at, y: g.y + m, w: wid, h: len } : { x: g.x + m, y: g.y + at, w: len, h: wid }).id; ok = true;
    });
    ok ? select(sel) : toast('У теплиці немає місця для ще однієї грядки');
  },
  split: () => { const s = plant(); let n; edit(() => { n = M.splitSection(P, s); }); if (n) select(n.id); n ? toast('Поділено навпіл. Виберіть культуру для другої половини') : toast('Секція замала для поділу'); },
  marknew: () => {
    const s = plant(), e = $('f-marknew'), n = e.value.trim(); if (!n) { e.focus(); return toast('Спершу впишіть назву сорту'); } let i = (s.marks || []).findIndex(m => m.name.toLowerCase() === n.toLowerCase()); e.value = ''; typing.delete(e);
    if (i < 0) edit(() => { const l = s.marks ||= [], used = new Set(l.map(m => m.color)); i = l.push({ name: n, color: MARKS.find(c => !used.has(c)) || MARKS[l.length % MARKS.length], at: [] }) - 1; });
    startMark(s, i);
  },
  order: how => restack(how), tour: () => startTour(),
  mark: i => startMark(plant(), +i),
  markdel: i => { edit(() => { const s = plant(); s.marks.splice(+i, 1); if (!s.marks.length) delete s.marks; }); clearModes(); refresh(); },
  pin: () => { const o = get(), was = !!o.lock; edit(() => { if (was) delete o.lock; else o.lock = true; }); toast(was ? `${o.name}: відкріплено` : `${o.name}: закріплено, мишею не зсунути`); },
  gpin: () => { const l = multi.map(i => M.byId(P, i)), on = !l.every(o => o.lock); edit(() => l.forEach(o => { if (on) o.lock = true; else delete o.lock; })); toast(on ? `Закріплено: ${l.length}` : `Відкріплено: ${l.length}`); },
  rotate: () => { if (M.pinned(P, get())) return toast(HELD); edit(() => { const o = get(); M.rotate90(P, o); M.reparent(P, o); }); },
  dup: () => { edit(() => { sel = M.duplicate(P, get()).id; }); select(sel); },
  del: () => { if (M.pinned(P, get())) return toast(HELD); const o = get(), up = M.isSection(o) ? o.bedId : null; edit(() => M.removeItem(P, o.id)); select(up); toast('Видалено. Повернути можна стрілкою «Скасувати»'); },
  unplant: () => { const s = plant(); edit(() => M.removeItem(P, s.id)); toast('Посадку прибрано, грядка залишилася'); },
  season: () => dialog('season'), mode: m => setMode(m), jdone: () => select(null),
  gdup: () => { let l; edit(() => { l = M.duplicateGroup(P, multi); }); setGroup(l); zone = null; refresh(); toast('Копії вибрано: перетягніть їх, куди треба'); },
  gdel: () => { const l = multi.filter(i => !M.pinned(P, M.byId(P, i))), n = l.length, k = multi.length - n; if (!n) return toast(HELD); edit(() => l.forEach(i => M.removeItem(P, i))); select(null); toast(`Видалено: ${n}.${k ? ` Закріплених лишилося: ${k}.` : ''} Повернути можна стрілкою «Скасувати»`); },
  gclear: () => select(null),
  same: name => { select(null); setGroup(P.objects.filter(o => o.name === name && free(o)).map(o => o.id)); refresh(); },
  stampIt: () => setStamp(gar), more1: () => { const o = get(); setStamp({ type: o.type, name: o.name, d: o.w }); },
  garden: () => {
    const { spots } = M.plantSpots(P, plantArea(), gar); if (!spots.length) return toast('Немає вільного місця: зменште відстані або виберіть більшу площу');
    const ids = []; edit(() => { delete P.layers.garden; spots.forEach(q => ids.push(M.addPlant(P, gar, q).id)); }); select(null); setGroup(ids); refresh(); toast(`Посаджено: ${ids.length}. Кожне можна посунути окремо`);
  },
};
document.addEventListener('keydown', e => {
  if ($('dlg').open || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  const k = e.code, ctrl = e.ctrlKey || e.metaKey, o = get();
  if (ctrl && k === 'KeyZ') { e.preventDefault(); return e.shiftKey ? travel(redo, undo) : travel(undo, redo); }
  if (ctrl && k === 'KeyY') { e.preventDefault(); return travel(redo, undo); }
  if (ctrl && k === 'KeyS') { e.preventDefault(); return doSave(); }
  if (trace && (k === 'Enter' || k === 'Escape')) { e.preventDefault(); return endTrace(k === 'Enter'); }
  if (k === 'KeyM' && !ctrl) { e.preventDefault(); return setRuler(!trace?.ruler); }
  if (k === 'Escape' && !mark) return select(o && M.isSection(o) ? o.bedId : null);
  if (mark && (k === 'Enter' || k === 'Escape')) return endMark();
  if (stamp && k === 'Enter') return setStamp(null);
  if ((k === 'BracketRight' || k === 'BracketLeft') && !ctrl && !drag && !mark && orderIds().length) { e.preventDefault(); return restack(k === 'BracketRight' ? e.shiftKey ? 'top' : 'up' : e.shiftKey ? 'bottom' : 'down'); }
  if (multi.length && !drag && e.target === cv) {
    if (ctrl && k === 'KeyD') { e.preventDefault(); return actions.gdup(); }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); return actions.gdel(); }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k], g = grid() || .01;
    if (d) { e.preventDefault(); zone = null; return edit(() => M.moveGroup(P, multi, d[0] * g, d[1] * g)); }
  }
  if (!o || drag) return;
  if (ctrl && k === 'KeyD' && !M.isSection(o)) { e.preventDefault(); return actions.dup(); }
  if (e.target !== cv) return;
  if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); return actions.del(); }
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (d) { e.preventDefault(); if (M.pinned(P, o)) return toast(HELD); const g = grid() || .01; edit(() => { const r = M.absRect(P, o); M.setRect(P, o, { ...r, x: r.x + d[0] * g, y: r.y + d[1] * g }); M.reparent(P, o); }); }
});

/* ---------- панель ---------- */
const num = (k, t, v, unit = 'м') => `<label class="f">${t}, ${unit}<input id="f-${k}" data-k="${k}" inputmode="${k.startsWith('offset') ? 'text' : 'decimal'}" autocomplete="off" value="${nf(v, 3).replace(/\s/g, '')}"></label>`;
const txt = (k, t, v, ph = '') => `<label class="f full">${t}<input id="f-${k}" data-k="${k}" autocomplete="off" maxlength="80" value="${esc(v)}" placeholder="${ph}"></label>`;
const btn = (a, t, c = '', id = '') => `<button data-a="${a}" data-id="${id}" class="${c}">${t}</button>`;
const big = (h, p) => `<div class="big"><div><b>${nf(h)}</b>${plural(h, 'лунка', 'лунки', 'лунок')}</div><div><b>${nf(p)}</b>${plural(p, 'рослина', 'рослини', 'рослин')}</div></div>`;
const item = (id, color, t, r, sq) => `<button data-a="sel" data-id="${id}"><i class="${sq ? 'sq' : ''}" style="background:${color}"></i><span>${esc(t)}</span><small>${r}</small></button>`;
const secItems = b => M.sectionsOf(P, b.id).map(s => item(s.id, s.color, M.label(s), `${nf(M.layoutOf(P, s).plants)} росл.`)).join('');
const warnBox = ids => { const w = M.warnings(P).filter(k => !ids || ids.has(k.id)); return w.length ? `<h3>Варто перевірити</h3><div class="list warn">${w.slice(0, 30).map(k => btn('sel', `<span>${esc(k.text)}</span>`, '', k.id)).join('')}</div>` : ''; };
const crops = t => t.crops.length ? `<table><tr><th>Культура</th><th>Лунок</th><th>Рослин</th></tr>${t.crops.map(c => `<tr><td><i style="background:${c.color}"></i>${esc(c.name)}</td><td>${nf(c.holes)}</td><td>${nf(c.plants)}</td></tr>`).join('')}</table>` : '';
const opts = (set, cur) => Object.entries(set).map(([k, m]) => `<option value="${k}" ${k === String(cur) ? 'selected' : ''}>${m.name || m}</option>`).join('');
const pickr = (k, t, set, cur) => `<label class="f">${t}<select id="f-${k}" data-k="${k}">${opts(set, cur)}</select></label>`;
const table = (h, rows) => `<table><tr>${h.map(t => `<th>${t}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
const m2 = v => `${nf(v, 1)} м²`;
const range = y => y ? `${nf(y.lo, y.hi < 10 ? 1 : 0)}${y.hi - y.lo > .05 ? `–${nf(y.hi, y.hi < 10 ? 1 : 0)}` : ''} ${y.unit}` : '';
const tallTypes = ['building', 'greenhouse', 'tree', 'bush', 'tank'];
const MARKS = ['#2f6fde', '#8e44ad', '#0f8f86', '#d81b77', '#2c3e50', '#b8860b', '#e0561b', '#5b7f00', '#0089b3', '#7a4b3a'];
const ORDER = [['top', 'На самий верх', '<path d="M5 4h14M12 20V9M7 13l5-5 5 5"/>', 'Shift + ]'], ['up', 'Вище', '<path d="M12 19V6M6 11l6-6 6 6"/>', ']'], ['down', 'Нижче', '<path d="M12 5v13M6 13l6 6 6-6"/>', '['], ['bottom', 'На самий низ', '<path d="M5 20h14M12 4v11M7 11l5 5 5-5"/>', 'Shift + [']];
const orderIds = () => multi.length ? multi.filter(i => M.stacks(M.byId(P, i))) : sel && M.stacks(get()) ? [sel] : [];
const orderBtns = () => ORDER.map(([k, t, d, key]) => `<button data-a="order" data-id="${k}" aria-label="${t}" title="${t} (${key})" ${orderIds().length ? '' : 'disabled'}>${svg(d)}</button>`).join('');
const orderRow = () => orderIds().length ? `<div class="orderp"><span>Порядок</span>${orderBtns()}</div>` : '';
function restack(how) {
  const ids = orderIds(); if (!ids.length) return; const b = JSON.stringify(P);
  if (M.restack(P, ids, how)) return commit(b);
  toast({ top: 'Уже на самому верху', bottom: 'Уже на самому низу', up: 'Вище немає нічого, з чим є перетин', down: 'Нижче немає нічого, з чим є перетин' }[how]);
}
function startMark(s, i) {
  setHand(false); trace = null; shaping = false; clearModes(); mark = { id: s.id, i }; if (P.layers.beds) edit(() => { delete P.layers.beds; });
  if (W < 700 && !document.querySelector('main').classList.contains('shut')) $('grip').click();
  requestAnimationFrame(() => requestAnimationFrame(() => { if (!mark) return; const b = M.absRect(P, M.byId(P, s.bedId)), top = 70, k = Math.min((W - 90) / s.w, (H - top - 40) / s.h, 160); view = { s: k, x: b.x + s.x + s.w / 2 - W / 2 / k, y: b.y + s.y + s.h / 2 - (H + top - 40) / 2 / k }; refresh(); }));
  refresh();
}
function endMark() { clearModes(); if (W < 700 && document.querySelector('main').classList.contains('shut')) $('grip').click(); refresh(); }
/** «ряд 1: 1–4, 7» для кожного ряду, щоб сорт можна було знайти на грядці. */
function whereText(keys) {
  const rows = {}; keys.forEach(k => { const [r, n] = k.split(':').map(Number); (rows[r] ||= []).push(n + 1); });
  return Object.entries(rows).sort((a, b) => a[0] - b[0]).map(([r, l]) => { l.sort((a, b) => a - b); const out = []; l.forEach(n => { const q = out.at(-1); if (q && n === q[1] + 1) q[1] = n; else out.push([n, n]); }); return `ряд ${+r + 1}: ${out.map(([a, b]) => a === b ? a : `${a}–${b}`).join(', ')}`; }).join('; ');
}
function marksHTML(s) {
  const l = M.marksOf(P, s), left = s.direction === 90;
  return `<h3>Де який сорт</h3><p class="dim">${l.length ? `Ряди рахуються ${left ? 'зліва направо, рослини в ряді згори вниз' : 'згори вниз, рослини в ряді зліва направо'}.` : 'Впишіть сорт і торкніться рослин, де він росте. Решта вважається сортом, вказаним вище.'}</p>
  ${l.map((m, i) => `<div class="mark ${mark?.i === i ? 'on' : ''}"><i style="background:${m.color}">${i + 1}</i><button data-a="mark" data-id="${i}"><b>${esc(m.name)}</b> × ${nf(m.keys.length * s.plantsPerHole)}<small>${m.keys.length ? whereText(m.keys) : 'ще не позначено, торкніться тут'}</small></button><button class="cut" data-a="markdel" data-id="${i}" aria-label="Прибрати ${esc(m.name)}">×</button></div>`).join('')}
  <div class="markadd"><input id="f-marknew" list="vars" maxlength="80" autocomplete="off" placeholder="Назва сорту" aria-label="Назва сорту для позначення">${btn('marknew', 'Позначити', 'main')}</div>`;
}
const noteBox = (o, t) => `<label class="f full note">${t}<textarea id="f-note" data-k="note" maxlength="5000" placeholder="Що завгодно: коли посаджено, чим підживлено, де куплено">${esc(o.note || '')}</textarea></label>`;
const cropOpts = cur => [['Овочі та ягоди', k => !k.flower], ['Квіти', k => k.flower]].map(([t, f]) => `<optgroup label="${t}">${CROPS.filter(f).map(k => `<option value="${k.id}" ${k.id === cur ? 'selected' : ''}>${k.name}${k.note ? ` (${k.note})` : ''}</option>`).join('')}</optgroup>`).join('');
const kindGroups = [['Дерева', k => k.type === 'tree'], ['Кущі', k => k.type === 'bush' && !k.flower], ['Квіти', k => k.flower]];
const kindOpts = (cur, only) => kindGroups.map(([t, f]) => [t, FRUIT.filter(k => f(k) && (!only || k.type === only))]).filter(([, l]) => l.length).map(([t, l]) => `<optgroup label="${t}">${l.map(q => `<option value="${q.name}" ${q.name === cur ? 'selected' : ''}>${q.name}${q.note ? ` (${q.note})` : ''}</option>`).join('')}</optgroup>`).join('');
const HELD = 'Об’єкт закріплено. Натисніть замок у властивостях, щоб відкріпити';
const pinBtn = o => `<button class="pin" data-a="pin" aria-pressed="${!!o.lock}" aria-label="Закріпити" title="${o.lock ? 'Відкріпити' : 'Закріпити, щоб не зсунути'}">${svg(o.lock ? LOCK : UNLOCK)}</button>`;
const LOCK = '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', UNLOCK = '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7-2"/>';
const namesHTML = () => { const l = P.labels || { hide: false, alpha: 1 }; return `<div class="lay"><label><input type="checkbox" data-a="names" ${l.hide ? '' : 'checked'}><i style="background:#fffbf2;border:1px solid #b9b39f"></i>Підписи</label></div><label class="seen" ${l.hide ? 'hidden' : ''}><span>Видимість <b>${Math.round(l.alpha * 100)}%</b></span><input type="range" min="10" max="100" step="5" value="${Math.round(l.alpha * 100)}" data-names aria-label="Видимість підписів, %"></label>`; };
const layersHTML = () => namesHTML() + `<div class="lay"><label><input type="checkbox" data-a="photo" ${P.plot.geo?.show ? 'checked' : ''}><i style="background:#5d7a48"></i>Знімок</label></div>` + Object.entries(LAYERS).map(([k, n]) => { const l = P.layers[k] || {}; return `<div class="lay"><label><input type="checkbox" data-a="hide" data-id="${k}" ${l.hide ? '' : 'checked'}><i style="background:${LAYER_COLOR[k]}"></i>${n}</label><button data-a="lock" data-id="${k}" aria-pressed="${!!l.lock}" aria-label="Закріпити шар ${n}" title="${l.lock ? 'Відкріпити' : 'Закріпити, щоб не зсунути'}">${svg(l.lock ? LOCK : UNLOCK)}</button></div>`; }).join('');
const colorOf = o => o.type === 'building' ? BUILDINGS[o.kind].color : o.material ? MATERIALS[o.material].color : LAYER_COLOR[TYPES[o.type].layer];
const sizeOf = o => o.type === 'pipe' ? `${nf(lineLength(o.points))} м` : M.isRound(o) ? `⌀ ${nf(o.w)} м` : `${nf(o.w)} × ${nf(o.h)} м`;
const tabs = () => `<div class="tabs">${[['plan', 'Ділянка'], ['water', 'Полив'], ['mow', 'Покос']].map(([k, t]) => `<button data-a="tab" data-id="${k}" aria-pressed="${tab === k}">${t}</button>`).join('')}</div>`;
function waterHTML() {
  const t = irrigation(P), W = P.water;
  const zone = t.flow ? `<p class="dim">За один полив (${nf(W.minutes)} хв) піде ${nf(t.water, 0)} л.${t.volume ? ` У баках ${nf(t.volume)} л: ${t.volume >= t.water ? `вистачить на ${nf(Math.floor(t.volume / t.water))} ${plural(Math.floor(t.volume / t.water), 'полив', 'поливи', 'поливів')}` : `бракує ${nf(t.water - t.volume, 0)} л`}.` : ''} ${t.zones ? (t.zones > 1 ? `Подачі не вистачає на все одразу: поділіть полив щонайменше на ${t.zones} ${plural(t.zones, 'зону', 'зони', 'зон')}.` : 'Подачі вистачає на полив усього одразу.') : 'Впишіть подачу крана або насоса, щоб дізнатися, чи треба ділити полив на зони.'}</p>` : '';
  const groups = [...new Set(t.list.map(r => r[2]))], loose = t.joints.filter(j => j.part && j.bad);
  return `<div data-view="water">${mode === 'water' ? '' : tabs()}<h2>${mode === 'water' ? 'Водопровід' : 'Система поливу'}</h2>${mode === 'water' ? '<p class="dim">Виберіть зліва трубу й малюйте її точками. Арматуру ставте на трубу. Торкніться ромбика, щоб побачити або змінити фітинг.</p>' : `<div class="acts">${btn('mode', 'Відкрити схему водопроводу', 'main', 'water')}</div>`}
  <div class="big"><div><b>${nf(t.flow, 0)}</b>л/год на все</div><div><b>${nf(t.emitters)}</b>${plural(t.emitters, 'крапельниця', 'крапельниці', 'крапельниць')}</div></div>${zone}
  ${t.dry.length ? `<h3>Немає води</h3><div class="list warn">${t.dry.map(n => btn('sel', `<span>${esc(n.kind === 'drip' ? `${n.o.name}, ${M.label(n.s)}` : n.o.name)}: не під’єднано до бака чи крана</span>`, '', n.id)).join('')}</div>` : ''}
  ${loose.length ? `<h3>Не на трубі</h3><div class="list warn">${loose.map(j => btn('sel', `<span>${esc(j.part.name)}: поставте на трубу</span>`, '', j.part.id)).join('')}</div>` : ''}
  <div class="acts">${btn('dripAll', 'Полив на всі грядки', 'main')}${btn('route', 'Прокласти труби', 'main')}</div>
  <p class="dim">Або намалюйте трубу самі у «Водопроводі». Автоматичні труби йдуть найкоротшим шляхом в обхід грядок, але можуть перетнути доріжку.</p>
  <h3>Що купити</h3>${t.list.length ? groups.map(g => `<h4>${g}</h4>` + table(['Назва', 'Кількість'], t.list.filter(r => r[2] === g).map(r => [esc(r[0]), r[1]]))).join('') + `<p class="dim">ВР: внутрішня різьба, ЗР: зовнішня. Труби вказані із запасом ${nf(W.reserve)}%. Фітинги пораховано за схемою, перед покупкою звірте їх із тим, що є в магазині.</p>${t.zones > 1 && t.valves < t.zones ? `<p class="dim">Для ${t.zones} зон потрібно стільки ж кранів, а на схемі їх ${t.valves}.</p>` : ''}<div class="acts">${btn('copyList', 'Копіювати список')}${t.pipes.length ? btn('unroute', 'Прибрати всі труби', 'del') : ''}</div>` : '<p class="dim">Додайте бак або кран і увімкніть полив на грядках.</p>'}
  <h3>Умови</h3><div class="row"><label class="f">Подача води, л/год<input id="f-supply" data-k="supply" inputmode="decimal" autocomplete="off" placeholder="не задано" value="${W.supply ?? ''}"></label>${num('minutes', 'Тривалість', W.minutes, 'хв')}${num('reserve', 'Запас', W.reserve, '%')}${pickr('headerD', 'Труба біля грядок', Object.fromEntries(PIPES.map(d => [d, `${d} мм`])), W.headerD)}</div>
  <p class="dim">Подачу легко виміряти: 10-літрове відро за 1 хвилину це 600 л/год.</p>
  ${t.drips.length ? '<h3>По грядках</h3>' + table(['Грядка', 'Стрічка', 'л/год'], t.drips.map(n => [esc(`${n.o.name}${M.sectionsOf(P, n.o.id).length > 1 ? `, ${M.label(n.s)}` : ''}`), `${nf(n.d.tape, 1)} м`, nf(n.d.flow, 0)])) : ''}</div>`;
}
/** «1 год 25 хв»; до пів години з точністю до хвилини, довше до 5 хвилин. */
const hm = m => { const t = m < 30 ? Math.max(1, Math.round(m)) : Math.round(m / 5) * 5; return t < 60 ? `${t} хв` : `${Math.floor(t / 60)} год${t % 60 ? ` ${t % 60} хв` : ''}`; };
/** Час покосу одразу на вкладці «Ділянка». */
function mowCard(s) {
  return `<div class="card mow"><p>Один покіс, орієнтовно</p>${s.total > 1e-6 ? `<b>${hm(M.mowTime(P, s.total).total)}</b><div><span>Площа покосу</span><strong>${m2(s.total)}</strong></div>` : '<p class="dim">Косити поки нічого. Додайте на план газон або виберіть основу ділянки «Газон» чи «Трава».</p>'}<div class="acts">${btn('tab', s.total > 1e-6 ? 'Косарка й розрахунок' : 'Вибрати основу ділянки', '', 'mow')}</div></div>`;
}
function mowHTML() {
  const s = M.surfaces(P), T = M.mowTime(P, s.total), W2 = P.mowing, K = MOWERS[W2.model], long = a => a > 1e-6 ? ` · ${hm(M.mowTime({ ...P, mowing: { ...W2, bag: 0 } }, a).total)}` : '', part = (t, l, sum) => l.length ? `<h3>${t}: ${m2(sum)}</h3><div class="list">${l.map(r => r.id ? item(r.id, MATERIALS[r.material].color, r.name, m2(r.area) + long(r.area), 1) : `<button disabled style="opacity:1"><i class="sq" style="background:${MATERIALS[r.material].color}"></i><span>${r.name}</span><small>${m2(r.area)}${long(r.area)}</small></button>`).join('')}</div>` : '';
  const by = {}; s.rows.forEach(r => { if (!MATERIALS[r.material].mow && r.type !== 'base') by[r.material] = (by[r.material] || 0) + r.area; });
  return `<div data-view="mow">${tabs()}<h2>Покос</h2><div class="big"><div><b>${nf(s.lawn, 1)}</b>м² газону</div><div><b>${nf(s.path, 1)}</b>м² доріжок</div></div>
  ${s.total > 1e-6 ? `<div class="card mow"><p>Один покіс, орієнтовно</p><b>${hm(T.total)}</b><div><span>Площа покосу</span><strong>${m2(s.total)}</strong></div><div><span>Ходьба, ${nf(T.distance / 1000, 1)} км</span><strong>${hm(T.walk)}</strong></div>${T.bags ? `<div><span>Травозбірник × ${nf(T.bags)}</span><strong>${hm(T.bagTime)}</strong></div>` : ''}</div>` : '<p class="dim">Косити поки нічого: додайте газон або виберіть основу ділянки «Газон» чи «Трава».</p>'}
  ${K.area && s.total > K.area ? `<div class="list warn"><button disabled style="opacity:1"><span>Для ${K.name} вказано рекомендовану площу до ${nf(K.area)} м², а тут ${nf(s.total, 0)} м². Краще косити частинами, з перервами для двигуна.</span></button></div>` : ''}
  <div class="f full" style="margin-top:12px">${pickr('mowmodel', 'Косарка', MOWERS, W2.model)}</div>
  <div class="row">${num('mower', 'Ширина захвату', P.mower * 100, 'см')}${num('mspeed', 'Швидкість ходи', W2.speed, 'км/год')}${num('mbag', 'Травозбірника вистачає на', W2.bag, 'м²')}${num('mempty', 'Спорожнити', W2.empty, 'хв')}${pickr('base', 'Основа ділянки', MATERIALS, P.plot.base)}</div>
  <p class="dim">Швидкість і площа на один травозбірник умовні: засічіть свій покіс і поправте. 0 м² означає косити без травозбірника. Враховано перекриття смуг і розвороти, але не кабель, об’їзд дерев і високу траву.</p>
  ${part('Газон і трава', s.mow.filter(r => r.type !== 'path'), s.lawn)}${part('Доріжки, які косять', s.mow.filter(r => r.type === 'path'), s.path)}
  ${Object.keys(by).length ? '<h3>Інші покриття</h3>' + table(['Матеріал', 'Площа'], Object.entries(by).map(([k, a]) => [MATERIALS[k].name, m2(a)])) : ''}
  <p class="dim" style="margin-top:14px">Грядки, споруди, теплиці й баки відняті. Дерева й кущі не відняті: під ними теж косять. Доріжку враховано як покос, якщо її матеріал «Газон» або «Трава».</p></div>`;
}
const sizesOf = k => Object.fromEntries(PIPE_KINDS[k].sizes.map(d => [d, `${d} мм`])), threadOpts = Object.fromEntries(THREADS.map(s => [s, `${s}"`]));
const itemList = l => { const c = {}; l.forEach(i => { c[i] = (c[i] || 0) + 1; }); return l.length ? table(['Деталь', 'К-сть'], Object.entries(c).map(([n, k]) => [esc(n), k])) : '<p class="dim">Окремих деталей не потрібно.</p>'; };
/** Вузол, де труби з'єднуються: що там стоїть і чим замінити. */
function jointHTML() {
  const j = irrigation(P).joints.find(k => dist(k.at, joint) < .02); if (!j) { joint = null; return panelHTML(); }
  const n = j.ends.length + j.through.length * 2, what = j.src ? 'Підключення до джерела' : n === 1 ? 'Кінець труби' : n === 2 ? 'З’єднання' : 'Відгалуження', V = n === 1 ? ['endf', 'endm', 'elbowf', 'elbowm'] : n === 2 ? ['coupler'] : ['teef', 'teem', 'saddle'];
  return `<div data-view="joint"><h3 class="first">Вузол${btn('close', '← Водопровід', 'crumb')}</h3><h2>${what}</h2><p class="dim">${[...j.through, ...j.ends].map(e => esc(pipeLabel({ kind: e.k, d: e.d }))).join(' + ')}</p>${itemList(j.items)}
  ${j.src ? '<p class="dim">Різьбу джерела можна змінити в його властивостях.</p>' : `<label class="f full">Замінити на<select id="f-jvar" data-k="jvar"><option value="" selected>Автоматично</option>${V.map(k => `<option value="${k}">${VARIANTS[k]}</option>`).join('')}</select></label>`}</div>`;
}
function partFields(o) {
  const j = irrigation(P).joints.find(k => k.part?.id === o.id);
  return `<div class="row">${pickr('partkind', 'Вид', Object.fromEntries(Object.entries(PARTS).map(([k, t]) => [k, t.name])), o.kind)}${o.kind === 'fit' ? pickr('variant', 'Який фітинг', VARIANTS, o.variant) : pickr('ends', 'Під’єднання', ENDS, o.ends)}${o.kind !== 'fit' && o.ends === 'comp' || o.kind === 'fit' && o.variant === 'coupler' ? '' : pickr('size', 'Різьба', threadOpts, o.size)}</div>
  <h3>Деталі тут</h3>${j && !j.bad ? itemList(j.items) : '<p>Не стоїть на трубі. Перетягніть на трубу або на її кінець.</p>'}${j && !j.bad && j.free > 0 && o.kind !== 'fit' ? '<p class="dim">Другий бік вільний: сюди можна під’єднати ще трубу.</p>' : ''}`;
}
const pipeFields = o => { const K = PIPE_KINDS[o.kind], e = emitOf(o); return `<div class="row">${pickr('pkind', 'Тип труби', PIPE_KINDS, o.kind)}${pickr('d', o.kind === 'hose' ? 'Внутр. діаметр' : 'Діаметр', sizesOf(o.kind), o.d)}${o.kind === 'pe' ? pickr('pn', 'Тиск', { 6: 'PN6', 10: 'PN10', 16: 'PN16' }, o.pn) : ''}${K.emit ? num('pstep', 'Крок крапельниць', o.step * 100, 'см') + num('pflow', 'Витрата крапельниці', o.flow, 'л/год') : ''}</div>${e ? `<p>${nf(e.emitters)} ${plural(e.emitters, 'крапельниця', 'крапельниці', 'крапельниць')}, <b>${nf(e.flow, 0)} л/год</b></p>` : ''}`; };
function thingHTML(o) {
  const T = TYPES[o.type], g = o.parentId && M.byId(P, o.parentId), top = g ? btn('sel', `← ${esc(g.name)}`, 'crumb', g.id) : btn('close', '← Уся ділянка', 'crumb'), r = M.absRect(P, o);
  const water = ['tank', 'tap', 'pipe', 'sprinkler'].includes(o.type) ? irrigation(P).nodes.find(n => n.id === o.id) : null;
  const surf = o.material ? M.surfaces(P).rows.find(k => k.id === o.id) : null;
  const sub = o.type === 'pipe' ? `Довжина ${nf(lineLength(o.points))} м` : M.isRound(o) ? (o.type === 'tree' || o.type === 'bush' ? `Радіус крони ${nf(o.w / 2)} м` : o.type === 'sprinkler' ? `Радіус поливу ${nf(o.w / 2)} м` : T.name) : o.type === 'note' ? 'Підпис на плані' : `${o.type === 'building' ? BUILDINGS[o.kind].name : T.layer === 'covers' ? 'Покриття' : T.name}, ${nf(o.w * o.h)} м²`;
  return `<div data-view="o${o.id}">${title(colorOf(o), o.name, sub, g ? top : '')}
  ${surf ? `<p>Вільна площа: <b>${m2(surf.area)}</b>${MATERIALS[o.material].mow && surf.area > 1e-6 ? `. Косити <b>${hm(M.mowTime(P, surf.area).total)}</b>` : ''}</p>` : ''}${water && !water.wet ? '<div class="list warn"><button disabled style="opacity:1"><span>Немає води: доведіть трубу до бака, крана або іншої труби</span></button></div>' : ''}${warnBox(new Set([o.id]))}
  ${o.type === 'tree' || o.type === 'bush' ? `<label class="f full">Вид<select id="f-species" data-k="species"><option value="">Інше, вписати назву</option>${kindOpts(fruitByName(o.name)?.name, o.type)}</select></label>` : ''}${txt('name', o.type === 'note' ? 'Текст' : 'Назва', o.name).replace('<input', o.type === 'tree' || o.type === 'bush' ? '<input list="plants"' : '<input')}
  ${M.outside(P, o) ? '<p class="dim">За межами ділянки: лише дає тінь, в урожай і підсумки не входить.</p>' : o.type === 'tree' || o.type === 'bush' ? varField(o, 'Сорт') + (plantYield(P, o) ? `<p style="margin-top:10px">Урожай з дорослої рослини: <b>${range(plantYield(P, o))}</b> на рік</p>` : '') + varBox(o) : ''}
  <div class="row">${o.material ? pickr('material', 'Матеріал', MATERIALS, o.material) : ''}${o.type === 'building' ? pickr('kind', 'Вид', BUILDINGS, o.kind) : ''}${o.type === 'tank' ? pickr('shape', 'Форма', TANKS, o.shape) + num('volume', 'Об’єм', o.volume, 'л') : ''}${o.type === 'sprinkler' ? num('sflow', 'Витрата', o.flow, 'л/год') : ''}${o.type === 'tank' ? pickr('out', 'Вихід', TANK_OUT, o.out || (o.shape === 'cube' ? 's60' : 'bsp')) : ''}${o.type === 'tap' ? pickr('size', 'Різьба крана', threadOpts, o.size || '3/4') + pickr('gender', 'Яка різьба', { m: 'Зовнішня (ЗР)', f: 'Внутрішня (ВР)' }, o.gender || 'm') : ''}</div>${o.type === 'pipe' ? pipeFields(o) : o.type === 'part' ? partFields(o) : ''}
  ${o.type === 'pipe' ? '<p class="dim">Тягніть білі точки, щоб змінити трасу, а малі точки посередині, щоб додати згин. Щоб прибрати згин, зведіть дві точки в одну.</p>' : `${o.type === 'part' ? '' : M.isRound(o) ? `<div class="row">${num('diam', { tree: 'Діаметр крони', bush: 'Діаметр крони', sprinkler: 'Діаметр поливу' }[o.type] || 'Діаметр', o.w)}</div><div class="row">${num('cx', 'X', r.x + r.w / 2)}${num('cy', 'Y', r.y + r.h / 2)}</div>` : rects(o)}`}
  ${tallTypes.includes(o.type) ? `<div class="row">${num('oh', 'Висота', heightOf(P, o))}</div>` : ''}
  ${o.type === 'cover' ? `<details id="gard"><summary>Засадити деревами чи кущами</summary>${gardenHTML(r)}</details>` : ''}
  ${o.type === 'note' ? '' : noteBox(o, 'Нотатка')}
  <div class="acts">${o.type === 'tree' || o.type === 'bush' ? btn('more1', 'Садити ще такі', 'main') : ''}${M.isRound(o) || o.type === 'pipe' || o.type === 'note' ? '' : btn('rotate', 'Повернути на 90°')}${btn('dup', 'Копія')}${btn('del', 'Видалити', 'del')}</div></div>`;
}
const rects = o => `<div class="row">${num('x', 'X', o.x)}${num('y', 'Y', o.y)}${num('w', 'Ширина', o.w)}${num('h', 'Довжина', o.h)}</div>`;
const title = (color, name, sub, up = '') => `<h3 class="first">Властивості${up}</h3><div class="title"><i style="background:${color}"></i><div><h2>${esc(name)}</h2><p>${sub}</p></div>${get() && !M.isSection(get()) ? pinBtn(get()) : ''}</div>${orderRow()}`;
const card = (t, l, a, y) => `<div class="card"><p>${t}</p><b>${nf(l.plants)}</b><div><span>Лунок</span><strong>${nf(l.holes)}</strong></div><div><span>Площа секції</span><strong>${m2(a)}</strong></div>${y ? `<div><span>Урожай${y.own ? '' : ', орієнтовно'}</span><strong>${range(y)}</strong></div>` : ''}</div>`;

/** Форма «Засадити»: спільна для рамки й для газону. */
function gardenHTML(a) {
  const r = M.plantSpots(P, a, gar), n = r.spots.length, k = FRUIT.find(q => q.name === gar.name), g = (key, t, v) => `<label class="f">${t}, м<input id="f-g${key}" data-k="g${key}" inputmode="decimal" autocomplete="off" value="${nf(v)}"></label>`;
  return `<label class="f full">Що садити<select id="f-gname" data-k="gname">${kindOpts(gar.name)}</select></label>
  <div class="row">${g('row', 'Між рядами', gar.row)}${g('step', 'У ряді', gar.step)}${g('d', 'Діаметр крони', gar.d)}${g('edge', 'Від краю', gar.edge)}</div>
  <label class="chk"><input type="checkbox" id="f-gstagger" data-k="gstagger" ${gar.stagger ? 'checked' : ''}>У шаховому порядку</label>
  <div class="acts">${btn('garden', n ? `Посадити: ${n}` : r.skipped ? 'Тут уже зайнято' : 'Не вміщається', 'main')}${btn('stampIt', 'По одному')}</div>
  <p class="dim">${r.many ? 'Надто багато рослин: збільште відстані.' : r.skipped ? `Пропущено місць: ${r.skipped}, там уже щось стоїть або це за межами ділянки. ` : ''}${k.src ? 'Відстані взято з довідника, крона вибрана умовно.' : 'Відстань вибрано умовно, перевірте для свого сорту.'}</p>`;
}
function groupHTML() {
  const l = multi.map(i => M.byId(P, i)), by = {}; l.forEach(o => { const n = o.name.replace(/ \d+$/, ''); by[n] = (by[n] || 0) + 1; });
  const garden = l.length && l.every(o => o.type === 'tree' || o.type === 'bush');
  return `<div data-view="group"><h3 class="first">${l.length ? 'Вибрано' : 'Площа'}${btn('gclear', '× Скинути', 'crumb')}</h3>
  ${l.length ? `<h2>${l.length} ${plural(l.length, 'об’єкт', 'об’єкти', 'об’єктів')}</h2><p class="dim">${Object.entries(by).map(([n, c]) => `${esc(n)}${c > 1 ? ` × ${c}` : ''}`).join(', ')}</p>
  <p class="dim">Тягніть будь-який із них, і зрушать усі. ${touch ? 'Увімкніть рамку й торкніться об’єкта' : 'Клацніть з Shift'}, щоб додати або прибрати об’єкт.</p>
  ${garden ? `<div class="row">${num('gall', 'Діаметр крони', l.every(o => o.w === l[0].w) ? l[0].w : 0).replace('value="0"', 'value="" placeholder="різні"')}</div>` : ''}
  ${orderRow()}<div class="acts">${btn('gdup', 'Здублювати', 'main')}${btn('gpin', l.every(o => o.lock) ? 'Відкріпити' : 'Закріпити')}${btn('gdel', 'Видалити', 'del')}</div>` : ''}
  ${zone ? `${l.length ? '<h3>Засадити цю площу</h3>' : '<h2>Засадити площу</h2>'}<p class="dim">${nf(zone.w)} × ${nf(zone.h)} м, ${m2(zone.w * zone.h)}</p>${gardenHTML(zone)}` : ''}</div>`;
}
function shapeHTML() {
  const l = M.plotPoly(P), f = (k, t, v) => `<input id="f-${k}" data-k="${k}" aria-label="${t}" inputmode="decimal" autocomplete="off" value="${nf(v).replace(/\s/g, '')}">`;
  return `<h3>Кути ділянки</h3><p class="dim">Тягніть білі точки на плані або впишіть числа. Маленька точка посередині сторони додає кут.</p>
  <table class="pts"><tr><th>№</th><th>X, м</th><th>Y, м</th><th></th></tr>${l.map((q, i) => `<tr><td>${i + 1}</td><td class="f">${f(`px${i}`, `Кут ${i + 1}, X`, q[0])}</td><td class="f">${f(`py${i}`, `Кут ${i + 1}, Y`, q[1])}</td><td>${l.length > 3 ? `<button data-a="cutCorner" data-id="${i}" aria-label="Прибрати кут ${i + 1}" title="Прибрати кут">×</button>` : ''}</td></tr>`).join('')}</table>
  <h3>Сторони</h3><div class="row" id="edges">${l.map((q, i) => { const j = (i + 1) % l.length; return num(`side${i}`, `Від ${i + 1} до ${j + 1}`, round(dist(q, l[j]), 2)); }).join('')}</div>
  <p class="dim">Коли змінюєте довжину, рухається другий кут сторони, тому сусідня сторона теж зміниться.</p>${P.plot.outline ? `<div class="acts">${btn('square', 'Зробити прямокутною')}</div>` : ''}`;
}
/** Перелік об'єктів; однакові дерева й кущі зведено в один рядок. */
/** Усі нотатки цього сезону одним списком. */
function notesHTML() {
  const l = [...P.objects.filter(o => o.note).map(o => [o.id, o.name, o.note]), ...P.sections.filter(s => s.note && s.seasonId === P.activeSeasonId).map(s => { const b = M.byId(P, s.bedId); return [M.wholeSection(P, b) ? b.id : s.id, `${b.name}, ${M.label(s)}`, s.note]; })];
  return l.length ? `<h3>Нотатки</h3><div class="list notes">${l.map(([id, n, t]) => btn('sel', `<span><b>${esc(n)}</b><small>${esc(t.length > 90 ? t.slice(0, 90) + '…' : t)}</small></span>`, '', id)).join('')}</div>` : '';
}
function harvestHTML() {
  const l = harvest(P); return `<h3>Урожай за сезон</h3>${l.length ? table(['Культура', 'Орієнтовно'], l.map(r => [esc(r.name), range(r)])) : ''}<p class="dim">Для грядок рахується за площею й кількістю рослин, для дерев і кущів узято дорослі рослини. Розкид між довідниками великий, тому точніше рахувати за своїми сортами.</p><div class="acts">${btn('variety', 'База культур і сортів', 'main')}</div>`;
}
function planList() {
  const l = P.objects.filter(k => !k.parentId), n = {}, plant = k => k.type === 'tree' || k.type === 'bush'; l.forEach(k => { if (plant(k)) n[k.name] = (n[k.name] || 0) + 1; }); const done = new Set();
  return l.map(k => !plant(k) || n[k.name] < 2 ? item(k.id, colorOf(k), k.name, sizeOf(k), 1) : done.has(k.name) ? '' : (done.add(k.name), `<button data-a="same" data-id="${esc(k.name)}"><i class="sq" style="background:${colorOf(k)}"></i><span>${esc(k.name)}</span><small>× ${n[k.name]}</small></button>`)).join('');
}
function panelHTML() {
  const o = get();
  if (!o && joint) return jointHTML();
  if (!o && (multi.length || zone)) return groupHTML();
  if (!o && tab === 'water') return waterHTML();
  if (!o && tab === 'mow') return mowHTML();
  if (!o) {
    const t = M.stats(P), a = M.plotArea(P), own = P.plot.outline, cover = M.surfaces(P), wild = cover.wild;
    return `<div data-view="home">${tabs()}<h2>Ділянка ${own ? `${nf(a / 100, 1)} сот.` : `${nf(P.plot.w)} × ${nf(P.plot.h)} м`}</h2><p class="dim">${nf(a, own ? 0 : 2)} м², або ${nf(a / 100)} ${Number.isInteger(a / 100) ? plural(a / 100, 'сотка', 'сотки', 'соток') : 'сотки'}. Грядки займають ${nf(t.bedArea, 1)} м².${wild ? ` Необроблено ${nf(wild, 1)} м².` : ''}${[['tree', 'Дерев'], ['bush', 'Кущів']].map(([k, n]) => { const c = P.objects.filter(q => q.type === k && !M.outside(P, q)).length; return c ? ` ${n}: ${c}.` : ''; }).join('')}</p>
    <div class="row">${num('pw', own ? 'Найбільша ширина' : 'Ширина', P.plot.w)}${num('ph', own ? 'Найбільша довжина' : 'Довжина', P.plot.h)}${num('north', 'Північ від верху', P.plot.north, '°')}</div>
    <div class="acts">${btn('map', P.plot.geo ? 'Змінити на мапі' : 'Обвести на мапі', 'main')}${btn('shape', shaping ? 'Готово' : 'Змінити форму', shaping ? 'main' : '')}</div>${shaping ? shapeHTML() : ''}${mowCard(cover)}
    <div class="row"><label class="f">Сезон<select id="f-season" data-k="season">${P.seasons.map(s => `<option value="${s.id}" ${s.id === P.activeSeasonId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label><div class="f">&nbsp;${btn('season', 'Новий сезон')}</div></div>
    ${big(t.holes, t.plants)}${warnBox()}${t.crops.length ? '<h3>Культури</h3>' + crops(t) : ''}${harvestHTML()}
    ${notesHTML()}<h3>На плані</h3><div class="list">${planList()} || '<p class="dim">Поки порожньо. Додайте перший об’єкт із панелі «Об’єкти».</p>'}</div>
    <details id="lays" class="narrow"><summary>Шари</summary>${layersHTML()}</details>
    <h3>Звідки відстані</h3><p class="dim">Стартові відстані для культур взято з довідників (округлено). Відступ від краю вибрано умовно. Перевіряйте за описом свого сорту.</p><p class="dim">${[...Object.values(SOURCES), ...Object.values(YIELD_SOURCES)].map(s => `<a href="${s.url}">${s.name}</a>`).join('<br>')}</p></div>`;
  }
  if (!M.isSection(o) && o.type !== 'bed' && o.type !== 'greenhouse') return thingHTML(o);
  const sIn = M.isSection(o);
  if (sIn) {
    const b = M.byId(P, o.bedId);
    return `<div data-view="s${o.id}">${title(o.color, M.label(o), `Секція грядки «${esc(b.name)}»`, btn('sel', '← До грядки', 'crumb', b.id))}${rects(o)}${warnBox(new Set([o.id]))}${plantHTML(o)}
    <div class="acts">${btn('split', 'Поділити навпіл')}${btn('del', 'Видалити секцію', 'del')}</div></div>`;
  }
  const bed = o.type === 'bed', g = o.parentId && M.byId(P, o.parentId), kids = M.children(P, o.id), ids = new Set([o.id, ...kids.map(k => k.id)]), whole = bed && M.wholeSection(P, o);
  const t = M.stats(P, k => ids.has(k.id)); P.sections.forEach(s => ids.has(s.bedId) && ids.add(s.id));
  return `<div data-view="o${o.id}">${title(colorOf(o), o.name, bed ? 'Грядка' : `Теплиця, ${m2(o.w * o.h)}`, g ? btn('sel', `← ${esc(g.name)}`, 'crumb', g.id) : '')}
  ${txt('name', 'Назва', o.name)}${rects(o)}<div class="row">${num('oh', bed ? 'Висота борту' : 'Висота', heightOf(P, o))}</div>${g ? '<p class="dim">X і Y рахуються від кута теплиці.</p>' : ''}${warnBox(ids)}
  ${whole ? plantHTML(whole) : bed ? `<h3>Посадка</h3>${t.sections ? `<div class="list">${secItems(o)}</div>` : '<p class="dim">На грядці ще нічого не росте.</p>'}${M.freeSlot(P, o) ? `<div class="acts">${btn('addSec', '+ Посадити культуру', 'main')}</div>` : ''}${t.sections ? card('Рослин у грядці', t, t.bedArea).replace('Площа секції', 'Площа грядки') : ''}`
    : `<h3>Усередині</h3><div class="list">${kids.map(k => item(k.id, colorOf(k), k.name, sizeOf(k), 1)).join('')}</div><div class="acts">${btn('bedIn', '+ Грядка всередині', 'main')}</div>${t.sections ? big(t.holes, t.plants) + crops(t) : ''}`}
  ${whole ? '' : noteBox(o, 'Нотатка')}
  <h3>Дії</h3><div class="acts">${whole ? btn('split', 'Поділити навпіл') + btn('unplant', 'Прибрати посадку') : ''}${btn('rotate', 'Повернути на 90°')}${btn('dup', 'Копія')}${btn('del', 'Видалити', 'del')}</div></div>`;
}
/** Посадка: спільна частина панелі для грядки з однією культурою та для окремої секції. */
const varsFor = o => P.varieties.filter(v => v.crop === cropKey(o));
const varField = (o, t) => txt('variety', t, o.variety, 'Необов’язково').replace('<input', '<input list="vars"') + `<datalist id="vars">${varsFor(o).map(v => `<option value="${esc(v.name)}">`).join('')}</datalist>`;
const varBox = o => `<div class="acts">${btn('variety', varietyOf(P, o) ? 'Змінити сорт у базі' : o.variety ? 'Додати сорт у базу' : 'База сортів')}</div>`;
function plantHTML(o) {
  const l = M.layoutOf(P, o), c = cropById(o.cropId), dir = [0, 90].includes(o.direction) ? String(o.direction) : 'x';
  return `<h3>Посадка</h3>
  <label class="f full">Культура<select id="f-cropId" data-k="cropId">${cropOpts(o.cropId)}</select></label>
  ${o.cropId === 'custom' ? txt('customName', 'Назва культури', o.customName) : ''}${varField(o, 'Сорт / тип росту')}
  <div class="row">${num('rowSpacing', 'Міжряддя', o.rowSpacing)}${num('holeSpacing', 'Між лунками', o.holeSpacing)}<label class="f">Рослин / лунку<input id="f-plantsPerHole" data-k="plantsPerHole" inputmode="numeric" autocomplete="off" value="${o.plantsPerHole}"></label><label class="f">Відступ, м<input id="f-mall" data-k="mall" inputmode="decimal" autocomplete="off" placeholder="різні" value="${o.margins.every(m => m === o.margins[0]) ? nf(o.margins[0], 3) : ''}"></label></div>
  <p class="f full">Відступ з кожного боку, м</p><div class="sides">${['Зверху', 'Справа', 'Знизу', 'Зліва'].map((t, i) => `<label class="f">${t}<input id="f-m${i}" data-k="m${i}" inputmode="decimal" autocomplete="off" value="${nf(o.margins[i], 3)}"></label>`).join('')}</div>
  ${card(M.isSection(get()) ? 'Рослин у секції' : 'Рослин у грядці', l, o.w * o.h, sectionYield(P, o))}${varBox(o)}${marksHTML(o)}${noteBox(o, `Нотатка до посадки, сезон ${P.seasons.find(q => q.id === P.activeSeasonId).year}`)}
  <div class="row">${num('sh', 'Висота рослин', sectionHeight(P, o))}</div>
  <details id="more"><summary>Напрямок рядів, колір</summary><label class="f full">Напрямок рядів<select id="f-dir" data-k="dir"><option value="0" ${dir === '0' ? 'selected' : ''}>Горизонтально на плані</option><option value="90" ${dir === '90' ? 'selected' : ''}>Вертикально на плані</option>${dir === 'x' ? '<option value="x" selected>Під кутом</option>' : ''}</select></label>
  <label class="chk"><input type="checkbox" id="f-centered" data-k="centered" ${o.centered ? 'checked' : ''}>Розмістити ряди по центру</label>
  <div class="row">${num('direction', 'Кут рядів', o.direction, '°')}<label class="f">Колір<input type="color" id="f-color" data-k="color" value="${o.color}"></label>${num('offsetRow', 'Зсув рядів', o.offsetRow)}${num('offsetHole', 'Зсув лунок', o.offsetHole)}</div>
  ${c.src ? `<p class="dim">У довіднику для культури: ${nf(c.rowSpacing)} × ${nf(c.holeSpacing)} м${c.note ? `, ${c.note}` : ''}.</p>` : ''}</details>
  <h3>Полив</h3><label class="chk"><input type="checkbox" id="f-drip" data-k="drip" ${o.drip ? 'checked' : ''}>Крапельна стрічка вздовж рядів</label>
  ${o.drip ? (() => { const d = dripOf(P, o); return `<p>${d.lines.length} ${plural(d.lines.length, 'лінія', 'лінії', 'ліній')}, <b>${nf(d.tape, 1)} м</b> стрічки, <b>${nf(d.flow, 0)} л/год</b></p><div class="row">${num('dstep', 'Крок крапельниць', o.drip.step * 100, 'см')}${num('dflow', 'Витрата', o.drip.flow, 'л/год')}${num('devery', 'Рядів на лінію', o.drip.every, 'шт.')}${pickr('dside', 'Подача води', o.direction === 90 ? { start: 'Зверху', end: 'Знизу' } : { start: 'Зліва', end: 'Справа' }, o.drip.side)}</div><p class="dim">Крок і витрату дивіться на упаковці стрічки.</p><div class="acts">${btn('dripCopy', 'Така стрічка всюди')}</div>`; })() : ''}`;
}
/** Оновлює DOM на місці, щоб фокус і натискання не губилися. */
const typing = new WeakSet(); // поле, яке зараз редагують, не перезаписується
$('panel').addEventListener('input', e => typing.add(e.target));
function morph(a, b) {
  const x = [...a.childNodes], y = [...b.childNodes];
  y.forEach((n, i) => {
    const o = x[i];
    if (!o) return a.append(n);
    if (o.nodeName !== n.nodeName || o.id !== n.id || o.dataset?.view !== n.dataset?.view) return o.replaceWith(n);
    if (n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; return; }
    if (o.nodeName === 'DETAILS') n.open = o.open;
    for (const k of [...o.attributes]) if (!n.hasAttribute(k.name)) o.removeAttribute(k.name);
    for (const k of n.attributes) if (o.getAttribute(k.name) !== k.value) o.setAttribute(k.name, k.value);
    morph(o, n);
    if (o.nodeName === 'INPUT') { if (o.type === 'checkbox') o.checked = n.hasAttribute('checked'); else if (o.value !== n.value && !typing.has(o)) o.value = n.value; }
    if (o.nodeName === 'TEXTAREA' && !typing.has(o) && o.value !== n.value) o.value = n.value;
    if (o.nodeName === 'SELECT') { const v = [...n.options].find(k => k.hasAttribute('selected'))?.value; if (v !== undefined) o.value = v; }
  });
  x.slice(y.length).forEach(n => n.remove());
}
let panelFrame = 0;
function fill(el, html) { const t = document.createElement('template'); t.innerHTML = html; const box = document.createElement('div'); box.append(t.content); morph(el, box); }
function renderPanel() {
  if (panelFrame) return;
  panelFrame = requestAnimationFrame(() => {
    panelFrame = 0; if (!P) return;
    fill($('order'), orderBtns()); fill($('panel'), panelHTML()); fill($('layers'), layersHTML());
    fill($('modes'), [['plan', 'План'], ['water', 'Водопровід']].map(([k, t]) => `<button data-a="mode" data-id="${k}" aria-pressed="${mode === k}">${t}</button>`).join('')); $('ltitle').textContent = mode === 'water' ? 'Водопровід' : "Об'єкти";
    if (mode === 'water') {
      const b = (key, on, ic, t, c = '') => `<button data-add="${key}" aria-pressed="${on}">${c ? `<i class="pipe" style="background:${c}"></i>` : svg(ic)}${t}</button>`;
      fill($('palette'), `<h4>Труби</h4>${Object.entries(PIPE_KINDS).map(([k, t]) => b(`pipe:${k}`, trace?.kind === k, '', t.name.replace(/ \(.*/, ''), t.color)).join('')}<h4>Арматура</h4>${Object.entries(PARTS).map(([k, t]) => b(`part:${k}`, stamp?.part === k, `<path d="${t.d}"/>`, t.name)).join('')}<h4>Вода</h4>${['tank', 'tap', 'sprinkler'].map(k => b(k, false, ICON[k], k === 'tap' ? 'Кран, джерело' : TYPES[k].name)).join('')}`);
    } else fill($('palette'), Object.entries(TYPES).filter(([k, t]) => !t.hidden && !['pipe', 'tap', 'sprinkler'].includes(k)).flatMap(e => [e, ...Object.entries(PRESETS).filter(([, t]) => t.after === e[0])]).map(([k, t]) => `<button data-add="${k}" aria-pressed="${k === 'pipe' && !!trace && !trace.ruler || !!t.stamp && (stamp?.name === t.name || !!t.pick && !!FRUIT.find(q => q.name === stamp?.name)?.flower)}" style="--c:${LAYER_COLOR[t.layer || TYPES[t.type].layer]}">${svg(ICON[k] || (t.pick || t.crop ? FLOWER : ICON[t.type]))}${t.name}</button>`).join(''));
  });
}
const LIM = { w: [.1, 1000], h: [.1, 1000], x: [-1000, 1000], y: [-1000, 1000], pw: [1, 1000], ph: [1, 1000], north: [0, 360], rowSpacing: [.02, 10], holeSpacing: [.02, 10],  m0: [0, 10], m1: [0, 10], m2: [0, 10], m3: [0, 10], mall: [0, 10], cx: [-1000, 1000], cy: [-1000, 1000], diam: [.1, 1000], volume: [0, 1e6], sflow: [0, 1e5], supply: [1, 1e6], minutes: [1, 1440], reserve: [0, 100], mower: [10, 500], mspeed: [.5, 15], mbag: [0, 1e5], mempty: [0, 60], dstep: [5, 1000], dflow: [0, 1000], devery: [1, 20], plantsPerHole: [1, 100], direction: [0, 180], offsetRow: [-10, 10], offsetHole: [-10, 10] };
const PLANT = new Set(['cropId', 'customName', 'variety', 'rowSpacing', 'holeSpacing', 'plantsPerHole', 'dir', 'centered', 'direction', 'offsetRow', 'offsetHole', 'color']);
const INT = new Set(['plantsPerHole', 'devery']);
const parseNum = v => { const s = v.trim().replace(/\s/g, '').replace(',', '.').replace('−', '-'); return /^-?\d*\.?\d+$|^-?\d+\.$/.test(s) ? +s : NaN; };
$('panel').addEventListener('change', e => {
  typing.delete(e.target);
  const k = e.target.dataset.k; if (!k) return;
  const o = PLANT.has(k) && plant() || /^(m\d|mall|drip|dstep|dflow|devery|dside)$/.test(k) ? plant() : get();
  if (k === 'supply' && !e.target.value.trim()) return edit(() => { P.water.supply = null; });
  if (/^g(row|step|d|edge|name|stagger|all)$/.test(k)) {
    if (k === 'gname') garSet(e.target.value); else if (k === 'gstagger') gar.stagger = e.target.checked;
    else {
      const v = parseNum(e.target.value), lo = k === 'gedge' ? 0 : .1; if (!(v >= lo && v <= 100)) { toast(`Введіть число від ${nf(lo)} до 100`); return renderPanel(); }
      if (k === 'gall') return edit(() => multi.forEach(i => M.setCircle(P, M.byId(P, i), { d: v }))); gar[k.slice(1)] = round(v);
    }
    return renderPanel();
  }
  const sh = /^(px|py|side)(\d+)$/.exec(k);
  if (sh) {
    const v = parseNum(e.target.value), i = +sh[2]; let l = M.plotPoly(P).map(q => [...q]);
    if (!(sh[1] === 'side' ? v >= .1 && v <= 1000 : v >= -1000 && v <= 1000)) toast('Введіть число від 0,1 до 1000');
    else { if (sh[1] === 'side') l = M.setSide(l, i, v); else l[i][sh[1] === 'px' ? 0 : 1] = v; reshape(l); }
    return renderPanel();
  }
  if (k === 'oh' || k === 'sh') {
    const v = parseNum(e.target.value); if (!(v >= 0 && v <= 100)) { toast('Введіть висоту від 0 до 100 м'); return renderPanel(); }
    return edit(() => { (k === 'sh' ? plant() : get()).height = round(v, 2); });
  }
  if (k === 'note') { const q = plant() || get(), v = e.target.value.trim(); return edit(() => { if (v) q.note = v; else delete q.note; }); }
  if (k === 'species') { const q = FRUIT.find(f => f.name === e.target.value); if (q) edit(() => { const g = get(), r = M.absRect(P, g); g.name = q.name; g.variety = ''; delete g.height; M.setRect(P, g, { x: r.x + r.w / 2 - q.d / 2, y: r.y + r.h / 2 - q.d / 2, w: q.d, h: q.d }); }); else $('f-name').select(); return renderPanel(); }
  if (k === 'variety') {
    const q = plant() || get(), v = e.target.value.trim(); edit(() => { q.variety = v; const b = varietyOf(P, q); if (b?.row && M.isSection(q)) q.rowSpacing = b.row; if (b?.hole && M.isSection(q)) q.holeSpacing = b.hole; if (b) delete q.height; }); return renderPanel();
  }
  if (k === 'pstep' || k === 'pflow') { const v = parseNum(e.target.value); if (!(v >= (k === 'pstep' ? 5 : 0) && v <= 1000)) { toast('Перевірте число'); return renderPanel(); } return edit(() => { if (k === 'pstep') o.step = round(v / 100, 4); else o.flow = v; }); }
  if (k === 'jvar') {
    const v = e.target.value, at = joint; if (!v) return; const j = irrigation(P).joints.find(q => dist(q.at, at) < .02); let id;
    edit(() => { id = M.addObject(P, 'part', { x: at[0] - .15, y: at[1] - .15, w: .3, h: .3 }, 'Фітинг', { kind: 'fit', variant: v, size: defThread(Math.min(...[...j.through, ...j.ends].map(q => q.d))) }).id; }); return select(id);
  }
  if (LIM[k]) {
    const v = parseNum(e.target.value), [lo, hi] = LIM[k];
    if (!(v >= lo && v <= hi) || (INT.has(k) && !Number.isInteger(v))) {
      toast(`Введіть ${INT.has(k) ? 'ціле ' : ''}число від ${nf(lo)} до ${nf(hi)}`); return renderPanel();
    }
    return edit(() => {
      if (k === 'north') P.plot.north = v; else if (k === 'pw' || k === 'ph') { const a = k === 'pw' ? 0 : 1, was = a ? P.plot.h : P.plot.w; if (P.plot.outline) M.setOutline(P, P.plot.outline.map(q => q.map((c, j) => j === a ? c * v / was : c))); else P.plot[a ? 'h' : 'w'] = round(v); }
      else if ('wh'.includes(k)) M.setRect(P, o, { ...M.absRect(P, o), [k]: v });
      else if ('xy'.includes(k)) { const u = M.origin(P, o); M.setRect(P, o, { ...M.absRect(P, o), [k]: v + u[k] }); M.reparent(P, o); }
      else if (/^m\d$/.test(k)) o.margins[+k[1]] = round(v, 4); else if (k === 'mall') o.margins = M.same(round(v, 4));
      else if (k === 'diam' || k === 'cx' || k === 'cy') { M.setCircle(P, o, { [k === 'diam' ? 'd' : k]: v }); M.reparent(P, o); }
      else if (k === 'volume') o.volume = v; else if (k === 'sflow') o.flow = v;
      else if (['supply', 'minutes', 'reserve'].includes(k)) P.water[k] = v; else if (k === 'mower') { P.mower = v / 100; if (MOWERS[P.mowing.model].width !== P.mower) P.mowing.model = 'own'; }
      else if (k === 'mspeed') P.mowing.speed = v; else if (k === 'mbag') P.mowing.bag = v; else if (k === 'mempty') P.mowing.empty = v;
      else if (k === 'dstep') o.drip.step = round(v / 100, 4); else if (k === 'dflow') o.drip.flow = v; else if (k === 'devery') o.drip.every = v;
      else if (k === 'plantsPerHole') o[k] = v; else if (k === 'direction') o[k] = v % 180; else o[k] = round(v, 4);
    });
  }
  edit(() => {
    const v = e.target.value;
    if (k === 'season') P.activeSeasonId = v;
    else if (k === 'cropId') { o.cropId = v; Object.assign(o, M.defaultsFor(v)); delete o.height; delete o.marks; toast('Відстані взято з довідника, їх можна змінити'); }
    else if (k === 'dir') { if (v !== 'x') o.direction = +v; }
    else if (k === 'drip') o.drip = e.target.checked ? { ...M.DRIP } : null; else if (k === 'dside') o.drip.side = v;
    else if (k === 'pkind') { const K = PIPE_KINDS[v], was = PIPE_KINDS[o.kind].name.replace(/ \(.*/, ''); o.kind = v; if (!K.sizes.includes(o.d)) o.d = K.d; delete o.step; delete o.flow; Object.assign(o, K.emit); if (o.name.startsWith(was) || /^Труба \d+$/.test(o.name)) o.name = `${v === 'pe' ? 'Труба' : K.name.replace(/ \(.*/, '')}${/ \d+$/.exec(o.name)?.[0] || ''}`; }
    else if (k === 'partkind') { if (Object.values(PARTS).some(q => q.name === o.name)) o.name = PARTS[v].name; o.kind = v; }
    else if (k === 'mowmodel') { P.mowing.model = v; if (MOWERS[v].width) P.mower = MOWERS[v].width; }
    else if (k === 'base') P.plot.base = v; else if (k === 'headerD') P.water.headerD = +v; else if (k === 'd') o.d = +v;
    else if (k === 'shape') { const r = M.absRect(P, o); o.shape = v; M.setRect(P, o, { x: r.x, y: r.y, w: 1, h: v === 'cube' ? 1.2 : 1 }); }
    else if (k === 'material' || k === 'kind') { const set = k === 'kind' ? BUILDINGS : MATERIALS, was = o.name.replace(/ \d+$/, ''); if ([...Object.values(set).map(m => m.name), 'Споруда'].includes(was)) o.name = set[v].name; o[k] = v; }
    else if (k === 'centered') o.centered = e.target.checked;
    else if (k === 'name') o.name = v.trim() || o.name; else o[k] = v.trim();
  });
  renderPanel();
});
$('panel').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); });
$('panel').addEventListener('focusin', e => { if (LIM[e.target.dataset.k]) e.target.select(); });
let namesWas = null; // повзунок: малюємо одразу, а в історію йде одна зміна
document.addEventListener('input', e => { if (!('names' in (e.target.dataset || {}))) return; namesWas ??= JSON.stringify(P); (P.labels ||= { hide: false, alpha: 1 }).alpha = e.target.value / 100; e.target.closest('.seen').querySelector('b').textContent = `${e.target.value}%`; refresh(false); });
document.addEventListener('change', e => { if (!('names' in (e.target.dataset || {})) || !namesWas) return; const b = namesWas; namesWas = null; commit(b); });
for (const el of ['panel', 'layers', 'modes', 'order']) $(el).addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) actions[b.dataset.a](b.dataset.id); });

/* ---------- діалоги, файли ---------- */
const head = t => `<h2 id="dlgt" tabindex="-1" autofocus>${t}</h2>`;
let dbKey = 'tomato', dbEdit = '';
const dbNum = (id, t, v, u) => `<label class="f">${t}, ${u}<input id="${id}" inputmode="decimal" autocomplete="off" value="${v === null || v === undefined ? '' : nf(v, 3).replace(/\s/g, '')}"></label>`;
/** База: довідкові числа культури та власні сорти цього проєкту. */
function dbHTML() {
  const fruit = dbKey.startsWith('fruit:'), i = fruit ? fruitInfo(keyName(dbKey)) || { lo: null, height: null } : cropInfo(dbKey), l = P.varieties.filter(v => v.crop === dbKey), v = l.find(q => q.name === dbEdit), c = fruit ? null : cropById(dbKey), keys = [...CROPS.map(k => k.id), ...FRUIT.map(k => `fruit:${k.name}`)]; if (!keys.includes(dbKey)) keys.push(dbKey);
  return `${head('База культур і сортів')}<label class="f full">Культура<select id="dbcrop">${keys.map(k => `<option value="${esc(k)}" ${k === dbKey ? 'selected' : ''}>${esc(keyName(k))}${k.startsWith('fruit:') ? ' (сад)' : ''}</option>`).join('')}</select></label>
  <p class="dim" style="margin-top:10px">З довідника: ${i.lo === null ? 'урожайності немає' : `${range(i)} ${fruit ? 'з дорослої рослини' : 'з м²'}`}${i.height ? `, висота близько ${nf(i.height)} м` : ''}${c ? `, відстані ${nf(c.rowSpacing)} × ${nf(c.holeSpacing)} м` : ''}.</p>
  <h3>Мої сорти</h3><div class="list">${l.map(q => `<button data-a="dbpick" data-id="${esc(q.name)}"><span>${esc(q.name)}</span><small>${q.kg ? `${nf(q.kg)} кг з рослини` : 'без урожайності'}</small></button>`).join('') || '<p class="dim">Ще немає. Додайте перший нижче.</p>'}</div>
  <h3>${v ? 'Змінити сорт' : 'Новий сорт'}</h3><label class="f full">Назва сорту<input id="dbname" maxlength="80" autocomplete="off" value="${esc(dbEdit)}"></label>
  <div class="row">${dbNum('dbkg', 'Урожай з рослини', v?.kg, 'кг')}${dbNum('dbh', 'Висота', v?.height, 'м')}${fruit ? '' : dbNum('dbrow', 'Міжряддя', v?.row, 'м') + dbNum('dbhole', 'Між лунками', v?.hole, 'м')}</div><label class="f full">Нотатка<input id="dbnote" maxlength="200" autocomplete="off" value="${esc(v?.note || '')}"></label>
  <div class="acts">${btn('dbsave', 'Зберегти сорт', 'main')}${v ? btn('dbdel', 'Прибрати', 'del') : ''}${btn('x', 'Закрити')}</div>`;
}
const dlgs = {
  db: dbHTML,
  menu: () => `${head('Проєкт')}${txt('dname', 'Назва', P.name)}
    <div class="acts">${btn('savecopy', 'Завантажити копію', 'main')}${btn('open', 'Відкрити файл')}</div>${window.showSaveFilePicker && !window.claude?.use ? `<div class="acts">${btn('save', 'Зберегти у вибраний файл')}</div>` : ''}
    <div class="acts">${btn('copy', 'Копіювати як текст')}${btn('paste', 'Вставити текст')}</div>
    <h3>Проєкти в цьому браузері</h3><div class="list">${store.list().map(p => `<button data-a="load" data-id="${esc(p.id)}" ${p.id === P.id ? 'disabled' : ''}><span>${esc(p.name)}</span><small>${p.id === P.id ? 'відкрито' : 'відкрити'}</small></button>`).join('') || '<p class="dim">Браузер не дозволяє зберігати дані. Користуйтеся файлами.</p>'}</div>
    <div class="acts">${btn('new', 'Нова ділянка', 'main')}${btn('sample', 'Приклад')}${btn('tour', 'Навчання')}</div><div class="acts">${btn('askdel', 'Видалити цей проєкт', 'del')}${btn('x', 'Закрити')}</div>`,
  new: () => `${head('Нова ділянка')}${txt('nname', 'Назва', 'Мій город')}<div class="row">${num('nw', 'Ширина', 50)}${num('nh', 'Довжина', 100)}${num('ny', 'Сезон', new Date().getFullYear() + (new Date().getMonth() > 8), 'рік')}</div><div class="acts">${btn('create', 'Створити', 'main')}${btn('map', 'Обвести на мапі')}${btn('x', 'Скасувати')}</div>`,
  season: () => `${head('Новий сезон')}<p class="dim">Грядки й теплиці спільні для всіх сезонів, посадки в кожному свої.</p><div class="row">${num('sy', 'Рік', Math.max(...P.seasons.map(s => s.year)) + 1, 'рік')}</div><div class="acts">${btn('seasonCopy', 'Скопіювати посадки', 'main')}${btn('seasonEmpty', 'Почати з порожніх грядок')}${btn('x', 'Скасувати')}</div>`,
  paste: () => `${head('Вставити проєкт')}<label class="f full">Текст із «Копіювати як текст»<textarea id="ptext"></textarea></label><div class="acts">${btn('dopaste', 'Відкрити', 'main')}${btn('x', 'Скасувати')}</div>`,
  text: () => `${head('Текст проєкту')}<p class="dim">Скопіюйте все й збережіть, наприклад, у Нотатках.</p><textarea id="otext" readonly aria-label="Текст проєкту">${esc(JSON.stringify(P))}</textarea><div class="acts">${btn('copy', 'Копіювати', 'main')}${btn('x', 'Закрити')}</div>`,
  askdel: () => `${head('Видалити проєкт?')}<p>«${esc(P.name)}» зникне з цього браузера. Скасувати це не можна. Збережені файли залишаться.</p><div class="acts">${btn('dodel', 'Видалити', 'del')}${btn('x', 'Залишити')}</div>`,
};
function dialog(k) { $('dlgbody').innerHTML = dlgs[k](); if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0; }
const year = id => { const y = parseNum($(id).value); if (Number.isInteger(y) && y >= 1900 && y <= 2200) return y; $(id).setAttribute('aria-invalid', 'true'); $(id).focus(); return null; };
function load(text) {
  try {
    const p = M.parseProject(text);
    if (timer) flush();
    // не перезаписувати мовчки іншу версію того самого проєкту
    const was = store.get(p.id);
    if (was && was !== JSON.stringify(p)) { p.id = M.uid(); p.name = `${p.name} (з файлу)`.slice(0, 200); }
    open(p); $('dlg').close(); toast(`Відкрито «${p.name}»`);
  } catch (e) { $('dlg').close(); toast(e.message); }
}
async function doSave(copy) {
  const known = !window.claude?.use && !copy && window.showSaveFilePicker, r = await saveFile(P, copy);
  if (r === 'saved') { dirty = false; flush(); toast(known ? 'Збережено у вибраний файл. Наступні збереження оновлять його ж' : copy ? 'Файл завантажується: шукайте його в «Завантаженнях»' : 'Файл проєкту передано на збереження'); }
  if (r === 'unavailable') dialog('text');
}
const dActs = {
  dbpick: n => { dbEdit = n; dialog('db'); },
  dbdel: () => { edit(() => { P.varieties = P.varieties.filter(v => v.crop !== dbKey || v.name !== dbEdit); }); dbEdit = ''; dialog('db'); },
  dbsave: () => {
    const name = $('dbname').value.trim(), bad = id => { $(id).setAttribute('aria-invalid', 'true'); $(id).focus(); }; if (!name) return bad('dbname');
    const v = { crop: dbKey, name, kg: null, height: null, row: null, hole: null, note: $('dbnote').value.trim() };
    for (const [id, k, hi] of [['dbkg', 'kg', 1e4], ['dbh', 'height', 100], ['dbrow', 'row', 10], ['dbhole', 'hole', 10]]) { const t = $(id)?.value.trim(); if (!t) continue; const x = parseNum(t); if (!(x >= (k === 'row' || k === 'hole' ? .02 : .001) && x <= hi)) return bad(id); v[k] = x; }
    edit(() => { const i = P.varieties.findIndex(q => q.crop === dbKey && (q.name === dbEdit || q.name.toLowerCase() === name.toLowerCase())); if (i < 0) P.varieties.push(v); else P.varieties[i] = v; });
    dbEdit = ''; dialog('db'); toast(`Сорт «${name}» збережено в базі`);
  },
  map: openMap,
  tour: () => startTour(), x: () => $('dlg').close(), save: () => { $('dlg').close(); doSave(); }, savecopy: () => { $('dlg').close(); doSave(true); }, open: () => $('file').click(), paste: () => dialog('paste'), new: () => dialog('new'), askdel: () => dialog('askdel'),
  copy: async () => { try { await navigator.clipboard.writeText(JSON.stringify(P)); $('dlg').close(); toast('Скопійовано'); } catch { if (!$('otext')) dialog('text'); $('otext').select(); } },
  dopaste: () => load($('ptext').value),
  load: id => { const t = store.get(id); if (t) { if (timer) flush(); try { open(M.parseProject(t)); $('dlg').close(); } catch (e) { $('dlg').close(); toast(e.message); } } },
  sample: () => { if (timer) flush(); open(sample()); pickSample(); $('dlg').close(); },
  create: () => {
    const v = ['nw', 'nh'].map(k => { const i = $(`f-${k}`), n = parseNum(i.value), ok = n >= 1 && n <= 1000; i.setAttribute('aria-invalid', String(!ok)); return ok ? n : null; }), y = year('f-ny');
    if (v.includes(null) || !y) return;
    if (timer) flush(); const own = P.varieties; // база сортів переходить у новий план
    open(M.createProject({ name: $('f-nname').value.trim() || 'Мій город', w: round(v[0]), h: round(v[1]), year: y })); if (own.length) { P.varieties = own; dirty = true; flush(); } $('dlg').close();
  },
  seasonCopy: () => { const y = year('f-sy'); if (y) { edit(() => M.addSeason(P, y, P.activeSeasonId)); $('dlg').close(); } },
  seasonEmpty: () => { const y = year('f-sy'); if (y) { edit(() => M.addSeason(P, y)); $('dlg').close(); } },
  dodel: () => {
    const id = P.id; clearTimeout(timer); timer = 0; store.remove(id); const n = store.list()[0]; let p;
    try { p = n && M.parseProject(store.get(n.id)); } catch { /* пошкоджений запис: створимо новий */ }
    open(p || M.createProject({ w: 50, h: 100 })); $('dlg').close();
  },
};
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) return $('dlg').close(); const b = e.target.closest('[data-a]'); if (b) dActs[b.dataset.a](b.dataset.id); });
$('dlg').addEventListener('change', e => { if (e.target.id === 'dbcrop') { dbKey = e.target.value; dbEdit = ''; return dialog('db'); } if (e.target.id === 'f-dname') edit(() => { P.name = e.target.value.trim() || P.name; }); });
$('file').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) f.size > 2e7 ? toast('Файл завеликий') : load(await f.text()); });

for (const [id, f] of Object.entries({ menu: () => dialog('menu'), plot: () => { setMode('plan'); if (W < 700) document.querySelector('main').classList.remove('shut'); fit(); }, undo: () => travel(undo, redo), redo: () => travel(redo, undo), pick: () => { framing = false; stamp = null; mark = null; setHand(false); refresh(); }, hand: () => setHand(true), ruler: () => setRuler(!trace?.ruler), pipeok: () => endTrace(true), pipeno: () => mark ? endMark() : stamp ? setStamp(null) : endTrace(false), frame: () => setFrame(!framing), zin: () => zoom(1.5), zout: () => zoom(1 / 1.5), fit: () => fit() })) $(id).addEventListener('click', f);
$('sunm').innerHTML = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'].map((n, i) => `<option value="${i + 1}">${n}</option>`).join('');
$('sun').addEventListener('click', () => { if (!sun.on && W < 700) { if (!document.querySelector('main').classList.contains('shut')) $('grip').click(); } sunSet({ on: !sun.on }); if (sun.on) toast('Тінь приблизна: рівна земля, висоти з панелі об’єктів'); });
$('sunx').addEventListener('click', () => sunSet({ on: false })); $('sunm').addEventListener('change', e => sunSet({ m: +e.target.value }));
$('sund').addEventListener('change', e => sunSet({ d: Math.max(1, Math.round(+e.target.value) || 1) })); $('sunt').addEventListener('input', e => { const t = +e.target.value; if (sunPlay) sunStop(); sunSet({ t }); });
$('sunrun').addEventListener('click', () => sunPlay ? sunStop() : sunStart());
$('pipesel').addEventListener('change', e => { if (mark) { mark.i = +e.target.value; refresh(); } else { const n = stamp.n; setStamp(FRUIT.find(k => k.name === e.target.value)); stamp.n = 0; } });
$('grid').addEventListener('change', () => refresh(false)); $('snapon').addEventListener('change', () => { $('snap').disabled = !$('snapon').checked; });
$('palette').addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) add(b.dataset.add); });
function fold(hide) {
  document.querySelector('main').classList.toggle('noleft', hide); const t = hide ? "Показати панель об'єктів" : "Сховати панель об'єктів";
  const b = $('fold'); b.setAttribute('aria-expanded', String(!hide)); b.setAttribute('aria-label', t); b.title = t;
}
fold(!!store.flag('noleft'));
$('fold').addEventListener('click', () => {
  // увесь план був видно: вписати його знову, інакше лишити ту саму середину
  const whole = view.x <= 0 && view.y <= 0 && view.x + W / view.s >= P.plot.w && view.y + H / view.s >= P.plot.h, w0 = W, hide = $('fold').getAttribute('aria-expanded') === 'true';
  fold(hide); store.flag('noleft', hide); W = cv.clientWidth; H = cv.clientHeight;
  if (whole) fit(true); else { view.x -= (W - w0) / 2 / view.s; paint(); }
});
$('grip').addEventListener('click', () => { const s = document.querySelector('main').classList.toggle('shut'); $('grip').setAttribute('aria-expanded', String(!s)); $('griptext').textContent = s ? 'Показати панель' : 'Згорнути панель'; });
addEventListener('pagehide', () => timer && flush());
document.addEventListener('visibilitychange', () => { if (document.hidden && timer) flush(); });
document.fonts?.ready.then(() => refresh(false));

/* ---------- навчання ---------- */
let pressed = false; for (const [n, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) addEventListener(n, () => { pressed = v; }, true);
const shutPanel = v => { if (document.querySelector('main').classList.contains('shut') !== v) $('grip').click(); };
const tour = createTour({
  ctx: {
    get P() { return P; }, get sun() { return sun; }, get mode() { return mode; }, get marking() { return !!mark; }, get busy() { return !!drag; }, get pressed() { return pressed; },
    select: id => { if (mode !== 'plan') setMode('plan'); if (!mark) select(id); }, panel: v => shutPanel(!v), fit: () => fit(), sunOff: () => sunSet({ on: false }), plan: () => setMode('plan'),
    boxOf: o => { if (!o) return null; const r = M.absRect(P, o), c = cv.getBoundingClientRect(), left = Math.max(c.left, c.left + (r.x - view.x) * view.s), top = Math.max(c.top, c.top + (r.y - view.y) * view.s); return { left, top, right: Math.min(c.right, c.left + (r.x + r.w - view.x) * view.s), bottom: Math.min(c.bottom, c.top + (r.y + r.h - view.y) * view.s) }; },
  },
  onEnd: done => {
    const k = practice; if (!k) return; open(k.own, { fresh: false }); practice = null; ({ undo, redo, dirty } = k); view = k.view; mode = 'plan'; $('left').classList.remove('plumb'); sunSet(k.sun); flush(); if (W < 700) shutPanel(false); refresh();
    toast(done ? 'Навчання пройдено. Ось ваш план' : 'Ваш план на місці. Навчання можна знову відкрити в меню «Проєкт»');
  },
});
function startTour() {
  if ($('dlg').open) $('dlg').close(); $('invite')?.remove(); store.flag('tour', true); if (tour.on) return; if (timer) flush(); setMode('plan'); if (timer) flush();
  const own = P, year = P.seasons.find(s => s.id === P.activeSeasonId).year, keep = { own, undo, redo, dirty, view: { ...view }, sun: { ...sun } }; sunSet({ on: false, m: 6, d: 15, t: 600 });
  const p = M.createProject({ name: 'Навчальна ділянка', w: 12, h: 10, year }); practice = { ...keep, play: p }; open(p, { fresh: false }); fit(); tour.start();
}
function invite() {
  if (store.flag('tour')) return; const e = document.createElement('div'); e.id = 'invite'; e.innerHTML = '<p><b>Показати, як тут усе працює?</b><br>Коротке навчання на окремій ділянці.</p><div><button data-n>Не зараз</button><button data-y class="main">Почати</button></div>';
  e.addEventListener('click', q => { if (q.target.closest('[data-y]')) startTour(); else if (q.target.closest('[data-n]')) { store.flag('tour', true); e.remove(); toast('Навчання чекає в меню «Проєкт»'); } }); $('stage').append(e);
}

/* ---------- старт ---------- */
{ const l = document.createElement('datalist'); l.id = 'plants'; l.innerHTML = PLANTS.map(n => `<option value="${n}">`).join(''); document.body.append(l); }
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ project: P }));
function start(d) {
  let p;
  for (const t of [store.last(), d?.project]) if (!p && t) try { p = M.parseProject(t); } catch { /* пошкоджений запис не блокує запуск */ }
  // один раз показати оновлений приклад тим, хто дивився на старий; старий план лишається у списку проєктів
  const old = p && /^Приклад/.test(p.name) && !store.flag('look3') ? p : null;
  if (old) p = null;
  readColors(); const first = !p; open(p || sample(), { fresh: false }); if (first) pickSample();
  store.flag('look3', true); if (old) toast(`«${old.name}» збережено: кнопка «Проєкт»`);
  resizeWatch.observe(cv); invite();
}
hot?.ready ? hot.ready(start) : start(hot?.data);
