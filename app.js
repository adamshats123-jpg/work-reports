// Worker app: logging in, the report form (like the paper form), photos, sending,
// and the worker's own reports (change / delete).
// Every report is saved on the phone first (the "outbox") and removed only once the
// backend confirms it, so nothing is lost when there's no signal.
const $ = id => document.getElementById(id);
const readJson = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; } };

let profile = readJson('profile', null);      // { num, pin, name }
let loginProblem = localStorage.getItem('loginProblem') === '1';
let settings = readJson('settings', DEFAULT_SETTINGS); // the report rules, set by the manager
let mine = readJson('mine', []);              // my sent reports, as the backend last sent them
let mineMore = false;
let mineLimit = 30;
let lastMine = 0;
let photos = [];       // new photos in the form: [{ type, dataUrl }]
let kept = [];         // when changing a sent report: its photos that stay [{ id, thumb }]
let editing = null;    // the report being changed, or null for a new one
let outbox = [];       // reports waiting to be sent
let sendingId = null;
let queueRun = null;
let queueAgain = false;
let installEvent = null;

const FIELDS = ['date', 'team', 'project', 'section', 'pit', 'cutNum', 'hoursFrom', 'hoursTo', 'closureModel',
  'panelModel', 'cablesQty', 'equipment', 'splices', 'notes'];
const CHECKS = ['night', 'closure', 'panel', 'cablesAdded', 'opened'];
const RADIOS = ['cutDir', 'planned', 'omission'];

// ---------- Start ----------
buildLangSwitch($('welcomeLangs'));
buildLangSwitch($('settingsLangs'));
setLang(detectLang());
document.addEventListener('langchange', () => {
  renumberCables(); renderHistory(); renderBanners(); renderPhotos(); renderEditBar(); renderRules();
});
$('demoBanner').hidden = !DEMO;
registerServiceWorker('sw.js');
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
resetForm();
showScreen();
loadOutbox().then(sendQueue);
loadMine(true);
window.addEventListener('online', () => { sendQueue(); loadMine(true); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { sendQueue(); loadMine(); }
});
setInterval(sendQueue, 60000);
document.addEventListener('input', e => e.target.classList && e.target.classList.remove('invalid'));
document.addEventListener('change', e => {
  if (e.target.name === 'planned') $('plannedField').classList.remove('invalid');
});

function showScreen() {
  const ready = !!(profile && profile.num && !loginProblem);
  $('welcome').hidden = ready;
  $('main').hidden = !ready;
  $('profileBtn').hidden = !ready;
  if (!ready && profile && profile.num) $('wNum').value = profile.num;
  if (ready) {
    $('profileName').textContent = profile.num + (profile.name ? ' · ' + profile.name : '');
    renderProjects();
    renderHistory();
    renderBanners();
    renderRules();
  }
}

// ---------- Logging in (worker number + personal PIN) ----------
$('welcomeForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!requireFields([$('wNum'), $('wPin')])) return;
  const num = $('wNum').value.trim();
  const pin = $('wPin').value.trim();
  const btn = $('welcomeBtn');
  $('welcomeError').hidden = true;
  btn.disabled = true;
  btn.textContent = t('checking');
  let res;
  try {
    res = await api({ action: 'login', worker: num, pin }, 30000);
  } catch (err) {
    res = { ok: false, error: 'network' };
  }
  btn.disabled = false;
  btn.textContent = t('start');
  if (!res.ok) {
    const msg = { bad_login: 'badLogin', locked: 'codeLocked', network: 'needInternet' }[res.error] || 'loadFailed';
    $('welcomeError').textContent = t(msg);
    $('welcomeError').hidden = false;
    return;
  }
  const sameWorker = profile && sameNum(profile.num, res.worker.num);
  profile = { num: res.worker.num, pin, name: res.worker.name };
  localStorage.setItem('profile', JSON.stringify(profile));
  loginProblem = false;
  localStorage.removeItem('loginProblem');
  if (!sameWorker) { mine = []; localStorage.removeItem('mine'); cancelEdit(); }
  applySettings(res.settings);
  $('wPin').value = '';
  showScreen();
  sendQueue();
  loadMine(true);
});

