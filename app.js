// Worker app: first-time setup, the report form, photos, and sending.
// Every report is saved on the phone first (the "outbox") and removed only
// once the backend confirms it, so nothing is lost when there's no signal.
const $ = id => document.getElementById(id);
const readList = key => JSON.parse(localStorage.getItem(key) || '[]');

let profile = JSON.parse(localStorage.getItem('profile') || 'null'); // { name, code }
let codeProblem = localStorage.getItem('codeProblem') === '1';
let settings = loadSettings(); // the checklist and report rules, set by the manager
let lastCheck = 0;             // when we last asked the backend for them
let photos = [];       // photos in the form right now: [{ type, dataUrl }]
let outbox = [];       // reports waiting to be sent
let sendingId = null;  // report being sent right now
let queueRun = null;
let queueAgain = false;
let installEvent = null;

// ---------- Start ----------
buildLangSwitch($('welcomeLangs'));
buildLangSwitch($('settingsLangs'));
setLang(detectLang());
document.addEventListener('langchange', () => { renderTasks(); renderHistory(); renderBanners(); renderPhotos(); });
$('demoBanner').hidden = !DEMO;
registerServiceWorker('sw.js');
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
showScreen();
loadOutbox().then(sendQueue);
refreshSettings(true);
window.addEventListener('online', () => { sendQueue(); refreshSettings(true); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { sendQueue(); refreshSettings(); }
});
setInterval(sendQueue, 60000);
document.addEventListener('input', e => e.target.classList && e.target.classList.remove('invalid'));
$('taskList').addEventListener('change', () => $('notes').classList.remove('invalid')); // a tick is enough

function showScreen() {
  const ready = !!(profile && profile.name && profile.code);
  $('welcome').hidden = ready;
  $('main').hidden = !ready;
  $('profileBtn').hidden = !ready;
  if (ready) {
    $('profileName').textContent = profile.name;
    renderSites();
    renderTasks();
    renderHistory();
    renderBanners();
  }
}

// ---------- Name and team code ----------
$('welcomeForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!requireFields([$('wName'), $('wCode')])) return;
  const code = $('wCode').value.trim();
  if (!(await codeAccepted(code, $('welcomeBtn'), $('welcomeError')))) return;
  saveProfile({ name: $('wName').value.trim(), code });
  showScreen();
  sendQueue();
});

$('profileBtn').addEventListener('click', openSettings);
$('codeBanner').addEventListener('click', openSettings);
$('settingsCancel').addEventListener('click', () => $('settings').close());

function openSettings() {
  $('sName').value = profile.name;
  $('sCode').value = profile.code;
  $('settingsError').hidden = true;
  $('settings').showModal();
}

$('settingsForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!requireFields([$('sName'), $('sCode')])) return;
  const code = $('sCode').value.trim();
  if ((code !== profile.code || codeProblem) &&
      !(await codeAccepted(code, $('settingsSave'), $('settingsError')))) return;
  saveProfile({ name: $('sName').value.trim(), code });
  $('settings').close();
  showScreen();
  sendQueue();
});

// Asks the backend whether the team code is right. Without internet it accepts
// the code for now; it gets checked again when reports are sent.
async function codeAccepted(code, btn, errorEl) {
  errorEl.hidden = true;
  btn.disabled = true;
  btn.textContent = t('checking');
  try {
    const res = await api({ action: 'check', teamCode: code }, 20000);
    if (res.ok) applySettings(res.settings);
    if (!res.ok && (res.error === 'bad_code' || res.error === 'locked')) {
      errorEl.textContent = t(res.error === 'locked' ? 'codeLocked' : 'wrongCode');
      errorEl.hidden = false;
      return false;
    }
    return true;
  } catch (err) {
    return true;
  } finally {
    btn.disabled = false;
    btn.textContent = t(btn.dataset.i18n);
  }
}

function saveProfile(p) {
  profile = p;
  localStorage.setItem('profile', JSON.stringify(p));
  codeProblem = false;
  localStorage.removeItem('codeProblem');
}

function requireFields(inputs) {
  const empty = inputs.filter(el => !el.value.trim());
  inputs.forEach(el => el.classList.toggle('invalid', empty.includes(el)));
  if (!empty.length) return true;
  empty[0].focus();
  toast(t('fillField'));
  return false;
}

// ---------- Photos ----------
$('cameraInput').addEventListener('change', onPhotosPicked);
$('galleryInput').addEventListener('change', onPhotosPicked);

async function onPhotosPicked(e) {
  const files = Array.from(e.target.files || []);
  e.target.value = ''; // lets the same photo be picked again
  if (!files.length) return;
  const room = Math.max(CONFIG.MAX_PHOTOS - photos.length, 0);
  if (files.length > room) toast(t('photoLimit', { max: CONFIG.MAX_PHOTOS }));
  $('photoStatus').textContent = t('preparingPhotos');
  $('photoStatus').hidden = false;
  $('sendBtn').disabled = true;
  for (const file of files.slice(0, room)) {
    try {
      photos.push(await shrinkPhoto(file));
      renderPhotos();
    } catch (err) {
      console.warn(err);
      toast(t('photoError'));
    }
  }
  $('photoStatus').hidden = true;
  $('sendBtn').disabled = false;
}

