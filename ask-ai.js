// Smart Hanafi Masla Parser & Analyzer for "Ask AI (Masla Poochein)"
// Works 100% locally in Roman Urdu without external API dependencies.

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

  function makeDate(day, monthIdx, year) {
    return new Date(year, monthIdx, day);
  }

  function diffDays(d1, d2) {
    const u1 = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
    const u2 = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());
    return Math.floor((u2 - u1) / (24 * 60 * 60 * 1000));
  }

  function extractEpisodes(text) {
    const lower = text.toLowerCase();
    const year = new Date().getFullYear();
    const episodes = [];

    // Match patterns like:
    // 1) "2 se 4 december" or "2 to 4 dec" or "2-4 dec"
    // 2) "6 oct ... 27 din"
    // 3) "10 december"
    const monthNames = Object.keys(MONTHS).join("|");
    const tokenRegex = new RegExp(
      `(\\d{1,2})\\s*(?:se|to|-)\\s*(\\d{1,2})\\s+(${monthNames})|(\\d{1,2})\\s+(${monthNames})`,
      "gi"
    );

    const matches = [];
    let m;
    while ((m = tokenRegex.exec(lower)) !== null) {
      if (m[1] && m[2] && m[3]) {
        const d1 = parseInt(m[1], 10);
        const d2 = parseInt(m[2], 10);
        const mon = MONTHS[m[3].toLowerCase()];
        matches.push({
          index: m.index,
          endIndex: tokenRegex.lastIndex,
          start: makeDate(d1, mon, year),
          end: makeDate(d2, mon, year),
          days: d2 - d1 + 1,
          raw: m[0]
        });
      } else if (m[4] && m[5]) {
        const d1 = parseInt(m[4], 10);
        const mon = MONTHS[m[5].toLowerCase()];
        matches.push({
          index: m.index,
          endIndex: tokenRegex.lastIndex,
          start: makeDate(d1, mon, year),
          end: null,
          days: null,
          raw: m[0]
        });
      }
    }

    for (let i = 0; i < matches.length; i++) {
      const cur = matches[i];
      const nextIdx = i + 1 < matches.length ? matches[i + 1].index : lower.length;
      const snippet = lower.slice(cur.index, nextIdx);

      const isDelivery = /delivery|dilivery|wiladat|paidaish|bacha/.test(snippet);

      if (cur.days === null) {
        const durMatch = snippet.match(/(\d{1,2})\s*(?:din|days|roz)/i);
        if (durMatch) {
          cur.days = parseInt(durMatch[1], 10);
          cur.end = F.addDays(cur.start, cur.days - 1);
        } else {
          cur.days = 1;
          cur.end = cur.start;
          cur.ongoing = /phir se aaya|shuru|jaari/.test(snippet) && !/ruk gaya|band ho gaya/.test(snippet);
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

    return episodes;
  }

  function analyze(text) {
    const T = window.ROMAN_URDU;
    if (!text || !text.trim()) {
      return { error: T.askAi.errEmpty };
    }

    const episodes = extractEpisodes(text);
    if (!episodes.length) {
      return { error: T.askAi.errNoDates };
    }

    const results = [];
    let lastValidEnd = null;
    let lastHaizStart = null;
    let hasNeedsCheck = false;

    for (let i = 0; i < episodes.length; i++) {
      const ep = episodes[i];
      const startFmt = F.formatDDMMYYYY(ep.start);
      const endFmt = F.formatDDMMYYYY(ep.end);
      const dateLabel = ep.days > 1 ? `${startFmt} se ${endFmt} (${ep.days} din)` : `${startFmt} (${ep.days} din)`;

      if (ep.isDelivery) {
        if (ep.days <= 40) {
          lastValidEnd = ep.end;
          results.push({
            title: `Marhala ${i + 1}: ${dateLabel}`,
            badge: "Nifas",
            badgeClass: "badge-nifas",
            explanation: `Wiladat (delivery) ke baad ${ep.days} din khoon aaya, jo 40 din ke andar hai. Hanafi fiqh ke mutabiq yeh mukammal Nifas hai. Is dauran namaz aur roza maaf hai.`
          });
        } else {
          lastValidEnd = F.addDays(ep.start, 39);
          results.push({
            title: `Marhala ${i + 1}: ${dateLabel}`,
            badge: "Nifas + Istihaza",
            badgeClass: "badge-nifas",
            explanation: `Wiladat ke baad khoon 40 din se badh gaya hai. Pehle 40 din Nifas aur baqi ${ep.days - 40} din Istihaza shumar honge.`
          });
        }
        continue;
      }

      // Non-delivery episode
      const puritySinceLastValid = lastValidEnd ? diffDays(lastValidEnd, ep.start) - 1 : 999;

      // Check if within 10-day window of a recent Haiz start
      if (lastHaizStart && diffDays(lastHaizStart, ep.start) + 1 <= 10) {
        hasNeedsCheck = true;
        results.push({
          title: `Marhala ${i + 1}: ${dateLabel}`,
          badge: "Mazeed Jaanch Zaroori (Haiz / Istihaza)",
          badgeClass: "badge-istihaza",
          explanation: `Yeh khoon pichle Haiz (${F.formatDDMMYYYY(lastHaizStart)}) ke 10 din ke andar dobara aaya hai. Agar yeh 10 din ke andar band ho jaye to darmiyani paaki samait yeh Haiz shumar ho sakta hai, aur agar 10 din se badh jaye to Istihaza hoga. ${T.messages.furtherCheckNeeded}`
        });
        continue;
      }

      if (puritySinceLastValid < 15) {
        results.push({
          title: `Marhala ${i + 1}: ${dateLabel}`,
          badge: "Istihaza",
          badgeClass: "badge-istihaza",
          explanation: `Pichle Nifas/Haiz ke baad paaki ke sirf ${puritySinceLastValid} din guzre hain (jo 15 din se kam hain). Hanafi fiqh mein kam az kam 15 din paaki zaroori hai, is liye yeh khoon Istihaza (bimari ka khoon) hai. Namaz aur roza ada karna zaroori hai.`
        });
        continue;
      }

      if (ep.days < 3) {
        results.push({
          title: `Marhala ${i + 1}: ${dateLabel}`,
          badge: "Istihaza",
          badgeClass: "badge-istihaza",
          explanation: `Khoon sirf ${ep.days} din aaya hai (3 din se kam). Haiz ki kam az kam muddat 3 din hai, is liye yeh Istihaza shumar hoga.`
        });
      } else if (ep.days <= 10) {
        lastValidEnd = ep.end;
        lastHaizStart = ep.start;
        results.push({
          title: `Marhala ${i + 1}: ${dateLabel}`,
          badge: "Haiz",
          badgeClass: "badge-haiz",
          explanation: `Paaki ki muddat (${puritySinceLastValid >= 999 ? "15+ din" : puritySinceLastValid + " din"}) poori hone ke baad ${ep.days} din khoon aaya, jo 3 se 10 din ke andar hai. Lehaza yeh Haiz shumar hoga.`
        });
      } else {
        lastValidEnd = F.addDays(ep.start, 9);
        lastHaizStart = ep.start;
        results.push({
          title: `Marhala ${i + 1}: ${dateLabel}`,
          badge: "Haiz + Istihaza",
          badgeClass: "badge-haiz",
          explanation: `Khoon 10 din se zyada (${ep.days} din) aaya hai. Pehle 10 din (ya pichli aadat ke mutabiq) Haiz aur baqi din Istihaza honge.`
        });
      }
    }

    const summary = hasNeedsCheck
      ? `Aapke masle mein kul ${results.length} marahil shamil hain. ${T.messages.furtherCheckNeeded}`
      : `Aapke masle ke kul ${results.length} marahil ka Hanafi fiqh ke mutabiq tajziya mukammal ho gaya hai.`;

    const namazNote =
      "Haiz aur Nifas ke dino mein namaz aur roza maaf hai (baad mein sirf roze ki qaza hogi, namaz ki nahi). Istihaza ke dino mein har namaz ke liye naya wuzu karke namaz aur roza ada karna farz hai.";

    return {
      summary,
      episodes: results,
      namazNote
    };
  }

  return { analyze };
})();