$('profileBtn').addEventListener('click', () => {
  $('settingsWho').textContent = profile.num + (profile.name ? ' · ' + profile.name : '');
  $('settings').showModal();
});
$('settingsClose').addEventListener('click', () => $('settings').close());
$('loginBanner').addEventListener('click', () => { loginProblem = true; showScreen(); });
$('logoutBtn').addEventListener('click', () => {
  if (!confirm(t('confirmLogout'))) return;
  $('settings').close();
  profile = { num: profile.num }; // keeps the number filled in for next time
  localStorage.setItem('profile', JSON.stringify(profile));
  mine = [];
  localStorage.removeItem('mine');
  cancelEdit();
  showScreen();
});

function setLoginProblem() {
  loginProblem = true;
  localStorage.setItem('loginProblem', '1');
  renderBanners();
}

function requireFields(inputs) {
  const empty = inputs.filter(el => !el.value.trim());
  inputs.forEach(el => el.classList.toggle('invalid', empty.includes(el)));
  if (!empty.length) return true;
  empty[0].focus();
  toast(t('fillField'));
  return false;
}

// ---------- The form ----------
function radioValue(name) { return (document.querySelector(`input[name="${name}"]:checked`) || {}).value || ''; }
function setRadio(name, value) { document.querySelectorAll(`input[name="${name}"]`).forEach(r => { r.checked = r.value === value; }); }

// The model / quantity box shows when its box is ticked.
[['closure', 'closureModel'], ['panel', 'panelModel'], ['cablesAdded', 'cablesQty']].forEach(([box, detail]) => {
  $(box).addEventListener('change', () => {
    $(detail).hidden = !$(box).checked;
    if ($(box).checked) $(detail).focus();
  });
});

function readForm() {
  const r = {};
  FIELDS.forEach(f => { r[f] = $(f).value.trim(); });
  CHECKS.forEach(f => { r[f] = $(f).checked; });
  RADIOS.forEach(f => { r[f] = radioValue(f); });
  if (!r.closure) r.closureModel = '';
  if (!r.panel) r.panelModel = '';
  if (!r.cablesAdded) r.cablesQty = '';
  r.cables = [...$('cableList').querySelectorAll('.cable')].map(box => {
    const c = {};
    CABLE_FIELDS.forEach(([, key]) => { c[key] = box.querySelector(`[data-k="${key}"]`).value.trim(); });
    return c;
  }).filter(c => Object.values(c).some(Boolean));
  return r;
}

function fillForm(r) {
  FIELDS.forEach(f => { $(f).value = r[f] || ''; });
  CHECKS.forEach(f => { $(f).checked = !!r[f]; });
  RADIOS.forEach(f => setRadio(f, r[f] || ''));
  $('closureModel').hidden = !r.closure;
  $('panelModel').hidden = !r.panel;
  $('cablesQty').hidden = !r.cablesAdded;
  $('cableList').innerHTML = '';
  (r.cables && r.cables.length ? r.cables : [{}]).forEach(addCable);
  document.querySelectorAll('#reportForm .invalid').forEach(el => el.classList.remove('invalid'));
}

// An empty form. Date, team, project and section stay from the last report.
function resetForm() {
  const carry = readJson('carry', {});
  fillForm({ date: ymd(new Date()), team: carry.team, project: carry.project, section: carry.section });
  photos = [];
  kept = [];
  renderPhotos();
}

// ---------- Cables (as many as needed) ----------
$('addCable').addEventListener('click', () => {
  addCable({});
  $('cableList').lastElementChild.querySelector('input').focus();
});

