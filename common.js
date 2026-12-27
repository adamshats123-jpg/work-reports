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

const DEFAULT_SETTINGS = { requirePhoto: true };

// ---------- The report's fields, in the order of the paper form ----------
// Used for the manager's cards, the PDF and the Excel file.
const sameNum = (a, b) => String(a).trim() !== '' && (String(a).trim() === String(b).trim() ||
  (/^\d+$/.test(String(a).trim()) && /^\d+$/.test(String(b).trim()) && Number(a) === Number(b)));
const yesNo = v => (v === 'yes' ? t('yes') : v === 'no' ? t('no') : '');
const done = (on, detail) => (on ? (detail ? '✓ ' + detail : '✓') : '');
const hoursText = r => (r.hoursFrom || r.hoursTo ? `${r.hoursFrom || '?'}–${r.hoursTo || '?'}` : '');
const cutText = r => [r.cutNum, r.cutDir].filter(Boolean).join(' ');

// [label key, value] for the header part of the form
function detailFields(r) {
  return [
    ['date', r.date], ['team', r.team], ['project', r.project], ['section', r.section], ['pit', r.pit],
    ['cut', cutText(r)], ['planned', yesNo(r.planned)], ['nightWork', r.night ? t('yes') : ''], ['hours', hoursText(r)]
  ];
}
// [label key, value] for "work done"
function workFields(r) {
  return [
    ['closure', done(r.closure, r.closureModel)], ['panel', done(r.panel, r.panelModel)],
    ['cablesAdded', done(r.cablesAdded, r.cablesQty)], ['equipment', r.equipment], ['splices', r.splices],
    ['opened', r.opened ? '✓' : ''], ['omission', yesNo(r.omission)]
  ];
}
const CABLE_FIELDS = [['direction', 'dir'], ['cableType', 'type'], ['cableNo', 'no'], ['meters', 'meters'], ['otdr', 'otdr']];

// Photo previews come straight from Google Drive (or, in demo mode, from this device).
const driveImage = (id, width) => `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${width}`;
function photoList(r) {
  return (r.photoIds || []).map((id, i) => {
    const local = r.photoUrls && r.photoUrls[i];
    return { id, thumb: local || driveImage(id, 400), full: local || driveImage(id, 2000) };
  });
}

// ---------- Demo mode (no API_URL yet): pretends to be the backend, saving on this device ----------
async function demoApi(p) {
  await new Promise(r => setTimeout(r, 300));
  const settings = JSON.parse(localStorage.getItem('demoSettings') || 'null') || DEFAULT_SETTINGS;
  const workers = JSON.parse(localStorage.getItem('demoWorkers') || 'null') ||
    [{ num: '010', name: 'Demo Worker', pin: '1234' }];
  const manager = ['list', 'adminGet', 'adminSave'].includes(p.action);
  const me = workers.find(w => sameNum(w.num, p.worker) && w.pin === String(p.pin || '').trim());
  if (!manager && !me) return { ok: false, error: 'bad_login' };
  const all = (await db.getAll('demo')).sort((a, b) => (b.date + b.received).localeCompare(a.date + a.received));
  const worker = me && { num: me.num, name: me.name };
  switch (p.action) {
    case 'login': return { ok: true, worker, settings };
    case 'mine': {
      const mine = all.filter(r => sameNum(r.workerNo, me.num));
      return { ok: true, worker, settings, reports: mine.slice(0, p.limit || 30), more: mine.length > (p.limit || 30) };
    }
    case 'submit': {
      const r = p.report;
      const old = all.find(x => x.id === r.id);
      if (old && !sameNum(old.workerNo, me.num)) return { ok: false, error: 'not_yours' };
      if (!old && r.edit) return { ok: false, error: 'gone' };
      const keep = old ? old.photoIds.map((id, i) => [id, old.photoUrls[i]]).filter(([id]) => (r.keepPhotoIds || []).includes(id)) : [];
      const added = r.photos.map(ph => [uid(), 'data:' + ph.type + ';base64,' + ph.data]);
      const photos = keep.concat(added);
      const now = new Date().toISOString().slice(0, 16);
      const saved = Object.assign({}, r, {
        workerNo: me.num, workerName: me.name, received: old ? old.received : now, changed: old ? now : '',
        photoIds: photos.map(x => x[0]), photoUrls: photos.map(x => x[1]), folderId: ''
      });
      delete saved.photos; delete saved.keepPhotoIds; delete saved.edit; delete saved.sub;
      await db.put('demo', saved);
      return { ok: true, id: r.id, photoIds: saved.photoIds };
    }
    case 'remove': {
      const old = all.find(x => x.id === p.id);
      if (old && !sameNum(old.workerNo, me.num)) return { ok: false, error: 'not_yours' };
      if (old) await db.del('demo', p.id);
      return { ok: true, id: p.id };
    }
    case 'list':
      return { ok: true, reports: all.filter(r => r.date >= p.from && r.date <= p.to), settings, publicPhotos: true, sheetUrl: '' };
    case 'adminGet': return { ok: true, settings, workers };
    case 'adminSave':
      localStorage.setItem('demoSettings', JSON.stringify(p.settings));
      if (Array.isArray(p.workers)) localStorage.setItem('demoWorkers', JSON.stringify(p.workers));
      return { ok: true, settings: p.settings, workers: p.workers || workers };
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
// "2026-12-26" → "26.12.2026"; "2026-12-26T14:05" → "26.12 14:05"
const dmy = s => (s ? s.slice(0, 10).split('-').reverse().join('.') : '');
const stampText = s => (s ? `${s.slice(8, 10)}.${s.slice(5, 7)} ${s.slice(11, 16)}`.trim() : '');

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
