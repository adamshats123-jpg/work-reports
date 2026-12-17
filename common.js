// Helpers shared by the worker app and the manager page.
const CONFIG = Object.assign({ API_URL: '', MAX_PHOTOS: 10 }, window.APP_CONFIG || {});
const DEMO = !CONFIG.API_URL;

class NetworkError extends Error {}

// ---------- Talking to the backend (Google Apps Script) ----------
// The body is sent as text/plain on purpose: that way the browser skips the
// CORS "preflight" request, which Apps Script can't answer.
async function api(payload, timeoutMs = 90000) {
  if (DEMO) return demoApi(payload);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      signal: ctrl.signal
    });
  } catch (err) {
    throw new NetworkError((err && err.message) || 'network');
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) return { ok: false, error: 'http_' + res.status };
  try {
    return await res.json();
  } catch (err) {
    // Usually means the Apps Script deployment isn't set to "Anyone" (see SETUP.md).
    return { ok: false, error: 'bad_response' };
  }
}

// The placeholder checklist and rules. The real ones come from the backend, where the
// manager edits them; these are only used in demo mode.
const DEFAULT_SETTINGS = {
  tasks: [
    { id: 'a', en: 'Task A', ru: 'Задача A', he: 'משימה A' },
    { id: 'b', en: 'Task B', ru: 'Задача B', he: 'משימה B' },
    { id: 'c', en: 'Task C', ru: 'Задача C', he: 'משימה C' },
    { id: 'd', en: 'Task D', ru: 'Задача D', he: 'משימה D' }
  ],
  requirePhoto: false,
  requireSite: true
};

// A task's name in the current language, or else the first language that's filled in.
const taskLabel = task => task[LANG] || task.en || task.ru || task.he || '';

// Demo mode (no API_URL yet): pretends to be the backend, saving on this device.
async function demoApi(p) {
  await new Promise(r => setTimeout(r, 400));
  const settings = JSON.parse(localStorage.getItem('demoSettings') || 'null') || DEFAULT_SETTINGS;
  const teamCode = localStorage.getItem('demoTeamCode') || '123456';
  if (p.action === 'check') return p.teamCode ? { ok: true, settings } : { ok: false, error: 'bad_code' };
  if (p.action === 'submit') {
    const r = p.report;
    await db.put('demo', {
      id: r.id, date: r.date, time: r.time, worker: r.worker, site: r.site, notes: r.notes, tasks: r.tasks || [],
      photoUrls: r.photos.map(ph => 'data:' + ph.type + ';base64,' + ph.data)
    });
    return { ok: true, id: r.id };
  }
  if (p.action === 'list') {
    const reports = (await db.getAll('demo'))
      .filter(r => r.date >= p.from && r.date <= p.to)
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    return { ok: true, reports, settings, publicPhotos: true, sheetUrl: '' };
  }
  if (p.action === 'adminGet') return { ok: true, settings, teamCode };
  if (p.action === 'adminSave') {
    localStorage.setItem('demoSettings', JSON.stringify(p.settings));
    if (p.teamCode) localStorage.setItem('demoTeamCode', p.teamCode);
    return { ok: true, settings: p.settings, teamCode: p.teamCode || teamCode };
  }
  return { ok: false, error: 'bad_request' };
}

// ---------- Tiny IndexedDB wrapper (stores reports that are waiting for internet) ----------
const db = (() => {
  let opening;
  function open() {
    opening = opening || new Promise((resolve, reject) => {
      const req = indexedDB.open('work-reports', 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('outbox', { keyPath: 'id' });
        req.result.createObjectStore('demo', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return opening;
  }
  async function run(store, mode, fn) {
    const d = await open();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }
  return {
    getAll: store => run(store, 'readonly', s => s.getAll()),
    put: (store, value) => run(store, 'readwrite', s => s.put(value)),
    del: (store, key) => run(store, 'readwrite', s => s.delete(key))
  };
})();

// ---------- Small helpers ----------
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const hm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const uid = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// "Today", "Yesterday" or e.g. "Monday, 14 December" in the current language.
function niceDate(dateStr) {
  if (dateStr === ymd(new Date())) return t('today');
  if (dateStr === ymd(addDays(new Date(), -1))) return t('yesterday');
  const [y, m, d] = dateStr.split('-').map(Number);
  const opts = { weekday: 'long', day: 'numeric', month: 'long' };
  if (y !== new Date().getFullYear()) opts.year = 'numeric';
  return new Date(y, m - 1, d).toLocaleDateString(LANG, opts);
}

function toast(msg, ms = 3500) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), ms);
}

// Lets the app open without internet and be installed on the home screen.
function registerServiceWorker(path) {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register(path).catch(err => console.warn('Service worker not registered', err));
  }
}