function addCable(c) {
  const box = document.createElement('div');
  box.className = 'cable';
  box.innerHTML = `
    <div class="cable-head"><strong class="cable-title"></strong>
      <button type="button" class="btn small danger" data-i18n-aria="removeCable">✕</button></div>
    <div class="cable-grid">
      ${CABLE_FIELDS.map(([label, key]) => `
        <label class="mini"><small data-i18n="${label}">${esc(t(label))}</small>
          <input data-k="${key}" dir="auto" maxlength="60" autocomplete="off"
            ${['meters', 'otdr'].includes(key) ? 'inputmode="decimal"' : ''} value="${esc(c[key] || '')}"></label>`).join('')}
    </div>`;
  const remove = box.querySelector('button');
  remove.setAttribute('aria-label', t('removeCable'));
  remove.addEventListener('click', () => {
    box.remove();
    if (!$('cableList').children.length) addCable({});
    renumberCables();
  });
  $('cableList').appendChild(box);
  renumberCables();
}

function renumberCables() {
  [...$('cableList').children].forEach((box, i) => {
    box.querySelector('.cable-title').textContent = t('cableN', { n: i + 1 });
  });
}

// ---------- Photos ----------
$('cameraInput').addEventListener('change', onPhotosPicked);
$('galleryInput').addEventListener('change', onPhotosPicked);

async function onPhotosPicked(e) {
  const files = Array.from(e.target.files || []);
  e.target.value = ''; // lets the same photo be picked again
  if (!files.length) return;
  const room = Math.max(CONFIG.MAX_PHOTOS - photos.length - kept.length, 0);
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
  const all = kept.map((p, i) => ({ src: p.thumb, drop: () => kept.splice(i, 1) }))
    .concat(photos.map((p, i) => ({ src: p.dataUrl, drop: () => photos.splice(i, 1) })));
  all.forEach(p => {
    const box = document.createElement('div');
    box.className = 'thumb';
    const img = document.createElement('img');
    img.src = p.src;
    img.alt = '';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove';
    remove.textContent = '✕';
    remove.setAttribute('aria-label', t('removePhoto'));
    remove.addEventListener('click', () => { p.drop(); renderPhotos(); });
    box.append(img, remove);
    grid.appendChild(box);
  });
}

function renderRules() {
  $('photosLabel').classList.toggle('req', settings.requirePhoto !== false);
}

// ---------- Sending a report (new or changed) ----------
$('reportForm').addEventListener('submit', async e => {
  e.preventDefault();
  if ($('sendBtn').disabled) return;
  if (!requireFields([$('date'), $('team'), $('project'), $('pit')])) return;
  const fields = readForm();
  if (!fields.planned) {
    $('plannedField').classList.add('invalid');
    $('plannedField').scrollIntoView({ block: 'center', behavior: 'smooth' });
    toast(t('fillField'));
    return;
  }
  if (settings.requirePhoto !== false && !photos.length && !kept.length) {
    $('photoField').scrollIntoView({ block: 'center', behavior: 'smooth' });
    toast(t('needPhoto'));
    return;
  }
  const report = Object.assign(fields, {
    id: editing ? editing.id : uid(),
    sub: uid(),                                   // tells a retry apart from a new change
    edit: editing ? editing.edit : false,         // true = changes a report that was already sent
    by: profile.num,
    createdAt: editing ? editing.createdAt : new Date().toISOString(),
    keepPhotoIds: kept.map(p => p.id),
    keptThumbs: kept.map(p => p.thumb),
    photos: photos.map(p => ({ type: p.type, data: p.dataUrl.slice(p.dataUrl.indexOf(',') + 1) }))
  });
  try {
    await db.put('outbox', report);
  } catch (err) {
    toast(t('photoError'));
    return;
  }
  outbox = outbox.filter(x => x.id !== report.id).concat(report);
  localStorage.setItem('carry', JSON.stringify({ team: report.team, project: report.project, section: report.section }));
  rememberProject(report.project);
  editing = null;
  renderEditBar();
  resetForm();
  renderHistory();
  renderBanners();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  await sendQueue();
  showSent(t(!outbox.includes(report) ? 'reportSent' : 'reportSaved'));
});

