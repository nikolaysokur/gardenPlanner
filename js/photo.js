// Супутниковий знімок під планом. Тайли кладуться на canvas із поворотом і масштабом плану.
import { toMerc, fromMerc, toPlan, fromPlan } from './geo.js';
export const TILE = (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}?blankTile=false`;

const cache = new Map(); let native = 19, seen = false, told = false;
export const photo = { onload: () => {}, onfail: () => {}, reset() { native = 19; told = false; } };
function tile(z, x, y) {
  const id = `${z}/${x}/${y}`; let i = cache.get(id);
  if (!i) {
    i = new Image(); cache.set(id, i); if (cache.size > 400) cache.delete(cache.keys().next().value);
    i.onload = () => { i.ok = seen = true; photo.onload(); };
    i.onerror = () => { // детальніших знімків тут немає: беремо попередній рівень
      if (seen && z > 12) { if (native >= z) { native = z - 1; photo.onload(); } } else if (!seen && !told) { told = true; cache.clear(); photo.onfail(); }
    };
    i.src = TILE(z, x, y);
  }
  return i.ok ? i : null;
}
export function drawPhoto(ctx, geo, v, W, H, dpr) {
  if (told) return; // не завантажується: не повторюємо запити на кожному кадрі
  const quad = [[0, 0], [W, 0], [W, H], [0, H]].map(q => toMerc(fromPlan(geo, [v.x + q[0] / v.s, v.y + q[1] / v.s]))), xs = quad.map(q => q[0]), ys = quad.map(q => q[1]);
  const span = z => [Math.floor(Math.min(...xs) * 2 ** z), Math.floor(Math.max(...xs) * 2 ** z), Math.floor(Math.min(...ys) * 2 ** z), Math.floor(Math.max(...ys) * 2 ** z)];
  const count = z => { const [a, b, c, d] = span(z); return (b - a + 1) * (d - c + 1); };
  let z = Math.min(native, Math.max(3, Math.round(Math.log2(156543 * Math.cos(geo.at[0] * Math.PI / 180) * v.s * dpr)))); while (z > 3 && count(z) > 60) z--;
  const at = (t, x, y) => { const q = toPlan(geo, fromMerc([x / 2 ** t, y / 2 ** t])); return [(q[0] - v.x) * v.s * dpr, (q[1] - v.y) * v.s * dpr]; };
  ctx.save();
  for (const t of new Set([Math.max(3, z - 2), z])) { // грубіший рівень видно, поки вантажиться точніший
    const [a, b, c, d] = span(t);
    for (let x = a; x <= b; x++) for (let y = c; y <= d; y++) {
      const i = tile(t, x, y); if (!i) continue;
      const o = at(t, x, y), r = at(t, x + 1, y), u = at(t, x, y + 1);
      ctx.setTransform((r[0] - o[0]) / 256, (r[1] - o[1]) / 256, (u[0] - o[0]) / 256, (u[1] - o[1]) / 256, o[0], o[1]); ctx.drawImage(i, 0, 0, 256.5, 256.5);
    }
  }
  ctx.restore();
}
