// Полив: крапельні лінії вздовж рядів, розподільчі труби біля грядок, магістраль, перелік матеріалів.
import { rectPoly, halfPlanes, clipLine, round, dist, nearest, segments, lineLength } from './geometry.js';
import { nodesOf, bends, bendName, pipeLabel, emitOf, defThread } from './plumbing.js';
import { isRound, absRect, layoutOf, sectionsOf, addPipe } from './model.js';

export const JOIN = 0.15; // м: ближче цієї відстані труби вважаються з'єднаними
const SRC = ['tank', 'tap'];

/** Крапельні лінії секції в координатах ділянки: від краю до краю секції, одна на кожні `every` рядів. */
export function dripOf(p, s) {
  const d = s.drip, l = layoutOf(p, s), bed = p.objects.find(o => o.id === s.bedId), b = absRect(p, bed), lines = [];
  if (!d || !l.rows.length) return { lines, header: [], tape: 0, emitters: 0, flow: 0 };
  const planes = halfPlanes(rectPoly(b.x + s.x, b.y + s.y, s.w, s.h));
  for (let i = 0; i < l.rows.length; i += d.every) {
    const g = l.rows.slice(i, i + d.every), nx = -l.dy, ny = l.dx;
    const v = g.reduce((t, r) => t + (b.x + r.x) * nx + (b.y + r.y) * ny, 0) / g.length; // посередині групи рядів
    const seg = clipLine(planes, nx * v, ny * v, l.dx, l.dy);
    if (!seg) continue;
    const at = t => [nx * v + l.dx * t, ny * v + l.dy * t];
    lines.push(d.side === 'end' ? [at(seg[1]), at(seg[0])] : [at(seg[0]), at(seg[1])]);
  }
  const lens = lines.map(([a, c]) => dist(a, c)), emitters = lens.reduce((t, L) => t + Math.floor(L / d.step + 1e-6), 0);
  return { lines, header: lines.map(k => k[0]), tape: lens.reduce((a, c) => a + c, 0), emitters, flow: emitters * d.flow };
}
const touch = (A, B) => { // A, B: ламані; з'єднання там, де кінець однієї лежить на іншій
  const near = (q, L) => (L.length > 1 ? segments(L) : [[L[0], L[0]]]).some(([a, b]) => dist(q, nearest(q, a, b)) <= JOIN);
  return [A[0], A[A.length - 1]].some(q => near(q, B)) || [B[0], B[B.length - 1]].some(q => near(q, A));
};
/** Відстань від точки до стінки бака чи крана; 0, якщо точка всередині. */
const toSource = (q, s) => s.box ? Math.hypot(Math.max(s.box.x - q[0], 0, q[0] - s.box.x - s.box.w), Math.max(s.box.y - q[1], 0, q[1] - s.box.y - s.box.h)) : Math.max(0, dist(q, s.pts[0]) - s.r);
export function network(p) {
  const nodes = [];
  for (const o of p.objects) {
    const r = o.type === 'pipe' ? null : absRect(p, o), c = r && [r.x + r.w / 2, r.y + r.h / 2];
    if (o.type === 'pipe') nodes.push({ id: o.id, kind: 'pipe', o, pts: o.points });
    else if (SRC.includes(o.type)) nodes.push({ id: o.id, kind: 'source', o, pts: [c], r: r.w / 2, box: isRound(o) ? null : r });
    else if (o.type === 'sprinkler') nodes.push({ id: o.id, kind: 'sprinkler', o, pts: [c] });
    else if (o.type === 'bed') for (const s of sectionsOf(p, o.id)) if (s.drip) { const d = dripOf(p, s); if (d.lines.length) nodes.push({ id: s.id, kind: 'drip', o, s, d, pts: d.header }); }
  }
  const joined = (a, b) => {
    const src = a.kind === 'source' ? a : b.kind === 'source' ? b : null;
    if (!src) return touch(a.pts, b.pts);
    const other = src === a ? b : a; if (other.kind === 'source') return false;
    return [other.pts[0], other.pts[other.pts.length - 1]].some(q => toSource(q, src) <= JOIN);
  };
  const wet = new Set(nodes.filter(n => n.kind === 'source')), queue = [...wet];
  while (queue.length) { const a = queue.pop(); for (const n of nodes) if (!wet.has(n) && joined(a, n)) { wet.add(n); queue.push(n); } }
  nodes.forEach(n => { n.wet = wet.has(n); });
  return nodes;
}
/** Усі лінії, які треба з'єднувати: труби й розподільчі біля грядок. */
const linesOf = (p, pipes, drips) => [...pipes.map(n => ({ id: n.id, k: n.o.kind || 'pe', d: n.o.d, pts: n.pts })), ...drips.filter(n => n.pts.length > 1).map(n => ({ id: n.id, k: 'pe', d: p.water.headerD, pts: n.pts, header: true }))];
/** Різьба на виході джерела; extra: що докупити до самого джерела. */
function outletOf(o) {
  if (o.type === 'tap') return { thread: () => ({ g: o.gender || 'm', s: o.size || '3/4' }), extra: () => [] };
  const s = (d, want) => want || defThread(d);
  if ((o.out || (o.shape === 'cube' ? 's60' : 'bsp')) === 's60') return { thread: (d, w) => ({ g: 'm', s: s(d, w) }), extra: (w, d) => [`Перехідник для єврокуба S60×6 × ${s(d, w)}" ЗР`] };
  return { thread: (d, w) => ({ g: 'f', s: s(d, w) }), extra: (w, d) => [`Врізка в бак ${s(d, w)}" ВР`] };
}
export function irrigation(p) {
  const nodes = network(p), W = p.water, k = 1 + W.reserve / 100, drips = nodes.filter(n => n.kind === 'drip'), pipes = nodes.filter(n => n.kind === 'pipe'), spr = nodes.filter(n => n.kind === 'sprinkler');
  const sum = (l, f) => l.reduce((t, n) => t + f(n), 0);
  const t = { nodes, drips, pipes, sprinklers: spr, sources: nodes.filter(n => n.kind === 'source'), dry: nodes.filter(n => !n.wet) };
  t.tape = sum(drips, n => n.d.tape); t.emitters = sum(drips, n => n.d.emitters); t.lines = sum(drips, n => n.d.lines.length);
  t.flow = sum(drips, n => n.d.flow) + sum(spr, n => n.o.flow); t.water = t.flow * W.minutes / 60;
  t.volume = sum(t.sources, n => n.o.volume || 0); t.zones = W.supply && t.flow ? Math.ceil(t.flow / W.supply - 1e-9) : null;
  const byD = new Map(), put = (d, L) => L > 0.005 && byD.set(d, (byD.get(d) || 0) + L);
  pipes.forEach(n => put(pipeLabel(n.o), lineLength(n.pts))); drips.forEach(n => put(pipeLabel({ kind: 'pe', d: W.headerD, pn: '6' }), lineLength(n.pts)));
  for (const n of pipes) { const e = emitOf(n.o); if (e) { t.emitters += e.emitters; t.flow += e.flow; t.water = t.flow * W.minutes / 60; } }
  t.pipeLen = [...byD].sort((a, b) => b[0].localeCompare(a[0], 'uk', { numeric: true }));
  const lines = linesOf(p, pipes, drips), src = t.sources.map(n => ({ at: q => toSource(q, n), ...outletOf(n.o) }));
  t.joints = nodesOf(lines, src, p.objects.filter(o => o.type === 'part').map(o => { const r = absRect(p, o); return { o, at: [r.x + r.w / 2, r.y + r.h / 2] }; }));
  const m = v => `${Math.ceil(v * k - 1e-6)} м`, list = [], count = new Map(), one = (n, c = 1) => c && n && count.set(n, (count.get(n) || 0) + c);
  if (t.tape) list.push(['Крапельна стрічка на грядках', m(t.tape), 'Труби']);
  t.pipeLen.forEach(([d, L]) => list.push([d, m(L), 'Труби']));
  t.joints.forEach(n => n.items.forEach(i => one(i))); lines.forEach(L => one(bendName(L), bends(L)));
  if (t.lines) { one('Стартовий з’єднувач стрічки 16 для врізки в трубу', t.lines); one('Заглушка для крапельної стрічки 16', t.lines); }
  const group = n => /^Кран|^Електро|^Фільтр|^Редуктор|^Зворот|^Лічиль|^Насос/.test(n) ? 'Арматура' : /"/.test(n) ? 'Фітинги з різьбою' : 'Фітинги';
  list.push(...[...count].map(([n, c]) => [n, `${c} шт.`, group(n)]).sort((a, b) => a[2].localeCompare(b[2], 'uk') || a[0].localeCompare(b[0], 'uk', { numeric: true })));
  if (spr.length) list.push(['Дощувачі', `${spr.length} шт.`, 'Полив']);
  t.valves = p.objects.filter(o => o.type === 'part' && (o.kind === 'valve' || o.kind === 'solenoid')).length;
  t.zones = W.supply && t.flow ? Math.ceil(t.flow / W.supply - 1e-9) : null;
  t.list = list;
  return t;
}
/** Під'єднати все сухе до найближчої точки мережі Г-подібними трубами. Повертає кількість доданих труб або null без джерела. */
export function autoRoute(p, d = 25) {
  let nodes = network(p);
  if (!nodes.some(n => n.kind === 'source')) return null;
  const solid = p.objects.filter(o => ['bed', 'building', 'bush'].includes(o.type)).map(o => absRect(p, o));
  const cost = pts => segments(pts).reduce((t, [a, b]) => {
    const L = dist(a, b), n = Math.ceil(L / 0.2); let bad = 0;
    for (let i = 0; i < n; i++) { const f = (i + .5) / n, x = a[0] + f * (b[0] - a[0]), y = a[1] + f * (b[1] - a[1]); if (solid.some(r => x > r.x + .02 && x < r.x + r.w - .02 && y > r.y + .02 && y < r.y + r.h - .02)) bad++; }
    return t + L + (n ? bad / n * L * 4 : 0);
  }, 0);
  let added = 0;
  for (let guard = 0; guard < 300; guard++) {
    const dry = nodes.filter(n => !n.wet && n.kind !== 'pipe'), wet = nodes.filter(n => n.wet);
    if (!dry.length) break;
    let best = null;
    for (const n of dry) for (const q of [n.pts[0], n.pts.at(-1)]) for (const w of wet) {
      const from = (w.pts.length > 1 ? segments(w.pts) : [[w.pts[0], w.pts[0]]]).map(([a, b]) => nearest(q, a, b));
      if (w.pts.length > 1) from.push(w.pts[0], w.pts.at(-1));
      for (const f of from) for (const via of [[f[0], q[1]], [q[0], f[1]]]) {
        const pts = [f, via, q].filter((c, i, l) => !i || dist(c, l[i - 1]) > 0.01), c = pts.length > 1 ? cost(pts) : Infinity;
        if (!best || c < best.c) best = { c, pts };
      }
    }
    if (!best || best.c === Infinity) break;
    addPipe(p, best.pts.map(q => q.map(v => round(v))), d); added++;
    nodes = network(p);
  }
  return added;
}