function showSent(text) {
  $('sentText').textContent = text;
  const overlay = $('sentOverlay');
  overlay.hidden = false;
  overlay.classList.remove('play');
  void overlay.offsetWidth; // restarts the animation
  overlay.classList.add('play');
  clearTimeout(showSent.timer);
  showSent.timer = setTimeout(() => { overlay.hidden = true; }, 2200);
}
$('sentOverlay').addEventListener('click', () => { $('sentOverlay').hidden = true; });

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
  if (!profile || !profile.pin || loginProblem) return;
  const items = outbox.filter(r => sameNum(r.by, profile.num)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  let sentAny = false;
  for (const r of items) {
    sendingId = r.id;
    renderHistory();
    let res;
    try {
      const body = Object.assign({}, r);
      delete body.keptThumbs; delete body.status; delete body.by;
      res = await api({ action: 'submit', worker: profile.num, pin: profile.pin, report: body });
    } catch (err) { // no internet: stop here and try again later
      r.status = 'waiting';
      break;
    } finally {
      sendingId = null;
    }
    if (res.ok || res.error === 'gone' || res.error === 'not_yours') {
      await db.del('outbox', r.id);
      outbox = outbox.filter(x => x !== r);
      if (res.ok) sentAny = true;
      else toast(t('gone'));
      continue;
    }
    if (res.error === 'bad_login') {
      setLoginProblem();
      r.status = 'waiting';
      break;
    }
    console.warn('Report not accepted yet', res);
    r.status = 'error'; // keep it and try again later
    if (res.error === 'locked') break;
  }
  renderHistory();
  renderBanners();
  if (sentAny) loadMine(true);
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

// ---------- My reports (from the backend) ----------
async function loadMine(force) {
  if (!profile || !profile.pin || loginProblem || (!force && Date.now() - lastMine < 2 * 60000)) return;
  lastMine = Date.now();
  let res;
  try {
    res = await api({ action: 'mine', worker: profile.num, pin: profile.pin, limit: mineLimit }, 30000);
  } catch (err) {
    return; // no internet: keep showing the saved copy
  }
  if (res.ok) {
    mine = res.reports || [];
    mineMore = !!res.more;
    try { localStorage.setItem('mine', JSON.stringify(mine)); } catch (err) { /* full: fine */ }
    if (res.worker && res.worker.name !== profile.name) {
      profile.name = res.worker.name;
      localStorage.setItem('profile', JSON.stringify(profile));
      $('profileName').textContent = profile.num + (profile.name ? ' · ' + profile.name : '');
    }
    applySettings(res.settings);
    renderHistory();
  } else if (res.error === 'bad_login') {
    setLoginProblem();
  }
}

$('moreBtn').addEventListener('click', () => {
  mineLimit += 30;
  loadMine(true);
});

function applySettings(s) {
  if (!s) return;
  settings = s;
  localStorage.setItem('settings', JSON.stringify(s));
  renderRules();
}

// Newest first. The backend's "received" is local time; a waiting report has only createdAt (UTC).
function sortKey(r) {
  if (r.received) return r.date + r.received;
  const d = new Date(r.createdAt);
  return r.date + (isNaN(d) ? '' : ymd(d) + 'T' + hm(d));
}

function renderHistory() {
  const list = $('history');
  if (!profile || !profile.num) return;
  const labels = { sent: 'statusSent', waiting: 'statusWaiting', sending: 'statusSending', error: 'statusError' };
  const waiting = outbox.filter(r => sameNum(r.by, profile.num));
  const items = waiting.map(r => Object.assign({}, r, {
    status: r.id === sendingId ? 'sending' : (r.status || 'waiting'), local: true,
    photoCount: r.photos.length + (r.keepPhotoIds || []).length
  })).concat(mine.filter(r => !waiting.some(w => w.id === r.id))
    .map(r => Object.assign({}, r, { status: 'sent', photoCount: (r.photoIds || []).length })))
    .sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
  $('moreBtn').hidden = !mineMore;
  if (!items.length) {
    list.innerHTML = `<li class="muted">${esc(t('noReports'))}</li>`;
    return;
  }
  list.innerHTML = items.map(r => {
    const work = workFields(r).filter(([k, v]) => v && (k !== 'omission' || r.omission === 'yes')).map(([k]) => t(k));
    return `
    <li data-id="${esc(r.id)}">
      <div class="top">
        <span>${esc(niceDate(r.date))}${r.photoCount ? ' · 📷 ' + r.photoCount : ''}${r.changed ? ` · <span class="changed">✎ ${esc(t('changedMark'))}</span>` : ''}</span>
        <span class="badge ${r.status}">${esc(t(labels[r.status]))}</span>
      </div>
      <div class="site" dir="auto">${esc([r.project, r.pit].filter(Boolean).join(' · '))}</div>
      <div class="text" dir="auto">${esc([work.length ? '✓ ' + work.join(', ') : '', r.notes].filter(Boolean).join(' · '))}</div>
      ${r.status === 'sending' ? '' : `<div class="row end actions">
        <button type="button" class="btn small" data-act="edit">✎ ${esc(t('edit'))}</button>
        <button type="button" class="btn small danger" data-act="del">🗑 ${esc(t('del'))}</button></div>`}
    </li>`;
  }).join('');
}

$('history').addEventListener('click', async e => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const id = btn.closest('li').dataset.id;
  const local = outbox.find(r => r.id === id);
  const sent = mine.find(r => r.id === id);
  if (btn.dataset.act === 'edit') return startEdit(local, sent);
  if (!confirm(t('confirmDelete'))) return;
  if (sent || (local && local.edit)) { // it's on the backend: delete it there
    let res;
    try {
      res = await api({ action: 'remove', worker: profile.num, pin: profile.pin, id }, 30000);
    } catch (err) {
      return toast(t('needInternet'));
    }
    if (!res.ok) {
      if (res.error === 'bad_login') setLoginProblem();
      return toast(t(res.error === 'bad_login' ? 'loginBanner' : 'saveFailed'));
    }
    mine = mine.filter(r => r.id !== id);
    localStorage.setItem('mine', JSON.stringify(mine));
  }
  if (local) {
    await db.del('outbox', id);
    outbox = outbox.filter(r => r.id !== id);
  }
  if (editing && editing.id === id) cancelEdit();
  renderHistory();
  renderBanners();
  toast(t('deleted'));
});

