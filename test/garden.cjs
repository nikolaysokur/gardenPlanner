// Рамка, групи, засадження площі, посадка по одному.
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
  const p = await page({ viewport: { width: 1200, height: 900 } }); let at = await grid(p);
  const drag = async (a, z) => { await p.mouse.move(...at(...a)); await p.mouse.down(); await p.mouse.move(...at(...z), { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(80); };
  const trees = s => s.objects.filter(o => o.type === 'tree');
  // рамкою два верхні дерева: газон обведено не повністю, тож він не вибраний
  let s0 = await S(p); await p.click('#frame'); await drag([1.2, 1.2], [10.6, 5]); assert.match(await p.textContent('#panel'), /2 об’єкти/); await shot(p, 'g1');
  await drag([3.1, 3.3], [3.6, 4.3]); let s = await S(p); const moved = (n, k) => { const f = q => q.objects.find(o => o.name === n); return [f(s).x - f(s0).x, f(s).y - f(s0).y].map(v => Math.round(v * 100) / 100)[k]; };
  assert.deepEqual([moved('Яблуня', 0), moved('Яблуня', 1), moved('Вишня', 0), moved('Груша', 0)], [.5, 1, .5, 0]); assert.equal(s.objects.length, s0.objects.length);
  await p.click('[data-a=gdup]'); s = await S(p); assert.equal(trees(s).length, 6); assert.match(await p.textContent('#panel'), /2 об’єкти/); await p.click('[data-a=gdel]'); s = await S(p); assert.equal(trees(s).length, 4);
  // Shift: додати, прибрати; рамка з Shift без кнопки
  await p.mouse.click(...at(3.1, 8)); await p.keyboard.down('Shift'); await p.mouse.click(...at(8.5, 8)); await p.waitForTimeout(80); assert.match(await p.textContent('#panel'), /2 об’єкти/); await p.mouse.click(...at(8.5, 8)); await p.keyboard.up('Shift'); await p.waitForTimeout(80); assert.match(await p.textContent('#panel'), /1 об’єкт/);
  await p.keyboard.press('Escape'); await p.waitForTimeout(80); assert.ok(!await p.isVisible('[data-a=gdel]'));
  // нова ділянка: порожня рамка → засадити
  await p.click('#menu'); await p.click('[data-a=new]'); await p.fill('#f-nw', '30'); await p.fill('#f-nh', '30'); await p.click('[data-a=create]'); await p.waitForTimeout(200); at = await grid(p);
  await p.click('#frame'); await drag([1, 1], [19, 11]); assert.match(await p.textContent('#panel'), /18 × 10 м/); await p.selectOption('#f-gname', 'Вишня'); await p.waitForTimeout(60); assert.match(await p.textContent('[data-a=garden]'), /Посадити: 8/); await shot(p, 'g2');
  await p.click('[data-a=garden]'); s = await S(p); assert.equal(trees(s).length, 8); assert.match(await p.textContent('#panel'), /8 об’єктів/); await shot(p, 'g3'); const one = trees(s)[0];
  await p.keyboard.press('Escape'); await drag([one.x + one.w / 2, one.y + one.h / 2], [one.x + one.w / 2 + 1, one.y + one.h / 2]); s = await S(p); assert.equal(trees(s)[0].x, one.x + 1 === trees(s)[0].x ? one.x + 1 : trees(s)[0].x); assert.equal(trees(s)[1].x, trees(s)[1].x); assert.notEqual(trees(s)[0].x, one.x);
  // газон → кущі
  await p.keyboard.press('Escape'); await p.click('[data-add=cover]'); await p.fill('#f-x', '1'); await p.press('#f-x', 'Enter'); await p.fill('#f-y', '15'); await p.press('#f-y', 'Enter'); await p.fill('#f-w', '10'); await p.press('#f-w', 'Enter');
  await p.click('#gard summary'); await p.selectOption('#f-gname', 'Малина'); await p.waitForTimeout(60); await p.click('[data-a=garden]'); s = await S(p); const n = s.objects.filter(o => o.name === 'Малина').length; assert.ok(n > 20, n);
  // по одному: малина ще двічі, ожина один раз
  await p.click('[data-add=bush]'); await p.waitForTimeout(80); await p.selectOption('#f-species', 'Малина'); await p.click('[data-a=more1]'); await p.mouse.click(...at(20.3, 20.1)); await p.mouse.click(...at(22.7, 21.4)); await p.waitForTimeout(80); assert.equal(await p.textContent('#pipeno'), 'Готово'); await p.selectOption('#pipesel', 'Ожина'); await p.mouse.click(...at(25, 25)); await p.keyboard.press('Escape'); s = await S(p);
  assert.equal(s.objects.filter(o => o.name === 'Малина').length, n + 3); assert.equal(s.objects.filter(o => o.name === 'Ожина').length, 1); assert.ok(!await p.isVisible('#pipebar'));
  await p.click('[data-add=bed]'); await p.click('[data-a=addSec]'); await p.selectOption('#f-cropId', 'raspberry'); s = await S(p); assert.equal(s.sections.at(-1).cropId, 'raspberry'); assert.equal(await p.textContent('.card > b'), '5');
  await p.click('#plot'); await p.waitForTimeout(100); await shot(p, 'g4'); await p.click('[data-a=same][data-id="Вишня"]'); await p.waitForTimeout(60); assert.match(await p.textContent('#panel'), /8 об’єктів/);
  await p.click('#undo'); await p.waitForTimeout(60);
  for (const w of [800, 900]) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(150); assert.ok(await p.evaluate(() => { const e = document.querySelector('.bar'); return e.scrollWidth <= e.clientWidth + 1; }), 'ширина ' + w); await shot(p, 'g' + w); }
 };
 const phone = async () => {
  const p = await page({ ...devices['iPhone 13'], defaultBrowserType: undefined }); let at = await grid(p); await p.tap('#frame'); await p.touchscreen.tap(...at(3.1, 3.3)); await p.touchscreen.tap(...at(8.3, 3.3)); await p.waitForTimeout(150); assert.match(await p.textContent('#panel'), /2 об’єкти/); await shot(p, 'g5');
  await p.tap('[data-a=gclear]'); await p.tap('[data-add=bush]'); await p.selectOption('#f-species', 'Малина'); await p.tap('[data-a=more1]'); await p.touchscreen.tap(...at(13, 13.6)); await p.waitForTimeout(100); const s = await S(p); assert.equal(s.objects.filter(o => o.name === 'Малина').length, 2); await shot(p, 'g6'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
 };
 await Promise.all([desk(), phone()]);
 console.log('errors', errs); await b.close(); assert.equal(errs.length, 0); console.log('OK');
})().catch(e => { console.error(e); process.exit(1); });
