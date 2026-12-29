// Супутникова мапа для обведення ділянки: знімки Esri World Imagery, пошук Nominatim (OpenStreetMap).
// Обидва сервіси викликаються лише тоді, коли людина відкрила мапу або натиснула «Знайти».
import { toMerc, fromMerc, toMetres, mapProblem, parseCoord, parseCorners } from './geo.js';
import { area, dist } from './geometry.js';
import { nf } from './render.js';

const TILE = (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}?blankTile=false`;
const FIND = q => `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=uk&q=${encodeURIComponent(q)}`;
const TOP = 19, ZMAX = 21.5, ZDRAW = 15;
const $ = id => document.getElementById(id);

export function createMap({ onApply, onMove }) {
  const box = $('map'), tiles = $('tiles'), over = $('over'), dlg = $('mapdlg');
  let c = toMerc([49, 31.5]), z = 6, native = TOP, pts = [], drag = null, pinch = null, seen = 0, W = 0, H = 0, frame = 0;
  const live = new Map(), touches = new Map();
  const size = () => 256 * 2 ** z;
  const put = q => { const m = toMerc(q); return [(m[0] - c[0]) * size() + W / 2, (m[1] - c[1]) * size() + H / 2]; };
  const geo = q => fromMerc([c[0] + (q[0] - W / 2) / size(), c[1] + (q[1] - H / 2) / size()]);
  const say = t => { $('mapmsg').textContent = t; $('mapmsg').hidden = !t; };
  const draw = () => { frame ||= requestAnimationFrame(() => { frame = 0; paint(); }); };

  function paint() {
    W = box.clientWidth; H = box.clientHeight; if (!W) return;
    const t = Math.max(1, Math.min(native, Math.round(z + (devicePixelRatio > 1 ? 1 : 0)))), n = 2 ** t, k = size() / n, want = new Set();
    const x0 = Math.floor((c[0] - W / 2 / size()) * n), x1 = Math.floor((c[0] + W / 2 / size()) * n), y0 = Math.max(0, Math.floor((c[1] - H / 2 / size()) * n)), y1 = Math.min(n - 1, Math.floor((c[1] + H / 2 / size()) * n));
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const id = `${t}/${x}/${y}`; want.add(id); let i = live.get(id);
      if (!i) {
        i = new Image(); i.alt = ''; i.draggable = false; live.set(id, i); tiles.append(i);
        i.onload = () => { seen++; i.dataset.ok = 1; if (seen === 1) say(''); draw(); };
        i.onerror = () => { // такого масштабу тут немає: показуємо збільшений попередній рівень
          if (seen && t > 12) { if (native >= t) { native = t - 1; draw(); } } else if (!seen) say('Супутникові знімки тут не завантажуються. Перевірте інтернет або вставте координати кутів нижче.');
        };
        i.src = TILE(t, ((x % n) + n) % n, y);
      }
      i.style.cssText = `left:${(x / n - c[0]) * size() + W / 2}px;top:${(y / n - c[1]) * size() + H / 2}px;width:${k + .6}px;height:${k + .6}px;z-index:${t}`;
    }
    const done = [...want].every(id => live.get(id).dataset.ok);
    for (const [id, i] of live) if (!want.has(id)) {
      if (done || live.size > 250) { i.remove(); live.delete(id); continue; }
      const [a, x, y] = id.split('/').map(Number), m = 2 ** a; // старий рівень лишається під новим, поки той вантажиться
      i.style.cssText = `left:${(x / m - c[0]) * size() + W / 2}px;top:${(y / m - c[1]) * size() + H / 2}px;width:${size() / m + .6}px;height:${size() / m + .6}px;z-index:${a === t ? a : Math.min(a, t - 1)}`;
    }
    overlay();
  }
  function mids() { return pts.length < 3 ? [] : pts.map((a, i) => { const b = pts[(i + 1) % pts.length], A = put(a), B = put(b); return dist(A, B) > 60 ? { i: i + 1, at: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2] } : null; }).filter(Boolean); }
  function overlay() {
    const s = pts.map(put), m = pts.length > 1 ? toMetres(pts) : [], bad = mapProblem(pts), last = pts.length > 2 ? pts.length : pts.length - 1;
    let h = s.length ? `<${s.length > 2 ? 'polygon' : 'polyline'} points="${s.map(q => q.map(v => v.toFixed(1)).join()).join(' ')}"/>` : '';
    for (let i = 0; i < last; i++) { const a = s[i], b = s[(i + 1) % s.length]; if (dist(a, b) > 44) h += `<text x="${(a[0] + b[0]) / 2}" y="${(a[1] + b[1]) / 2 - 9}">${nf(dist(m[i], m[(i + 1) % m.length]), 1)} м</text>`; }
    h += mids().map(q => `<circle class="mid" cx="${q.at[0]}" cy="${q.at[1]}" r="4.5"/>`).join('') + s.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="8"/>`).join('');
    over.innerHTML = h;
    $('mapinfo').textContent = bad ? (z < ZDRAW && !pts.length ? 'Знайдіть ділянку й наблизьте мапу' : pts.length ? bad : 'Торкніться кутів ділянки по черзі') : `Площа ≈ ${nf(area(m), 0)} м², або ${nf(area(m) / 100, 1)} сот. Кути можна тягнути`;
    $('mapok').disabled = $('mapnew').disabled = !!bad; $('mapback').disabled = $('mapclear').disabled = !pts.length;
  }
  function zoomAt(k, x = W / 2, y = H / 2) {
    const g = [c[0] + (x - W / 2) / size(), c[1] + (y - H / 2) / size()]; z = Math.max(3, Math.min(ZMAX, z + k));
    c = [g[0] - (x - W / 2) / size(), Math.max(0, Math.min(1, g[1] - (y - H / 2) / size()))]; draw();
  }
  function go(q, zoom = 18) { c = toMerc(q); z = zoom; native = TOP; draw(); }
  function frameAll() { const m = pts.map(toMerc), xs = m.map(q => q[0]), ys = m.map(q => q[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys); c = [Math.min(...xs) + w / 2, Math.min(...ys) + h / 2]; z = Math.max(3, Math.min(20, Math.log2(Math.min(box.clientWidth * .65 / 256 / (w || 1e-9), box.clientHeight * .65 / 256 / (h || 1e-9))))); native = TOP; draw(); }

  const at = e => { const b = box.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  box.addEventListener('pointerdown', e => {
    if (e.button > 0 || e.target.closest('button')) return; const q = at(e); touches.set(e.pointerId, q);
    try { box.setPointerCapture(e.pointerId); } catch { /* вказівник уже відпущено */ }
    if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = { d: dist(a, b) || 1, z }; drag = null; return; }
    if (touches.size > 2) return;
    const lim = e.pointerType === 'mouse' ? 13 : 24, near = l => l.map(k => ({ ...k, d: dist(k.at, q) })).sort((a, b) => a.d - b.d)[0];
    const k = near(pts.map((p, i) => ({ i, at: put(p) }))), m = near(mids());
    drag = { from: q, c: [...c], moved: false, touch: e.pointerType !== 'mouse', knot: k?.d <= lim ? { i: k.i } : m?.d <= lim * .8 ? { i: m.i, mid: true } : null };
  });
  box.addEventListener('pointermove', e => {
    if (!touches.has(e.pointerId)) return; const q = at(e); touches.set(e.pointerId, q);
    if (pinch && touches.size >= 2) { const [a, b] = [...touches.values()], d = pinch.z + Math.log2(dist(a, b) / pinch.d) - z; return zoomAt(d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    if (!drag) return;
    if (!drag.moved) { if (dist(q, drag.from) < (drag.touch ? 8 : 3)) return; drag.moved = true; if (drag.knot?.mid) { pts.splice(drag.knot.i, 0, geo(q)); drag.knot = { i: drag.knot.i }; } }
    if (drag.knot) pts[drag.knot.i] = geo(q); else c = [drag.c[0] - (q[0] - drag.from[0]) / size(), Math.max(0, Math.min(1, drag.c[1] - (q[1] - drag.from[1]) / size()))];
    draw();
  });
  const up = e => {
    if (!touches.delete(e.pointerId)) return;
    if (pinch) { if (!touches.size) pinch = null; return; }
    const d = drag; drag = null; if (!d || d.moved || d.knot || e.type === 'pointercancel') return;
    if (z < ZDRAW) return zoomAt(2, ...d.from); // здалеку точку не поставити: дотик наближає
    if (pts.length < 60) pts.push(geo(d.from)); draw();
  };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('wheel', e => { e.preventDefault(); zoomAt(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * .005, ...at(e)); }, { passive: false });

  async function find() {
    const q = $('mapq').value.trim(), list = $('mapres'); list.replaceChildren(); if (!q) return;
    const xy = parseCoord(q); if (xy) return go(xy, 19);
    if (/^https?:/.test(q)) return say('У цьому посиланні немає координат. Скопіюйте довге посилання з рядка адреси або самі координати.');
    $('mapfind').disabled = true;
    try {
      const r = await fetch(FIND(q)); if (!r.ok) throw 0; const l = await r.json(); say(l.length ? '' : 'Нічого не знайдено. Спробуйте назву села чи вулиці або вставте координати.');
      for (const o of l) { const b = document.createElement('button'); b.textContent = o.display_name; b.onclick = () => { list.replaceChildren(); go([+o.lat, +o.lon], 17); }; list.append(b); }
    } catch { say('Пошук зараз недоступний. Можна вставити координати з Google Maps.'); }
    $('mapfind').disabled = false;
  }
  $('mapform').addEventListener('submit', e => { e.preventDefault(); find(); });
  $('mapme').addEventListener('click', () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { say(''); go([p.coords.latitude, p.coords.longitude], 18); }, () => say('Не вдалося визначити місце: дозвольте доступ до геолокації або знайдіть ділянку пошуком.'), { enableHighAccuracy: true, timeout: 15000 }) : say('Браузер не вміє визначати місце.'));
  $('mapin').addEventListener('click', () => zoomAt(1)); $('mapout').addEventListener('click', () => zoomAt(-1));
  $('mapback').addEventListener('click', () => { pts.pop(); draw(); }); $('mapclear').addEventListener('click', () => { pts = []; draw(); });
  $('mapput').addEventListener('click', () => { const r = parseCorners($('maptext').value); if (r.error) return say(r.error); say(''); pts = r.pts; $('mapcoords').open = false; frameAll(); });
  $('mapx').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => { const [la, lo] = fromMerc(c); onMove({ at: [la, lo], z, pts }); });
  for (const [id, fresh] of [['mapok', false], ['mapnew', true]]) $(id).addEventListener('click', () => { const l = pts; dlg.close(); onApply(l, fresh); });
  new ResizeObserver(draw).observe(box);

  return { open(state) {
    pts = state?.pts || []; $('mapres').replaceChildren(); say(''); dlg.showModal();
    if (pts.length > 2) frameAll(); else if (state?.at) go(state.at, state.z); else draw();
  } };
}
