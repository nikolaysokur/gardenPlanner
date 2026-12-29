// Модель проєкту. Усі розміри в метрах. Похідні числа (площа, лунки) не зберігаються.
// Координати дитини теплиці відносні до теплиці, секції відносні до грядки.
// Сезон є окремою сутністю: грядки спільні, секції належать сезону.
import { rectPoly, clip, halfPlanes, round, overlapArea, contains, visibleAreas, area, commonArea, inPoly, simple, segments, dist } from './geometry.js';
import { layoutHoles, MIN_SPACING } from './planting.js';
import { cropById, CROPS, TYPES, LAYERS, MATERIALS, BUILDINGS, MOWERS, PIPES, TANKS, PIPE_KINDS, PARTS, ENDS, THREADS, VARIANTS, TANK_OUT } from './catalog.js';

export const SCHEMA = 2;
export const MIN_SIZE = 0.1, MAX_SIZE = 1000;
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const WATER = { supply: null, minutes: 60, reserve: 10, headerD: 20 }; // supply: л/год, null = не задано
export const DRIP = { every: 1, step: 0.2, flow: 1.5, side: 'start' }; // приклад стрічки 16 мм; змінюється в панелі
export const same = m => [m, m, m, m];

export function createProject({ name = 'Мій город', w = 20, h = 30, year = new Date().getFullYear() } = {}) {
  const s = { id: uid(), year, name: String(year) };
  return { app: 'garden-planner', schemaVersion: SCHEMA, id: uid(), name, plot: { w, h, base: 'soil', north: 0 },
    layers: {}, water: { ...WATER }, mower: 0.4, mowing: { ...MOWING },
    varieties: [], objects: [], sections: [], seasons: [s], activeSeasonId: s.id };
}
/** Контур ділянки: власні кути або прямокутник w × h. */
export const plotPoly = p => p.plot.outline || rectPoly(0, 0, p.plot.w, p.plot.h);
export const plotArea = p => area(plotPoly(p));
/** Чому такий контур не підходить (або ''). */
export function outlineProblem(pts) {
  if (!simple(pts)) return 'Сторони ділянки не можуть перетинатися';
  if (area(pts) < 1) return 'Ділянка замала';
  return [0, 1].some(k => Math.max(...pts.map(q => q[k])) - Math.min(...pts.map(q => q[k])) > MAX_SIZE) ? `Ділянка більша за ${MAX_SIZE} м` : '';
}
/** Задати кути. Початок координат лишається у верхньому лівому куті рамки, тож об'єкти зсуваються разом із ним; повертає цей зсув. */
export function setOutline(p, pts) {
  const x = Math.min(...pts.map(q => q[0])), y = Math.min(...pts.map(q => q[1])), o = pts.map(q => [round(q[0] - x), round(q[1] - y)]);
  p.plot.outline = o; p.plot.w = Math.max(...o.map(q => q[0])); p.plot.h = Math.max(...o.map(q => q[1]));
  if (p.plot.geo) p.plot.geo = { ...p.plot.geo, x: round(p.plot.geo.x - x), y: round(p.plot.geo.y - y) };
  if (x || y) for (const k of p.objects) if (k.points) k.points = k.points.map(q => [round(q[0] - x), round(q[1] - y)]); else if (!k.parentId) { k.x = round(k.x - x); k.y = round(k.y - y); }
  return { x, y };
}
/** Змінити довжину сторони i: її другий кут рухається вздовж неї. */
export function setSide(pts, i, len) {
  const j = (i + 1) % pts.length, [ax, ay] = pts[i], [bx, by] = pts[j], k = len / dist(pts[i], pts[j]), out = pts.map(q => [...q]);
  out[j] = [ax + (bx - ax) * k, ay + (by - ay) * k]; return out;
}
/** Чи лежить об'єкт повністю на ділянці. */
export function onPlot(p, o, r = absRect(p, o)) {
  const box = { x: 0, y: 0, w: p.plot.w, h: p.plot.h }, poly = p.plot.outline;
  if (!poly) return contains(box, r);
  if (o?.points) return segments(o.points).every(([a, b]) => { const n = Math.ceil(dist(a, b) / .25) || 1; for (let i = 0; i <= n; i++) if (!inPoly([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n], poly, .01)) return false; return true; });
  const R = r.w / 2, own = o && isRound(o) ? Array.from({ length: 32 }, (_, i) => [r.x + R + R * Math.cos(i * Math.PI / 16), r.y + R + R * Math.sin(i * Math.PI / 16)]) : rectPoly(r.x, r.y, r.w, r.h);
  const a = area(own); return commonArea(poly, own) >= a - Math.max(1e-3, a * 1e-3);
}
/** Сусідні дерева, кущі й споруди: центр поза ділянкою. Вони лише дають тінь. */
export function outside(p, o) {
  if (!['tree', 'bush', 'building'].includes(o.type)) return false;
  const r = absRect(p, o), x = r.x + r.w / 2, y = r.y + r.h / 2; return !inPoly([x, y], plotPoly(p), .01);
}
/** Закріплене: сам об'єкт, вміст закріпленої грядки або теплиця, у якій закріплено хоч одну грядку. */
export const pinned = (p, o) => !!o && (isSection(o) ? pinned(p, byId(p, o.bedId)) : !!o.lock || children(p, o.id).some(c => c.lock));
/** Порядок знизу догори. Без ручних змін вирішує вид, а серед однакових порядок додавання. o.z ставить об'єкт на рівень іншого виду. Вода й виноски завжди зверху. */
const RANK = { cover: 10, path: 20, greenhouse: 30, building: 40, bed: 50, tree: 60, bush: 60 };
export const stacks = o => !!o && o.type in RANK;
const rankOf = o => o.type === 'path' && o.parentId ? 35 : RANK[o.type];
export const levelOf = o => o.z ?? rankOf(o);
export const stackOf = p => p.objects.filter(stacks).map((o, i) => [levelOf(o), i, o]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(k => k[2]);
/** how: top | up | down | bottom. «Вище» й «нижче» переступають через найближчий об'єкт, з яким є перетин. Повертає false, якщо рухати нікуди. */
export function restack(p, ids, how) {
  const all = stackOf(p), set = new Set(ids); for (const o of p.objects) if (o.parentId && set.has(o.parentId)) set.add(o.id); // теплиця рухається разом із грядками
  const block = all.filter(o => set.has(o.id)); if (!block.length) return false;
  const up = how === 'top' || how === 'up', rest = all.filter(o => !set.has(o.id)), edge = up ? all.indexOf(block[0]) : all.indexOf(block.at(-1));
  const cand = rest.filter(o => up ? all.indexOf(o) > edge : all.indexOf(o) < edge), rects = block.map(o => absRect(p, o)), near = cand.filter(o => rects.some(r => overlapArea(r, absRect(p, o)) > 1e-6));
  const goal = how === 'top' ? cand.at(-1) : how === 'bottom' ? cand[0] : how === 'up' ? near[0] : near.at(-1); if (!goal) return false;
  const z = levelOf(goal), out = p.objects.filter(o => !block.includes(o)); out.splice(out.indexOf(goal) + (up ? 1 : 0), 0, ...block); p.objects = out;
  for (const o of block) if (z === rankOf(o)) delete o.z; else o.z = z;
  return true;
}
export const isRound = o => !!TYPES[o.type]?.round && o.shape !== 'cube';
export const byId = (p, id) => p.objects.find(o => o.id === id) || p.sections.find(s => s.id === id) || null;
export const isSection = o => !!o && 'bedId' in o;
export const children = (p, id) => p.objects.filter(o => o.parentId === id);
/** Єдина секція, що займає всю грядку: тоді грядку й посадку редагують разом. */
export const wholeSection = (p, b) => { const l = sectionsOf(p, b.id); return l.length === 1 && l[0].w >= b.w - 1e-6 && l[0].h >= b.h - 1e-6 ? l[0] : null; };
export const sectionsOf = (p, bedId, seasonId = p.activeSeasonId) =>
  p.sections.filter(s => s.bedId === bedId && s.seasonId === seasonId);

/** Початок системи координат, у якій лежить об'єкт. */
export function origin(p, o) {
  const up = isSection(o) ? byId(p, o.bedId) : o.parentId && byId(p, o.parentId);
  if (!up) return { x: 0, y: 0 };
  const u = origin(p, up);
  return { x: u.x + up.x, y: u.y + up.y };
}
export function absRect(p, o) {
  if (o.type === 'pipe') {
    const xs = o.points.map(q => q[0]), ys = o.points.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }
  const u = origin(p, o);
  return { x: u.x + o.x, y: u.y + o.y, w: o.w, h: o.h };
}
export const freeName = (p, base) => {
  const used = new Set(p.objects.map(o => o.name));
  let i = 1; while (used.has(`${base} ${i}`)) i++;
  return `${base} ${i}`;
};
/** Значення, властиві лише певному виду об'єкта. */
const EXTRA = {
  cover: () => ({ material: 'lawn' }), path: () => ({ material: 'grass' }), building: () => ({ kind: 'shed' }),
  tree: () => ({ variety: '' }), bush: () => ({ variety: '' }), tank: () => ({ volume: 1000, shape: 'cube' }), sprinkler: () => ({ flow: 300 }), part: () => ({ kind: 'valve', ends: 'ff', size: '3/4', variant: 'coupler' }), tap: () => ({ size: '3/4', gender: 'm' }),
};
export function addPipe(p, points, d = 25, extra = {}) {
  const o = { id: uid(), type: 'pipe', parentId: null, name: freeName(p, extra.kind && extra.kind !== 'pe' ? PIPE_KINDS[extra.kind].name.replace(/ \(.*/, '') : 'Труба'), kind: 'pe', pn: '6', d, ...PIPE_KINDS[extra.kind]?.emit, ...extra, points: points.map(q => q.map(v => round(v))) };
  p.objects.push(o); return o;
}
export function addObject(p, type, rect, name, extra) {
  const o = { id: uid(), type, parentId: null, name: name || freeName(p, extra?.material ? MATERIALS[extra.material].name : TYPES[type].name),
    x: round(rect.x), y: round(rect.y), w: round(rect.w), h: round(rect.h), ...EXTRA[type]?.(), ...extra };
  p.objects.push(o);
  if (type === 'greenhouse') p.objects.forEach(b => reparent(p, b)); else reparent(p, o);
  return o;
}
/** Те, що повністю лежить у теплиці, стає її вмістом; вийшло зовсім: відв'язується. */
export function reparent(p, bed) {
  if (!bed || !TYPES[bed.type]?.inHouse) return;
  const r = absRect(p, bed), houses = p.objects.filter(o => o.type === 'greenhouse');
  const cur = houses.find(g => g.id === bed.parentId);
  if (cur && overlapArea(absRect(p, cur), r) > 0) return;
  const g = houses.find(k => contains(absRect(p, k), r)) || null;
  bed.parentId = g ? g.id : null;
  const u = origin(p, bed);
  bed.x = round(r.x - u.x); bed.y = round(r.y - u.y);
}
export function defaultsFor(cropId) {
  const c = cropById(cropId);
  return { rowSpacing: c.rowSpacing, holeSpacing: c.holeSpacing, margins: same(c.margin), color: c.color };
}
/** Найбільший вільний проміжок уздовж довгої сторони грядки. */
export function freeSlot(p, bed) {
  const along = bed.w >= bed.h, len = along ? bed.w : bed.h;
  const used = sectionsOf(p, bed.id).map(s => along ? [s.x, s.x + s.w] : [s.y, s.y + s.h]).sort((a, b) => a[0] - b[0]);
  let at = 0, best = [0, 0];
  for (const [a, b] of [...used, [len, len]]) {
    if (a - at > best[1] - best[0]) best = [at, a];
    at = Math.max(at, b);
  }
  const size = round(best[1] - best[0]);
  if (size < MIN_SIZE) return null;
  return along ? { x: round(best[0]), y: 0, w: size, h: bed.h } : { x: 0, y: round(best[0]), w: bed.w, h: size };
}
export function addSection(p, bed, cropId = 'tomato', rect = freeSlot(p, bed), extra = {}) {
  if (!rect) return null;
  const s = { id: uid(), bedId: bed.id, seasonId: p.activeSeasonId, ...rect, cropId, customName: '', variety: '',
    ...defaultsFor(cropId), plantsPerHole: 1, direction: bed.w >= bed.h ? 0 : 90, centered: true, offsetRow: 0, offsetHole: 0, drip: null, ...extra };
  p.sections.push(s);
  return s;
}
export function splitSection(p, s) {
  const along = s.w >= s.h, k = along ? 'w' : 'h', half = round(s[k] / 2);
  if (half < MIN_SIZE) return null;
  const spots = markSpots(p, s);
  const n = { ...s, id: uid(), margins: [...s.margins], drip: s.drip && { ...s.drip } };
  n[along ? 'x' : 'y'] = round(s[along ? 'x' : 'y'] + half);
  n[k] = round(s[k] - half); s[k] = half;
  p.sections.push(n); delete n.note;
  if (spots) { remark(p, s, spots); remark(p, n, spots); }
  return n;
}
/** Задати абсолютний прямокутник об'єкта або секції, зберігши зміст узгодженим. */
export function setRect(p, o, r) {
  if (o.type === 'pipe') {
    const b = absRect(p, o), dx = r.x - b.x, dy = r.y - b.y;
    o.points = o.points.map(([x, y]) => [round(x + dx), round(y + dy)]); return;
  }
  const u = origin(p, o), old = { ...o };
  o.w = round(Math.min(MAX_SIZE, Math.max(MIN_SIZE, r.w))); o.h = round(Math.min(MAX_SIZE, Math.max(MIN_SIZE, r.h)));
  o.x = round(r.x - u.x); o.y = round(r.y - u.y);
  if (isSection(o)) {
    const b = byId(p, o.bedId);
    o.w = Math.min(o.w, b.w); o.h = Math.min(o.h, b.h);
    o.x = round(Math.min(Math.max(0, o.x), b.w - o.w)); o.y = round(Math.min(Math.max(0, o.y), b.h - o.h));
  } else if (o.w !== old.w || o.h !== old.h) {
    if (o.type === 'bed') { // секції всіх сезонів змінюються пропорційно
      const kx = o.w / old.w, ky = o.h / old.h;
      for (const s of p.sections) if (s.bedId === o.id) {
        const x2 = round((s.x + s.w) * kx), y2 = round((s.y + s.h) * ky);
        s.x = round(s.x * kx); s.y = round(s.y * ky); s.w = round(x2 - s.x); s.h = round(y2 - s.y);
      }
    } else if (o.type === 'greenhouse') for (const c of children(p, o.id)) { // вміст теплиці лишається на місці
      c.x = round(c.x + old.x - o.x); c.y = round(c.y + old.y - o.y);
    }
  }
}
/** Круг задається центром і діаметром. */
export function setCircle(p, o, { cx, cy, d }) {
  const r = absRect(p, o), D = Math.max(MIN_SIZE, d ?? r.w), x = cx ?? r.x + r.w / 2, y = cy ?? r.y + r.h / 2;
  setRect(p, o, { x: x - D / 2, y: y - D / 2, w: D, h: D });
}
/** Поворот на 90° за годинниковою стрілкою навколо центра разом із вмістом. */
export function rotate90(p, o) {
  const H = o.h;
  const turn = (k, parentH) => { const { x, y, w, h } = k; k.x = round(parentH - y - h); k.y = x; k.w = h; k.h = w; };
  const later = [], spin = (bed, bh) => p.sections.forEach(s => { if (s.bedId === bed.id) { const q = markSpots(p, s); if (q) later.push([s, q.map(k => ({ ...k, x: bh - k.y, y: k.x }))]); turn(s, bh); s.direction = (s.direction + 90) % 180; const [t, r, b, l] = s.margins; s.margins = [l, t, r, b]; } });
  if (o.type === 'bed') spin(o, H);
  else for (const c of children(p, o.id)) { const ch = c.h; turn(c, H); spin(c, ch); }
  const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
  [o.w, o.h] = [o.h, o.w];
  o.x = round(cx - o.w / 2, 2); o.y = round(cy - o.h / 2, 2);
  later.forEach(([s, q]) => remark(p, s, q));
}
export function removeItem(p, id) {
  const ids = new Set([id, ...children(p, id).map(c => c.id)]);
  p.objects = p.objects.filter(o => !ids.has(o.id));
  p.sections = p.sections.filter(s => !ids.has(s.id) && !ids.has(s.bedId));
}
export function duplicate(p, o) {
  const copy = (src, patch) => {
    const n = { ...src, id: uid(), name: src.type === 'tree' || src.type === 'bush' ? src.name : freeName(p, src.name.replace(/ \d+$/, '') || TYPES[src.type].name), ...patch };
    delete n.lock; // копію одразу можна рухати
    if (n.points) n.points = n.points.map(([x, y]) => [round(x + 0.5), round(y + 0.5)]);
    p.objects.push(n);
    p.sections.filter(s => s.bedId === src.id).forEach(s => p.sections.push({ ...structuredClone(s), id: uid(), bedId: n.id }));
    return n;
  };
  const kids = children(p, o.id);
  const n = copy(o, o.points ? {} : o.w >= o.h ? { y: round(o.y + o.h + 0.5) } : { x: round(o.x + o.w + 0.5) });
  kids.forEach(k => copy(k, { parentId: n.id }));
  reparent(p, n);
  return n;
}
/** Без вкладених: те, що лежить у вибраній теплиці, рухається разом із нею. */
export const topIds = (p, ids) => { const l = [...new Set(ids)].filter(i => p.objects.some(o => o.id === i)); return l.filter(i => !l.includes(byId(p, i).parentId)); };
export function boundsOf(p, ids) {
  const a = ids.map(i => absRect(p, byId(p, i))), x = Math.min(...a.map(r => r.x)), y = Math.min(...a.map(r => r.y));
  return { x, y, w: Math.max(...a.map(r => r.x + r.w)) - x, h: Math.max(...a.map(r => r.y + r.h)) - y };
}
export function moveGroup(p, ids, dx, dy) { for (const i of ids) { const o = byId(p, i); if (pinned(p, o)) continue; const r = absRect(p, o); setRect(p, o, { ...r, x: r.x + dx, y: r.y + dy }); } }
/** Копії групи поруч: праворуч, якщо там ще ділянка, інакше знизу або з малим зсувом. Повертає id копій. */
export function duplicateGroup(p, ids) {
  const b = boundsOf(p, ids), fits = (x, y) => x + b.w <= p.plot.w + 1e-6 && y + b.h <= p.plot.h + 1e-6;
  const [dx, dy] = fits(b.x + b.w + .5, b.y) ? [round(b.w + .5), 0] : fits(b.x, b.y + b.h + .5) ? [0, round(b.h + .5)] : [.5, .5];
  return ids.map(i => { const o = byId(p, i), r = absRect(p, o), n = duplicate(p, o); setRect(p, n, { ...r, x: r.x + dx, y: r.y + dy }); reparent(p, n); return n.id; });
}
/**
 * Місця для дерев чи кущів у прямокутнику a: ряди вздовж довгої сторони, по центру.
 * Зайняті місця (споруди, грядки, доріжки, інші крони) і все поза ділянкою пропускаються.
 */
export function plantSpots(p, a, { row, step, d, edge, stagger }) {
  const wide = a.w >= a.h, L = (wide ? a.w : a.h) - 2 * edge, T = (wide ? a.h : a.w) - 2 * edge, out = { spots: [], skipped: 0 };
  if (L < -1e-9 || T < -1e-9 || !(row > 0 && step > 0)) return out;
  const n = Math.floor(L / step + 1e-6) + 1, m = Math.floor(T / row + 1e-6) + 1; if (n * m > 2000) return { ...out, many: true };
  const u0 = edge + (L - (n - 1) * step) / 2, v0 = edge + (T - (m - 1) * row) / 2, R = d / 2;
  const near = (r, x, y) => Math.hypot(x - Math.max(r.x, Math.min(x, r.x + r.w)), y - Math.max(r.y, Math.min(y, r.y + r.h)));
  const busy = p.objects.filter(o => ['bed', 'greenhouse', 'building', 'tank', 'path', 'tree', 'bush'].includes(o.type)).map(o => ({ o, r: absRect(p, o) }));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const u = u0 + i * step + (stagger && j % 2 ? step / 2 : 0), v = v0 + j * row; if (u > edge + L + 1e-6) continue;
    const x = round(a.x + (wide ? u : v), 2), y = round(a.y + (wide ? v : u), 2);
    const free = onPlot(p, { type: 'tree' }, { x: x - R, y: y - R, w: d, h: d }) && !busy.some(({ o, r }) =>
      o.type === 'path' ? near(r, x, y) < .3 : o.type === 'tree' || o.type === 'bush' ? Math.hypot(x - r.x - r.w / 2, y - r.y - r.h / 2) < R + r.w / 2 - .05 : near(r, x, y) < R - .01);
    free ? out.spots.push([x, y]) : out.skipped++;
  }
  return out;
}
export const addPlant = (p, { type, name, d }, [x, y]) => addObject(p, type, { x: x - d / 2, y: y - d / 2, w: d, h: d }, name);
export function addSeason(p, year, copyFrom) {
  const s = { id: uid(), year, name: String(year) };
  p.seasons.push(s);
  if (copyFrom) p.sections.filter(k => k.seasonId === copyFrom).forEach(k => p.sections.push({ ...structuredClone(k), id: uid(), seasonId: s.id }));
  p.activeSeasonId = s.id;
  return s;
}

const cache = new Map();
/** Розкладка лунок секції в координатах грядки. Контур обрізається грядкою. */
export function layoutOf(p, s) {
  const b = byId(p, s.bedId);
  const key = [b.w, b.h, s.x, s.y, s.w, s.h, s.rowSpacing, s.holeSpacing, s.plantsPerHole, ...s.margins, s.direction, s.centered, s.offsetRow, s.offsetHole].join();
  const hit = cache.get(s.id);
  if (hit?.key === key) return hit.value;
  const x = Math.max(0, s.x), y = Math.max(0, s.y), w = Math.min(b.w, s.x + s.w) - x, h = Math.min(b.h, s.y + s.h) - y;
  const value = layoutHoles(w > 0 && h > 0 ? rectPoly(x, y, w, h) : [], { ...s, margin: s.margins });
  if (cache.size > 5000) cache.clear();
  cache.set(s.id, { key, value });
  return value;
}
export const cropName = s => s.cropId === 'custom' ? s.customName || 'Інша культура' : cropById(s.cropId).name;
/** Лунки секції: ключ «ряд:місце» та координати в грядці. Ряд 0 верхній або лівий. */
export const holesOf = (p, s) => { const l = layoutOf(p, s); return l.rows.flatMap((r, i) => Array.from({ length: r.n }, (_, k) => ({ key: `${i}:${k}`, x: r.x + l.dx * l.step * k, y: r.y + l.dy * l.step * k }))); };
/** Позначені сорти, що досі влучають у лунки: [{ name, color, keys }]. */
export function marksOf(p, s) {
  if (!s.marks?.length) return []; const rows = layoutOf(p, s).rows;
  return s.marks.map(m => ({ ...m, keys: m.at.filter(k => { const [i, n] = k.split(':'); return rows[i] && +n < rows[i].n; }) }));
}
/** Склад секції по сортах: позначені лунки, а решта має сорт секції. */
export function mixOf(p, s) {
  const all = layoutOf(p, s).holes, out = marksOf(p, s).filter(m => m.keys.length).map(m => ({ name: m.name, color: m.color, holes: m.keys.length })), rest = all - out.reduce((a, m) => a + m.holes, 0);
  if (rest > 0) { const same = out.find(m => m.name.toLowerCase() === s.variety.trim().toLowerCase()); if (same) same.holes += rest; else out.unshift({ name: s.variety, color: s.color, holes: rest }); }
  return out.map(m => ({ ...m, plants: m.holes * s.plantsPerHole }));
}
/** Перенести позначки на лунки нової розкладки за місцем на грядці. from: [{ x, y, m }]. */
function remark(p, s, from) {
  const near = Math.min(s.rowSpacing, s.holeSpacing) * .6, marks = s.marks.map(m => ({ ...m, at: [] }));
  for (const h of holesOf(p, s)) { let b = null, d = near; for (const q of from) { const e = dist([q.x, q.y], [h.x, h.y]); if (e < d) { d = e; b = q; } } if (b) marks[b.m].at.push(h.key); }
  s.marks = marks;
}
const markSpots = (p, s) => { if (!s.marks?.length) return null; const at = new Map(s.marks.flatMap((m, i) => m.at.map(k => [k, i]))); return holesOf(p, s).filter(h => at.has(h.key)).map(h => ({ x: h.x, y: h.y, m: at.get(h.key) })); };
export const label = s => cropName(s) + (s.variety ? `, ${s.variety}` : '');

/**
 * Поверхні без подвійного підрахунку: основа, покриття, доріжки, а зверху грядки й споруди.
 * Дерева й кущі площу не зменшують. Круглі бочки віднімаються як круги.
 */
export function surfaces(p) {
  const pick = t => p.objects.filter(o => o.type === t);
  const bounds = { x: 0, y: 0, w: p.plot.w, h: p.plot.h };
  const order = [null, ...stackOf(p).filter(o => o.type !== 'tree' && o.type !== 'bush'), ...pick('tank').filter(o => !isRound(o))];
  const rects = order.map(o => o ? absRect(p, o) : bounds), a = visibleAreas(rects, bounds, p.plot.outline);
  for (const t of pick('tank').filter(isRound)) {
    const r = absRect(p, t), x = r.x + r.w / 2, y = r.y + r.h / 2;
    if (p.plot.outline && !inPoly([x, y], p.plot.outline)) continue;
    for (let i = rects.length - 1; i >= 0; i--) { const q = rects[i]; if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) { a[i] = Math.max(0, a[i] - Math.PI * r.w * r.w / 4); break; } }
  }
  const rows = order.map((o, i) => ({ id: o?.id || null, type: o?.type || 'base', name: o?.name || 'Решта ділянки', material: o ? o.material : p.plot.base, area: a[i] }))
    .filter(r => ['base', 'cover', 'path'].includes(r.type));
  const mow = rows.filter(r => MATERIALS[r.material].mow && r.area > 1e-6), sum = l => l.reduce((s, r) => s + r.area, 0);
  const lawn = sum(mow.filter(r => r.type !== 'path')), path = sum(mow.filter(r => r.type === 'path'));
  return { rows, mow, wild: sum(rows.filter(r => r.material === 'wild')), lawn, path, total: lawn + path, distance: (lawn + path) / p.mower };
}

