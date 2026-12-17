(function () {
  const F = window.FiqhCalculator;
  if (!F) {
    console.error("FiqhCalculator failed to load.");
    return;
  }

  const STORAGE_HISTORY = "hanafi_calc_history_v1";
  const STORAGE_BOOKMARKS = "hanafi_calc_bookmarks_v1";
  const STORAGE_SETTINGS = "hanafi_calc_settings_v1";
  const STORAGE_LAST_CAL = "hanafi_calc_last_result_v1";

  let lastHaizResult = null;
  let lastHaizSaved = false;
  let lastNifasResult = null;
  let lastNifasSaved = false;
  let lastCalendarResult = loadLastCalendarResult();
  let toastTimer = null;

  let settings = loadSettings();
  let T = getLangPack();

  function getLangPack() {
    return (settings.language === "en" && window.ENGLISH)
      ? window.ENGLISH
      : window.ROMAN_URDU;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\x22/g, "&quot;")
      .replace(/\x27/g, "&#39;");
  }

  function storageGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function storageSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      showToast((T && T.messages && T.messages.storageError) || "Storage error.");
      return false;
    }
  }

  function loadSettings() {
    const saved = storageGet(STORAGE_SETTINGS, null);
    if (saved && typeof saved === "object") {
      return {
        showHijri: saved.showHijri !== undefined ? Boolean(saved.showHijri) : true,
        fontSize: saved.fontSize === "large" ? "large" : "normal",
        language: saved.language === "en" ? "en" : "roman-urdu"
      };
    }
    return { showHijri: true, fontSize: "normal", language: "roman-urdu" };
  }

  function saveSettings() {
    storageSet(STORAGE_SETTINGS, settings);
  }

  function loadHistory() {
    const items = storageGet(STORAGE_HISTORY, []);
    return Array.isArray(items) ? items : [];
  }

  function saveHistory(items) {
    return storageSet(STORAGE_HISTORY, items);
  }

  function loadBookmarks() {
    const items = storageGet(STORAGE_BOOKMARKS, []);
    return Array.isArray(items) ? items : [];
  }

  function saveBookmarks(items) {
    return storageSet(STORAGE_BOOKMARKS, items);
  }

  function saveLastCalendarResult(res) {
    lastCalendarResult = res;
    if (!res || !res.startDate) {
      try { localStorage.removeItem(STORAGE_LAST_CAL); } catch (e) {}
      return;
    }
    const startISO = `${res.startDate.getFullYear()}-${String(res.startDate.getMonth() + 1).padStart(2, "0")}-${String(res.startDate.getDate()).padStart(2, "0")}`;
    storageSet(STORAGE_LAST_CAL, {
      type: res.type,
      startISO,
      totalDays: res.totalDays,
      haizDays: res.haizDays || 0,
      nifasDays: res.nifasDays || 0,
      isComplexCase: Boolean(res.isComplexCase)
    });
  }

  function loadLastCalendarResult() {
    const raw = storageGet(STORAGE_LAST_CAL, null);
    if (!raw || !raw.startISO || !F) return null;
    const startDate = F.parseISODate(raw.startISO);
    if (!startDate) return null;
    return {
      type: raw.type,
      startDate,
      totalDays: Number(raw.totalDays) || 0,
      haizDays: Number(raw.haizDays) || 0,
      nifasDays: Number(raw.nifasDays) || 0,
      isComplexCase: Boolean(raw.isComplexCase)
    };
  }

  function showToast(msg) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    if (toastTimer) clearTimeout(toastTimer);
    toast.textContent = msg;
    toast.classList.remove("hidden");
    toastTimer = setTimeout(() => {
      toast.classList.add("hidden");
      toastTimer = null;
    }, 3000);
  }

  function setMenuOpen(open) {
    const sidebar = document.getElementById("sidebar-nav");
    const menuBtn = document.getElementById("mobile-menu-btn");
    if (sidebar) sidebar.classList.toggle("open", open);
    if (menuBtn) menuBtn.setAttribute("aria-expanded", String(Boolean(open)));
  }

  function applySettings() {
    T = getLangPack();
    const isLarge = settings.fontSize === "large";
    document.documentElement.lang = settings.language === "en" ? "en" : "ur-Latn";
    document.documentElement.classList.toggle("font-large", isLarge);
    document.body.classList.toggle("font-large", isLarge);
    document.getElementById("setting-hijri").checked = Boolean(settings.showHijri);
    document.getElementById("setting-font").value = settings.fontSize || "normal";
    document.getElementById("setting-lang").value = settings.language || "roman-urdu";
  }

  function bindStaticText() {
    document.getElementById("app-title").textContent = T.app.title;
    document.getElementById("app-subtitle").textContent = T.app.subtitle;

    // Nav
    document.getElementById("nav-home").textContent = T.nav.home;
    document.getElementById("nav-haiz").textContent = T.nav.haiz;
    document.getElementById("nav-nifas").textContent = T.nav.nifas;
    document.getElementById("nav-ask-ai").textContent = T.nav.askAi;
    document.getElementById("nav-istihaza").textContent = T.nav.istihaza;
    document.getElementById("nav-masail").textContent = T.nav.masail;
    document.getElementById("nav-calendar").textContent = T.nav.calendar;
    document.getElementById("nav-history").textContent = T.nav.history;
    document.getElementById("nav-bookmarks").textContent = T.nav.bookmarks;
    document.getElementById("nav-settings").textContent = T.nav.settings;
    document.getElementById("nav-help").textContent = T.nav.help;

    // Home
    document.getElementById("home-welcome-title").textContent = T.home.welcomeTitle;
    document.getElementById("home-welcome-desc").textContent = T.home.welcomeDesc;
    document.getElementById("home-quick-start").textContent = T.home.quickStart;
    document.getElementById("home-haiz-title").textContent = T.nav.haiz;
    document.getElementById("home-haiz-desc").textContent = T.home.haizCardDesc;
    document.getElementById("home-nifas-title").textContent = T.nav.nifas;
    document.getElementById("home-nifas-desc").textContent = T.home.nifasCardDesc;
    document.getElementById("home-istihaza-title").textContent = T.nav.istihaza;
    document.getElementById("home-istihaza-desc").textContent = T.home.istihazaCardDesc;
    document.getElementById("home-note-title").textContent = T.home.importantNoteTitle;
    document.getElementById("home-note-text").textContent = T.home.importantNoteText;

    // Haiz Form
    document.getElementById("haiz-title").textContent = T.nav.haiz;
    document.getElementById("haiz-date-hint").textContent = T.form.dateFormatHint;
    document.getElementById("lbl-haiz-start").textContent = T.form.startDate;
    document.getElementById("lbl-haiz-end").textContent = T.form.endDate;
    document.getElementById("lbl-haiz-habit").textContent = T.form.previousHabit;
    document.getElementById("haiz-habit").placeholder = T.form.previousHabitPlaceholder;
    document.getElementById("lbl-haiz-purity").textContent = T.form.purityDays;
    document.getElementById("haiz-purity").placeholder = T.form.purityDaysPlaceholder;
    document.getElementById("lbl-haiz-first-time").textContent = T.form.isFirstTime;
    document.getElementById("lbl-haiz-notes").textContent = T.form.bleedingHistory;
    document.getElementById("haiz-notes").placeholder = T.form.bleedingHistoryPlaceholder;
    document.getElementById("btn-haiz-calc").textContent = T.form.calculate;
    document.getElementById("btn-haiz-reset").textContent = T.form.reset;
    document.getElementById("haiz-result-title").textContent = T.result.title;
    document.getElementById("haiz-explanation-title").textContent = T.result.explanation;
    document.getElementById("btn-haiz-save").textContent = T.result.saveToHistory;

    // Nifas Form
    document.getElementById("nifas-title").textContent = T.nav.nifas;
    document.getElementById("nifas-date-hint").textContent = T.form.dateFormatHint;
    document.getElementById("lbl-nifas-start").textContent = T.nifasForm.deliveryDate;
    document.getElementById("lbl-nifas-end").textContent = T.nifasForm.endDate;
    document.getElementById("lbl-nifas-habit").textContent = T.nifasForm.previousHabit;
    document.getElementById("nifas-habit").placeholder = T.nifasForm.previousHabitPlaceholder;
    document.getElementById("lbl-nifas-first-time").textContent = T.form.isFirstTime;
    document.getElementById("btn-nifas-calc").textContent = T.nifasForm.calculate;
    document.getElementById("btn-nifas-reset").textContent = T.nifasForm.reset;
    document.getElementById("nifas-result-title").textContent = T.result.title;
    document.getElementById("nifas-explanation-title").textContent = T.result.explanation;
    document.getElementById("btn-nifas-save").textContent = T.result.saveToHistory;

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
    document.getElementById("calendar-legend").innerHTML = `
      <span class="legend-badge badge-haiz">${escapeHtml(T.calendar.legendHaiz)}</span>
      <span class="legend-badge badge-nifas">${escapeHtml(T.calendar.legendNifas)}</span>
      <span class="legend-badge badge-istihaza">${escapeHtml(T.calendar.legendIstihaza)}</span>
    `;

    // History
    document.getElementById("history-title").textContent = T.history.title;
    document.getElementById("btn-clear-history").textContent = T.history.clearAll;

    // Settings
    document.getElementById("settings-title").textContent = T.settings.title;
    document.getElementById("lbl-setting-hijri").textContent = T.settings.showHijri;
    document.getElementById("setting-hijri-desc").textContent = T.settings.showHijriDesc;
    document.getElementById("lbl-setting-font").textContent = T.settings.fontSize;
    document.getElementById("opt-font-normal").textContent = T.settings.fontNormal;
    document.getElementById("opt-font-large").textContent = T.settings.fontLarge;
    document.getElementById("lbl-setting-lang").textContent = T.settings.language;
    document.getElementById("opt-lang-ur").textContent = T.settings.langRomanUrdu;
    document.getElementById("opt-lang-en").textContent = T.settings.langEnglish;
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

    // Ask AI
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
  }

  function refreshAllDatePreviews() {
    ["haiz-start", "haiz-end", "nifas-start", "nifas-end", "bm-date"].forEach((id) => {
      updateDatePreview(id, `${id}-preview`);
    });
  }

  function switchView(viewName) {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));

    const target = document.getElementById(`view-${viewName}`);
    const navBtn = document.querySelector(`.nav-item[data-view="${viewName}"]`);
    if (target) target.classList.add("active");
    if (navBtn) navBtn.classList.add("active");

    setMenuOpen(false);

    if (viewName === "calendar") renderCalendar();
    if (viewName === "history") renderHistory();
    if (viewName === "bookmarks") renderBookmarks();
  }

  function updateDatePreview(inputId, previewId) {
    const el = document.getElementById(inputId);
    const preview = document.getElementById(previewId);
    if (!el || !preview) return;
    const d = F.parseISODate(el.value);
    if (!d) {
      preview.textContent = "";
      return;
    }
    let text = F.formatDDMMYYYY(d);
    if (settings.showHijri) {
      const hijri = F.formatHijri(d, settings.language);
      if (hijri) text += ` (${T.form.hijriPreview} ${hijri})`;
    }
    preview.textContent = text;
  }

  function renderResult(prefix, res) {
    const card = document.getElementById(`${prefix}-result-card`);
    const stats = document.getElementById(`${prefix}-result-stats`);
    const list = document.getElementById(`${prefix}-explanation-list`);

    const primaryLabel = res.type === "haiz" ? T.result.haizDays : T.result.nifasDays;
    const primaryVal = res.type === "haiz" ? res.haizDays : res.nifasDays;

    if (res.isComplexCase) {
      stats.innerHTML = `
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(T.result.totalDays)}</div>
          <div class="stat-value">${escapeHtml(res.totalDays)}</div>
        </div>
        <div class="stat-box stat-box-warning">
          <div class="stat-label">${escapeHtml(T.result.status)}</div>
          <div class="stat-value" style="font-size:1rem">${escapeHtml(res.statusText)}</div>
        </div>
      `;
    } else {
      stats.innerHTML = `
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(T.result.totalDays)}</div>
          <div class="stat-value">${escapeHtml(res.totalDays)}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(primaryLabel)}</div>
          <div class="stat-value">${escapeHtml(primaryVal)}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(T.result.istihazaDays)}</div>
          <div class="stat-value">${escapeHtml(res.istihazaDays)}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">${escapeHtml(T.result.status)}</div>
          <div class="stat-value" style="font-size:1rem">${escapeHtml(res.statusText)}</div>
        </div>
      `;
    }

    list.innerHTML = res.explanations.map((e) => `<li>${escapeHtml(e)}</li>`).join("");
    card.classList.remove("hidden");
  }

  function renderCalendar() {
    const container = document.getElementById("calendar-container");
    if (!lastCalendarResult) {
      container.innerHTML = `<p class="hint-text">${escapeHtml(T.calendar.noData)}</p>`;
      return;
    }

    if (lastCalendarResult.isComplexCase) {
      container.innerHTML = `<div class="alert-error" style="grid-column:1 / -1;">${escapeHtml(T.calendar.complexNote)}</div>`;
      return;
    }

    const primaryDays = lastCalendarResult.type === "haiz" ? lastCalendarResult.haizDays : lastCalendarResult.nifasDays;
    const primaryClass = lastCalendarResult.type === "haiz" ? "badge-haiz" : "badge-nifas";
    const primaryLabel = lastCalendarResult.type === "haiz" ? T.calendar.legendHaiz : T.calendar.legendNifas;

    let html = "";
    for (let i = 0; i < lastCalendarResult.totalDays; i++) {
      const d = F.addDays(lastCalendarResult.startDate, i);
      const isPrimary = i < primaryDays;
      const cls = isPrimary ? primaryClass : "badge-istihaza";
      const lbl = isPrimary ? primaryLabel : T.calendar.legendIstihaza;
      html += `
        <div class="cal-day ${cls}">
          <strong>${escapeHtml(F.formatDDMMYYYY(d))}</strong>
          <span>${escapeHtml(lbl)}</span>
        </div>
      `;
    }
    container.innerHTML = html;
  }

  function renderHistory() {
    const list = document.getElementById("history-list");
    const items = loadHistory();
    if (!items.length) {
      list.innerHTML = `<p class="hint-text">${escapeHtml(T.history.empty)}</p>`;
      return;
    }
    list.innerHTML = items
      .map(
        (item, idx) => `
      <div class="history-item history-item-row">
        <div>
          <strong>${escapeHtml(item.type === "haiz" ? T.history.typeHaiz : T.history.typeNifas)}</strong>
          <div>${escapeHtml(T.history.dateRange)}: ${escapeHtml(item.startFormatted)} — ${escapeHtml(item.endFormatted)}</div>
          <div>${escapeHtml(T.history.daysSummary)}: ${escapeHtml(item.statusText)} (${escapeHtml(T.result.totalDays)}: ${escapeHtml(item.totalDays)})</div>
          ${item.notes ? `<div class="history-note">${escapeHtml(item.notes)}</div>` : ""}
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-hist-del="${idx}">${escapeHtml(T.bookmarks.deleteBtn)}</button>
      </div>
    `
      )
      .join("");

    list.querySelectorAll("[data-hist-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-hist-del"));
        const current = loadHistory();
        current.splice(idx, 1);
        saveHistory(current);
        renderHistory();
      });
    });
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
        const bmDate = bm.dateISO ? F.parseISODate(bm.dateISO) : null;
        const hijriText = settings.showHijri
          ? (bmDate ? F.formatHijri(bmDate, settings.language) : (bm.hijri || ""))
          : "";
        return `
      <div class="history-item history-item-row">
        <div>
          <strong>${escapeHtml(bm.dateFormatted)}${hijriText ? ` (${escapeHtml(hijriText)})` : ""}</strong>
          <div>${escapeHtml(bm.note)}</div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-bm-del="${escapeHtml(bm.id)}">${escapeHtml(T.bookmarks.deleteBtn)}</button>
      </div>
    `;
      })
      .join("");

    list.querySelectorAll("[data-bm-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-bm-del"));
        const next = loadBookmarks().filter((x) => x.id !== id);
        saveBookmarks(next);
        renderBookmarks();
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

  function runHaizCalculation(silent) {
    const errBox = document.getElementById("haiz-error");
    errBox.classList.add("hidden");

    const res = F.calculateHaiz({
      startStr: document.getElementById("haiz-start").value,
      endStr: document.getElementById("haiz-end").value,
      previousHabit: document.getElementById("haiz-habit").value,
      purityDays: document.getElementById("haiz-purity").value,
      isFirstTime: document.getElementById("haiz-first-time").checked,
      notes: document.getElementById("haiz-notes").value,
      lang: settings.language
    });

    if (res.error) {
      errBox.textContent = res.error;
      errBox.classList.remove("hidden");
      document.getElementById("haiz-result-card").classList.add("hidden");
      return;
    }

    lastHaizResult = res;
    if (!silent) lastHaizSaved = false;
    saveLastCalendarResult(res);
    renderResult("haiz", res);
    if (!silent) showToast(T.messages.haizReady);
  }

  function runNifasCalculation(silent) {
    const errBox = document.getElementById("nifas-error");
    errBox.classList.add("hidden");

    const res = F.calculateNifas({
      startStr: document.getElementById("nifas-start").value,
      endStr: document.getElementById("nifas-end").value,
      previousHabit: document.getElementById("nifas-habit").value,
      isFirstTime: document.getElementById("nifas-first-time").checked,
      lang: settings.language
    });

    if (res.error) {
      errBox.textContent = res.error;
      errBox.classList.remove("hidden");
      document.getElementById("nifas-result-card").classList.add("hidden");
      return;
    }

    lastNifasResult = res;
    if (!silent) lastNifasSaved = false;
    saveLastCalendarResult(res);
    renderResult("nifas", res);
    if (!silent) showToast(T.messages.nifasReady);
  }

  function runAskAI() {
    const errBox = document.getElementById("ask-ai-error");
    const resCard = document.getElementById("ask-ai-result-card");
    errBox.classList.add("hidden");

    if (!window.AskAIAnalyzer || typeof window.AskAIAnalyzer.analyze !== "function") {
      errBox.textContent = T.askAi.errModuleMissing;
      errBox.classList.remove("hidden");
      resCard.classList.add("hidden");
      return;
    }

    const text = document.getElementById("ask-ai-input").value;
    const out = window.AskAIAnalyzer.analyze(text, settings.language);

    if (out.error) {
      errBox.textContent = out.error;
      errBox.classList.remove("hidden");
      resCard.classList.add("hidden");
      return;
    }

    document.getElementById("ask-ai-summary-text").textContent = out.summary;
    document.getElementById("ask-ai-namaz-text").textContent = out.namazNote;
    document.getElementById("ask-ai-episodes-list").innerHTML = out.episodes
      .map(
        (ep) => `
      <div class="faq-item">
        <div class="episode-header">
          <h4>${escapeHtml(ep.title)}</h4>
          <span class="legend-badge ${escapeHtml(ep.badgeClass)}">${escapeHtml(ep.badge)}</span>
        </div>
        <p>${escapeHtml(ep.explanation)}</p>
      </div>
    `
      )
      .join("");

    resCard.classList.remove("hidden");
  }

  function setupEvents() {
    document.getElementById("mobile-menu-btn").addEventListener("click", () => {
      const sidebar = document.getElementById("sidebar-nav");
      setMenuOpen(!sidebar.classList.contains("open"));
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    });

    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    document.querySelectorAll(".action-card").forEach((card) => {
      card.addEventListener("click", () => switchView(card.dataset.goto));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          switchView(card.dataset.goto);
        }
      });
    });

    ["haiz-start", "haiz-end", "nifas-start", "nifas-end", "bm-date"].forEach((id) => {
      document.getElementById(id).addEventListener("change", () => updateDatePreview(id, `${id}-preview`));
    });

    document.getElementById("haiz-first-time").addEventListener("change", () => {
      syncFirstTimeToggle("haiz-first-time", "haiz-habit");
    });

    document.getElementById("nifas-first-time").addEventListener("change", () => {
      syncFirstTimeToggle("nifas-first-time", "nifas-habit");
    });

    // Haiz Form
    document.getElementById("haiz-form").addEventListener("submit", (e) => {
      e.preventDefault();
      runHaizCalculation(false);
    });

    document.getElementById("btn-haiz-reset").addEventListener("click", () => {
      document.getElementById("haiz-form").reset();
      syncFirstTimeToggle("haiz-first-time", "haiz-habit");
      document.getElementById("haiz-error").classList.add("hidden");
      document.getElementById("haiz-result-card").classList.add("hidden");
      document.getElementById("haiz-start-preview").textContent = "";
      document.getElementById("haiz-end-preview").textContent = "";
      lastHaizResult = null;
      lastHaizSaved = false;
    });

    // Nifas Form
    document.getElementById("nifas-form").addEventListener("submit", (e) => {
      e.preventDefault();
      runNifasCalculation(false);
    });

    document.getElementById("btn-nifas-reset").addEventListener("click", () => {
      document.getElementById("nifas-form").reset();
      syncFirstTimeToggle("nifas-first-time", "nifas-habit");
      document.getElementById("nifas-error").classList.add("hidden");
      document.getElementById("nifas-result-card").classList.add("hidden");
      document.getElementById("nifas-start-preview").textContent = "";
      document.getElementById("nifas-end-preview").textContent = "";
      lastNifasResult = null;
      lastNifasSaved = false;
    });

    // Separate Save to History handlers
    document.getElementById("btn-haiz-save").addEventListener("click", () => {
      if (!lastHaizResult) return;
      if (lastHaizSaved) {
        showToast(T.result.alreadySavedToast);
        return;
      }
      const items = loadHistory();
      items.unshift({
        id: Date.now(),
        type: lastHaizResult.type,
        startFormatted: lastHaizResult.startFormatted,
        endFormatted: lastHaizResult.endFormatted,
        totalDays: lastHaizResult.totalDays,
        statusText: lastHaizResult.statusText,
        notes: (lastHaizResult.notes || "").trim()
      });
      if (saveHistory(items)) {
        lastHaizSaved = true;
        showToast(T.result.savedToast);
      }
    });

    document.getElementById("btn-nifas-save").addEventListener("click", () => {
      if (!lastNifasResult) return;
      if (lastNifasSaved) {
        showToast(T.result.alreadySavedToast);
        return;
      }
      const items = loadHistory();
      items.unshift({
        id: Date.now(),
        type: lastNifasResult.type,
        startFormatted: lastNifasResult.startFormatted,
        endFormatted: lastNifasResult.endFormatted,
        totalDays: lastNifasResult.totalDays,
        statusText: lastNifasResult.statusText
      });
      if (saveHistory(items)) {
        lastNifasSaved = true;
        showToast(T.result.savedToast);
      }
    });

    document.getElementById("btn-clear-history").addEventListener("click", () => {
      const items = loadHistory();
      if (!items.length) return;
      if (!window.confirm(T.history.confirmClear)) return;
      saveHistory([]);
      renderHistory();
      showToast(T.messages.historyCleared);
    });

    document.getElementById("btn-save-settings").addEventListener("click", () => {
      settings.showHijri = document.getElementById("setting-hijri").checked;
      settings.fontSize = document.getElementById("setting-font").value;
      settings.language = document.getElementById("setting-lang").value;
      saveSettings();
      applySettings();
      bindStaticText();
      refreshAllDatePreviews();

      if (lastHaizResult && !document.getElementById("haiz-result-card").classList.contains("hidden")) {
        runHaizCalculation(true);
      }
      if (lastNifasResult && !document.getElementById("nifas-result-card").classList.contains("hidden")) {
        runNifasCalculation(true);
      }
      if (!document.getElementById("ask-ai-result-card").classList.contains("hidden")) {
        runAskAI();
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
        id: Date.now(),
        dateISO: dateStr,
        dateFormatted: F.formatDDMMYYYY(d),
        hijri: F.formatHijri(d, settings.language),
        note
      });
      if (saveBookmarks(items)) {
        document.getElementById("bookmark-form").reset();
        document.getElementById("bm-date-preview").textContent = "";
        renderBookmarks();
        showToast(T.bookmarks.savedToast);
      }
    });

    // Ask AI Events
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
      runAskAI();
    });
  }

  applySettings();
  bindStaticText();
  setupEvents();
})();
