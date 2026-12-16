(function () {
  const F = window.FiqhCalculator;

  const STORAGE_HISTORY = "hanafi_calc_history_v1";
  const STORAGE_BOOKMARKS = "hanafi_calc_bookmarks_v1";
  const STORAGE_SETTINGS = "hanafi_calc_settings_v1";

  let lastResult = null;
  let settings = loadSettings();
  let T = settings.language === "en" ? window.ENGLISH : window.ROMAN_URDU;

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { showHijri: true, fontSize: "normal", language: "roman-urdu" };
  }

  function saveSettings() {
    localStorage.setItem(STORAGE_SETTINGS, JSON.stringify(settings));
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveHistory(items) {
    localStorage.setItem(STORAGE_HISTORY, JSON.stringify(items));
  }

  function showToast(msg) {
    const toast = document.getElementById("toast");
    toast.textContent = msg;
    toast.classList.remove("hidden");
    setTimeout(() => toast.classList.add("hidden"), 3000);
  }

  function applySettings() {
    T = settings.language === "en" ? window.ENGLISH : window.ROMAN_URDU;
    document.body.classList.toggle("font-large", settings.fontSize === "large");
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
    const istihazaList = document.getElementById("istihaza-rules-list");
    istihazaList.innerHTML = T.istihaza.rules.map((r) => `<li>${r}</li>`).join("");

    // Masail
    document.getElementById("masail-title").textContent = T.masail.title;
    document.getElementById("masail-intro").textContent = T.masail.intro;
    document.getElementById("masail-list").innerHTML = T.masail.items
      .map((item) => `<div class="faq-item"><h4>${item.q}</h4><p>${item.a}</p></div>`)
      .join("");
    document.getElementById("masail-ref-label").textContent = T.app.referenceLabel + " ";
    const masailLink = document.getElementById("masail-ref-link");
    masailLink.textContent = T.app.referenceTitle;
    masailLink.href = T.app.referenceUrl;

    // Calendar
    document.getElementById("calendar-title").textContent = T.calendar.title;
    document.getElementById("calendar-desc").textContent = T.calendar.desc;
    document.getElementById("calendar-legend").innerHTML = `
      <span class="legend-badge badge-haiz">${T.calendar.legendHaiz}</span>
      <span class="legend-badge badge-nifas">${T.calendar.legendNifas}</span>
      <span class="legend-badge badge-istihaza">${T.calendar.legendIstihaza}</span>
      <span class="legend-badge badge-purity">${T.calendar.legendPurity}</span>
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
      .map((s) => `<li>${s}</li>`)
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

  function switchView(viewName) {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));

    const target = document.getElementById(`view-${viewName}`);
    const navBtn = document.querySelector(`.nav-item[data-view="${viewName}"]`);
    if (target) target.classList.add("active");
    if (navBtn) navBtn.classList.add("active");

    document.getElementById("sidebar-nav").classList.remove("open");

    if (viewName === "calendar") renderCalendar();
    if (viewName === "history") renderHistory();
    if (viewName === "bookmarks") renderBookmarks();
  }

  function updateDatePreview(inputId, previewId) {
    const val = document.getElementById(inputId).value;
    const preview = document.getElementById(previewId);
    const d = F.parseISODate(val);
    if (!d) {
      preview.textContent = "";
      return;
    }
    let text = F.formatDDMMYYYY(d);
    if (settings.showHijri) {
      const hijri = F.formatHijri(d);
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

    stats.innerHTML = `
      <div class="stat-box">
        <div class="stat-label">${T.result.totalDays}</div>
        <div class="stat-value">${res.totalDays}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">${primaryLabel}</div>
        <div class="stat-value">${primaryVal}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">${T.result.istihazaDays}</div>
        <div class="stat-value">${res.istihazaDays}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">${T.result.status}</div>
        <div class="stat-value" style="font-size:1rem">${res.statusText}</div>
      </div>
    `;

    list.innerHTML = res.explanations.map((e) => `<li>${e}</li>`).join("");
    card.classList.remove("hidden");
  }

  function renderCalendar() {
    const container = document.getElementById("calendar-container");
    if (!lastResult) {
      container.innerHTML = `<p class="hint-text">${T.calendar.noData}</p>`;
      return;
    }

    const primaryDays = lastResult.type === "haiz" ? lastResult.haizDays : lastResult.nifasDays;
    const primaryClass = lastResult.type === "haiz" ? "badge-haiz" : "badge-nifas";
    const primaryLabel = lastResult.type === "haiz" ? T.calendar.legendHaiz : T.calendar.legendNifas;

    let html = "";
    for (let i = 0; i < lastResult.totalDays; i++) {
      const d = F.addDays(lastResult.startDate, i);
      const isPrimary = i < primaryDays;
      const cls = isPrimary ? primaryClass : "badge-istihaza";
      const lbl = isPrimary ? primaryLabel : T.calendar.legendIstihaza;
      html += `
        <div class="cal-day ${cls}">
          <strong>${F.formatDDMMYYYY(d)}</strong>
          <span>${lbl}</span>
        </div>
      `;
    }
    container.innerHTML = html;
  }

  function renderHistory() {
    const list = document.getElementById("history-list");
    const items = loadHistory();
    if (!items.length) {
      list.innerHTML = `<p class="hint-text">${T.history.empty}</p>`;
      return;
    }
    list.innerHTML = items
      .map(
        (item) => `
      <div class="history-item">
        <strong>${item.type === "haiz" ? T.history.typeHaiz : T.history.typeNifas}</strong>
        <div>${T.history.dateRange}: ${item.startFormatted} — ${item.endFormatted}</div>
        <div>${T.history.daysSummary}: ${item.statusText} (${T.result.totalDays}: ${item.totalDays})</div>
      </div>
    `
      )
      .join("");
  }

  function renderBookmarks() {
    const list = document.getElementById("bookmarks-list");
    let items = [];
    try { items = JSON.parse(localStorage.getItem(STORAGE_BOOKMARKS) || "[]"); } catch (e) {}
    if (!items.length) {
      list.innerHTML = `<p class="hint-text">${T.bookmarks.empty}</p>`;
      return;
    }
    list.innerHTML = items
      .map(
        (bm) => `
      <div class="history-item" style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;">
        <div>
          <strong>${bm.dateFormatted}${settings.showHijri && bm.hijri ? ` (${bm.hijri})` : ""}</strong>
          <div>${bm.note}</div>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-bm-del="${bm.id}">${T.bookmarks.deleteBtn}</button>
      </div>
    `
      )
      .join("");
    list.querySelectorAll("[data-bm-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-bm-del"));
        const next = items.filter((x) => x.id !== id);
        localStorage.setItem(STORAGE_BOOKMARKS, JSON.stringify(next));
        renderBookmarks();
      });
    });
  }

  function setupEvents() {
    document.getElementById("mobile-menu-btn").addEventListener("click", () => {
      document.getElementById("sidebar-nav").classList.toggle("open");
    });

    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    document.querySelectorAll(".action-card").forEach((card) => {
      card.addEventListener("click", () => switchView(card.dataset.goto));
    });

    ["haiz-start", "haiz-end", "nifas-start", "nifas-end", "bm-date"].forEach((id) => {
      document.getElementById(id).addEventListener("change", () => updateDatePreview(id, `${id}-preview`));
    });

    // Haiz Form
    document.getElementById("haiz-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const errBox = document.getElementById("haiz-error");
      errBox.classList.add("hidden");

      const res = F.calculateHaiz({
        startStr: document.getElementById("haiz-start").value,
        endStr: document.getElementById("haiz-end").value,
        previousHabit: document.getElementById("haiz-habit").value,
        purityDays: document.getElementById("haiz-purity").value,
        isFirstTime: document.getElementById("haiz-first-time").checked,
        notes: document.getElementById("haiz-notes").value
      });

      if (res.error) {
        errBox.textContent = res.error;
        errBox.classList.remove("hidden");
        document.getElementById("haiz-result-card").classList.add("hidden");
        return;
      }

      lastResult = res;
      renderResult("haiz", res);
      showToast(T.messages.haizReady);
    });

    document.getElementById("btn-haiz-reset").addEventListener("click", () => {
      document.getElementById("haiz-form").reset();
      document.getElementById("haiz-error").classList.add("hidden");
      document.getElementById("haiz-result-card").classList.add("hidden");
      document.getElementById("haiz-start-preview").textContent = "";
      document.getElementById("haiz-end-preview").textContent = "";
    });

    // Nifas Form
    document.getElementById("nifas-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const errBox = document.getElementById("nifas-error");
      errBox.classList.add("hidden");

      const res = F.calculateNifas({
        startStr: document.getElementById("nifas-start").value,
        endStr: document.getElementById("nifas-end").value,
        previousHabit: document.getElementById("nifas-habit").value,
        isFirstTime: document.getElementById("nifas-first-time").checked
      });

      if (res.error) {
        errBox.textContent = res.error;
        errBox.classList.remove("hidden");
        document.getElementById("nifas-result-card").classList.add("hidden");
        return;
      }

      lastResult = res;
      renderResult("nifas", res);
      showToast(T.messages.nifasReady);
    });

    document.getElementById("btn-nifas-reset").addEventListener("click", () => {
      document.getElementById("nifas-form").reset();
      document.getElementById("nifas-error").classList.add("hidden");
      document.getElementById("nifas-result-card").classList.add("hidden");
      document.getElementById("nifas-start-preview").textContent = "";
      document.getElementById("nifas-end-preview").textContent = "";
    });

    // Save to History
    ["btn-haiz-save", "btn-nifas-save"].forEach((id) => {
      document.getElementById(id).addEventListener("click", () => {
        if (!lastResult) return;
        const items = loadHistory();
        items.unshift({
          type: lastResult.type,
          startFormatted: lastResult.startFormatted,
          endFormatted: lastResult.endFormatted,
          totalDays: lastResult.totalDays,
          statusText: lastResult.statusText
        });
        saveHistory(items);
        showToast(T.result.savedToast);
      });
    });

    document.getElementById("btn-clear-history").addEventListener("click", () => {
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
      let items = [];
      try { items = JSON.parse(localStorage.getItem(STORAGE_BOOKMARKS) || "[]"); } catch (err) {}
      items.unshift({
        id: Date.now(),
        dateFormatted: F.formatDDMMYYYY(d),
        hijri: F.formatHijri(d),
        note
      });
      localStorage.setItem(STORAGE_BOOKMARKS, JSON.stringify(items));
      document.getElementById("bookmark-form").reset();
      document.getElementById("bm-date-preview").textContent = "";
      renderBookmarks();
      showToast(T.bookmarks.savedToast);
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
      const errBox = document.getElementById("ask-ai-error");
      const resCard = document.getElementById("ask-ai-result-card");
      errBox.classList.add("hidden");

      const text = document.getElementById("ask-ai-input").value;
      const out = window.AskAIAnalyzer.analyze(text);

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
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.4rem;">
            <h4 style="margin:0;">${ep.title}</h4>
            <span class="legend-badge ${ep.badgeClass}">${ep.badge}</span>
          </div>
          <p>${ep.explanation}</p>
        </div>
      `
        )
        .join("");

      resCard.classList.remove("hidden");
    });
  }

  bindStaticText();
  applySettings();
  setupEvents();
})();