/** Умови покосу: швидкість ходи, км/год; скільки м² вистачає на травозбірник (0: без нього); хвилин на спорожнення. Вибрано умовно. */
export const MOWING = { model: 'lme180', speed: 3, bag: 50, empty: 2 };
/** Час на покіс, хв: смуги з перекриттям 10 % і ще 10 % на розвороти, як у розрахунку Cornell, плюс спорожнення травозбірника. */
export function mowTime(p, area) {
  const { speed, bag, empty } = p.mowing, walk = area / (p.mower * .9) / (speed * 1000 / 60) * 1.1, bags = bag && area > 0 ? Math.ceil(area / bag - 1e-9) : 0;
  return { walk, bags, bagTime: bags * empty, total: walk + bags * empty, distance: area / (p.mower * .9) };
}

export function stats(p, bedFilter = () => true) {
  const beds = p.objects.filter(o => o.type === 'bed' && bedFilter(o)), rows = new Map();
  const t = { beds: beds.length, bedArea: 0, houses: p.objects.filter(o => o.type === 'greenhouse').length, sections: 0, holes: 0, plants: 0 };
  for (const b of beds) {
    t.bedArea += b.w * b.h;
    for (const s of sectionsOf(p, b.id)) {
      const l = layoutOf(p, s);
      for (const m of mixOf(p, s)) { const k = cropName(s) + (m.name ? `, ${m.name}` : ''), r = rows.get(k) || { name: k, color: s.color, holes: 0, plants: 0 }; r.holes += m.holes; r.plants += m.plants; rows.set(k, r); }
      t.sections++; t.holes += l.holes; t.plants += l.plants;
    }
  }
  t.crops = [...rows.values()].sort((a, b) => b.plants - a.plants);
  return t;
}
export function warnings(p) {
  const out = [], R = new Map(p.objects.map(o => [o.id, absRect(p, o)]));
  const beds = p.objects.filter(o => o.type === 'bed'), houses = p.objects.filter(o => o.type === 'greenhouse');
  for (const o of p.objects) if (!outside(p, o) && !onPlot(p, o, R.get(o.id))) out.push({ id: o.id, text: `${o.name}: виходить за межі ділянки` });
  const pairs = (list, f) => list.forEach((a, i) => list.slice(i + 1).forEach(b => f(a, b)));
  const cross = (a, b) => { if (overlapArea(R.get(a.id), R.get(b.id))) out.push({ id: a.id, text: `${a.name} накладається на «${b.name}»` }); };
  pairs(beds, cross); pairs(houses, cross);
  for (const g of houses) for (const b of beds)
    if (overlapArea(R.get(g.id), R.get(b.id)) && !contains(R.get(g.id), R.get(b.id))) out.push({ id: b.id, text: `${b.name}: виходить за стіну теплиці «${g.name}»` });
  const builds = p.objects.filter(o => o.type === 'building'), plants = p.objects.filter(o => ['tree', 'bush'].includes(o.type));
  pairs(builds, cross); for (const b of builds) for (const o of [...beds, ...houses]) cross(o, b);
  pairs(plants, (a, b) => {
    if (a.type === 'bush' && b.type === 'bush' && a.name === b.name) return; // кущі одного ряду змикаються навмисно
    const A = R.get(a.id), B = R.get(b.id), gap = Math.hypot(A.x + A.w / 2 - B.x - B.w / 2, A.y + A.h / 2 - B.y - B.h / 2) - A.w / 2 - B.w / 2;
    if (gap < -0.01) out.push({ id: a.id, text: `${a.name} і ${b.name}: крони перекриваються на ${round(-gap, 1).toLocaleString('uk-UA')} м` });
  });
  for (const t of plants) for (const b of builds) {
    const A = R.get(t.id), B = R.get(b.id), x = A.x + A.w / 2, y = A.y + A.h / 2;
    if (Math.hypot(x - Math.max(B.x, Math.min(x, B.x + B.w)), y - Math.max(B.y, Math.min(y, B.y + B.h))) < A.w / 2 - 0.01) out.push({ id: t.id, text: `${t.name}: крона заходить на «${b.name}»` });
  }
  for (const b of beds) {
    const list = sectionsOf(p, b.id);
    pairs(list, (a, c) => { if (overlapArea(a, c)) out.push({ id: a.id, text: `${b.name}: секції «${label(a)}» і «${label(c)}» накладаються, рослини пораховано двічі` }); });
    for (const s of list) if (!layoutOf(p, s).holes) out.push({ id: s.id, text: `${b.name}, ${label(s)}: відступ більший за секцію, лунки не вміщаються` });
  }
  return out;
}