// Makes the photo at most 1600px on its longest side and saves it as JPEG
// (about 0.3 MB instead of 3-5 MB), so it uploads fast and Drive fills up slowly.
async function shrinkPhoto(file, maxSide = 1600, quality = 0.75) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return { type: 'image/jpeg', dataUrl: canvas.toDataURL('image/jpeg', quality) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function renderPhotos() {
  const grid = $('photoGrid');
  grid.innerHTML = '';
  photos.forEach((p, i) => {
    const box = document.createElement('div');
    box.className = 'thumb';
    const img = document.createElement('img');
    img.src = p.dataUrl;
    img.alt = '';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove';
    remove.textContent = '✕';
    remove.setAttribute('aria-label', t('removePhoto'));
    remove.addEventListener('click', () => { photos.splice(i, 1); renderPhotos(); });
    box.append(img, remove);
    grid.appendChild(box);
  });
}

// ---------- Sending a report ----------
$('reportForm').addEventListener('submit', async e => {
  e.preventDefault();
  if ($('sendBtn').disabled) return;
  if (!requireFields(settings.requireSite === false ? [] : [$('site')])) return;
  const ticked = [...$('taskList').querySelectorAll('input:checked')]
    .map(box => settings.tasks.find(task => task.id === box.value)).filter(Boolean);
  if (!ticked.length && !$('notes').value.trim()) {
    $('notes').classList.add('invalid');
    $('notes').focus();
    toast(t(settings.tasks.length ? 'needTaskOrNotes' : 'fillField'));
    return;
  }
  if (settings.requirePhoto && !photos.length) {
    toast(t('needPhoto'));
    return;
  }
  const now = new Date();
  const report = {
    id: uid(),
    worker: profile.name,
    site: $('site').value.trim(),
    tasks: ticked.map(task => ({ id: task.id, label: taskLabel(task) })), // the name as this worker saw it
    notes: $('notes').value.trim(),
    date: ymd(now),
    time: hm(now),
    createdAt: now.toISOString(),
    photos: photos.map(p => ({ type: p.type, data: p.dataUrl.slice(p.dataUrl.indexOf(',') + 1) }))
  };
  try {
    await db.put('outbox', report);
  } catch (err) {
    toast(t('photoError'));
    return;
  }
  outbox.push(report);
  if (report.site) rememberSite(report.site);
  $('notes').value = ''; // the job site stays filled in for the next report
  $('taskList').querySelectorAll('input:checked').forEach(box => { box.checked = false; });
  photos = [];
  renderPhotos();
  renderHistory();
  renderBanners();
  await sendQueue();
  toast(t(!outbox.includes(report) ? 'reportSent' : codeProblem ? 'codeBanner' : 'reportSaved'));
});

$('sendNowBtn').addEventListener('click', sendQueue);

// Sends everything in the outbox, oldest first. Safe to call any time.
function sendQueue() {
  if (queueRun) { queueAgain = true; return queueRun; }
  queueRun = (async () => {
    try {
      do { queueAgain = false; await sendPass(); } while (queueAgain);
    } finally {
      queueRun = null;
    }
  })();
  return queueRun;
}

async function sendPass() {
  if (!profile || codeProblem) return;
  const items = outbox.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const r of items) {
    sendingId = r.id;
    renderHistory();
    let res;
    try {
      res = await api({ action: 'submit', teamCode: profile.code, report: r });
    } catch (err) { // no internet: stop here and try again later
      r.status = 'waiting';
      break;
    } finally {
      sendingId = null;
    }
    if (res.ok) {
      await db.del('outbox', r.id);
      outbox = outbox.filter(x => x !== r);
      const history = readList('history');
      history.unshift({ id: r.id, date: r.date, time: r.time, site: r.site, notes: r.notes,
        tasks: (r.tasks || []).map(x => x.label), photoCount: r.photos.length });
      localStorage.setItem('history', JSON.stringify(history.slice(0, 30)));
      continue;
    }
    if (res.error === 'bad_code') {
      codeProblem = true;
      localStorage.setItem('codeProblem', '1');
      r.status = 'waiting';
      break;
    }
    console.warn('Report not accepted yet', res);
    r.status = 'error'; // keep it and try again later
    if (res.error === 'locked') break;
  }
  renderHistory();
  renderBanners();
}

async function loadOutbox() {
  try {
    outbox = await db.getAll('outbox');
  } catch (err) {
    console.warn(err);
  }
  renderHistory();
  renderBanners();
}

