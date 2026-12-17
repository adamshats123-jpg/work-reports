// Manager page: your dad enters his PIN once and sees everyone's reports with photos.
// The ⚙ button opens his settings: the task checklist, the report rules and the codes.
const $ = id => document.getElementById(id);

let pin = localStorage.getItem('managerPin') || '';
let reports = [];                // everything loaded for the chosen period
let shown = [];                  // after the worker filter and the search
let settings = DEFAULT_SETTINGS; // the checklist and rules as saved on the backend
let publicPhotos = true;
let loadSeq = 0;
let lightbox = { list: [], i: 0 };

buildLangSelect($('lang'));
setLang(detectLang());
document.addEventListener('langchange', () => {
  render();
  if (!$('settingsScreen').hidden) renderEditor(collectTasks());
});
$('demoBanner').hidden = !DEMO;
registerServiceWorker('../sw.js');
$('range').addEventListener('change', () => {
  $('day').hidden = $('range').value !== 'day';
  if (!$('day').value) $('day').value = ymd(new Date());
  load();
});
$('day').addEventListener('change', load);
$('worker').addEventListener('change', render);
$('search').addEventListener('input', render);
$('refreshBtn').addEventListener('click', load);
$('logoutBtn').addEventListener('click', () => logout(''));
$('settingsBtn').addEventListener('click', openSettings);
$('settingsBack').addEventListener('click', closeSettings);
$('addTask').addEventListener('click', addTask);
$('saveSettings').addEventListener('click', saveSettings);
$('pin').addEventListener('input', () => $('pin').classList.remove('invalid'));
showScreen(true);

function showScreen(loadNow) {
  $('login').hidden = !!pin;
  $('feed').hidden = !pin;
  $('settingsScreen').hidden = true;
  $('logoutBtn').hidden = !pin;
  $('settingsBtn').hidden = !pin;
  if (pin && loadNow) load();
}

function logout(message) {
  pin = '';
  localStorage.removeItem('managerPin');
  reports = [];
  showScreen(false);
  $('loginError').textContent = message;
  $('loginError').hidden = !message;
}

// ---------- Logging in ----------
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const value = $('pin').value.trim();
  if (!value) {
    $('pin').classList.add('invalid');
    $('pin').focus();
    return;
  }
  $('loginError').hidden = true;
  $('loginBtn').disabled = true;
  $('loginBtn').textContent = t('loading');
  const res = await fetchList(value);
  $('loginBtn').disabled = false;
  $('loginBtn').textContent = t('login');
  if (res.ok) {
    pin = value;
    localStorage.setItem('managerPin', pin);
    $('pin').value = '';
    showScreen(false);
    apply(res);
  } else {
    $('loginError').textContent = t(res.error === 'bad_pin' ? 'wrongPin' : res.error === 'locked' ? 'codeLocked' : 'loadFailed');
    $('loginError').hidden = false;
  }
});

// ---------- Loading reports ----------
async function fetchList(p) {
  const range = $('range').value; // 0 = today, 1 = yesterday, 7 / 30 = last N days, day = one chosen day
  const today = new Date();
  let from, to;
  if (range === 'day') {
    from = to = $('day').value || ymd(today);
  } else {
    const days = Number(range);
    from = ymd(addDays(today, days <= 1 ? -days : 1 - days));
    to = ymd(days === 1 ? addDays(today, -1) : today);
  }
  try {
    return await api({ action: 'list', pin: p, from, to }, 60000);
  } catch (err) {
    return { ok: false, error: 'network' };
  }
}

async function load() {
  const seq = ++loadSeq;
  $('list').innerHTML = `<p class="empty">${esc(t('loading'))}</p>`;
  $('summary').textContent = '';
  const res = await fetchList(pin);
  if (seq !== loadSeq) return; // a newer load started meanwhile
  if (res.ok) return apply(res);
  if (res.error === 'bad_pin' || res.error === 'locked') return logout(t(res.error === 'locked' ? 'codeLocked' : 'wrongPin'));
  $('list').innerHTML = `<p class="empty">${esc(t('loadFailed'))}</p>`;
}

function apply(res) {
  reports = res.reports || [];
  if (res.settings) settings = res.settings;
  publicPhotos = res.publicPhotos !== false;
  $('sheetLink').hidden = !res.sheetUrl;
  if (res.sheetUrl) $('sheetLink').href = res.sheetUrl;
  const select = $('worker');
  const current = select.value;
  const names = [...new Set(reports.map(r => r.worker))].sort((a, b) => a.localeCompare(b));
  select.innerHTML = '';
  select.add(new Option(t('allWorkers'), ''));
  names.forEach(n => select.add(new Option(n, n)));
  select.value = names.includes(current) ? current : '';
  render();
}

// ---------- Showing reports ----------
// A ticked task's name: its current name in your language if the task still exists,
// otherwise the name the worker saw when they sent the report.
function taskName(x) {
  const task = (settings.tasks || []).find(s => s.id === x.id);
  return task ? taskLabel(task) : x.label;
}

