// Сонце, сусідні дерева, база сортів у браузері. PW=шлях до playwright, URL=адреса сайту.
const quiet = require('./quiet.cjs');
const { chromium } = require(process.env.PW || 'playwright'), assert = require('assert'), URL = process.env.URL || 'http://localhost:8000/';
(async () => {
  const b = await chromium.launch(), errors = [], ctx = await quiet(b, { viewport: { width: 1300, height: 950 }, timezoneId: 'Europe/Kyiv' }), p = await ctx.newPage();
  p.on('pageerror', e => errors.push(String(e))); p.on('console', m => m.type() === 'error' && errors.push(m.text())); p.setDefaultTimeout(8000);
  const wait = n => p.waitForTimeout(n || 150), pix = () => p.evaluate(() => { const c = document.querySelector('canvas'); return c.toDataURL().length + ':' + c.toDataURL().slice(-3000); });
  const at = async (x, y) => { const [vx, vy, s] = (await p.locator('canvas').first().getAttribute('data-view')).split(',').map(Number), r = await p.locator('canvas').first().boundingBox(); return [r.x + (x - vx) * s, r.y + (y - vy) * s]; };
  await p.goto(URL); await wait(400);
  await p.click('#zout'); await wait(); await p.click('[data-add=outtree]'); const q = await at(-3, 14); await p.mouse.click(...q); await p.click('#pipeno'); await wait();
  await p.mouse.click(...q); await wait(); assert.match(await p.locator('#panel').innerText(), /За межами ділянки/);
  await p.fill('#f-oh', '9'); await p.press('#f-oh', 'Tab'); await wait();
  const off = await pix(); await p.click('#sun'); await wait(); assert.ok(await p.isVisible('#sunbar')); assert.notEqual(await pix(), off);
  await p.selectOption('#sunm', '6'); await p.fill('#sund', '21'); await p.press('#sund', 'Tab'); await wait(); assert.match(await p.innerText('#suninfo'), /Схід \d:\d\d, захід 2\d:\d\d/);
  await p.locator('#sunt').evaluate(e => { e.value = 1140; e.dispatchEvent(new Event('input', { bubbles: true })); }); await wait(); assert.equal(await p.innerText('#sunclock'), '19:00'); await wait(4200); await p.screenshot({ path: '/tmp/e2e/s1.png' });
  const eve = await pix(); const T = async () => { const [h, m] = (await p.innerText('#sunclock')).split(':'); return h * 60 + +m; }, name = () => p.getAttribute('#sunrun', 'aria-label');
  // таймлапс: пауза тримає годину, повна доба минає через ніч і повертається до тієї ж години
  await p.click('#sunrun'); await wait(500); assert.notEqual(await pix(), eve); assert.equal(await name(), 'Пауза'); await p.click('#sunrun'); const held = await T(); assert.ok(held > 1140); await wait(300); assert.equal(await T(), held); assert.equal(await name(), 'Показати добу');
  await p.evaluate(() => { const o = new MutationObserver(() => window.seen.push(document.querySelector('#sunclock').textContent)); window.seen = []; o.observe(document.querySelector('#sunclock'), { childList: true, characterData: true, subtree: true }); });
  await p.click('#sunrun'); await wait(5000); await p.screenshot({ path: '/tmp/e2e/s8.png' }); await p.waitForFunction(() => document.querySelector('#sunrun').dataset.on === '', null, { timeout: 40000 }); assert.ok(Math.abs(await T() - held) <= 1);
  const seen = await p.evaluate(() => window.seen); assert.ok(seen.some(t => /^2:/.test(t)) && seen.some(t => /^12:/.test(t))); console.log('кадрів за добу', seen.length);
  await p.click('#sunrun'); await p.locator('#sunt').evaluate(e => { e.value = 1140; e.dispatchEvent(new Event('input', { bubbles: true })); }); await wait(); assert.equal(await p.innerText('#sunclock'), '19:00'); assert.equal(await name(), 'Показати добу');
  // замок: мишею, стрілками й Delete не зрушити; після відкріплення знову рухається
  const X = () => p.inputValue('#f-cx'), pull = async () => { const c = await at(-3, 14); await p.mouse.move(...c); await p.mouse.down(); await p.mouse.move(c[0] - 30, c[1], { steps: 4 }); await p.mouse.up(); await wait(); };
  const x0 = await X(); await p.click('[data-a=pin]'); await pull(); assert.equal(await X(), x0); await p.click('#fit'); await wait(); await p.locator('canvas').first().focus(); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Delete'); await wait(); assert.equal(await X(), x0); await p.screenshot({ path: '/tmp/e2e/s6.png' });
  await p.click('[data-a=pin]'); await wait(); await pull(); assert.notEqual(await X(), x0);
  // підписи: прозорість і вимикач
  const n1 = await pix(), range = p.locator('#layers [data-names]'); await range.evaluate(e => { e.value = 40; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }); await wait(); const n2 = await pix(); assert.notEqual(n1, n2); await p.locator('#layers').scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/e2e/s7.png' });
  await p.click('#layers [data-a=names]'); await wait(); assert.notEqual(await pix(), n2); assert.ok(!await range.isVisible()); await p.click('#undo'); await wait(); assert.equal(await range.inputValue(), '40'); await p.click('#undo'); await wait(); assert.equal(await range.inputValue(), '100');
  await p.click('[data-add=outbuild]'); await wait(300); assert.match(await p.locator('#panel').innerText(), /За межами ділянки/); await p.screenshot({ path: '/tmp/e2e/s2.png' });
  await p.keyboard.press('Escape'); await wait(); const home = p.locator('#panel'); if (!/Урожай за сезон/.test(await home.innerText().catch(() => '')) && await p.locator('[data-a=close]').count()) await p.click('[data-a=close]');
  await wait(); assert.match((await home.innerText()).toLowerCase(), /урожай за сезон/);
  await p.click('#panel [data-a=variety]'); await p.selectOption('#dbcrop', 'tomato'); await p.fill('#dbname', 'Де Барао'); await p.fill('#dbkg', '4'); await p.fill('#dbh', '2'); await p.screenshot({ path: '/tmp/e2e/s3.png' }); await p.click('[data-a=dbsave]'); await wait(); assert.match(await p.innerText('#dlg'), /Де Барао\s*4 кг з рослини/); await p.click('#dlg [data-a=x]');
  await p.click('#sunx'); const t = await p.evaluate(() => { const k = Object.keys(localStorage).map(n => localStorage[n]).find(v => v.includes('varieties')); const d = JSON.parse(k), P = d.project || d; const s = P.sections.find(q => q.cropId === 'tomato'), b = P.objects.find(o => o.id === s.bedId), g = b.parentId && P.objects.find(o => o.id === b.parentId); return [b.x + (g ? g.x : 0) + s.x + s.w / 2, b.y + (g ? g.y : 0) + s.y + .5]; });
  await p.mouse.click(...await at(...t)); await wait(); await p.fill('#f-variety', 'Де Барао'); await p.press('#f-variety', 'Tab'); await wait(300); const card = await p.innerText('#panel'); assert.match(card, /Урожай\s*\n?\s*[\d\s]+ кг/); await p.screenshot({ path: '/tmp/e2e/s4.png' });
  await wait(700); await p.reload(); await wait(500); await p.click('#panel [data-a=variety]'); await p.selectOption('#dbcrop', 'tomato'); assert.match(await p.innerText('#dlg'), /Де Барао/);
  const m = await quiet(b, { viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: 'Europe/Kyiv' }), f = await m.newPage(); f.on('pageerror', e => errors.push(String(e)));
  await f.goto(URL); await f.waitForTimeout(400); await f.tap('#sun'); await f.waitForTimeout(4400); assert.ok(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.equal(await f.innerText('#griptext'), 'Показати панель'); await f.screenshot({ path: '/tmp/e2e/s5.png' });
  await b.close(); console.log('errors', errors); assert.equal(errors.length, 0); console.log('OK');
})().catch(e => { console.log(e); process.exit(1); });
