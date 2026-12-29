// Вузли водопроводу: які саме фітинги потрібні там, де труби сходяться, закінчуються або зустрічають арматуру.
import { dist, nearest, segments, lineLength } from './geometry.js';
import { PIPE_KINDS, FIT_THREADS, PARTS, THREADS } from './catalog.js';

export const NEAR = 0.15;
const SEX = { f: 'ВР', m: 'ЗР' }, opp = g => g === 'f' ? 'm' : 'f', q2 = s => `${s}"`;
const word = (k, m, f) => k === 'ppr' ? `${m} ППР` : `${m} ${f}`;
const COUPLER = (k, d) => ({ pe: `Муфта затискна ${d}`, ppr: `Муфта ППР ${d}`, drip: `З’єднувач для крапельної трубки ${d}`, tape: `З’єднувач для крапельної стрічки ${d}`, hose: `З’єднувач для шланга ${d}` }[k]);
const ELBOW = (k, d) => ({ pe: `Кутик затискний ${d}`, ppr: `Кутик ППР ${d}`, drip: `Кутик для крапельної трубки ${d}`, tape: null, hose: null }[k]);
const TEE = (k, a, b) => a === b ? { pe: `Трійник затискний ${a}`, ppr: `Трійник ППР ${a}`, drip: `Трійник для крапельної трубки ${a}`, tape: `Трійник для крапельної стрічки ${a}`, hose: `Трійник для шланга ${a}` }[k] : `Трійник перехідний ${k === 'ppr' ? 'ППР ' : ''}${a}×${b}×${a}`;
const CAP = (k, d) => ({ pe: `Заглушка затискна ${d}`, ppr: `Заглушка ППР ${d}`, drip: `Заглушка для крапельної трубки ${d}`, tape: `Заглушка для крапельної стрічки ${d}`, hose: `Заглушка для шланга ${d}` }[k]);
const ADAPT = (k, d, s, g) => ({ pe: `Муфта затискна ${d} × ${q2(s)} ${SEX[g]}`, ppr: `Муфта ППР ${d} × ${q2(s)} ${SEX[g]}`, drip: `Стартовий з’єднувач трубки ${d} × ${q2(s)} ${SEX[g]}`, tape: `Стартовий з’єднувач стрічки ${d} × ${q2(s)} ${SEX[g]}`, hose: `Штуцер для шланга ${d} × ${q2(s)} ${SEX[g]}` }[k]);
export const defThread = d => FIT_THREADS[d]?.[0] || '3/4';

/** Скрутити дві різьби {g, s}: протилежні одного розміру сходяться самі. */
export function threads(a, b) {
  if (a.s === b.s) return a.g !== b.g ? [] : [a.g === 'f' ? `Ніпель ${q2(a.s)} (ЗР–ЗР)` : `Муфта різьбова ${q2(a.s)} (ВР–ВР)`];
  const [x, y] = THREADS.indexOf(a.s) > THREADS.indexOf(b.s) ? [a, b] : [b, a];
  return [`Перехідник різьбовий ${q2(x.s)} ${SEX[opp(x.g)]} × ${q2(y.s)} ${SEX[opp(y.g)]}`];
}
/** Труба (k, d) до різьби {g, s}. */
export function toThread(c, t) {
  const has = FIT_THREADS[c.d]?.includes(t.s), s = has ? t.s : defThread(c.d), own = { g: opp(t.g), s };
  return [ADAPT(c.k, c.d, s, own.g), ...(c.k === 'hose' ? [`Хомут для шланга ${c.d}`] : []), ...(has ? [] : threads(own, t))];
}
/** Дві труби кінець у кінець. */
export function join(a, b, bend) {
  if (a.k === b.k) {
    const [x, y] = a.d >= b.d ? [a, b] : [b, a], e = bend && ELBOW(a.k, x.d);
    if (x.d === y.d) return [e || COUPLER(a.k, a.d)];
    return [...(e ? [e] : []), `${{ pe: 'Муфта затискна', ppr: 'Муфта ППР', drip: 'З’єднувач для крапельної трубки', tape: 'З’єднувач для крапельної стрічки', hose: 'З’єднувач для шланга' }[a.k]} перехідна ${x.d}×${y.d}`];
  }
  const s = defThread(Math.min(a.d, b.d)), main = { ...a };
  return [...toThread(main, { g: 'f', s }), ...toThread(b, { g: 'm', s })];
}
const emits = c => c.k === 'drip' || c.k === 'tape';
/** Відгалуження c від магістралі m. */
function branch(m, c, variant) {
  const s = FIT_THREADS[m.d]?.includes(defThread(c.d)) ? defThread(c.d) : defThread(m.d);
  if (variant === 'saddle') return [`Сідло (врізка) ${m.d} × ${q2(s)} ВР`, ...toThread(c, { g: 'f', s })];
  if (variant === 'teef' || variant === 'teem') { const g = variant.slice(-1); return [threadTee(m, s, g), ...toThread(c, { g, s })]; }
  if (emits(c) && !emits(m)) return [`Стартовий з’єднувач ${c.k === 'drip' ? 'трубки' : 'стрічки'} ${c.d} для врізки в трубу`];
  if (m.k !== c.k) return [threadTee(m, s, 'f'), ...toThread(c, { g: 'f', s })];
  return c.d <= m.d ? [TEE(m.k, m.d, c.d)] : [TEE(m.k, m.d, m.d), ...join(m, c)];
}
const threadTee = (m, s, g) => `Трійник ${m.k === 'ppr' ? 'ППР' : m.k === 'pe' ? 'затискний' : ''} ${m.d} × ${q2(s)} ${SEX[g]}`.replace('  ', ' ');