function render() {
  if (!pin) return;
  if ($('worker').options.length) $('worker').options[0].text = t('allWorkers');
  const who = $('worker').value;
  const q = $('search').value.trim().toLowerCase();
  shown = reports.filter(r => (!who || r.worker === who) &&
    (!q || [r.worker, r.site, r.notes, ...(r.tasks || []).map(taskName)].join(' ').toLowerCase().includes(q)));
  $('summary').textContent = t('summary', { r: shown.length, w: new Set(shown.map(r => r.worker)).size });
  if (!shown.length) {
    $('list').innerHTML = `<p class="empty">${esc(t('noResults'))}</p>`;
    return;
  }
  let html = '';
  let day = '';
  shown.forEach((r, idx) => {
    if (r.date !== day) {
      day = r.date;
      html += `<h2 class="day-title">${esc(niceDate(day))}</h2>`;
    }
    const tasks = (r.tasks || []).map(x => `<span class="chip-task" dir="auto">✓ ${esc(taskName(x))}</span>`).join('');
    html += `
      <article class="card report">
        <div class="head"><span class="worker" dir="auto">${esc(r.worker)}</span><span class="muted">${esc(r.time)}</span></div>
        ${r.site ? `<div class="site">📍 <span dir="auto">${esc(r.site)}</span></div>` : ''}
        ${tasks ? `<div class="chips">${tasks}</div>` : ''}
        ${r.notes ? `<div class="notes" dir="auto">${esc(r.notes)}</div>` : ''}
        ${photosHtml(r, idx)}
      </article>`;
  });
  $('list').innerHTML = html;
}

// Photo previews come straight from Google Drive.
const driveImage = (id, width) => `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${width}`;

function photosOf(r) {
  if (r.photoUrls) return r.photoUrls.map(u => ({ thumb: u, full: u })); // demo mode
  return (r.photoIds || []).map(id => ({ thumb: driveImage(id, 400), full: driveImage(id, 2000) }));
}

function photosHtml(r, idx) {
  const list = photosOf(r);
  if (!list.length) return '';
  const link = r.folderId
    ? `<p class="drive-link"${publicPhotos ? ' hidden' : ''}><a class="btn small" target="_blank" rel="noopener"
         href="https://drive.google.com/drive/folders/${encodeURIComponent(r.folderId)}">${esc(t('photosInDrive', { n: list.length }))}</a></p>`
    : '';
  if (!publicPhotos && !r.photoUrls) return link;
  const thumbs = list.map((p, i) =>
    `<button type="button" data-r="${idx}" data-i="${i}"><img src="${esc(p.thumb)}" alt="" loading="lazy"></button>`).join('');
  return `<div class="photos">${thumbs}</div>${link}`;
}

// If Drive won't show a preview, swap the photos for a link to the Drive folder.
$('list').addEventListener('error', e => {
  if (e.target.tagName !== 'IMG') return;
  const card = e.target.closest('.report');
  const link = card && card.querySelector('.drive-link');
  if (link) {
    link.hidden = false;
    card.querySelector('.photos').hidden = true;
  }
}, true);

// ---------- Full-screen photo viewer ----------
$('list').addEventListener('click', e => {
  const btn = e.target.closest('button[data-r]');
  if (!btn) return;
  lightbox = { list: photosOf(shown[Number(btn.dataset.r)]), i: Number(btn.dataset.i) };
  showPhoto();
  $('lightbox').hidden = false;
});

function showPhoto() {
  $('lbImg').src = lightbox.list[lightbox.i].full;
  $('lbPrev').hidden = $('lbNext').hidden = lightbox.list.length < 2;
}
function stepPhoto(d) {
  lightbox.i = (lightbox.i + d + lightbox.list.length) % lightbox.list.length;
  showPhoto();
}
function closePhoto() {
  $('lightbox').hidden = true;
  $('lbImg').removeAttribute('src');
}
$('lbClose').addEventListener('click', closePhoto);
$('lbPrev').addEventListener('click', () => stepPhoto(-1));
$('lbNext').addEventListener('click', () => stepPhoto(1));
$('lightbox').addEventListener('click', e => { if (e.target.id === 'lightbox') closePhoto(); });
document.addEventListener('keydown', e => {
  if ($('lightbox').hidden) return;
  if (e.key === 'Escape') closePhoto();
  if (e.key === 'ArrowLeft') stepPhoto(-1);
  if (e.key === 'ArrowRight') stepPhoto(1);
});

