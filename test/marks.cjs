// Квіти, сорти по лунках, нотатки у браузері. PW=шлях до playwright, URL=адреса сайту.
const quiet = require('./quiet.cjs');
const { chromium } = require(process.env.PW || 'playwright'), assert = require('assert'), URL = process.env.URL || 'http://localhost:8000/';
(async () => {
  const b = await chromium.launch(), errors = [], ctx = await quiet(b, { viewport: { width: 1300, height: 950 } }), p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => errors.push(String(e))); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const run = (p, touch) => ({ wait: n => p.waitForTimeout(n || 160), at: async (x, y) => { const c = p.locator('#plan'), [vx, vy, s] = (await c.getAttribute('data-view')).split(',').map(Number), r = await c.boundingBox(); return [r.x + (x - vx) * s, r.y + (y - vy) * s]; } });
  const { wait, at } = run(p), S = async () => { await wait(700); return p.evaluate(() => { for (const k of Object.keys(localStorage)) { try { const d = JSON.parse(localStorage[k]), P = d.project || d; if (P.objects) return P; } catch {} } }); };
  await p.goto(URL); await wait(400); assert.equal(await p.locator('[data-add=raspberry],[data-add=blackberry]').count(), 0);
  // клумба й квіти поштучно
  await p.click('#menu'); await p.click('[data-a=new]'); await p.fill('#f-nw', '12'); await p.fill('#f-nh', '10'); await p.click('[data-a=create]'); await wait(300);
  await p.click('[data-add=flowerbed]'); await wait(); assert.match(await p.inputValue('#f-name'), /Клумба/); await p.selectOption('#f-cropId', 'tulip'); await wait(); assert.equal(await p.inputValue('#f-rowSpacing'), '0,15');
  await p.click('[data-add=flower]'); await wait(); await p.mouse.click(...await at(1.5, 1.5)); await p.selectOption('#pipesel', 'Півонія'); await p.mouse.click(...await at(3, 1.5)); await p.mouse.click(...await at(4.5, 1.5)); await wait(); await p.screenshot({ path: '/tmp/e2e/k1.png' }); await p.click('#pipeno');
  let s = await S(); assert.deepEqual(s.objects.filter(o => o.type === 'bush').map(o => o.name), ['Троянда', 'Півонія', 'Півонія']);
  // вид куща
  await p.click('[data-add=bush]'); await wait(); await p.selectOption('#f-species', 'Малина'); await wait(); assert.equal(await p.inputValue('#f-name'), 'Малина'); assert.equal(await p.inputValue('#f-diam'), '0,7');
  // сорти по лунках
  await p.click('[data-add=bed]'); await wait(); if (await p.locator('[data-a=addSec]').count()) await p.click('[data-a=addSec]'); await wait(); for (const [k, v] of [['w', '5'], ['h', '2'], ['rowSpacing', '0,5'], ['holeSpacing', '0,5'], ['mall', '0,25']]) { await p.fill(`#f-${k}`, v); await p.press(`#f-${k}`, 'Tab'); await wait(60); }
  await p.fill('#f-marknew', 'Де Барао'); await p.click('[data-a=marknew]'); await wait(300); s = await S(); const bed = s.objects.at(-1), hole = (r, k) => at(bed.x + .25 + k * .5, bed.y + .25 + r * .5);
  const line = async (a, b) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...b, { steps: 6 }); await p.mouse.up(); await wait(); };
  await line(await hole(0, 0), await hole(0, 4)); await p.mouse.click(...await hole(1, 0)); await wait(); await p.mouse.click(...await hole(0, 2)); await wait();
  assert.match(await p.innerText('#panel'), /Де Барао × 5/); assert.match(await p.innerText('#panel'), /ряд 1: 1–2, 4–5; ряд 2: 1/);
  await p.click('#pipeno'); await p.fill('#f-marknew', 'Чері'); await p.click('[data-a=marknew]'); await wait(300); await line(await hole(3, 0), await hole(3, 9)); await p.mouse.click(...await hole(0, 0)); await wait(); await p.screenshot({ path: '/tmp/e2e/k2.png' });
  assert.match(await p.innerText('#panel'), /Де Барао × 4/); assert.match(await p.innerText('#panel'), /Чері × 11/);
  await p.click('#undo'); await wait(); assert.match(await p.innerText('#panel'), /Де Барао × 5/); await p.keyboard.press('Escape').catch(() => {}); if (await p.isVisible('#pipeno')) await p.click('#pipeno');
  const n1 = await S(), moved = n1.objects.at(-1); assert.deepEqual([moved.x, moved.y], [bed.x, bed.y], 'грядка не зсунулася');
  await p.fill('#f-note', 'Розсада від сусідки'); await p.press('#f-note', 'Tab'); await wait(); await p.click('#panel [data-a=mark]'); await wait(); await p.click('#pipeno'); await p.locator('.mark').first().scrollIntoViewIfNeeded(); await p.screenshot({ path: '/tmp/e2e/k3.png' });
  await wait(700); await p.reload(); await wait(400); await p.click('#plot'); await wait(); assert.match(await p.innerText('#panel'), /Розсада від сусідки/); await p.locator('.notes button').click(); await wait(); assert.match(await p.innerText('#panel'), /Чері × 10/); assert.equal(await p.inputValue('#f-note'), 'Розсада від сусідки');
  // телефон: провести пальцем по рослинах
  const m = await quiet(b, { viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), f = await m.newPage(), g = run(f); f.on('pageerror', e => errors.push(String(e))); f.setDefaultTimeout(8000);
  await f.goto(URL); await g.wait(400); if (!await f.locator('#f-marknew').count()) { const q = await f.evaluate(() => { for (const k of Object.keys(localStorage)) { try { const d = JSON.parse(localStorage[k]), P = d.project || d, o = P.objects.find(o => o.type === 'bed' && !o.parentId); return [o.x + o.w / 2, o.y + o.h / 2]; } catch {} } }); await f.touchscreen.tap(...await g.at(...q || [2, 14])); await g.wait(); }
  await f.fill('#f-marknew', 'Рання'); await f.tap('[data-a=marknew]'); await g.wait(500); const c = await f.locator('#plan').boundingBox(); await f.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2 + 10); await g.wait(); assert.match(await f.innerText('#pipetext'), /Позначено: 1/); await f.screenshot({ path: '/tmp/e2e/k4.png' }); assert.ok(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await f.tap('#pipeno'); await g.wait(); assert.match(await f.innerText('#panel'), /Рання × 1/);
  await b.close(); console.log('errors', errors); assert.equal(errors.length, 0); console.log('OK');
})().catch(e => { console.log(e); process.exit(1); });
