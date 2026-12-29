// Порядок об'єктів у браузері. PW=шлях до playwright, URL=адреса сайту.
const { chromium } = require(process.env.PW || 'playwright'), quiet = require('./quiet.cjs'), assert = require('assert'), URL = process.env.URL || 'http://localhost:8000/';
(async () => {
  const b = await chromium.launch(), errors = [], p = await (await quiet(b, { viewport: { width: 1300, height: 900 } })).newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(String(e)));
  const wait = n => p.waitForTimeout(n || 150), set = async o => { for (const [k, v] of Object.entries(o)) { await p.fill(`#f-${k}`, String(v)); await p.press(`#f-${k}`, 'Tab'); await wait(60); } };
  const at = async (x, y) => { const c = p.locator('#plan'), [vx, vy, s] = (await c.getAttribute('data-view')).split(',').map(Number), r = await c.boundingBox(); return [r.x + (x - vx) * s, r.y + (y - vy) * s]; };
  const px = async (x, y) => { const q = await at(x, y); return p.evaluate(([x, y]) => { const c = document.querySelector('#plan'), r = c.getBoundingClientRect(), k = c.width / r.width; return [...c.getContext('2d').getImageData((x - r.x) * k, (y - r.y) * k, 1, 1).data].join(); }, q); };
  await p.goto(URL); await wait(400); await p.click('#menu'); await p.click('[data-a=new]'); await p.fill('#f-nw', '12'); await p.fill('#f-nh', '10'); await p.click('[data-a=create]'); await wait(300); assert.ok(await p.isDisabled('#order [data-id=top]'));
  await p.click('[data-add=bed]'); await wait(); await set({ x: 2, y: 2, w: 3, h: 3 }); await p.keyboard.press('Escape'); await p.click('[data-add=cover]'); await wait(); await set({ x: 1, y: 1, w: 7, h: 6 });
  const soil = await px(2.3, 2.3); await p.screenshot({ path: '/tmp/e2e/o1.png' }); await p.click('#order [data-id=top]'); await wait(); const lawn = await px(2.3, 2.3); assert.notEqual(lawn, soil);
  await p.keyboard.press('Escape'); await p.mouse.click(...await at(3.5, 3.4)); await wait(); assert.match(await p.innerText('#panel'), /Газон/, 'клацання вибирає верхній'); await p.screenshot({ path: '/tmp/e2e/o2.png' });
  await p.click('#order [data-id=down]'); await wait(); assert.equal(await px(2.3, 2.3), soil); await p.click('#undo'); await wait(); assert.equal(await px(2.3, 2.3), lawn);
  await p.locator('#plan').focus(); await p.keyboard.press('Shift+BracketLeft'); await wait(); assert.equal(await px(2.3, 2.3), soil);
  // покіс: площа, час, інша косарка
  await p.keyboard.press('Escape'); await p.click('#plot'); await wait(); assert.match(await p.innerText('#panel .card.mow'), /Один покіс[^]*4 хв[^]*33 м²/); await p.screenshot({ path: '/tmp/e2e/o4.png' }); await p.click('.tabs [data-id=mow]'); await wait(); let m = await p.innerText('#panel'); assert.match(m, /Один покіс/); assert.match(m, /33 м²/); assert.match(m, /4 хв/); assert.equal(await p.inputValue('#f-mowmodel'), 'lme180'); await p.screenshot({ path: '/tmp/e2e/o3.png' });
  await p.fill('#f-mbag', '0'); await p.press('#f-mbag', 'Tab'); await p.fill('#f-mower', '50'); await p.press('#f-mower', 'Tab'); await wait(); assert.equal(await p.inputValue('#f-mowmodel'), 'own'); assert.doesNotMatch(await p.innerText('#panel'), /Травозбірник ×/); await p.selectOption('#f-mowmodel', 'lme180'); await wait(); assert.equal(await p.inputValue('#f-mower'), '40');
  await p.selectOption('#f-base', 'grass'); await p.click('#plot'); await p.fill('#f-pw', '100'); await p.press('#f-pw', 'Tab'); await p.click('.tabs [data-id=mow]'); await wait(); assert.match(await p.innerText('#panel'), /рекомендовану площу до 600 м²/); await p.locator('#plan').click({ position: { x: 5, y: 5 } }).catch(() => {});
  await p.click('#undo'); await p.click('#undo'); await p.locator('#plan').focus();
  await p.setViewportSize({ width: 1100, height: 850 }); await wait(); await p.mouse.click(...await at(7, 6)); await wait(); assert.ok(await p.isVisible('.orderp')); assert.ok(!await p.isVisible('#order'));
  for (const w of [1180, 1240]) { await p.setViewportSize({ width: w, height: 850 }); await wait(); assert.ok(await p.evaluate(() => { const e = document.querySelector('.bar'); return e.scrollWidth <= e.clientWidth + 1; }), 'ширина ' + w); }
  await b.close(); console.log('errors', errors); assert.equal(errors.length, 0); console.log('OK');
})().catch(e => { console.log(e); process.exit(1); });