// ---------- Settings (⚙) ----------
async function openSettings() {
  $('feed').hidden = true;
  $('settingsScreen').hidden = false;
  $('settingsError').hidden = true;
  $('taskEditor').innerHTML = `<p class="muted">${esc(t('loading'))}</p>`;
  $('teamCodeInput').value = '';
  $('newPinInput').value = '';
  $('saveSettings').disabled = $('addTask').disabled = true;
  window.scrollTo(0, 0);
  let res;
  try {
    res = await api({ action: 'adminGet', pin }, 30000);
  } catch (err) {
    res = { ok: false, error: 'network' };
  }
  if ($('settingsScreen').hidden) return; // went back meanwhile
  if (res.ok) {
    settings = res.settings;
    renderEditor(settings.tasks || []);
    $('ruleSite').checked = settings.requireSite !== false;
    $('rulePhoto').checked = settings.requirePhoto === true;
    $('teamCodeInput').value = res.teamCode || '';
    $('saveSettings').disabled = $('addTask').disabled = false;
  } else if (res.error === 'bad_pin' || res.error === 'locked') {
    logout(t(res.error === 'locked' ? 'codeLocked' : 'wrongPin'));
  } else {
    $('taskEditor').innerHTML = '';
    showSettingsError(t('loadFailed'));
  }
}

function closeSettings() {
  $('settingsScreen').hidden = true;
  $('feed').hidden = false;
  render();
}

// One box per task, with its name in English, Russian and Hebrew.
function renderEditor(tasks) {
  $('taskEditor').innerHTML = tasks.map((task, i) => `
    <div class="task-edit" data-id="${esc(task.id || '')}">
      ${LANGS.map(([code, name]) => `
        <label><span class="tag">${code.toUpperCase()}</span>
          <input data-lang="${code}" lang="${code}" dir="auto" maxlength="60" value="${esc(task[code] || '')}" placeholder="${esc(name)}"></label>`).join('')}
      <div class="row end">
        <button type="button" class="btn small" data-act="up" aria-label="${esc(t('moveUp'))}" title="${esc(t('moveUp'))}"${i === 0 ? ' disabled' : ''}>↑</button>
        <button type="button" class="btn small" data-act="down" aria-label="${esc(t('moveDown'))}" title="${esc(t('moveDown'))}"${i === tasks.length - 1 ? ' disabled' : ''}>↓</button>
        <button type="button" class="btn small danger" data-act="del" aria-label="${esc(t('deleteTask'))}" title="${esc(t('deleteTask'))}">✕</button>
      </div>
    </div>`).join('');
}

function collectTasks() {
  return [...$('taskEditor').querySelectorAll('.task-edit')].map(row => {
    const task = { id: row.dataset.id };
    row.querySelectorAll('input').forEach(input => { task[input.dataset.lang] = input.value.trim(); });
    return task;
  });
}

$('taskEditor').addEventListener('click', e => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const tasks = collectTasks();
  const i = [...$('taskEditor').children].indexOf(btn.closest('.task-edit'));
  if (btn.dataset.act === 'del') tasks.splice(i, 1);
  if (btn.dataset.act === 'up' && i > 0) tasks.splice(i - 1, 0, tasks.splice(i, 1)[0]);
  if (btn.dataset.act === 'down' && i < tasks.length - 1) tasks.splice(i + 1, 0, tasks.splice(i, 1)[0]);
  renderEditor(tasks);
});

function addTask() {
  const tasks = collectTasks();
  tasks.push({ id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) });
  renderEditor(tasks);
  const inputs = [...$('taskEditor').querySelectorAll('.task-edit:last-child input')];
  (inputs.find(input => input.dataset.lang === LANG) || inputs[0]).focus();
}

async function saveSettings() {
  const tasks = collectTasks().filter(task => task.en || task.ru || task.he); // empty boxes are dropped
  const teamCode = $('teamCodeInput').value.trim();
  const newPin = $('newPinInput').value.trim();
  if (teamCode.length < 4 || (newPin && newPin.length < 4)) return showSettingsError(t('codeLength'));
  if (teamCode.toLowerCase() === (newPin || pin).toLowerCase()) return showSettingsError(t('codesSame'));
  $('settingsError').hidden = true;
  $('saveSettings').disabled = true;
  $('saveSettings').textContent = t('loading');
  let res;
  try {
    res = await api({
      action: 'adminSave', pin, teamCode, newPin,
      settings: { tasks, requireSite: $('ruleSite').checked, requirePhoto: $('rulePhoto').checked }
    }, 30000);
  } catch (err) {
    res = { ok: false, error: 'network' };
  }
  $('saveSettings').disabled = false;
  $('saveSettings').textContent = t('saveSettings');
  if (res.ok) {
    settings = res.settings;
    if (newPin) {
      pin = newPin;
      localStorage.setItem('managerPin', pin);
    }
    toast(t('settingsSaved'));
    closeSettings();
    return;
  }
  if (res.error === 'bad_pin' || res.error === 'locked') return logout(t(res.error === 'locked' ? 'codeLocked' : 'wrongPin'));
  const messages = { code_length: 'codeLength', codes_same: 'codesSame', too_big: 'tooBig' };
  showSettingsError(t(messages[res.error] || 'saveFailed'));
}

function showSettingsError(message) {
  $('settingsError').textContent = message;
  $('settingsError').hidden = false;
  $('settingsError').scrollIntoView({ block: 'center', behavior: 'smooth' });
}