/** Назва самої арматури у списку покупок. */
export const partName = o => o.kind === 'fit' ? null : `${PARTS[o.kind].name} ${o.ends === 'comp' ? 'затискний' : `${q2(o.size)} ${({ ff: 'ВР–ВР', mm: 'ЗР–ЗР', fm: 'ВР–ЗР' })[o.ends]}`}`;

/** lines: [{ id, k, d, pts, tapes }]; sources: [{ at: q => відстань, thread }]; parts: об'єкти type 'part' із центром at. */
export function nodesOf(lines, sources, parts) {
  const spots = parts.map(o => ({ at: o.at, part: o.o, ends: [], src: null }));
  for (const L of lines) if (L.pts.length > 1) for (const [q, n] of [[L.pts[0], L.pts[1]], [L.pts.at(-1), L.pts.at(-2)]]) {
    const src = sources.find(s => s.at(q) <= NEAR) || null; let s = spots.find(k => dist(k.at, q) <= NEAR && (k.part || k.src === src));
    if (!s) spots.push(s = { at: q, part: null, ends: [], src }); s.src ||= src;
    s.ends.push({ id: L.id, k: L.k, d: L.d, a: Math.atan2(n[1] - q[1], n[0] - q[0]) });
  }
  const angle = (x, y) => { const t = Math.abs(Math.atan2(Math.sin(x.a - y.a), Math.cos(x.a - y.a))); return Math.PI - t > Math.PI / 6; };
  return spots.map(s => {
    const through = lines.filter(L => L.pts.length > 1 && !s.ends.some(e => e.id === L.id) && segments(L.pts).some(([a, b]) => dist(s.at, nearest(s.at, a, b)) <= NEAR)).map(L => ({ id: L.id, k: L.k, d: L.d, mid: true }));
    s.src ||= s.part && s.part.kind !== 'fit' ? sources.find(k => k.at(s.at) <= NEAR) || null : s.src;
    const items = [], o = s.part, add = l => items.push(...l), E = [...s.ends].sort((a, b) => b.d - a.d || (emits(a) ? 1 : 0) - (emits(b) ? 1 : 0)), v = o?.kind === 'fit' ? o.variant : null;
    if (o && o.kind !== 'fit') {
      add([partName(o)]);
      const ports = through.length ? [through[0], through[0]] : E.splice(0, s.src ? 1 : 2), extra = [...through.slice(1), ...E];
      if (o.ends === 'comp') {
        const pe = ports.filter(c => c.k === 'pe'), d = Math.max(0, ...pe.map(c => c.d)); if (d) items[0] += ` ${d}`;
        ports.forEach(c => { if (c.k !== 'pe') add(d ? join({ k: 'pe', d }, c) : [ADAPT(c.k, c.d, defThread(c.d), 'm')]); else if (c.d < d) add(join({ k: 'pe', d }, c)); });
        if (s.src && d) add(toThread({ k: 'pe', d }, s.src.thread(d)));
      } else {
        const g = [...o.ends].map(x => ({ g: x, s: o.size })), plan = l => l.flatMap((c, i) => c === 'src' ? threads(s.src.thread(null, o.size), g[i]) : toThread(c, g[i]));
        const list = s.src ? ['src', ...ports] : ports, A = plan(list), B = list.length === 2 ? plan([...list].reverse()) : A; add(B.length < A.length ? B : A);
      }
      if (s.src) add(s.src.extra(o.ends === 'comp' ? null : o.size, ports[0]?.d)); extra.forEach(c => ports[0] && add(branch(ports[0], c)));
      s.bad = !ports.length && !s.src; s.free = 2 - ports.length - (s.src ? 1 : 0);
    } else if (s.src) {
      E.forEach((c, i) => { if (i) return add(branch(E[0], c, v)); add(s.src.extra(null, c.d)); add(toThread(c, s.src.thread(c.d))); });
    } else if (through.length) {
      const m = through[0]; through.slice(1).forEach(c => add(branch(m, c, v))); E.forEach(c => add(branch(m, c, v)));
      if (!E.length && through.length === 1 && o) add(v === 'saddle' ? [`Сідло (врізка) ${m.d} × ${q2(o.size)} ВР`] : v === 'teef' || v === 'teem' ? [threadTee(m, o.size, v.slice(-1))] : [COUPLER(m.k, m.d)]);
    } else if (E.length === 1) {
      const c = E[0], g = /^(end|elbow)[fm]$/.test(v || '') ? v.slice(-1) : null;
      add(!g ? [CAP(c.k, c.d)] : v.startsWith('elbow') && (c.k === 'pe' || c.k === 'ppr') ? [`${word(c.k, 'Кутик', 'затискний')} ${c.d} × ${q2(o.size)} ${SEX[g]}`] : [ADAPT(c.k, c.d, FIT_THREADS[c.d]?.includes(o.size) ? o.size : defThread(c.d), g)]);
    } else if (E.length === 2) add(join(E[0], E[1], v !== 'coupler' && angle(E[0], E[1])));
    else if (E.length > 2) { // магістраль: пара кінців, що найбільше схожа на пряму
      let best = [0, 1], w = -1; E.forEach((a, i) => E.forEach((b, j) => { if (j <= i) return; const t = Math.abs(Math.atan2(Math.sin(a.a - b.a), Math.cos(a.a - b.a))) + (a.k === b.k ? 1 : 0) + (emits(a) || emits(b) ? -3 : 0); if (t > w + 1e-9) { w = t; best = [i, j]; } }));
      const m = E[best[0]], m2 = E[best[1]]; if (m.k !== m2.k || m.d !== m2.d) add(join(m, m2)); const rest = E.filter((_, i) => !best.includes(i)); rest.forEach(c => add(branch(m, c, v)));
      if (rest.every(c => emits(c) && !emits(m)) && m.k === m2.k && m.d === m2.d) add(join(m, m2)); // врізка не з'єднує саму магістраль
    } else s.bad = true;
    return { ...s, through, items };
  });
}
/** Згини труб: кутики лише для жорстких труб. */
export function bends(L) {
  if (!PIPE_KINDS[L.k].stiff) return 0;
  return L.pts.slice(1, -1).filter((q, i) => { const a = L.pts[i], b = L.pts[i + 2], u = Math.atan2(q[1] - a[1], q[0] - a[0]), v = Math.atan2(b[1] - q[1], b[0] - q[0]); return Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))) > Math.PI / 6; }).length;
}
export const pipeLabel = o => { const k = o.kind || 'pe'; return `${PIPE_KINDS[k].name} ${o.d} мм${k === 'pe' && o.pn ? ` PN${o.pn}` : ''}`; };
export const bendName = L => ELBOW(L.k, L.d);
export const emitOf = o => { const e = PIPE_KINDS[o.kind]?.emit; if (!e) return null; const n = Math.floor(lineLength(o.points) / (o.step || e.step) + 1e-6); return { emitters: n, flow: n * (o.flow ?? e.flow) }; };
