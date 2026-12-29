// Мапа, форма ділянки, рулетка. Мережу підмінено: тайли й пошук повертає сам тест.
const quiet = require('./quiet.cjs');
const { chromium, devices } = require(process.env.PW || 'playwright'); const assert = require('assert');
const U = process.env.URL || 'http://localhost:8123/', out = process.env.SHOTS || '/tmp/e2e/';
const svg = t => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#5d7a48" stroke="#8aa474"/><text x="20" y="40" fill="#fff">${t}</text></svg>`;
(async () => {
 const b = await chromium.launch(), errs = [];
 const page = async (o, net = true) => {
  const c = await quiet(b, o), p = await c.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message)); const urls = p.urls = [];
  await c.route(/arcgisonline/, r => { const u = r.request().url(); urls.push(u); const z = +/tile\/(\d+)/.exec(u)[1]; return !net ? r.abort() : z > 18 ? r.fulfill({ status: 404 }) : r.fulfill({ contentType: 'image/svg+xml', body: svg(/tile\/(.*)\?/.exec(u)[1]) }); });
  await c.route(/nominatim/, r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[{"display_name":"Тестове, Львівська область","lat":"49.8419","lon":"24.0315"}]' }));
  await p.goto(U); await p.waitForTimeout(400); return p;
 };
 const S = async p => { await p.waitForTimeout(380); return p.evaluate(() => JSON.parse(localStorage['garden:p:' + localStorage['garden:last']])); };
 const shot = (p, n) => p.screenshot({ path: out + n + '.png' });
 const text = (p, q) => p.textContent(q);
 const grid = async p => { const box = await p.locator('#plan').boundingBox(), [vx, vy, s] = (await p.getAttribute('#plan', 'data-view')).split(',').map(Number); return (x, y) => [box.x + (x - vx) * s, box.y + (y - vy) * s]; };

 const desk = async () => {
  const p = await page({ viewport: { width: 1100, height: 900 } }); assert.equal(p.urls.length, 0, 'мережа лише після відкриття мапи');
  await p.click('#plot'); await p.click('[data-a=map]'); await p.fill('#mapq', 'Тестове'); await p.click('#mapfind'); await p.click('#mapres button'); await p.waitForTimeout(400);
  assert.ok(p.urls.length); const m = await p.locator('#map').boundingBox(), P = [[300, 60], [500, 70], [470, 260], [320, 250]];
  assert.ok(await p.isDisabled('#mapok')); await p.click('#mapin'); for (const q of P) { await p.mouse.click(m.x + q[0], m.y + q[1]); await p.waitForTimeout(40); }
  await p.waitForTimeout(300); assert.match(await text(p, '#mapinfo'), /Площа ≈ .* м²/); assert.equal(await p.locator('#over circle:not(.mid)').count(), 4); await shot(p, 'map1');
  // 404 на рівні 19: лишається збільшений рівень 18
  assert.ok(await p.evaluate(() => [...document.querySelectorAll('#tiles img')].some(i => i.dataset.ok)));
  await p.mouse.move(m.x + 470, m.y + 260); await p.mouse.down(); await p.mouse.move(m.x + 480, m.y + 270, { steps: 4 }); await p.mouse.up(); assert.equal(await p.locator('#over circle:not(.mid)').count(), 4);
  await p.click('#mapok'); let s = await S(p); assert.equal(s.plot.outline.length, 4); assert.ok(s.objects.length > 10); assert.ok(s.plot.geo.show); await shot(p, 'map2');
  // знімок: вимикається; повторне обведення не зсуває об'єкти відносно землі
  await p.click('#layers [data-a=photo]'); assert.equal((await S(p)).plot.geo.show, false); await shot(p, 'pic0'); await p.click('#layers [data-a=photo]'); s = await S(p); assert.ok(s.plot.geo.show);
  const rel = k => { const t = k.objects.find(o => o.name === 'Яблуня'), g = k.plot.geo; return [t.x - g.x, t.y - g.y].map(v => Math.round(v * 100)); }, r0 = rel(s);
  await p.click('[data-a=map]'); await p.waitForTimeout(300); const k = await p.locator('#over circle:not(.mid)').first().boundingBox(); await p.mouse.move(k.x + k.width / 2, k.y + k.height / 2); await p.mouse.down(); await p.mouse.move(k.x - 50, k.y - 30, { steps: 5 }); await p.mouse.up(); await p.click('#mapok');
  const s2 = await S(p); assert.notDeepEqual(s2.plot.outline, s.plot.outline); assert.deepEqual(rel(s2), r0); await shot(p, 'pic1');
  // старий план без прив'язки: відновлюється зі збережених кутів
  await p.evaluate(() => { const k = 'garden:p:' + localStorage['garden:last'], q = JSON.parse(localStorage[k]); delete q.plot.geo; localStorage[k] = JSON.stringify(q); }); await p.reload(); await p.waitForTimeout(300); await p.click('#layers [data-a=photo]'); s = await S(p); assert.ok(Math.abs(s.plot.geo.x - s2.plot.geo.x) < 60 && s.plot.geo.show); await p.click('#plot');
  // координати: квадрат 40 × 10 м, нова ділянка
  await p.click('[data-a=map]'); await p.waitForTimeout(150); assert.equal(await p.locator('#over circle:not(.mid)').count(), 4); await p.click('#mapcoords summary');
  await p.fill('#maptext', '49.8419, 24.0315\n49.8420, 24.0315\nабв'); await p.click('#mapput'); assert.match(await text(p, '#mapmsg'), /Рядок 3/);
  await p.fill('#maptext', '49.8419, 24.0315\n49.8422, 24.0315\n49.8422, 24.0317\n49.8419, 24.0317'); await p.click('#mapput'); await p.waitForTimeout(200); await p.click('#mapnew');
  s = await S(p); assert.equal(s.objects.length, 0); assert.deepEqual(s.plot.outline.map(q => q.map(Math.round)), [[0, 33], [0, 0], [14, 0], [14, 33]]); assert.equal(s.plot.north, 0);
  // форма: довжина сторони, кут, тягнення, зайвий кут, самоперетин
  await p.click('[data-a=shape]'); await p.waitForTimeout(150); await p.fill('#f-px2', '15'); await p.press('#f-px2', 'Enter'); s = await S(p); assert.equal(s.plot.outline[2][0], 15);
  await p.fill('#f-side1', '18'); await p.press('#f-side1', 'Enter'); s = await S(p); assert.equal(s.plot.outline[2][0], 18); await shot(p, 'map3');
  await p.selectOption('#snap', '1'); let at = await grid(p); const drag = async (a, z) => { await p.mouse.move(...at(...a)); await p.mouse.down(); await p.mouse.move(...at(...z), { steps: 6 }); await p.mouse.up(); };
  await drag([18, 0], [16, 3]); s = await S(p); assert.deepEqual(s.plot.outline[2], [16, 3]);
  await drag([8, 1.5], [8, 5]); s = await S(p); assert.equal(s.plot.outline.length, 5); await p.click('[data-a=cutCorner][data-id="2"]'); s = await S(p); assert.equal(s.plot.outline.length, 4);
  const was = JSON.stringify(s.plot); at = await grid(p); await drag([0, 0], [30, 25]); assert.equal(JSON.stringify((await S(p)).plot), was);
  await p.click('.acts [data-a=shape]'); await p.waitForTimeout(100); assert.ok(!await p.isVisible('.pts'));
  // рулетка
  await p.click('#fit'); await p.waitForTimeout(100); at = await grid(p); await p.click('#ruler'); await p.mouse.click(...at(5, 10)); await p.mouse.click(...at(8, 14)); await p.waitForTimeout(80); assert.match(await text(p, '#pipetext'), /Відстань: (5|4,9\d*|5,0\d*) м/);
  await p.mouse.click(...at(8, 20)); await p.waitForTimeout(80); assert.match(await text(p, '#pipetext'), /Разом: (11|10,9\d*|11,0\d*) м/); await shot(p, 'map4');
  await p.click('#pipeok'); await p.waitForTimeout(80); await drag([4, 10], [10, 10]); await p.waitForTimeout(80); assert.match(await text(p, '#pipetext'), /Відстань: (6|5,9\d*|6,0\d*) м/);
  await p.click('#pipeno'); await p.waitForTimeout(80); assert.ok(!await p.isVisible('#pipebar')); assert.equal(JSON.stringify((await S(p)).plot), was); assert.equal((await S(p)).objects.length, 0);
  await p.click('#menu'); await p.click('[data-a=sample]'); await p.waitForTimeout(150); at = await grid(p); await p.click('#ruler'); await p.mouse.click(...at(1.1, 13.1)); await p.mouse.click(...at(3.4, 13.1)); await p.waitForTimeout(80); assert.match(await text(p, '#pipetext'), /Відстань: 2,5 м/); // чіпляється до кутів грядки
  await p.keyboard.press('Escape'); await p.waitForTimeout(80); assert.ok(!await p.isVisible('#pipebar'));
  await p.setViewportSize({ width: 800, height: 700 }); await p.waitForTimeout(150); assert.ok(await p.evaluate(() => ['.bar', 'header'].every(q => { const e = document.querySelector(q); return e.scrollWidth <= e.clientWidth + 1; }))); await shot(p, 'map5');
 };
 const phone = async () => {
  const p = await page({ ...devices['iPhone 13'], defaultBrowserType: undefined }); await p.tap('#plot'); await p.tap('[data-a=map]'); await p.fill('#mapq', 'https://www.google.com/maps/@49.8419,24.0315,19z'); await p.tap('#mapfind'); await p.waitForTimeout(300);
  const m = await p.locator('#map').boundingBox(); for (const q of [[80, 40], [250, 50], [230, 190], [100, 180]]) await p.touchscreen.tap(m.x + q[0], m.y + q[1]); await p.waitForTimeout(200); await shot(p, 'map6');
  await p.tap('#mapok'); await p.waitForTimeout(200); await p.tap('[data-a=shape]'); await p.waitForTimeout(200); await shot(p, 'map7'); await p.tap('#ruler'); const c = await p.locator('#plan').boundingBox(); await p.touchscreen.tap(c.x + 100, c.y + 130); await p.touchscreen.tap(c.x + 200, c.y + 180); await p.waitForTimeout(150); assert.match(await text(p, '#pipetext'), /Відстань/); await shot(p, 'map8');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
 };
 const offline = async () => { const p = await page({ viewport: { width: 1000, height: 800 } }, false); await p.click('#plot'); await p.click('[data-a=map]'); await p.waitForTimeout(300); assert.match(await text(p, '#mapmsg'), /не завантажуються/); };
 await Promise.all([desk(), phone(), offline()]);
 console.log('errors', errs); await b.close(); assert.equal(errs.length, 0); console.log('OK');
})().catch(e => { console.error(e); process.exit(1); });
