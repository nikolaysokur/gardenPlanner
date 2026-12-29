// Малювання плану. Одна секція = один шлях на canvas, лише видимі ряди й лунки.
import { rectPoly, halfPlanes, clipLine, overlapArea, signedArea, dist, segments } from './geometry.js';
import { isRound, pinned, plotPoly, absRect, layoutOf, sectionsOf, marksOf, label, stackOf, levelOf } from './model.js';
import { irrigation } from './water.js';
import { drawPhoto } from './photo.js';
import { shadows, sunDir } from './sun.js';
import { MATERIALS, BUILDINGS, TYPES, fruitByName, PARTS, PIPE_KINDS } from './catalog.js';

const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif';
export const nf = (v, d = 2) => v.toLocaleString('uk-UA', { maximumFractionDigits: d });
let C = {};
/** Змішати колір #rrggbb з іншим, k = частка другого. */
const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
export function readColors() {
  const el = document.createElement('i'); document.body.append(el);
  for (const k of ['out', 'plot', 'grid', 'grid2', 'soil', 'soil2', 'glass', 'glass2', 'ink', 'ui', 'accent', 'danger']) { el.style.color = `var(--${k})`; C[k] = getComputedStyle(el).color; }
  el.remove();
}
/** Вісім маркерів розміру; винесені назовні, щоб не закривати малу грядку. */
export function handles(r, v, gap) {
  const x = (r.x - v.x) * v.s, y = (r.y - v.y) * v.s, w = r.w * v.s, h = r.h * v.s, out = [];
  for (const [kx, ky] of [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]])
    out.push({ kx, ky, x: x + w * kx / 2 + (kx - 1) * gap, y: y + h * ky / 2 + (ky - 1) * gap });
  return out;
}
/** Вузли труби: її точки та середини відрізків (потягни середину, щоб додати згин). */
export function knots(o, v) {
  const at = q => ({ x: (q[0] - v.x) * v.s, y: (q[1] - v.y) * v.s });
  const out = o.points.map((q, i) => ({ ...at(q), i }));
  o.points.slice(1).forEach((q, i) => { const a = o.points[i]; if (Math.hypot(q[0] - a[0], q[1] - a[1]) * v.s > 50) out.push({ ...at([(q[0] + a[0]) / 2, (q[1] + a[1]) / 2]), i: i + 1, mid: true }); });
  return out;
}
/** Кути ділянки та середини сторін (потягни середину, щоб додати кут). */
export function corners(p, v) {
  const l = plotPoly(p), at = q => ({ x: (q[0] - v.x) * v.s, y: (q[1] - v.y) * v.s }), out = l.map((q, i) => ({ ...at(q), i }));
  l.forEach((a, i) => { const b = l[(i + 1) % l.length]; if (dist(a, b) * v.s > 60) out.push({ ...at([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), i: i + 1, mid: true }); });
  return out;
}
/** Тіні зливаються в один шар на окремому полотні, щоб накладання не темнішали. */
let veil = null;
function shade(ctx, p, sun, { W, H, dpr, v }) {
  const dark = .42 * Math.min(1, Math.max(0, (3 - sun.alt) / 9)), low = Math.min(1, sun.alt / 4); // сутінки й тіні біля обрію змінюються плавно
  if (dark) { ctx.fillStyle = '#1c2740'; ctx.globalAlpha = dark; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (sun.alt <= 0) return;
  veil ||= document.createElement('canvas'); if (veil.width !== ctx.canvas.width || veil.height !== ctx.canvas.height) { veil.width = ctx.canvas.width; veil.height = ctx.canvas.height; }
  const c = veil.getContext('2d'), k = v.s * dpr, list = shadows(p, sun), lay = (soft, alpha) => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, veil.width, veil.height); c.setTransform(k, 0, 0, k, -v.x * k, -v.y * k); c.fillStyle = c.strokeStyle = '#1f2a3a';
    for (const s of list) if (!!s.soft === soft) {
      c.beginPath();
      if (s.poly) { s.poly.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); if (s.base) c.rect(s.base.x, s.base.y, s.base.w, s.base.h); c.fill('evenodd'); }
      else { c.lineWidth = Math.min(.2, s.b * .15); c.moveTo(...s.stem[0]); c.lineTo(...s.stem[1]); c.stroke(); c.beginPath(); c.ellipse(s.at[0], s.at[1], s.a, s.b, s.turn, 0, 7); c.fill(); }
    }
    if (!soft) for (const s of list) if (s.solid) c.clearRect(s.base.x, s.base.y, s.base.w, s.base.h); // дахи освітлені
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha * low; ctx.drawImage(veil, 0, 0); ctx.restore();
  };
  lay(false, .4); if (list.some(s => s.soft)) lay(true, .12);
}
export function draw(ctx, { p, v, W, H, dpr, sel, gap, trace, grid = true, moving = false, drip = null, shaping = false, multi = [], band = null, ghost = null, marking = false, plumb = false, joint = null, sun = null }) {
  const on = k => !p.layers[k]?.hide;
  const X = x => (x - v.x) * v.s, Y = y => (y - v.y) * v.s;
  const box = r => [X(r.x), Y(r.y), r.w * v.s, r.h * v.s];
  const seen = r => r.x < v.x + W / v.s && r.y < v.y + H / v.s && r.x + r.w > v.x && r.y + r.h > v.y;
  const text = (t, x, y, size, color, o = {}) => {
    ctx.font = `${o.w || 600} ${size}px ${FONT}`; ctx.textAlign = o.a || 'center'; ctx.textBaseline = 'middle';
    if (o.halo) { ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = o.halo; ctx.strokeText(t, x, y); }
    ctx.fillStyle = color; ctx.fillText(t, x, y);
  };
  const width = (t, size) => { ctx.font = `600 ${size}px ${FONT}`; return ctx.measureText(t).width; };
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = C.out; ctx.fillRect(0, 0, W, H);
  const plot = { x: 0, y: 0, w: p.plot.w, h: p.plot.h }, poly = plotPoly(p), own = p.plot.outline;
  const trail = () => { ctx.beginPath(); poly.forEach((q, i) => i ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1]))); ctx.closePath(); };
  const ground = (r, m) => {
    const [x, y, w, h] = box(r), M = MATERIALS[m];
    ctx.fillStyle = M.color; ctx.beginPath(); ctx.roundRect(x, y, w, h, r === plot ? 0 : 3); ctx.fill();
    if (M.hatch) { // необроблене: штрихування навскіс
      const x0 = Math.max(x, 0), y0 = Math.max(y, 0), x1 = Math.min(x + w, W), y1 = Math.min(y + h, H), g = 11; if (x1 <= x0 || y1 <= y0) return;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip(); ctx.strokeStyle = M.hatch; ctx.lineWidth = 1; ctx.beginPath();
      for (let k = Math.floor((x0 + y0 - x - y) / g) * g + x + y; k < x1 + y1; k += g) { ctx.moveTo(k - y0, y0); ctx.lineTo(k - y1, y1); } ctx.stroke(); ctx.restore();
    }
    if (!M.mow || v.s < 5) return;
    // дрібні крапки трави; крок росте, коли план віддалено
    const g = v.s < 14 ? 2 : v.s < 30 ? 1 : .5; ctx.fillStyle = '#4f7d3455';
    for (let j = Math.max(0, Math.floor((v.y - r.y) / g)); j < Math.min(r.h, v.y + H / v.s - r.y) / g; j++)
      for (let i = Math.max(0, Math.floor((v.x - r.x) / g)); i < Math.min(r.w, v.x + W / v.s - r.x) / g - .5; i++) { const px = (i + (j % 2 ? .75 : .25)) * g, py = (j + .5) * g; if (px < r.w && py < r.h) ctx.fillRect(x + px * v.s, y + py * v.s, 1.5, 1.5); }
  };
  const pic = p.plot.geo?.show, halo = pic ? { halo: '#fffc' } : {};
  if (pic) { // знімок видно всюди, але за межами ділянки він блідий
    drawPhoto(ctx, p.plot.geo, v, W, H, dpr); if (!shaping) { trail(); ctx.rect(0, 0, W, H); ctx.fillStyle = C.out; ctx.globalAlpha = .6; ctx.fill('evenodd'); ctx.globalAlpha = 1; }
  } else {
    ctx.save(); trail(); ctx.fillStyle = C.plot; ctx.fill(); ctx.clip();
    if (p.plot.base !== 'soil') ground(plot, p.plot.base);
    ctx.restore();
  }
  const all = new Map(p.objects.map(o => [o.id, absRect(p, o)]));
  const seeT = marking || p.labels?.hide ? 0 : p.labels?.alpha ?? 1; // підписи об'єктів: 0 сховано, 1 суцільні
  const tag = (t, x, y) => { if (!seeT) return; const w = width(t, 13) + 12; ctx.fillStyle = '#fffbf2'; ctx.globalAlpha = .94 * seeT; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 10, w, 20, 5); ctx.fill(); ctx.globalAlpha = seeT; text(t, x, y + 1, 13, '#3b4a40'); ctx.globalAlpha = 1; };
  const named = (o, r, min = 30) => { const [x, y, w, h] = box(r); if (w > width(o.name, 13) + 16 && h > min) tag(o.name, x + w / 2, y + Math.min(18, h / 2)); else if (h > width(o.name, 13) + 16 && w > min - 8) { ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(-Math.PI / 2); tag(o.name, 0, 0); ctx.restore(); } };
  const R = all, labels = [], pills = [], tagged = [], view = halfPlanes(rectPoly(v.x, v.y, W / v.s, H / v.s), -0.5);
  const order = stackOf(p), mixed = order.some(o => o.z !== undefined);
  /** Підпис не показується, якщо його місце закрив об'єкт, піднятий вище. */
  const covered = (o, x, y) => mixed && order.slice(order.indexOf(o) + 1).some(k => ['cover', 'path', 'building', 'bed'].includes(k.type) && !p.layers[TYPES[k.type].layer]?.hide && (r => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h)(R.get(k.id)));
  const drawSurface = o => {
    const type = o.type, r = all.get(o.id); if (pic) ctx.globalAlpha = .5; ground(r, o.material); ctx.globalAlpha = 1;
    if (o.parentId) return; ctx.strokeStyle = MATERIALS[o.material].hatch || (MATERIALS[o.material].mow ? '#7ea667' : '#b3a488'); ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(...box(r), 3); ctx.stroke(); if (type === 'cover' && !p.objects.some(k => ['bed', 'building', 'greenhouse'].includes(k.type) && overlapArea(all.get(k.id), r))) labels.push(() => covered(o, r.x + r.w / 2, r.y + r.h / 2) || named(o, r, 24));
  };
  const pass = (lo, hi) => { for (const o of order) { const z = levelOf(o); if (z >= lo && z < hi && on(TYPES[o.type].layer) && seen(R.get(o.id))) ({ cover: drawSurface, path: drawSurface, greenhouse: drawHouse, building: drawBuilding, bed: drawBed, tree: drawPlant, bush: drawPlant })[o.type](o); } };

  pass(-Infinity, 30);
  // сітка: найдрібніший крок, що дає не менше 9 px
  const step = [0.1, 0.5, 1, 5, 10, 50, 100].find(s => s * v.s >= 9) || 100;
  const major = { 0.1: 10, 0.5: 2, 1: 5, 5: 2, 10: 5, 50: 2, 100: 5 }[step];
  const x0 = Math.max(0, v.x), x1 = Math.min(plot.w, v.x + W / v.s), y0 = Math.max(0, v.y), y1 = Math.min(plot.h, v.y + H / v.s);
  ctx.save(); trail(); ctx.clip();
  if (grid) for (const strong of [false, true]) {
    ctx.beginPath(); ctx.strokeStyle = strong ? C.grid2 : C.grid; ctx.lineWidth = 1;
    for (let i = Math.ceil(x0 / step - 1e-6); i * step <= x1; i++) if ((i % major === 0) === strong) { const x = Math.round(X(i * step)) + .5; ctx.moveTo(x, Y(y0)); ctx.lineTo(x, Y(y1)); }
    for (let i = Math.ceil(y0 / step - 1e-6); i * step <= y1; i++) if ((i % major === 0) === strong) { const y = Math.round(Y(i * step)) + .5; ctx.moveTo(X(x0), y); ctx.lineTo(X(x1), y); }
    ctx.stroke();
  }
  ctx.restore();
  trail(); ctx.lineJoin = 'round'; if (pic) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke(); } ctx.strokeStyle = '#5c6b62'; ctx.lineWidth = 2; ctx.stroke();
  if (own) { // довжина кожної сторони зовні контуру
    const cw = signedArea(own) > 0 ? 1 : -1;
    own.forEach((a, i) => {
      const b = own[(i + 1) % own.length], L = dist(a, b); if (L * v.s < 46) return;
      const nx = (b[1] - a[1]) / L * cw, ny = -(b[0] - a[0]) / L * cw; let t = Math.atan2(b[1] - a[1], b[0] - a[0]); if (t > 1.55) t -= Math.PI; else if (t <= -1.6) t += Math.PI;
      ctx.save(); ctx.translate(X((a[0] + b[0]) / 2) + nx * 14, Y((a[1] + b[1]) / 2) + ny * 14); ctx.rotate(t); text(`${nf(L, 1)} м`, 0, 0, 14, '#4b5b51', halo); ctx.restore();
    });
  } else {
  text(`${nf(plot.w)} м`, X(plot.w / 2), Y(0) - 14, 14, '#4b5b51', halo);
  if (X(0) > 26 || X(0) < 0) { ctx.save(); ctx.translate(X(0) - 12, Y(plot.h / 2)); ctx.rotate(-Math.PI / 2); text(`${nf(plot.h)} м`, 0, 0, 14, '#4b5b51', halo); ctx.restore(); }
  }

  function drawHouse(o) {
    const r = R.get(o.id), [x, y, w, h] = box(r);
    ctx.fillStyle = C.glass; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = C.glass2; ctx.globalAlpha = .45; ctx.lineWidth = 1; ctx.beginPath();
    const along = r.h >= r.w, L = along ? r.h : r.w; // дуги каркаса, лише малюнок
    if (v.s > 4) for (let i = 1; i < L; i++) along ? (ctx.moveTo(x, y + i * v.s), ctx.lineTo(x + w, y + i * v.s)) : (ctx.moveTo(x + i * v.s, y), ctx.lineTo(x + i * v.s, y + h));
    along ? (ctx.moveTo(x + w / 2, y), ctx.lineTo(x + w / 2, y + h)) : (ctx.moveTo(x, y + h / 2), ctx.lineTo(x + w, y + h / 2));
    ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
    if (!p.objects.some(k => k.parentId === o.id)) named(o, r, 24);
  }
  function drawBuilding(o) {
    const r = R.get(o.id), [x, y, w, h] = box(r);
    ctx.fillStyle = BUILDINGS[o.kind].color; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#0000001f'; ctx.beginPath(); // двосхилий дах: нижній схил темніший
    if (w >= h) ctx.rect(x, y + h / 2, w, h / 2); else ctx.rect(x + w / 2, y, w / 2, h);
    ctx.fill(); ctx.strokeStyle = '#0009'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
    if (w > width(o.name, 13) + 16 && h > 26) tag(o.name, x + w / 2, y + h / 2); else named(o, r, 24);
  }
  const wat = on('water') && p.objects.some(o => ['pipe', 'tank', 'tap', 'sprinkler'].includes(o.type)) || on('water') && p.sections.some(s => s.drip) ? irrigation(p) : null;
  function drawBed(o) {
    const r = R.get(o.id), [x, y, w, h] = box(r);
    ctx.fillStyle = C.soil; ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.fill();
    const secs = sectionsOf(p, o.id);
    for (const s of secs) {
      const sr = { x: r.x + s.x, y: r.y + s.y, w: s.w, h: s.h }, [sx, sy, sw, sh] = box(sr);
      ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
      ctx.fillStyle = s.color; ctx.globalAlpha = .28; ctx.fillRect(sx, sy, sw, sh); ctx.globalAlpha = 1;
      drawHoles(ctx, layoutOf(p, s), s, r, v, view); drawMarks(ctx, layoutOf(p, s), s, marksOf(p, s), r, v);
      ctx.restore();
      if (s.w < o.w || s.h < o.h) { ctx.strokeStyle = C.ui; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.strokeRect(sx, sy, sw, sh); ctx.setLineDash([]); }
    }
    ctx.strokeStyle = C.soil2; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.stroke();
    for (const s of secs) {
      const [sx, sy, sw, sh] = box({ x: r.x + s.x, y: r.y + s.y, w: s.w, h: s.h }), t = secs.length === 1 ? o.name : label(s);
      const pill = (rows, cx, cy, rot) => {
        if (!seeT) return; ctx.save(); ctx.translate(cx, cy); if (rot) ctx.rotate(-Math.PI / 2);
        const pw = Math.max(...rows.map(k => width(k, 13))) + 14, ph = rows.length * 17 + 6;
        ctx.fillStyle = '#fffbf2'; ctx.globalAlpha = .94 * seeT; ctx.beginPath(); ctx.roundRect(-pw / 2, -ph / 2, pw, ph, 5); ctx.fill(); ctx.globalAlpha = seeT;
        rows.forEach((k, i) => text(k, 0, (i - (rows.length - 1) / 2) * 17 + 1, 13, '#3b4a40')); ctx.restore();
      };
      const put = (rows, rot) => covered(o, r.x + s.x + s.w / 2, r.y + s.y + s.h / 2) || pills.push(() => pill(rows, sx + sw / 2, sy + sh / 2, rot));
      if (sw > width(t, 13) + 18 && sh > 24 && sw >= sh) put([t]);
      else if (sh > width(t, 13) + 18 && sw > 22) put([t], true);
      else if (sw > width(t, 13) + 18 && sh > 24) put([t]);
    }
    if (!secs.length && w > width(o.name, 13) + 8 && h > 18) { ctx.globalAlpha = seeT; text(o.name, x + w / 2, y + h / 2, 13, '#fff'); ctx.globalAlpha = 1; }
  }
  function drawPlant(o) {
    const r = R.get(o.id), q = r.w / 2 * v.s, x = X(r.x) + q, y = Y(r.y) + q;
    const c = q * .67; // зовнішнє кільце: діаметр крони; усередині листя зі спіральними прожилками
    ctx.fillStyle = '#ffffff30'; ctx.strokeStyle = '#4a7d57'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, q, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = o.type === 'tree' ? '#7dab6f' : '#74a468'; ctx.beginPath(); ctx.arc(x, y, c, 0, 7); ctx.fill(); ctx.strokeStyle = '#5b8a55'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = '#5f9157'; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * c * .75, y + Math.sin(a) * c * .75, x + Math.cos(a + .95) * c, y + Math.sin(a + .95) * c); }
    ctx.stroke(); ctx.fillStyle = '#6b5a3c'; ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, q * .06), 0, 7); ctx.fill();
    const berry = o.type === 'bush' && q > 5 && fruitByName(o.name)?.color;
    if (berry) { ctx.fillStyle = berry; ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.257 + .5, bx = x + Math.cos(a) * c * .62, by = y + Math.sin(a) * c * .62, br = Math.min(4, Math.max(1.4, q * .13)); ctx.moveTo(bx + br, by); ctx.arc(bx, by, br, 0, 7); } ctx.fill(); }
    if (v.s > 11 && !covered(o, r.x + r.w / 2, r.y + r.h / 2)) { // у густій посадці підписи не накладаються
      const w = width(o.name, 13) / 2 + 8, t = [x - w, x + w, y + q, y + q + 21];
      if (!tagged.some(k => t[0] < k[1] && k[0] < t[1] && t[2] < k[3] && k[2] < t[3])) { tagged.push(t); pills.push(() => tag(o.name, x, y + q + 10)); }
    }
  }
  pass(30, 60); if (sun) shade(ctx, p, sun, { W, H, dpr, v }); pass(60, Infinity);
  if (plumb) { ctx.fillStyle = '#f7f8f5'; ctx.globalAlpha = .62; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; } // розділ водопроводу: решта плану бліда
  if (wat) {
    const poly = pts => { ctx.beginPath(); pts.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); };
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const n of wat.drips) {
      if (!drip || drip(n)) { ctx.strokeStyle = '#cfe6f3'; ctx.lineWidth = Math.max(1, Math.min(2.5, .025 * v.s)); ctx.setLineDash([5, 4]);
      ctx.beginPath(); for (const [a, b] of n.d.lines) { ctx.moveTo(X(a[0]), Y(a[1])); ctx.lineTo(X(b[0]), Y(b[1])); } ctx.stroke(); ctx.setLineDash([]); }
      poly(n.pts); ctx.strokeStyle = n.wet ? '#2b6f9e' : C.danger; ctx.lineWidth = 3; ctx.stroke();
    }
    for (const n of wat.pipes) { poly(n.pts); ctx.strokeStyle = C.ui; ctx.lineWidth = 5.5; ctx.stroke(); const K = PIPE_KINDS[n.o.kind] || PIPE_KINDS.pe; ctx.strokeStyle = n.wet ? K.color : C.danger; ctx.lineWidth = 2 + n.o.d / 25; ctx.stroke();
      if (K.emit) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.setLineDash([1.6, 6]); ctx.stroke(); ctx.setLineDash([]); }
      if (plumb) { const i = n.pts.slice(1).map((q, j) => dist(q, n.pts[j])), j = i.indexOf(Math.max(...i)), a = n.pts[j], b = n.pts[j + 1]; if (i[j] * v.s > 64) pills.push(() => { let t = Math.atan2(b[1] - a[1], b[0] - a[0]); if (t > 1.55) t -= Math.PI; else if (t <= -1.6) t += Math.PI; ctx.save(); ctx.translate(X((a[0] + b[0]) / 2), Y((a[1] + b[1]) / 2)); ctx.rotate(t); text(`${n.o.d} · ${nf(i[j], 1)} м`, 0, -11, 12, K.color, { halo: '#fff', w: 700 }); ctx.restore(); }); }
    }
    ctx.lineCap = 'butt';
    for (const n of wat.sprinklers) { const r = R.get(n.id), x = X(n.pts[0][0]), y = Y(n.pts[0][1]); ctx.beginPath(); ctx.arc(x, y, r.w / 2 * v.s, 0, 7); ctx.fillStyle = '#2a86cf22'; ctx.fill(); ctx.strokeStyle = '#4d93b8'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fillStyle = n.wet ? '#3a84b5' : C.danger; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
    for (const n of wat.sources) {
      const r = R.get(n.id), q = Math.max(6, r.w / 2 * v.s), x = X(n.pts[0][0]), y = Y(n.pts[0][1]);
      if (n.box) { // єврокуб: ґратка й кришка посередині
        const [bx, by, bw, bh] = box(n.box); ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, Math.min(4, bw * .12)); ctx.fillStyle = '#a3cbe0'; ctx.fill(); ctx.strokeStyle = '#ffffffa0'; ctx.lineWidth = 1; ctx.beginPath();
        for (let i = 1; i < 4; i++) { ctx.moveTo(bx + bw * i / 4, by); ctx.lineTo(bx + bw * i / 4, by + bh); ctx.moveTo(bx, by + bh * i / 4); ctx.lineTo(bx + bw, by + bh * i / 4); } ctx.stroke();
        ctx.strokeStyle = '#3a7a9e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, Math.min(4, bw * .12)); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, Math.min(bw, bh) * .17, 0, 7); ctx.fillStyle = '#5f9fc0'; ctx.fill(); continue;
      }
      ctx.beginPath(); ctx.arc(x, y, q, 0, 7); ctx.fillStyle = n.o.type === 'tank' ? '#a3cbe0' : '#3a84b5'; ctx.fill(); ctx.strokeStyle = '#3a7a9e'; ctx.lineWidth = 2.5; ctx.stroke();
      if (n.o.type === 'tank' && q > 9) { ctx.beginPath(); ctx.arc(x, y, q * .65, 0, 7); ctx.strokeStyle = '#ffffff90'; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
  }
  if (wat) for (const j of wat.joints) {
    const x = X(j.at[0]), y = Y(j.at[1]), on2 = joint && dist(joint, j.at) < .02;
    if (!j.part) { if (plumb) pills.push(() => { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); const q = on2 ? 7 : 4.5; ctx.fillStyle = on2 ? C.accent : '#fff'; ctx.strokeStyle = on2 ? '#fff' : '#2b5f80'; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(-q, -q, q * 2, q * 2); ctx.fill(); ctx.stroke(); ctx.restore(); }); continue; }
    const big = plumb || v.s > 30, q = big ? 13 : 5; pills.push(() => {
      ctx.beginPath(); ctx.arc(x, y, q, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = j.bad ? C.danger : sel?.id === j.part.id ? C.accent : '#2b5f80'; ctx.lineWidth = sel?.id === j.part.id ? 3.5 : 2; ctx.stroke(); if (!big) return;
      ctx.save(); ctx.translate(x - 9, y - 9); ctx.scale(.75, .75); ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke(new Path2D(PARTS[j.part.kind].d)); ctx.restore();
    });
  }
  labels.forEach(f => f()); pills.forEach(f => f());
  if (on('notes')) for (const o of p.objects) if (o.type === 'note' && seen(R.get(o.id))) {
    const [x, y, w, h] = box(R.get(o.id)); ctx.fillStyle = '#fffbea'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const size = Math.max(9, Math.min(13, h * .75)), rows = []; ctx.font = `600 ${size}px ${FONT}`;
    for (const word of o.name.split(' ')) { const last = rows.at(-1); if (last && ctx.measureText(`${last} ${word}`).width < w - 8) rows[rows.length - 1] += ` ${word}`; else rows.push(word); }
    rows.forEach((t, i) => text(t, x + w / 2, y + h / 2 + (i - (rows.length - 1) / 2) * size * 1.2, size, '#7a6124')); ctx.restore();
  }
  if (pic) text('Знімок: Esri, Maxar, Earthstar Geographics', W / 2, H - 8, 10, '#3b4a40', { halo: '#fffc', w: 400 });
  if (trace?.ruler && trace.cur && !trace.pts.length) { ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(trace.cur[0]), Y(trace.cur[1]), 5.5, 0, 7); ctx.stroke(); }
  else if (trace) {
    const pts = trace.cur ? [...trace.pts, trace.cur] : trace.pts;
    ctx.strokeStyle = C.accent; ctx.lineWidth = 3; ctx.setLineDash([7, 5]); ctx.beginPath(); pts.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = C.ui; for (const q of pts) { ctx.beginPath(); ctx.arc(X(q[0]), Y(q[1]), 5.5, 0, 7); ctx.fill(); ctx.stroke(); }
    if (pts.length > 1) for (const [a, b] of trace.ruler ? segments(pts) : [pts.slice(-2)]) if (!trace.ruler || dist(a, b) * v.s > 30) { text(`${nf(Math.hypot(a[0] - b[0], a[1] - b[1]))} м`, X((a[0] + b[0]) / 2), Y((a[1] + b[1]) / 2) - 14, 14, C.accent, { halo: C.ui, w: 700 }); }
  }
  if (multi.length) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; ctx.strokeStyle = C.accent; ctx.lineWidth = 2.5;
    for (const id of multi) {
      const r = R.get(id); if (!r) continue; const [x, y, w, h] = box(r), o = p.objects.find(k => k.id === id); a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x + w); d = Math.max(d, y + h);
      ctx.beginPath(); if (o.points) o.points.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); else if (isRound(o)) ctx.arc(x + w / 2, y + h / 2, w / 2 + 2, 0, 7); else ctx.rect(x - 1, y - 1, w + 2, h + 2); ctx.stroke();
    }
    if (multi.length > 1) { ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.strokeRect(a - 7, b - 7, c - a + 14, d - b + 14); ctx.setLineDash([]); }
  }
  if (band) { const [x, y, w, h] = box(band); ctx.fillStyle = '#2767491f'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]); if (w > 40) text(`${nf(band.w, 1)} × ${nf(band.h, 1)} м`, x + w / 2, y + h + 13, 13, C.accent, { halo: C.ui, w: 700 }); }
  if (ghost) { ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.fillStyle = '#27674930'; ctx.beginPath(); ctx.arc(X(ghost.x), Y(ghost.y), ghost.d / 2 * v.s, 0, 7); ctx.fill(); ctx.stroke(); }
  if (sun && sun.alt > 0) { // сонце на краю плану
    const [dx, dy] = sunDir(sun.az, p.plot.north), cx = X(plot.w / 2), cy = Y(plot.h / 2), L = Math.min(...[dx > 0 ? (W - 40 - cx) / dx : dx < 0 ? (40 - cx) / dx : Infinity, dy > 0 ? (H - 40 - cy) / dy : dy < 0 ? (72 - cy) / dy : Infinity], Math.hypot(plot.w, plot.h) / 2 * v.s + 26), x = cx + dx * L, y = cy + dy * L;
    ctx.fillStyle = '#f6b73c'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.stroke(); ctx.fill(); ctx.strokeStyle = '#f6b73c'; ctx.lineWidth = 2.5; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.moveTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16); ctx.lineTo(x + Math.cos(a) * 21, y + Math.sin(a) * 21); } ctx.stroke();
  }
  if (shaping) for (const k of corners(p, v)) {
    ctx.beginPath(); ctx.arc(k.x, k.y, k.mid ? 4.5 : gap > 8 ? 10 : 7, 0, 7); ctx.fillStyle = k.mid ? C.accent : C.ui; ctx.strokeStyle = C.accent; ctx.lineWidth = 2.5; ctx.fill(); ctx.stroke();
    if (!k.mid) { const c = [plot.w / 2, plot.h / 2], q = poly[k.i], L = dist(q, c) || 1; text(String(k.i + 1), k.x + (c[0] - q[0]) / L * 22, k.y + (c[1] - q[1]) / L * 22, 13, C.accent, { halo: C.plot, w: 700 }); }
  }
  const held = pinned(p, sel) || marking; let after = null;
  if (held && !marking) { // замок біля вибраного закріпленого об'єкта
    const r = absRect(p, sel), x = X(r.x + r.w), y = Y(r.y); after = () => { ctx.fillStyle = C.ui; ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = C.accent; ctx.fillRect(x - 5, y - 1, 10, 7); ctx.beginPath(); ctx.arc(x, y - 1, 3.5, Math.PI, 0); ctx.stroke(); };
  }
  if (sel?.type === 'pipe') {
    ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.beginPath(); sel.points.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); ctx.stroke();
    if (!held) for (const k of knots(sel, v)) { ctx.beginPath(); ctx.arc(k.x, k.y, k.mid ? 4 : gap > 8 ? 9 : 6, 0, 7); ctx.fillStyle = k.mid ? C.accent : C.ui; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke(); }
  } else if (sel && sel.type !== 'part') {
    const r = absRect(p, sel), [x, y, w, h] = box(r);
    ctx.strokeStyle = C.ui; ctx.lineWidth = 4; ctx.strokeRect(x, y, w, h); ctx.strokeStyle = C.accent; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
    const hs = handles(r, v, gap).filter(k => k.kx !== 1 && k.ky !== 1 && !held && !(plumb && (sel.type === 'bed' || sel.bedId))); // видно лише кути, тягнути можна й сторони
    ctx.fillStyle = C.ui; ctx.lineWidth = 2.5;
    for (const k of hs) { const q = gap > 8 ? 7 : 4.5; ctx.beginPath(); ctx.rect(k.x - q, k.y - q, q * 2, q * 2); ctx.fill(); ctx.stroke(); }
    if (moving) text(`${nf(r.w)} м`, x + w / 2, y + h + gap + 18, 14, C.accent, { halo: C.plot, w: 700 });
    if (moving) text(`${nf(r.h)} м`, x + w + gap + 14, y + h / 2, 14, C.accent, { halo: C.plot, a: 'left', w: 700 });
  }
  after?.();
  const bar = [0.5, 1, 2, 5, 10, 20, 50, 100, 200].find(k => k * v.s > 50) || 200, by = H - 18;
  ctx.strokeStyle = '#7b8a80'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(14, by - 6); ctx.lineTo(14, by); ctx.lineTo(14 + bar * v.s, by); ctx.lineTo(14 + bar * v.s, by - 6); ctx.stroke();
  text(`${nf(bar)} м`, 14 + bar * v.s / 2, by - 12, 13, '#5c6b62', { w: 400 });
}
/** Позначені сорти: лунка кольору сорту з його номером. */
function drawMarks(ctx, l, s, marks, bed, v) {
  const rad = Math.max(2, Math.min(s.rowSpacing, s.holeSpacing) * .44 * v.s, Math.min(6, l.step * v.s * .5)), big = rad >= 6.5;
  marks.forEach((m, i) => {
    ctx.fillStyle = m.color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); const at = m.keys.map(k => { const [a, b] = k.split(':'), r = l.rows[a]; return [(bed.x + r.x + l.dx * l.step * b - v.x) * v.s, (bed.y + r.y + l.dy * l.step * b - v.y) * v.s]; });
    for (const [x, y] of at) { ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, 7); } ctx.fill(); if (big) ctx.stroke();
    if (big) { ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.min(16, Math.round(rad * 1.2))}px Inter, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; for (const [x, y] of at) ctx.fillText(i + 1, x, y + .5); }
  });
}
function drawHoles(ctx, l, s, bed, v, view) {
  if (!l.rows.length) return;
  const rowPx = s.rowSpacing * v.s, px = l.step * v.s;
  if (rowPx < 2.5) return; // здалеку вистачає кольору секції
  const rad = Math.min(s.rowSpacing, s.holeSpacing) * .38 * v.s;
  const big = rad >= 2.6, lines = px < 3.5;
  ctx.beginPath();
  for (const row of l.rows) {
    const wx = bed.x + row.x, wy = bed.y + row.y, seg = clipLine(view, wx, wy, l.dx, l.dy);
    if (!seg) continue;
    const a = Math.max(0, Math.floor(seg[0] / l.step)), b = Math.min(row.n - 1, Math.ceil(seg[1] / l.step));
    const sx = (wx - v.x) * v.s, sy = (wy - v.y) * v.s;
    if (lines) { ctx.moveTo(sx + l.dx * px * a, sy + l.dy * px * a); ctx.lineTo(sx + l.dx * px * b, sy + l.dy * px * b); continue; }
    for (let i = a; i <= b; i++) {
      const x = sx + l.dx * px * i, y = sy + l.dy * px * i;
      if (!big) { const q = Math.max(1, rad); ctx.rect(x - q, y - q, q * 2, q * 2); continue; }
      const n = Math.min(s.plantsPerHole, 6), pr = n > 1 ? rad * .5 : rad * .85;
      for (let k = 0; k < n; k++) {
        const t = k / n * 2 * Math.PI, cx = n > 1 ? x + Math.cos(t) * rad * .5 : x, cy = n > 1 ? y + Math.sin(t) * rad * .5 : y;
        ctx.moveTo(cx + pr, cy); ctx.arc(cx, cy, pr, 0, 7);
      }
    }
  }
  if (lines) { ctx.strokeStyle = s.color; ctx.lineWidth = Math.max(1, Math.min(rowPx * .4, 5)); ctx.stroke(); return; }
  ctx.fillStyle = s.color;
  if (!big) return ctx.fill();
  ctx.globalAlpha = .35; ctx.fill(); ctx.globalAlpha = 1; // кільце світлішого відтінку культури
  ctx.strokeStyle = mix(s.color, '#ffffff', .5); ctx.lineWidth = rad > 5 ? 1.5 : 1.1; ctx.stroke();
}
