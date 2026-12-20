// Offline Rule-Based Date Case Analyzer ("Masla Checker / Date Case Analyzer")
// Works 100% locally in Roman Urdu, English, and Urdu without external AI APIs.

window.AskAIAnalyzer = (function () {
  const F = window.FiqhCalculator;
  const MONTHS = {
    jan: 0, january: 0,
    feb: 1, february: 1,
    mar: 2, march: 2,
    apr: 3, april: 3,
    may: 4,
    jun: 5, june: 5,
    jul: 6, july: 6,
    aug: 7, august: 7,
    sep: 8, sept: 8, september: 8,
    oct: 9, october: 9,
    nov: 10, november: 10,
    dec: 11, december: 11
  };

  function getDict(lang) {
    if (lang === "en" && window.ENGLISH) return window.ENGLISH;
    if (lang === "ur" && window.URDU) return window.URDU;
    return window.ROMAN_URDU;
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
    return Math.floor((u2 - u1) / (24 * 60 * 60 * 1000));
  }

  function extractEpisodes(text) {
    const lower = text.toLowerCase();
    let currentYear = new Date().getFullYear();
    let lastMonth = -1;
    const episodes = [];
    let reverseRangeError = false;

    const monthNames = Object.keys(MONTHS).join("|");
    // Supports:
    // 1) Cross-month: "28 nov se 3 dec"
    // 2) Same-month: "2 se 4 december"
    // 3) Single numeric: "06-10-2026" or "06/10/2026"
    // 4) Single named: "6 oct"
    const tokenRegex = new RegExp(
      `(\\d{1,2})\\s+(${monthNames})\\s*(?:se|to|-)\\s*(\\d{1,2})\\s+(${monthNames})` +
      `|(\\d{1,2})\\s*(?:se|to|-)\\s*(\\d{1,2})\\s+(${monthNames})` +
      `|(\\d{1,2})[-/](\\d{1,2})[-/](\\d{4})` +
      `|(\\d{1,2})\\s+(${monthNames})`,
      "gi"
    );

    const matches = [];
    let m;
    while ((m = tokenRegex.exec(lower)) !== null) {
      if (m[1] && m[2] && m[3] && m[4]) {
        const d1 = parseInt(m[1], 10);
        const mon1 = MONTHS[m[2].toLowerCase()];
        const d2 = parseInt(m[3], 10);
        const mon2 = MONTHS[m[4].toLowerCase()];
        if (lastMonth !== -1 && mon1 < lastMonth) currentYear += 1;
        const start = makeValidDate(d1, mon1, currentYear);
        const endYear = mon2 < mon1 ? currentYear + 1 : currentYear;
        const end = makeValidDate(d2, mon2, endYear);
        if (!start || !end) continue;
        if (end < start) { reverseRangeError = true; continue; }
        lastMonth = mon2;
        currentYear = endYear;
        matches.push({ index: m.index, start, end, days: diffDays(start, end) + 1 });
      } else if (m[5] && m[6] && m[7]) {
        const d1 = parseInt(m[5], 10);
        const d2 = parseInt(m[6], 10);
        const mon = MONTHS[m[7].toLowerCase()];
        if (lastMonth !== -1 && mon < lastMonth) currentYear += 1;
        const start = makeValidDate(d1, mon, currentYear);
        const end = makeValidDate(d2, mon, currentYear);
        if (!start || !end) continue;
        if (end < start) { reverseRangeError = true; continue; }
        lastMonth = mon;
        matches.push({ index: m.index, start, end, days: diffDays(start, end) + 1 });
      } else if (m[8] && m[9] && m[10]) {
        const d1 = parseInt(m[8], 10);
        const mon = parseInt(m[9], 10) - 1;
        const yr = parseInt(m[10], 10);
        const start = makeValidDate(d1, mon, yr);
        if (!start) continue;
        lastMonth = mon;
        currentYear = yr;
        matches.push({ index: m.index, start, end: null, days: null });
      } else if (m[11] && m[12]) {
        const d1 = parseInt(m[11], 10);
        const mon = MONTHS[m[12].toLowerCase()];
        if (lastMonth !== -1 && mon < lastMonth) currentYear += 1;
        const start = makeValidDate(d1, mon, currentYear);
        if (!start) continue;
        lastMonth = mon;
        matches.push({ index: m.index, start, end: null, days: null });
      }
    }

    for (let i = 0; i < matches.length; i++) {
      const cur = matches[i];
      const nextIdx = i + 1 < matches.length ? matches[i + 1].index : lower.length;
      const snippet = lower.slice(cur.index, nextIdx);
      const isDelivery = /delivery|dilivery|wiladat|paidaish|bacha|birth/.test(snippet);

      if (cur.days === null) {
        // Filter out "din baad" / "days later" so we don't confuse gap with bleeding duration
        const cleanedSnippet = snippet.replace(/\d{1,3}\s*(?:din|days?|roz)\s*(?:baad|later|after)/gi, " ");
        const durMatch = cleanedSnippet.match(/(\d{1,3})\s*(?:din|days?|roz)/i);
        if (durMatch) {
          cur.days = parseInt(durMatch[1], 10);
          if (cur.days < 1) cur.days = 1;
          cur.end = F.addDays(cur.start, cur.days - 1);
        } else {
          cur.days = 1;
          cur.end = cur.start;
          cur.ongoing = /phir se aaya|shuru|jaari|ongoing|still/.test(snippet) && !/ruk gaya|band ho gaya|stopped/.test(snippet);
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

  function analyze(text, lang, hijriOffset) {
    const activeLang = lang || "roman-urdu";
    const T = getDict(activeLang);
    const L = labelsFor(activeLang);

    if (!text || !text.trim()) {
      return { error: T.askAi.errEmpty };
    }

    const { episodes, reverseRangeError } = extractEpisodes(text);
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
            explanation: L.nifasExp(ep.days) + ongoingSuffix
          });
        } else {
          lastValidEnd = F.addDays(ep.start, 39);
          results.push({
            title: L.epTitle(i, dateLabel),
            badge: L.nifasIst,
            badgeClass: "badge-nifas",
            explanation: L.nifasSplitExp(ep.days) + ongoingSuffix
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
          explanation: L.postDelSpotExp(puritySinceLastValid) + ongoingSuffix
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
          explanation: L.within10Exp(F.formatDDMMYYYY(lastHaizStart)) + ongoingSuffix
        });
        continue;
      }

      if (puritySinceLastValid < 15) {
        results.push({
          title: L.epTitle(i, dateLabel),
          badge: L.istihaza,
          badgeClass: "badge-istihaza",
          explanation: L.shortPurityExp(puritySinceLastValid) + ongoingSuffix
        });
        continue;
      }

      if (ep.days < 3) {
        results.push({
          title: L.epTitle(i, dateLabel),
          badge: L.istihaza,
          badgeClass: "badge-istihaza",
          explanation: L.under3Exp(ep.days) + ongoingSuffix
        });
      } else if (ep.days <= 10) {
        lastValidEnd = ep.end;
        lastHaizStart = ep.start;
        results.push({
          title: L.epTitle(i, dateLabel),
          badge: L.haiz,
          badgeClass: "badge-haiz",
          explanation: L.haizExp(puritySinceLastValid >= 999 ? "15+" : `${puritySinceLastValid} ${L.days}`, ep.days) + ongoingSuffix
        });
      } else {
        lastValidEnd = F.addDays(ep.start, 9);
        lastHaizStart = ep.start;
        results.push({
          title: L.epTitle(i, dateLabel),
          badge: L.haizIst,
          badgeClass: "badge-haiz",
          explanation: L.haizSplitExp(ep.days) + ongoingSuffix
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

  return { analyze };
})();
