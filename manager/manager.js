// Manager page: your dad enters his PIN once and sees everyone's reports with photos.
// He can download them as Excel, print one as a PDF that looks like the paper form,
// and in ⚙ add workers (number, name, PIN), set the photo rule and change his PIN.
const $ = id => document.getElementById(id);

let pin = localStorage.getItem('managerPin') || '';
let reports = [];   // everything loaded for the chosen period
let shown = [];     // after the worker filter and the search
let publicPhotos = true;
let loadSeq = 0;
let lightbox = { list: [], i: 0 };

buildLangSelect($('lang'));
setLang(detectLang());
document.addEventListener('langchange', () => {
  render();
  if (!$('settingsScreen').hidden) renderWorkers(collectWorkers());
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
$('excelBtn').addEventListener('click', downloadExcel);
$('logoutBtn').addEventListener('click', () => logout(''));
$('settingsBtn').addEventListener('click', openSettings);
$('settingsBack').addEventListener('click', closeSettings);
$('addWorker').addEventListener('click', addWorker);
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
function period() {
  const range = $('range').value; // 0 = today, 1 = yesterday, 7 / 30 = last N days, day = one chosen day
  const today = new Date();
  if (range === 'day') { const d = $('day').value || ymd(today); return { from: d, to: d }; }
  const days = Number(range);
  return { from: ymd(addDays(today, days <= 1 ? -days : 1 - days)), to: ymd(days === 1 ? addDays(today, -1) : today) };
}

async function fetchList(p) {
  try {
    return await api(Object.assign({ action: 'list', pin: p }, period()), 60000);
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

const workerLabel = r => [r.workerNo, r.workerName].filter(Boolean).join(' · ');

function apply(res) {
  reports = res.reports || [];
  publicPhotos = res.publicPhotos !== false;
  $('sheetLink').hidden = !res.sheetUrl;
  if (res.sheetUrl) $('sheetLink').href = res.sheetUrl;
  showLiveLinks(res.excelKey);
  const select = $('worker');
  const current = select.value;
  const nums = [...new Set(reports.map(r => r.workerNo))].sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
  select.innerHTML = '';
  select.add(new Option(t('allWorkers'), ''));
  nums.forEach(n => select.add(new Option(workerLabel(reports.find(r => r.workerNo === n)), n)));
  select.value = nums.includes(current) ? current : '';
  render();
}

// ---------- Showing reports ----------
function render() {
  if (!pin) return;
  if ($('worker').options.length) $('worker').options[0].text = t('allWorkers');
  const who = $('worker').value;
  const q = $('search').value.trim().toLowerCase();
  shown = reports.filter(r => (!who || r.workerNo === who) && (!q || searchText(r).includes(q)));
  $('summary').textContent = t('summary', { r: shown.length, w: new Set(shown.map(r => r.workerNo)).size });
  $('excelBtn').disabled = !shown.length;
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
    const details = detailFields(r).filter(([k, v]) => v && k !== 'date')
      .map(([k, v]) => `<div><dt>${esc(t(k))}</dt><dd dir="auto">${esc(v)}</dd></div>`).join('');
    const work = workFields(r).filter(([, v]) => v)
      .map(([k, v]) => `<span class="chip-task" dir="auto">${esc(t(k))}${v === '✓' ? ' ✓' : ': ' + esc(v.replace(/^✓ /, ''))}</span>`).join('');
    html += `
      <article class="card report" data-r="${idx}">
        <div class="head">
          <span class="worker" dir="auto">${esc(workerLabel(r))}</span>
          <span class="muted">${esc(t('sentAt', { t: stampText(r.received) }))}${r.changed ? ` · <span class="changed">${esc(t('changedAt', { t: stampText(r.changed) }))}</span>` : ''}</span>
        </div>
        <dl class="details">${details}</dl>
        ${work ? `<div class="chips">${work}</div>` : ''}
        ${cablesTable(r)}
        ${r.notes ? `<div class="notes" dir="auto">${esc(r.notes)}</div>` : ''}
        ${photosHtml(r, idx)}
        <div class="row end"><button type="button" class="btn small" data-pdf="${idx}">${esc(t('pdf'))}</button></div>
      </article>`;
  });
  $('list').innerHTML = html;
}

function searchText(r) {
  return [workerLabel(r), ...detailFields(r).map(x => x[1]), ...workFields(r).map(x => x[1]), r.notes,
    ...(r.cables || []).flatMap(c => Object.values(c))].join(' ').toLowerCase();
}

function cablesTable(r) {
  if (!r.cables || !r.cables.length) return '';
  return `<div class="table-wrap"><table class="cables">
    <thead><tr><th>#</th>${CABLE_FIELDS.map(([k]) => `<th>${esc(t(k))}</th>`).join('')}</tr></thead>
    <tbody>${r.cables.map((c, i) => `<tr><td>${i + 1}</td>${CABLE_FIELDS.map(([, key]) => `<td dir="auto">${esc(c[key])}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}

function photosHtml(r, idx) {
  const list = photoList(r);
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

// ---------- Photo viewer and PDF button ----------
$('list').addEventListener('click', e => {
  const pdfBtn = e.target.closest('button[data-pdf]');
  if (pdfBtn) return printReport(shown[Number(pdfBtn.dataset.pdf)]);
  const btn = e.target.closest('button[data-r]');
  if (!btn) return;
  lightbox = { list: photoList(shown[Number(btn.dataset.r)]), i: Number(btn.dataset.i) };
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

// ---------- PDF: a page laid out like the paper form, then "Save as PDF" ----------
async function printReport(r) {
  const box = (label, value, wide) => `<div class="pv-box${wide ? ' wide' : ''}"><span>${esc(label)}</span><b dir="auto">${esc(value || '')}</b></div>`;
  const tick = (label, on, detailLabel, detail) =>
    `<div class="pv-tick"><span class="pv-mark">${on ? '✔' : ''}</span>${esc(label)}${detailLabel ? ` <em>${esc(detailLabel)}:</em> <b dir="auto">${esc(detail || '')}</b>` : ''}</div>`;
  const cables = r.cables && r.cables.length ? r.cables : [];
  const photos = photoList(r);
  $('printView').innerHTML = `
    <div class="pv-head">
      <img src="../icons/company-logo.png" alt="">
      <div><h1>${esc(t('formTitle'))}</h1><p>${esc(workerLabel(r))}</p></div>
    </div>
    <div class="pv-grid">
      ${box(t('date'), dmy(r.date))}${box(t('team'), r.team, true)}${box(t('section'), r.section)}
      ${box(t('project'), r.project, true)}${box(t('pit'), r.pit)}${box(t('cut'), cutText(r))}
      ${box(t('planned'), yesNo(r.planned))}${box(t('nightWork'), r.night ? t('yes') : t('no'))}${box(t('hours'), hoursText(r))}
    </div>
    <h2>${esc(t('secWork'))}</h2>
    <div class="pv-ticks">
      ${tick(t('closure'), r.closure, t('model'), r.closureModel)}
      ${tick(t('panel'), r.panel, t('model'), r.panelModel)}
      ${tick(t('cablesAdded'), r.cablesAdded, t('quantity'), r.cablesQty)}
      ${tick(t('equipment'), !!r.equipment, '', '')}${r.equipment ? `<div class="pv-sub">${esc(r.equipment)}</div>` : ''}
      ${tick(t('splices'), !!r.splices, t('quantity'), r.splices)}
      ${tick(t('opened'), r.opened)}
      ${tick(t('omission'), r.omission === 'yes', '', '')}<div class="pv-sub">${esc(yesNo(r.omission))}</div>
    </div>
    ${cables.length ? `<h2>${esc(t('secCables'))}</h2>
    <table class="pv-table"><thead><tr><th>#</th>${CABLE_FIELDS.map(([k]) => `<th>${esc(t(k))}</th>`).join('')}</tr></thead>
      <tbody>${cables.map((c, i) => `<tr><td>${i + 1}</td>${CABLE_FIELDS.map(([, k]) => `<td dir="auto">${esc(c[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
    <h2>${esc(t('notes'))}</h2>
    <div class="pv-notes" dir="auto">${esc(r.notes || '')}</div>
    <p class="pv-foot">${esc(t('sentAt', { t: stampText(r.received) }))}${r.changed ? ' · ' + esc(t('changedAt', { t: stampText(r.changed) })) : ''}</p>
    ${photos.length ? `<div class="pv-photos">${photos.map(p => `<img src="${esc(r.photoUrls ? p.full : driveImage(p.id, 1000))}" alt="">`).join('')}</div>` : ''}`;
  $('printView').hidden = false;
  document.body.classList.add('printing');
  // Wait (at most 10 seconds) for the logo and photos to load, so they're in the PDF.
  await Promise.all([...$('printView').querySelectorAll('img')].map(img => img.complete ? null :
    new Promise(done => { img.onload = img.onerror = done; setTimeout(done, 10000); })));
  const oldTitle = document.title;
  document.title = [r.date, r.project, r.pit, r.workerNo].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]/g, '-');
  window.print();
  setTimeout(() => { // after the print dialog closes
    document.title = oldTitle;
    document.body.classList.remove('printing');
    $('printView').hidden = true;
    $('printView').innerHTML = '';
  }, 500);
}

// ---------- Excel: the reports on screen, plus a tab with every cable ----------
function downloadExcel() {
  if (!shown.length) return;
  const head = [t('date'), t('workerNo'), t('workerName'), ...detailFields({}).slice(1).map(([k]) => t(k)),
    ...workFields({}).map(([k]) => t(k)), t('secCables'), t('notes'), t('photos'), t('sent'), t('changed')];
  const num = v => (/^\d+(\.\d+)?$/.test(String(v || '').trim()) ? Number(v) : v || '');
  const rows = shown.slice().reverse().map(r => [
    dmy(r.date), r.workerNo, r.workerName, ...detailFields(r).slice(1).map(([, v]) => v),
    ...workFields(r).map(([k, v]) => (k === 'splices' ? num(v) : v)),
    (r.cables || []).length || '', r.notes,
    (r.photoIds || []).length ? (r.folderId
      ? { link: 'https://drive.google.com/drive/folders/' + r.folderId, text: '📷 ' + r.photoIds.length }
      : r.photoIds.length) : '',
    stampText(r.received), stampText(r.changed)
  ]);
  const cableHead = [t('date'), t('workerNo'), t('project'), t('pit'), '#', ...CABLE_FIELDS.map(([k]) => t(k))];
  const cableRows = [];
  shown.slice().reverse().forEach(r => (r.cables || []).forEach((c, i) => cableRows.push([
    dmy(r.date), r.workerNo, r.project, r.pit, i + 1, c.dir, c.type, c.no, num(c.meters), num(c.otdr)])));
  const rtl = LANG === 'he';
  const blob = makeXlsx([
    { name: t('managerTitle'), rows: [head].concat(rows), rtl,
      widths: [11, 8, 16, 22, 22, 10, 16, 9, 9, 10, 12, 16, 16, 12, 22, 10, 12, 9, 8, 30, 10, 13, 13] },
    { name: t('secCables'), rows: [cableHead].concat(cableRows), rtl, widths: [11, 8, 22, 16, 5, 14, 14, 12, 10, 10] }
  ]);
  const p = period();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `work-reports ${p.from}${p.to !== p.from ? ' – ' + p.to : ''}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// ---------- Settings (⚙) ----------
async function openSettings() {
  $('feed').hidden = true;
  $('settingsScreen').hidden = false;
  $('settingsError').hidden = true;
  $('workerEditor').innerHTML = `<p class="muted">${esc(t('loading'))}</p>`;
  $('newPinInput').value = '';
  $('saveSettings').disabled = $('addWorker').disabled = true;
  window.scrollTo(0, 0);
  let res;
  try {
    res = await api({ action: 'adminGet', pin }, 30000);
  } catch (err) {
    res = { ok: false, error: 'network' };
  }
  if ($('settingsScreen').hidden) return; // went back meanwhile
  if (res.ok) {
    renderWorkers(res.workers || []);
    $('rulePhoto').checked = !res.settings || res.settings.requirePhoto !== false;
    $('saveSettings').disabled = $('addWorker').disabled = false;
  } else if (res.error === 'bad_pin' || res.error === 'locked') {
    logout(t(res.error === 'locked' ? 'codeLocked' : 'wrongPin'));
  } else {
    $('workerEditor').innerHTML = '';
    showSettingsError(t('loadFailed'));
  }
}

function closeSettings() {
  $('settingsScreen').hidden = true;
  $('feed').hidden = false;
  render();
}

// ---------- Live Excel link (Excel on a computer: Data → From Web) ----------
function showLiveLinks(key) {
  $('liveBtn').hidden = DEMO || !key;
  if (!key) return;
  const base = CONFIG.API_URL + '?key=' + encodeURIComponent(key);
  $('liveReports').value = base;
  $('liveCables').value = base + '&tab=cables';
}

$('liveBtn').addEventListener('click', () => $('liveCard').showModal());
$('liveClose').addEventListener('click', () => $('liveCard').close());
$('liveCard').addEventListener('click', async e => {
  const btn = e.target.closest('button[data-copy]');
  if (!btn) return;
  const input = $(btn.dataset.copy);
  try {
    await navigator.clipboard.writeText(input.value);
  } catch (err) {
    input.select();
    document.execCommand('copy');
  }
  toast(t('copied'));
});

$('newLinkBtn').addEventListener('click', async () => {
  if (!confirm(t('confirmNewLink'))) return;
  let res;
  try {
    res = await api({ action: 'adminSave', pin, newExcelKey: true, settings: { requirePhoto: $('rulePhoto').checked } }, 30000);
  } catch (err) {
    res = { ok: false, error: 'network' };
  }
  if (res.ok) {
    showLiveLinks(res.excelKey);
    toast(t('settingsSaved'));
  } else if (res.error === 'bad_pin' || res.error === 'locked') {
    logout(t(res.error === 'locked' ? 'codeLocked' : 'wrongPin'));
  } else {
    toast(t('saveFailed'));
  }
});

// One row per worker: number, name, PIN.
function renderWorkers(workers) {
  $('workerEditor').innerHTML = workers.length ? `
    <div class="worker-row worker-head"><span>${esc(t('workerNo'))}</span><span>${esc(t('name'))}</span><span>${esc(t('pin'))}</span><span></span></div>` +
    workers.map(w => `
    <div class="worker-row">
      <input data-k="num" inputmode="numeric" maxlength="6" value="${esc(w.num)}" aria-label="${esc(t('workerNo'))}">
      <input data-k="name" dir="auto" maxlength="80" value="${esc(w.name)}" aria-label="${esc(t('name'))}">
      <input data-k="pin" inputmode="numeric" maxlength="8" value="${esc(w.pin)}" aria-label="${esc(t('pin'))}">
      <button type="button" class="btn small danger" aria-label="${esc(t('removeWorker'))}" title="${esc(t('removeWorker'))}">✕</button>
    </div>`).join('') : '';
}

function collectWorkers() {
  return [...$('workerEditor').querySelectorAll('.worker-row:not(.worker-head)')].map(row => {
    const w = {};
    row.querySelectorAll('input').forEach(input => { w[input.dataset.k] = input.value.trim(); });
    return w;
  });
}

$('workerEditor').addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const rows = [...$('workerEditor').querySelectorAll('.worker-row:not(.worker-head)')];
  const workers = collectWorkers();
  workers.splice(rows.indexOf(btn.closest('.worker-row')), 1);
  renderWorkers(workers);
});

// The next free number (010, 011, ...) and a random 4-digit PIN.
function addWorker() {
  const workers = collectWorkers();
  const next = Math.max(9, ...workers.map(w => Number(w.num)).filter(n => !isNaN(n))) + 1;
  const random = new Uint32Array(1);
  crypto.getRandomValues(random);
  workers.push({ num: String(next).padStart(3, '0'), name: '', pin: String(1000 + random[0] % 9000) });
  renderWorkers(workers);
  $('workerEditor').querySelector('.worker-row:last-child [data-k="name"]').focus();
}

async function saveSettings() {
  const workers = collectWorkers().filter(w => w.num || w.name || w.pin); // empty rows are dropped
  const newPin = $('newPinInput').value.trim();
  if (newPin && newPin.length < 4) return showSettingsError(t('codeLength'));
  const seen = {};
  for (const w of workers) {
    if (!/^\d{1,6}$/.test(w.num)) return showSettingsError(t('workerNumErr', { num: w.num || '?' }));
    if (!/^\d{4,8}$/.test(w.pin)) return showSettingsError(t('workerPinErr', { num: w.num }));
    if (seen[Number(w.num)]) return showSettingsError(t('workerDupErr', { num: w.num }));
    seen[Number(w.num)] = true;
  }
  $('settingsError').hidden = true;
  $('saveSettings').disabled = true;
  $('saveSettings').textContent = t('loading');
  let res;
  try {
    res = await api({ action: 'adminSave', pin, newPin, workers, settings: { requirePhoto: $('rulePhoto').checked } }, 30000);
  } catch (err) {
    res = { ok: false, error: 'network' };
  }
  $('saveSettings').disabled = false;
  $('saveSettings').textContent = t('saveSettings');
  if (res.ok) {
    if (newPin) {
      pin = newPin;
      localStorage.setItem('managerPin', pin);
    }
    toast(t('settingsSaved'));
    closeSettings();
    return;
  }
  if (res.error === 'bad_pin' || res.error === 'locked') return logout(t(res.error === 'locked' ? 'codeLocked' : 'wrongPin'));
  const messages = { code_length: 'codeLength', worker_num: 'workerNumErr', worker_pin: 'workerPinErr', worker_dup: 'workerDupErr' };
  showSettingsError(t(messages[res.error] || 'saveFailed', { num: res.num || '?' }));
}

function showSettingsError(message) {
  $('settingsError').textContent = message;
  $('settingsError').hidden = false;
  $('settingsError').scrollIntoView({ block: 'center', behavior: 'smooth' });
}
