// Smart Hanafi Masla Parser & Analyzer for "Ask AI (Masla Poochein)"
// Works 100% locally in Roman Urdu and English without external APIs.

window.AskAIAnalyzer = (function () {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;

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

  const I18N = {
    roman: {
      errEmpty: "Baraye meherbani apna masla likhein.",
      errNoDates: "Koi sahih tareekh nahi mili. Maslan: '2 se 6 Dec khoon aaya' ya '10-12-2026 ko 5 din khoon aaya'.",
      errInvalidRange: (raw) => `Galat tareekh ya ulta range mila: "${raw}". Sahi tareekh likhein.`,
      errCalcMissing: "Calculator module load nahi hua. Page refresh karke dobara koshish karein.",
      stage: (n, label) => `Marhala ${n}: ${label}`,
      rangeLabel: (s, e, d) => `${s} se ${e} (${d} din)`,
      singleLabel: (s, d) => `${s} (${d} din)`,
      ongoingLabel: (s) => `${s} (Jaari / Shuru)`,
      badgeNifas: "Nifas",
      badgeNifasSplit: "Nifas + Istihaza",
      badgeHaiz: "Haiz",
      badgeHaizOngoing: "Haiz (Jaari)",
      badgeNifasOngoing: "Nifas (Jaari)",
      badgeHaizSplit: "Haiz + Istihaza",
      badgeIstihaza: "Istihaza",
      badgeCheck: "Mufti / Aalima se Ruju Karein",
      expNifasOngoing: "Wiladat ke baad khoon abhi jaari hai. Wiladat ke foran baad se namaz aur roza maaf hain (zyada se zyada 40 din tak). Agar khoon 40 din se badh jaye to pichli aadat (ya pehli baar 40 din) Nifas aur baqi Istihaza hoga.",
      expNifasWithin: (d) => `Wiladat (delivery) ke baad ${d} din khoon aaya, jo 40 din ke andar hai. Hanafi fiqh ke mutabiq yeh mukammal Nifas hai. Is dauran namaz aur roza maaf hai.`,
      expNifasIstimrar: (d) => `Wiladat ke baad khoon lagatar ${d} din se aa raha hai (55 din se zyada). Nifas ke baad 15 din paaki guzarne par agla Haiz shuru ho sakta hai — sahih hisaab ke liye Mufti ya Aalima se ruju karein.`,
      expNifasSplit: (d, ist) => `Wiladat ke baad khoon 40 din se badh gaya hai (kul ${d} din). Pehli wiladat ho to pehle 40 din Nifas aur baqi ${ist} din Istihaza honge (agar pichli Nifas ki aadat is se kam thi to aadat ke mutabiq Nifas hoga).`,
      expWithin10Window: (prev) => `Yeh khoon pichle Haiz (${prev}) ke 10 din ke andar dobara aaya hai. Agar kul muddat 10 din ke andar band ho jaye to darmiyani paaki samait sab Haiz hoga; agar 10 din se badh jaye to pichli aadat ke hisaab se faysla hoga. Kisi Mufti ya Aalima se tasdeeq karein.`,
      expTuhrFasid: (p) => `Pichle Haiz/Nifas ke baad paaki ke sirf ${p} din guzre hain (15 din se kam — Tuhr-e-Fasid). Hanafi fiqh mein 15 din se kam paaki dono khoon ko mila deti hai, is liye isay seedha Istihaza ya Haiz nahi kaha ja sakta. Apni poori tareekhon ke saath Mufti ya Aalima se ruju karein.`,
      expOngoingHaiz: "Kam az kam 15 din paaki ke baad khoon shuru hua hai, is liye pehle hi din se isay Haiz maan kar namaz aur roza chhodna hoga. Agar khoon 3 din (72 ghante) se pehle ruk jaye to woh Istihaza shumar hoga aur chhodi hui namazon ki qaza karni hogi; 10 din se badhe to aadat ke mutabiq hisaab hoga.",
      expLessThan3: (d) => `Khoon sirf ${d} din aaya hai (3 din / 72 ghante se kam). Hanafi fiqh mein Haiz ki kam az kam muddat 3 din hai, is liye yeh Istihaza shumar hoga. Namaz aur roza ada karna zaroori hai.`,
      expHaizWithin: (d, pText) => `Paaki ki muddat (${pText}) poori hone ke baad ${d} din khoon aaya, jo 3 se 10 din ke andar hai. Lehaza yeh mukammal Haiz shumar hoga.`,
      expHaizIstimrar: (d) => `Khoon lagatar ${d} din aaya hai jo ek cycle aur 15 din paaki ki hadd se badh gaya hai (Istimrar). Lagatar khoon mein agle mahine ka Haiz aur Aadat-e-Tuhr dekha jata hai — kisi mustanad Mufti ya Aalima se ruju karein.`,
      expHaizHabitSplit: (d, h, ist) => `Khoon 10 din se zyada (kul ${d} din) aaya hai. Aapki batayi hui ${h} din ki aadat ke mutabiq shuru ke ${h} din Haiz aur baqi ${ist} din Istihaza honge (bashart-e-keh aadat ki tareekhein na badli hon).`,
      expHaizDefaultSplit: (d, ist) => `Khoon 10 din se zyada (kul ${d} din) aaya hai. Agar yeh pehli baar (Mubtadia) hai to pehle 10 din Haiz aur baqi ${ist} din Istihaza honge; agar aapki pichli aadat is se kam hai to apni aadat ke mutabiq Haiz shumar karein.`,
      purityUnknown: "15+ din",
      purityDays: (p) => `${p} din`,
      summaryCheck: (n) => `Aapke masle mein kul ${n} marahil shamil hain. Kuch marahil pechida hain — hatmi sharai hukm ke liye kisi mustanad Hanafi Mufti ya Aalima se ruju karein.`,
      summaryDone: (n) => `Aapke masle ke kul ${n} marahil ka Hanafi fiqh ke mutabiq tajziya mukammal ho gaya hai. (Note: 3 ya 10 din ki hadd par ghanton — 72h / 240h — ka bhi dhyan rakhein.)`,
      namazNote: "Haiz aur Nifas ke dino mein namaz aur roza maaf hai (baad mein sirf roze ki qaza hogi, namaz ki nahi). Istihaza ke dino mein har namaz ke waqt naya wuzu karke namaz aur roza ada karna farz hai."
    },
    en: {
      errEmpty: "Please describe your question with dates.",
      errNoDates: "No valid dates found. Example: 'Bleeding from 2 to 6 Dec' or '10-12-2026 for 5 days'.",
      errInvalidRange: (raw) => `Invalid calendar date or reversed range found: "${raw}". Please check the dates.`,
      errCalcMissing: "Calculator module failed to load. Please refresh the page.",
      stage: (n, label) => `Stage ${n}: ${label}`,
      rangeLabel: (s, e, d) => `${s} to ${e} (${d} days)`,
      singleLabel: (s, d) => `${s} (${d} days)`,
      ongoingLabel: (s) => `${s} (Ongoing / Started)`,
      badgeNifas: "Nifas",
      badgeNifasSplit: "Nifas + Istihaza",
      badgeHaiz: "Haiz",
      badgeHaizOngoing: "Haiz (Ongoing)",
      badgeNifasOngoing: "Nifas (Ongoing)",
      badgeHaizSplit: "Haiz + Istihaza",
      badgeIstihaza: "Istihaza",
      badgeCheck: "Consult a Mufti / Alimah",
      expNifasOngoing: "Post-childbirth bleeding is currently ongoing. Salah and fasting are excused immediately after delivery (up to a maximum of 40 days). If bleeding exceeds 40 days, your previous Nifas habit (or 40 days if first birth) counts as Nifas and the rest as Istihaza.",
      expNifasWithin: (d) => `Post-childbirth bleeding lasted ${d} days, which is within the 40-day limit. Under Hanafi Fiqh, all of these days are Nifas and Salah/fasting are excused.`,
      expNifasIstimrar: (d) => `Post-childbirth bleeding has continued for ${d} days (over 55 days). After 15 days of purity following Nifas, a new Haiz cycle may begin — please consult a qualified Mufti or Alimah.`,
      expNifasSplit: (d, ist) => `Post-childbirth bleeding exceeded 40 days (${d} days total). For a first delivery, the first 40 days are Nifas and the remaining ${ist} days are Istihaza (if you have a shorter previous Nifas habit, follow your habit).`,
      expWithin10Window: (prev) => `This bleeding returned within 10 days of the previous Haiz start (${prev}). If total bleeding stops within 10 days, the intervening purity also counts as Haiz; if it exceeds 10 days, your habit applies. Please confirm with a Mufti or Alimah.`,
      expTuhrFasid: (p) => `Only ${p} days of purity passed since the previous Haiz/Nifas (less than 15 days — Tuhr-e-Fasid). In Hanafi Fiqh, incomplete purity merges bleeding episodes and cannot automatically be labeled Istihaza or Haiz. Please consult a Mufti or Alimah with your full dates.`,
      expOngoingHaiz: "Bleeding started after at least 15 days of purity, so treat it as Haiz from Day 1 and pause Salah and fasting. If it stops before 72 hours (3 full days), it becomes Istihaza and missed prayers must be made up; if it crosses 10 days, your habit applies.",
      expLessThan3: (d) => `Bleeding lasted only ${d} day(s) (less than 3 days / 72 hours). Minimum Haiz in Hanafi Fiqh is 3 days, so this is Istihaza. Salah and fasting remain obligatory.`,
      expHaizWithin: (d, pText) => `After sufficient purity (${pText}), bleeding lasted ${d} days, which falls within the 3 to 10 day range. Therefore, all of these days count as Haiz.`,
      expHaizIstimrar: (d) => `Continuous bleeding lasted ${d} days, crossing beyond one cycle plus the minimum 15-day purity period (Istimrar). Please consult a qualified Mufti or Alimah to calculate subsequent cycles using your purity habit.`,
      expHaizHabitSplit: (d, h, ist) => `Bleeding exceeded 10 days (${d} days total). Based on your stated ${h}-day habit, the first ${h} days are Haiz and the remaining ${ist} days are Istihaza (assuming cycle dates did not shift).`,
      expHaizDefaultSplit: (d, ist) => `Bleeding exceeded 10 days (${d} days total). If this is your first time (Mubtadia), the first 10 days are Haiz and the remaining ${ist} days are Istihaza; otherwise follow your previous Haiz habit.`,
      purityUnknown: "15+ days",
      purityDays: (p) => `${p} days`,
      summaryCheck: (n) => `Your case contains ${n} stage(s). One or more stages are complex — please consult a qualified Hanafi Mufti or Alimah for a final ruling.`,
      summaryDone: (n) => `Hanafi Fiqh analysis of ${n} stage(s) is complete. (Note: At exact 3-day or 10-day boundaries, exact hours — 72h / 240h — determine the final ruling.)`,
      namazNote: "During Haiz and Nifas, Salah and fasting are excused (fasts are made up later, not Salah). During Istihaza, Salah and fasting remain obligatory with a fresh Wudu for each prayer time."
    }
  };

  function getLang(lang) {
    const s = String(lang || "").toLowerCase().trim();
    return s === "en" || s === "english" ? "en" : "roman";
  }

  function makeValidDate(day, monthIdx, year) {
    const d = new Date(year, monthIdx, day);
    if (
      isNaN(d.getTime()) ||
      d.getFullYear() !== year ||
      d.getMonth() !== monthIdx ||
      d.getDate() !== day
    ) {
      return null;
    }
    return d;
  }

  function diffDays(d1, d2) {
    const u1 = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
    const u2 = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());
    return Math.floor((u2 - u1) / MS_PER_DAY);
  }

  function extractStatedHabit(lower) {
    const m1 = lower.match(/(?:aadat|adat|habit)\s*(?:hai|thi|is|:|-|of)?\s*(\d{1,2})\s*(?:din|days|roz)?/i);
    if (m1) {
      const val = parseInt(m1[1], 10);
      if (val >= 3 && val <= 10) return val;
    }
    const m2 = lower.match(/(\d{1,2})\s*(?:din|days|roz)\s*(?:ki\s*)?(?:aadat|adat|habit)/i);
    if (m2) {
      const val = parseInt(m2[1], 10);
      if (val >= 3 && val <= 10) return val;
    }
    return null;
  }

  function extractDurationFromSnippet(snippet) {
    const cleaned = snippet
      .replace(/(?:aadat|adat|habit)\s*(?:hai|thi|is|:|-|of)?\s*\d{1,3}\s*(?:din|days|roz)?/gi, " ")
      .replace(/\d{1,3}\s*(?:din|days|roz)\s*(?:ki\s*)?(?:aadat|adat|habit|paaki|paki|tuhr|purity|clean)/gi, " ")
      .replace(/(?:paaki|paki|tuhr|purity|clean)\s*(?:ke|ki|of)?\s*\d{1,3}\s*(?:din|days|roz)?/gi, " ")
      .replace(/\d{1,3}\s*(?:din|days|roz)\s*(?:baad|bad|later|after|ke\s*baad)/gi, " ");

    const m = cleaned.match(/(\d{1,3})\s*(?:din|days|roz)/i);
    if (!m) return null;
    const val = parseInt(m[1], 10);
    return val > 0 ? val : null;
  }

  function extractEpisodes(text, F) {
    const lower = text.toLowerCase();
    const baseYear = new Date().getFullYear();
    const monthNames = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");

    const tokenRegex = new RegExp(
      `(\\d{1,2})\\s+(${monthNames})(?:\\s+(\\d{4}))?\\s*(?:se|to|-)\\s*(\\d{1,2})\\s+(${monthNames})(?:\\s+(\\d{4}))?` +
      `|(\\d{1,2})\\s*(?:se|to|-)\\s*(\\d{1,2})\\s+(${monthNames})(?:\\s+(\\d{4}))?` +
      `|\\b(\\d{1,2})[-/](\\d{1,2})[-/](\\d{4})\\b` +
      `|\\b(\\d{1,2})\\s+(${monthNames})(?:\\s+(\\d{4}))?\\b` +
      `|\\b(${monthNames})\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?\\b`,
      "gi"
    );

    const rawMatches = [];
    let m;
    while ((m = tokenRegex.exec(lower)) !== null) {
      if (m[1] && m[2] && m[4] && m[5]) {
        rawMatches.push({
          kind: "cross",
          index: m.index,
          endIndex: tokenRegex.lastIndex,
          d1: parseInt(m[1], 10),
          mon1: MONTHS[m[2]],
          y1: m[3] ? parseInt(m[3], 10) : null,
          d2: parseInt(m[4], 10),
          mon2: MONTHS[m[5]],
          y2: m[6] ? parseInt(m[6], 10) : null,
          raw: m[0]
        });
      } else if (m[7] && m[8] && m[9]) {
        rawMatches.push({
          kind: "same",
          index: m.index,
          endIndex: tokenRegex.lastIndex,
          d1: parseInt(m[7], 10),
          d2: parseInt(m[8], 10),
          mon1: MONTHS[m[9]],
          y1: m[10] ? parseInt(m[10], 10) : null,
          raw: m[0]
        });
      } else if (m[11] && m[12] && m[13]) {
        rawMatches.push({
          kind: "single",
          index: m.index,
          endIndex: tokenRegex.lastIndex,
          d1: parseInt(m[11], 10),
          mon1: parseInt(m[12], 10) - 1,
          y1: parseInt(m[13], 10),
          raw: m[0]
        });
      } else if (m[14] && m[15]) {
        rawMatches.push({
          kind: "single",
          index: m.index,
          endIndex: tokenRegex.lastIndex,
          d1: parseInt(m[14], 10),
          mon1: MONTHS[m[15]],
          y1: m[16] ? parseInt(m[16], 10) : null,
          raw: m[0]
        });
      } else if (m[17] && m[18]) {
        rawMatches.push({
          kind: "single",
          index: m.index,
          endIndex: tokenRegex.lastIndex,
          d1: parseInt(m[18], 10),
          mon1: MONTHS[m[17]],
          y1: m[19] ? parseInt(m[19], 10) : null,
          raw: m[0]
        });
      }
    }

    const episodes = [];
    let runningYear = baseYear;
    let prevMonth = null;

    for (let i = 0; i < rawMatches.length; i++) {
      const cur = rawMatches[i];
      const nextIdx = i + 1 < rawMatches.length ? rawMatches[i + 1].index : lower.length;
      const snippet = lower.slice(cur.index, nextIdx);

      // Look slightly before the date for phrases like "Delivery on 6 oct" without bleeding from a prior delivery
      const prevWasDelivery = i > 0 && episodes[i - 1] && episodes[i - 1].isDelivery;
      const preStart = i === 0 ? Math.max(0, cur.index - 25) : rawMatches[i - 1].endIndex;
      const preSnippet = prevWasDelivery ? "" : lower.slice(Math.max(preStart, cur.index - 25), cur.index);

      let startYear = cur.y1 || runningYear;
      if (!cur.y1 && prevMonth !== null && cur.mon1 - prevMonth <= -6) {
        startYear = runningYear + 1;
      }
      runningYear = startYear;
      prevMonth = cur.mon1;

      const start = makeValidDate(cur.d1, cur.mon1, startYear);
      if (!start) {
        return { invalidRange: cur.raw };
      }

      let end = null;
      let days = null;
      let ongoing = false;

      if (cur.kind === "cross") {
        let endYear = cur.y2 || startYear;
        if (!cur.y2 && cur.mon2 < cur.mon1) {
          endYear = startYear + 1;
        }
        end = makeValidDate(cur.d2, cur.mon2, endYear);
        if (!end || end < start) {
          return { invalidRange: cur.raw };
        }
        days = diffDays(start, end) + 1;
        runningYear = endYear;
        prevMonth = cur.mon2;
      } else if (cur.kind === "same") {
        if (cur.d2 < cur.d1) {
          return { invalidRange: cur.raw };
        }
        end = makeValidDate(cur.d2, cur.mon1, startYear);
        if (!end) {
          return { invalidRange: cur.raw };
        }
        days = diffDays(start, end) + 1;
      } else {
        const dur = extractDurationFromSnippet(snippet);
        if (dur) {
          days = dur;
          end = F.addDays(start, days - 1);
        } else {
          days = 1;
          end = start;
          const mentionsOngoing = /(?:phir\s*se\s*aaya|shuru|jaari|jari|chal\s*raha|abhi\s*aa|started|ongoing|still\s*bleeding|came\s*again)/i.test(snippet);
          const mentionsStopped = /(?:ruk\s*gaya|band\s*ho|khatam|stopped|ended)/i.test(snippet);
          ongoing = mentionsOngoing && !mentionsStopped;
        }
      }

      // Avoid treating a delivery keyword right before the NEXT date as belonging to the current episode
      const trimmedSnippet = i + 1 < rawMatches.length
        ? snippet.replace(/(?:delivery|dilivery|wiladat|paidaish|bacha|birth|childbirth)(?:\s+(?:on|ko|hu[ia]|of))?\s*$/i, "")
        : snippet;
      const isDelivery = /(?:delivery|dilivery|wiladat|paidaish|bacha|birth|childbirth)/i.test(preSnippet + " " + trimmedSnippet);

      episodes.push({
        start,
        end,
        days,
        isDelivery,
        ongoing
      });
    }

    episodes.sort((a, b) => a.start.getTime() - b.start.getTime());

    return { episodes };
  }

  function analyze(text, lang) {
    const activeLang = getLang(lang);
    const L = I18N[activeLang];
    const F = window.FiqhCalculator;

    if (!F) {
      return { error: L.errCalcMissing };
    }
    if (!text || !text.trim()) {
      return { error: L.errEmpty };
    }

    const extracted = extractEpisodes(text, F);
    if (extracted.invalidRange) {
      return { error: L.errInvalidRange(extracted.invalidRange) };
    }

    const episodes = extracted.episodes;
    if (!episodes.length) {
      return { error: L.errNoDates };
    }

    const statedHabit = extractStatedHabit(text.toLowerCase());
    const results = [];
    let lastValidEnd = null;
    let lastHaizStart = null;
    let hasNeedsCheck = false;

    for (let i = 0; i < episodes.length; i++) {
      const ep = episodes[i];
      const startFmt = F.formatDDMMYYYY(ep.start);
      const endFmt = F.formatDDMMYYYY(ep.end);
      const dateLabel = ep.ongoing
        ? L.ongoingLabel(startFmt)
        : ep.days > 1
          ? L.rangeLabel(startFmt, endFmt, ep.days)
          : L.singleLabel(startFmt, ep.days);

      if (ep.isDelivery) {
        if (ep.ongoing) {
          lastValidEnd = ep.start;
          results.push({
            title: L.stage(i + 1, dateLabel),
            badge: L.badgeNifasOngoing,
            badgeClass: "badge-nifas",
            explanation: L.expNifasOngoing
          });
        } else if (ep.days <= 40) {
          lastValidEnd = ep.end;
          results.push({
            title: L.stage(i + 1, dateLabel),
            badge: L.badgeNifas,
            badgeClass: "badge-nifas",
            explanation: L.expNifasWithin(ep.days)
          });
        } else if (ep.days > 55) {
          hasNeedsCheck = true;
          lastValidEnd = F.addDays(ep.start, 39);
          results.push({
            title: L.stage(i + 1, dateLabel),
            badge: L.badgeCheck,
            badgeClass: "badge-istihaza",
            explanation: L.expNifasIstimrar(ep.days)
          });
        } else {
          lastValidEnd = F.addDays(ep.start, 39);
          results.push({
            title: L.stage(i + 1, dateLabel),
            badge: L.badgeNifasSplit,
            badgeClass: "badge-nifas",
            explanation: L.expNifasSplit(ep.days, ep.days - 40)
          });
        }
        continue;
      }

      const puritySinceLastValid = lastValidEnd ? diffDays(lastValidEnd, ep.start) - 1 : 999;

      if (lastHaizStart && diffDays(lastHaizStart, ep.start) + 1 <= 10) {
        hasNeedsCheck = true;
        results.push({
          title: L.stage(i + 1, dateLabel),
          badge: L.badgeCheck,
          badgeClass: "badge-istihaza",
          explanation: L.expWithin10Window(F.formatDDMMYYYY(lastHaizStart))
        });
        continue;
      }

      if (puritySinceLastValid < 15) {
        hasNeedsCheck = true;
        results.push({
          title: L.stage(i + 1, dateLabel),
          badge: L.badgeCheck,
          badgeClass: "badge-istihaza",
          explanation: L.expTuhrFasid(Math.max(0, puritySinceLastValid))
        });
        continue;
      }

      if (ep.ongoing) {
        lastHaizStart = ep.start;
        lastValidEnd = ep.start;
        results.push({
          title: L.stage(i + 1, dateLabel),
          badge: L.badgeHaizOngoing,
          badgeClass: "badge-haiz",
          explanation: L.expOngoingHaiz
        });
        continue;
      }

      if (ep.days < 3) {
        results.push({
          title: L.stage(i + 1, dateLabel),
          badge: L.badgeIstihaza,
          badgeClass: "badge-istihaza",
          explanation: L.expLessThan3(ep.days)
        });
      } else if (ep.days <= 10) {
        lastValidEnd = ep.end;
        lastHaizStart = ep.start;
        const pText = puritySinceLastValid >= 999 ? L.purityUnknown : L.purityDays(puritySinceLastValid);
        results.push({
          title: L.stage(i + 1, dateLabel),
          badge: L.badgeHaiz,
          badgeClass: "badge-haiz",
          explanation: L.expHaizWithin(ep.days, pText)
        });
      } else {
        const effectiveHabit = statedHabit || 10;
        if (ep.days > effectiveHabit + 15) {
          hasNeedsCheck = true;
          lastValidEnd = F.addDays(ep.start, effectiveHabit - 1);
          lastHaizStart = ep.start;
          results.push({
            title: L.stage(i + 1, dateLabel),
            badge: L.badgeCheck,
            badgeClass: "badge-istihaza",
            explanation: L.expHaizIstimrar(ep.days)
          });
        } else if (statedHabit) {
          lastValidEnd = F.addDays(ep.start, statedHabit - 1);
          lastHaizStart = ep.start;
          results.push({
            title: L.stage(i + 1, dateLabel),
            badge: L.badgeHaizSplit,
            badgeClass: "badge-haiz",
            explanation: L.expHaizHabitSplit(ep.days, statedHabit, ep.days - statedHabit)
          });
        } else {
          lastValidEnd = F.addDays(ep.start, 9);
          lastHaizStart = ep.start;
          results.push({
            title: L.stage(i + 1, dateLabel),
            badge: L.badgeHaizSplit,
            badgeClass: "badge-haiz",
            explanation: L.expHaizDefaultSplit(ep.days, ep.days - 10)
          });
        }
      }
    }

    return {
      summary: hasNeedsCheck ? L.summaryCheck(results.length) : L.summaryDone(results.length),
      episodes: results,
      namazNote: L.namazNote
    };
  }

  return { analyze };
})();
