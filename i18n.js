// All the text in the app, in English, Russian and Hebrew.
// To change a word, change it here. {name} style parts are filled in by the app.
const I18N = {
  en: {
    appName: 'Work Reports',
    language: 'Language',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
    loading: 'Loading…',
    today: 'Today',
    yesterday: 'Yesterday',
    // Worker app
    welcomeTitle: 'Welcome!',
    welcomeText: 'Enter your name once. The app will remember it.',
    yourName: 'Your name',
    teamCode: 'Team code',
    teamCodeHint: 'Your manager gives you this code.',
    start: 'Start',
    checking: 'Checking…',
    wrongCode: 'Wrong team code. Check it with your manager.',
    codeLocked: 'Too many wrong tries. Wait 15 minutes and try again.',
    newReport: 'New report',
    site: 'Job site / address',
    sitePlaceholder: 'Where did you work?',
    notes: 'What did you do?',
    notesPlaceholder: 'Describe the work you did',
    photos: 'Photos',
    takePhoto: 'Take photo',
    fromGallery: 'From gallery',
    photoLimit: 'You can add up to {max} photos.',
    preparingPhotos: 'Preparing photos…',
    photoError: 'Couldn’t open this photo. Try another one.',
    removePhoto: 'Remove photo',
    send: 'Send report',
    fillField: 'Please fill this in',
    reportSent: 'Report sent. Thank you!',
    reportSaved: 'Saved. It will be sent as soon as there is internet.',
    myReports: 'My recent reports',
    noReports: 'No reports yet',
    statusSent: 'Sent',
    statusWaiting: 'Waiting for internet',
    statusSending: 'Sending…',
    statusError: 'Not sent yet, will try again',
    waitingBanner: 'Waiting to send: {n}',
    sendNow: 'Send now',
    codeBanner: 'Reports can’t be sent: the team code is wrong. Tap here to fix it.',
    settings: 'Settings',
    demoBanner: 'Demo mode: reports are only saved on this device.',
    installApp: 'Install the app',
    installIos: 'To install on iPhone: tap Share ⬆ and then “Add to Home Screen”.',
    gotIt: 'Got it',
    // Manager page
    managerTitle: 'Reports',
    managerPin: 'Manager PIN',
    login: 'Open reports',
    wrongPin: 'Wrong PIN',
    last7: 'Last 7 days',
    last30: 'Last 30 days',
    allWorkers: 'All workers',
    refresh: 'Refresh',
    openSheet: 'Open the Google Sheet',
    photosInDrive: '📷 {n} – open in Google Drive',
    noResults: 'No reports for this period',
    loadFailed: 'Couldn’t load the reports. Check the internet and try again.',
    logout: 'Log out',
    summary: 'Reports: {r} · Workers: {w}',
    demoPin: 'Demo mode: any PIN works.',
    prevPhoto: 'Previous photo',
    nextPhoto: 'Next photo',
    // Version 2: task checklist and the manager's settings
    tasksHint: 'Tick everything you did',
    notesExtra: 'Notes (optional)',
    notesExtraPlaceholder: 'Anything else to add?',
    optional: 'optional',
    needTaskOrNotes: 'Tick what you did, or write a few words.',
    needPhoto: 'Please add at least one photo.',
    back: 'Back',
    tasksSettings: 'Task checklist',
    tasksSettingsHint: 'Workers tick these in each report. Fill in at least one language: each worker sees their own language, or else the first one filled in.',
    addTask: '+ Add task',
    moveUp: 'Move up',
    moveDown: 'Move down',
    deleteTask: 'Delete',
    rulesTitle: 'Report rules',
    requireSite: 'Job site is required',
    requirePhoto: 'At least one photo is required',
    codesTitle: 'Codes',
    teamCodeChangeHint: 'Workers type this once. If you change it, every worker will be asked for the new code.',
    newPin: 'New manager PIN',
    newPinHint: 'Leave empty to keep the current PIN.',
    saveSettings: 'Save changes',
    settingsSaved: 'Saved. Workers get the changes the next time they open the app.',
    saveFailed: 'Couldn’t save. Check the internet and try again.',
    codeLength: 'Codes must be 4 to 40 characters long.',
    codesSame: 'The team code and the manager PIN must be different.',
    tooBig: 'Too many tasks, or the names are too long.',
    search: 'Search',
    pickDay: 'Choose a day…'
  },

  ru: {
    appName: 'Отчёты о работе',
    language: 'Язык',
    save: 'Сохранить',
    cancel: 'Отмена',
    close: 'Закрыть',
    loading: 'Загрузка…',
    today: 'Сегодня',
    yesterday: 'Вчера',
    welcomeTitle: 'Добро пожаловать!',
    welcomeText: 'Введите своё имя один раз — приложение его запомнит.',
    yourName: 'Ваше имя',
    teamCode: 'Код команды',
    teamCodeHint: 'Этот код даёт руководитель.',
    start: 'Начать',
    checking: 'Проверка…',
    wrongCode: 'Неверный код команды. Уточните его у руководителя.',
    codeLocked: 'Слишком много неверных попыток. Подождите 15 минут и попробуйте снова.',
    newReport: 'Новый отчёт',
    site: 'Объект / адрес',
    sitePlaceholder: 'Где вы работали?',
    notes: 'Что вы сделали?',
    notesPlaceholder: 'Опишите выполненную работу',
    photos: 'Фото',
    takePhoto: 'Сделать фото',
    fromGallery: 'Из галереи',
    photoLimit: 'Можно добавить не больше {max} фото.',
    preparingPhotos: 'Подготовка фото…',
    photoError: 'Не удалось открыть это фото. Попробуйте другое.',
    removePhoto: 'Удалить фото',
    send: 'Отправить отчёт',
    fillField: 'Заполните это поле',
    reportSent: 'Отчёт отправлен. Спасибо!',
    reportSaved: 'Сохранено. Отчёт отправится, как только появится интернет.',
    myReports: 'Мои последние отчёты',
    noReports: 'Отчётов пока нет',
    statusSent: 'Отправлен',
    statusWaiting: 'Ждёт интернета',
    statusSending: 'Отправляется…',
    statusError: 'Пока не отправлен, попробуем ещё раз',
    waitingBanner: 'Ожидают отправки: {n}',
    sendNow: 'Отправить сейчас',
    codeBanner: 'Отчёты не отправляются: неверный код команды. Нажмите здесь, чтобы исправить.',
    settings: 'Настройки',
    demoBanner: 'Демо-режим: отчёты сохраняются только на этом устройстве.',
    installApp: 'Установить приложение',
    installIos: 'Чтобы установить на iPhone: нажмите «Поделиться» ⬆, затем «На экран „Домой“».',
    gotIt: 'Понятно',
    managerTitle: 'Отчёты',
    managerPin: 'PIN руководителя',
    login: 'Открыть отчёты',
    wrongPin: 'Неверный PIN',
    last7: 'Последние 7 дней',
    last30: 'Последние 30 дней',
    allWorkers: 'Все работники',
    refresh: 'Обновить',
    openSheet: 'Открыть Google Таблицу',
    photosInDrive: '📷 {n} — открыть в Google Диске',
    noResults: 'За этот период отчётов нет',
    loadFailed: 'Не удалось загрузить отчёты. Проверьте интернет и попробуйте снова.',
    logout: 'Выйти',
    summary: 'Отчётов: {r} · Работников: {w}',
    demoPin: 'Демо-режим: подойдёт любой PIN.',
    prevPhoto: 'Предыдущее фото',
    nextPhoto: 'Следующее фото',
    tasksHint: 'Отметьте всё, что вы сделали',
    notesExtra: 'Заметки (необязательно)',
    notesExtraPlaceholder: 'Хотите что-то добавить?',
    optional: 'необязательно',
    needTaskOrNotes: 'Отметьте, что вы сделали, или напишите пару слов.',
    needPhoto: 'Добавьте хотя бы одно фото.',
    back: 'Назад',
    tasksSettings: 'Список работ',
    tasksSettingsHint: 'Работники отмечают эти пункты в каждом отчёте. Заполните хотя бы один язык: каждый работник увидит свой язык, а если он пустой — первый заполненный.',
    addTask: '+ Добавить пункт',
    moveUp: 'Выше',
    moveDown: 'Ниже',
    deleteTask: 'Удалить',
    rulesTitle: 'Правила отчёта',
    requireSite: 'Объект обязателен',
    requirePhoto: 'Нужно хотя бы одно фото',
    codesTitle: 'Коды',
    teamCodeChangeHint: 'Работники вводят его один раз. Если вы его измените, приложение попросит у каждого работника новый код.',
    newPin: 'Новый PIN руководителя',
    newPinHint: 'Оставьте пустым, чтобы не менять PIN.',
    saveSettings: 'Сохранить изменения',
    settingsSaved: 'Сохранено. Работники увидят изменения, когда в следующий раз откроют приложение.',
    saveFailed: 'Не удалось сохранить. Проверьте интернет и попробуйте снова.',
    codeLength: 'Код должен быть длиной от 4 до 40 символов.',
    codesSame: 'Код команды и PIN руководителя должны отличаться.',
    tooBig: 'Слишком много пунктов или слишком длинные названия.',
    search: 'Поиск',
    pickDay: 'Выбрать день…'
  },

  he: {
    appName: 'דיווחי עבודה',
    language: 'שפה',
    save: 'שמירה',
    cancel: 'ביטול',
    close: 'סגירה',
    loading: 'טוען…',
    today: 'היום',
    yesterday: 'אתמול',
    welcomeTitle: 'ברוכים הבאים!',
    welcomeText: 'הכניסו את השם שלכם פעם אחת. האפליקציה תזכור אותו.',
    yourName: 'השם שלך',
    teamCode: 'קוד צוות',
    teamCodeHint: 'את הקוד הזה מקבלים מהמנהל.',
    start: 'התחלה',
    checking: 'בודק…',
    wrongCode: 'קוד צוות שגוי. בדקו אותו מול המנהל.',
    codeLocked: 'יותר מדי ניסיונות שגויים. המתינו 15 דקות ונסו שוב.',
    newReport: 'דיווח חדש',
    site: 'אתר עבודה / כתובת',
    sitePlaceholder: 'איפה עבדתם?',
    notes: 'מה עשיתם?',
    notesPlaceholder: 'תארו את העבודה שעשיתם',
    photos: 'תמונות',
    takePhoto: 'צילום',
    fromGallery: 'מהגלריה',
    photoLimit: 'אפשר להוסיף עד {max} תמונות.',
    preparingPhotos: 'מכין תמונות…',
    photoError: 'לא הצלחנו לפתוח את התמונה. נסו תמונה אחרת.',
    removePhoto: 'הסרת התמונה',
    send: 'שליחת הדיווח',
    fillField: 'נא למלא את השדה',
    reportSent: 'הדיווח נשלח. תודה!',
    reportSaved: 'נשמר. הדיווח יישלח ברגע שיהיה אינטרנט.',
    myReports: 'הדיווחים האחרונים שלי',
    noReports: 'עדיין אין דיווחים',
    statusSent: 'נשלח',
    statusWaiting: 'ממתין לאינטרנט',
    statusSending: 'שולח…',
    statusError: 'עדיין לא נשלח, ננסה שוב',
    waitingBanner: 'ממתינים לשליחה: {n}',
    sendNow: 'לשלוח עכשיו',
    codeBanner: 'אי אפשר לשלוח דיווחים: קוד הצוות שגוי. לחצו כאן כדי לתקן.',
    settings: 'הגדרות',
    demoBanner: 'מצב הדגמה: הדיווחים נשמרים רק במכשיר הזה.',
    installApp: 'התקנת האפליקציה',
    installIos: 'להתקנה באייפון: לחצו על „שיתוף” ⬆ ואז על „הוספה למסך הבית”.',
    gotIt: 'הבנתי',
    managerTitle: 'דיווחים',
    managerPin: 'קוד מנהל',
    login: 'פתיחת הדיווחים',
    wrongPin: 'קוד שגוי',
    last7: '7 הימים האחרונים',
    last30: '30 הימים האחרונים',
    allWorkers: 'כל העובדים',
    refresh: 'רענון',
    openSheet: 'פתיחת הגיליון ב-Google Sheets',
    photosInDrive: '📷 {n} – פתיחה ב-Google Drive',
    noResults: 'אין דיווחים בתקופה הזו',
    loadFailed: 'לא הצלחנו לטעון את הדיווחים. בדקו את החיבור לאינטרנט ונסו שוב.',
    logout: 'יציאה',
    summary: 'דיווחים: {r} · עובדים: {w}',
    demoPin: 'מצב הדגמה: כל קוד יעבוד.',
    prevPhoto: 'התמונה הקודמת',
    nextPhoto: 'התמונה הבאה',
    tasksHint: 'סמנו את כל מה שעשיתם',
    notesExtra: 'הערות (לא חובה)',
    notesExtraPlaceholder: 'משהו נוסף?',
    optional: 'לא חובה',
    needTaskOrNotes: 'סמנו מה עשיתם, או כתבו כמה מילים.',
    needPhoto: 'נא להוסיף לפחות תמונה אחת.',
    back: 'חזרה',
    tasksSettings: 'רשימת משימות',
    tasksSettingsHint: 'העובדים מסמנים את המשימות האלה בכל דיווח. מלאו לפחות שפה אחת: כל עובד יראה את השפה שלו, ואם היא ריקה — את הראשונה שמולאה.',
    addTask: '+ הוספת משימה',
    moveUp: 'הזזה למעלה',
    moveDown: 'הזזה למטה',
    deleteTask: 'מחיקה',
    rulesTitle: 'כללי הדיווח',
    requireSite: 'חובה למלא אתר עבודה',
    requirePhoto: 'חובה לצרף לפחות תמונה אחת',
    codesTitle: 'קודים',
    teamCodeChangeHint: 'העובדים מקלידים אותו פעם אחת. אם תשנו אותו, כל עובד יתבקש להקליד את הקוד החדש.',
    newPin: 'קוד מנהל חדש',
    newPinHint: 'השאירו ריק כדי לא לשנות את הקוד.',
    saveSettings: 'שמירת השינויים',
    settingsSaved: 'נשמר. העובדים יקבלו את השינויים בפעם הבאה שיפתחו את האפליקציה.',
    saveFailed: 'השמירה נכשלה. בדקו את החיבור לאינטרנט ונסו שוב.',
    codeLength: 'הקוד צריך להיות באורך 4 עד 40 תווים.',
    codesSame: 'קוד הצוות וקוד המנהל צריכים להיות שונים.',
    tooBig: 'יותר מדי משימות, או שמות ארוכים מדי.',
    search: 'חיפוש',
    pickDay: 'בחירת יום…'
  }
};