/** Перевірити файл і повернути чистий проєкт. Кидає Error зі зрозумілим текстом. */
export function parseProject(input) {
  let d = input;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { throw new Error('Це не JSON-файл або він пошкоджений.'); } }
  if (!d || d.app !== 'garden-planner') throw new Error('Це не файл планувальника городу.');
  if (!(d.schemaVersion >= 1)) throw new Error('У файлі немає версії формату.');
  if (d.schemaVersion > SCHEMA) throw new Error('Файл створено новішою версією планувальника.');
  const bad = what => { throw new Error(`Файл пошкоджений: ${what}.`); };
  const num = (v, lo, hi, what) => typeof v === 'number' && v >= lo && v <= hi ? v : bad(what);
  const str = (v, def = '') => typeof v === 'string' ? v.slice(0, 200) : def;
  const arr = (v, what) => Array.isArray(v) ? v : bad(what);
  const seen = new Set();
  const id = v => { if (typeof v !== 'string' || !/^[\w-]{1,64}$/.test(v) || seen.has(v)) bad('неправильний або повторний id'); seen.add(v); return v; };
  const rect = (o, w) => ({ x: num(o.x, -1e4, 1e4, w), y: num(o.y, -1e4, 1e4, w), w: num(o.w, 1e-3, MAX_SIZE, w), h: num(o.h, 1e-3, MAX_SIZE, w) });
  const one = (v, set, def) => Object.hasOwn(set, v) ? v : def;
  const obj = v => v && typeof v === 'object' ? v : {};
  const plot = { w: num(d.plot?.w, 1, MAX_SIZE, 'розмір ділянки'), h: num(d.plot?.h, 1, MAX_SIZE, 'розмір ділянки'), base: one(d.plot.base, MATERIALS, 'soil'), north: num(d.plot.north ?? 0, 0, 360, 'північ') };
  if (d.plot.outline) {
    const pts = arr(d.plot.outline, 'контур ділянки'); if (pts.length < 3 || pts.length > 100) bad('контур ділянки');
    plot.outline = pts.map(q => arr(q, 'контур ділянки')).map(q => [num(q[0], 0, MAX_SIZE, 'контур ділянки'), num(q[1], 0, MAX_SIZE, 'контур ділянки')]);
    if (outlineProblem(plot.outline)) bad('контур ділянки');
    plot.w = Math.max(...plot.outline.map(q => q[0])); plot.h = Math.max(...plot.outline.map(q => q[1]));
  }
  if (d.plot.geo) {
    const g = d.plot.geo, w = "прив'язка до мапи";
    plot.geo = { at: [num(arr(g.at, w)[0], -85, 85, w), num(g.at[1], -180, 180, w)], x: num(g.x, -1e4, 1e4, w), y: num(g.y, -1e4, 1e4, w), turn: num(g.turn, -7, 7, w), show: !!g.show };
  }
  const seasons = arr(d.seasons, 'немає сезонів').map(s => ({ id: id(s?.id), year: num(s.year, 1900, 2200, 'рік сезону'), name: str(s.name, String(s.year)) }));
  if (!seasons.length) bad('немає сезонів');
  const tall = (o, n) => { if (o.lock === true) n.lock = true; if (Number.isFinite(o.z)) n.z = o.z; if (typeof o.note === 'string' && o.note) n.note = o.note.slice(0, 5000); if (o.height !== undefined) n.height = num(o.height, 0, 100, 'висота'); return n; };
  const objects = arr(d.objects, "немає об'єктів").map(o => {
    if (!Object.hasOwn(TYPES, o?.type)) bad("невідомий тип об'єкта");
    const n = { id: id(o.id), type: o.type, parentId: o.parentId ?? null, name: str(o.name, 'Без назви') }, w = `розміри «${n.name}»`;
    if (o.type === 'pipe') {
      if (o.lock === true) n.lock = true; if (typeof o.note === 'string' && o.note) n.note = o.note.slice(0, 5000);
      const pts = arr(o.points, w); if (pts.length < 2 || pts.length > 500) bad(w);
      const kind = one(o.kind, PIPE_KINDS, 'pe'), K = PIPE_KINDS[kind], e = K.emit;
      return { ...n, kind, pn: ['6', '10', '16'].includes(o.pn) ? o.pn : '6', d: K.sizes.includes(o.d) ? o.d : K.d, ...(e ? { step: num(o.step ?? e.step, .05, 10, w), flow: num(o.flow ?? e.flow, 0, 1000, w) } : {}), points: pts.map(q => arr(q, w).slice(0, 2)).map(q => [num(q[0], -1e4, 1e4, w), num(q[1], -1e4, 1e4, w)]) };
    }
    Object.assign(n, rect(o, w));
    tall(o, n);
    if (o.type === 'cover' || o.type === 'path') n.material = one(o.material, MATERIALS, 'lawn');
    if (o.type === 'building') n.kind = one(o.kind, BUILDINGS, 'other');
    if (o.type === 'tree' || o.type === 'bush') n.variety = str(o.variety);
    if (o.type === 'tank') { n.volume = num(o.volume, 0, 1e6, "об'єм бака"); n.shape = one(o.shape, TANKS, 'round'); }
    const thr = v => THREADS.includes(v) ? v : '3/4';
    if (o.type === 'tank' && Object.hasOwn(TANK_OUT, o.out)) n.out = o.out;
    if (o.type === 'tap') { n.size = thr(o.size); n.gender = o.gender === 'f' ? 'f' : 'm'; }
    if (o.type === 'part') Object.assign(n, { kind: one(o.kind, PARTS, 'valve'), ends: one(o.ends, ENDS, 'ff'), size: thr(o.size), variant: one(o.variant, VARIANTS, 'coupler') });
    if (o.type === 'sprinkler') n.flow = num(o.flow, 0, 1e5, 'витрата дощувача');
    return n;
  });
  const houses = new Set(objects.filter(o => o.type === 'greenhouse').map(o => o.id)), beds = new Set(objects.filter(o => o.type === 'bed').map(o => o.id));
  for (const o of objects) if (o.parentId !== null && (!TYPES[o.type].inHouse || !houses.has(o.parentId))) bad("неправильна вкладеність об'єктів");
  const sIds = new Set(seasons.map(s => s.id));
  const sections = arr(d.sections, 'немає секцій').map(s => {
    if (!beds.has(s?.bedId) || !sIds.has(s.seasonId)) bad('секція без грядки або сезону');
    const n = num(s.plantsPerHole, 1, 100, 'рослин у лунці');
    if (!Number.isInteger(n)) bad('рослин у лунці');
    return { ...tall(s, {}), id: id(s.id), bedId: s.bedId, seasonId: s.seasonId, ...rect(s, 'розміри секції'),
      cropId: CROPS.some(c => c.id === s.cropId) ? s.cropId : 'custom', customName: str(s.customName), variety: str(s.variety),
      rowSpacing: num(s.rowSpacing, MIN_SPACING, 100, 'крок рядів'), holeSpacing: num(s.holeSpacing, MIN_SPACING, 100, 'крок лунок'),
      margins: (d.schemaVersion === 1 ? same(s.margin) : arr(s.margins, 'відступи').length === 4 ? s.margins : bad('відступи')).map(m => num(m, 0, 100, 'відступ')),
      drip: s.drip ? { every: Math.round(num(s.drip.every, 1, 20, 'полив')), step: num(s.drip.step, 0.05, 10, 'полив'), flow: num(s.drip.flow, 0, 1000, 'полив'), side: s.drip.side === 'end' ? 'end' : 'start' } : null,
      color: /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : cropById(s.cropId).color,
      plantsPerHole: n, direction: num(s.direction ?? 0, -360, 360, 'напрямок рядів'), centered: !!s.centered,
      offsetRow: num(s.offsetRow ?? 0, -100, 100, 'зсув рядів'), offsetHole: num(s.offsetHole ?? 0, -100, 100, 'зсув лунок'),
      ...(Array.isArray(s.marks) && s.marks.length ? { marks: s.marks.slice(0, 50).map(m => ({ name: str(m?.name).trim() || 'Сорт', color: /^#[0-9a-f]{6}$/i.test(m?.color) ? m.color : '#2f6fde', at: (Array.isArray(m?.at) ? m.at : []).filter(k => /^\d{1,5}:\d{1,6}$/.test(k)).slice(0, 20000) })) } : {}) };
  });
  const opt = (v, hi, w) => v === null || v === undefined ? null : num(v, 0, hi, w);
  const varieties = (Array.isArray(d.varieties) ? d.varieties : []).slice(0, 2000).filter(v => v && typeof v.crop === 'string' && str(v.name).trim()).map(v => ({ crop: str(v.crop), name: str(v.name).trim(), kg: opt(v.kg, 1e4, 'урожайність сорту'), height: opt(v.height, 100, 'висота сорту'), row: opt(v.row, 100, 'відстань сорту'), hole: opt(v.hole, 100, 'відстань сорту'), note: str(v.note) }));
  const L = obj(d.layers), W = { ...WATER, ...obj(d.water) };
  const layers = Object.fromEntries(Object.keys(LAYERS).filter(k => L[k]).map(k => [k, { hide: !!L[k].hide, lock: !!L[k].lock }]));
  const water = { supply: W.supply === null ? null : num(W.supply, 1, 1e6, 'подача води'), minutes: num(W.minutes, 1, 1440, 'тривалість поливу'), reserve: num(W.reserve, 0, 100, 'запас'), headerD: PIPES.includes(W.headerD) ? W.headerD : 20 };
  const T = d.labels && typeof d.labels === 'object' ? { labels: { hide: !!d.labels.hide, alpha: num(d.labels.alpha ?? 1, .1, 1, 'прозорість підписів') } } : {};
  const Q = { ...MOWING, model: d.mower && d.mower !== MOWERS.lme180.width ? 'own' : MOWING.model, ...obj(d.mowing) };
  return { app: 'garden-planner', schemaVersion: SCHEMA, id: id(d.id), name: str(d.name, 'Без назви'), plot, layers, ...T, water, mower: num(d.mower ?? 0.4, 0.1, 5, 'ширина косарки'), mowing: { model: one(Q.model, MOWERS, 'own'), speed: num(Q.speed, .5, 15, 'швидкість косарки'), bag: num(Q.bag, 0, 1e5, 'травозбірник'), empty: num(Q.empty, 0, 60, 'травозбірник') }, varieties, objects, sections, seasons,
    activeSeasonId: sIds.has(d.activeSeasonId) ? d.activeSeasonId : seasons[0].id };
}

export function sampleProject() {
  const p = createProject({ name: 'Моя ділянка', w: 20, h: 25, year: 2027 });
  const add = (type, x, y, w, h, name, extra) => addObject(p, type, { x, y, w, h }, name, extra);
  add('cover', 1, 1, 10, 9.5, 'Фруктовий сад'); add('cover', 0, 20, 5, 5, 'Газон');
  add('path', 11.5, 0, 1, 25, 'Доріжка вздовж', { material: 'gravel' }); add('path', 0, 11, 20, 1, 'Доріжка впоперек', { material: 'gravel' });
  [['Яблуня', 3.1, 3.3, 3.4], ['Вишня', 8.3, 3.3, 3.2], ['Груша', 3.1, 8, 3.2], ['Слива', 8.5, 8, 2.9]].forEach(([n, x, y, d]) => add('tree', x - d / 2, y - d / 2, d, d, n));
  add('bush', 13.05, 2.45, 1.3, 1.3, 'Лохина'); add('bush', 13.05, 4.35, 1.3, 1.3, 'Смородина');
  add('greenhouse', 15, 0, 4, 12, 'Теплиця');
  const bed = (x, y, w, h, name, crop, row, hole, m, extra) => addSection(p, add('bed', x, y, w, h, name), crop, undefined, { rowSpacing: row, holeSpacing: hole, margins: same(m), ...extra });
  bed(15.3, 0.4, 1.3, 11.2, 'Томати', 'tomato', 0.7, 0.5, 0.25, { variety: 'високорослий' }); bed(17, 0.4, 1.4, 11.2, 'Огірки', 'cucumber', 0.8, 0.4, 0.25);
  bed(1, 13, 2.5, 10.5, 'Томати', 'tomato', 0.6, 0.5, 0.25, { variety: 'низькорослий' }); bed(4.1, 13, 2.5, 10.5, 'Батат', 'batat', 0.7, 0.35, 0.25);
  bed(7.5, 13, 2.5, 10.5, 'Перець', 'pepper', 0.5, 0.4, 0.25); bed(13.5, 15, 2.2, 8.5, 'Картопля', 'potato', 0.7, 0.35, 0.18); bed(16.3, 15, 2.2, 8.5, 'Полуниця', 'strawberry', 0.35, 0.35, 0.2);
  add('tank', 10.4, 12.1, 1, 1.2, 'Єврокуб 1'); add('tank', 13.4, 12.4, 1, 1.2, 'Єврокуб 2'); add('note', 4.2, 12.1, 2.3, 0.8, 'Батат');
  return p;
}
