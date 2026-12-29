// Новий контекст браузера без запрошення до навчання, щоб воно не закривало план.
module.exports = async (b, o) => { const c = await b.newContext(o); await c.addInitScript(() => { try { localStorage.setItem('garden:tour', '1'); } catch { /* без сховища */ } }); return c; };
