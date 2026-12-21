// Offline Rule-Based Date Case Analyzer ("Masla Checker / Date Case Analyzer")
// Works 100% locally in Roman Urdu, English, and Urdu without external AI APIs.

window.AskAIAnalyzer = (function () {
  const F = window.FiqhCalculator;
  const MS_PER_DAY = 24 * 60 * 60 * 1000;

  const MONTHS = {
    jan: 0, january: 0, "جنوری": 0,
    feb: 1, february: 1, "فروری": 1,
    mar: 2, march: 2, "مارچ": 2,
    apr: 3, april: 3, "اپریل": 3,
    may: 4, "مئی": 4,
    jun: 5, june: 5, "جون": 5,
    jul: 6, july: 6, "جولائی": 6,
    aug: 7, august: 7, "اگست": 7,
    sep: 8, sept: 8, september: 8, "ستمبر": 8, "ستمب": 8,
    oct: 9, october: 9, "اکتوبر": 9, "اکتوب": 9,
    nov: 10, november: 10, "نومبر": 10,
    dec: 11, december: 11, "دسمبر": 11
  };

  function getDict(lang) {
    if (lang === "en" && window.ENGLISH) return window.ENGLISH;
    if (lang === "ur" && window.URDU) return window.URDU;
    return window.ROMAN_URDU;
  }

  // Bug 5: normalize Urdu/Persian (۰-۹) and Eastern Arabic (٠-٩) digits to ASCII 0-9
  function normalizeDigits(str) {
    return String(str)
      .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06F0))
      .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
  }

  function makeValidDate(day, monthIdx, year) {
    const d = new Date(year, monthIdx, day);
    if (isNaN(d.getTime())) return null;
    if (d.getFullYear() !== year || d.getMonth() !== monthIdx || d.getDate() !== day) return null;
    return d;
  }

  function diffDays(d1, d2) {
    const u1 = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
    const u2 = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());
    return Math.floor((u2 - u1) / MS_PER_DAY);
  }

  // Bug 11: if an implicit-year date lands >30 days in the future, move to previous year
  function resolveImplicitYear(day, monIdx, refDate, baseYear) {
    const candidate = makeValidDate(day, monIdx, baseYear);
    if (!candidate) return null;
    const aheadDays = diffDays(refDate, candidate);
    if (aheadDays > 30) {
      return makeValidDate(day, monIdx, baseYear - 1);
    }
    return candidate;
  }

  function getClauseBounds(text, matchStart, matchEnd, prevEnd, nextStart) {
    const leftHard = Math.max(prevEnd, 0);
    const rightHard = Math.min(nextStart, text.length);

    let leftText = text.slice(leftHard, matchStart);
    const leftBreak = leftText.search(/[.,;۔\n][^.,;۔\n]*$/);
    if (leftBreak !== -1) {
      leftText = leftText.slice(leftBreak + 1);
    }
    // Stop at clause connector before date so prior episode's "delivery" doesn't bleed
    const leftConn = leftText.match(/(?:^|\s)(phir|then|پھر)\s+/gi);
    if (leftConn) {
      const lastConn = leftConn[leftConn.length - 1];
      const idx = leftText.lastIndexOf(lastConn);
      if (idx !== -1) leftText = leftText.slice(idx + lastConn.length);
    }

    let rightText = text.slice(matchEnd, rightHard);
    const rightBreak = rightText.search(/[.,;۔\n]/);
    if (rightBreak !== -1) {
      rightText = rightText.slice(0, rightBreak);
    }
    const rightConn = rightText.search(/\s+(phir|then|پھر)\s+/i);
    if (rightConn !== -1) {
      rightText = rightText.slice(0, rightConn);
    }

    return { leftText, rightText, fullClause: `${leftText} ${rightText}` };
  }

  function extractEpisodes(rawText, referenceDate) {
    const normalized = normalizeDigits(rawText);
    const lower = normalized.toLowerCase();
    const refDate = referenceDate instanceof Date && !isNaN(referenceDate.getTime()) ? referenceDate : new Date();
    const baseYear = refDate.getFullYear();

    let lastMonth = -1;
    let lastYear = baseYear;
    let reverseRangeError = false;

    const monthNames = Object.keys(MONTHS)
      .sort((a, b) => b.length - a.length)
      .join("|");
    const rangeConn = `(?:se|to|ta|سے|تک|تا|[-–])`;

    // Bug 4: Numeric date ranges FIRST, then cross-month named, same-month named, single numeric, single named
    const tokenRegex = new RegExp(
      // 1) Numeric range: "01-11-2026 se 06-11-2026" or "01/11/2026 سے 06/11/2026"
      `(\\d{1,2})[-/](\\d{1,2})[-/](\\d{4})\\s*${rangeConn}\\s*(\\d{1,2})[-/](\\d{1,2})[-/](\\d{4})` +
      // 2) Cross-month named range: "28 nov se 3 dec" or "28 نومبر سے 3 دسمبر"
      `|(\\d{1,2})\\s+(${monthNames})\\s*${rangeConn}\\s*(\\d{1,2})\\s+(${monthNames})` +
      // 3) Same-month named range: "2 se 4 december" or "2 سے 4 دسمبر"
      `|(\\d{1,2})\\s*${rangeConn}\\s*(\\d{1,2})\\s+(${monthNames})` +
      // 4) Single numeric date: "06-10-2026"
      `|(\\d{1,2})[-/](\\d{1,2})[-/](\\d{4})` +
      // 5) Single named date: "6 oct" or "1 نومبر"
      `|(\\d{1,2})\\s+(${monthNames})`,
      "gi"
    );

    const matches = [];
    let m;
    while ((m = tokenRegex.exec(lower)) !== null) {
      const mStart = m.index;
      const mEnd = tokenRegex.lastIndex;
      const preText = lower.slice(Math.max(0, mStart - 25), mStart);
      const hasBeforeWord = /(pehle|before|پہلے)\s*/i.test(preText);

      if (m[1] && m[2] && m[3] && m[4] && m[5] && m[6]) {
        // Numeric range
        const start = makeValidDate(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
        const end = makeValidDate(parseInt(m[4], 10), parseInt(m[5], 10) - 1, parseInt(m[6], 10));
        if (!start || !end) continue;
        if (end < start) { reverseRangeError = true; continue; }
        lastMonth = end.getMonth();
        lastYear = end.getFullYear();
        matches.push({ index: mStart, endIndex: mEnd, start, end, days: diffDays(start, end) + 1 });
      } else if (m[7] && m[8] && m[9] && m[10]) {
        // Cross-month named range
        const d1 = parseInt(m[7], 10);
        const mon1 = MONTHS[m[8].toLowerCase()];
        const d2 = parseInt(m[9], 10);
        const mon2 = MONTHS[m[10].toLowerCase()];
        let yr = lastYear;
        if (!hasBeforeWord && lastMonth >= 9 && mon1 <= 2) {
          yr = lastYear + 1;
        }
        const start = resolveImplicitYear(d1, mon1, refDate, yr);
        if (!start) continue;
        const endYr = mon2 < mon1 ? start.getFullYear() + 1 : start.getFullYear();
        const end = makeValidDate(d2, mon2, endYr);
        if (!end) continue;
        if (end < start) { reverseRangeError = true; continue; }
        lastMonth = end.getMonth();
        lastYear = end.getFullYear();
        matches.push({ index: mStart, endIndex: mEnd, start, end, days: diffDays(start, end) + 1 });
      } else if (m[11] && m[12] && m[13]) {
        // Same-month named range
        const d1 = parseInt(m[11], 10);
        const d2 = parseInt(m[12], 10);
        const mon = MONTHS[m[13].toLowerCase()];
        let yr = lastYear;
        if (!hasBeforeWord && lastMonth >= 9 && mon <= 2) {
          yr = lastYear + 1;
        }
        const start = resolveImplicitYear(d1, mon, refDate, yr);
        if (!start) continue;
        const end = makeValidDate(d2, mon, start.getFullYear());
        if (!end) continue;
        if (end < start) { reverseRangeError = true; continue; }
        lastMonth = end.getMonth();
        lastYear = end.getFullYear();
        matches.push({ index: mStart, endIndex: mEnd, start, end, days: diffDays(start, end) + 1 });
      } else if (m[14] && m[15] && m[16]) {
        // Single numeric date
        const start = makeValidDate(parseInt(m[14], 10), parseInt(m[15], 10) - 1, parseInt(m[16], 10));
        if (!start) continue;
        lastMonth = start.getMonth();
        lastYear = start.getFullYear();
        matches.push({ index: mStart, endIndex: mEnd, start, end: null, days: null });
      } else if (m[17] && m[18]) {
        // Single named date
        const d1 = parseInt(m[17], 10);
        const mon = MONTHS[m[18].toLowerCase()];
        let yr = lastYear;
        // Bug 3: ONLY roll year forward when moving from late year (Oct–Dec) to early year (Jan–Mar)
        // in forward chronological order (never on "pehle"/"before"/"پہلے" or Dec->Nov)
        if (!hasBeforeWord && lastMonth >= 9 && mon <= 2) {
          yr = lastYear + 1;
        }
        const start = resolveImplicitYear(d1, mon, refDate, yr);
        if (!start) continue;
        lastMonth = start.getMonth();
        lastYear = start.getFullYear();
        matches.push({ index: mStart, endIndex: mEnd, start, end: null, days: null });
      }
    }

    const episodes = [];
    for (let i = 0; i < matches.length; i++) {
      const cur = matches[i];
      const prevEnd = i > 0 ? matches[i - 1].endIndex : 0;
      const nextStart = i + 1 < matches.length ? matches[i + 1].index : lower.length;

      // Bug 2: inspect clause BEFORE and AFTER date
      const clause = getClauseBounds(lower, cur.index, cur.endIndex, prevEnd, nextStart);
      const isDelivery = /delivery|dilivery|wiladat|paidaish|bacha|birth|ولادت|پیدائش|ڈیلیوری|بچہ/.test(clause.fullClause);

      if (cur.days === null) {
        // Filter out "din baad" / "days later" / "دن بعد"
        const cleaned = clause.rightText
          .replace(/\d{1,3}\s*(?:din|days?|roz|دن|روز)\s*(?:baad|later|after|بعد)/gi, " ")
          .replace(/\d{1,3}\s*(?:din|days?|roz|دن|روز)\s*(?:pehle|before|پہلے)/gi, " ");
        const durMatch = cleaned.match(/(\d{1,3})\s*(?:din|days?|roz|دن|روز)/i);
        if (durMatch) {
          cur.days = Math.max(1, parseInt(durMatch[1], 10));
          cur.end = F.addDays(cur.start, cur.days - 1);
        } else {
          cur.days = 1;
          cur.end = cur.start;
          const saysOngoing = /phir se aaya|shuru|jaari|ongoing|still|شروع|جاری|چل رہا|دوبارہ آیا/.test(clause.rightText);
          const saysStopped = /ruk gaya|band ho gaya|stopped|بند|ختم|رک گیا/.test(clause.rightText);
          cur.ongoing = saysOngoing && !saysStopped;
        }
      }

      episodes.push({
        start: cur.start,
        end: cur.end,
        days: cur.days,
        isDelivery,
        ongoing: Boolean(cur.ongoing)
      });
    }

    // Bug 3: sort chronologically after resolving years safely
    episodes.sort((a, b) => a.start - b.start);

    return { episodes, reverseRangeError };
  }

  function labelsFor(lang) {
    if (lang === "en") {
      return {
        epTitle: (i, lbl) => `Episode ${i + 1}: ${lbl}`,
        to: "to",
        days: "days",
        nifas: "Nifas",
        nifasIst: "Nifas + Istihaza",
        haiz: "Haiz",
        haizIst: "Haiz + Istihaza",
        istihaza: "Istihaza",
        review: "Review Needed (Haiz / Istihaza)",
        nifasExp: (d) => `Post-natal bleeding lasted ${d} days (within 40 days). This is Nifas. Prayer and fasting are excused.`,
        nifasSplitExp: (d) => `Post-natal bleeding exceeded 40 days (${d} days). First 40 days are Nifas and remaining ${d - 40} days are Istihaza.`,
        postDelSpotExp: (gap) => `This bleeding appeared only ${gap} days after Nifas ended (<15 days purity). In Hanafi fiqh, at least 15 days of purity are required, so this is Istihaza.`,
        within10Exp: (dt) => `This bleeding returned within 10 days of the previous Haiz (${dt}). If it stops within 10 days, it may combine with the intervening purity as Haiz; if it continues beyond 10 days, further review is required.`,
        shortPurityExp: (p) => `Only ${p} purity days passed since the last valid Nifas/Haiz (<15 days). In Hanafi fiqh this counts as Istihaza; prayers and fasting remain obligatory.`,
        under3Exp: (d) => `Bleeding lasted only ${d} day(s) (<3 days). Minimum Haiz duration is 3 days, so this is Istihaza.`,
        haizExp: (p, d) => `After sufficient purity (${p}), bleeding lasted ${d} days (within 3–10 days). This counts as Haiz.`,
        haizSplitExp: (d) => `Bleeding exceeded 10 days (${d} days). First 10 days (or previous habit) are Haiz and remaining days are Istihaza.`,
        ongoingNote: " Note: Bleeding appears ongoing; final ruling depends on when it stops.",
        summaryOk: (n) => `Preliminary Hanafi fiqh analysis completed for ${n} episode(s).`,
        summaryCheck: (n) => `${n} episode(s) analyzed. Based on your data, further scholarly verification is recommended.`,
        namazNote: "During Haiz and Nifas, prayers and fasting are excused (fasts require Qaza later; prayers do not). During Istihaza, fresh Wudu is required for each prayer time and fasting remains obligatory.",
        reverseErr: "One of the date ranges is reversed (end date is earlier than start date). Please correct it."
      };
    }
    if (lang === "ur") {
      return {
        epTitle: (i, lbl) => `مرحلہ ${i + 1}: ${lbl}`,
        to: "تا",
        days: "دن",
        nifas: "نفاس",
        nifasIst: "نفاس + استحاضہ",
        haiz: "حیض",
        haizIst: "حیض + استحاضہ",
        istihaza: "استحاضہ",
        review: "مزید جانچ ضروری (حیض / استحاضہ)",
        nifasExp: (d) => `ولادت کے بعد ${d} دن خون آیا جو 40 دن کے اندر ہے۔ یہ مکمل نفاس ہے؛ اس دوران نماز اور روزہ معاف ہے۔`,
        nifasSplitExp: (d) => `ولادت کے بعد خون 40 دن سے بڑھ گیا (${d} دن)۔ پہلے 40 دن نفاس اور باقی ${d - 40} دن استحاضہ ہوں گے۔`,
        postDelSpotExp: (gap) => `نفاس کے بعد صرف ${gap} دن پاکی گزری ہے (15 دن سے کم)۔ حنفی فقہ میں کم از کم 15 دن پاکی ضروری ہے، اس لیے یہ استحاضہ ہے۔`,
        within10Exp: (dt) => `یہ خون پچھلے حیض (${dt}) کے 10 دن کے اندر دوبارہ آیا ہے۔ اگر 10 دن کے اندر بند ہو جائے تو درمیانی پاکی سمیت حیض ہو سکتا ہے، اور اگر بڑھ جائے تو شرعی جانچ ضروری ہے۔`,
        shortPurityExp: (p) => `پچھلے نفاس/حیض کے بعد صرف ${p} دن پاکی گزری ہے (15 دن سے کم)۔ اس لیے یہ خون استحاضہ ہے؛ نماز اور روزہ فرض ہے۔`,
        under3Exp: (d) => `خون صرف ${d} دن آیا (3 دن سے کم)۔ حیض کی کم از کم مدت 3 دن ہے، اس لیے یہ استحاضہ ہے۔`,
        haizExp: (p, d) => `پاکی کی مدت (${p}) پوری ہونے کے بعد ${d} دن خون آیا (3 تا 10 دن)، لہٰذا یہ حیض شمار ہوگا۔`,
        haizSplitExp: (d) => `خون 10 دن سے زیادہ (${d} دن) آیا ہے۔ پہلے 10 دن (یا پچھلی عادت کے مطابق) حیض اور باقی استحاضہ ہوں گے۔`,
        ongoingNote: " نوٹ: خون جاری معلوم ہوتا ہے؛ حتمی حکم رکنے کے بعد واضح ہوگا۔",
        summaryOk: (n) => `آپ کے مسئلے کے کل ${n} مراحل کا ابتدائی حنفی فقہی تجزیہ مکمل ہو گیا ہے۔`,
        summaryCheck: (n) => `کل ${n} مراحل شامل ہیں۔ آپ کے ڈیٹا کی بنیاد پر مزید شرعی جانچ ضروری ہے۔`,
        namazNote: "حیض اور نفاس کے دنوں میں نماز اور روزہ معاف ہے (بعد میں صرف روزوں کی قضا ہوگی، نماز کی نہیں)۔ استحاضہ کے دنوں میں ہر نماز کے لیے نیا وضو کرکے نماز اور روزہ ادا کرنا فرض ہے۔",
        reverseErr: "ایک تاریخ کی حد غلط ہے (آخری تاریخ پہلی تاریخ سے پہلے ہے)۔ براہ کرم درست کریں۔"
      };
    }
    return {
      epTitle: (i, lbl) => `Marhala ${i + 1}: ${lbl}`,
      to: "se",
      days: "din",
      nifas: "Nifas",
      nifasIst: "Nifas + Istihaza",
      haiz: "Haiz",
      haizIst: "Haiz + Istihaza",
      istihaza: "Istihaza",
      review: "Mazeed Jaanch Zaroori (Haiz / Istihaza)",
      nifasExp: (d) => `Wiladat (delivery) ke baad ${d} din khoon aaya, jo 40 din ke andar hai. Hanafi fiqh ke mutabiq yeh mukammal Nifas hai. Is dauran namaz aur roza maaf hai.`,
      nifasSplitExp: (d) => `Wiladat ke baad khoon 40 din se badh gaya hai (${d} din). Pehle 40 din Nifas aur baqi ${d - 40} din Istihaza shumar honge.`,
      postDelSpotExp: (gap) => `Nifas ke baad paaki ke sirf ${gap} din guzre hain (15 din se kam). Hanafi fiqh mein kam az kam 15 din paaki zaroori hai, is liye yeh khoon Istihaza hai.`,
      within10Exp: (dt) => `Yeh khoon pichle Haiz (${dt}) ke 10 din ke andar dobara aaya hai. Agar yeh 10 din ke andar band ho jaye to darmiyani paaki samait Haiz shumar ho sakta hai, aur agar 10 din se badh jaye to sharai jaanch zaroori hai.`,
      shortPurityExp: (p) => `Pichle Nifas/Haiz ke baad paaki ke sirf ${p} din guzre hain (jo 15 din se kam hain). Hanafi fiqh mein kam az kam 15 din paaki zaroori hai, is liye yeh Istihaza hai. Namaz aur roza ada karna zaroori hai.`,
      under3Exp: (d) => `Khoon sirf ${d} din aaya hai (3 din se kam). Haiz ki kam az kam muddat 3 din hai, is liye yeh Istihaza shumar hoga.`,
      haizExp: (p, d) => `Paaki ki muddat (${p}) poori hone ke baad ${d} din khoon aaya, jo 3 se 10 din ke andar hai. Lehaza yeh Haiz shumar hoga.`,
      haizSplitExp: (d) => `Khoon 10 din se zyada (${d} din) aaya hai. Pehle 10 din (ya pichli aadat ke mutabiq) Haiz aur baqi din Istihaza honge.`,
      ongoingNote: " Note: Khoon abhi jaari lagta hai; hatmi hukm rukne ke baad wazeh hoga.",
      summaryOk: (n) => `Aapke masle ke kul ${n} marahil ka Hanafi fiqh ke mutabiq ibtidai tajziya mukammal ho gaya hai.`,
      summaryCheck: (n) => `Aapke masle mein kul ${n} marahil shamil hain. Mazeed sharai jaanch zaroori hai.`,
      namazNote: "Haiz aur Nifas ke dino mein namaz aur roza maaf hai (baad mein sirf roze ki qaza hogi, namaz ki nahi). Istihaza ke dino mein har namaz ke liye naya wuzu karke namaz aur roza ada karna farz hai.",
      reverseErr: "Ek date range ulta darj hai (band hone ki tareekh shuru se pehle hai). Baraye meherbani durust karein."
    };
  }

  function analyze(text, lang, hijriOffset, referenceDate) {
    const activeLang = lang || "roman-urdu";
    const T = getDict(activeLang);
    const L = labelsFor(activeLang);

    if (!text || !text.trim()) {
      return { error: T.askAi.errEmpty };
    }

    const { episodes, reverseRangeError } = extractEpisodes(text, referenceDate);
    if (reverseRangeError) {
      return { error: L.reverseErr };
    }
    if (!episodes.length) {
      return { error: T.askAi.errNoDates };
    }

    const results = [];
    let lastValidEnd = null;
    let lastHaizStart = null;
    let prevWasDelivery = false;
    let hasNeedsCheck = false;

    for (let i = 0; i < episodes.length; i++) {
      const ep = episodes[i];
      const startFmt = F.formatDDMMYYYY(ep.start);
      const endFmt = F.formatDDMMYYYY(ep.end);
      const dateLabel = ep.days > 1 ? `${startFmt} ${L.to} ${endFmt} (${ep.days} ${L.days})` : `${startFmt} (${ep.days} ${L.days})`;
      const ongoingSuffix = ep.ongoing ? L.ongoingNote : "";

      if (ep.isDelivery) {
        prevWasDelivery = true;
        if (ep.days <= 40) {
          lastValidEnd = ep.end;
          results.push({
            title: L.epTitle(i, dateLabel),
            badge: L.nifas,
            badgeClass: "badge-nifas",
            explanation: L.nifasExp(ep.days) + ongoingSuffix,
            startISO: F.formatISO(ep.start),
            endISO: F.formatISO(ep.end),
            days: ep.days
          });
        } else {
          lastValidEnd = F.addDays(ep.start, 39);
          results.push({
            title: L.epTitle(i, dateLabel),
            badge: L.nifasIst,
            badgeClass: "badge-nifas",
            explanation: L.nifasSplitExp(ep.days) + ongoingSuffix,
            startISO: F.formatISO(ep.start),
            endISO: F.formatISO(ep.end),
            days: ep.days
          });
        }
        continue;
      }

      const puritySinceLastValid = lastValidEnd ? diffDays(lastValidEnd, ep.start) - 1 : 999;

      if (prevWasDelivery && puritySinceLastValid < 15) {
        results.push({
          title: L.epTitle(i, dateLabel),
          badge: L.istihaza,
          badgeClass: "badge-istihaza",
          explanation: L.postDelSpotExp(puritySinceLastValid) + ongoingSuffix,
          startISO: F.formatISO(ep.start),
          endISO: F.formatISO(ep.end),
          days: ep.days
        });
        prevWasDelivery = false;
        continue;
      }
      prevWasDelivery = false;

      if (lastHaizStart && diffDays(lastHaizStart, ep.start) + 1 <= 10) {
        hasNeedsCheck = true;
        results.push({
          title: L.epTitle(i, dateLabel),
          badge: L.review,
          badgeClass: "badge-istihaza",
          explanation: L.within10Exp(F.formatDDMMYYYY(lastHaizStart)) + ongoingSuffix,
          startISO: F.formatISO(ep.start),
          endISO: F.formatISO(ep.end),
          days: ep.days
        });
        continue;
      }

      if (puritySinceLastValid < 15) {
        results.push({
          title: L.epTitle(i, dateLabel),
          badge: L.istihaza,
          badgeClass: "badge-istihaza",
          explanation: L.shortPurityExp(puritySinceLastValid) + ongoingSuffix,
          startISO: F.formatISO(ep.start),
          endISO: F.formatISO(ep.end),
          days: ep.days
        });
        continue;
      }

      if (ep.days < 3) {
        results.push({
          title: L.epTitle(i, dateLabel),
          badge: L.istihaza,
          badgeClass: "badge-istihaza",
          explanation: L.under3Exp(ep.days) + ongoingSuffix,
          startISO: F.formatISO(ep.start),
          endISO: F.formatISO(ep.end),
          days: ep.days
        });
      } else if (ep.days <= 10) {
        lastValidEnd = ep.end;
        lastHaizStart = ep.start;
        results.push({
          title: L.epTitle(i, dateLabel),
          badge: L.haiz,
          badgeClass: "badge-haiz",
          explanation: L.haizExp(puritySinceLastValid >= 999 ? "15+" : `${puritySinceLastValid} ${L.days}`, ep.days) + ongoingSuffix,
          startISO: F.formatISO(ep.start),
          endISO: F.formatISO(ep.end),
          days: ep.days
        });
      } else {
        lastValidEnd = F.addDays(ep.start, 9);
        lastHaizStart = ep.start;
        results.push({
          title: L.epTitle(i, dateLabel),
          badge: L.haizIst,
          badgeClass: "badge-haiz",
          explanation: L.haizSplitExp(ep.days) + ongoingSuffix,
          startISO: F.formatISO(ep.start),
          endISO: F.formatISO(ep.end),
          days: ep.days
        });
      }
    }

    return {
      summary: hasNeedsCheck ? L.summaryCheck(results.length) : L.summaryOk(results.length),
      episodes: results,
      namazNote: L.namazNote,
      needsCheck: hasNeedsCheck
    };
  }

  return { analyze, normalizeDigits, extractEpisodes };
})();
