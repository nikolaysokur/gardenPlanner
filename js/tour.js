// Інтерактивне навчання: підсвічує елемент і чекає, доки людина зробить дію сама.
const $ = q => document.querySelector(q);
const bed = c => c.P.objects.find(o => o.type === 'bed'), sec = c => c.P.sections[0], onPhone = () => innerWidth < 700;

/** Крок: at — селектор або функція з прямокутником, done — умова завершення (без неї крок лише пояснює), panel — ціль у нижній панелі на телефоні. */
const STEPS = [
  { t: 'Спробуймо разом', x: 'Це навчальна ділянка 12 × 10 м. Робіть усе сміливо: ваш план збережено окремо, і він повернеться після навчання.' },
  { t: 'Додайте грядку', x: 'Натисніть «Грядка», і вона з’явиться на плані.', at: '[data-add=bed]', done: c => !!bed(c) },
  { t: 'Посуньте її', x: 'Потягніть грядку в інше місце. Кути змінюють розмір.', at: c => c.boxOf(bed(c)), start: c => [bed(c).x, bed(c).y].join(), done: (c, was) => bed(c) && [bed(c).x, bed(c).y].join() !== was && !c.busy, need: bed },
  { t: 'Посадіть культуру', x: 'Натисніть «Посадити культуру». Лунки розставляться самі за відстанями з довідника.', at: '[data-a=addSec]', panel: true, pick: bed, done: c => !!sec(c), need: bed },
  { t: 'Виберіть, що росте', x: 'Змініть томат на іншу культуру або квіти. Кількість рослин і врожай перерахуються.', at: '#f-cropId', panel: true, pick: bed, start: c => sec(c).cropId, done: (c, was) => sec(c) && sec(c).cropId !== was, need: sec },
  { t: 'Впишіть сорт', x: 'Напишіть назву сорту, наприклад «Рання», і натисніть «Позначити».', at: '.markadd', panel: true, pick: bed, done: c => !!sec(c)?.marks?.length, need: sec },
  { t: 'Позначте рослини', x: 'Торкніться рослин цього сорту або проведіть по них. Потім натисніть «Готово» над планом.', at: c => sec(c)?.marks?.some(m => m.at.length) ? $('#pipeno').getBoundingClientRect() : c.boxOf(bed(c)), done: c => !!sec(c)?.marks?.some(m => m.at.length) && !c.marking, need: c => sec(c)?.marks?.length },
  { t: 'Посадіть дерево', x: 'Натисніть «Дерево». У властивостях можна вибрати вид, а поруч стоять кущі, малина й квіти.', at: '[data-add=tree]', before: c => c.fit(), done: c => c.P.objects.some(o => o.type === 'tree') },
  { t: 'Закріпіть його', x: 'Замок не дасть випадково зсунути об’єкт. Натисніть його ще раз, щоб відкріпити.', at: '[data-a=pin]', panel: true, pick: c => c.P.objects.find(o => o.type === 'tree'), done: c => c.P.objects.some(o => o.lock), need: c => c.P.objects.some(o => o.type === 'tree') },
  { t: 'Увімкніть сонце', x: 'Ця кнопка показує, куди падає тінь.', at: '#sun', done: c => c.sun.on },
  { t: 'Змініть годину', x: 'Потягніть повзунок і стежте за тінню дерева. Висоту дерев і споруд задають у властивостях.', at: '#sunbar', start: c => c.sun.t, done: (c, was) => c.sun.t !== was && !c.pressed, need: c => c.sun.on },
  { t: 'Відкрийте водопровід', x: 'Тут труби, крани, фільтри та фітинги з готовим списком покупок.', at: '#modes [data-id=water], #modes', before: c => c.sunOff(), done: c => c.mode === 'water' },
  { t: 'Як малювати трубу', x: 'Виберіть трубу, торкайтеся точок на плані й натисніть «Готово». Почніть від єврокуба або крана. Арматуру ставлять прямо на трубу.', at: '#palette', off: c => c.plan() },
  { t: 'Скасувати дію', x: 'Стрілка повертає останню зміну. На клавіатурі це Ctrl + Z.', at: '#undo' },
  { t: 'Межі вашої ділянки', x: 'Тут вписують розміри або обводять ділянку на супутниковій мапі. Знімок потім можна лишити під планом.', at: '#plot' },
  { t: 'Збережіть у файл', x: 'План зберігається в цьому браузері сам. Щоб перенести його на інший пристрій, натисніть «Проєкт», «Завантажити копію». Навчання теж запускають звідти.', at: '#menu' },
];