// ---------- My reports list and banners ----------
function renderHistory() {
  const list = $('history');
  const labels = { sent: 'statusSent', waiting: 'statusWaiting', sending: 'statusSending', error: 'statusError' };
  const items = outbox.map(r => ({
    date: r.date, time: r.time, site: r.site, notes: r.notes, photoCount: r.photos.length,
    tasks: (r.tasks || []).map(x => x.label),
    status: r.id === sendingId ? 'sending' : (r.status || 'waiting')
  })).concat(readList('history').map(h => Object.assign({ status: 'sent' }, h)))
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
    .slice(0, 30);
  if (!items.length) {
    list.innerHTML = `<li class="muted">${esc(t('noReports'))}</li>`;
    return;
  }
  list.innerHTML = items.map(r => `
    <li>
      <div class="top">
        <span>${esc(niceDate(r.date))} · ${esc(r.time)}${r.photoCount ? ' · 📷 ' + r.photoCount : ''}</span>
        <span class="badge ${r.status}">${esc(t(labels[r.status]))}</span>
      </div>
      <div class="site" dir="auto">${esc(r.site)}</div>
      <div class="text" dir="auto">${esc([r.tasks && r.tasks.length ? '✓ ' + r.tasks.join(', ') : '', r.notes].filter(Boolean).join(' · '))}</div>
    </li>`).join('');
}

function renderBanners() {
  $('codeBanner').hidden = !codeProblem;
  $('waitingBanner').hidden = !outbox.length || codeProblem;
  $('waitingText').textContent = t('waitingBanner', { n: outbox.length });
}

function rememberSite(site) {
  const sites = readList('sites').filter(s => s !== site);
  sites.unshift(site);
  localStorage.setItem('sites', JSON.stringify(sites.slice(0, 15)));
  renderSites();
}

function renderSites() {
  $('siteList').innerHTML = readList('sites').map(s => `<option value="${esc(s)}"></option>`).join('');
}

// ---------- Checklist and report rules (the manager sets them on his page) ----------
function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem('settings'));
    if (saved && Array.isArray(saved.tasks)) return saved;
  } catch (err) { /* ignore a broken copy */ }
  // Until the backend has answered once there's no checklist yet (demo mode shows the placeholders).
  return DEMO ? DEFAULT_SETTINGS : { tasks: [], requirePhoto: false, requireSite: true };
}

function applySettings(s) {
  if (!s || !Array.isArray(s.tasks)) return;
  settings = s;
  localStorage.setItem('settings', JSON.stringify(s));
  renderTasks();
}

// Gets the latest checklist and rules (at most every 5 minutes unless forced),
// and finds out early if the manager changed the team code.
async function refreshSettings(force) {
  if (!profile || codeProblem || (!force && Date.now() - lastCheck < 5 * 60000)) return;
  lastCheck = Date.now();
  let res;
  try {
    res = await api({ action: 'check', teamCode: profile.code }, 20000);
  } catch (err) {
    return; // no internet: keep using the saved copy
  }
  if (res.ok) {
    applySettings(res.settings);
  } else if (res.error === 'bad_code') {
    codeProblem = true;
    localStorage.setItem('codeProblem', '1');
    renderBanners();
  }
}

function renderTasks() {
  const list = $('taskList');
  const ticked = new Set([...list.querySelectorAll('input:checked')].map(box => box.value));
  const tasks = settings.tasks || [];
  $('tasksField').hidden = !tasks.length;
  list.innerHTML = tasks.map(task => `
    <label class="task">
      <input type="checkbox" value="${esc(task.id)}"${ticked.has(task.id) ? ' checked' : ''}>
      <span dir="auto">${esc(taskLabel(task))}</span>
    </label>`).join('');
  // With a checklist the text box becomes optional notes; without one it's "What did you do?"
  $('notesLabel').textContent = t(tasks.length ? 'notesExtra' : 'notes');
  $('notes').placeholder = t(tasks.length ? 'notesExtraPlaceholder' : 'notesPlaceholder');
  $('siteLabel').textContent = settings.requireSite === false ? `${t('site')} (${t('optional')})` : t('site');
}

// ---------- "Install the app" hint ----------
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); // show our own button instead of the browser's mini bar
  installEvent = e;
  showInstallHint();
});
window.addEventListener('appinstalled', () => { $('installBar').hidden = true; });
$('installBtn').addEventListener('click', async () => {
  if (!installEvent) return;
  installEvent.prompt();
  await installEvent.userChoice;
  installEvent = null;
  $('installBar').hidden = true;
});
$('installDismiss').addEventListener('click', () => {
  localStorage.setItem('installDismissed', '1');
  $('installBar').hidden = true;
});

function showInstallHint() {
  if (isStandalone || localStorage.getItem('installDismissed')) return;
  if (installEvent) {
    $('installBtn').hidden = false;
    $('installBar').hidden = false;
  } else if (isIos) {
    $('installText').dataset.i18n = 'installIos';
    $('installText').textContent = t('installIos');
    $('installBar').hidden = false;
  }
}
showInstallHint();