const LANGS = [['en', 'English'], ['ru', 'Русский'], ['he', 'עברית']];
let LANG = 'en';

function detectLang() {
  const saved = localStorage.getItem('lang');
  if (saved && I18N[saved]) return saved;
  for (const l of navigator.languages || [navigator.language || 'en']) {
    const code = String(l).toLowerCase();
    if (code.startsWith('he') || code.startsWith('iw')) return 'he';
    if (code.startsWith('ru')) return 'ru';
    if (code.startsWith('en')) return 'en';
  }
  return 'en';
}

function t(key, vars) {
  let s = (I18N[LANG] && I18N[LANG][key]) || I18N.en[key] || key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}

// Switches the language and re-translates every element marked with data-i18n.
function setLang(lang) {
  LANG = I18N[lang] ? lang : 'en';
  localStorage.setItem('lang', LANG);
  const html = document.documentElement;
  html.lang = LANG;
  html.dir = LANG === 'he' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
    el.title = t(el.dataset.i18nAria);
  });
  document.querySelectorAll('.lang-switch button').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === LANG));
  });
  document.querySelectorAll('select.lang-select').forEach(s => { s.value = LANG; });
  document.dispatchEvent(new Event('langchange'));
}

// Three big buttons: English / Русский / עברית
function buildLangSwitch(container) {
  container.classList.add('lang-switch');
  container.innerHTML = '';
  for (const [code, name] of LANGS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.lang = code;
    b.dataset.lang = code;
    b.textContent = name;
    b.addEventListener('click', () => setLang(code));
    container.appendChild(b);
  }
}

// A compact dropdown for headers.
function buildLangSelect(select) {
  select.classList.add('lang-select');
  select.innerHTML = '';
  for (const [code, name] of LANGS) select.add(new Option(name, code));
  select.addEventListener('change', () => setLang(select.value));
}
