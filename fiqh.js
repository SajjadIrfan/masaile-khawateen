// Hanafi Fiqh Calculation Logic (Haiz, Nifas, Isqaat, Istihaza)
// Strict Gregorian date & time validation, Hijri offset support (-1/0/+1),
// Tuhr-e-Fasid & Istimrar complex-case protection, Advanced Cycle checks,
// Ramadan Qaza Roza counter, and 3-language support.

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
    if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) {
      return null;
    }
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

  function validateTimes(startDate, endDate, startTime, endTime, T) {
    const stRaw = typeof startTime === "string" ? startTime.trim() : "";
    const etRaw = typeof endTime === "string" ? endTime.trim() : "";

    if ((stRaw && !etRaw) || (!stRaw && etRaw)) {
      return { error: T.messages.errSingleTime };
    }
    if (!stRaw && !etRaw) {
      return { hasTimes: false, startTimeObj: null, endTimeObj: null, elapsedHours: null };
    }

    const startTimeObj = parseTime(stRaw);
    const endTimeObj = parseTime(etRaw);
    if (!startTimeObj || !endTimeObj) {
      return { error: T.messages.errInvalidTime };
    }

    const elapsedHours = computeElapsedHours(startDate, startTimeObj, endDate, endTimeObj);
    if (elapsedHours <= 0) {
      return { error: T.messages.errEndBeforeStartTime };
    }

    return {
      hasTimes: true,
      startTimeObj,
      endTimeObj,
      elapsedHours: Math.round(elapsedHours * 100) / 100
    };
  }

  function computeQazaRoza(isRamadan, qazaOverride, primaryDays, isComplexCase, T) {
    if (!isRamadan) return { enabled: false, count: null };
    if (isComplexCase) return { enabled: true, count: null };
    const ov = parseStrictInt(qazaOverride);
    if (!ov.empty) {
      if (!ov.valid || ov.value < 0 || ov.value > primaryDays) {
        return { error: T.messages.errInvalidQazaOverride };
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
        shiftedCycleNote: (prevDay, curDay) =>
          `Cycle date shift notice: Previous Haiz started on day ${prevDay} of the month while this cycle started on day ${curDay}. Because bleeding exceeded 10 days, please verify with a Mufti/Alimah for any habit-shift nuances.`,
        tuhrFasidStatus: "Complex Case: Incomplete Purity (Tuhr-e-Fasid)",
        tuhrFasidExp: (p) =>
          `You reported ${p} purity days, which is less than 15 days. In Hanafi fiqh, incomplete purity requires careful scholarly review. Do not treat this as a simple Haiz or Istihaza split.`,
        istimrarStatus: "Complex Case: Prolonged Bleeding (Istimrar)",
        istimrarExp: (d) =>
          `Bleeding lasted ${d} days, extending well beyond the maximum window into a potential Istimrar / continuous-bleeding ruling. Please consult a qualified Mufti or Alimah.`,
        isqaatUnsureStatus: "Complex Case: Limb Status Unconfirmed (Consult Mufti)",
        isqaatUnsureExp:
          "Because it is uncertain whether limbs/features were formed in the miscarriage, the app cannot auto-guess from weeks. Please consult a qualified Mufti or Alimah.",
        isqaatFormedNote: "Limbs/features were formed — Hanafi Nifas rules applied.",
        isqaatUnformedNote: "No limbs/features were formed — NOT Nifas. Hanafi Haiz/Istihaza rules applied.",
        haizUnderMinStatus: "Complete Istihaza (Less than 3 days / 72h)",
        haizUnderMinExp: (lbl) =>
          `Bleeding lasted only ${lbl}. In Hanafi fiqh, the minimum for Haiz is 3 days and 3 nights (72 hours), so this is counted as Istihaza. Salah and fasting remain obligatory.`,
        haizCompleteStatus: "Complete Haiz",
        haizCompleteChangedExp: (lbl, h) =>
          `Bleeding lasted ${lbl} (within 72h–240h). Your previous habit was ${h} days, so because it stopped within 10 days, all of this counts as Haiz and your habit shifts.`,
        haizCompleteExp: (lbl) =>
          `Bleeding lasted ${lbl}, which falls within the Hanafi Haiz duration (72h–240h / 3–10 days). All of these days are Haiz.`,
        haizSplitHabitStatus: "Haiz & Istihaza (By Previous Habit)",
        haizSplitHabitExp: (lbl, h, i) =>
          `Bleeding exceeded 10 days / 240 hours (${lbl}). Based on your previous habit, ${h} days are Haiz and the remaining ${i} days are Istihaza.`,
        haizSplitMubtadiaStatus: "Haiz & Istihaza (First-Time / Mubtadia)",
        haizSplitMubtadiaExp: (lbl, i) =>
          `Bleeding exceeded 10 days / 240 hours (${lbl}) with no previous habit recorded. The first 10 days are Haiz and the remaining ${i} days are Istihaza.`,
        nifasCompleteStatus: "Complete Nifas",
        nifasCompleteExp: (lbl) =>
          `Bleeding lasted ${lbl} (within 40 days / 960 hours). All of this counts as Nifas.`,
        nifasSplitHabitStatus: "Nifas & Istihaza (By Previous Habit)",
        nifasSplitHabitExp: (lbl, h, i) =>
          `Bleeding exceeded 40 days / 960 hours (${lbl}). Based on your previous habit, ${h} days are Nifas and the remaining ${i} days are Istihaza.`,
        nifasSplitMaxStatus: "Nifas & Istihaza (After 40 Days)",
        nifasSplitMaxExp: (lbl, i) =>
          `Bleeding exceeded 40 days / 960 hours (${lbl}). The first 40 days are Nifas and the remaining ${i} days are Istihaza.`,
        hoursUnit: "hours",
        daysUnit: "days"
      };
    }
    if (lang === "ur") {
      return {
        boundaryHaiz: (d) =>
          `انتباہ: درست وقت درج نہ ہونے کی وجہ سے ${d} دن شرعی حد (72 گھنٹے یا 240 گھنٹے) کے بالکل قریب ہیں۔ درست حساب کے لیے وقت (HH:MM) درج کریں۔`,
        boundaryNifas: (d) =>
          `انتباہ: درست وقت درج نہ ہونے کی وجہ سے ${d} دن نفاس کی حد (40 دن / 960 گھنٹے) کے بالکل قریب ہیں۔ درست حساب کے لیے وقت (HH:MM) درج کریں۔`,
        autoPurityNote: (p, dt) =>
          `پاکی کے دن (${p}) پچھلے حیض کے اختتام (${dt}) اور موجودہ شروع ہونے کے درمیان خودکار طور پر نکالے گئے ہیں۔`,
        shiftedCycleNote: (prevDay, curDay) =>
          `تاریخ کی تبدیلی کا انتباہ: پچھلا حیض مہینے کی ${prevDay} تاریخ کو اور موجودہ ${curDay} تاریخ کو شروع ہوا۔ چونکہ خون 10 دن سے بڑھ گیا ہے، عادت کی تصدیق کے لیے مفتی/عالمہ سے رجوع کریں۔`,
        tuhrFasidStatus: "پیچیدہ مسئلہ: طہرِ فاسد (15 دن سے کم پاکی)",
        tuhrFasidExp: (p) =>
          `آپ نے پاکی کے دن ${p} بتائے ہیں، جو 15 دن سے کم ہیں۔ حنفی فقہ میں 15 دن سے کم پاکی پیچیدہ مسئلہ ہے؛ براہ کرم کسی مستند مفتی یا عالمہ سے رجوع کریں۔`,
        istimrarStatus: "پیچیدہ مسئلہ: طویل خون / استمرار",
        istimrarExp: (d) =>
          `خون ${d} دن تک جاری رہا جو معمول کی حد سے بہت زیادہ ہے اور استمرار کا حکم لگ سکتا ہے۔ براہ کرم کسی مستند مفتی یا عالمہ سے تصدیق کروائیں۔`,
        isqaatUnsureStatus: "پیچیدہ مسئلہ: اعضا کی حالت غیر واضح (مفتی سے رجوع)",
        isqaatUnsureExp:
          "چونکہ اسقاط میں اعضا بنے ہونے یا نہ بنے ہونے کا یقین نہیں ہے، اس لیے ایپ خود اندازہ نہیں لگائے گی۔ براہ کرم مفتی یا عالمہ سے مشورہ کریں۔",
        isqaatFormedNote: "اعضا / خلقت ظاہر تھی — نفاس کے حنفی اصول لاگو کیے گئے ہیں۔",
        isqaatUnformedNote: "اعضا ظاہر نہیں تھے — یہ نفاس نہیں ہے؛ حیض / استحاضہ کے اصول لاگو کیے گئے ہیں۔",
        haizUnderMinStatus: "مکمل استحاضہ (3 دن / 72 گھنٹے سے کم)",
        haizUnderMinExp: (lbl) =>
          `خون صرف ${lbl} آیا۔ حنفی فقہ میں حیض کی کم از کم مدت 3 دن اور 3 راتیں (72 گھنٹے) ہے، اس لیے یہ استحاضہ ہے۔ نماز اور روزہ فرض ہے۔`,
        haizCompleteStatus: "مکمل حیض",
        haizCompleteChangedExp: (lbl, h) =>
          `خون ${lbl} آیا جو 72 سے 240 گھنٹوں کے اندر ہے۔ آپ کی پچھلی عادت ${h} دن تھی، لیکن 10 دن کے اندر بند ہونے سے یہ پورا حیض ہے اور عادت تبدیل ہو گئی ہے۔`,
        haizCompleteExp: (lbl) =>
          `خون ${lbl} آیا جو حیض کی شرعی مدت (3 سے 10 دن / 72 تا 240 گھنٹے) کے اندر ہے، لہٰذا یہ سب حیض ہے۔`,
        haizSplitHabitStatus: "حیض اور استحاضہ (پچھلی عادت کے مطابق)",
        haizSplitHabitExp: (lbl, h, i) =>
          `خون 10 دن / 240 گھنٹوں سے زیادہ (${lbl}) آیا۔ پچھلی عادت کے مطابق ${h} دن حیض اور باقی ${i} دن استحاضہ شمار ہوں گے۔`,
        haizSplitMubtadiaStatus: "حیض اور استحاضہ (مبتدیہ)",
        haizSplitMubtadiaExp: (lbl, i) =>
          `خون 10 دن / 240 گھنٹوں سے زیادہ (${lbl}) آیا اور پچھلی عادت درج نہیں ہے۔ پہلے 10 دن حیض اور باقی ${i} دن استحاضہ شمار ہوں گے۔`,
        nifasCompleteStatus: "مکمل نفاس",
        nifasCompleteExp: (lbl) =>
          `خون ${lbl} آیا جو 40 دن / 960 گھنٹوں کے اندر ہے، لہٰذا یہ مکمل نفاس ہے۔`,
        nifasSplitHabitStatus: "نفاس اور استحاضہ (پچھلی عادت کے مطابق)",
        nifasSplitHabitExp: (lbl, h, i) =>
          `خون 40 دن / 960 گھنٹوں سے بڑھ گیا (${lbl})۔ پچھلی عادت کے مطابق ${h} دن نفاس اور باقی ${i} دن استحاضہ ہوں گے۔`,
        nifasSplitMaxStatus: "نفاس اور استحاضہ (40 دن کے بعد استحاضہ)",
        nifasSplitMaxExp: (lbl, i) =>
          `خون 40 دن / 960 گھنٹوں سے بڑھ گیا (${lbl})۔ پہلے 40 دن نفاس اور باقی ${i} دن استحاضہ شمار ہوں گے۔`,
        hoursUnit: "گھنٹے",
        daysUnit: "دن"
      };
    }
    return {
      boundaryHaiz: (d) =>
        `Hidayat: Waqt (HH:MM) darj na hone ki wajah se ${d} din Haiz ki sharai had (72 ghante ya 240 ghante) par hain. Durust ghanton ke liye shuru aur band ka waqt zaroor darj karein.`,
      boundaryNifas: (d) =>
        `Hidayat: Waqt (HH:MM) darj na hone ki wajah se ${d} din Nifas ki had (40 din / 960 ghante) par hain. Durust ghanton ke liye waqt zaroor darj karein.`,
      autoPurityNote: (p, dt) =>
        `Paaki ke din (${p}) pichle Haiz band (${dt}) aur maujooda shuru ke darmiyan khud-ba-khud nikale gaye hain.`,
      shiftedCycleNote: (prevDay, curDay) =>
        `Cycle date shift alert: Pichla Haiz mahine ki ${prevDay} tareekh ko aur yeh ${curDay} tareekh ko shuru hua. Khoon 10 din se zyada hai, is liye kisi Mufti/Aalima se tasdeeq zaroor karwayein.`,
      tuhrFasidStatus: "Pechida Masla: Tuhr-e-Fasid (15 din se kam paaki)",
      tuhrFasidExp: (p) =>
        `Aapne paaki ke din ${p} bataye hain, jo 15 din se kam hain. Hanafi fiqh mein naqis paaki pechida masla hai; isay khud se Haiz ya Istihaza na maanein balki Mufti/Aalima se jaanch karwayein.`,
      istimrarStatus: "Pechida Masla: Istimrar (Tawil Khoon)",
      istimrarExp: (d) =>
        `Khoon ${d} din tak jari raha jo maamool ki had se kaafi zyada hai (Istimrar ka imkaan). Baraye meherbani kisi mustanad Mufti ya Aalima se rujoo karein.`,
      isqaatUnsureStatus: "Pechida Masla: Aaza Confirm Nahi (Mufti Se Mashwara)",
      isqaatUnsureExp:
        "Chunkay isqaat mein aaza banne ka confirm nahi hai, is liye app hafton se khud andaza nahi lagayegi. Baraye meherbani Mufti ya Aalima se mashwara karein.",
      isqaatFormedNote: "Aaza / khalqat zahir thi — Nifas ke Hanafi usool lagoo kiye gaye hain.",
      isqaatUnformedNote: "Aaza zahir nahi thay — yeh Nifas nahi hai; Haiz / Istihaza ke usool lagoo kiye gaye hain.",
      haizUnderMinStatus: "Mukammal Istihaza (3 din / 72 ghante se kam)",
      haizUnderMinExp: (lbl) =>
        `Khoon sirf ${lbl} aaya hai. Hanafi fiqh mein Haiz ki kam az kam muddat 3 din aur 3 raatein (72 ghante) hai, is liye yeh Istihaza shumar hoga. Namaz aur roza ada karna zaroori hai.`,
      haizCompleteStatus: "Mukammal Haiz",
      haizCompleteChangedExp: (lbl, h) =>
        `Khoon ${lbl} aaya jo 72 se 240 ghante ke darmiyan hai. Aapki pichli aadat ${h} din thi, lekin 10 din ke andar band hone ki wajah se ab yeh tamam Haiz shumar hoga aur aadat tabdeel ho gayi hai.`,
      haizCompleteExp: (lbl) =>
        `Khoon ${lbl} aaya jo Haiz ki sharai muddat (3 se 10 din / 72–240 ghante) ke andar hai. Lehaza yeh tamam Haiz ke din hain.`,
      haizSplitHabitStatus: "Haiz aur Istihaza (Aadat ke mutabiq)",
      haizSplitHabitExp: (lbl, h, i) =>
        `Khoon 10 din / 240 ghante se zyada (${lbl}) aaya hai. Aapki pichli aadat ke mutabiq shuru ke ${h} din Haiz aur baqi ${i} din Istihaza honge.`,
      haizSplitMubtadiaStatus: "Haiz aur Istihaza (Mubtadia)",
      haizSplitMubtadiaExp: (lbl, i) =>
        `Khoon 10 din / 240 ghante se zyada (${lbl}) aaya hai aur koi pichli aadat darj nahi hai. Pehle 10 din Haiz aur baqi ${i} din Istihaza honge.`,
      nifasCompleteStatus: "Mukammal Nifas",
      nifasCompleteExp: (lbl) =>
        `Khoon ${lbl} aaya jo 40 din / 960 ghante ke andar hai. Lehaza yeh tamam Nifas shumar hoga.`,
      nifasSplitHabitStatus: "Nifas aur Istihaza (Aadat ke mutabiq)",
      nifasSplitHabitExp: (lbl, h, i) =>
        `Khoon 40 din / 960 ghante se badh gaya hai (${lbl}). Aapki pichli aadat ke mutabiq ${h} din Nifas aur baqi ${i} din Istihaza shumar honge.`,
      nifasSplitMaxStatus: "Nifas aur Istihaza (40 din ke baad Istihaza)",
      nifasSplitMaxExp: (lbl, i) =>
        `Khoon 40 din / 960 ghante se badh gaya hai (${lbl}). Pehle 40 din Nifas aur us ke baad ke ${i} din Istihaza shumar honge.`,
      hoursUnit: "ghante",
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
    hijriOffset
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
    }
    if (hasPrevEnd) {
      prevEndDate = parseISODate(prevHaizEnd);
      if (!prevEndDate) return { error: T.messages.errInvalidPrevCycle };
    }
    if (prevStartDate && prevEndDate && prevEndDate < prevStartDate) {
      return { error: T.messages.errInvalidPrevCycle };
    }

    const tuhrParsed = parseStrictInt(tuhrHabit);
    const hasTuhrHabit = !tuhrParsed.empty;
    if (hasTuhrHabit && (!tuhrParsed.valid || tuhrParsed.value < 15)) {
      return { error: T.messages.errInvalidTuhrHabit };
    }

    const habitParsed = parseStrictInt(previousHabit);
    const hasHabit = !isFirstTime && !habitParsed.empty;
    if (hasHabit && (!habitParsed.valid || habitParsed.value < 3 || habitParsed.value > 10)) {
      return { error: T.messages.errInvalidHabit };
    }
    const habitDays = hasHabit ? habitParsed.value : null;

    const purityParsed = parseStrictInt(purityDays);
    let hasPurity = !purityParsed.empty;
    let purityVal = null;
    const explanations = [T.messages.haizReady];

    if (hasPurity) {
      if (!purityParsed.valid || purityParsed.value < 0) {
        return { error: T.messages.errInvalidPurity };
      }
      purityVal = purityParsed.value;
    } else if (prevEndDate) {
      const autoPurity = diffDaysInclusive(prevEndDate, start) - 2;
      if (autoPurity < 0) {
        return { error: T.messages.errPrevCycleOverlap };
      }
      hasPurity = true;
      purityVal = autoPurity;
      explanations.push(P.autoPurityNote(purityVal, formatDDMMYYYY(prevEndDate)));
    }

    const totalDays = diffDaysInclusive(start, end);
    const elapsedHours = timeCheck.elapsedHours;
    const durationLabel = timeCheck.hasTimes
      ? `${elapsedHours} ${P.hoursUnit} (${totalDays} ${P.daysUnit})`
      : `${totalDays} ${P.daysUnit}`;

    if (hasHabit) explanations.push(T.messages.habitConsidered);

    const baseFields = {
      type: "haiz",
      startDate: start,
      endDate: end,
      startISO: formatISO(start),
      endISO: formatISO(end),
      startTime: timeCheck.hasTimes ? timeCheck.startTimeObj.formatted : "",
      endTime: timeCheck.hasTimes ? timeCheck.endTimeObj.formatted : "",
      elapsedHours,
      startFormatted: formatDDMMYYYY(start),
      endFormatted: formatDDMMYYYY(end),
      startHijri: formatHijri(start, activeLang, off),
      endHijri: formatHijri(end, activeLang, off),
      totalDays,
      habitDays,
      purityVal,
      prevHaizStart: prevStartDate ? formatDDMMYYYY(prevStartDate) : "",
      prevHaizEnd: prevEndDate ? formatDDMMYYYY(prevEndDate) : "",
      tuhrHabit: hasTuhrHabit ? tuhrParsed.value : null,
      notes: typeof notes === "string" ? notes.trim() : ""
    };

    // Complex case 1: Tuhr-e-Fasid
    if (hasPurity && purityVal < 15) {
      explanations.push(P.tuhrFasidExp(purityVal));
      explanations.push(T.messages.furtherCheckNeeded);
      const qaza = computeQazaRoza(isRamadan, qazaOverride, 0, true, T);
      return Object.assign(baseFields, {
        haizDays: null,
        istihazaDays: null,
        isComplexCase: true,
        needsFurtherCheck: true,
        isRamadan: Boolean(isRamadan),
        qazaRoza: qaza.count,
        statusText: P.tuhrFasidStatus,
        explanations
      });
    }

    // Complex case 2: Istimrar
    const istimrarThreshold = (hasHabit ? habitDays : 10) + 15;
    if (totalDays > istimrarThreshold) {
      explanations.push(P.istimrarExp(totalDays));
      explanations.push(T.messages.furtherCheckNeeded);
      const qaza = computeQazaRoza(isRamadan, qazaOverride, 0, true, T);
      return Object.assign(baseFields, {
        haizDays: null,
        istihazaDays: null,
        isComplexCase: true,
        needsFurtherCheck: true,
        isRamadan: Boolean(isRamadan),
        qazaRoza: qaza.count,
        statusText: P.istimrarStatus,
        explanations
      });
    }

    if (!timeCheck.hasTimes && (totalDays === 3 || totalDays === 10 || totalDays === 11)) {
      explanations.push(P.boundaryHaiz(totalDays));
    }

    if (totalDays > 10 && prevStartDate && prevStartDate.getDate() !== start.getDate()) {
      explanations.push(P.shiftedCycleNote(prevStartDate.getDate(), start.getDate()));
    }

    const isUnderMin = timeCheck.hasTimes ? elapsedHours < 72 : totalDays < 3;
    const isWithinMax = timeCheck.hasTimes ? elapsedHours <= 240 : totalDays <= 10;

    let haizDays = 0;
    let istihazaDays = 0;
    let statusText = "";

    if (isUnderMin) {
      haizDays = 0;
      istihazaDays = totalDays;
      statusText = P.haizUnderMinStatus;
      explanations.push(P.haizUnderMinExp(durationLabel));
    } else if (isWithinMax) {
      haizDays = totalDays;
      istihazaDays = 0;
      statusText = P.haizCompleteStatus;
      if (hasHabit && habitDays !== totalDays) {
        explanations.push(P.haizCompleteChangedExp(durationLabel, habitDays));
      } else {
        explanations.push(P.haizCompleteExp(durationLabel));
      }
    } else if (hasHabit) {
      haizDays = habitDays;
      istihazaDays = Math.max(0, totalDays - habitDays);
      statusText = P.haizSplitHabitStatus;
      explanations.push(P.haizSplitHabitExp(durationLabel, habitDays, istihazaDays));
    } else {
      haizDays = 10;
      istihazaDays = Math.max(0, totalDays - 10);
      statusText = P.haizSplitMubtadiaStatus;
      explanations.push(P.haizSplitMubtadiaExp(durationLabel, istihazaDays));
    }

    const qaza = computeQazaRoza(isRamadan, qazaOverride, haizDays, false, T);
    if (qaza.error) return { error: qaza.error };

    return Object.assign(baseFields, {
      haizDays,
      istihazaDays,
      isComplexCase: false,
      needsFurtherCheck: false,
      isRamadan: Boolean(isRamadan),
      qazaRoza: qaza.count,
      statusText,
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
    hijriOffset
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
      return { error: T.messages.errInvalidNifasHabit };
    }
    const habitDays = hasHabit ? habitParsed.value : null;

    const totalDays = diffDaysInclusive(start, end);
    const elapsedHours = timeCheck.elapsedHours;
    const durationLabel = timeCheck.hasTimes
      ? `${elapsedHours} ${P.hoursUnit} (${totalDays} ${P.daysUnit})`
      : `${totalDays} ${P.daysUnit}`;

    const explanations = [T.messages.nifasReady];
    if (hasHabit) explanations.push(T.messages.habitConsidered);

    const baseFields = {
      type: "nifas",
      startDate: start,
      endDate: end,
      startISO: formatISO(start),
      endISO: formatISO(end),
      startTime: timeCheck.hasTimes ? timeCheck.startTimeObj.formatted : "",
      endTime: timeCheck.hasTimes ? timeCheck.endTimeObj.formatted : "",
      elapsedHours,
      startFormatted: formatDDMMYYYY(start),
      endFormatted: formatDDMMYYYY(end),
      startHijri: formatHijri(start, activeLang, off),
      endHijri: formatHijri(end, activeLang, off),
      totalDays,
      habitDays,
      purityVal: null,
      notes: typeof notes === "string" ? notes.trim() : ""
    };

    const istimrarThreshold = (hasHabit ? habitDays : 40) + 15;
    if (totalDays > istimrarThreshold) {
      explanations.push(P.istimrarExp(totalDays));
      explanations.push(T.messages.furtherCheckNeeded);
      const qaza = computeQazaRoza(isRamadan, qazaOverride, 0, true, T);
      return Object.assign(baseFields, {
        nifasDays: null,
        istihazaDays: null,
        isComplexCase: true,
        needsFurtherCheck: true,
        isRamadan: Boolean(isRamadan),
        qazaRoza: qaza.count,
        statusText: P.istimrarStatus,
        explanations
      });
    }

    if (!timeCheck.hasTimes && (totalDays === 40 || totalDays === 41)) {
      explanations.push(P.boundaryNifas(totalDays));
    }

    const isWithinMax = timeCheck.hasTimes ? elapsedHours <= 960 : totalDays <= 40;
    let nifasDays = 0;
    let istihazaDays = 0;
    let statusText = "";

    if (isWithinMax) {
      nifasDays = totalDays;
      istihazaDays = 0;
      statusText = P.nifasCompleteStatus;
      explanations.push(P.nifasCompleteExp(durationLabel));
    } else if (hasHabit) {
      nifasDays = habitDays;
      istihazaDays = Math.max(0, totalDays - habitDays);
      statusText = P.nifasSplitHabitStatus;
      explanations.push(P.nifasSplitHabitExp(durationLabel, habitDays, istihazaDays));
    } else {
      nifasDays = 40;
      istihazaDays = Math.max(0, totalDays - 40);
      statusText = P.nifasSplitMaxStatus;
      explanations.push(P.nifasSplitMaxExp(durationLabel, istihazaDays));
    }

    const qaza = computeQazaRoza(isRamadan, qazaOverride, nifasDays, false, T);
    if (qaza.error) return { error: qaza.error };

    return Object.assign(baseFields, {
      nifasDays,
      istihazaDays,
      isComplexCase: false,
      needsFurtherCheck: false,
      isRamadan: Boolean(isRamadan),
      qazaRoza: qaza.count,
      statusText,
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
    hijriOffset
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

      return {
        type: "isqaat",
        isqaatLimbStatus: "unsure",
        startDate: start,
        endDate: end,
        startISO: formatISO(start),
        endISO: formatISO(end),
        startTime: timeCheck.hasTimes ? timeCheck.startTimeObj.formatted : "",
        endTime: timeCheck.hasTimes ? timeCheck.endTimeObj.formatted : "",
        elapsedHours: timeCheck.elapsedHours,
        startFormatted: formatDDMMYYYY(start),
        endFormatted: formatDDMMYYYY(end),
        startHijri: formatHijri(start, activeLang, off),
        endHijri: formatHijri(end, activeLang, off),
        totalDays: diffDaysInclusive(start, end),
        haizDays: null,
        nifasDays: null,
        istihazaDays: null,
        habitDays: null,
        purityVal: null,
        isComplexCase: true,
        needsFurtherCheck: true,
        isRamadan: Boolean(isRamadan),
        qazaRoza: null,
        statusText: P.isqaatUnsureStatus,
        explanations: [T.messages.isqaatReady, P.isqaatUnsureExp, T.messages.furtherCheckNeeded],
        notes: typeof notes === "string" ? notes.trim() : ""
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
        hijriOffset: off
      });
      if (res.error) return res;
      res.type = "isqaat";
      res.isqaatLimbStatus = "formed";
      res.explanations.unshift(P.isqaatFormedNote);
      return res;
    }

    // limbStatus === "unformed" -> NOT Nifas, apply Haiz/Istihaza rules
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
      hijriOffset: off
    });
    if (res.error) return res;
    res.type = "isqaat";
    res.isqaatLimbStatus = "unformed";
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
    addDays,
    diffDaysInclusive,
    calculateHaiz,
    calculateNifas,
    calculateIsqaat
  };
})();
