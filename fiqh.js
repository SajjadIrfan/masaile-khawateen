// Hanafi Fiqh Calculation Logic (Haiz, Nifas, Istihaza)
// Supports English (en), Urdu (ur), and Roman Urdu (roman-urdu / roman).
// Uses strict Gregorian date validation (DD-MM-YYYY) and optional HH:MM time support.

window.FiqhCalculator = (function () {
  const MS_PER_HOUR = 60 * 60 * 1000;
  const MS_PER_DAY = 24 * MS_PER_HOUR;

  const I18N = {
    roman: {
      errMissingDates: "Baraye meherbani shuru aur khatam hone ki dono tareekhein darj karein.",
      errInvalidDate: "Darj ki gayi tareekh durust nahi hai. Sahi calendar tareekh chunein.",
      errEndBeforeStart: "Khatam hone ki tareekh (ya waqt) shuru hone se pehle nahi ho sakti.",
      errInvalidHabit: "Haiz ki pichli aadat 3 se 10 ke darmiyan poora number (integer) honi chahiye.",
      errHabitRequiredHaiz: "Khoon 10 din se zyada hai. Apni pichli aadat darj karein, ya agar yeh pehli baar hai to 'Pehli baar (Mubtadia)' select karein.",
      errInvalidNifasHabit: "Nifas ki pichli aadat 1 se 40 ke darmiyan poora number (integer) honi chahiye.",
      errHabitRequiredNifas: "Khoon 40 din se zyada hai. Pichli aadat darj karein, ya agar yeh pehli wiladat hai to 'Pehli baar' select karein.",
      errInvalidPurity: "Paaki ke din 0 ya us se zyada poora number (integer) hone chahiye.",
      haizReady: "Hanafi fiqh ke usoolon ke mutabiq hisaab tayyar hai.",
      nifasReady: "Hanafi fiqh ke Nifas ke usoolon ke mutabiq hisaab tayyar hai.",
      habitConsidered: "Aapki pichli aadat ko hisaab mein shamil kiya gaya hai.",
      furtherCheckNeeded: "Yeh masla aam hisaab se pechida hai — hatmi sharai hukm ke liye kisi mustanad Hanafi Mufti ya Aalima se ruju karein.",
      hijriApprox: "(taqreeban)",

      statusTuhrFasid: "Mufti / Aalima se Ruju Karein (15 din se kam paaki)",
      statusIstimrarHaiz: "Istimrar-e-Dam — Mufti / Aalima se Ruju Karein",
      statusIstimrarNifas: "Nifas ke baad Istimrar — Mufti / Aalima se Ruju Karein",
      statusFullIstihaza: "Mukammal Istihaza (3 din / 72 ghante se kam)",
      statusFullHaiz: "Mukammal Haiz",
      statusHabitSplit: "Haiz aur Istihaza (Aadat ke mutabiq)",
      statusMubtadiaSplit: "Haiz aur Istihaza (Mubtadia)",
      statusFullNifas: "Mukammal Nifas",
      statusNifasHabitSplit: "Nifas aur Istihaza (Aadat ke mutabiq)",
      statusNifasMubtadiaSplit: "Nifas aur Istihaza (40 din ke baad Istihaza)",

      expTuhrFasid: (p) =>
        `Aapne paaki ke din ${p} bataye hain, jo 15 din se kam hain (Tuhr-e-Fasid). Hanafi fiqh mein do Haiz ke darmiyan kam az kam 15 din paaki zaroori hai, is liye is khoon ko seedha Haiz ya Istihaza qaraar nahi diya ja sakta. Apni pichli tareekhon ke saath Mufti ya Aalima se ruju karein.`,
      expIstimrarHaiz: (total, limit) =>
        `Khoon lagatar ${total} din se aa raha hai, jo aapke ek cycle aur kam az kam 15 din paaki (${limit} din) ki hadd se badh gaya hai. Lagatar khoon (Istimrar) mein agle mahine ka Haiz aur Aadat-e-Tuhr ka hisaab lagta hai — poora baqi khoon Istihaza nahi hota.`,
      expIstimrarNifas: (total, limit) =>
        `Wiladat ke baad khoon lagatar ${total} din (${limit} din ki hadd se zyada) aa raha hai. Nifas ke baad 15 din paaki guzarne par agla Haiz shuru ho sakta hai, is liye sahih tafseel ke liye Mufti ya Aalima se ruju karein.`,
      expLessThan3: (total, hoursText) =>
        `Khoon sirf ${total} din${hoursText} aaya hai. Hanafi fiqh mein Haiz ki kam az kam muddat 3 din (72 ghante) hai, is liye yeh tamam din Istihaza shumar honge. Namaz aur roza ada karna zaroori hai.`,
      expHabitChanged: (total, habit) =>
        `Khoon ${total} din aaya jo 3 se 10 din ke darmiyan hai. Aapki pichli aadat ${habit} din thi, lekin 10 din ke andar band hone ki wajah se ab yeh tamam ${total} din Haiz shumar honge aur aapki aadat tabdeel ho gayi hai.`,
      expWithinHaiz: (total) =>
        `Khoon ${total} din aaya jo Haiz ki sharai muddat (3 se 10 din) ke andar hai. Lehaza yeh tamam ${total} din Haiz ke hain.`,
      expExceedHabit: (total, habit, istihaza) =>
        `Khoon 10 din se zyada (kul ${total} din) aaya hai. Agar khoon apni purani aadat ke zamane mein hi aaya ho to shuru ke ${habit} din Haiz aur baqi ${istihaza} din Istihaza honge. (Note: Agar aadat ke zamane/tareekh mein tabdeeli hui ho to Mufti se tasdeeq karein.)`,
      expExceedMubtadia: (total, istihaza) =>
        `Khoon 10 din se zyada (kul ${total} din) aaya hai aur aapne pehli baar (Mubtadia) select kiya hai. Hanafi fiqh ke mutabiq pehle 10 din Haiz aur baqi ${istihaza} din Istihaza shumar honge.`,
      expWithinNifas: (total) =>
        `Wiladat ke baad khoon ${total} din aaya jo 40 din ke andar hai. Lehaza yeh tamam ${total} din Nifas ke shumar honge.`,
      expNifasExceedHabit: (total, habit, istihaza) =>
        `Khoon 40 din se badh gaya hai (kul ${total} din). Aapki pichli aadat ke mutabiq pehle ${habit} din Nifas aur baqi ${istihaza} din Istihaza shumar honge.`,
      expNifasExceedMubtadia: (total, istihaza) =>
        `Khoon 40 din se badh gaya hai (kul ${total} din). Hanafi fiqh ke mutabiq pehle 40 din Nifas aur us ke baad ke ${istihaza} din Istihaza shumar honge.`,
      warnHaizHours:
        "Tanbeeh (Ghanton ka hisaab): Aapne sirf tareekhein darj ki hain, waqt (ghante) nahi. Hanafi fiqh mein 3 din se murad poore 72 ghante aur 10 din se murad poore 240 ghante hote hain — agar asal waqt 72 ghante se kam ya 240 ghante se kam/zyada ho to hukm badal sakta hai.",
      warnNifasHours:
        "Tanbeeh (Ghanton ka hisaab): Nifas ki zyada se zyada muddat poore 40 din (960 ghante) hai. Agar wiladat aur khoon band hone ke exact waqt ke hisaab se 960 ghante poore nahi hue ya badh gaye hon to hukm badal sakta hai."
    },

    en: {
      errMissingDates: "Please enter both start and end dates.",
      errInvalidDate: "The entered date is not a valid calendar date.",
      errEndBeforeStart: "End date (or time) cannot be earlier than start date (or time).",
      errInvalidHabit: "Previous Haiz habit must be a whole number between 3 and 10.",
      errHabitRequiredHaiz: "Bleeding exceeds 10 days. Please enter your previous habit, or select 'First time (Mubtadia)'.",
      errInvalidNifasHabit: "Previous Nifas habit must be a whole number between 1 and 40.",
      errHabitRequiredNifas: "Bleeding exceeds 40 days. Please enter your previous habit, or select 'First time'.",
      errInvalidPurity: "Purity (Tuhr) days must be a whole number (0 or greater).",
      haizReady: "Calculation prepared according to Hanafi Fiqh principles.",
      nifasReady: "Nifas calculation prepared according to Hanafi Fiqh principles.",
      habitConsidered: "Your previous habit has been factored into this calculation.",
      furtherCheckNeeded: "This is a complex case — please consult a qualified Hanafi Mufti or Alimah for a final ruling.",
      hijriApprox: "(approx.)",

      statusTuhrFasid: "Consult a Mufti / Alimah (Less than 15 days purity)",
      statusIstimrarHaiz: "Continuous Bleeding (Istimrar) — Consult a Mufti / Alimah",
      statusIstimrarNifas: "Extended Post-Nifas Bleeding — Consult a Mufti / Alimah",
      statusFullIstihaza: "Complete Istihaza (Less than 3 days / 72 hours)",
      statusFullHaiz: "Complete Haiz",
      statusHabitSplit: "Haiz & Istihaza (Based on previous habit)",
      statusMubtadiaSplit: "Haiz & Istihaza (First-time / Mubtadia)",
      statusFullNifas: "Complete Nifas",
      statusNifasHabitSplit: "Nifas & Istihaza (Based on previous habit)",
      statusNifasMubtadiaSplit: "Nifas & Istihaza (Istihaza after 40 days)",

      expTuhrFasid: (p) =>
        `You entered ${p} days of purity, which is less than 15 days (Tuhr-e-Fasid). In Hanafi Fiqh, a minimum of 15 days of purity is required between two Haiz cycles, so this bleeding cannot be automatically classified. Please consult a Mufti or Alimah with your previous cycle dates.`,
      expIstimrarHaiz: (total, limit) =>
        `Bleeding has lasted ${total} continuous days, exceeding one cycle plus the minimum 15-day purity period (${limit} days). Continuous bleeding (Istimrar) overlaps into the next cycle and requires your purity habit (Aadat-e-Tuhr) — the entire remainder is not Istihaza.`,
      expIstimrarNifas: (total, limit) =>
        `Post-childbirth bleeding has lasted ${total} days (beyond ${limit} days). After 15 days of purity following Nifas, a new Haiz cycle may begin. Please consult a Mufti or Alimah for an exact breakdown.`,
      expLessThan3: (total, hoursText) =>
        `Bleeding lasted only ${total} day(s)${hoursText}. The minimum duration of Haiz in Hanafi Fiqh is 3 days (72 hours), so all of these days are Istihaza. Salah and fasting remain obligatory.`,
      expHabitChanged: (total, habit) =>
        `Bleeding lasted ${total} days, which falls within 3 to 10 days. Although your previous habit was ${habit} days, stopping within 10 days makes all ${total} days Haiz and updates your habit.`,
      expWithinHaiz: (total) =>
        `Bleeding lasted ${total} days, which falls within the legal Haiz range (3 to 10 days). Therefore, all ${total} days count as Haiz.`,
      expExceedHabit: (total, habit, istihaza) =>
        `Bleeding exceeded 10 days (${total} days total). Assuming it fell within your usual cycle dates, the first ${habit} days are Haiz and the remaining ${istihaza} days are Istihaza. (Note: If the timing/dates of your cycle shifted, verify with a scholar.)`,
      expExceedMubtadia: (total, istihaza) =>
        `Bleeding exceeded 10 days (${total} days total) and 'First time (Mubtadia)' is selected. In Hanafi Fiqh, the first 10 days count as Haiz and the remaining ${istihaza} days as Istihaza.`,
      expWithinNifas: (total) =>
        `Post-childbirth bleeding lasted ${total} days, which is within the 40-day limit. All ${total} days count as Nifas.`,
      expNifasExceedHabit: (total, habit, istihaza) =>
        `Bleeding exceeded 40 days (${total} days total). Based on your previous habit, the first ${habit} days are Nifas and the remaining ${istihaza} days are Istihaza.`,
      expNifasExceedMubtadia: (total, istihaza) =>
        `Bleeding exceeded 40 days (${total} days total). In Hanafi Fiqh, the first 40 days are Nifas and the remaining ${istihaza} days are Istihaza.`,
      warnHaizHours:
        "Boundary Notice (Hours): Only dates were entered without exact times. In Hanafi Fiqh, 3 days means a full 72 hours and 10 days means 240 hours — if actual hours fall below 72h or cross/stay under 240h, the ruling may change.",
      warnNifasHours:
        "Boundary Notice (Hours): Maximum Nifas is exactly 40 full days (960 hours). Verify exact birth and bleeding-stop times if you are right at the 40-day mark."
    },

    ur: {
      errMissingDates: "براہِ کرم شروع اور ختم ہونے کی دونوں تاریخیں درج کریں۔",
      errInvalidDate: "درج کی گئی تاریخ درست نہیں ہے۔ صحیح کیلنڈر تاریخ منتخب کریں۔",
      errEndBeforeStart: "ختم ہونے کی تاریخ (یا وقت) شروع ہونے سے پہلے نہیں ہو سکتی۔",
      errInvalidHabit: "حیض کی پچھلی عادت 3 سے 10 کے درمیان مکمل عدد ہونی چاہیے۔",
      errHabitRequiredHaiz: "خون 10 دن سے زیادہ آیا ہے۔ اپنی پچھلی عادت درج کریں، یا اگر یہ پہلی بار ہے تو 'پہلی بار (مبتداءہ)' منتخب کریں۔",
      errInvalidNifasHabit: "نفاس کی پچھلی عادت 1 سے 40 کے درمیان مکمل عدد ہونی چاہیے۔",
      errHabitRequiredNifas: "خون 40 دن سے زیادہ آیا ہے۔ پچھلی عادت درج کریں، یا اگر یہ پہلی ولادت ہے تو 'پہلی بار' منتخب کریں۔",
      errInvalidPurity: "پاکی کے دن 0 یا اس سے زیادہ مکمل عدد ہونے چاہئیں۔",
      haizReady: "حنفی فقہ کے اصولوں کے مطابق حساب تیار ہے۔",
      nifasReady: "حنفی فقہ کے نفاس کے اصولوں کے مطابق حساب تیار ہے۔",
      habitConsidered: "آپ کی پچھلی عادت کو حساب میں شامل کیا گیا ہے۔",
      furtherCheckNeeded: "یہ مسئلہ عام حساب سے پیچیدہ ہے — حتمی شرعی حکم کے لیے کسی مستند حنفی مفتی یا عالمہ سے رجوع کریں۔",
      hijriApprox: "(تقریباً)",

      statusTuhrFasid: "مفتی / عالمہ سے رجوع کریں (15 دن سے کم پاکی)",
      statusIstimrarHaiz: "استمرارِ دم — مفتی / عالمہ سے رجوع کریں",
      statusIstimrarNifas: "نفاس کے بعد استمرار — مفتی / عالمہ سے رجوع کریں",
      statusFullIstihaza: "مکمل استحاضہ (3 دن / 72 گھنٹے سے کم)",
      statusFullHaiz: "مکمل حیض",
      statusHabitSplit: "حیض اور استحاضہ (عادت کے مطابق)",
      statusMubtadiaSplit: "حیض اور استحاضہ (مبتداءہ)",
      statusFullNifas: "مکمل نفاس",
      statusNifasHabitSplit: "نفاس اور استحاضہ (عادت کے مطابق)",
      statusNifasMubtadiaSplit: "نفاس اور استحاضہ (40 دن کے بعد استحاضہ)",

      expTuhrFasid: (p) =>
        `آپ نے پاکی کے دن ${p} بتائے ہیں، جو 15 دن سے کم ہیں (طہرِ فاسد)۔ حنفی فقہ میں دو حیض کے درمیان کم از کم 15 دن پاکی ضروری ہے، اس لیے اس خون کو خودکار طریقے سے حیض یا استحاضہ قرار نہیں دیا جا سکتا۔ پچھلی تاریخوں کے ساتھ مفتی یا عالمہ سے رجوع کریں۔`,
      expIstimrarHaiz: (total, limit) =>
        `خون مسلسل ${total} دن سے آ رہا ہے، جو ایک مدت اور کم از کم 15 دن پاکی (${limit} دن) کی حد سے بڑھ گیا ہے۔ مسلسل خون (استمرار) میں اگلے مہینے کا حیض اور عادتِ طہر کا حساب لگتا ہے — باقی پورا خون استحاضہ نہیں ہوتا۔`,
      expIstimrarNifas: (total, limit) =>
        `ولادت کے بعد خون مسلسل ${total} دن (${limit} دن کی حد سے زیادہ) آ رہا ہے۔ نفاس کے بعد 15 دن پاکی گزرنے پر نیا حیض شروع ہو سکتا ہے، اس لیے صحیح تفصیل کے لیے مفتی یا عالمہ سے رجوع کریں۔`,
      expLessThan3: (total, hoursText) =>
        `خون صرف ${total} دن${hoursText} آیا ہے۔ حنفی فقہ میں حیض کی کم از کم مدت 3 دن (72 گھنٹے) ہے، اس لیے یہ تمام دن استحاضہ شمار ہوں گے۔ نماز اور روزہ ادا کرنا ضروری ہے۔`,
      expHabitChanged: (total, habit) =>
        `خون ${total} دن آیا جو 3 سے 10 دن کے درمیان ہے۔ آپ کی پچھلی عادت ${habit} دن تھی، لیکن 10 دن کے اندر بند ہونے کی وجہ سے اب یہ تمام ${total} دن حیض شمار ہوں گے اور آپ کی عادت تبدیل ہو گئی ہے۔`,
      expWithinHaiz: (total) =>
        `خون ${total} دن آیا جو حیض کی شرعی مدت (3 سے 10 دن) کے اندر ہے۔ لہٰذا یہ تمام ${total} دن حیض کے ہیں۔`,
      expExceedHabit: (total, habit, istihaza) =>
        `خون 10 دن سے زیادہ (کل ${total} دن) آیا ہے۔ اگر خون پچھلی عادت کے زمانے میں آیا ہو تو شروع کے ${habit} دن حیض اور باقی ${istihaza} دن استحاضہ ہوں گے۔ (نوٹ: اگر عادت کی تاریخیں بدل گئی ہوں تو مفتی سے تصدیق کریں۔)`,
      expExceedMubtadia: (total, istihaza) =>
        `خون 10 دن سے زیادہ (کل ${total} دن) آیا ہے اور آپ نے پہلی بار (مبتداءہ) منتخب کیا ہے۔ حنفی فقہ کے مطابق پہلے 10 دن حیض اور باقی ${istihaza} دن استحاضہ شمار ہوں گے۔`,
      expWithinNifas: (total) =>
        `ولادت کے بعد خون ${total} دن آیا جو 40 دن کے اندر ہے۔ لہٰذا یہ تمام ${total} دن نفاس کے شمار ہوں گے۔`,
      expNifasExceedHabit: (total, habit, istihaza) =>
        `خون 40 دن سے بڑھ گیا ہے (کل ${total} دن)۔ آپ کی پچھلی عادت کے مطابق پہلے ${habit} دن نفاس اور باقی ${istihaza} دن استحاضہ شمار ہوں گے۔`,
      expNifasExceedMubtadia: (total, istihaza) =>
        `خون 40 دن سے بڑھ گیا ہے (کل ${total} دن)۔ حنفی فقہ کے مطابق پہلے 40 دن نفاس اور اس کے بعد کے ${istihaza} دن استحاضہ شمار ہوں گے۔`,
      warnHaizHours:
        "تنبیہ (گھنٹوں کا حساب): آپ نے صرف تاریخیں درج کی ہیں، وقت (گھنٹے) نہیں۔ حنفی فقہ میں 3 دن سے مراد پورے 72 گھنٹے اور 10 دن سے مراد پورے 240 گھنٹے ہوتے ہیں — اصل وقت کم یا زیادہ ہونے سے حکم بدل سکتا ہے۔",
      warnNifasHours:
        "تنبیہ (گھنٹوں کا حساب): نفاس کی زیادہ سے زیادہ مدت پورے 40 دن (960 گھنٹے) ہے۔ اگر ولادت اور خون بند ہونے کے اصل وقت کے مطابق 960 گھنٹے پورے نہ ہوں یا بڑھ جائیں تو حکم بدل سکتا ہے۔"
    }
  };

  function normalizeLang(raw) {
    if (!raw) return null;
    const s = String(raw).toLowerCase().trim();
    if (s === "en" || s === "english" || s.startsWith("en-")) return "en";
    if (s === "ur" || s === "urdu" || s === "ur-pk" || s === "ur-in") return "ur";
    if (s === "roman" || s === "roman-urdu" || s === "roman_urdu" || s === "ur-latn" || s === "ru") return "roman";
    return null;
  }

  function getCurrentLang(explicitLang) {
    const direct = normalizeLang(explicitLang);
    if (direct) return direct;

    try {
      const saved = localStorage.getItem("hanafi_calc_settings_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        const norm = normalizeLang(parsed && parsed.language);
        if (norm) return norm;
      }
    } catch (e) {}

    if (typeof document !== "undefined" && document.documentElement) {
      const htmlLang = normalizeLang(document.documentElement.getAttribute("lang"));
      if (htmlLang) return htmlLang;
    }
    return "roman";
  }

  function parseISODate(isoStr) {
    if (typeof isoStr !== "string") return null;
    const trimmed = isoStr.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;

    const parts = trimmed.split("-");
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);

    const d = new Date(year, month, day);
    if (
      isNaN(d.getTime()) ||
      d.getFullYear() !== year ||
      d.getMonth() !== month ||
      d.getDate() !== day
    ) {
      return null;
    }
    return d;
  }

  function parseTimeHM(timeStr) {
    if (typeof timeStr !== "string") return null;
    const trimmed = timeStr.trim();
    if (!trimmed) return null;
    const m = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
    if (!m) return null;
    const hh = parseInt(m[1], 10);
    const mm = parseInt(m[2], 10);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
    return { hh, mm };
  }

  function parseOptionalNonNegInt(val) {
    if (val === null || val === undefined) {
      return { provided: false, value: null, invalid: false };
    }
    const trimmed = String(val).trim();
    if (trimmed === "") {
      return { provided: false, value: null, invalid: false };
    }
    if (!/^\d+$/.test(trimmed)) {
      return { provided: true, value: NaN, invalid: true };
    }
    return { provided: true, value: parseInt(trimmed, 10), invalid: false };
  }

  function formatDDMMYYYY(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return "";
    const dd = String(date.getDate()).padStart(2, "0");
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const yyyy = date.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  function addDays(date, days) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + days);
    return d;
  }

  function formatHijri(date, lang, offsetDays = 0) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return "";
    const activeLang = getCurrentLang(lang);
    const L = I18N[activeLang] || I18N.roman;
    const adjusted = offsetDays ? addDays(date, offsetDays) : date;
    const locale = activeLang === "ur"
      ? "ur-IN-u-ca-islamic-umalqura"
      : "en-GB-u-ca-islamic-umalqura";

    try {
      const formatter = new Intl.DateTimeFormat(locale, {
        day: "2-digit",
        month: "long",
        year: "numeric"
      });
      return `${formatter.format(adjusted)} ${L.hijriApprox}`;
    } catch (e) {
      return "";
    }
  }

  function diffDaysInclusive(startDate, endDate) {
    const utcStart = Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    const utcEnd = Date.UTC(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
    return Math.floor((utcEnd - utcStart) / MS_PER_DAY) + 1;
  }

  function computeDuration(start, end, startTime, endTime) {
    const st = parseTimeHM(startTime);
    const et = parseTimeHM(endTime);
    if (st && et) {
      const startDT = new Date(start.getFullYear(), start.getMonth(), start.getDate(), st.hh, st.mm);
      const endDT = new Date(end.getFullYear(), end.getMonth(), end.getDate(), et.hh, et.mm);
      const diffMs = endDT.getTime() - startDT.getTime();
      if (diffMs < 0) {
        return { invalidOrder: true };
      }
      const totalHours = diffMs / MS_PER_HOUR;
      const totalDays = Math.max(1, Math.round((totalHours / 24) * 10) / 10);
      return { hasExactTime: true, totalHours, totalDays };
    }

    if (end < start) {
      return { invalidOrder: true };
    }
    return {
      hasExactTime: false,
      totalHours: null,
      totalDays: diffDaysInclusive(start, end)
    };
  }

  function calculateHaiz({
    startStr,
    endStr,
    startTime,
    endTime,
    previousHabit,
    purityDays,
    isFirstTime,
    notes,
    lang,
    hijriOffset = 0
  }) {
    const activeLang = getCurrentLang(lang);
    const L = I18N[activeLang] || I18N.roman;

    if (!startStr || !String(startStr).trim() || !endStr || !String(endStr).trim()) {
      return { error: L.errMissingDates };
    }

    const start = parseISODate(startStr);
    const end = parseISODate(endStr);
    if (!start || !end) {
      return { error: L.errInvalidDate };
    }

    const duration = computeDuration(start, end, startTime, endTime);
    if (duration.invalidOrder) {
      return { error: L.errEndBeforeStart };
    }

    const parsedHabit = isFirstTime
      ? { provided: false, value: null, invalid: false }
      : parseOptionalNonNegInt(previousHabit);

    if (parsedHabit.invalid || (parsedHabit.provided && (parsedHabit.value < 3 || parsedHabit.value > 10))) {
      return { error: L.errInvalidHabit };
    }

    const parsedPurity = parseOptionalNonNegInt(purityDays);
    if (parsedPurity.invalid) {
      return { error: L.errInvalidPurity };
    }

    const hasHabit = parsedHabit.provided;
    const habitDays = parsedHabit.value;
    const hasPurity = parsedPurity.provided;
    const purityVal = parsedPurity.value;

    const totalDays = duration.totalDays;
    const isUnderMin = duration.hasExactTime ? duration.totalHours < 72 : totalDays < 3;
    const isWithinMax = duration.hasExactTime ? duration.totalHours <= 240 : totalDays <= 10;

    if (!isWithinMax && !isFirstTime && !hasHabit) {
      return { error: L.errHabitRequiredHaiz };
    }

    let haizDays = 0;
    let istihazaDays = 0;
    let statusText = "";
    const explanations = [L.haizReady];
    let needsFurtherCheck = false;
    let isComplexCase = false;

    if (hasHabit) {
      explanations.push(L.habitConsidered);
    }

    // Complex Case 1: Tuhr-e-Fasid (< 15 days purity)
    if (hasPurity && purityVal < 15) {
      needsFurtherCheck = true;
      isComplexCase = true;
      statusText = L.statusTuhrFasid;
      explanations.push(L.expTuhrFasid(purityVal));
      explanations.push(L.furtherCheckNeeded);

      return {
        type: "haiz",
        startDate: start,
        endDate: end,
        startFormatted: formatDDMMYYYY(start),
        endFormatted: formatDDMMYYYY(end),
        startHijri: formatHijri(start, activeLang, hijriOffset),
        endHijri: formatHijri(end, activeLang, hijriOffset),
        totalDays,
        totalHours: duration.totalHours,
        haizDays: 0,
        istihazaDays: 0,
        statusText,
        explanations,
        needsFurtherCheck,
        isComplexCase,
        notes: notes || ""
      };
    }

    // Complex Case 2: Istimrar (Continuous bleeding crossing into next cycle)
    const istimrarThreshold = (hasHabit ? habitDays : 10) + 15;
    if (!isWithinMax && totalDays > istimrarThreshold) {
      needsFurtherCheck = true;
      isComplexCase = true;
      statusText = L.statusIstimrarHaiz;
      explanations.push(L.expIstimrarHaiz(totalDays, istimrarThreshold));
      explanations.push(L.furtherCheckNeeded);

      return {
        type: "haiz",
        startDate: start,
        endDate: end,
        startFormatted: formatDDMMYYYY(start),
        endFormatted: formatDDMMYYYY(end),
        startHijri: formatHijri(start, activeLang, hijriOffset),
        endHijri: formatHijri(end, activeLang, hijriOffset),
        totalDays,
        totalHours: duration.totalHours,
        haizDays: 0,
        istihazaDays: 0,
        statusText,
        explanations,
        needsFurtherCheck,
        isComplexCase,
        notes: notes || ""
      };
    }

    const hoursText = duration.hasExactTime
      ? ` (${Math.round(duration.totalHours * 10) / 10}h)`
      : "";

    if (isUnderMin) {
      haizDays = 0;
      istihazaDays = totalDays;
      statusText = L.statusFullIstihaza;
      explanations.push(L.expLessThan3(totalDays, hoursText));
    } else if (isWithinMax) {
      haizDays = totalDays;
      istihazaDays = 0;
      statusText = L.statusFullHaiz;
      if (hasHabit && habitDays !== totalDays) {
        explanations.push(L.expHabitChanged(totalDays, habitDays));
      } else {
        explanations.push(L.expWithinHaiz(totalDays));
      }
    } else if (hasHabit) {
      haizDays = habitDays;
      istihazaDays = Math.round((totalDays - habitDays) * 10) / 10;
      statusText = L.statusHabitSplit;
      explanations.push(L.expExceedHabit(totalDays, habitDays, istihazaDays));
    } else {
      haizDays = 10;
      istihazaDays = Math.round((totalDays - 10) * 10) / 10;
      statusText = L.statusMubtadiaSplit;
      explanations.push(L.expExceedMubtadia(totalDays, istihazaDays));
    }

    if (!duration.hasExactTime && (totalDays === 3 || totalDays === 10 || totalDays === 11)) {
      explanations.push(L.warnHaizHours);
    }

    return {
      type: "haiz",
      startDate: start,
      endDate: end,
      startFormatted: formatDDMMYYYY(start),
      endFormatted: formatDDMMYYYY(end),
      startHijri: formatHijri(start, activeLang, hijriOffset),
      endHijri: formatHijri(end, activeLang, hijriOffset),
      totalDays,
      totalHours: duration.totalHours,
      haizDays,
      istihazaDays,
      statusText,
      explanations,
      needsFurtherCheck,
      isComplexCase,
      notes: notes || ""
    };
  }

  function calculateNifas({
    startStr,
    endStr,
    startTime,
    endTime,
    previousHabit,
    isFirstTime,
    notes,
    lang,
    hijriOffset = 0
  }) {
    const activeLang = getCurrentLang(lang);
    const L = I18N[activeLang] || I18N.roman;

    if (!startStr || !String(startStr).trim() || !endStr || !String(endStr).trim()) {
      return { error: L.errMissingDates };
    }

    const start = parseISODate(startStr);
    const end = parseISODate(endStr);
    if (!start || !end) {
      return { error: L.errInvalidDate };
    }

    const duration = computeDuration(start, end, startTime, endTime);
    if (duration.invalidOrder) {
      return { error: L.errEndBeforeStart };
    }

    const parsedHabit = isFirstTime
      ? { provided: false, value: null, invalid: false }
      : parseOptionalNonNegInt(previousHabit);

    if (parsedHabit.invalid || (parsedHabit.provided && (parsedHabit.value < 1 || parsedHabit.value > 40))) {
      return { error: L.errInvalidNifasHabit };
    }

    const hasHabit = parsedHabit.provided;
    const habitDays = parsedHabit.value;
    const totalDays = duration.totalDays;
    const isWithinMax = duration.hasExactTime ? duration.totalHours <= 960 : totalDays <= 40;

    if (!isWithinMax && !isFirstTime && !hasHabit) {
      return { error: L.errHabitRequiredNifas };
    }

    let nifasDays = 0;
    let istihazaDays = 0;
    let statusText = "";
    const explanations = [L.nifasReady];
    let needsFurtherCheck = false;
    let isComplexCase = false;

    if (hasHabit) {
      explanations.push(L.habitConsidered);
    }

    const istimrarThreshold = (hasHabit ? habitDays : 40) + 15;
    if (!isWithinMax && totalDays > istimrarThreshold) {
      needsFurtherCheck = true;
      isComplexCase = true;
      statusText = L.statusIstimrarNifas;
      explanations.push(L.expIstimrarNifas(totalDays, istimrarThreshold));
      explanations.push(L.furtherCheckNeeded);

      return {
        type: "nifas",
        startDate: start,
        endDate: end,
        startFormatted: formatDDMMYYYY(start),
        endFormatted: formatDDMMYYYY(end),
        startHijri: formatHijri(start, activeLang, hijriOffset),
        endHijri: formatHijri(end, activeLang, hijriOffset),
        totalDays,
        totalHours: duration.totalHours,
        nifasDays: 0,
        istihazaDays: 0,
        statusText,
        explanations,
        needsFurtherCheck,
        isComplexCase,
        notes: notes || ""
      };
    }

    if (isWithinMax) {
      nifasDays = totalDays;
      istihazaDays = 0;
      statusText = L.statusFullNifas;
      explanations.push(L.expWithinNifas(totalDays));
    } else if (hasHabit) {
      nifasDays = habitDays;
      istihazaDays = Math.round((totalDays - habitDays) * 10) / 10;
      statusText = L.statusNifasHabitSplit;
      explanations.push(L.expNifasExceedHabit(totalDays, habitDays, istihazaDays));
    } else {
      nifasDays = 40;
      istihazaDays = Math.round((totalDays - 40) * 10) / 10;
      statusText = L.statusNifasMubtadiaSplit;
      explanations.push(L.expNifasExceedMubtadia(totalDays, istihazaDays));
    }

    if (!duration.hasExactTime && (totalDays === 40 || totalDays === 41)) {
      explanations.push(L.warnNifasHours);
    }

    return {
      type: "nifas",
      startDate: start,
      endDate: end,
      startFormatted: formatDDMMYYYY(start),
      endFormatted: formatDDMMYYYY(end),
      startHijri: formatHijri(start, activeLang, hijriOffset),
      endHijri: formatHijri(end, activeLang, hijriOffset),
      totalDays,
      totalHours: duration.totalHours,
      nifasDays,
      istihazaDays,
      statusText,
      explanations,
      needsFurtherCheck,
      isComplexCase,
      notes: notes || ""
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
