// Навчання від запрошення до кінця: ваш план лишається недоторканим. PW=шлях до playwright, URL=адреса сайту.
const { chromium } = require(process.env.PW || 'playwright'), assert = require('assert'), URL = process.env.URL || 'http://localhost:8000/';
(async () => {
  const b = await chromium.launch(), errors = [];
  const go = async (o, tag) => {
    const c = await b.newContext(o), p = await c.newPage(), tap = !!o.hasTouch; p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(tag + e)); await p.goto(URL); await p.waitForTimeout(500);
    const hit = async s => { const l = p.locator(s).first(); await (tap ? l.tap() : l.click()); }, saved = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => k.startsWith('garden:p:') || k === 'garden:last').sort().map(k => [k, localStorage[k]])));
    const step = async t => { await p.waitForFunction(t => document.querySelector('#tour h2')?.textContent === t, t); await p.waitForTimeout(350); const [r, q] = await p.evaluate(() => ['#tour', '#tourring'].map(s => { const e = document.querySelector(s); return e.hidden ? null : e.getBoundingClientRect().toJSON(); })); assert.ok(r.left >= 0 && r.top >= 0 && r.right <= o.viewport.width && r.bottom <= o.viewport.height, `${tag} ${t}: картка в екрані`); if (q && q.height < 300) assert.ok(r.left >= q.right || r.right <= q.left || r.top >= q.bottom || r.bottom <= q.top, `${tag} ${t}: картка не закриває ціль`); };
    await p.screenshot({ path: `/tmp/e2e/t0${tag}.png` }); const before = await saved(); await hit('#invite [data-y]');
    await step('Спробуймо разом'); await hit('#tour [data-t=next]'); await step('Додайте грядку'); await p.screenshot({ path: `/tmp/e2e/t1${tag}.png` }); await hit('[data-add=bed]');
    await step('Посуньте її'); let r = await p.locator('#tourring').boundingBox(); const x = r.x + r.width / 2, y = r.y + r.height / 2;
    if (tap) await hit('#tour [data-t=next]'); else { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 60, y + 60, { steps: 5 }); await p.mouse.up(); }
    await step('Посадіть культуру'); await hit('[data-a=addSec]'); await step('Виберіть, що росте'); await p.screenshot({ path: `/tmp/e2e/t2${tag}.png` }); await p.selectOption('#f-cropId', 'cabbage');
    await step('Впишіть сорт'); await p.fill('#f-marknew', 'Рання'); await hit('[data-a=marknew]'); await step('Позначте рослини'); await p.waitForTimeout(300); r = await p.locator('#tourring').boundingBox();
    const q = [r.x + r.width / 2, r.y + r.height / 2]; if (tap) await p.touchscreen.tap(...q); else await p.mouse.click(...q); await p.waitForTimeout(100); await p.screenshot({ path: `/tmp/e2e/t3${tag}.png` }); await hit('#pipeno');
    await step('Посадіть дерево'); await hit('[data-add=tree]'); await step('Закріпіть його'); await hit('[data-a=pin]'); await step('Увімкніть сонце'); await hit('#sun'); await step('Змініть годину');
    await p.locator('#sunt').evaluate(e => { e.value = 900; e.dispatchEvent(new Event('input', { bubbles: true })); }); await p.screenshot({ path: `/tmp/e2e/t4${tag}.png` }); await step('Відкрийте водопровід'); await hit('#modes [data-id=water]');
    for (const t of ['Як малювати трубу', 'Скасувати дію', 'Межі вашої ділянки', 'Збережіть у файл']) { await step(t); if (t[0] === 'Я') await p.screenshot({ path: `/tmp/e2e/t5${tag}.png` }); await hit('#tour [data-t=next]'); }
    await p.waitForTimeout(300); assert.ok(!await p.isVisible('#tour')); assert.equal(await saved(), before, 'план не змінився'); assert.ok(!await p.isVisible('#invite')); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    // ще раз із меню, закрити посередині; після перезавантаження запрошення немає
    await hit('#menu'); await hit('#dlg [data-a=tour]'); await step('Спробуймо разом'); await hit('#tour [data-t=next]'); await hit('[data-add=bed]'); await hit('#tour [data-t=x]'); await p.waitForTimeout(900); assert.equal(await saved(), before); await p.reload(); await p.waitForTimeout(400); assert.ok(!await p.isVisible('#invite'));
  };
  await Promise.all([go({ viewport: { width: 1300, height: 900 } }, 'd'), go({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }, 'p')]);
  await b.close(); console.log('errors', errors); assert.equal(errors.length, 0); console.log('OK');
})().catch(e => { console.log(e); process.exit(1); });
