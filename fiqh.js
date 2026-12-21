// TuhrTrack — Hanafi Fiqh Calculation Logic (Haiz, Nifas, Isqaat, Istihaza)
// Strict Gregorian date & time validation, Hijri offset support (-1/0/+1),
// structured calendar `segments` (exact 240h / 960h boundary fix),
// Hanafi Qaida 1-3 habit-window matching, Mubtadia 10/20 continuous rule,
// Nifas extended-bleeding breakdown, future-date warnings, and 3-language support.

window.FiqhCalculator = (function () {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const MS_PER_HOUR = 60 * 60 * 1000;

  function getDict(lang) {
    if (lang === "en" && window.ENGLISH) return window.ENGLISH;
    if (lang === "ur" && window.URDU) return window.URDU;
    return window.ROMAN_URDU;
  }

  function normalizeOffset(offset) {
    const n = Number(offset);
    if (n === -1 || n === 1) return n;
    return 0;
  }

  function parseISODate(isoStr) {
    if (typeof isoStr !== "string") return null;
    const trimmed = isoStr.trim();
    const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    const d = new Date(year, month, day);
    if (isNaN(d.getTime())) return null;
    if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) return null;
    return d;
  }

  function parseTime(timeStr) {
    if (typeof timeStr !== "string") return null;
    const trimmed = timeStr.trim();
    if (!trimmed) return null;
    const match = trimmed.match(/^(\d{2}):(\d{2})$/);
    if (!match) return null;
    const hh = parseInt(match[1], 10);
    const mm = parseInt(match[2], 10);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
    return { hh, mm, formatted: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}` };
  }

  function parseStrictInt(value) {
    if (value === null || value === undefined) return { empty: true, valid: false, value: null };
    const str = String(value).trim();
    if (!str) return { empty: true, valid: false, value: null };
    if (!/^-?\d+$/.test(str)) return { empty: false, valid: false, value: null };
    return { empty: false, valid: true, value: parseInt(str, 10) };
  }

  function formatDDMMYYYY(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return "";
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const yyyy = date.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  function formatISO(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return "";
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const yyyy = date.getFullYear();
    return `${yyyy}-${mm}-${dd}`;
  }

  function addDays(date, days) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + days);
    return d;
  }

  function formatHijri(date, lang, offsetDays) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return "";
    const off = normalizeOffset(offsetDays);
    const shifted = off !== 0 ? addDays(date, off) : date;
    const locale = lang === "ur" ? "ur-PK-u-ca-islamic-umalqura" : "en-GB-u-ca-islamic-umalqura";
    try {
      return new Intl.DateTimeFormat(locale, {
        day: "2-digit",
        month: "long",
        year: "numeric"
      }).format(shifted);
    } catch (e) {
      try {
        return new Intl.DateTimeFormat("en-GB-u-ca-islamic-umalqura", {
          day: "2-digit",
          month: "long",
          year: "numeric"
        }).format(shifted);
      } catch (err) {
        return "";
      }
    }
  }

  function diffDaysInclusive(startDate, endDate) {
    const utcStart = Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    const utcEnd = Date.UTC(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
    return Math.floor((utcEnd - utcStart) / MS_PER_DAY) + 1;
  }

  function computeElapsedHours(startDate, startTimeObj, endDate, endTimeObj) {
    const startMs = Date.UTC(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate(),
      startTimeObj.hh,
      startTimeObj.mm
    );
    const endMs = Date.UTC(
      endDate.getFullYear(),
      endDate.getMonth(),
      endDate.getDate(),
      endTimeObj.hh,
      endTimeObj.mm
    );
    return (endMs - startMs) / MS_PER_HOUR;
  }

  function formatDaysHours(elapsedHours) {
    const wholeDays = Math.floor(elapsedHours / 24);
    const remHours = Math.round((elapsedHours - wholeDays * 24) * 100) / 100;
    return `${wholeDays}d ${remHours}h`;
  }

  function getTodayLocal(referenceDate) {
    const base = referenceDate instanceof Date && !isNaN(referenceDate.getTime()) ? referenceDate : new Date();
    return new Date(base.getFullYear(), base.getMonth(), base.getDate());
  }

  function isFutureDate(date, referenceDate) {
    return date > getTodayLocal(referenceDate);
  }

  function makeSegment(startDate, endDate, kind) {
    return { startISO: formatISO(startDate), endISO: formatISO(endDate), kind };
  }

  function buildMubtadiaSegments(startDate, totalDays) {
    const segments = [];
    let haizDays = 0;
    let istihazaDays = 0;
    let offset = 0;
    while (offset < totalDays) {
      // 10 days Haiz
      const hLen = Math.min(10, totalDays - offset);
      const hStart = addDays(startDate, offset);
      const hEnd = addDays(hStart, hLen - 1);
      segments.push(makeSegment(hStart, hEnd, "haiz"));
      haizDays += hLen;
      offset += hLen;
      if (offset >= totalDays) break;

      // 20 days Istihaza (Tuhr)
      const iLen = Math.min(20, totalDays - offset);
      const iStart = addDays(startDate, offset);
      const iEnd = addDays(iStart, iLen - 1);
      segments.push(makeSegment(iStart, iEnd, "istihaza"));
      istihazaDays += iLen;
      offset += iLen;
    }
    return { segments, haizDays, istihazaDays };
  }

  function validateTimes(startDate, endDate, startTime, endTime, T) {
    const stRaw = typeof startTime === "string" ? startTime.trim() : "";
    const etRaw = typeof endTime === "string" ? endTime.trim() : "";

    if ((stRaw && !etRaw) || (!stRaw && etRaw)) return { error: T.messages.errSingleTime };
    if (!stRaw && !etRaw) return { hasTimes: false, startTimeObj: null, endTimeObj: null, elapsedHours: null, durationText: "" };

    const startTimeObj = parseTime(stRaw);
    const endTimeObj = parseTime(etRaw);
    if (!startTimeObj || !endTimeObj) return { error: T.messages.errInvalidTime };

    const elapsedHours = computeElapsedHours(startDate, startTimeObj, endDate, endTimeObj);
    if (elapsedHours <= 0) return { error: T.messages.errEndBeforeStartTime };

    const rounded = Math.round(elapsedHours * 100) / 100;
    return { hasTimes: true, startTimeObj, endTimeObj, elapsedHours: rounded, durationText: formatDaysHours(rounded) };
  }

  function computeQazaRoza(isRamadan, qazaOverride, primaryDays, isComplexCase, T) {
    if (!isRamadan) return { enabled: false, count: null };
    if (isComplexCase) return { enabled: true, count: null };
    const ov = parseStrictInt(qazaOverride);
    if (!ov.empty) {
      if (!ov.valid || ov.value < 0 || ov.value > primaryDays) {
        return { error: `${T.messages.errInvalidQazaOverride} (0–${primaryDays})` };
      }
      return { enabled: true, count: ov.value };
    }
    return { enabled: true, count: primaryDays };
  }

  function textPack(lang) {
    if (lang === "en") {
      return {
        boundaryHaiz: (d) =>
          `Warning: Because no exact start/end times were entered, ${d} calendar days lie on a Hanafi boundary (72h or 240h). Please enter HH:MM times for exact hours.`,
        boundaryNifas: (d) =>
          `Warning: Because no exact start/end times were entered, ${d} calendar days lie on the 40-day (960h) Nifas boundary. Please enter HH:MM times for exact hours.`,
        autoPurityNote: (p, dt) =>
          `Purity days (${p}) were automatically calculated between previous bleeding end (${dt}) and current start.`,
        tuhrCompareMatch: (p, t) => `Purity (${p} days) matched your usual Aadat-e-Tuhr (${t} days).`,
        tuhrCompareShort: (p, t) => `Purity (${p} days) was shorter than your usual Aadat-e-Tuhr (${t} days).`,
        tuhrCompareLong: (p, t) => `Purity (${p} days) was longer than your usual Aadat-e-Tuhr (${t} days).`,
        purityMismatch: (m, c) =>
          `Manual purity days (${m}) do not match the gap from previous bleeding end date (${c} days). Please correct one of them.`,
        tuhrFasidStatus: "Complex Case: Incomplete Purity (Tuhr-e-Fasid)",
        tuhrFasidExp: (p) =>
          `You reported ${p} purity days, which is less than 15 days. In Hanafi fiqh, incomplete purity requires careful scholarly review.`,
        istimrarStatus: "Complex Case: Prolonged Bleeding (Istimrar)",
        istimrarExp: (d) =>
          `Bleeding lasted ${d} days, extending well beyond the maximum window into a potential Istimrar ruling. Please consult a qualified Mufti or Alimah.`,
        qaidaMissStatus: "Complex Case: Habit Window Overlap < 3 Days",
        qaidaMissExp: (eStart, eEnd, ov) =>
          `Based on your previous cycle end and Aadat-e-Tuhr, your expected habit window was ${eStart} to ${eEnd}, which overlapped bleeding by only ${ov} day(s) (<3 days). Please consult a Mufti/Alimah.`,
        qaidaMatchStatus: "Haiz & Istihaza (Habit-Window Matched)",
        qaidaMatchExp: (eStart, eEnd, hStart, hEnd, hDays, iDays) =>
          `Expected habit window (${eStart} to ${eEnd}) overlapped bleeding on ${hStart} to ${hEnd}: ONLY those ${hDays} days are Haiz, and the remaining ${iDays} bleeding days (before and/or after) are Istihaza.`,
        assumeHabitStartNote:
          "Note: This preliminary split assumes bleeding began on your usual habit start date. Fill 'Advanced: Previous Cycle Dates' if it started early or late.",
        mubtadiaContinuousStatus: "Mubtadia Continuous Bleeding (10 Haiz / 20 Tuhr)",
        mubtadiaContinuousExp: (h, i) =>
          `Under Hanafi fiqh for a first-time (Mubtadia) woman with continuous bleeding exceeding 10 days, the cycle repeats deterministically: 10 days Haiz followed by 20 days Tuhr (Istihaza). Total: ${h} days Haiz, ${i} days Istihaza.`,
        mubtadiaMultiMonthNote: "Because bleeding exceeded 30 days, scholarly confirmation with a Mufti/Alimah is also recommended.",
        nifasExtendedStatus: "Partial Determination: Nifas + Istihaza + Review Needed",
        nifasExtendedExp: (h, tEnd, total) =>
          `Days 1–${h} are definitively Nifas (by habit). Days ${h + 1}–${tEnd} (next 15 days minimum Tuhr) are definitively Istihaza. Days ${tEnd + 1}–${total} require your Haiz & Tuhr habits to check if a new Haiz began — please consult a Mufti/Alimah.`,
        isqaatUnsureStatus: "Complex Case: Limb Status Unconfirmed (Consult Mufti)",
        isqaatUnsureExp:
          "Because it is uncertain whether limbs/features were formed in the miscarriage, the app cannot auto-guess from weeks. Please consult a qualified Mufti or Alimah.",
        isqaatFormedNote: "Limbs/features were formed — Hanafi Nifas rules applied.",
        isqaatUnformedNote: "No limbs/features were formed — NOT Nifas. Hanafi Haiz/Istihaza rules applied.",
        haizUnderMinStatus: "Complete Istihaza (Less than 3 days / 72h)",
        haizUnderMinExp: (lbl) =>
          `Bleeding lasted only ${lbl}. Minimum for Haiz is 3 days and 3 nights (72 hours), so this is Istihaza. Salah and fasting remain obligatory.`,
        haizCompleteStatus: "Complete Haiz",
        haizCompleteChangedExp: (lbl, h) =>
          `Bleeding lasted ${lbl} (within 72h–240h). Your previous habit was ${h} days; because it stopped within 240h, all of this counts as Haiz and your habit shifts.`,
        haizCompleteExp: (lbl) =>
          `Bleeding lasted ${lbl}, which falls within the Hanafi Haiz duration (72h–240h / 3–10 days). All of this is Haiz.`,
        haizSplitHabitStatus: "Haiz & Istihaza (By Previous Habit)",
        haizSplitHabitExp: (lbl, h, i) =>
          `Bleeding exceeded 10 days / 240 hours (${lbl}). Based on your previous habit, ${h} days are Haiz and ${i} days are Istihaza.`,
        nifasCompleteStatus: "Complete Nifas",
        nifasCompleteExp: (lbl) => `Bleeding lasted ${lbl} (within 40 days / 960 hours). All of this counts as Nifas.`,
        nifasSplitHabitStatus: "Nifas & Istihaza (By Previous Habit)",
        nifasSplitHabitExp: (lbl, h, i) => `Bleeding exceeded 40 days / 960 hours (${lbl}). Based on your previous habit, ${h} days are Nifas and ${i} days are Istihaza.`,
        nifasSplitMaxStatus: "Nifas & Istihaza (After 40 Days)",
        nifasSplitMaxExp: (lbl, i) => `Bleeding exceeded 40 days / 960 hours (${lbl}). First 40 days are Nifas and remaining ${i} days are Istihaza.`,
        daysUnit: "days"
      };
    }
    if (lang === "ur") {
      return {
        boundaryHaiz: (d) =>
          `انتباہ: درست وقت درج نہ ہونے کی وجہ سے ${d} دن شرعی حد (72 یا 240 گھنٹے) کے قریب ہیں۔ درست حساب کے لیے وقت (HH:MM) درج کریں۔`,
        boundaryNifas: (d) =>
          `انتباہ: درست وقت درج نہ ہونے کی وجہ سے ${d} دن نفاس کی حد (40 دن / 960 گھنٹے) کے قریب ہیں۔ درست حساب کے لیے وقت (HH:MM) درج کریں۔`,
        autoPurityNote: (p, dt) =>
          `پاکی کے دن (${p}) پچھلے حیض کے اختتام (${dt}) اور موجودہ شروع کے درمیان خودکار نکالے گئے ہیں۔`,
        tuhrCompareMatch: (p, t) => `پاکی کے دن (${p}) آپ کی عام عادتِ طہر (${t} دن) کے مطابق رہے۔`,
        tuhrCompareShort: (p, t) => `پاکی کے دن (${p}) آپ کی عام عادتِ طہر (${t} دن) سے کم رہے۔`,
        tuhrCompareLong: (p, t) => `پاکی کے دن (${p}) آپ کی عام عادتِ طہر (${t} دن) سے زیادہ رہے۔`,
        purityMismatch: (m, c) =>
          `دستی پاکی کے دن (${m}) پچھلی بند تاریخ سے حساب شدہ فرق (${c} دن) کے برابر نہیں ہیں۔ براہ کرم درست کریں۔`,
        tuhrFasidStatus: "پیچیدہ مسئلہ: طہرِ فاسد (15 دن سے کم پاکی)",
        tuhrFasidExp: (p) => `پاکی کے دن ${p} ہیں جو 15 دن سے کم ہیں۔ حنفی فقہ میں اس کی شرعی جانچ ضروری ہے۔`,
        istimrarStatus: "پیچیدہ مسئلہ: طویل خون / استمرار",
        istimrarExp: (d) => `خون ${d} دن تک جاری رہا (استمرار کا امکان)۔ براہ کرم کسی مستند مفتی یا عالمہ سے رجوع کریں۔`,
        qaidaMissStatus: "پیچیدہ مسئلہ: عادت کے دنوں سے ٹکراؤ 3 دن سے کم",
        qaidaMissExp: (eStart, eEnd, ov) =>
          `متوقع عادت کا وقفہ ${eStart} تا ${eEnd} تھا، جس میں صرف ${ov} دن خون آیا (3 دن سے کم)۔ براہ کرم مفتی یا عالمہ سے مشورہ کریں۔`,
        qaidaMatchStatus: "حیض اور استحاضہ (عادت کے وقفے کے مطابق)",
        qaidaMatchExp: (eStart, eEnd, hStart, hEnd, hDays, iDays) =>
          `متوقع عادت کا وقفہ ${eStart} تا ${eEnd} تھا۔ صرف ${hStart} تا ${hEnd} (${hDays} دن) حیض ہیں، اور باقی ${iDays} دن (پہلے یا بعد والے) استحاضہ ہیں۔`,
        assumeHabitStartNote:
          "نوٹ: یہ ابتدائی تقسیم اس مفروضے پر ہے کہ خون آپ کی عام عادت کے شروع والے دن سے آیا۔ اگر جلدی یا دیر سے آیا ہو تو 'ایڈوانسڈ' تاریخیں بھریں۔",
        mubtadiaContinuousStatus: "مبتدیہ مسلسل خون (10 حیض / 20 طہر)",
        mubtadiaContinuousExp: (h, i) =>
          `حنفی فقہ میں مبتدیہ (پہلی بار) کو مسلسل 10 دن سے زیادہ خون آئے تو ہر 30 دن میں 10 دن حیض اور 20 دن طہر (استحاضہ) شمار ہوتے ہیں۔ کل: ${h} دن حیض، ${i} دن استحاضہ۔`,
        mubtadiaMultiMonthNote: "خون 30 دن سے تجاوز کر گیا ہے؛ مفتی یا عالمہ سے تصدیق بھی بہتر ہے۔",
        nifasExtendedStatus: "جزوی فیصلہ: نفاس + استحاضہ + مزید جانچ ضروری",
        nifasExtendedExp: (h, tEnd, total) =>
          `دن 1 تا ${h} یقینی نفاس (عادت کے مطابق) ہیں۔ دن ${h + 1} تا ${tEnd} (کم از کم 15 دن طہر) یقینی استحاضہ ہیں۔ دن ${tEnd + 1} تا ${total} میں نئے حیض کی جانچ کے لیے مفتی یا عالمہ سے رجوع کریں۔`,
        isqaatUnsureStatus: "پیچیدہ مسئلہ: اعضا کی حالت غیر واضح (مفتی سے رجوع)",
        isqaatUnsureExp: "اعضا بننے کا یقین نہ ہونے کی وجہ سے ایپ خود اندازہ نہیں لگائے گی۔ براہ کرم مفتی یا عالمہ سے مشورہ کریں۔",
        isqaatFormedNote: "اعضا / خلقت ظاہر تھی — نفاس کے حنفی اصول لاگو کیے گئے ہیں۔",
        isqaatUnformedNote: "اعضا ظاہر نہیں تھے — یہ نفاس نہیں ہے؛ حیض / استحاضہ کے اصول لاگو کیے گئے ہیں۔",
        haizUnderMinStatus: "مکمل استحاضہ (3 دن / 72 گھنٹے سے کم)",
        haizUnderMinExp: (lbl) => `خون صرف ${lbl} آیا۔ حیض کی کم از کم مدت 72 گھنٹے ہے، اس لیے یہ استحاضہ ہے۔ نماز اور روزہ فرض ہے۔`,
        haizCompleteStatus: "مکمل حیض",
        haizCompleteChangedExp: (lbl, h) => `خون ${lbl} آیا (72 تا 240 گھنٹے)۔ پچھلی عادت ${h} دن تھی، 240 گھنٹوں میں بند ہونے سے سب حیض ہے۔`,
        haizCompleteExp: (lbl) => `خون ${lbl} آیا جو حیض کی شرعی مدت (72 تا 240 گھنٹے) کے اندر ہے، لہٰذا یہ سب حیض ہے۔`,
        haizSplitHabitStatus: "حیض اور استحاضہ (پچھلی عادت کے مطابق)",
        haizSplitHabitExp: (lbl, h, i) => `خون 10 دن / 240 گھنٹوں سے زیادہ (${lbl}) آیا۔ پچھلی عادت کے مطابق ${h} دن حیض اور باقی ${i} دن استحاضہ ہوں گے۔`,
        nifasCompleteStatus: "مکمل نفاس",
        nifasCompleteExp: (lbl) => `خون ${lbl} آیا جو 40 دن / 960 گھنٹوں کے اندر ہے، لہٰذا یہ مکمل نفاس ہے۔`,
        nifasSplitHabitStatus: "نفاس اور استحاضہ (پچھلی عادت کے مطابق)",
        nifasSplitHabitExp: (lbl, h, i) => `خون 40 دن / 960 گھنٹوں سے بڑھ گیا (${lbl})۔ پچھلی عادت کے مطابق ${h} دن نفاس اور باقی ${i} دن استحاضہ ہوں گے۔`,
        nifasSplitMaxStatus: "نفاس اور استحاضہ (40 دن کے بعد استحاضہ)",
        nifasSplitMaxExp: (lbl, i) => `خون 40 دن / 960 گھنٹوں سے بڑھ گیا (${lbl})۔ پہلے 40 دن نفاس اور باقی ${i} دن استحاضہ ہوں گے۔`,
        daysUnit: "دن"
      };
    }
    return {
      boundaryHaiz: (d) =>
        `Hidayat: Waqt (HH:MM) darj na hone ki wajah se ${d} din Haiz ki sharai had (72 ya 240 ghante) par hain. Durust ghanton ke liye waqt darj karein.`,
      boundaryNifas: (d) =>
        `Hidayat: Waqt (HH:MM) darj na hone ki wajah se ${d} din Nifas ki had (40 din / 960 ghante) par hain. Durust ghanton ke liye waqt darj karein.`,
      autoPurityNote: (p, dt) =>
        `Paaki ke din (${p}) pichle Haiz band (${dt}) aur maujooda shuru ke darmiyan khud-ba-khud nikale gaye hain.`,
      tuhrCompareMatch: (p, t) => `Paaki ke din (${p}) aapki aam Aadat-e-Tuhr (${t} din) ke barabar rahe.`,
      tuhrCompareShort: (p, t) => `Paaki ke din (${p}) aapki aam Aadat-e-Tuhr (${t} din) se kam rahe.`,
      tuhrCompareLong: (p, t) => `Paaki ke din (${p}) aapki aam Aadat-e-Tuhr (${t} din) se zyada rahe.`,
      purityMismatch: (m, c) =>
        `Manual paaki ke din (${m}) pichli band tareekh ke hisaab (${c} din) se match nahi karte. Baraye meherbani durust karein.`,
      tuhrFasidStatus: "Pechida Masla: Tuhr-e-Fasid (15 din se kam paaki)",
      tuhrFasidExp: (p) => `Aapne paaki ke din ${p} bataye hain (15 din se kam). Hanafi fiqh mein iski sharai jaanch zaroori hai.`,
      istimrarStatus: "Pechida Masla: Istimrar (Tawil Khoon)",
      istimrarExp: (d) => `Khoon ${d} din tak jari raha (Istimrar ka imkaan). Baraye meherbani kisi mustanad Mufti ya Aalima se rujoo karein.`,
      qaidaMissStatus: "Pechida Masla: Aadat Ke Dino Se Overlap 3 Din Se Kam",
      qaidaMissExp: (eStart, eEnd, ov) =>
        `Pichle cycle aur Aadat-e-Tuhr ke mutabiq mutawaqqa aadat ke din ${eStart} se ${eEnd} thay, jinmein sirf ${ov} din khoon aaya (3 din se kam). Mufti/Aalima se mashwara karein.`,
      qaidaMatchStatus: "Haiz aur Istihaza (Aadat Window Match)",
      qaidaMatchExp: (eStart, eEnd, hStart, hEnd, hDays, iDays) =>
        `Mutawaqqa aadat (${eStart} se ${eEnd}) mein se ${hStart} se ${hEnd} (${hDays} din) SIRF Haiz hain, aur baqi ${iDays} din (pehle ya baad wale) Istihaza hain.`,
      assumeHabitStartNote:
        "Note: Yeh ibtidai taqseem is farz par hai ke khoon aadat ke shuru wale din aaya. Agar jaldi ya der se shuru hua ho to 'Advanced: Pichle Cycle Ki Tareekhein' bharein.",
      mubtadiaContinuousStatus: "Mubtadia Lagatar Khoon (10 Haiz / 20 Tuhr)",
      mubtadiaContinuousExp: (h, i) =>
        `Hanafi fiqh mein Mubtadia (pehli baar) ko 10 din se zyada lagatar khoon aaye to har 30 din mein 10 din Haiz aur 20 din Tuhr (Istihaza) shumar hote hain. Kul: ${h} din Haiz, ${i} din Istihaza.`,
      mubtadiaMultiMonthNote: "Khoon 30 din se zyada hai; kisi Mufti/Aalima se tasdeeq bhi karwa lein.",
      nifasExtendedStatus: "Juzwi Faisla: Nifas + Istihaza + Mazeed Jaanch Zaroori",
      nifasExtendedExp: (h, tEnd, total) =>
        `Din 1–${h} yaqeeni Nifas (aadat ke mutabiq) hain. Din ${h + 1}–${tEnd} (aglay 15 din kam az kam Tuhr) yaqeeni Istihaza hain. Din ${tEnd + 1}–${total} mein naye Haiz ki jaanch ke liye Mufti/Aalima se rujoo karein.`,
      isqaatUnsureStatus: "Pechida Masla: Aaza Confirm Nahi (Mufti Se Mashwara)",
      isqaatUnsureExp: "Chunkay isqaat mein aaza banne ka confirm nahi hai, is liye app hafton se khud andaza nahi lagayegi. Mufti ya Aalima se mashwara karein.",
      isqaatFormedNote: "Aaza / khalqat zahir thi — Nifas ke Hanafi usool lagoo kiye gaye hain.",
      isqaatUnformedNote: "Aaza zahir nahi thay — yeh Nifas nahi hai; Haiz / Istihaza ke usool lagoo kiye gaye hain.",
      haizUnderMinStatus: "Mukammal Istihaza (3 din / 72 ghante se kam)",
      haizUnderMinExp: (lbl) => `Khoon sirf ${lbl} aaya hai. Haiz ki kam az kam muddat 72 ghante hai, is liye yeh Istihaza shumar hoga. Namaz aur roza farz hai.`,
      haizCompleteStatus: "Mukammal Haiz",
      haizCompleteChangedExp: (lbl, h) => `Khoon ${lbl} aaya (72–240 ghante). Aapki pichli aadat ${h} din thi, 240 ghante mein band hone ki wajah se tamam Haiz hai aur aadat badal gayi hai.`,
      haizCompleteExp: (lbl) => `Khoon ${lbl} aaya jo Haiz ki sharai muddat (72–240 ghante / 3–10 din) ke andar hai. Lehaza yeh tamam Haiz hai.`,
      haizSplitHabitStatus: "Haiz aur Istihaza (Aadat ke mutabiq)",
      haizSplitHabitExp: (lbl, h, i) => `Khoon 10 din / 240 ghante se zyada (${lbl}) aaya hai. Pichli aadat ke mutabiq ${h} din Haiz aur baqi ${i} din Istihaza honge.`,
      nifasCompleteStatus: "Mukammal Nifas",
      nifasCompleteExp: (lbl) => `Khoon ${lbl} aaya jo 40 din / 960 ghante ke andar hai. Lehaza yeh tamam Nifas shumar hoga.`,
      nifasSplitHabitStatus: "Nifas aur Istihaza (Aadat ke mutabiq)",
      nifasSplitHabitExp: (lbl, h, i) => `Khoon 40 din / 960 ghante se badh gaya hai (${lbl}). Pichli aadat ke mutabiq ${h} din Nifas aur baqi ${i} din Istihaza honge.`,
      nifasSplitMaxStatus: "Nifas aur Istihaza (40 din ke baad Istihaza)",
      nifasSplitMaxExp: (lbl, i) => `Khoon 40 din / 960 ghante se badh gaya hai (${lbl}). Pehle 40 din Nifas aur baqi ${i} din Istihaza honge.`,
      daysUnit: "din"
    };
  }

  function calculateHaiz({
    startStr,
    endStr,
    startTime,
    endTime,
    previousHabit,
    purityDays,
    prevHaizStart,
    prevHaizEnd,
    tuhrHabit,
    isFirstTime,
    isRamadan,
    qazaOverride,
    notes,
    lang,
    hijriOffset,
    referenceDate,
    _isqaatContext
  }) {
    const activeLang = lang || "roman-urdu";
    const T = getDict(activeLang);
    const P = textPack(activeLang);
    const off = normalizeOffset(hijriOffset);

    if (!startStr || !endStr || !String(startStr).trim() || !String(endStr).trim()) {
      return { error: T.messages.errMissingDates };
    }
    const start = parseISODate(startStr);
    const end = parseISODate(endStr);
    if (!start || !end) return { error: T.messages.errInvalidDate };
    if (end < start) return { error: T.messages.errEndBeforeStart };

    const timeCheck = validateTimes(start, end, startTime, endTime, T);
    if (timeCheck.error) return { error: timeCheck.error };

    // Advanced previous cycle validation
    const hasPrevStart = prevHaizStart && String(prevHaizStart).trim();
    const hasPrevEnd = prevHaizEnd && String(prevHaizEnd).trim();
    let prevStartDate = null;
    let prevEndDate = null;
    if (hasPrevStart) {
      prevStartDate = parseISODate(prevHaizStart);
      if (!prevStartDate) return { error: T.messages.errInvalidPrevCycle };
      if (prevStartDate >= start) return { error: T.messages.errPrevStartAfterCurrent };
    }
    if (hasPrevEnd) {
      prevEndDate = parseISODate(prevHaizEnd);
      if (!prevEndDate) return { error: T.messages.errInvalidPrevCycle };
      if (prevEndDate >= start) return { error: T.messages.errPrevCycleOverlap };
    }
    if (prevStartDate && prevEndDate && prevEndDate < prevStartDate) {
      return { error: T.messages.errInvalidPrevCycle };
    }

    const tuhrParsed = parseStrictInt(tuhrHabit);
    const hasTuhrHabit = !tuhrParsed.empty;
    if (hasTuhrHabit && (!tuhrParsed.valid || tuhrParsed.value < 15 || tuhrParsed.value > 365)) {
      return { error: T.messages.errInvalidTuhrHabit };
    }
    const tuhrHabitVal = hasTuhrHabit ? tuhrParsed.value : null;

    const habitParsed = parseStrictInt(previousHabit);
    const hasHabit = !isFirstTime && !habitParsed.empty;
    if (hasHabit && (!habitParsed.valid || habitParsed.value < 3 || habitParsed.value > 10)) {
      return { error: _isqaatContext ? T.messages.errInvalidIsqaatHaizHabit : T.messages.errInvalidHabit };
    }
    const habitDays = hasHabit ? habitParsed.value : null;

    const purityParsed = parseStrictInt(purityDays);
    let hasPurity = !purityParsed.empty;
    let purityVal = null;
    const explanations = [_isqaatContext ? T.messages.isqaatReady : T.messages.haizReady];

    if (hasPurity) {
      if (!purityParsed.valid || purityParsed.value < 0) return { error: T.messages.errInvalidPurity };
      purityVal = purityParsed.value;
      if (prevEndDate && !hasTuhrHabit) {
        const computedGap = diffDaysInclusive(prevEndDate, start) - 2;
        if (computedGap < 0) return { error: T.messages.errPrevCycleOverlap };
        if (purityVal !== computedGap) return { error: P.purityMismatch(purityVal, computedGap) };
      } else if (prevEndDate && hasTuhrHabit) {
        const computedGap = diffDaysInclusive(prevEndDate, start) - 2;
        if (computedGap < 0) return { error: T.messages.errPrevCycleOverlap };
        if (purityVal !== computedGap) return { error: P.purityMismatch(purityVal, computedGap) };
      }
    } else if (prevEndDate) {
      const autoPurity = diffDaysInclusive(prevEndDate, start) - 2;
      if (autoPurity < 0) return { error: T.messages.errPrevCycleOverlap };
      hasPurity = true;
      purityVal = autoPurity;
      explanations.push(P.autoPurityNote(purityVal, formatDDMMYYYY(prevEndDate)));
    }

    if (hasPurity && hasTuhrHabit) {
      if (purityVal === tuhrHabitVal) explanations.push(P.tuhrCompareMatch(purityVal, tuhrHabitVal));
      else if (purityVal < tuhrHabitVal) explanations.push(P.tuhrCompareShort(purityVal, tuhrHabitVal));
      else explanations.push(P.tuhrCompareLong(purityVal, tuhrHabitVal));
    }

    const totalDays = diffDaysInclusive(start, end);
    const elapsedHours = timeCheck.elapsedHours;
    const effectiveDays = timeCheck.hasTimes ? Math.ceil(elapsedHours / 24) : totalDays;
    const durationLabel = timeCheck.hasTimes ? timeCheck.durationText : `${totalDays} ${P.daysUnit}`;

    const hasFutureDateWarning = isFutureDate(start, referenceDate) || isFutureDate(end, referenceDate);
    if (hasFutureDateWarning) explanations.push(T.messages.futureDateWarning);
    if (hasHabit) explanations.push(T.messages.habitConsidered);

    const rawInputs = {
      startStr: formatISO(start),
      endStr: formatISO(end),
      startTime: timeCheck.hasTimes ? timeCheck.startTimeObj.formatted : "",
      endTime: timeCheck.hasTimes ? timeCheck.endTimeObj.formatted : "",
      previousHabit: hasHabit ? String(habitDays) : "",
      purityDays: hasPurity ? String(purityVal) : "",
      prevHaizStart: prevStartDate ? formatISO(prevStartDate) : "",
      prevHaizEnd: prevEndDate ? formatISO(prevEndDate) : "",
      tuhrHabit: hasTuhrHabit ? String(tuhrHabitVal) : "",
      isFirstTime: Boolean(isFirstTime),
      isRamadan: Boolean(isRamadan),
      qazaOverride: qazaOverride !== undefined && qazaOverride !== null ? String(qazaOverride).trim() : "",
      notes: typeof notes === "string" ? notes.trim() : ""
    };

    const baseFields = {
      type: "haiz",
      startDate: start,
      endDate: end,
      startISO: formatISO(start),
      endISO: formatISO(end),
      startTime: rawInputs.startTime,
      endTime: rawInputs.endTime,
      elapsedHours,
      durationText: timeCheck.hasTimes ? timeCheck.durationText : "",
      startFormatted: formatDDMMYYYY(start),
      endFormatted: formatDDMMYYYY(end),
      startHijri: formatHijri(start, activeLang, off),
      endHijri: formatHijri(end, activeLang, off),
      totalDays,
      effectiveDays,
      habitDays,
      purityVal,
      prevHaizStart: prevStartDate ? formatDDMMYYYY(prevStartDate) : "",
      prevHaizEnd: prevEndDate ? formatDDMMYYYY(prevEndDate) : "",
      prevHaizStartISO: prevStartDate ? formatISO(prevStartDate) : "",
      prevHaizEndISO: prevEndDate ? formatISO(prevEndDate) : "",
      tuhrHabit: tuhrHabitVal,
      hasFutureDateWarning,
      notes: rawInputs.notes,
      rawInputs
    };

    const isUnderMin = timeCheck.hasTimes ? elapsedHours < 72 : totalDays < 3;
    const isWithinMax = timeCheck.hasTimes ? elapsedHours <= 240 : totalDays <= 10;

    // 1. Check Qaida 1-3 habit-window matching BEFORE generic Tuhr-e-Fasid when early bleeding starts
    // inside previous Tuhr (e.g. Tamreen 1 Q1: prevEnd Oct 10, tuhrHabit 20, habit 5, bleeding Oct 27–Nov 6!)
    const canMatchHabitWindow = !isWithinMax && hasHabit && prevEndDate && hasTuhrHabit;
    if (canMatchHabitWindow) {
      const expectedStart = addDays(prevEndDate, tuhrHabitVal + 1);
      const expectedEnd = addDays(expectedStart, habitDays - 1);
      const overlapStart = start > expectedStart ? start : expectedStart;
      const overlapEnd = end < expectedEnd ? end : expectedEnd;
      const overlapDays = overlapEnd >= overlapStart ? diffDaysInclusive(overlapStart, overlapEnd) : 0;

      if (overlapDays < 3) {
        explanations.push(P.qaidaMissExp(formatDDMMYYYY(expectedStart), formatDDMMYYYY(expectedEnd), overlapDays));
        explanations.push(T.messages.furtherCheckNeeded);
        return Object.assign(baseFields, {
          haizDays: null,
          istihazaDays: null,
          segments: [makeSegment(start, end, "complex")],
          isComplexCase: true,
          needsFurtherCheck: true,
          isRamadan: Boolean(isRamadan),
          qazaRoza: null,
          statusText: P.qaidaMissStatus,
          explanations
        });
      }

      // If bleeding extends past overlapEnd + 15 (crossing into next month's cycle) -> Istimrar complex
      const postDays = overlapEnd < end ? diffDaysInclusive(addDays(overlapEnd, 1), end) : 0;
      if (postDays > 15) {
        explanations.push(P.istimrarExp(totalDays));
        explanations.push(T.form.maRoofahNote);
        explanations.push(T.messages.furtherCheckNeeded);
        return Object.assign(baseFields, {
          haizDays: null,
          istihazaDays: null,
          segments: [makeSegment(start, end, "complex")],
          isComplexCase: true,
          needsFurtherCheck: true,
          isRamadan: Boolean(isRamadan),
          qazaRoza: null,
          statusText: P.istimrarStatus,
          explanations
        });
      }

      const segments = [];
      if (start < overlapStart) {
        segments.push(makeSegment(start, addDays(overlapStart, -1), "istihaza"));
      }
      segments.push(makeSegment(overlapStart, overlapEnd, "haiz"));
      if (overlapEnd < end) {
        segments.push(makeSegment(addDays(overlapEnd, 1), end, "istihaza"));
      }
      const haizDays = overlapDays;
      const istihazaDays = totalDays - overlapDays;
      explanations.push(
        P.qaidaMatchExp(
          formatDDMMYYYY(expectedStart),
          formatDDMMYYYY(expectedEnd),
          formatDDMMYYYY(overlapStart),
          formatDDMMYYYY(overlapEnd),
          haizDays,
          istihazaDays
        )
      );
      const qaza = computeQazaRoza(isRamadan, qazaOverride, haizDays, false, T);
      if (qaza.error) return { error: qaza.error };
      return Object.assign(baseFields, {
        haizDays,
        istihazaDays,
        segments,
        isComplexCase: false,
        needsFurtherCheck: false,
        isRamadan: Boolean(isRamadan),
        qazaRoza: qaza.count,
        statusText: P.qaidaMatchStatus,
        explanations
      });
    }

    // 2. Complex case: Tuhr-e-Fasid (<15 purity days) for non-habit-window cases
    if (hasPurity && purityVal < 15) {
      explanations.push(P.tuhrFasidExp(purityVal));
      explanations.push(T.messages.furtherCheckNeeded);
      return Object.assign(baseFields, {
        haizDays: null,
        istihazaDays: null,
        segments: [makeSegment(start, end, "complex")],
        isComplexCase: true,
        needsFurtherCheck: true,
        isRamadan: Boolean(isRamadan),
        qazaRoza: null,
        statusText: P.tuhrFasidStatus,
        explanations
      });
    }

    // 3. Under 72h / 3 days => Complete Istihaza
    if (isUnderMin) {
      const istihazaDays = effectiveDays;
      explanations.push(P.haizUnderMinExp(durationLabel));
      const qaza = computeQazaRoza(isRamadan, qazaOverride, 0, false, T);
      if (qaza.error) return { error: qaza.error };
      return Object.assign(baseFields, {
        haizDays: 0,
        istihazaDays,
        segments: [makeSegment(start, end, "istihaza")],
        isComplexCase: false,
        needsFurtherCheck: false,
        isRamadan: Boolean(isRamadan),
        qazaRoza: qaza.count,
        statusText: P.haizUnderMinStatus,
        explanations
      });
    }

    // 4. Within 72h–240h / 3–10 days => Complete Haiz (ONE full segment covering all calendar dates!)
    if (isWithinMax) {
      const haizDays = Math.min(10, effectiveDays);
      if (hasHabit && habitDays !== haizDays) explanations.push(P.haizCompleteChangedExp(durationLabel, habitDays));
      else explanations.push(P.haizCompleteExp(durationLabel));
      if (!timeCheck.hasTimes && (totalDays === 3 || totalDays === 10)) explanations.push(P.boundaryHaiz(totalDays));
      const qaza = computeQazaRoza(isRamadan, qazaOverride, haizDays, false, T);
      if (qaza.error) return { error: qaza.error };
      return Object.assign(baseFields, {
        haizDays,
        istihazaDays: 0,
        segments: [makeSegment(start, end, "haiz")],
        isComplexCase: false,
        needsFurtherCheck: false,
        isRamadan: Boolean(isRamadan),
        qazaRoza: qaza.count,
        statusText: P.haizCompleteStatus,
        explanations
      });
    }

    // 5. Mubtadia deterministic repeating 10 Haiz / 20 Tuhr rule (Book s.28 masla 5)
    if (isFirstTime) {
      const { segments, haizDays, istihazaDays } = buildMubtadiaSegments(start, totalDays);
      explanations.push(P.mubtadiaContinuousExp(haizDays, istihazaDays));
      if (totalDays > 30) explanations.push(P.mubtadiaMultiMonthNote);
      const qaza = computeQazaRoza(isRamadan, qazaOverride, haizDays, false, T);
      if (qaza.error) return { error: qaza.error };
      return Object.assign(baseFields, {
        haizDays,
        istihazaDays,
        segments,
        isComplexCase: false,
        needsFurtherCheck: totalDays > 30,
        isRamadan: Boolean(isRamadan),
        qazaRoza: qaza.count,
        statusText: P.mubtadiaContinuousStatus,
        explanations
      });
    }

    // 6. Prolonged bleeding Istimrar (> habit+15 or > 25 when no habit)
    const istimrarThreshold = (hasHabit ? habitDays : 10) + 15;
    if (effectiveDays > istimrarThreshold) {
      explanations.push(P.istimrarExp(effectiveDays));
      if (hasTuhrHabit) explanations.push(T.form.maRoofahNote);
      explanations.push(T.messages.furtherCheckNeeded);
      return Object.assign(baseFields, {
        haizDays: null,
        istihazaDays: null,
        segments: [makeSegment(start, end, "complex")],
        isComplexCase: true,
        needsFurtherCheck: true,
        isRamadan: Boolean(isRamadan),
        qazaRoza: null,
        statusText: P.istimrarStatus,
        explanations
      });
    }

    // 7. Fallback preliminary first-`habit`-days split when Advanced cycle is not entered
    const primary = hasHabit ? habitDays : 10;
    const istihazaDays = Math.max(0, totalDays - primary);
    const haizEnd = addDays(start, primary - 1);
    const segments = [makeSegment(start, haizEnd, "haiz")];
    if (haizEnd < end) segments.push(makeSegment(addDays(haizEnd, 1), end, "istihaza"));
    if (!timeCheck.hasTimes && totalDays === 11) explanations.push(P.boundaryHaiz(totalDays));
    explanations.push(P.haizSplitHabitExp(durationLabel, primary, istihazaDays));
    explanations.push(P.assumeHabitStartNote);
    const qaza = computeQazaRoza(isRamadan, qazaOverride, primary, false, T);
    if (qaza.error) return { error: qaza.error };
    return Object.assign(baseFields, {
      haizDays: primary,
      istihazaDays,
      segments,
      isComplexCase: false,
      needsFurtherCheck: false,
      isRamadan: Boolean(isRamadan),
      qazaRoza: qaza.count,
      statusText: P.haizSplitHabitStatus,
      explanations
    });
  }

  function calculateNifas({
    startStr,
    endStr,
    startTime,
    endTime,
    previousHabit,
    isFirstTime,
    isRamadan,
    qazaOverride,
    notes,
    lang,
    hijriOffset,
    referenceDate,
    _isqaatContext
  }) {
    const activeLang = lang || "roman-urdu";
    const T = getDict(activeLang);
    const P = textPack(activeLang);
    const off = normalizeOffset(hijriOffset);

    if (!startStr || !endStr || !String(startStr).trim() || !String(endStr).trim()) {
      return { error: T.messages.errMissingDates };
    }
    const start = parseISODate(startStr);
    const end = parseISODate(endStr);
    if (!start || !end) return { error: T.messages.errInvalidDate };
    if (end < start) return { error: T.messages.errEndBeforeStart };

    const timeCheck = validateTimes(start, end, startTime, endTime, T);
    if (timeCheck.error) return { error: timeCheck.error };

    const habitParsed = parseStrictInt(previousHabit);
    const hasHabit = !isFirstTime && !habitParsed.empty;
    if (hasHabit && (!habitParsed.valid || habitParsed.value < 1 || habitParsed.value > 40)) {
      return { error: _isqaatContext ? T.messages.errInvalidIsqaatNifasHabit : T.messages.errInvalidNifasHabit };
    }
    const habitDays = hasHabit ? habitParsed.value : null;

    const totalDays = diffDaysInclusive(start, end);
    const elapsedHours = timeCheck.elapsedHours;
    const effectiveDays = timeCheck.hasTimes ? Math.ceil(elapsedHours / 24) : totalDays;
    const durationLabel = timeCheck.hasTimes ? timeCheck.durationText : `${totalDays} ${P.daysUnit}`;

    const explanations = [_isqaatContext ? T.messages.isqaatReady : T.messages.nifasReady];
    const hasFutureDateWarning = isFutureDate(start, referenceDate) || isFutureDate(end, referenceDate);
    if (hasFutureDateWarning) explanations.push(T.messages.futureDateWarning);
    if (hasHabit) explanations.push(T.messages.habitConsidered);

    const rawInputs = {
      startStr: formatISO(start),
      endStr: formatISO(end),
      startTime: timeCheck.hasTimes ? timeCheck.startTimeObj.formatted : "",
      endTime: timeCheck.hasTimes ? timeCheck.endTimeObj.formatted : "",
      previousHabit: hasHabit ? String(habitDays) : "",
      isFirstTime: Boolean(isFirstTime),
      isRamadan: Boolean(isRamadan),
      qazaOverride: qazaOverride !== undefined && qazaOverride !== null ? String(qazaOverride).trim() : "",
      notes: typeof notes === "string" ? notes.trim() : ""
    };

    const baseFields = {
      type: "nifas",
      startDate: start,
      endDate: end,
      startISO: formatISO(start),
      endISO: formatISO(end),
      startTime: rawInputs.startTime,
      endTime: rawInputs.endTime,
      elapsedHours,
      durationText: timeCheck.hasTimes ? timeCheck.durationText : "",
      startFormatted: formatDDMMYYYY(start),
      endFormatted: formatDDMMYYYY(end),
      startHijri: formatHijri(start, activeLang, off),
      endHijri: formatHijri(end, activeLang, off),
      totalDays,
      effectiveDays,
      habitDays,
      purityVal: null,
      hasFutureDateWarning,
      notes: rawInputs.notes,
      rawInputs
    };

    // Nifas extended bleeding (> habit + 15, e.g., habit 15, bleeding 50 days)
    const nifasBase = hasHabit ? habitDays : 40;
    if (effectiveDays > nifasBase + 15) {
      const nifasEnd = addDays(start, nifasBase - 1);
      const minTuhrStart = addDays(nifasEnd, 1);
      const minTuhrEnd = addDays(nifasEnd, 15);
      const complexStart = addDays(minTuhrEnd, 1);
      const segments = [
        makeSegment(start, nifasEnd, "nifas"),
        makeSegment(minTuhrStart, minTuhrEnd, "istihaza")
      ];
      if (complexStart <= end) segments.push(makeSegment(complexStart, end, "complex"));
      explanations.push(P.nifasExtendedExp(nifasBase, nifasBase + 15, totalDays));
      explanations.push(T.messages.furtherCheckNeeded);
      return Object.assign(baseFields, {
        nifasDays: nifasBase,
        istihazaDays: 15,
        segments,
        isComplexCase: true,
        needsFurtherCheck: true,
        isRamadan: Boolean(isRamadan),
        qazaRoza: null,
        statusText: P.nifasExtendedStatus,
        explanations
      });
    }

    if (!timeCheck.hasTimes && (totalDays === 40 || totalDays === 41)) {
      explanations.push(P.boundaryNifas(totalDays));
    }

    const isWithinMax = timeCheck.hasTimes ? elapsedHours <= 960 : totalDays <= 40;
    if (isWithinMax) {
      const nifasDays = Math.min(40, effectiveDays);
      explanations.push(P.nifasCompleteExp(durationLabel));
      const qaza = computeQazaRoza(isRamadan, qazaOverride, nifasDays, false, T);
      if (qaza.error) return { error: qaza.error };
      return Object.assign(baseFields, {
        nifasDays,
        istihazaDays: 0,
        segments: [makeSegment(start, end, "nifas")],
        isComplexCase: false,
        needsFurtherCheck: false,
        isRamadan: Boolean(isRamadan),
        qazaRoza: qaza.count,
        statusText: P.nifasCompleteStatus,
        explanations
      });
    }

    const primary = hasHabit ? habitDays : 40;
    const istihazaDays = Math.max(0, totalDays - primary);
    const nifasEnd = addDays(start, primary - 1);
    const segments = [makeSegment(start, nifasEnd, "nifas")];
    if (nifasEnd < end) segments.push(makeSegment(addDays(nifasEnd, 1), end, "istihaza"));
    explanations.push(
      hasHabit
        ? P.nifasSplitHabitExp(durationLabel, habitDays, istihazaDays)
        : P.nifasSplitMaxExp(durationLabel, istihazaDays)
    );
    const qaza = computeQazaRoza(isRamadan, qazaOverride, primary, false, T);
    if (qaza.error) return { error: qaza.error };
    return Object.assign(baseFields, {
      nifasDays: primary,
      istihazaDays,
      segments,
      isComplexCase: false,
      needsFurtherCheck: false,
      isRamadan: Boolean(isRamadan),
      qazaRoza: qaza.count,
      statusText: hasHabit ? P.nifasSplitHabitStatus : P.nifasSplitMaxStatus,
      explanations
    });
  }

  function calculateIsqaat({
    startStr,
    endStr,
    startTime,
    endTime,
    limbStatus,
    previousHabit,
    purityDays,
    isFirstTime,
    isRamadan,
    qazaOverride,
    notes,
    lang,
    hijriOffset,
    referenceDate
  }) {
    const activeLang = lang || "roman-urdu";
    const T = getDict(activeLang);
    const P = textPack(activeLang);
    const off = normalizeOffset(hijriOffset);

    if (limbStatus !== "formed" && limbStatus !== "unformed" && limbStatus !== "unsure") {
      return { error: T.messages.errIsqaatLimb };
    }

    if (limbStatus === "unsure") {
      if (!startStr || !endStr || !String(startStr).trim() || !String(endStr).trim()) {
        return { error: T.messages.errMissingDates };
      }
      const start = parseISODate(startStr);
      const end = parseISODate(endStr);
      if (!start || !end) return { error: T.messages.errInvalidDate };
      if (end < start) return { error: T.messages.errEndBeforeStart };
      const timeCheck = validateTimes(start, end, startTime, endTime, T);
      if (timeCheck.error) return { error: timeCheck.error };
      const hasFutureDateWarning = isFutureDate(start, referenceDate) || isFutureDate(end, referenceDate);
      const exps = [T.messages.isqaatReady];
      if (hasFutureDateWarning) exps.push(T.messages.futureDateWarning);
      exps.push(P.isqaatUnsureExp, T.messages.furtherCheckNeeded);

      const rawInputs = {
        startStr: formatISO(start),
        endStr: formatISO(end),
        startTime: timeCheck.hasTimes ? timeCheck.startTimeObj.formatted : "",
        endTime: timeCheck.hasTimes ? timeCheck.endTimeObj.formatted : "",
        limbStatus: "unsure",
        previousHabit: "",
        purityDays: "",
        isFirstTime: Boolean(isFirstTime),
        isRamadan: Boolean(isRamadan),
        qazaOverride: "",
        notes: typeof notes === "string" ? notes.trim() : ""
      };

      return {
        type: "isqaat",
        isqaatLimbStatus: "unsure",
        startDate: start,
        endDate: end,
        startISO: formatISO(start),
        endISO: formatISO(end),
        startTime: rawInputs.startTime,
        endTime: rawInputs.endTime,
        elapsedHours: timeCheck.elapsedHours,
        durationText: timeCheck.hasTimes ? timeCheck.durationText : "",
        startFormatted: formatDDMMYYYY(start),
        endFormatted: formatDDMMYYYY(end),
        startHijri: formatHijri(start, activeLang, off),
        endHijri: formatHijri(end, activeLang, off),
        totalDays: diffDaysInclusive(start, end),
        effectiveDays: timeCheck.hasTimes ? Math.ceil(timeCheck.elapsedHours / 24) : diffDaysInclusive(start, end),
        haizDays: null,
        nifasDays: null,
        istihazaDays: null,
        segments: [makeSegment(start, end, "complex")],
        habitDays: null,
        purityVal: null,
        isComplexCase: true,
        needsFurtherCheck: true,
        isRamadan: Boolean(isRamadan),
        qazaRoza: null,
        hasFutureDateWarning,
        statusText: P.isqaatUnsureStatus,
        explanations: exps,
        notes: rawInputs.notes,
        rawInputs
      };
    }

    if (limbStatus === "formed") {
      const res = calculateNifas({
        startStr,
        endStr,
        startTime,
        endTime,
        previousHabit,
        isFirstTime,
        isRamadan,
        qazaOverride,
        notes,
        lang: activeLang,
        hijriOffset: off,
        referenceDate,
        _isqaatContext: true
      });
      if (res.error) return res;
      res.type = "isqaat";
      res.isqaatLimbStatus = "formed";
      res.rawInputs = Object.assign({}, res.rawInputs, { limbStatus: "formed" });
      res.explanations.unshift(P.isqaatFormedNote);
      return res;
    }

    const res = calculateHaiz({
      startStr,
      endStr,
      startTime,
      endTime,
      previousHabit,
      purityDays,
      isFirstTime,
      isRamadan,
      qazaOverride,
      notes,
      lang: activeLang,
      hijriOffset: off,
      referenceDate,
      _isqaatContext: true
    });
    if (res.error) return res;
    res.type = "isqaat";
    res.isqaatLimbStatus = "unformed";
    res.rawInputs = Object.assign({}, res.rawInputs, { limbStatus: "unformed" });
    res.explanations.unshift(P.isqaatUnformedNote);
    return res;
  }

  return {
    parseISODate,
    parseTime,
    parseStrictInt,
    formatDDMMYYYY,
    formatISO,
    formatHijri,
    formatDaysHours,
    addDays,
    diffDaysInclusive,
    calculateHaiz,
    calculateNifas,
    calculateIsqaat
  };
})();
