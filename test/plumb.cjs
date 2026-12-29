// Розділ водопроводу в браузері.
const quiet = require('./quiet.cjs');
const { chromium, devices } = require(process.env.PW || 'playwright'); const assert = require('assert');
const U = process.env.URL || 'http://localhost:8123/', out = process.env.SHOTS || '/tmp/e2e/';
(async () => {
 const b = await chromium.launch(), errs = [];
 const page = async o => { const c = await quiet(b, o), p = await c.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message)); await p.goto(U); await p.waitForTimeout(400); return p; };
 const S = async p => { await p.waitForTimeout(380); return p.evaluate(() => JSON.parse(localStorage['garden:p:' + localStorage['garden:last']])); };
 const shot = (p, n) => p.screenshot({ path: out + n + '.png' });
 const grid = async p => { const box = await p.locator('#plan').boundingBox(), [vx, vy, s] = (await p.getAttribute('#plan', 'data-view')).split(',').map(Number); return (x, y) => [box.x + (x - vx) * s, box.y + (y - vy) * s]; };
 const desk = async () => {
  const p = await page({ viewport: { width: 1300, height: 950 } }), at = await grid(p); await p.click('#modes [data-id=water]'); await p.waitForTimeout(80); assert.ok(await p.isVisible('[data-add="part:valve"]')); assert.ok(!await p.isVisible('[data-add=bed]'));
  const click = async (x, y) => { await p.mouse.click(...at(x, y)); await p.waitForTimeout(50); };
  await p.click('[data-add="pipe:pe"]'); for (const q of [[13.9, 13.6], [13.9, 14.3], [19, 14.3]]) await click(...q); await p.click('#pipeok'); let s = await S(p); const pipe = s.objects.at(-1); assert.deepEqual([pipe.kind, pipe.d, pipe.pn], ['pe', 25, '6']);
  await p.selectOption('#f-d', '32'); await p.selectOption('#f-pn', '10'); await p.click('[data-add="pipe:drip"]'); await click(16, 14.3); await click(16, 24); await p.click('#pipeok'); s = await S(p); assert.equal(s.objects.at(-1).kind, 'drip');
  await p.click('[data-add="part:valve"]'); await click(15, 14.3); s = await S(p); assert.equal(s.objects.at(-1).type, 'part'); assert.equal(s.objects.at(-1).size, '1'); assert.match(await p.textContent('#panel'), /Муфта затискна 32 × 1" ЗР/); await shot(p, 'p1');
  await p.selectOption('#f-ends', 'comp'); await p.waitForTimeout(80); assert.match(await p.textContent('#panel'), /Кран кульовий затискний 32/);
  await click(19, 14.3); assert.match(await p.textContent('#panel'), /Кінець труби/); assert.match(await p.textContent('#panel'), /Заглушка затискна 32/); await p.selectOption('#f-jvar', 'elbowf'); s = await S(p); assert.equal(s.objects.at(-1).variant, 'elbowf'); assert.match(await p.textContent('#panel'), /Кутик затискний 32 × 1" ВР/);
  await p.keyboard.press('Escape'); await p.waitForTimeout(80); const list = await p.textContent('#panel'); for (const w of ['Труба ПЕ 32 мм PN10', 'Крапельна трубка 16 мм', 'Стартовий з’єднувач трубки 16', 'Перехідник для єврокуба']) assert.ok(list.includes(w), w); await shot(p, 'p2');
  // грядку можна вибрати, але не зсунути
  const n = JSON.stringify((await S(p)).objects); await p.mouse.move(...at(2, 18)); await p.mouse.down(); await p.mouse.move(...at(4, 18), { steps: 4 }); await p.mouse.up(); assert.equal(JSON.stringify((await S(p)).objects), n);
  await p.click('#modes [data-id=plan]'); await p.waitForTimeout(80); assert.ok(await p.isVisible('[data-add=bed]')); await shot(p, 'p3'); await p.reload(); await p.waitForTimeout(300); assert.equal(JSON.stringify((await S(p)).objects), n);
 };
 const phone = async () => { const p = await page({ ...devices['iPhone 13'], defaultBrowserType: undefined }); await p.tap('#modes [data-id=water]'); await p.waitForTimeout(150); const at = await grid(p); await p.tap('[data-add="pipe:pe"]'); await p.touchscreen.tap(...at(13.9, 13.6)); await p.touchscreen.tap(...at(18, 14)); await p.tap('#pipeok'); await p.waitForTimeout(150); assert.match(await p.textContent('#panel'), /Тип труби/); await shot(p, 'p4'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.tap('#modes [data-id=plan]'); };
 await Promise.all([desk(), phone()]);
 console.log('errors', errs); await b.close(); assert.equal(errs.length, 0); console.log('OK');
})().catch(e => { console.error(e); process.exit(1); });
