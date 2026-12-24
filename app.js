(function () {
  const F = window.FiqhCalculator;

  const STORAGE_HISTORY = "hanafi_calc_history_v1";
  const STORAGE_BOOKMARKS = "hanafi_calc_bookmarks_v1";
  const STORAGE_SETTINGS = "hanafi_calc_settings_v1";
  const STORAGE_LAST_RESULT = "hanafi_calc_last_result_v1";
  const STORAGE_PIN = "hanafi_calc_pin_v1";
  const STORAGE_PIN_LOCKOUT = "hanafi_calc_pin_lockout_v1";
  const MAX_BACKUP_BYTES = 2 * 1024 * 1024;

  let pendingBackupData = null;
  let activeRecognition = null;
  let activeMicBtn = null;
  let activeMicStatus = null;

  let settings = loadSettings();
  let T = getActiveDict();

  let lastHaizResult = null;
  let lastHaizSaved = false;
  let lastNifasResult = null;
  let lastNifasSaved = false;
  let lastIsqaatResult = null;
  let lastIsqaatSaved = false;
  let lastCalendarResult = loadLastResult();
  let toastTimer = null;

  const todayNow = new Date();
  let calYear = todayNow.getFullYear();
  let calMonth = todayNow.getMonth();

  function getActiveDict() {
    if (settings.language === "en" && window.ENGLISH) return window.ENGLISH;
    if (settings.language === "ur" && window.URDU) return window.URDU;
    return window.ROMAN_URDU;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatWithLtrDates(str) {
    return escapeHtml(str).replace(
      /\b(\d{2}-\d{2}-\d{4}|\d{4}-\d{2}-\d{2})\b/g,
      '<span class="ltr-num">$1</span>'
    );
  }

  function safeGetJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function safeSetJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      showToast(T.messages.storageError);
      return false;
    }
  }

  function normalizeHijriOffset(val) {
    const n = Number(val);
    return n === -1 || n === 1 ? n : 0;
  }

  function loadSettings() {
    const loaded = safeGetJSON(STORAGE_SETTINGS, {});
    return {
      showHijri: loaded.showHijri !== undefined ? Boolean(loaded.showHijri) : true,
      hijriOffset: normalizeHijriOffset(loaded.hijriOffset),
      fontSize: loaded.fontSize === "large" ? "large" : "normal",
      darkMode: Boolean(loaded.darkMode),
      language: loaded.language === "en" || loaded.language === "ur" ? loaded.language : "roman-urdu"
    };
  }

  function saveSettings() {
    return safeSetJSON(STORAGE_SETTINGS, settings);
  }

  function loadHistory() {
    const items = safeGetJSON(STORAGE_HISTORY, []);
    return Array.isArray(items) ? items : [];
  }

  function saveHistory(items) {
    return safeSetJSON(STORAGE_HISTORY, items);
  }

  function loadBookmarks() {
    const items = safeGetJSON(STORAGE_BOOKMARKS, []);
    return Array.isArray(items) ? items : [];
  }

  function saveBookmarks(items) {
    return safeSetJSON(STORAGE_BOOKMARKS, items);
  }

  function parseDDMMYYYYFallback(str) {
    if (typeof str !== "string") return null;
    const m = str.trim().match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (!m) return null;
    return F.parseISODate(`${m[3]}-${m[2]}-${m[1]}`);
  }

  function loadLastResult() {
    const saved = safeGetJSON(STORAGE_LAST_RESULT, null);
    if (!saved || typeof saved !== "object") return null;
    const start = saved.startISO ? F.parseISODate(saved.startISO) : parseDDMMYYYYFallback(saved.startFormatted);
    const end = saved.endISO ? F.parseISODate(saved.endISO) : parseDDMMYYYYFallback(saved.endFormatted);
    if (!start || !end) return null;
    return Object.assign({}, saved, { startDate: start, endDate: end });
  }

  function showToast(msg) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    toast.textContent = msg;
    toast.classList.remove("hidden");
    toastTimer = setTimeout(() => {
      toast.classList.add("hidden");
      toastTimer = null;
    }, 3000);
  }

  function applySettings() {
    T = getActiveDict();
    const isUrdu = settings.language === "ur";
    document.documentElement.lang = isUrdu ? "ur" : "en";
    document.documentElement.dir = isUrdu ? "rtl" : "ltr";

    document.body.classList.toggle("font-large", settings.fontSize === "large");
    document.body.classList.toggle("dark-mode", Boolean(settings.darkMode));
    document.getElementById("setting-hijri").checked = Boolean(settings.showHijri);
    document.getElementById("setting-hijri-offset").value = String(normalizeHijriOffset(settings.hijriOffset));
    document.getElementById("setting-font").value = settings.fontSize || "normal";
    document.getElementById("setting-dark-mode").checked = Boolean(settings.darkMode);
    document.getElementById("setting-lang").value = settings.language || "roman-urdu";
  }

  function getTypeLabel(type) {
    if (type === "nifas") return T.history.typeNifas;
    if (type === "isqaat") return T.history.typeIsqaat;
    return T.history.typeHaiz;
  }

  function getLimbLabel(status) {
    if (status === "formed") return T.isqaatForm.limbFormed;
    if (status === "unformed") return T.isqaatForm.limbUnformed;
    if (status === "unsure") return T.isqaatForm.limbUnsure;
    return "";
  }

  function bindStaticText() {
    document.getElementById("app-title").textContent = T.app.title;
    document.getElementById("app-subtitle").textContent = T.app.subtitle;
    document.getElementById("splash-subtitle").textContent = T.app.subtitle;
    document.getElementById("splash-pill").textContent = T.splash.pill;
    document.getElementById("sw-update-text").textContent = T.swUpdate.bannerText;
    document.getElementById("btn-sw-reload").textContent = T.swUpdate.reloadBtn;

    // Nav
    document.getElementById("nav-home").textContent = T.nav.home;
    document.getElementById("nav-haiz").textContent = T.nav.haiz;
    document.getElementById("nav-nifas").textContent = T.nav.nifas;
    document.getElementById("nav-isqaat").textContent = T.nav.isqaat;
    document.getElementById("nav-ask-ai").textContent = T.nav.askAi;
    document.getElementById("nav-istihaza").textContent = T.nav.istihaza;
    document.getElementById("nav-masail").textContent = T.nav.masail;
    document.getElementById("nav-calendar").textContent = T.nav.calendar;
    document.getElementById("nav-history").textContent = T.nav.history;
    document.getElementById("nav-bookmarks").textContent = T.nav.bookmarks;
    document.getElementById("nav-settings").textContent = T.nav.settings;
    document.getElementById("nav-help").textContent = T.nav.help;
    document.getElementById("nav-privacy").textContent = T.nav.privacy;

    // Home
    document.getElementById("home-welcome-title").textContent = T.home.welcomeTitle;
    document.getElementById("home-welcome-desc").textContent = T.home.welcomeDesc;
    document.getElementById("btn-home-cta").textContent = T.home.heroCta;
    document.getElementById("home-quick-start").textContent = T.home.quickStart;
    document.getElementById("home-haiz-title").textContent = T.nav.haiz;
    document.getElementById("home-haiz-desc").textContent = T.home.haizCardDesc;
    document.getElementById("home-nifas-title").textContent = T.nav.nifas;
    document.getElementById("home-nifas-desc").textContent = T.home.nifasCardDesc;
    document.getElementById("home-isqaat-title").textContent = T.nav.isqaat;
    document.getElementById("home-isqaat-desc").textContent = T.home.isqaatCardDesc;
    document.getElementById("home-masla-title").textContent = T.nav.askAi;
    document.getElementById("home-masla-desc").textContent = T.home.maslaCardDesc;
    document.getElementById("home-istihaza-title").textContent = T.nav.istihaza;
    document.getElementById("home-istihaza-desc").textContent = T.home.istihazaCardDesc;
    document.getElementById("home-note-title").textContent = T.home.importantNoteTitle;
    document.getElementById("home-note-text").textContent = T.home.importantNoteText;

    // Segmented Calculator Pill Switchers
    ["haiz", "nifas", "isqaat"].forEach((ctx) => {
      document.getElementById(`pill-${ctx}-haiz`).textContent = T.history.typeHaiz;
      document.getElementById(`pill-${ctx}-nifas`).textContent = T.history.typeNifas;
      document.getElementById(`pill-${ctx}-isqaat`).textContent = T.history.typeIsqaat;
    });

    // Mobile Bottom Nav & More Drawer
    document.getElementById("bnav-lbl-home").textContent = T.nav.home;
    document.getElementById("bnav-lbl-calc").textContent = T.nav.calcShort;
    document.getElementById("bnav-lbl-calendar").textContent = T.nav.calendar;
    document.getElementById("bnav-lbl-masla").textContent = T.nav.maslaShort;
    document.getElementById("bnav-lbl-more").textContent = T.nav.more;
    document.getElementById("more-nifas").textContent = T.nav.nifas;
    document.getElementById("more-isqaat").textContent = T.nav.isqaat;
    document.getElementById("more-istihaza").textContent = T.nav.istihaza;
    document.getElementById("more-masail").textContent = T.nav.masail;
    document.getElementById("more-history").textContent = T.nav.history;
    document.getElementById("more-bookmarks").textContent = T.nav.bookmarks;
    document.getElementById("more-settings").textContent = T.nav.settings;
    document.getElementById("more-help").textContent = T.nav.help;
    document.getElementById("more-privacy").textContent = T.nav.privacy;

    // Haiz Form
    document.getElementById("haiz-title").textContent = T.nav.haiz;
    document.getElementById("haiz-date-hint").textContent = T.form.dateFormatHint;
    document.getElementById("lbl-haiz-start").textContent = T.form.startDate;
    document.getElementById("lbl-haiz-start-time").textContent = T.form.startTime;
    document.getElementById("lbl-haiz-end").textContent = T.form.endDate;
    document.getElementById("lbl-haiz-end-time").textContent = T.form.endTime;
    document.getElementById("lbl-haiz-habit").textContent = T.form.previousHabit;
    document.getElementById("haiz-habit").placeholder = T.form.previousHabitPlaceholder;
    document.getElementById("lbl-haiz-purity").textContent = T.form.purityDays;
    document.getElementById("haiz-purity").placeholder = T.form.purityDaysPlaceholder;
    document.getElementById("lbl-haiz-first-time").textContent = T.form.isFirstTime;
    document.getElementById("haiz-advanced-summary").textContent = T.form.advancedSummary;
    document.getElementById("lbl-haiz-prev-start").textContent = T.form.prevHaizStart;
    document.getElementById("lbl-haiz-prev-end").textContent = T.form.prevHaizEnd;
    document.getElementById("lbl-haiz-tuhr-habit").textContent = T.form.tuhrHabit;
    document.getElementById("haiz-maroofah-note").textContent = T.form.maRoofahNote;
    document.getElementById("lbl-haiz-ramadan").textContent = T.form.ramadanToggle;
    document.getElementById("lbl-haiz-qaza-override").textContent = T.form.ramadanOverrideLabel;
    document.getElementById("haiz-qaza-override").placeholder = T.form.ramadanOverridePlaceholder;
    document.getElementById("lbl-haiz-notes").textContent = T.form.bleedingHistory;
    document.getElementById("haiz-notes").placeholder = T.form.bleedingHistoryPlaceholder;
    document.getElementById("btn-haiz-calc").textContent = T.form.calculate;
    document.getElementById("btn-haiz-reset").textContent = T.form.reset;
    document.getElementById("haiz-result-title").textContent = T.result.title;
    document.getElementById("haiz-explanation-title").textContent = T.result.explanation;
    document.getElementById("btn-haiz-save").textContent = lastHaizSaved ? T.result.alreadySaved : T.result.saveToHistory;
    document.getElementById("haiz-share-title").textContent = T.share.title;
    document.getElementById("haiz-share-hint").textContent = T.share.complexHint;
    document.getElementById("btn-haiz-copy").textContent = T.share.copyBtn;
    document.getElementById("btn-haiz-whatsapp").textContent = T.share.whatsappBtn;

    // Nifas Form
    document.getElementById("nifas-title").textContent = T.nav.nifas;
    document.getElementById("nifas-date-hint").textContent = T.form.dateFormatHint;
    document.getElementById("lbl-nifas-start").textContent = T.nifasForm.deliveryDate;
    document.getElementById("lbl-nifas-start-time").textContent = T.nifasForm.startTime;
    document.getElementById("lbl-nifas-end").textContent = T.nifasForm.endDate;
    document.getElementById("lbl-nifas-end-time").textContent = T.nifasForm.endTime;
    document.getElementById("lbl-nifas-habit").textContent = T.nifasForm.previousHabit;
    document.getElementById("nifas-habit").placeholder = T.nifasForm.previousHabitPlaceholder;
    document.getElementById("lbl-nifas-first-time").textContent = T.form.isFirstTime;
    document.getElementById("lbl-nifas-ramadan").textContent = T.form.ramadanToggle;
    document.getElementById("lbl-nifas-qaza-override").textContent = T.form.ramadanOverrideLabel;
    document.getElementById("nifas-qaza-override").placeholder = T.form.ramadanOverridePlaceholder;
    document.getElementById("lbl-nifas-notes").textContent = T.form.bleedingHistory;
    document.getElementById("nifas-notes").placeholder = T.form.bleedingHistoryPlaceholder;
    document.getElementById("btn-nifas-calc").textContent = T.nifasForm.calculate;
    document.getElementById("btn-nifas-reset").textContent = T.nifasForm.reset;
    document.getElementById("nifas-result-title").textContent = T.result.title;
    document.getElementById("nifas-explanation-title").textContent = T.result.explanation;
    document.getElementById("btn-nifas-save").textContent = lastNifasSaved ? T.result.alreadySaved : T.result.saveToHistory;
    document.getElementById("nifas-share-title").textContent = T.share.title;
    document.getElementById("nifas-share-hint").textContent = T.share.complexHint;
    document.getElementById("btn-nifas-copy").textContent = T.share.copyBtn;
    document.getElementById("btn-nifas-whatsapp").textContent = T.share.whatsappBtn;

    // Isqaat Form
    document.getElementById("isqaat-title").textContent = T.isqaatForm.title;
    document.getElementById("isqaat-desc").textContent = T.isqaatForm.desc;
    document.getElementById("lbl-isqaat-limb").textContent = T.isqaatForm.limbLabel;
    document.getElementById("opt-limb-prompt").textContent = T.isqaatForm.limbSelectPrompt;
    document.getElementById("opt-limb-formed").textContent = T.isqaatForm.limbFormed;
    document.getElementById("opt-limb-unformed").textContent = T.isqaatForm.limbUnformed;
    document.getElementById("opt-limb-unsure").textContent = T.isqaatForm.limbUnsure;
    document.getElementById("lbl-isqaat-start").textContent = T.form.startDate;
    document.getElementById("lbl-isqaat-start-time").textContent = T.form.startTime;
    document.getElementById("lbl-isqaat-end").textContent = T.form.endDate;
    document.getElementById("lbl-isqaat-end-time").textContent = T.form.endTime;
    document.getElementById("lbl-isqaat-habit").textContent = T.isqaatForm.habitLabel;
    document.getElementById("lbl-isqaat-purity").textContent = T.isqaatForm.purityDaysLabel;
    document.getElementById("lbl-isqaat-first-time").textContent = T.form.isFirstTime;
    document.getElementById("lbl-isqaat-ramadan").textContent = T.form.ramadanToggle;
    document.getElementById("lbl-isqaat-qaza-override").textContent = T.form.ramadanOverrideLabel;
    document.getElementById("isqaat-qaza-override").placeholder = T.form.ramadanOverridePlaceholder;
    document.getElementById("lbl-isqaat-notes").textContent = T.form.bleedingHistory;
    document.getElementById("isqaat-notes").placeholder = T.form.bleedingHistoryPlaceholder;
    document.getElementById("btn-isqaat-calc").textContent = T.form.calculate;
    document.getElementById("btn-isqaat-reset").textContent = T.form.reset;
    document.getElementById("isqaat-result-title").textContent = T.result.title;
    document.getElementById("isqaat-explanation-title").textContent = T.result.explanation;
    document.getElementById("btn-isqaat-save").textContent = lastIsqaatSaved ? T.result.alreadySaved : T.result.saveToHistory;
    document.getElementById("isqaat-share-title").textContent = T.share.title;
    document.getElementById("isqaat-share-hint").textContent = T.share.complexHint;
    document.getElementById("btn-isqaat-copy").textContent = T.share.copyBtn;
    document.getElementById("btn-isqaat-whatsapp").textContent = T.share.whatsappBtn;

    // Istihaza
    document.getElementById("istihaza-title").textContent = T.istihaza.title;
    document.getElementById("istihaza-intro").textContent = T.istihaza.intro;
    document.getElementById("istihaza-rules-title").textContent = T.istihaza.rulesTitle;
    document.getElementById("istihaza-rules-list").innerHTML = T.istihaza.rules
      .map((r) => `<li>${escapeHtml(r)}</li>`)
      .join("");

    // Masail
    document.getElementById("masail-title").textContent = T.masail.title;
    document.getElementById("masail-intro").textContent = T.masail.intro;
    document.getElementById("masail-list").innerHTML = T.masail.items
      .map((item) => `<div class="faq-item"><h4>${escapeHtml(item.q)}</h4><p>${escapeHtml(item.a)}</p></div>`)
      .join("");
    document.getElementById("masail-ref-label").textContent = T.app.referenceLabel + " ";
    const masailLink = document.getElementById("masail-ref-link");
    masailLink.textContent = T.app.referenceTitle;
    masailLink.href = T.app.referenceUrl;

    // Calendar
    document.getElementById("calendar-title").textContent = T.calendar.title;
    document.getElementById("calendar-desc").textContent = T.calendar.desc;
    document.getElementById("btn-cal-prev").textContent = T.calendar.prevMonth;
    document.getElementById("btn-cal-today").textContent = T.calendar.todayLabel;
    document.getElementById("btn-cal-next").textContent = T.calendar.nextMonth;
    document.getElementById("calendar-legend").innerHTML = `
      <span class="legend-badge badge-haiz">${escapeHtml(T.calendar.legendHaiz)}</span>
      <span class="legend-badge badge-nifas">${escapeHtml(T.calendar.legendNifas)}</span>
      <span class="legend-badge badge-istihaza">${escapeHtml(T.calendar.legendIstihaza)}</span>
      <span class="legend-badge badge-purity">${escapeHtml(T.calendar.legendPurity)}</span>
      <span class="legend-badge badge-short-purity">${escapeHtml(T.calendar.legendShortPurity)}</span>
      <span class="legend-badge badge-complex">${escapeHtml(T.calendar.legendComplex)}</span>
      <span class="legend-badge badge-bookmark">${escapeHtml(T.calendar.legendBookmark)}</span>
    `;

    // History
    document.getElementById("history-title").textContent = T.history.title;
    document.getElementById("btn-clear-history").textContent = T.history.clearAll;

    // Settings
    document.getElementById("settings-title").textContent = T.settings.title;
    document.getElementById("lbl-setting-hijri").textContent = T.settings.showHijri;
    document.getElementById("setting-hijri-desc").textContent = T.settings.showHijriDesc;
    document.getElementById("lbl-setting-hijri-offset").textContent = T.settings.hijriOffset;
    document.getElementById("setting-hijri-offset-desc").textContent = T.settings.hijriOffsetDesc;
    document.getElementById("lbl-setting-font").textContent = T.settings.fontSize;
    document.getElementById("opt-font-normal").textContent = T.settings.fontNormal;
    document.getElementById("opt-font-large").textContent = T.settings.fontLarge;
    document.getElementById("lbl-setting-dark-mode").textContent = T.settings.darkMode;
    document.getElementById("setting-dark-mode-desc").textContent = T.settings.darkModeDesc;
    document.getElementById("lbl-setting-lang").textContent = T.settings.language;
    document.getElementById("opt-lang-ur").textContent = T.settings.langRomanUrdu;
    document.getElementById("opt-lang-en").textContent = T.settings.langEnglish;
    document.getElementById("opt-lang-urdu").textContent = T.settings.langUrdu;
    document.getElementById("btn-save-settings").textContent = T.settings.save;

    // Bookmarks
    document.getElementById("bookmarks-title").textContent = T.bookmarks.title;
    document.getElementById("bookmarks-desc").textContent = T.bookmarks.desc;
    document.getElementById("lbl-bm-date").textContent = T.bookmarks.dateLabel;
    document.getElementById("lbl-bm-note").textContent = T.bookmarks.noteLabel;
    document.getElementById("bm-note").placeholder = T.bookmarks.notePlaceholder;
    document.getElementById("btn-bm-add").textContent = T.bookmarks.addBtn;

    // Help
    document.getElementById("help-title").textContent = T.help.title;
    document.getElementById("help-how-title").textContent = T.help.howToUseTitle;
    document.getElementById("help-steps-list").innerHTML = T.help.steps
      .map((s) => `<li>${escapeHtml(s)}</li>`)
      .join("");
    document.getElementById("help-book-note").textContent = T.help.bookNote;
    const helpLink = document.getElementById("help-ref-link");
    helpLink.textContent = T.app.referenceTitle;
    helpLink.href = T.app.referenceUrl;

    // App Share & Privacy Policy
    document.getElementById("share-app-title").textContent = T.appShare.title;
    document.getElementById("share-app-desc").textContent = T.appShare.desc;
    document.getElementById("btn-share-app").textContent = T.appShare.btn;
    document.getElementById("privacy-title").textContent = T.privacyPolicy.title;
    document.getElementById("privacy-intro").textContent = T.privacyPolicy.intro;
    document.getElementById("privacy-points-list").innerHTML = T.privacyPolicy.points
      .map((pt) => `<li>${escapeHtml(pt)}</li>`)
      .join("");

    // Masla Checker (Date Case Analyzer)
    document.getElementById("ask-ai-title").textContent = T.askAi.title;
    document.getElementById("ask-ai-desc").textContent = T.askAi.desc;
    document.getElementById("lbl-ask-ai-input").textContent = T.askAi.inputLabel;
    document.getElementById("ask-ai-input").placeholder = T.askAi.inputPlaceholder;
    document.getElementById("btn-ask-ai-submit").textContent = T.askAi.submitBtn;
    document.getElementById("btn-ask-ai-example").textContent = T.askAi.exampleBtn;
    document.getElementById("btn-ask-ai-clear").textContent = T.askAi.clearBtn;
    document.getElementById("ask-ai-result-title").textContent = T.askAi.resultTitle;
    document.getElementById("ask-ai-summary-title").textContent = T.askAi.summaryTitle;
    document.getElementById("ask-ai-episodes-title").textContent = T.askAi.episodesTitle;
    document.getElementById("ask-ai-namaz-title").textContent = T.askAi.namazTitle;

    // PIN Lock
    document.getElementById("pin-lock-title").textContent = T.pin.lockTitle;
    document.getElementById("pin-lock-subtitle").textContent = T.pin.lockSubtitle;
    document.getElementById("pin-unlock-input").setAttribute("aria-label", T.pin.unlockAria);
    document.getElementById("btn-pin-unlock").textContent = T.pin.unlockBtn;
    document.getElementById("btn-pin-forgot").textContent = T.pin.forgotBtn;
    document.getElementById("pin-settings-title").textContent = T.pin.title;
    document.getElementById("pin-settings-desc").textContent = T.pin.desc;
    document.getElementById("pin-unsupported").textContent = T.pin.unsupported;
    document.getElementById("lbl-pin-current").textContent = T.pin.currentPin;
    document.getElementById("lbl-pin-new").textContent = T.pin.newPin;
    document.getElementById("lbl-pin-confirm").textContent = T.pin.confirmPin;
    document.getElementById("btn-pin-disable").textContent = T.pin.disableBtn;
    syncPinSettingsUI();

    // Backup
    document.getElementById("backup-title").textContent = T.backup.title;
    document.getElementById("backup-desc").textContent = T.backup.desc;
    document.getElementById("btn-backup-export").textContent = T.backup.exportBtn;
    document.getElementById("lbl-backup-import").textContent = T.backup.importLabel;
    document.getElementById("btn-backup-merge").textContent = T.backup.mergeBtn;
    document.getElementById("btn-backup-replace").textContent = T.backup.replaceBtn;
    document.getElementById("btn-backup-cancel").textContent = T.backup.cancelBtn;

    // Voice Auto-Type labels
    document.getElementById("opt-mic-en").textContent = T.voice.langEn;
    document.getElementById("opt-mic-ur").textContent = T.voice.langUr;
    document.getElementById("ask-ai-mic-lang").setAttribute("aria-label", T.voice.langLabel);
    document.getElementById("ask-ai-mic-lang").value = settings.language === "ur" ? "ur-PK" : "en-IN";
    document.querySelectorAll(".btn-mic").forEach((btn) => {
      const isListening = btn === activeMicBtn;
      const lbl = isListening ? T.voice.stopBtn : T.voice.micBtn;
      btn.textContent = isListening ? `⏹ ${lbl}` : `🎤 ${lbl}`;
      btn.setAttribute("aria-label", lbl);
      btn.setAttribute("aria-pressed", String(isListening));
    });

    // Refresh live previews
    ["haiz-start", "haiz-end", "haiz-prev-start", "haiz-prev-end", "nifas-start", "nifas-end", "isqaat-start", "isqaat-end", "bm-date"].forEach((id) => {
      updateDatePreview(id, `${id}-preview`);
    });
  }

  function switchView(viewName) {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
    document.querySelectorAll(".bottom-nav-btn").forEach((b) => b.classList.remove("active"));

    const target = document.getElementById(`view-${viewName}`);
    const navBtn = document.querySelector(`.nav-item[data-view="${viewName}"]`);
    if (target) target.classList.add("active");
    if (navBtn) navBtn.classList.add("active");

    const bnavMap = { home: "bnav-home", haiz: "bnav-calc", nifas: "bnav-calc", isqaat: "bnav-calc", calendar: "bnav-calendar", "ask-ai": "bnav-masla" };
    const activeBnav = document.getElementById(bnavMap[viewName] || "bnav-more");
    if (activeBnav) activeBnav.classList.add("active");

    document.getElementById("sidebar-nav").classList.remove("open");
    document.getElementById("mobile-menu-btn").setAttribute("aria-expanded", "false");
    document.getElementById("mobile-more-drawer").classList.add("hidden");
    document.getElementById("bnav-more").setAttribute("aria-expanded", "false");
    stopActiveDictation();

    if (viewName === "calendar") renderCalendar();
    if (viewName === "history") renderHistory();
    if (viewName === "bookmarks") renderBookmarks();
  }

  function updateDatePreview(inputId, previewId) {
    const input = document.getElementById(inputId);
    const preview = document.getElementById(previewId);
    if (!input || !preview) return;
    const d = F.parseISODate(input.value);
    if (!d) {
      preview.textContent = "";
      return;
    }
    let html = `<span class="ltr-num">${escapeHtml(F.formatDDMMYYYY(d))}</span>`;
    if (settings.showHijri) {
      const hijri = F.formatHijri(d, settings.language, settings.hijriOffset);
      if (hijri) {
        html += ` (${escapeHtml(T.form.hijriPreview)} ${escapeHtml(hijri)})`;
      }
    }
    preview.innerHTML = html;
  }

  function buildShareSummary(res) {
    const typeLabel = getTypeLabel(res.type);
    const startPart = res.startTime ? `${res.startFormatted} ${res.startTime}` : res.startFormatted;
    const endPart = res.endTime ? `${res.endFormatted} ${res.endTime}` : res.endFormatted;
    const startHijri = F.formatHijri(res.startDate, settings.language, settings.hijriOffset);
    const endHijri = F.formatHijri(res.endDate, settings.language, settings.hijriOffset);

    const lines = [
      T.share.header,
      "------------------------",
      `${T.share.typeLabel}: ${typeLabel}`,
      `${T.share.startLabel}: ${startPart}` + (startHijri ? ` (${T.share.hijriApprox}: ${startHijri})` : ""),
      `${T.share.endLabel}: ${endPart}` + (endHijri ? ` (${T.share.hijriApprox}: ${endHijri})` : ""),
      `${T.share.totalLabel}: ${res.totalDays}` + (res.durationText ? ` (${res.durationText})` : res.elapsedHours !== null && res.elapsedHours !== undefined ? ` / ${res.elapsedHours}h` : "")
    ];

    if (res.isqaatLimbStatus) {
      lines.push(`${T.share.isqaatLimbLabel}: ${getLimbLabel(res.isqaatLimbStatus)}`);
    }
    if (res.habitDays !== null && res.habitDays !== undefined) {
      lines.push(`${T.share.habitLabel}: ${res.habitDays}`);
    }
    if (res.purityVal !== null && res.purityVal !== undefined) {
      lines.push(`${T.share.purityLabel}: ${res.purityVal}`);
    }
    if (res.prevHaizStart || res.prevHaizEnd) {
      lines.push(`${T.share.prevCycleLabel}: ${res.prevHaizStart || "?"} - ${res.prevHaizEnd || "?"}`);
    }
    if (res.tuhrHabit !== null && res.tuhrHabit !== undefined) {
      lines.push(`${T.share.tuhrHabitLabel}: ${res.tuhrHabit}`);
    }
    if (res.isRamadan) {
      const qazaTxt = res.isComplexCase || res.qazaRoza === null ? T.result.qazaRozaComplex : String(res.qazaRoza);
      lines.push(`${T.share.qazaRozaLabel}: ${qazaTxt}`);
    }
    if (res.notes) {
      lines.push(`${T.share.notesLabel}: ${res.notes}`);
    }
    lines.push(`${T.share.statusLabel}: ${res.statusText}`);
    if (res.isComplexCase) {
      lines.push(`* ${T.result.complexBadge}`);
    }
    lines.push("", T.share.footer);
    return lines.join("\n");
  }

  function copyTextToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(T.share.copiedToast),
        () => fallbackCopy(text)
      );
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(ok ? T.share.copiedToast : T.share.copyFailedToast);
    } catch (e) {
      showToast(T.share.copyFailedToast);
    }
  }

  function renderResult(prefix, res, isSaved) {
    const card = document.getElementById(`${prefix}-result-card`);
    const stats = document.getElementById(`${prefix}-result-stats`);
    const list = document.getElementById(`${prefix}-explanation-list`);
    const saveBtn = document.getElementById(`btn-${prefix}-save`);
    const shareBox = document.getElementById(`${prefix}-share-box`);
    const shareHint = document.getElementById(`${prefix}-share-hint`);
    const waBtn = document.getElementById(`btn-${prefix}-whatsapp`);

    const isNifasLike = res.type === "nifas" || (res.type === "isqaat" && res.isqaatLimbStatus === "formed");
    const primaryLabel = isNifasLike ? T.result.nifasDays : T.result.haizDays;
    const primaryRaw = isNifasLike ? res.nifasDays : res.haizDays;
    const primaryVal = res.isComplexCase || primaryRaw === null || primaryRaw === undefined ? T.result.notCalculated : primaryRaw;
    const istihazaVal = res.isComplexCase || res.istihazaDays === null || res.istihazaDays === undefined ? T.result.notCalculated : res.istihazaDays;

    let hoursBox = "";
    if (res.elapsedHours !== null && res.elapsedHours !== undefined) {
      const displayDur = res.durationText || `${res.elapsedHours}h`;
      hoursBox = `
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(T.result.exactHours)}</div>
          <div class="stat-value ltr-num">${escapeHtml(displayDur)}</div>
        </div>
      `;
    }

    let qazaBox = "";
    if (res.isRamadan) {
      const qazaVal = res.isComplexCase || res.qazaRoza === null ? T.result.qazaRozaComplex : res.qazaRoza;
      qazaBox = `
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(T.result.qazaRozaLabel)}</div>
          <div class="stat-value ${res.isComplexCase ? "complex-text" : "ltr-num"}">${escapeHtml(qazaVal)}</div>
        </div>
      `;
    }

    stats.innerHTML = `
      <div class="stat-box">
        <div class="stat-label">${escapeHtml(T.result.totalDays)}</div>
        <div class="stat-value ltr-num">${escapeHtml(res.totalDays)}</div>
      </div>
      ${hoursBox}
      <div class="stat-box">
        <div class="stat-label">${escapeHtml(primaryLabel)}</div>
        <div class="stat-value ${res.isComplexCase ? "complex-text" : "ltr-num"}">${escapeHtml(primaryVal)}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">${escapeHtml(T.result.istihazaDays)}</div>
        <div class="stat-value ${res.isComplexCase ? "complex-text" : "ltr-num"}">${escapeHtml(istihazaVal)}</div>
      </div>
      ${qazaBox}
      <div class="stat-box">
        <div class="stat-label">${escapeHtml(T.result.status)}</div>
        <div class="stat-value ${res.isComplexCase ? "complex-text" : ""}" style="font-size:0.98rem">${escapeHtml(res.statusText)}</div>
      </div>
    `;

    const qazaCallout = res.isRamadan
      ? `<div class="qaza-callout"><strong>${escapeHtml(T.result.qazaRozaLabel)}:</strong> ${escapeHtml(
          res.isComplexCase || res.qazaRoza === null ? T.result.qazaRozaComplex : String(res.qazaRoza)
        )} — ${escapeHtml(T.result.qazaRozaNote)}</div>`
      : "";

    list.innerHTML = res.explanations.map((e) => `<li>${escapeHtml(e)}</li>`).join("");
    const existingCallout = card.querySelector(".qaza-callout");
    if (existingCallout) existingCallout.remove();
    if (qazaCallout) {
      card.querySelector(".explanation-box").insertAdjacentHTML("afterend", qazaCallout);
    }

    saveBtn.textContent = isSaved ? T.result.alreadySaved : T.result.saveToHistory;
    saveBtn.disabled = Boolean(isSaved);

    const summary = buildShareSummary(res);
    waBtn.href = `https://wa.me/?text=${encodeURIComponent(summary)}`;
    waBtn.classList.remove("disabled-link");
    waBtn.removeAttribute("aria-disabled");
    shareBox.classList.toggle("complex-highlight", Boolean(res.isComplexCase));
    shareHint.classList.toggle("hidden", !res.isComplexCase);

    card.classList.remove("hidden");
  }

  function persistLastCalendarResult(res) {
    lastCalendarResult = res;
    safeSetJSON(STORAGE_LAST_RESULT, {
      type: res.type,
      isqaatLimbStatus: res.isqaatLimbStatus || "",
      startISO: res.startISO,
      endISO: res.endISO,
      startFormatted: res.startFormatted,
      endFormatted: res.endFormatted,
      totalDays: res.totalDays,
      haizDays: res.haizDays !== undefined ? res.haizDays : null,
      nifasDays: res.nifasDays !== undefined ? res.nifasDays : null,
      istihazaDays: res.istihazaDays !== undefined ? res.istihazaDays : null,
      isComplexCase: Boolean(res.isComplexCase),
      segments: Array.isArray(res.segments) ? res.segments : null,
      isRamadan: Boolean(res.isRamadan),
      qazaRoza: res.qazaRoza !== undefined ? res.qazaRoza : null,
      statusText: res.statusText
    });
  }

  function saveResultToHistory(res, options) {
    const silent = options && options.silent;
    if (!res) return false;
    const items = loadHistory();
    items.unshift({
      id: generateUniqueId(),
      type: res.type,
      isqaatLimbStatus: res.isqaatLimbStatus || "",
      startISO: res.startISO,
      endISO: res.endISO,
      startTime: res.startTime || "",
      endTime: res.endTime || "",
      elapsedHours: res.elapsedHours !== undefined ? res.elapsedHours : null,
      durationText: res.durationText || "",
      startFormatted: res.startFormatted,
      endFormatted: res.endFormatted,
      totalDays: res.totalDays,
      haizDays: res.haizDays !== undefined ? res.haizDays : null,
      nifasDays: res.nifasDays !== undefined ? res.nifasDays : null,
      istihazaDays: res.istihazaDays !== undefined ? res.istihazaDays : null,
      isComplexCase: Boolean(res.isComplexCase),
      segments: Array.isArray(res.segments) ? res.segments : null,
      isRamadan: Boolean(res.isRamadan),
      qazaRoza: res.qazaRoza !== undefined ? res.qazaRoza : null,
      statusText: res.statusText,
      notes: res.notes || "",
      rawInputs: res.rawInputs || null
    });
    const ok = saveHistory(items);
    if (ok && !silent) {
      showToast(T.result.savedToast);
    }
    return ok;
  }

  function buildCalendarDayMap() {
    const dayMap = new Map();
    function ensureDay(iso) {
      if (!dayMap.has(iso)) {
        dayMap.set(iso, { status: null, entries: [], bookmarks: [] });
      }
      return dayMap.get(iso);
    }

    // Collect saved history entries (backward-compatible with DD-MM-YYYY old records)
    const rawCycles = loadHistory()
      .map((item) => {
        const start = item.startISO ? F.parseISODate(item.startISO) : parseDDMMYYYYFallback(item.startFormatted);
        const end = item.endISO ? F.parseISODate(item.endISO) : parseDDMMYYYYFallback(item.endFormatted);
        if (!start || !end) return null;
        return Object.assign({}, item, { startDate: start, endDate: end });
      })
      .filter(Boolean);

    // If no history entries exist yet, show lastCalendarResult so calendar still feels alive
    if (!rawCycles.length && lastCalendarResult && lastCalendarResult.startDate && lastCalendarResult.endDate) {
      rawCycles.push(lastCalendarResult);
    }

    // Sort chronologically ascending for purity gap calculation
    rawCycles.sort((a, b) => a.startDate - b.startDate);

    // Mark Purity (Tuhr) intervals between consecutive non-complex cycles
    for (let i = 0; i < rawCycles.length - 1; i++) {
      const prev = rawCycles[i];
      const next = rawCycles[i + 1];
      if (prev.isComplexCase || next.isComplexCase) continue;
      const gap = F.diffDaysInclusive(prev.endDate, next.startDate) - 2;
      if (gap > 0) {
        const statusKey = gap < 15 ? "short-purity" : "purity";
        for (let g = 1; g <= gap; g++) {
          const d = F.addDays(prev.endDate, g);
          const cell = ensureDay(F.formatISO(d));
          if (!cell.status) cell.status = statusKey;
        }
      }
    }

    // Mark cycle days (prefer structured `segments` for exact 240h/960h & Qaida 1-3 splits)
    rawCycles.forEach((cyc) => {
      if (Array.isArray(cyc.segments) && cyc.segments.length) {
        cyc.segments.forEach((seg) => {
          const sStart = F.parseISODate(seg.startISO);
          const sEnd = F.parseISODate(seg.endISO);
          if (!sStart || !sEnd || sEnd < sStart) return;
          const len = F.diffDaysInclusive(sStart, sEnd);
          for (let i = 0; i < len; i++) {
            const d = F.addDays(sStart, i);
            const cell = ensureDay(F.formatISO(d));
            cell.status = seg.kind || "complex";
            if (!cell.entries.includes(cyc)) cell.entries.push(cyc);
          }
        });
        return;
      }

      // Backward-compatible fallback for older saved History records without `segments`
      const isComplex = Boolean(cyc.isComplexCase);
      const isNifasLike = cyc.type === "nifas" || (cyc.type === "isqaat" && cyc.isqaatLimbStatus === "formed");
      const primaryDays = isNifasLike ? (cyc.nifasDays || 0) : (cyc.haizDays || 0);
      const total = cyc.totalDays || F.diffDaysInclusive(cyc.startDate, cyc.endDate);

      for (let i = 0; i < total; i++) {
        const d = F.addDays(cyc.startDate, i);
        const cell = ensureDay(F.formatISO(d));
        if (isComplex) {
          cell.status = "complex";
        } else if (i < primaryDays) {
          cell.status = isNifasLike ? "nifas" : "haiz";
        } else {
          cell.status = "istihaza";
        }
        cell.entries.push(cyc);
      }
    });

    // Attach bookmarks
    loadBookmarks().forEach((bm) => {
      const d = bm.dateISO ? F.parseISODate(bm.dateISO) : parseDDMMYYYYFallback(bm.dateFormatted);
      if (!d) return;
      const cell = ensureDay(F.formatISO(d));
      cell.bookmarks.push(bm);
    });

    return dayMap;
  }

  function getHijriShortDay(date) {
    const str = F.formatHijri(date, settings.language, settings.hijriOffset);
    const m = str.match(/\d+/);
    return m ? m[0] : "";
  }

  function renderCalendar() {
    const monthTitle = document.getElementById("cal-month-title");
    const weekdaysEl = document.getElementById("cal-weekdays");
    const container = document.getElementById("calendar-container");
    const detailEl = document.getElementById("cal-day-detail");
    detailEl.classList.add("hidden");

    const locale = settings.language === "ur" ? "ur-PK" : "en-GB";
    const headerDate = new Date(calYear, calMonth, 1);
    try {
      monthTitle.textContent = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(headerDate);
    } catch (e) {
      monthTitle.textContent = `${calMonth + 1}-${calYear}`;
    }

    const weekdayNames = settings.language === "ur"
      ? ["اتوار", "پیر", "منگل", "بدھ", "جمعرات", "جمعہ", "ہفتہ"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    weekdaysEl.innerHTML = weekdayNames.map((w) => `<div class="cal-weekday">${escapeHtml(w)}</div>`).join("");

    const dayMap = buildCalendarDayMap();
    const firstWeekday = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const todayISO = F.formatISO(new Date());

    let html = "";
    for (let b = 0; b < firstWeekday; b++) {
      html += `<div class="cal-cell empty"></div>`;
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(calYear, calMonth, day);
      const iso = F.formatISO(d);
      const info = dayMap.get(iso);
      const classes = ["cal-cell"];
      if (iso === todayISO) classes.push("today");
      if (info && info.status) classes.push(info.status);

      const hijriBadge = settings.showHijri
        ? `<span class="cal-hijri-num ltr-num">${escapeHtml(getHijriShortDay(d))}</span>`
        : "";
      const bmDot = info && info.bookmarks.length ? `<span class="cal-bm-dot"></span>` : "";

      html += `
        <button type="button" class="${classes.join(" ")}" data-cal-iso="${iso}">
          <span class="cal-day-num ltr-num">${day}</span>
          ${hijriBadge}
          ${bmDot}
        </button>
      `;
    }

    container.innerHTML = html;
    container.querySelectorAll("[data-cal-iso]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const iso = btn.getAttribute("data-cal-iso");
        const d = F.parseISODate(iso);
        const info = dayMap.get(iso);
        renderDayDetail(d, info);
      });
    });
  }

  function renderDayDetail(date, info) {
    const detailEl = document.getElementById("cal-day-detail");
    if (!date) return;
    const hijriStr = settings.showHijri ? F.formatHijri(date, settings.language, settings.hijriOffset) : "";
    let bodyHtml = "";

    if (info && info.status) {
      const statusMap = {
        haiz: T.calendar.legendHaiz,
        nifas: T.calendar.legendNifas,
        istihaza: T.calendar.legendIstihaza,
        purity: T.calendar.legendPurity,
        "short-purity": T.calendar.legendShortPurity,
        complex: T.calendar.legendComplex
      };
      bodyHtml += `<p><span class="legend-badge badge-${escapeHtml(info.status)}">${escapeHtml(statusMap[info.status] || info.status)}</span></p>`;
    }

    if (info && info.entries.length) {
      bodyHtml += info.entries
        .map((e) => {
          const notePart = e.notes ? `<div>${escapeHtml(T.history.notesPrefix)} ${escapeHtml(e.notes)}</div>` : "";
          return `<div class="history-item" style="margin-top:0.5rem;"><strong>${escapeHtml(getTypeLabel(e.type))}</strong>: ${escapeHtml(e.statusText)}${notePart}</div>`;
        })
        .join("");
    }

    if (info && info.bookmarks.length) {
      bodyHtml += info.bookmarks
        .map((bm) => `<div class="history-item" style="margin-top:0.5rem;"><strong>${escapeHtml(T.calendar.legendBookmark)}:</strong> ${escapeHtml(bm.note)}</div>`)
        .join("");
    }

    if (!bodyHtml) {
      bodyHtml = `<p class="hint-text" style="margin:0;">${escapeHtml(T.calendar.detailEmpty)}</p>`;
    }

    detailEl.innerHTML = `
      <h4>${escapeHtml(T.calendar.detailTitle)}: <span class="ltr-num">${escapeHtml(F.formatDDMMYYYY(date))}</span>${hijriStr ? ` (${escapeHtml(hijriStr)})` : ""}</h4>
      ${bodyHtml}
    `;
    detailEl.classList.remove("hidden");
  }

  function generateUniqueId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function localizeEntry(item) {
    if (!item || !item.rawInputs) return item;
    const inp = Object.assign({}, item.rawInputs, {
      lang: settings.language,
      hijriOffset: settings.hijriOffset
    });
    let recomputed = null;
    if (item.type === "haiz") recomputed = F.calculateHaiz(inp);
    else if (item.type === "nifas") recomputed = F.calculateNifas(inp);
    else if (item.type === "isqaat") recomputed = F.calculateIsqaat(inp);
    if (!recomputed || recomputed.error) return item;
    return Object.assign({}, item, recomputed, { id: item.id });
  }

  function renderHistory() {
    const list = document.getElementById("history-list");
    const items = loadHistory();
    if (!items.length) {
      list.innerHTML = `<p class="hint-text">${escapeHtml(T.history.empty)}</p>`;
      return;
    }
    list.innerHTML = items
      .map((raw) => {
        const item = localizeEntry(raw);
        const typeLabel = getTypeLabel(item.type);
        const startTimePart = item.startTime ? ` ${item.startTime}` : "";
        const endTimePart = item.endTime ? ` ${item.endTime}` : "";
        const durPart = item.durationText ? ` (${item.durationText})` : item.elapsedHours !== null && item.elapsedHours !== undefined ? ` / ${item.elapsedHours}h` : "";
        const qazaPart = item.isRamadan
          ? `<div>${escapeHtml(T.result.qazaRozaLabel)}: <span class="ltr-num">${escapeHtml(item.isComplexCase || item.qazaRoza === null ? T.result.qazaRozaComplex : item.qazaRoza)}</span></div>`
          : "";
        const notesPart = item.notes ? `<div>${escapeHtml(T.history.notesPrefix)} ${escapeHtml(item.notes)}</div>` : "";
        return `
      <div class="history-item">
        <strong>${escapeHtml(typeLabel)}</strong>
        <div>${escapeHtml(T.history.dateRange)}: <span class="ltr-num">${escapeHtml(item.startFormatted + startTimePart)} — ${escapeHtml(item.endFormatted + endTimePart)}</span></div>
        <div>${escapeHtml(T.history.daysSummary)}: ${escapeHtml(item.statusText)} (${escapeHtml(T.result.totalDays)}: <span class="ltr-num">${escapeHtml(item.totalDays + durPart)}</span>)</div>
        ${qazaPart}
        ${notesPart}
      </div>
    `;
      })
      .join("");
  }

  function renderBookmarks() {
    const list = document.getElementById("bookmarks-list");
    const items = loadBookmarks();
    if (!items.length) {
      list.innerHTML = `<p class="hint-text">${escapeHtml(T.bookmarks.empty)}</p>`;
      return;
    }
    list.innerHTML = items
      .map((bm) => {
        const d = bm.dateISO ? F.parseISODate(bm.dateISO) : parseDDMMYYYYFallback(bm.dateFormatted);
        const hijriStr = d
          ? F.formatHijri(d, settings.language, settings.hijriOffset)
          : bm.hijri || "";
        return `
      <div class="history-item" style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;">
        <div>
          <strong class="ltr-num">${escapeHtml(bm.dateFormatted)}</strong>${settings.showHijri && hijriStr ? ` (${escapeHtml(hijriStr)})` : ""}
          <div>${escapeHtml(bm.note)}</div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-bm-del="${escapeHtml(bm.id)}">${escapeHtml(T.bookmarks.deleteBtn)}</button>
      </div>
    `;
      })
      .join("");
    list.querySelectorAll("[data-bm-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = String(btn.getAttribute("data-bm-del"));
        const next = items.filter((x) => String(x.id) !== id);
        saveBookmarks(next);
        renderBookmarks();
        renderCalendar();
      });
    });
  }

  function syncFirstTimeToggle(checkboxId, habitInputId) {
    const cb = document.getElementById(checkboxId);
    const input = document.getElementById(habitInputId);
    if (!cb || !input) return;
    input.disabled = cb.checked;
    if (cb.checked) input.value = "";
  }

  function syncRamadanToggle(checkboxId, wrapId, overrideId) {
    const cb = document.getElementById(checkboxId);
    const wrap = document.getElementById(wrapId);
    const ov = document.getElementById(overrideId);
    if (!cb || !wrap) return;
    wrap.classList.toggle("hidden", !cb.checked);
    if (!cb.checked && ov) ov.value = "";
  }

  function clearWhatsappLink(prefix) {
    const waBtn = document.getElementById(`btn-${prefix}-whatsapp`);
    if (!waBtn) return;
    waBtn.removeAttribute("href");
    waBtn.classList.add("disabled-link");
    waBtn.setAttribute("aria-disabled", "true");
  }

  function syncIsqaatBounds() {
    const limb = document.getElementById("isqaat-limb").value;
    const habitInput = document.getElementById("isqaat-habit");
    const habitLabel = document.getElementById("lbl-isqaat-habit");
    const habitNote = document.getElementById("isqaat-habit-note");
    const firstTimeCb = document.getElementById("isqaat-first-time");
    const qazaInput = document.getElementById("isqaat-qaza-override");

    if (limb === "unformed") {
      habitInput.min = "3";
      habitInput.max = "10";
      habitInput.placeholder = T.isqaatForm.habitPlaceholderUnformed;
      habitLabel.textContent = T.isqaatForm.habitLabelUnformed;
      habitInput.disabled = firstTimeCb.checked;
      habitNote.classList.add("hidden");
      qazaInput.max = "10";
    } else if (limb === "unsure") {
      habitInput.value = "";
      habitInput.disabled = true;
      habitLabel.textContent = T.isqaatForm.habitLabelUnsure;
      habitNote.textContent = T.isqaatForm.habitUnsureNote;
      habitNote.classList.remove("hidden");
      qazaInput.max = "40";
    } else {
      habitInput.min = "1";
      habitInput.max = "40";
      habitInput.placeholder = T.isqaatForm.habitPlaceholderFormed;
      habitLabel.textContent = limb === "formed" ? T.isqaatForm.habitLabelFormed : T.isqaatForm.habitLabel;
      habitInput.disabled = firstTimeCb.checked;
      habitNote.classList.add("hidden");
      qazaInput.max = "40";
    }
  }

  function setupEvents() {
    document.getElementById("btn-sw-reload").addEventListener("click", () => {
      if (typeof window.__triggerSwReload === "function") {
        window.__triggerSwReload();
      } else {
        window.location.reload();
      }
    });

    document.getElementById("mobile-menu-btn").addEventListener("click", () => {
      const open = document.getElementById("sidebar-nav").classList.toggle("open");
      document.getElementById("mobile-menu-btn").setAttribute("aria-expanded", String(open));
    });

    document.querySelectorAll(".nav-item, .bottom-nav-btn[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    document.querySelectorAll("[data-goto]").forEach((el) => {
      el.addEventListener("click", () => switchView(el.dataset.goto));
      if (el.classList.contains("action-card")) {
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            switchView(el.dataset.goto);
          }
        });
      }
    });

    const moreDrawer = document.getElementById("mobile-more-drawer");
    const moreBtn = document.getElementById("bnav-more");
    moreBtn.addEventListener("click", () => {
      const hidden = moreDrawer.classList.toggle("hidden");
      moreBtn.setAttribute("aria-expanded", String(!hidden));
    });
    moreDrawer.addEventListener("click", (e) => {
      if (e.target === moreDrawer) {
        moreDrawer.classList.add("hidden");
        moreBtn.setAttribute("aria-expanded", "false");
      }
    });

    ["haiz-start", "haiz-end", "haiz-prev-start", "haiz-prev-end", "nifas-start", "nifas-end", "isqaat-start", "isqaat-end", "bm-date"].forEach((id) => {
      document.getElementById(id).addEventListener("change", () => updateDatePreview(id, `${id}-preview`));
    });

    document.getElementById("isqaat-limb").addEventListener("change", syncIsqaatBounds);

    ["haiz", "nifas", "isqaat"].forEach((prefix) => {
      document.getElementById(`${prefix}-first-time`).addEventListener("change", () => {
        syncFirstTimeToggle(`${prefix}-first-time`, `${prefix}-habit`);
      });
      document.getElementById(`${prefix}-ramadan`).addEventListener("change", () => {
        syncRamadanToggle(`${prefix}-ramadan`, `${prefix}-ramadan-override-wrap`, `${prefix}-qaza-override`);
      });
    });

    // Calendar month navigation
    document.getElementById("btn-cal-prev").addEventListener("click", () => {
      calMonth -= 1;
      if (calMonth < 0) { calMonth = 11; calYear -= 1; }
      renderCalendar();
    });
    document.getElementById("btn-cal-today").addEventListener("click", () => {
      const now = new Date();
      calYear = now.getFullYear();
      calMonth = now.getMonth();
      renderCalendar();
    });
    document.getElementById("btn-cal-next").addEventListener("click", () => {
      calMonth += 1;
      if (calMonth > 11) { calMonth = 0; calYear += 1; }
      renderCalendar();
    });

    // Haiz Form
    document.getElementById("haiz-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const errBox = document.getElementById("haiz-error");
      errBox.classList.add("hidden");

      const res = F.calculateHaiz({
        startStr: document.getElementById("haiz-start").value,
        endStr: document.getElementById("haiz-end").value,
        startTime: document.getElementById("haiz-start-time").value,
        endTime: document.getElementById("haiz-end-time").value,
        previousHabit: document.getElementById("haiz-habit").value,
        purityDays: document.getElementById("haiz-purity").value,
        prevHaizStart: document.getElementById("haiz-prev-start").value,
        prevHaizEnd: document.getElementById("haiz-prev-end").value,
        tuhrHabit: document.getElementById("haiz-tuhr-habit").value,
        isFirstTime: document.getElementById("haiz-first-time").checked,
        isRamadan: document.getElementById("haiz-ramadan").checked,
        qazaOverride: document.getElementById("haiz-qaza-override").value,
        notes: document.getElementById("haiz-notes").value,
        lang: settings.language,
        hijriOffset: settings.hijriOffset
      });

      if (res.error) {
        errBox.textContent = res.error;
        errBox.classList.remove("hidden");
        document.getElementById("haiz-result-card").classList.add("hidden");
        return;
      }

      lastHaizResult = res;
      lastHaizSaved = false;
      persistLastCalendarResult(res);
      renderResult("haiz", res, lastHaizSaved);
      showToast(T.messages.haizReady);
    });

    document.getElementById("btn-haiz-reset").addEventListener("click", () => {
      document.getElementById("haiz-form").reset();
      syncFirstTimeToggle("haiz-first-time", "haiz-habit");
      syncRamadanToggle("haiz-ramadan", "haiz-ramadan-override-wrap", "haiz-qaza-override");
      document.getElementById("haiz-error").classList.add("hidden");
      document.getElementById("haiz-result-card").classList.add("hidden");
      document.getElementById("haiz-start-preview").textContent = "";
      document.getElementById("haiz-end-preview").textContent = "";
      document.getElementById("haiz-prev-start-preview").textContent = "";
      document.getElementById("haiz-prev-end-preview").textContent = "";
      clearWhatsappLink("haiz");
      lastHaizResult = null;
      lastHaizSaved = false;
    });

    document.getElementById("btn-haiz-save").addEventListener("click", () => {
      if (!lastHaizResult || lastHaizSaved) return;
      if (saveResultToHistory(lastHaizResult, { silent: false })) {
        lastHaizSaved = true;
        renderResult("haiz", lastHaizResult, true);
      }
    });

    document.getElementById("btn-haiz-copy").addEventListener("click", () => {
      if (!lastHaizResult) return;
      copyTextToClipboard(buildShareSummary(lastHaizResult));
    });

    // Nifas Form
    document.getElementById("nifas-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const errBox = document.getElementById("nifas-error");
      errBox.classList.add("hidden");

      const res = F.calculateNifas({
        startStr: document.getElementById("nifas-start").value,
        endStr: document.getElementById("nifas-end").value,
        startTime: document.getElementById("nifas-start-time").value,
        endTime: document.getElementById("nifas-end-time").value,
        previousHabit: document.getElementById("nifas-habit").value,
        isFirstTime: document.getElementById("nifas-first-time").checked,
        isRamadan: document.getElementById("nifas-ramadan").checked,
        qazaOverride: document.getElementById("nifas-qaza-override").value,
        notes: document.getElementById("nifas-notes").value,
        lang: settings.language,
        hijriOffset: settings.hijriOffset
      });

      if (res.error) {
        errBox.textContent = res.error;
        errBox.classList.remove("hidden");
        document.getElementById("nifas-result-card").classList.add("hidden");
        return;
      }

      lastNifasResult = res;
      lastNifasSaved = false;
      persistLastCalendarResult(res);
      renderResult("nifas", res, lastNifasSaved);
      showToast(T.messages.nifasReady);
    });

    document.getElementById("btn-nifas-reset").addEventListener("click", () => {
      document.getElementById("nifas-form").reset();
      syncFirstTimeToggle("nifas-first-time", "nifas-habit");
      syncRamadanToggle("nifas-ramadan", "nifas-ramadan-override-wrap", "nifas-qaza-override");
      document.getElementById("nifas-error").classList.add("hidden");
      document.getElementById("nifas-result-card").classList.add("hidden");
      document.getElementById("nifas-start-preview").textContent = "";
      document.getElementById("nifas-end-preview").textContent = "";
      clearWhatsappLink("nifas");
      lastNifasResult = null;
      lastNifasSaved = false;
    });

    document.getElementById("btn-nifas-save").addEventListener("click", () => {
      if (!lastNifasResult || lastNifasSaved) return;
      if (saveResultToHistory(lastNifasResult, { silent: false })) {
        lastNifasSaved = true;
        renderResult("nifas", lastNifasResult, true);
      }
    });

    document.getElementById("btn-nifas-copy").addEventListener("click", () => {
      if (!lastNifasResult) return;
      copyTextToClipboard(buildShareSummary(lastNifasResult));
    });

    // Isqaat Form
    document.getElementById("isqaat-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const errBox = document.getElementById("isqaat-error");
      errBox.classList.add("hidden");

      const res = F.calculateIsqaat({
        startStr: document.getElementById("isqaat-start").value,
        endStr: document.getElementById("isqaat-end").value,
        startTime: document.getElementById("isqaat-start-time").value,
        endTime: document.getElementById("isqaat-end-time").value,
        limbStatus: document.getElementById("isqaat-limb").value,
        previousHabit: document.getElementById("isqaat-habit").value,
        purityDays: document.getElementById("isqaat-purity").value,
        isFirstTime: document.getElementById("isqaat-first-time").checked,
        isRamadan: document.getElementById("isqaat-ramadan").checked,
        qazaOverride: document.getElementById("isqaat-qaza-override").value,
        notes: document.getElementById("isqaat-notes").value,
        lang: settings.language,
        hijriOffset: settings.hijriOffset
      });

      if (res.error) {
        errBox.textContent = res.error;
        errBox.classList.remove("hidden");
        document.getElementById("isqaat-result-card").classList.add("hidden");
        return;
      }

      lastIsqaatResult = res;
      lastIsqaatSaved = false;
      persistLastCalendarResult(res);
      renderResult("isqaat", res, lastIsqaatSaved);
      showToast(T.messages.isqaatReady);
    });

    document.getElementById("btn-isqaat-reset").addEventListener("click", () => {
      document.getElementById("isqaat-form").reset();
      syncFirstTimeToggle("isqaat-first-time", "isqaat-habit");
      syncRamadanToggle("isqaat-ramadan", "isqaat-ramadan-override-wrap", "isqaat-qaza-override");
      document.getElementById("isqaat-error").classList.add("hidden");
      document.getElementById("isqaat-result-card").classList.add("hidden");
      syncIsqaatBounds();
      document.getElementById("isqaat-start-preview").textContent = "";
      document.getElementById("isqaat-end-preview").textContent = "";
      clearWhatsappLink("isqaat");
      lastIsqaatResult = null;
      lastIsqaatSaved = false;
    });

    document.getElementById("btn-isqaat-save").addEventListener("click", () => {
      if (!lastIsqaatResult || lastIsqaatSaved) return;
      if (saveResultToHistory(lastIsqaatResult, { silent: false })) {
        lastIsqaatSaved = true;
        renderResult("isqaat", lastIsqaatResult, true);
      }
    });

    document.getElementById("btn-isqaat-copy").addEventListener("click", () => {
      if (!lastIsqaatResult) return;
      copyTextToClipboard(buildShareSummary(lastIsqaatResult));
    });

    // Clear History with confirm()
    document.getElementById("btn-clear-history").addEventListener("click", () => {
      if (!loadHistory().length) return;
      if (!window.confirm(T.messages.confirmClearHistory)) return;
      saveHistory([]);
      renderHistory();
      renderCalendar();
      showToast(T.messages.historyCleared);
    });

    // Settings
    document.getElementById("btn-save-settings").addEventListener("click", () => {
      settings.showHijri = document.getElementById("setting-hijri").checked;
      settings.hijriOffset = normalizeHijriOffset(document.getElementById("setting-hijri-offset").value);
      settings.fontSize = document.getElementById("setting-font").value === "large" ? "large" : "normal";
      settings.darkMode = document.getElementById("setting-dark-mode").checked;
      const langVal = document.getElementById("setting-lang").value;
      settings.language = langVal === "en" || langVal === "ur" ? langVal : "roman-urdu";
      saveSettings();
      applySettings();
      bindStaticText();
      syncIsqaatBounds();
      if (lastHaizResult) {
        lastHaizResult = localizeEntry(lastHaizResult);
        renderResult("haiz", lastHaizResult, lastHaizSaved);
      }
      if (lastNifasResult) {
        lastNifasResult = localizeEntry(lastNifasResult);
        renderResult("nifas", lastNifasResult, lastNifasSaved);
      }
      if (lastIsqaatResult) {
        lastIsqaatResult = localizeEntry(lastIsqaatResult);
        renderResult("isqaat", lastIsqaatResult, lastIsqaatSaved);
      }
      renderCalendar();
      renderHistory();
      renderBookmarks();
      showToast(T.messages.settingsSaved);
    });

    // Bookmarks Events
    document.getElementById("bookmark-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const errBox = document.getElementById("bm-error");
      errBox.classList.add("hidden");
      const dateStr = document.getElementById("bm-date").value;
      const note = document.getElementById("bm-note").value.trim();
      const d = F.parseISODate(dateStr);
      if (!d || !note) {
        errBox.textContent = T.bookmarks.errMissing;
        errBox.classList.remove("hidden");
        return;
      }
      const items = loadBookmarks();
      items.unshift({
        id: generateUniqueId(),
        dateISO: F.formatISO(d),
        dateFormatted: F.formatDDMMYYYY(d),
        hijri: F.formatHijri(d, settings.language, settings.hijriOffset),
        note
      });
      saveBookmarks(items);
      document.getElementById("bookmark-form").reset();
      document.getElementById("bm-date-preview").textContent = "";
      renderBookmarks();
      renderCalendar();
      showToast(T.bookmarks.savedToast);
    });

    // Masla Checker (Date Case Analyzer) Events
    document.getElementById("btn-ask-ai-example").addEventListener("click", () => {
      document.getElementById("ask-ai-input").value = T.askAi.sampleText;
      document.getElementById("ask-ai-error").classList.add("hidden");
    });

    document.getElementById("btn-ask-ai-clear").addEventListener("click", () => {
      document.getElementById("ask-ai-input").value = "";
      document.getElementById("ask-ai-error").classList.add("hidden");
      document.getElementById("ask-ai-result-card").classList.add("hidden");
    });

    document.getElementById("ask-ai-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const errBox = document.getElementById("ask-ai-error");
      const resCard = document.getElementById("ask-ai-result-card");
      errBox.classList.add("hidden");

      const text = document.getElementById("ask-ai-input").value;
      const out = window.AskAIAnalyzer.analyze(text, settings.language, settings.hijriOffset);

      if (out.error) {
        errBox.textContent = out.error;
        errBox.classList.remove("hidden");
        resCard.classList.add("hidden");
        return;
      }

      document.getElementById("ask-ai-summary-text").innerHTML = formatWithLtrDates(out.summary);
      document.getElementById("ask-ai-namaz-text").textContent = out.namazNote;
      document.getElementById("ask-ai-episodes-list").innerHTML = out.episodes
        .map(
          (ep) => `
        <div class="faq-item">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.4rem;">
            <h4 style="margin:0;">${formatWithLtrDates(ep.title)}</h4>
            <span class="legend-badge ${escapeHtml(ep.badgeClass)}">${escapeHtml(ep.badge)}</span>
          </div>
          <p>${formatWithLtrDates(ep.explanation)}</p>
        </div>
      `
        )
        .join("");

      resCard.classList.remove("hidden");
    });

    // Escape key closes mobile drawer & calendar day detail
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.getElementById("sidebar-nav").classList.remove("open");
        document.getElementById("mobile-menu-btn").setAttribute("aria-expanded", "false");
        document.getElementById("mobile-more-drawer").classList.add("hidden");
        document.getElementById("bnav-more").setAttribute("aria-expanded", "false");
        document.getElementById("cal-day-detail").classList.add("hidden");
      }
    });

    // PIN Lock Events
    document.getElementById("pin-settings-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (loadPinRecord()) {
        handleChangePin();
      } else {
        handleSetPin();
      }
    });
    document.getElementById("btn-pin-disable").addEventListener("click", handleDisablePin);
    document.getElementById("pin-unlock-form").addEventListener("submit", handleUnlockPin);
    document.getElementById("btn-pin-forgot").addEventListener("click", handleForgotPin);

    // App Share button
    document.getElementById("btn-share-app").addEventListener("click", () => {
      const shareUrl = "https://sajjadirfan.github.io/masaile-khawateen/";
      if (navigator.share) {
        navigator.share({
          title: T.app.title,
          text: T.appShare.shareText,
          url: shareUrl
        }).catch(() => {});
      } else {
        copyTextToClipboard(`${T.appShare.shareText} ${shareUrl}`);
      }
    });

    // Backup Events
    document.getElementById("btn-backup-export").addEventListener("click", handleExportBackup);
    document.getElementById("backup-import-file").addEventListener("change", handleImportFileSelect);
    document.getElementById("btn-backup-merge").addEventListener("click", () => applyPendingBackup("merge"));
    document.getElementById("btn-backup-replace").addEventListener("click", () => applyPendingBackup("replace"));
    document.getElementById("btn-backup-cancel").addEventListener("click", clearPendingBackup);

    // Stop active voice dictation on any form submit/reset or clear
    document.querySelectorAll("form").forEach((fm) => {
      fm.addEventListener("submit", stopActiveDictation);
    });
    ["btn-haiz-reset", "btn-nifas-reset", "btn-isqaat-reset", "btn-ask-ai-clear"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", stopActiveDictation);
    });

    setupVoiceDictation();
  }

  function getSpeechRecognitionCtor() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }

  function stopActiveDictation() {
    if (activeRecognition) {
      try { activeRecognition.stop(); } catch (e) {}
      activeRecognition = null;
    }
    if (activeMicBtn) {
      activeMicBtn.classList.remove("listening");
      activeMicBtn.textContent = `🎤 ${T.voice.micBtn}`;
      activeMicBtn.setAttribute("aria-label", T.voice.micBtn);
      activeMicBtn.setAttribute("aria-pressed", "false");
      activeMicBtn = null;
    }
    if (activeMicStatus) {
      activeMicStatus.classList.add("hidden");
      activeMicStatus.classList.remove("error");
      activeMicStatus.textContent = "";
      activeMicStatus = null;
    }
  }

  function appendSpeechWithLimit(inputEl, transcript) {
    const clean = String(transcript || "").trim();
    if (!clean) return { appended: false, truncated: false };
    const existing = inputEl.value;
    const sep = existing && !/\s$/.test(existing) ? " " : "";
    const maxLen = inputEl.maxLength > 0 ? inputEl.maxLength : Infinity;
    const combined = existing + sep + clean;
    if (combined.length > maxLen) {
      inputEl.value = combined.slice(0, maxLen);
      return { appended: true, truncated: true };
    }
    inputEl.value = combined;
    return { appended: true, truncated: false };
  }

  function setupVoiceDictation() {
    const Ctor = getSpeechRecognitionCtor();
    const micBtns = document.querySelectorAll(".btn-mic");
    const langSelect = document.getElementById("ask-ai-mic-lang");
    if (!Ctor) {
      micBtns.forEach((btn) => {
        btn.classList.add("hidden");
        btn.title = T.voice.unsupported;
      });
      if (langSelect) langSelect.classList.add("hidden");
      return;
    }

    micBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (activeMicBtn === btn) {
          stopActiveDictation();
          return;
        }
        stopActiveDictation();

        const targetId = btn.getAttribute("data-mic-target");
        const statusId = btn.getAttribute("data-mic-status");
        const inputEl = document.getElementById(targetId);
        const statusEl = document.getElementById(statusId);
        if (!inputEl) return;

        // Safe language mapping: only en-IN (Latin script) or ur-PK (Urdu script)
        let micLang = settings.language === "ur" ? "ur-PK" : "en-IN";
        if (targetId === "ask-ai-input" && langSelect) {
          micLang = langSelect.value === "ur-PK" ? "ur-PK" : "en-IN";
        }

        const rec = new Ctor();
        rec.lang = micLang;
        rec.interimResults = true;
        rec.continuous = true;

        activeRecognition = rec;
        activeMicBtn = btn;
        activeMicStatus = statusEl;

        btn.classList.add("listening");
        btn.textContent = `⏹ ${T.voice.stopBtn}`;
        btn.setAttribute("aria-label", T.voice.stopBtn);
        btn.setAttribute("aria-pressed", "true");
        if (statusEl) {
          statusEl.classList.remove("hidden", "error");
          statusEl.textContent = T.voice.listening;
        }

        rec.onresult = (ev) => {
          let finalText = "";
          let interimText = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const res = ev.results[i];
            if (!res || !res[0]) continue;
            if (res.isFinal) finalText += res[0].transcript + " ";
            else interimText += res[0].transcript;
          }
          if (finalText.trim()) {
            const out = appendSpeechWithLimit(inputEl, finalText);
            if (out.truncated && statusEl) {
              statusEl.classList.add("error");
              statusEl.textContent = T.voice.maxLengthReached;
              stopActiveDictation();
              showToast(T.voice.maxLengthReached);
              return;
            }
          }
          if (statusEl) {
            statusEl.classList.remove("error");
            statusEl.textContent = interimText.trim()
              ? `${T.voice.listening} — ${interimText.trim()}`
              : T.voice.listening;
          }
        };

        rec.onerror = (ev) => {
          const code = ev && ev.error ? ev.error : "";
          let msg = T.voice.errGeneric;
          if (code === "not-allowed" || code === "service-not-allowed") msg = T.voice.errPermission;
          else if (code === "network") msg = T.voice.errNetwork;
          else if (code === "no-speech") msg = T.voice.errNoSpeech;
          const sEl = statusEl;
          stopActiveDictation();
          if (sEl) {
            sEl.classList.remove("hidden");
            sEl.classList.add("error");
            sEl.textContent = msg;
          }
          showToast(msg);
        };

        rec.onend = () => {
          if (activeRecognition === rec) {
            stopActiveDictation();
          }
        };

        try {
          rec.start();
        } catch (err) {
          stopActiveDictation();
          showToast(T.voice.errGeneric);
        }
      });
    });
  }

  function hasWebCrypto() {
    return Boolean(window.crypto && window.crypto.subtle && window.crypto.getRandomValues);
  }

  function loadPinRecord() {
    const rec = safeGetJSON(STORAGE_PIN, null);
    if (!rec || typeof rec !== "object" || typeof rec.salt !== "string" || typeof rec.hash !== "string") return null;
    return rec;
  }

  function bytesToHex(bytes) {
    return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  async function hashPin(pin, saltHex) {
    const enc = new TextEncoder();
    const data = enc.encode(`${saltHex}:${pin}`);
    const buf = await window.crypto.subtle.digest("SHA-256", data);
    return bytesToHex(new Uint8Array(buf));
  }

  function generateSaltHex() {
    const arr = new Uint8Array(16);
    window.crypto.getRandomValues(arr);
    return bytesToHex(arr);
  }

  function loadLockoutState() {
    const raw = safeGetJSON(STORAGE_PIN_LOCKOUT, null);
    if (!raw || typeof raw !== "object") return { failedAttempts: 0, lockedUntil: 0 };
    return {
      failedAttempts: typeof raw.failedAttempts === "number" ? raw.failedAttempts : 0,
      lockedUntil: typeof raw.lockedUntil === "number" ? raw.lockedUntil : 0
    };
  }

  function saveLockoutState(state) {
    safeSetJSON(STORAGE_PIN_LOCKOUT, state);
  }

  function getCooldownSeconds(attempts) {
    if (attempts >= 10) return 300;
    if (attempts >= 8) return 120;
    if (attempts >= 5) return 30;
    return 0;
  }

  function isValidPinFormat(pin) {
    return typeof pin === "string" && /^\d{4,6}$/.test(pin);
  }

  function syncPinSettingsUI() {
    const supported = hasWebCrypto();
    const rec = loadPinRecord();
    const enabled = Boolean(rec);

    document.getElementById("pin-unsupported").classList.toggle("hidden", supported);
    document.getElementById("pin-settings-form").classList.toggle("hidden", !supported);
    document.getElementById("pin-status-text").textContent = enabled ? T.pin.statusEnabled : T.pin.statusDisabled;
    document.getElementById("pin-current-wrap").classList.toggle("hidden", !enabled);
    document.getElementById("btn-pin-submit").textContent = enabled ? T.pin.changeBtn : T.pin.setBtn;
    document.getElementById("btn-pin-disable").classList.toggle("hidden", !enabled);
  }

  async function handleSetPin() {
    const errBox = document.getElementById("pin-settings-error");
    errBox.classList.add("hidden");
    const p1 = document.getElementById("pin-new").value.trim();
    const p2 = document.getElementById("pin-confirm").value.trim();
    if (!isValidPinFormat(p1)) {
      errBox.textContent = T.pin.errInvalidPin;
      errBox.classList.remove("hidden");
      return;
    }
    if (p1 !== p2) {
      errBox.textContent = T.pin.errMismatch;
      errBox.classList.remove("hidden");
      return;
    }
    const salt = generateSaltHex();
    const hash = await hashPin(p1, salt);
    safeSetJSON(STORAGE_PIN, { salt, hash });
    document.getElementById("pin-settings-form").reset();
    syncPinSettingsUI();
    showToast(T.pin.toastSet);
  }

  async function handleChangePin() {
    const errBox = document.getElementById("pin-settings-error");
    errBox.classList.add("hidden");
    const rec = loadPinRecord();
    if (!rec) return;
    const cur = document.getElementById("pin-current").value.trim();
    const p1 = document.getElementById("pin-new").value.trim();
    const p2 = document.getElementById("pin-confirm").value.trim();
    if (!isValidPinFormat(cur) || (await hashPin(cur, rec.salt)) !== rec.hash) {
      errBox.textContent = T.pin.errWrongCurrent;
      errBox.classList.remove("hidden");
      return;
    }
    if (!isValidPinFormat(p1)) {
      errBox.textContent = T.pin.errInvalidPin;
      errBox.classList.remove("hidden");
      return;
    }
    if (p1 !== p2) {
      errBox.textContent = T.pin.errMismatch;
      errBox.classList.remove("hidden");
      return;
    }
    const salt = generateSaltHex();
    const hash = await hashPin(p1, salt);
    safeSetJSON(STORAGE_PIN, { salt, hash });
    document.getElementById("pin-settings-form").reset();
    syncPinSettingsUI();
    showToast(T.pin.toastChanged);
  }

  async function handleDisablePin() {
    const errBox = document.getElementById("pin-settings-error");
    errBox.classList.add("hidden");
    const rec = loadPinRecord();
    if (!rec) return;
    const cur = document.getElementById("pin-current").value.trim();
    if (!isValidPinFormat(cur) || (await hashPin(cur, rec.salt)) !== rec.hash) {
      errBox.textContent = T.pin.errWrongCurrent;
      errBox.classList.remove("hidden");
      return;
    }
    try { localStorage.removeItem(STORAGE_PIN); } catch (e) {}
    document.getElementById("pin-settings-form").reset();
    syncPinSettingsUI();
    showToast(T.pin.toastDisabled);
  }

  async function handleUnlockPin(e) {
    e.preventDefault();
    const errBox = document.getElementById("pin-unlock-error");
    errBox.classList.add("hidden");
    const lockState = loadLockoutState();
    const now = Date.now();
    if (lockState.lockedUntil > now) {
      const secs = Math.ceil((lockState.lockedUntil - now) / 1000);
      errBox.textContent = `${T.pin.errLockout} ${secs}s`;
      errBox.classList.remove("hidden");
      return;
    }
    const rec = loadPinRecord();
    if (!rec) {
      document.getElementById("pin-lock-overlay").classList.add("hidden");
      document.documentElement.classList.remove("pin-locked");
      return;
    }
    const entered = document.getElementById("pin-unlock-input").value.trim();
    if (!isValidPinFormat(entered)) {
      errBox.textContent = T.pin.errInvalidPin;
      errBox.classList.remove("hidden");
      return;
    }
    const hashed = await hashPin(entered, rec.salt);
    if (hashed === rec.hash) {
      saveLockoutState({ failedAttempts: 0, lockedUntil: 0 });
      document.getElementById("pin-unlock-input").value = "";
      document.getElementById("pin-lock-overlay").classList.add("hidden");
      document.documentElement.classList.remove("pin-locked");
    } else {
      const nextAttempts = lockState.failedAttempts + 1;
      const cooldown = getCooldownSeconds(nextAttempts);
      if (cooldown > 0) {
        saveLockoutState({ failedAttempts: nextAttempts, lockedUntil: Date.now() + cooldown * 1000 });
        errBox.textContent = `${T.pin.errLockout} ${cooldown}s`;
      } else {
        saveLockoutState({ failedAttempts: nextAttempts, lockedUntil: 0 });
        errBox.textContent = T.pin.errWrongPin;
      }
      errBox.classList.remove("hidden");
    }
  }

  function handleForgotPin() {
    if (!window.confirm(T.pin.confirmErase1)) return;
    if (!window.confirm(T.pin.confirmErase2)) return;
    try {
      localStorage.removeItem(STORAGE_PIN);
      localStorage.removeItem(STORAGE_PIN_LOCKOUT);
      localStorage.removeItem(STORAGE_HISTORY);
      localStorage.removeItem(STORAGE_BOOKMARKS);
      localStorage.removeItem(STORAGE_SETTINGS);
      localStorage.removeItem(STORAGE_LAST_RESULT);
    } catch (e) {}
    settings = loadSettings();
    lastHaizResult = null;
    lastNifasResult = null;
    lastIsqaatResult = null;
    lastCalendarResult = null;
    document.getElementById("pin-lock-overlay").classList.add("hidden");
    document.documentElement.classList.remove("pin-locked");
    applySettings();
    bindStaticText();
    renderCalendar();
    renderHistory();
    renderBookmarks();
    showToast(T.pin.toastErased);
  }

  function checkInitialPinLock() {
    if (hasWebCrypto() && loadPinRecord()) {
      stopActiveDictation();
      document.documentElement.classList.add("pin-locked");
      document.getElementById("pin-lock-overlay").classList.remove("hidden");
    } else {
      document.documentElement.classList.remove("pin-locked");
    }
  }

  function handleExportBackup() {
    const todayISO = F.formatISO(new Date());
    const payload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      settings: {
        showHijri: settings.showHijri,
        hijriOffset: settings.hijriOffset,
        fontSize: settings.fontSize,
        language: settings.language
      },
      history: loadHistory(),
      bookmarks: loadBookmarks(),
      lastCalendarResult: safeGetJSON(STORAGE_LAST_RESULT, null)
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hanafi-calc-backup-${todayISO}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(T.backup.toastExported);
  }

  function validateBackupPayload(obj) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
    if (!Array.isArray(obj.history) || !Array.isArray(obj.bookmarks)) return null;

    const cleanHistory = [];
    for (const h of obj.history) {
      if (!h || typeof h !== "object") return null;
      if (h.startISO && !F.parseISODate(h.startISO)) return null;
      if (h.endISO && !F.parseISODate(h.endISO)) return null;
      cleanHistory.push({
        id: typeof h.id === "number" || typeof h.id === "string" ? h.id : generateUniqueId(),
        type: h.type === "nifas" || h.type === "isqaat" ? h.type : "haiz",
        isqaatLimbStatus: typeof h.isqaatLimbStatus === "string" ? h.isqaatLimbStatus : "",
        startISO: typeof h.startISO === "string" ? h.startISO : "",
        endISO: typeof h.endISO === "string" ? h.endISO : "",
        startTime: typeof h.startTime === "string" ? h.startTime : "",
        endTime: typeof h.endTime === "string" ? h.endTime : "",
        elapsedHours: typeof h.elapsedHours === "number" ? h.elapsedHours : null,
        durationText: typeof h.durationText === "string" ? h.durationText : "",
        startFormatted: typeof h.startFormatted === "string" ? h.startFormatted : "",
        endFormatted: typeof h.endFormatted === "string" ? h.endFormatted : "",
        totalDays: typeof h.totalDays === "number" ? h.totalDays : 0,
        haizDays: typeof h.haizDays === "number" ? h.haizDays : null,
        nifasDays: typeof h.nifasDays === "number" ? h.nifasDays : null,
        istihazaDays: typeof h.istihazaDays === "number" ? h.istihazaDays : null,
        isComplexCase: Boolean(h.isComplexCase),
        segments: Array.isArray(h.segments) ? h.segments : null,
        isRamadan: Boolean(h.isRamadan),
        qazaRoza: typeof h.qazaRoza === "number" ? h.qazaRoza : null,
        statusText: typeof h.statusText === "string" ? h.statusText : "",
        notes: typeof h.notes === "string" ? h.notes : "",
        rawInputs: h.rawInputs && typeof h.rawInputs === "object" ? h.rawInputs : null
      });
    }

    const cleanBookmarks = [];
    for (const b of obj.bookmarks) {
      if (!b || typeof b !== "object" || typeof b.note !== "string") return null;
      if (b.dateISO && !F.parseISODate(b.dateISO)) return null;
      cleanBookmarks.push({
        id: typeof b.id === "number" || typeof b.id === "string" ? b.id : generateUniqueId(),
        dateISO: typeof b.dateISO === "string" ? b.dateISO : "",
        dateFormatted: typeof b.dateFormatted === "string" ? b.dateFormatted : "",
        hijri: typeof b.hijri === "string" ? b.hijri : "",
        note: b.note
      });
    }

    return {
      settings: obj.settings && typeof obj.settings === "object" ? obj.settings : null,
      history: cleanHistory,
      bookmarks: cleanBookmarks,
      lastCalendarResult: obj.lastCalendarResult && typeof obj.lastCalendarResult === "object" ? obj.lastCalendarResult : null
    };
  }

  function clearPendingBackup() {
    pendingBackupData = null;
    document.getElementById("backup-import-file").value = "";
    document.getElementById("backup-preview-box").classList.add("hidden");
    document.getElementById("backup-error").classList.add("hidden");
  }

  function handleImportFileSelect(e) {
    const errBox = document.getElementById("backup-error");
    const previewBox = document.getElementById("backup-preview-box");
    errBox.classList.add("hidden");
    previewBox.classList.add("hidden");
    pendingBackupData = null;

    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      errBox.textContent = T.backup.errTooLarge;
      errBox.classList.remove("hidden");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const validated = validateBackupPayload(parsed);
        if (!validated) {
          errBox.textContent = T.backup.errInvalidJson;
          errBox.classList.remove("hidden");
          return;
        }
        pendingBackupData = validated;
        document.getElementById("backup-preview-text").textContent =
          `${T.backup.previewText} ${validated.history.length} / ${validated.bookmarks.length}`;
        previewBox.classList.remove("hidden");
      } catch (err) {
        errBox.textContent = T.backup.errInvalidJson;
        errBox.classList.remove("hidden");
      }
    };
    reader.onerror = () => {
      errBox.textContent = T.backup.errInvalidJson;
      errBox.classList.remove("hidden");
    };
    reader.readAsText(file);
  }

  function applyPendingBackup(mode) {
    if (!pendingBackupData) return;
    if (mode === "replace" && !window.confirm(T.backup.confirmReplace)) return;

    if (mode === "replace") {
      saveHistory(pendingBackupData.history);
      saveBookmarks(pendingBackupData.bookmarks);
      if (pendingBackupData.settings) {
        const s = pendingBackupData.settings;
        settings = {
          showHijri: typeof s.showHijri === "boolean" ? s.showHijri : (settings.showHijri !== undefined ? settings.showHijri : true),
          hijriOffset: s.hijriOffset !== undefined ? normalizeHijriOffset(s.hijriOffset) : normalizeHijriOffset(settings.hijriOffset),
          fontSize: s.fontSize === "large" || s.fontSize === "normal" ? s.fontSize : settings.fontSize,
          language: s.language === "en" || s.language === "ur" || s.language === "roman-urdu" ? s.language : settings.language
        };
        saveSettings();
      }
      if (pendingBackupData.lastCalendarResult) {
        safeSetJSON(STORAGE_LAST_RESULT, pendingBackupData.lastCalendarResult);
        lastCalendarResult = loadLastResult();
      }
    } else {
      // Merge with deduplication and guaranteed-unique IDs (Bug 14)
      const curH = loadHistory();
      const usedHIds = new Set(curH.map((x) => String(x.id)));
      const hSeen = new Set(curH.map((x) => `${x.type}|${x.startISO || x.startFormatted}|${x.endISO || x.endFormatted}|${x.statusText}`));
      pendingBackupData.history.forEach((item) => {
        const key = `${item.type}|${item.startISO || item.startFormatted}|${item.endISO || item.endFormatted}|${item.statusText}`;
        if (!hSeen.has(key)) {
          hSeen.add(key);
          const safeId = item.id !== undefined && item.id !== null && !usedHIds.has(String(item.id))
            ? item.id
            : generateUniqueId();
          usedHIds.add(String(safeId));
          curH.push(Object.assign({}, item, { id: safeId }));
        }
      });
      saveHistory(curH);

      const curB = loadBookmarks();
      const usedBIds = new Set(curB.map((x) => String(x.id)));
      const bSeen = new Set(curB.map((x) => `${x.dateISO || x.dateFormatted}|${x.note}`));
      pendingBackupData.bookmarks.forEach((bm) => {
        const key = `${bm.dateISO || bm.dateFormatted}|${bm.note}`;
        if (!bSeen.has(key)) {
          bSeen.add(key);
          const safeId = bm.id !== undefined && bm.id !== null && !usedBIds.has(String(bm.id))
            ? bm.id
            : generateUniqueId();
          usedBIds.add(String(safeId));
          curB.push(Object.assign({}, bm, { id: safeId }));
        }
      });
      saveBookmarks(curB);
    }

    clearPendingBackup();
    applySettings();
    bindStaticText();
    renderCalendar();
    renderHistory();
    renderBookmarks();
    showToast(T.backup.toastImported);
  }

  function initSplash() {
    const splash = document.getElementById("app-splash");
    if (!splash) return;
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let alreadyShown = false;
    try { alreadyShown = sessionStorage.getItem("tuhrtrack_splash_shown") === "1"; } catch (e) {}
    if (reduced || alreadyShown) {
      splash.classList.add("hidden");
      return;
    }

    try { sessionStorage.setItem("tuhrtrack_splash_shown", "1"); } catch (e) {}
    splash.classList.remove("hidden");

    let dismissed = false;
    function dismissSplash() {
      if (dismissed) return;
      dismissed = true;
      splash.classList.add("splash-exit");
      setTimeout(() => splash.classList.add("hidden"), 350);
    }

    splash.addEventListener("click", dismissSplash);
    setTimeout(dismissSplash, 5100);
  }

  applySettings();
  bindStaticText();
  ["haiz", "nifas", "isqaat"].forEach((prefix) => {
    syncFirstTimeToggle(`${prefix}-first-time`, `${prefix}-habit`);
    syncRamadanToggle(`${prefix}-ramadan`, `${prefix}-ramadan-override-wrap`, `${prefix}-qaza-override`);
  });
  syncIsqaatBounds();
  setupEvents();
  checkInitialPinLock();
  initSplash();
})();
