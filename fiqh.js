// Hanafi Fiqh Calculation Logic (Haiz, Nifas, Istihaza)
// Uses Gregorian dates for calculation, formats dates as DD-MM-YYYY,
// and provides Hijri date display via Intl.DateTimeFormat.

window.FiqhCalculator = (function () {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;

  function parseISODate(isoStr) {
    if (!isoStr) return null;
    const parts = isoStr.split("-");
    if (parts.length !== 3) return null;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const d = new Date(year, month, day);
    if (isNaN(d.getTime())) return null;
    return d;
  }

  function formatDDMMYYYY(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return "";
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const yyyy = date.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  function formatHijri(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return "";
    try {
      const formatter = new Intl.DateTimeFormat("en-GB-u-ca-islamic-umalqura", {
        day: "2-digit",
        month: "long",
        year: "numeric"
      });
      return formatter.format(date);
    } catch (e) {
      return "";
    }
  }

  function diffDaysInclusive(startDate, endDate) {
    const utcStart = Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    const utcEnd = Date.UTC(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
    return Math.floor((utcEnd - utcStart) / MS_PER_DAY) + 1;
  }

  function addDays(date, days) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + days);
    return d;
  }

  function calculateHaiz({ startStr, endStr, previousHabit, purityDays, isFirstTime, notes }) {
    const T = window.ROMAN_URDU;
    const start = parseISODate(startStr);
    const end = parseISODate(endStr);

    if (!start || !end) {
      return { error: T.messages.errMissingDates };
    }
    if (end < start) {
      return { error: T.messages.errEndBeforeStart };
    }

    const totalDays = diffDaysInclusive(start, end);
    const hasHabit = !isFirstTime && previousHabit !== "" && previousHabit !== null && !isNaN(Number(previousHabit));
    const habitDays = hasHabit ? Number(previousHabit) : null;

    if (hasHabit && (habitDays < 3 || habitDays > 10)) {
      return { error: T.messages.errInvalidHabit };
    }

    const hasPurity = purityDays !== "" && purityDays !== null && !isNaN(Number(purityDays));
    const purityVal = hasPurity ? Number(purityDays) : null;
    if (hasPurity && purityVal < 0) {
      return { error: T.messages.errInvalidPurity };
    }

    let haizDays = 0;
    let istihazaDays = 0;
    let statusText = "";
    const explanations = [];
    let needsFurtherCheck = false;

    explanations.push(T.messages.haizReady);

    if (hasHabit) {
      explanations.push(T.messages.habitConsidered);
    }

    if (hasPurity && purityVal < 15) {
      needsFurtherCheck = true;
      explanations.push(
        `Aapne paaki ke din ${purityVal} bataye hain, jo 15 din se kam hain. Hanafi fiqh mein do Haiz ke darmiyan kam az kam 15 din paaki zaroori hai.`
      );
    }

    if (totalDays < 3) {
      haizDays = 0;
      istihazaDays = totalDays;
      statusText = "Mukammal Istihaza (3 din se kam)";
      explanations.push(
        `Khoon sirf ${totalDays} din aaya hai. Hanafi fiqh mein Haiz ki kam az kam muddat 3 din (72 ghante) hai, is liye yeh tamam din Istihaza shumar honge. Namaz aur roza ada karna zaroori hai.`
      );
    } else if (totalDays <= 10) {
      haizDays = totalDays;
      istihazaDays = 0;
      statusText = "Mukammal Haiz";
      if (hasHabit && habitDays !== totalDays) {
        explanations.push(
          `Khoon ${totalDays} din aaya jo 3 se 10 din ke darmiyan hai. Aapki pichli aadat ${habitDays} din thi, lekin 10 din ke andar band hone ki wajah se ab yeh tamam ${totalDays} din Haiz shumar honge aur aapki aadat tabdeel ho gayi hai.`
        );
      } else {
        explanations.push(
          `Khoon ${totalDays} din aaya jo Haiz ki sharai muddat (3 se 10 din) ke andar hai. Lehaza yeh tamam ${totalDays} din Haiz ke hain.`
        );
      }
    } else {
      // totalDays > 10
      if (hasHabit) {
        haizDays = habitDays;
        istihazaDays = totalDays - habitDays;
        statusText = "Haiz aur Istihaza (Aadat ke mutabiq)";
        explanations.push(
          `Khoon 10 din se zyada (kul ${totalDays} din) aaya hai. Is surat mein aapki pichli aadat ke mutabiq shuru ke ${habitDays} din Haiz shumar honge, aur baqi ${istihazaDays} din Istihaza (bimari ka khoon) honge.`
        );
      } else {
        haizDays = 10;
        istihazaDays = totalDays - 10;
        statusText = "Haiz aur Istihaza (Mubtadia)";
        explanations.push(
          `Khoon 10 din se zyada (kul ${totalDays} din) aaya hai aur aapki koi pichli aadat darj nahi hai. Hanafi fiqh ke mutabiq pehle 10 din Haiz aur baqi ${istihazaDays} din Istihaza shumar honge.`
        );
      }
    }

    if (needsFurtherCheck) {
      explanations.push(T.messages.furtherCheckNeeded);
    }

    return {
      type: "haiz",
      startDate: start,
      endDate: end,
      startFormatted: formatDDMMYYYY(start),
      endFormatted: formatDDMMYYYY(end),
      startHijri: formatHijri(start),
      endHijri: formatHijri(end),
      totalDays,
      haizDays,
      istihazaDays,
      statusText,
      explanations,
      needsFurtherCheck,
      notes: notes || ""
    };
  }

  function calculateNifas({ startStr, endStr, previousHabit, isFirstTime }) {
    const T = window.ROMAN_URDU;
    const start = parseISODate(startStr);
    const end = parseISODate(endStr);

    if (!start || !end) {
      return { error: T.messages.errMissingDates };
    }
    if (end < start) {
      return { error: T.messages.errEndBeforeStart };
    }

    const totalDays = diffDaysInclusive(start, end);
    const hasHabit = !isFirstTime && previousHabit !== "" && previousHabit !== null && !isNaN(Number(previousHabit));
    const habitDays = hasHabit ? Number(previousHabit) : null;

    if (hasHabit && (habitDays < 1 || habitDays > 40)) {
      return { error: T.messages.errInvalidNifasHabit };
    }

    let nifasDays = 0;
    let istihazaDays = 0;
    let statusText = "";
    const explanations = [];

    explanations.push(T.messages.nifasReady);
    if (hasHabit) {
      explanations.push(T.messages.habitConsidered);
    }

    if (totalDays <= 40) {
      nifasDays = totalDays;
      istihazaDays = 0;
      statusText = "Mukammal Nifas";
      explanations.push(
        `Wiladat ke baad khoon ${totalDays} din aaya jo 40 din ke andar hai. Lehaza yeh tamam ${totalDays} din Nifas ke shumar honge.`
      );
    } else {
      if (hasHabit) {
        nifasDays = habitDays;
        istihazaDays = totalDays - habitDays;
        statusText = "Nifas aur Istihaza (Aadat ke mutabiq)";
        explanations.push(
          `Khoon 40 din se badh gaya hai (kul ${totalDays} din). Aapki pichli aadat ke mutabiq ${habitDays} din Nifas aur baqi ${istihazaDays} din Istihaza shumar honge.`
        );
      } else {
        nifasDays = 40;
        istihazaDays = totalDays - 40;
        statusText = "Nifas aur Istihaza (40 din ke baad Istihaza)";
        explanations.push(
          `Khoon 40 din se badh gaya hai (kul ${totalDays} din). Hanafi fiqh ke mutabiq pehle 40 din Nifas aur us ke baad ke ${istihazaDays} din Istihaza shumar honge.`
        );
      }
    }

    return {
      type: "nifas",
      startDate: start,
      endDate: end,
      startFormatted: formatDDMMYYYY(start),
      endFormatted: formatDDMMYYYY(end),
      startHijri: formatHijri(start),
      endHijri: formatHijri(end),
      totalDays,
      nifasDays,
      istihazaDays,
      statusText,
      explanations,
      needsFurtherCheck: false
    };
  }

  return {
    parseISODate,
    formatDDMMYYYY,
    formatHijri,
    addDays,
    calculateHaiz,
    calculateNifas
  };
})();
