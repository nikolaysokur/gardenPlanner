// Чиста геометрія. Одиниці: метри. Вісь Y напрямлена вниз (як на екрані).
// Прототип підтримує опуклі контури; Г- і П-подібні форми потребуватимуть
// справжнього offset і перетину рядка з кількома відрізками.
export const EPS = 1e-6; // 1 мкм: точка точно на межі відступу вважається дозволеною

export const round = (v, d = 3) => { const k = 10 ** d; return Math.round(v * k) / k + 0; };
export const rectPoly = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

export function signedArea(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
    s += ax * by - bx * ay;
  }
  return s / 2;
}
export const area = poly => Math.abs(signedArea(poly));

/** Опуклий контур як набір півплощин n·p >= c, зсунутих усередину на margin.
 * margin: число або масив для кожного ребра (для прямокутника: верх, право, низ, ліво). */
export function halfPlanes(poly, margin = 0) {
  const pts = signedArea(poly) < 0 ? [...poly].reverse() : poly;
  const at = i => Array.isArray(margin) ? margin[i] : margin;
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1e-9) continue;
    const nx = -(by - ay) / len, ny = (bx - ax) / len;
    out.push({ nx, ny, c: nx * ax + ny * ay + at(i) });
  }
  return out;
}

/** Обрізати опуклий контур півплощинами. Порожній результат: []. */
export function clip(poly, planes) {
  let pts = poly;
  for (const { nx, ny, c } of planes) {
    const next = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
      if (da >= -EPS) next.push(a);
      if ((da >= -EPS) !== (db >= -EPS)) {
        const t = da / (da - db);
        next.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
    }
    pts = next;
    if (!pts.length) return [];
  }
  return pts;
}

/** Відрізок [t0, t1] прямої p + t·d усередині півплощин або null. */
export function clipLine(planes, px, py, dx, dy) {
  let t0 = -Infinity, t1 = Infinity;
  for (const { nx, ny, c } of planes) {
    const dist = nx * px + ny * py - c, k = nx * dx + ny * dy;
    if (Math.abs(k) < 1e-9) { if (dist < -EPS) return null; continue; }
    const t = -dist / k;
    if (k > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
  }
  return t1 - t0 >= -2 * EPS ? [t0, t1] : null;
}

/** Точка всередині довільного простого контуру або ближче ніж e до межі. */
export function inPoly([x, y], poly, e = 1e-3) {
  let c = false;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if (dist([x, y], nearest([x, y], a, b)) <= e) return true;
    if ((a[1] > y) !== (b[1] > y) && x < a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) c = !c;
  }
  return c;
}
/** Площа перетину довільного простого контуру з опуклим (зайві ребра відсікання взаємно гасяться). */
export const commonArea = (poly, convex) => area(clip(poly, halfPlanes(convex)));
/** Контур без самоперетинів і без повторних вершин. */
export function simple(p) {
  const n = p.length, side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n]; if (dist(a, b) < .01) return false;
    for (let j = i + 1; j < n; j++) {
      const c = p[j], d = p[(j + 1) % n];
      if (j === i + 1) { if (dist(d, nearest(d, a, b)) < 1e-6) return false; continue; }
      if ((j + 1) % n === i) { if (dist(c, nearest(c, a, b)) < 1e-6) return false; continue; }
      if (side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)) return false;
      if (dist(c, nearest(c, a, b)) < 1e-6 || dist(a, nearest(a, c, d)) < 1e-6) return false;
    }
  }
  return n > 2;
}

/** Перетин двох прямокутників {x,y,w,h}: площа накладання без урахування дотику. */
export function overlapArea(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 1e-4 && h > 1e-4 ? w * h : 0;
}
export const contains = (o, i, e = 1e-4) =>
  i.x >= o.x - e && i.y >= o.y - e && i.x + i.w <= o.x + o.w + e && i.y + i.h <= o.y + o.h + e;

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Найближча до p точка відрізка ab. */
export function nearest(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  return [a[0] + t * dx, a[1] + t * dy];
}
export const segments = pts => pts.slice(1).map((p, i) => [pts[i], p]);
export const lineLength = pts => segments(pts).reduce((s, [a, b]) => s + dist(a, b), 0);

/**
 * Видима площа кожного прямокутника, коли пізніші лежать поверх попередніх.
 * Нічого не рахується двічі; усе поза bounds (і поза контуром poly, якщо він є) відкидається.
 */
export function visibleAreas(rects, bounds, poly = null) {
  const cut = rects.map(r => {
    const x0 = Math.max(r.x, bounds.x), y0 = Math.max(r.y, bounds.y);
    return [x0, y0, Math.max(x0, Math.min(r.x + r.w, bounds.x + bounds.w)), Math.max(y0, Math.min(r.y + r.h, bounds.y + bounds.h))];
  });
  const axis = (a, b) => [...new Set(cut.flatMap(c => [c[a], c[b]]))].sort((m, n) => m - n);
  const xs = axis(0, 2), ys = axis(1, 3), ix = new Map(xs.map((v, i) => [v, i])), iy = new Map(ys.map((v, i) => [v, i]));
  const n = xs.length, top = new Int32Array(n * ys.length).fill(-1);
  cut.forEach((c, k) => { for (let j = iy.get(c[1]); j < iy.get(c[3]); j++) top.fill(k, j * n + ix.get(c[0]), j * n + ix.get(c[2])); });
  const out = rects.map(() => 0);
  if (poly) { // стовпчик контуру ріжемо на суцільні шматки одного власника
    for (let i = 0; i + 1 < n; i++) {
      const strip = clip(poly, [{ nx: 1, ny: 0, c: xs[i] }, { nx: -1, ny: 0, c: -xs[i + 1] }]); if (!strip.length) continue;
      for (let j = 0; j + 1 < ys.length;) {
        const k = top[j * n + i]; let e = j + 1; while (e + 1 < ys.length && top[e * n + i] === k) e++;
        if (k >= 0) out[k] += area(clip(strip, [{ nx: 0, ny: 1, c: ys[j] }, { nx: 0, ny: -1, c: -ys[e] }])); j = e;
      }
    }
    return out;
  }
  for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < n; i++) { const k = top[j * n + i]; if (k >= 0) out[k] += (xs[i + 1] - xs[i]) * (ys[j + 1] - ys[j]); }
  return out;
}