// ---------- Changing a report ----------
function startEdit(local, sent) {
  const r = local || sent;
  if (!r) return;
  editing = { id: r.id, edit: local ? local.edit : true, createdAt: r.createdAt || new Date().toISOString(), date: r.date };
  fillForm(r);
  if (local) {
    photos = local.photos.map(p => ({ type: p.type, dataUrl: 'data:' + p.type + ';base64,' + p.data }));
    kept = (local.keepPhotoIds || []).map((id, i) => ({ id, thumb: (local.keptThumbs || [])[i] || driveImage(id, 400) }));
  } else {
    photos = [];
    kept = photoList(sent).map(p => ({ id: p.id, thumb: p.thumb }));
  }
  renderPhotos();
  renderEditBar();
  $('reportForm').scrollIntoView({ behavior: 'smooth' });
}

function cancelEdit() {
  if (!editing) return;
  editing = null;
  renderEditBar();
  resetForm();
}
$('cancelEdit').addEventListener('click', cancelEdit);

function renderEditBar() {
  $('cancelEdit').hidden = !editing;
  $('reportForm').classList.toggle('editing', !!editing);
  $('formTitle').textContent = editing ? '✎ ' + t('editingReport', { date: dmy(editing.date) }) : t('newReport');
  $('sendBtn').textContent = t(editing ? 'saveChanges' : 'send');
}

function renderBanners() {
  $('loginBanner').hidden = !loginProblem;
  const mineWaiting = profile ? outbox.filter(r => sameNum(r.by, profile.num)).length : 0;
  $('waitingBanner').hidden = !mineWaiting || loginProblem;
  $('waitingText').textContent = t('waitingBanner', { n: mineWaiting });
}

function rememberProject(p) {
  if (!p) return;
  const list = readJson('projects', []).filter(x => x !== p);
  list.unshift(p);
  localStorage.setItem('projects', JSON.stringify(list.slice(0, 15)));
  renderProjects();
}

function renderProjects() {
  $('projectList').innerHTML = readJson('projects', []).map(s => `<option value="${esc(s)}"></option>`).join('');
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