export function createTour({ ctx, onEnd }) {
  const ring = document.createElement('div'), card = document.createElement('div'); ring.id = 'tourring'; card.id = 'tour'; card.setAttribute('role', 'region'); card.setAttribute('aria-label', 'Навчання'); ring.hidden = card.hidden = true; document.body.append(ring, card);
  let i = -1, was, timer = 0, ok = false, shown = '';
  const el = s => typeof s.at === 'string' ? s.at.split(', ').map(q => $(q)).find(e => e?.offsetParent) : null;
  function step(n, dir = 1) {
    while (STEPS[n]?.need && !STEPS[n].need(ctx)) n += dir;
    if (n >= STEPS.length) return stop(true); if (n < 0) n = 0;
    STEPS[i]?.off?.(ctx); i = n; ok = false; const s = STEPS[i]; s.before?.(ctx); if (s.pick) ctx.select(s.pick(ctx).id);
    if (onPhone()) ctx.panel(!!s.panel); was = s.start?.(ctx); shown = ''; draw(); requestAnimationFrame(() => el(s)?.scrollIntoView({ block: 'center', inline: 'center' })); setTimeout(place, 80);
  }
  function draw() {
    const s = STEPS[i], last = i === STEPS.length - 1, key = `${i}${ok}`; if (key === shown) return; shown = key;
    card.innerHTML = `<p class="n">${i + 1} з ${STEPS.length}</p><h2>${s.t}</h2><p>${ok ? 'Чудово, вийшло!' : s.x}</p><div><button data-t="x">Закрити</button>${i ? '<button data-t="back">Назад</button>' : ''}<button data-t="next" class="${s.done && !ok ? '' : 'main'}">${last ? 'Готово' : !i ? 'Почати' : s.done && !ok ? 'Пропустити' : 'Далі'}</button></div>`;
  }
  function place() {
    if (i < 0) return; const s = STEPS[i], e = el(s), r = typeof s.at === 'function' ? s.at(ctx) : e?.getBoundingClientRect();
    ring.hidden = !r; const cw = card.offsetWidth, ch = card.offsetHeight, m = 12; let x = (innerWidth - cw) / 2, y = (innerHeight - ch) / 2;
    if (r) {
      const a = { l: Math.max(4, r.left - 5), t: Math.max(4, r.top - 5), r: Math.min(innerWidth - 4, r.right + 5), b: Math.min(innerHeight - 4, r.bottom + 5) };
      Object.assign(ring.style, { left: a.l + 'px', top: a.t + 'px', width: Math.max(0, a.r - a.l) + 'px', height: Math.max(0, a.b - a.t) + 'px' });
      const fit = [[a.r + m, a.t], [a.l - cw - m, a.t], [a.l, a.b + m], [a.l, a.t - ch - m]].map(([p, q]) => [p, q, p >= 0 && p + cw <= innerWidth || q >= a.b || q + ch <= a.t, q >= 0 && q + ch <= innerHeight || p >= a.r || p + cw <= a.l]);
      const c = fit.map(([p, q, u, v], n) => ({ x: Math.min(innerWidth - cw - m, Math.max(m, p)), y: Math.min(innerHeight - ch - m, Math.max(m, q)), u, v, n })).find(k => k.u && k.v && (k.x >= a.r || k.x + cw <= a.l || k.y >= a.b || k.y + ch <= a.t));
      [x, y] = c ? [c.x, c.y] : [innerWidth - cw - m, (a.t + a.b) / 2 > innerHeight / 2 ? m : innerHeight - ch - m];
    }
    card.style.left = x + 'px'; card.style.top = y + 'px';
  }
  function tick() {
    const s = STEPS[i]; if (!s) return; let yes = false; try { yes = !!s.done?.(ctx, was); } catch { /* об'єкт міг зникнути після «Скасувати» */ }
    if (yes && !ok) { ok = true; const at = i; draw(); setTimeout(() => { if (i === at) step(i + 1); }, 1100); } place();
  }
  function stop(finished) { if (i < 0) return; clearInterval(timer); STEPS[i]?.off?.(ctx); i = -1; ring.hidden = card.hidden = true; onEnd(finished); }
  card.addEventListener('click', e => { const k = e.target.closest('[data-t]')?.dataset.t; if (k === 'x') stop(false); if (k === 'back') step(i - 1, -1); if (k === 'next') step(i + 1); });
  addEventListener('resize', place);
  return { start() { i = -1; card.hidden = false; step(0); clearInterval(timer); timer = setInterval(tick, 200); }, drop() { clearInterval(timer); i = -1; ring.hidden = card.hidden = true; }, get on() { return i >= 0; } };
}
