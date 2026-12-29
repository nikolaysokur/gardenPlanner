// Збереження: автоматичне в браузері + проєкт у файлі. Код не залежить від редактора.
const PRE = 'garden:p:', LAST = 'garden:last';
const ls = f => { try { return f(window.localStorage); } catch { return undefined; } };

export const store = {
  put: p => ls(s => { s.setItem(PRE + p.id, JSON.stringify(p)); s.setItem(LAST, p.id); return true; }) === true,
  get: id => ls(s => s.getItem(PRE + id)) || null,
  flag: (k, set) => ls(s => set !== undefined ? s.setItem('garden:' + k, set ? '1' : '') : s.getItem('garden:' + k)),
  last: () => ls(s => s.getItem(PRE + s.getItem(LAST))) || null,
  remove: id => ls(s => { s.removeItem(PRE + id); s.removeItem('garden:geo:' + id); }),
  /** Останнє положення мапи для проєкту. */
  geo: (id, v) => ls(s => v ? s.setItem('garden:geo:' + id, JSON.stringify(v)) : JSON.parse(s.getItem('garden:geo:' + id))),
  list: () => ls(s => Object.keys(s).filter(k => k.startsWith(PRE)).map(k => {
    try { const p = JSON.parse(s.getItem(k)); return { id: k.slice(PRE.length), name: String(p.name) }; } catch { return null; }
  }).filter(Boolean)) || [],
};

const downloads = window.claude?.use ? window.claude.use('downloads').catch(() => null) : null;
let ready = downloads ? null : false;
downloads?.then(d => { ready = d || false; });
const handles = new Map(); // проєкт → вибраний файл на диску

export const fileName = p => (p.name.replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').trim() || 'Город') + '.json';

/** Повертає 'saved' | 'cancelled' | 'unavailable'. */
/** copy: звичайне завантаження в папку «Завантаження», без вибору місця. */
export async function saveFile(p, copy = false) {
  const data = JSON.stringify(p, null, 2), filename = fileName(p);
  if (window.claude?.use) {
    const d = ready ?? await Promise.race([downloads, new Promise(r => setTimeout(r, 4000, null))]);
    if (!d) return 'unavailable';
    try { await d.save({ filename, data }); return 'saved'; }
    catch (e) { return e?.code === 'declined' ? 'cancelled' : 'unavailable'; }
  }
  if (window.showSaveFilePicker && !copy) {
    try {
      const h = handles.get(p.id) || await window.showSaveFilePicker({ suggestedName: filename, types: [{ description: 'Проєкт городу', accept: { 'application/json': ['.json'] } }] });
      const w = await h.createWritable(); await w.write(data); await w.close();
      handles.set(p.id, h); return 'saved';
    } catch (e) { if (e.name === 'AbortError') return 'cancelled'; handles.delete(p.id); }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return 'saved';
}
