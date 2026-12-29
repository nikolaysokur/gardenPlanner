// Перевірка в браузері: npm start -- -p 8123, потім node test/e2e.cjs (потрібен playwright)
const quiet = require('./quiet.cjs');
const { chromium, devices } = require(process.env.PW || 'playwright'); const assert = require('assert');
const U = process.env.URL || 'http://localhost:8123/', out = process.env.SHOTS || '/tmp/e2e/';
(async () => {
 const b = await chromium.launch(), errs = [];
 const watch = p => { p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && errs.push(m.text())); };
 
 const S = async p => { await p.waitForTimeout(380); return p.evaluate(() => JSON.parse(localStorage['garden:p:' + localStorage['garden:last']])); };
 const shot = (p, n) => p.screenshot({ path: out + n + '.png' });
 let c = await quiet(b, { viewport: { width: 1366, height: 900 }, acceptDownloads: true }), p = await c.newPage(); watch(p);
 await p.goto(U); await p.waitForTimeout(600); await shot(p, 'a1');
 // полив
 assert.equal(await p.textContent('.card > b'), '72'); assert.match(await p.textContent('.card'), /18,7 м²/); await p.click('#plot'); await p.waitForTimeout(60); await p.click('[data-a=tab][data-id=water]'); await p.waitForTimeout(60); await p.click('[data-a=dripAll]'); await p.waitForTimeout(100); assert.ok(await p.isVisible('text=Немає води'));
 await p.click('[data-a=route]'); let s = await S(p); assert.ok(s.objects.some(o => o.type === 'pipe')); assert.ok(!await p.isVisible('text=Немає води')); await shot(p, 'a2');
 await p.fill('#f-supply', '600'); await p.press('#f-supply', 'Enter'); await p.waitForTimeout(100); assert.match(await p.textContent('#panel'), /зон/); await shot(p, 'a2b');
 await p.click('[data-a=tab][data-id=mow]'); await p.waitForTimeout(100); await shot(p, 'a3');
 // відступи
 await p.click('[data-a=tab][data-id=plan]'); await p.click('.list button:has-text("Картопля")'); await p.waitForTimeout(100);
 const plants = async () => +(await p.textContent('.card > b')).replace(/\s/g, ''); const n0 = await plants();
 await p.fill('#f-m0', '3'); await p.press('#f-m0', 'Enter'); await p.waitForTimeout(100); assert.ok(await plants() < n0); assert.equal(await p.inputValue('#f-mall'), ''); await shot(p, 'a4');
 await p.fill('#f-mall', '0,1'); await p.press('#f-mall', 'Enter'); s = await S(p); assert.ok(s.sections.some(k => k.margins.join() === '0.1,0.1,0.1,0.1'));
 // нова ділянка: споруда довільного розміру, труба мишею, перетягування
 await p.click('#menu'); await p.click('[data-a=new]'); await p.fill('#f-nw', '20'); await p.fill('#f-nh', '20'); await p.click('[data-a=create]'); await p.waitForTimeout(150);
 for (const t of ['building', 'cover', 'path', 'tree', 'bush', 'tap', 'sprinkler', 'note', 'greenhouse', 'bed']) { await p.click(`#modes [data-id=${['tap', 'sprinkler'].includes(t) ? 'water' : 'plan'}]`); await p.click(`[data-add=${t}]`); await p.waitForTimeout(60); }
 s = await S(p); assert.equal(s.objects.length, 10); await shot(p, 'a5');
 await p.click('[data-add=wild]'); s = await S(p); const wild = s.objects.at(-1); assert.deepEqual([wild.type, wild.material, wild.name], ['cover', 'wild', 'Необроблена земля 1']); await shot(p, 'wild'); await p.click('#plot'); await p.waitForTimeout(60); assert.match(await p.textContent('#panel'), /Необроблено [\d,]+ м²/); await p.click('#undo');
 for (let i = 0; i < 10; i++) await p.click('#undo'); s = await S(p); assert.equal(s.objects.length, 0);
 await p.selectOption('#snap', '0.1'); await p.click('[data-add=building]'); await p.selectOption('#f-kind', 'house'); await p.fill('#f-w', '7,35'); await p.press('#f-w', 'Enter'); await p.fill('#f-h', '9.2'); await p.press('#f-h', 'Enter'); s = await S(p);
 assert.deepEqual([s.objects[0].w, s.objects[0].h, s.objects[0].kind, s.objects[0].name], [7.35, 9.2, 'house', 'Будинок']);
 await p.click('[data-a=del]'); assert.equal(await p.locator('[data-add=tap],[data-add=pipe],[data-add=sprinkler]').count(), 0); await p.click('[data-a=mode][data-id=water]'); await p.click('[data-add=tap]'); await p.waitForTimeout(100);
 const box = await p.locator('#plan').boundingBox(), [vx, vy, sc] = (await p.getAttribute('#plan', 'data-view')).split(',').map(Number), at = (x, y) => [box.x + (x - vx) * sc, box.y + (y - vy) * sc];
 await p.fill('#f-cx', '2'); await p.press('#f-cx', 'Enter'); await p.fill('#f-cy', '2'); await p.press('#f-cy', 'Enter');
 await p.click('[data-add="pipe:pe"]'); for (const q of [[2.1, 2.05], [2, 8], [9, 8]]) { await p.mouse.move(...at(...q)); await p.mouse.down(); await p.mouse.up(); } await p.waitForTimeout(100); await shot(p, 'a6'); await p.click('#pipeok');
 s = await S(p); let pipe = s.objects.find(o => o.type === 'pipe'); assert.deepEqual(pipe.points, [[2, 2], [2, 8], [9, 8]]);
 const drag = async (a, z) => { await p.mouse.move(...at(...a)); await p.mouse.down(); await p.mouse.move(...at(...z), { steps: 8 }); await p.mouse.up(); };
 await drag([9, 8], [12, 10]); s = await S(p); pipe = s.objects.find(o => o.type === 'pipe'); assert.deepEqual(pipe.points[2], [12, 10]);
 await drag([2, 5], [4, 5]); s = await S(p); assert.equal(s.objects.find(o => o.type === 'pipe').points.length, 4);
 // шар закріплено: труба не рухається; прихований шар не вибирається
 await p.keyboard.press('Escape'); await p.click('#layers [data-a=lock][data-id=water]'); const was = JSON.stringify((await S(p)).objects); await drag([3, 6.5], [6, 6.5]); assert.equal(JSON.stringify((await S(p)).objects), was); await p.click('#layers [data-a=lock][data-id=water]');
 await p.click('#layers input[data-id=water]'); assert.equal((await S(p)).layers.water.hide, true); assert.ok(!await p.isChecked('#layers input[data-id=water]')); await p.click('#layers input[data-id=water]'); assert.ok(await p.isChecked('#layers input[data-id=water]'));
 await p.click('#hand'); const w2 = JSON.stringify((await S(p)).objects); await drag([3, 6.5], [3.5, 6.5]); assert.equal(JSON.stringify((await S(p)).objects), w2); await p.click('#pick');
 // збереження й повторне відкриття
 await p.evaluate(() => { window.showSaveFilePicker = () => { throw new Error('копія не має питати місце'); }; }); const [d] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }), (async () => { await p.click('#menu'); await p.click('[data-a=savecopy]'); })()]); await d.saveAs(out + 'out.json');
 s = await S(p); await p.reload(); assert.deepEqual(await S(p), s);
 // план першої версії, вже збережений у браузері
 const v1 = { app: 'garden-planner', schemaVersion: 1, id: 'old', name: 'Старий план', plot: { w: 10, h: 10 }, seasons: [{ id: 's', year: 2027, name: '2027' }], activeSeasonId: 's', objects: [{ id: 'b', type: 'bed', parentId: null, name: 'Контрольна', x: 1, y: 1, w: 4, h: 1 }],
  sections: [{ id: 'q', bedId: 'b', seasonId: 's', x: 0, y: 0, w: 4, h: 1, cropId: 'pepper', customName: '', variety: '', rowSpacing: .5, holeSpacing: .5, margin: .25, color: '#e8792b', plantsPerHole: 2, direction: 0, centered: false, offsetRow: 0, offsetHole: 0 }] };
 c = await quiet(b, { viewport: { width: 1366, height: 800 } }); await c.addInitScript(t => { if (!localStorage['garden:last']) { localStorage['garden:p:old'] = t; localStorage['garden:last'] = 'old'; } }, JSON.stringify(v1)); p = await c.newPage(); watch(p); await p.goto(U); s = await S(p);
 assert.equal(s.schemaVersion, 2); assert.equal(s.name, 'Старий план'); assert.match(await p.textContent('.big'), /16лунок32рослини/);
 // iPhone
 c = await quiet(b, { ...devices['iPhone 13'], defaultBrowserType: undefined }); p = await c.newPage(); watch(p); await p.goto(U); await p.waitForTimeout(500); await shot(p, 'm1'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
 await p.tap('#plot'); await p.tap('[data-a=tab][data-id=water]'); await p.tap('[data-a=dripAll]'); await p.tap('[data-a=route]'); await p.waitForTimeout(200); await shot(p, 'm2');
 const m = await p.locator('#plan').boundingBox(); await p.tap('#modes [data-id=water]'); await p.tap('[data-add="pipe:pe"]'); await p.touchscreen.tap(m.x + 60, m.y + 150); await p.touchscreen.tap(m.x + 150, m.y + 150); await p.waitForTimeout(100); await shot(p, 'm3'); await p.tap('#pipeok'); await p.waitForTimeout(150); assert.match(await p.textContent('#panel h2'), /Труба/);
 c = await quiet(b, { viewport: { width: 973, height: 947 }, colorScheme: 'dark' }); p = await c.newPage(); watch(p); await p.goto(U); await p.waitForTimeout(500); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('#app')).backgroundColor), 'rgb(255, 255, 255)'); await shot(p, 'dk');
 for (const w of [800, 1017]) { await p.setViewportSize({ width: w, height: 842 }); await p.waitForTimeout(150); assert.ok(await p.evaluate(() => ['.bar', 'header', '#left', '#panel'].every(q => { const e = document.querySelector(q); return e.scrollWidth <= e.clientWidth + 1; })), 'ширина ' + w); await shot(p, 'w' + w); }
 // бокова панель ховається, стан переживає перезавантаження
 const area = () => p.evaluate(() => document.querySelector('#plan').clientWidth); const a0 = await area(); await p.click('#fold'); await p.waitForTimeout(150); assert.ok(!await p.isVisible('#left')); assert.ok(await area() > a0 + 150); await shot(p, 'f1');
 await p.reload(); await p.waitForTimeout(300); assert.ok(!await p.isVisible('#left')); await p.click('#fold'); await p.waitForTimeout(150); assert.ok(await p.isVisible('#left')); assert.equal(await area(), a0);
 await p.reload(); await p.waitForTimeout(300); assert.ok(await p.isVisible('#left')); await p.setViewportSize({ width: 828, height: 674 }); await p.waitForTimeout(200); await shot(p, 'f2');
 console.log('errors', errs); await b.close(); assert.equal(errs.length, 0); console.log('OK');
})().catch(e => { console.error(e); process.exit(1); });
