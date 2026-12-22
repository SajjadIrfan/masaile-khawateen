// TuhrTrack — Offline Rule-Based Date Case Analyzer
// Supports English, Roman Urdu, and Urdu script (no external AI APIs).
// Handles: comma durations, start+end pairs, "یکم"/"yakum", month-first, ISO, 2-digit years,
// day-only phrasing, overlap rejection, future-date warnings, Nifas Tuhr-e-Mutakhallil (s.105),
// and Mubtadia short-purity continuous bleeding (s.28 masla 4).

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

  function normalizeDigits(str) {
    return String(str)
      .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06F0))
      .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
  }

  function normalizeYear(y) {
    const n = parseInt(y, 10);
    if (n < 100) return 2000 + n;
    return n;
  }

  function parseDayToken(tok) {
    const t = String(tok).trim().toLowerCase();
    if (t === "یکم" || t === "yakum" || t === "yakam") return 1;
    return parseInt(t, 10);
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

  function resolveImplicitYear(day, monIdx, refDate, baseYear) {
    const candidate = makeValidDate(day, monIdx, baseYear);
    if (!candidate) return null;
    if (diffDays(refDate, candidate) > 30) {
      return makeValidDate(day, monIdx, baseYear - 1);
    }
    return candidate;
  }

  function getTodayLocal(referenceDate) {
    const base = referenceDate instanceof Date && !isNaN(referenceDate.getTime()) ? referenceDate : new Date();
    return new Date(base.getFullYear(), base.getMonth(), base.getDate());
  }

  function extractEpisodes(rawText, referenceDate) {
    const normalized = normalizeDigits(rawText);
    const lower = normalized.toLowerCase();
    const refDate = getTodayLocal(referenceDate);
    const baseYear = refDate.getFullYear();

    let lastMonth = -1;
    let lastYear = baseYear;
    let reverseRangeError = false;

    const monthNames = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
    const dayTok = `(?:یکم|yakum|yakam|\\d{1,2})`;
    const rangeConn = `(?:se|to|ta|سے|تک|تا|[-–])`;

    const tokenRegex = new RegExp(
      // 1) ISO range: 2026-11-01 to 2026-11-06
      `(\\d{4})-(\\d{2})-(\\d{2})\\s*${rangeConn}\\s*(\\d{4})-(\\d{2})-(\\d{2})` +
      // 2) Numeric range (4- or 2-digit year): 01-11-2026 se 06-11-2026, 01-11-26 se 06-11-26
      `|(\\d{1,2})[-/](\\d{1,2})[-/](\\d{2,4})\\s*${rangeConn}\\s*(\\d{1,2})[-/](\\d{1,2})[-/](\\d{2,4})` +
      // 3) Month-first cross-month range: Nov 5 to Dec 2
      `|(${monthNames})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*${rangeConn}\\s*(${monthNames})\\s+(\\d{1,2})(?:st|nd|rd|th)?` +
      // 4) Month-first same-month range: Nov 5 to 10
      `|(${monthNames})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*${rangeConn}\\s*(\\d{1,2})(?:st|nd|rd|th)?` +
      // 5) Day-first cross-month named range (incl. یکم/yakum): 28 nov se 3 dec
      `|(${dayTok})\\s+(${monthNames})\\s*${rangeConn}\\s*(${dayTok})\\s+(${monthNames})` +
      // 6) Day-first same-month named range (incl. یکم/yakum): یکم نومبر سے 6 نومبر
      `|(${dayTok})\\s*${rangeConn}\\s*(${dayTok})\\s+(${monthNames})` +
      // 7) Single ISO date: 2026-11-01
      `|(\\d{4})-(\\d{2})-(\\d{2})` +
      // 8) Single numeric date (4- or 2-digit year): 01-11-2026, 01/11/26
      `|(\\d{1,2})[-/](\\d{1,2})[-/](\\d{2,4})` +
      // 9) Month-first single date: November 5, 2026 / Nov 5
      `|(${monthNames})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{2,4}))?` +
      // 10) Day-first single named date (incl. یکم/yakum, optional 2/4-digit year): 1 nov 26 / 6 oct
      `|(${dayTok})\\s+(${monthNames})(?:,?\\s+(\\d{2,4}))?` +
      // 11) Day-only phrasing: 5 tareekh / 5 تاریخ / 5th
      `|(\\d{1,2})(?:st|nd|rd|th|\\s*(?:tareekh|tarikh|تاریخ))`,
      "gi"
    );

    const rawMatches = [];
    let m;
    while ((m = tokenRegex.exec(lower)) !== null) {
      const mStart = m.index;
      const mEnd = tokenRegex.lastIndex;
      const preText = lower.slice(Math.max(0, mStart - 25), mStart);
      const hasBeforeWord = /(pehle|before|پہلے)\s*/i.test(preText);

      // Guard: avoid matching "5" in "5 din" as day-only
      const afterSlice = lower.slice(mEnd, mEnd + 10);
      if (m[39] && /^\s*(?:din|days?|roz|دن|روز)/i.test(afterSlice)) {
        continue;
      }

      if (m[1] && m[2] && m[3] && m[4] && m[5] && m[6]) {
        const start = makeValidDate(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10));
        const end = makeValidDate(parseInt(m[6], 10), parseInt(m[5], 10) - 1, parseInt(m[4], 10));
        if (!start || !end) continue;
        if (end < start) { reverseRangeError = true; continue; }
        lastMonth = end.getMonth(); lastYear = end.getFullYear();
        rawMatches.push({ index: mStart, endIndex: mEnd, start, end, days: diffDays(start, end) + 1 });
      } else if (m[7] && m[8] && m[9] && m[10] && m[11] && m[12]) {
        const start = makeValidDate(parseInt(m[7], 10), parseInt(m[8], 10) - 1, normalizeYear(m[9]));
        const end = makeValidDate(parseInt(m[10], 10), parseInt(m[11], 10) - 1, normalizeYear(m[12]));
        if (!start || !end) continue;
        if (end < start) { reverseRangeError = true; continue; }
        lastMonth = end.getMonth(); lastYear = end.getFullYear();
        rawMatches.push({ index: mStart, endIndex: mEnd, start, end, days: diffDays(start, end) + 1 });
      } else if (m[13] && m[14] && m[15] && m[16]) {
        const mon1 = MONTHS[m[13].toLowerCase()];
        const d1 = parseInt(m[14], 10);
        const mon2 = MONTHS[m[15].toLowerCase()];
        const d2 = parseInt(m[16], 10);
        let yr = lastYear;
        if (!hasBeforeWord && lastMonth >= 9 && mon1 <= 2) yr = lastYear + 1;
        const start = makeValidDate(d1, mon1, yr);
        if (!start) continue;
        const endYr = mon2 < mon1 ? start.getFullYear() + 1 : start.getFullYear();
        const end = makeValidDate(d2, mon2, endYr);
        if (!end) continue;
        if (end < start) { reverseRangeError = true; continue; }
        lastMonth = end.getMonth(); lastYear = end.getFullYear();
        rawMatches.push({ index: mStart, endIndex: mEnd, start, end, days: diffDays(start, end) + 1, implicitYear: true });
      } else if (m[17] && m[18] && m[19]) {
        const mon = MONTHS[m[17].toLowerCase()];
        const d1 = parseInt(m[18], 10);
        const d2 = parseInt(m[19], 10);
        let yr = lastYear;
        if (!hasBeforeWord && lastMonth >= 9 && mon <= 2) yr = lastYear + 1;
        const start = makeValidDate(d1, mon, yr);
        if (!start) continue;
        const end = makeValidDate(d2, mon, start.getFullYear());
        if (!end) continue;
        if (end < start) { reverseRangeError = true; continue; }
        lastMonth = end.getMonth(); lastYear = end.getFullYear();
        rawMatches.push({ index: mStart, endIndex: mEnd, start, end, days: diffDays(start, end) + 1, implicitYear: true });
      } else if (m[20] && m[21] && m[22] && m[23]) {
        const d1 = parseDayToken(m[20]);
        const mon1 = MONTHS[m[21].toLowerCase()];
        const d2 = parseDayToken(m[22]);
        const mon2 = MONTHS[m[23].toLowerCase()];
        let yr = lastYear;
        if (!hasBeforeWord && lastMonth >= 9 && mon1 <= 2) yr = lastYear + 1;
        const start = makeValidDate(d1, mon1, yr);
        if (!start) continue;
        const endYr = mon2 < mon1 ? start.getFullYear() + 1 : start.getFullYear();
        const end = makeValidDate(d2, mon2, endYr);
        if (!end) continue;
        if (end < start) { reverseRangeError = true; continue; }
        lastMonth = end.getMonth(); lastYear = end.getFullYear();
        rawMatches.push({ index: mStart, endIndex: mEnd, start, end, days: diffDays(start, end) + 1, implicitYear: true });
      } else if (m[24] && m[25] && m[26]) {
        const d1 = parseDayToken(m[24]);
        const d2 = parseDayToken(m[25]);
        const mon = MONTHS[m[26].toLowerCase()];
        let yr = lastYear;
        if (!hasBeforeWord && lastMonth >= 9 && mon <= 2) yr = lastYear + 1;
        const start = makeValidDate(d1, mon, yr);
        if (!start) continue;
        const end = makeValidDate(d2, mon, start.getFullYear());
        if (!end) continue;
        if (end < start) { reverseRangeError = true; continue; }
        lastMonth = end.getMonth(); lastYear = end.getFullYear();
        rawMatches.push({ index: mStart, endIndex: mEnd, start, end, days: diffDays(start, end) + 1, implicitYear: true });
      } else if (m[27] && m[28] && m[29]) {
        const start = makeValidDate(parseInt(m[29], 10), parseInt(m[28], 10) - 1, parseInt(m[27], 10));
        if (!start) continue;
        lastMonth = start.getMonth(); lastYear = start.getFullYear();
        rawMatches.push({ index: mStart, endIndex: mEnd, start, end: null, days: null, implicitYear: false });
      } else if (m[30] && m[31] && m[32]) {
        const start = makeValidDate(parseInt(m[30], 10), parseInt(m[31], 10) - 1, normalizeYear(m[32]));
        if (!start) continue;
        lastMonth = start.getMonth(); lastYear = start.getFullYear();
        rawMatches.push({ index: mStart, endIndex: mEnd, start, end: null, days: null, implicitYear: false });
      } else if (m[33] && m[34]) {
        const mon = MONTHS[m[33].toLowerCase()];
        const d1 = parseInt(m[34], 10);
        const explicitYr = Boolean(m[35]);
        const yr = explicitYr ? normalizeYear(m[35]) : (!hasBeforeWord && lastMonth >= 9 && mon <= 2 ? lastYear + 1 : lastYear);
        const start = makeValidDate(d1, mon, yr);
        if (!start) continue;
        lastMonth = start.getMonth(); lastYear = start.getFullYear();
        rawMatches.push({ index: mStart, endIndex: mEnd, start, end: null, days: null, implicitYear: !explicitYr });
      } else if (m[36] && m[37]) {
        const d1 = parseDayToken(m[36]);
        const mon = MONTHS[m[37].toLowerCase()];
        const explicitYr = Boolean(m[38]);
        const yr = explicitYr ? normalizeYear(m[38]) : (!hasBeforeWord && lastMonth >= 9 && mon <= 2 ? lastYear + 1 : lastYear);
        const start = makeValidDate(d1, mon, yr);
        if (!start) continue;
        lastMonth = start.getMonth(); lastYear = start.getFullYear();
        rawMatches.push({ index: mStart, endIndex: mEnd, start, end: null, days: null, implicitYear: !explicitYr });
      } else if (m[39]) {
        const d1 = parseInt(m[39], 10);
        let mon = lastMonth !== -1 ? lastMonth : refDate.getMonth();
        let yr = lastYear;
        let start = makeValidDate(d1, mon, yr);
        if (lastMonth === -1 && start && start > refDate) {
          mon -= 1;
          if (mon < 0) { mon = 11; yr -= 1; }
          start = makeValidDate(d1, mon, yr);
        }
        if (!start) continue;
        lastMonth = start.getMonth(); lastYear = start.getFullYear();
        rawMatches.push({ index: mStart, endIndex: mEnd, start, end: null, days: null, implicitYear: true });
      }
    }

    // Whole-sequence implicit year shift: if the latest implicit-year date lands >30 days
    // in the future relative to refDate, shift ALL implicit-year matches back by 1 year together
    // so December NEVER jumps before October!
    const implicitMatches = rawMatches.filter((rm) => rm.implicitYear);
    if (implicitMatches.length > 0) {
      let maxImplicitDate = implicitMatches[0].end || implicitMatches[0].start;
      for (let k = 1; k < implicitMatches.length; k++) {
        const cand = implicitMatches[k].end || implicitMatches[k].start;
        if (cand > maxImplicitDate) maxImplicitDate = cand;
      }
      if (diffDays(refDate, maxImplicitDate) > 30) {
        for (let k = 0; k < implicitMatches.length; k++) {
          const rm = implicitMatches[k];
          rm.start = new Date(rm.start.getFullYear() - 1, rm.start.getMonth(), rm.start.getDate());
          if (rm.end) {
            rm.end = new Date(rm.end.getFullYear() - 1, rm.end.getMonth(), rm.end.getDate());
          }
        }
      }
    }

    // Bug 2: Natural-language start + end date pair merging ("28 nov ko shuru hua aur 4 dec ko band hua")
    const episodes = [];
    for (let i = 0; i < rawMatches.length; i++) {
      const cur = rawMatches[i];
      const prevEnd = i > 0 ? rawMatches[i - 1].endIndex : 0;
      const nextStart = i + 1 < rawMatches.length ? rawMatches[i + 1].index : lower.length;

      // Bounded lookbehind for delivery keyword (stop at ., ;, ۔, \n, or phir/then/پھر)
      let leftText = lower.slice(prevEnd, cur.index);
      const leftBreak = leftText.search(/[.;۔\n][^.;۔\n]*$/);
      if (leftBreak !== -1) leftText = leftText.slice(leftBreak + 1);
      const leftConn = leftText.match(/(?:^|\s)(phir|then|پھر)\s+/gi);
      if (leftConn) {
        const lastC = leftConn[leftConn.length - 1];
        const idx = leftText.lastIndexOf(lastC);
        if (idx !== -1) leftText = leftText.slice(idx + lastC.length);
      }

      // Bug 1: DO NOT truncate post-date snippet at comma (`,`) so "1 nov ko hui, 20 din khoon aaya" keeps 20 din!
      let rightText = lower.slice(cur.endIndex, nextStart);
      const rightHardBreak = rightText.search(/[.;۔\n]/);
      if (rightHardBreak !== -1) rightText = rightText.slice(0, rightHardBreak);
      const rightStageBreak = rightText.search(/\s+(phir|then|پھر)\s+/i);
      if (rightStageBreak !== -1) rightText = rightText.slice(0, rightStageBreak);

      // Pair check with i+1
      if (cur.days === null && i + 1 < rawMatches.length && rawMatches[i + 1].days === null) {
        const nextMatch = rawMatches[i + 1];
        const betweenText = lower.slice(cur.endIndex, nextMatch.index);
        const afterNextEnd = i + 2 < rawMatches.length ? rawMatches[i + 2].index : lower.length;
        const afterNextText = lower.slice(nextMatch.endIndex, Math.min(afterNextEnd, nextMatch.endIndex + 40));
        const hasStartCue = /(shuru|start|started|aaya|شروع|آیا)/i.test(betweenText);
        const hasJoinCue = /(aur|and|to|tak|اور|تک)/i.test(betweenText);
        const hasStopCue = /(band|khatam|ruk|stopped|ended|بند|ختم|رک)/i.test(afterNextText);
        const nextHasDur = /(\d{1,3})\s*(?:din|days?|roz|دن|روز)/i.test(afterNextText);
        if (hasStartCue && hasJoinCue && hasStopCue && !nextHasDur) {
          if (nextMatch.start < cur.start) {
            reverseRangeError = true;
            i += 1;
            continue;
          }
          const isDel = /delivery|dilivery|wiladat|paidaish|bacha|birth|ولادت|پیدائش|ڈیلیوری|بچہ/.test(`${leftText} ${betweenText}`);
          episodes.push({
            start: cur.start,
            end: nextMatch.start,
            days: diffDays(cur.start, nextMatch.start) + 1,
            isDelivery: isDel,
            ongoing: false
          });
          i += 1;
          continue;
        }
      }

      const fullClause = `${leftText} ${rightText}`;
      const isDelivery = /delivery|dilivery|wiladat|paidaish|bacha|birth|ولادت|پیدائش|ڈیلیوری|بچہ/.test(fullClause);

      if (cur.days === null) {
        const cleaned = rightText
          .replace(/\d{1,3}\s*(?:din|days?|roz|دن|روز)\s*(?:baad|later|after|بعد)/gi, " ")
          .replace(/\d{1,3}\s*(?:din|days?|roz|دن|روز)\s*(?:pehle|before|پہلے)/gi, " ");
        const durMatch = cleaned.match(/(\d{1,3})\s*(?:din|days?|roz|دن|روز)/i);
        if (durMatch) {
          cur.days = Math.max(1, parseInt(durMatch[1], 10));
          cur.end = F.addDays(cur.start, cur.days - 1);
        } else {
          cur.days = 1;
          cur.end = cur.start;
          const saysOngoing = /phir se aaya|shuru|jaari|ongoing|still|شروع|جاری|چل رہا|دوبارہ آیا/.test(rightText);
          const saysStopped = /ruk gaya|band ho gaya|stopped|بند|ختم|رک گیا/.test(rightText);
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

    episodes.sort((a, b) => a.start - b.start);

    // Overlap check
    let overlapError = false;
    for (let i = 1; i < episodes.length; i++) {
      if (episodes[i].start <= episodes[i - 1].end) {
        overlapError = true;
        break;
      }
    }

    const isMubtadiaText = /(mubtadia|pehli baar|first time|مبتداءہ|مبتدیہ|پہلی بار)/i.test(lower);

    return { episodes, reverseRangeError, overlapError, isMubtadiaText };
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
        nifasMutakhallilExp: (span) =>
          `This bleeding occurred within 40 days of childbirth (Tuhr-e-Mutakhallil). Under Hanafi fiqh (Imam Abu Hanifa, mufta bihi), intervening purity inside 40 days does NOT break Nifas — the entire ${span}-day span from delivery is Nifas (NOT Haiz).`,
        nifasSplitExp: (d) => `Post-natal bleeding exceeded 40 days (${d} days). First 40 days are Nifas and remaining ${d - 40} days are Istihaza.`,
        postDelSpotExp: (gap) => `This bleeding appeared only ${gap} days after Nifas ended (<15 days purity). In Hanafi fiqh, at least 15 days of purity are required, so this is Istihaza.`,
        mubtadiaMergeExp: (total, h, ist) =>
          `For a first-time (Mubtadia) woman with bleeding returning after <15 days purity, the continuous span (${total} days from Day 1) follows the deterministic 10-day Haiz / 20-day Tuhr rule: first ${h} days Haiz, remaining ${ist} days Istihaza.`,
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
        nifasMutakhallilExp: (span) =>
          `یہ خون ولادت کے 40 دن کے اندر دوبارہ آیا (طہرِ متخلل)۔ حنفی مفتیٰ بہ قول کے مطابق 40 دن کے اندر کی پاکی نفاس کو نہیں توڑتی؛ ولادت سے اب تک کے تمام ${span} دن نفاس ہیں (حیض نہیں)۔`,
        nifasSplitExp: (d) => `ولادت کے بعد خون 40 دن سے بڑھ گیا (${d} دن)۔ پہلے 40 دن نفاس اور باقی ${d - 40} دن استحاضہ ہوں گے۔`,
        postDelSpotExp: (gap) => `نفاس کے بعد صرف ${gap} دن پاکی گزری ہے (15 دن سے کم)۔ حنفی فقہ میں کم از کم 15 دن پاکی ضروری ہے، اس لیے یہ استحاضہ ہے۔`,
        mubtadiaMergeExp: (total, h, ist) =>
          `مبتدیہ (پہلی بار) کو 15 دن سے کم پاکی کے بعد دوبارہ خون آیا، اس لیے دن 1 سے کل ${total} دنوں پر 10 حیض / 20 طہر کا اصول لاگو ہوتا ہے: پہلے ${h} دن حیض، باقی ${ist} دن استحاضہ۔`,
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
      nifasMutakhallilExp: (span) =>
        `Yeh khoon wiladat ke 40 din ke andar dobara aaya (Tuhr-e-Mutakhallil). Hanafi mufta bihi qaul ke mutabiq 40 din ke andar ki paaki Nifas ko nahi todti — wiladat se ab tak ke tamam ${span} din Nifas hain (Haiz nahi).`,
      nifasSplitExp: (d) => `Wiladat ke baad khoon 40 din se badh gaya hai (${d} din). Pehle 40 din Nifas aur baqi ${d - 40} din Istihaza shumar honge.`,
      postDelSpotExp: (gap) => `Nifas ke baad paaki ke sirf ${gap} din guzre hain (15 din se kam). Hanafi fiqh mein kam az kam 15 din paaki zaroori hai, is liye yeh khoon Istihaza hai.`,
      mubtadiaMergeExp: (total, h, ist) =>
        `Mubtadia (pehli baar) ko 15 din se kam paaki ke baad dobara khoon aaya, is liye Din 1 se kul ${total} dino par 10 Haiz / 20 Tuhr usool lagoo hota hai: pehle ${h} din Haiz, baqi ${ist} din Istihaza.`,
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
    const today = getTodayLocal(referenceDate);

    if (!text || !text.trim()) return { error: T.askAi.errEmpty };

    const { episodes, reverseRangeError, overlapError, isMubtadiaText } = extractEpisodes(text, referenceDate);
    if (reverseRangeError) return { error: L.reverseErr };
    if (overlapError) return { error: T.messages.errOverlapDates };
    if (!episodes.length) return { error: T.askAi.errNoDates };

    const hasFutureDateWarning = episodes.some((ep) => ep.start > today || ep.end > today);

    const results = [];
    let lastValidEnd = null;
    let lastHaizStart = null;
    let lastDeliveryStart = null;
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
        lastDeliveryStart = ep.start;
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

      // Section C #1: Nifas Tuhr-e-Mutakhallil (Book s.105)
      if (lastDeliveryStart) {
        const dayFromDeliveryStart = diffDays(lastDeliveryStart, ep.start) + 1;
        if (dayFromDeliveryStart <= 40) {
          const spanFromDelivery = diffDays(lastDeliveryStart, ep.end) + 1;
          if (spanFromDelivery <= 40) {
            lastValidEnd = ep.end;
            results.push({
              title: L.epTitle(i, dateLabel),
              badge: L.nifas,
              badgeClass: "badge-nifas",
              explanation: L.nifasMutakhallilExp(spanFromDelivery) + ongoingSuffix,
              startISO: F.formatISO(ep.start),
              endISO: F.formatISO(ep.end),
              days: spanFromDelivery
            });
          } else {
            lastValidEnd = F.addDays(lastDeliveryStart, 39);
            hasNeedsCheck = true;
            results.push({
              title: L.epTitle(i, dateLabel),
              badge: L.nifasIst,
              badgeClass: "badge-nifas",
              explanation: L.nifasSplitExp(spanFromDelivery) + ongoingSuffix,
              startISO: F.formatISO(ep.start),
              endISO: F.formatISO(ep.end),
              days: spanFromDelivery
            });
          }
          prevWasDelivery = false;
          continue;
        } else {
          const purityAfterNifas = lastValidEnd ? diffDays(lastValidEnd, ep.start) - 1 : 999;
          if (purityAfterNifas >= 15) {
            lastDeliveryStart = null;
          }
        }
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

      // Section C #3: Mubtadia short purity <15 (Book s.28 masla 4)
      if (isMubtadiaText && lastHaizStart && puritySinceLastValid < 15) {
        const mergedTotal = diffDays(lastHaizStart, ep.end) + 1;
        const hDays = Math.min(10, mergedTotal);
        const istDays = Math.max(0, mergedTotal - hDays);
        results.push({
          title: L.epTitle(i, dateLabel),
          badge: L.haizIst,
          badgeClass: "badge-haiz",
          explanation: L.mubtadiaMergeExp(mergedTotal, hDays, istDays) + ongoingSuffix,
          startISO: F.formatISO(lastHaizStart),
          endISO: F.formatISO(ep.end),
          days: mergedTotal
        });
        lastValidEnd = ep.end;
        continue;
      }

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

    const baseSummary = hasNeedsCheck ? L.summaryCheck(results.length) : L.summaryOk(results.length);
    return {
      summary: hasFutureDateWarning ? `${T.messages.futureDateWarning} ${baseSummary}` : baseSummary,
      episodes: results,
      namazNote: L.namazNote,
      needsCheck: hasNeedsCheck,
      hasFutureDateWarning
    };
  }

  return { analyze, normalizeDigits, extractEpisodes };
})();
