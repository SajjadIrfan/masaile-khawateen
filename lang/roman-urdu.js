// Complete & Consistent Roman Urdu Language System
// Primary Language: Roman Urdu (No Urdu script, No Hindi/Devanagari script)

window.ROMAN_URDU = {
  app: {
    title: "Hanafi Haiz & Istihaza Calculator",
    subtitle: "Khawateen ke sharai masail ka aasaan aur mustanad hisaab",
    referenceLabel: "Mustanad Kitab (PDF):",
    referenceTitle: "Haddiya-e-Khawateen (Shaykh Muhammad Usman)",
    referenceUrl: "https://ia800508.us.archive.org/0/items/HaddiyaEKhawateenByShaykhMuhammadUsman/HaddiyaEKhawateenByShaykhMuhammadUsman.pdf"
  },
  nav: {
    home: "Shuruat",
    haiz: "Haiz Calculator",
    nifas: "Nifas Calculator",
    istihaza: "Istihaza",
    masail: "Hanafi Masail",
    calendar: "Tareekhon Ka Calendar",
    history: "Pichla Record",
    bookmarks: "Bookmarks (Tareekhein)",
    settings: "Settings",
    help: "Madad",
    askAi: "Ask AI (Masla Poochein)"
  },
  home: {
    welcomeTitle: "Khush Aamdeed",
    welcomeDesc: "Yeh application Hanafi fiqh ke mutabiq Haiz, Nifas aur Istihaza ke dino ka hisaab lagane ke liye banayi gayi hai. Tamam maloomat aasaan Roman Urdu mein di gayi hain.",
    quickStart: "Fori Hisaab Shuru Karein",
    haizCardDesc: "Mahwari (Haiz) ke shuru aur band hone ki tareekh se sharai hisaab karein.",
    nifasCardDesc: "Wiladat (bachay ki paidaish) ke baad aane wale khoon ka hisaab karein.",
    istihazaCardDesc: "Bimari ke khoon (Istihaza) aur namaz/roze ke ahkam samjhein.",
    importantNoteTitle: "Zaroori Hidayat",
    importantNoteText: "Yeh calculator aam Hanafi usoolon par mabni hai. Agar aapka masla pechida ho to kisi mustanad Mufti ya Aalim-e-Deen se zaroor rujoo karein."
  },
  form: {
    startDate: "Khoon Shuru Hone Ki Tareekh",
    endDate: "Khoon Band Hone Ki Tareekh",
    previousHabit: "Pichli Aadat",
    previousHabitPlaceholder: "Maslan: 5 din (khali chhorein agar pehli baar hai)",
    purityDays: "Paaki Ke Din",
    purityDaysPlaceholder: "Pichle khoon ke baad paaki ke din (maslan: 20)",
    bleedingHistory: "Khoon Ki Pichli Tafseel",
    bleedingHistoryPlaceholder: "Agar koi khaas baat ya pichla record ho to yahan likhein...",
    isFirstTime: "Kya yeh pehli baar hai? (Mubtadia)",
    calculate: "Hisaab Karein",
    reset: "Saaf Karein",
    dateFormatHint: "Format: DD-MM-YYYY (Gregorian tareekh hisaab ke liye istemal hoti hai)",
    hijriPreview: "Hijri Tareekh:"
  },
  nifasForm: {
    deliveryDate: "Wiladat (Paidaish) Ki Tareekh",
    endDate: "Khoon Band Hone Ki Tareekh",
    previousHabit: "Pichli Aadat (Nifas ke din)",
    previousHabitPlaceholder: "Maslan: 30 din (khali chhorein agar pehli baar hai)",
    calculate: "Hisaab Karein",
    reset: "Saaf Karein"
  },
  result: {
    title: "Natija",
    explanation: "Sharai Wazahat",
    haizDays: "Haiz Ke Din",
    nifasDays: "Nifas Ke Din",
    istihazaDays: "Istihaza Ke Din",
    totalDays: "Kul Din",
    status: "Sharai Haisiyat",
    saveToHistory: "Record Mein Mehfooz Karein",
    savedToast: "Record kamyabi se mehfooz kar liya gaya hai."
  },
  messages: {
    haizReady: "Apka Haiz Calculator ka natija tayyar hai.",
    nifasReady: "Apka Nifas Calculator ka natija tayyar hai.",
    habitConsidered: "Is hisaab mein aapki pichli aadat ko madde nazar rakha gaya hai.",
    furtherCheckNeeded: "Aapke diye gaye data ki bunyaad par mazeed sharai jaanch zaroori hai.",
    errMissingDates: "Baraye meherbani shuru aur band hone ki dono tareekhein darj karein.",
    errEndBeforeStart: "Khoon band hone ki tareekh shuru hone ki tareekh se pehle nahi ho sakti.",
    errInvalidHabit: "Pichli Aadat 3 se 10 din ke darmiyan honi chahiye (Haiz ke liye).",
    errInvalidNifasHabit: "Nifas ki pichli aadat 1 se 40 din ke darmiyan honi chahiye.",
    errInvalidPurity: "Paaki ke din 0 ya us se zyada hone chahiye.",
    historyCleared: "Pichla record saaf kar diya gaya hai.",
    settingsSaved: "Settings mehfooz kar li gayi hain."
  },
  istihaza: {
    title: "Istihaza (Bimari Ka Khoon)",
    intro: "Jab khoon Haiz ki kam az kam muddat (3 din) se kam aaye, ya Haiz ki zyada se zyada muddat (10 din) se badh jaye, ya Nifas ki muddat (40 din) se zyada ho jaye, to jo din Haiz ya Nifas mein shumar nahi hote unhein Istihaza kehte hain.",
    rulesTitle: "Istihaza Ke Aham Ahkam",
    rules: [
      "Istihaza mein namaz aur roza maaf nahi hota; har namaz ke waqt naya wuzu karke namaz ada karni hoti hai.",
      "Is dauran Quran Pak ki tilawat aur Masjid mein dakhila jaiz hai (wuzu ke baad).",
      "Agar khoon har waqt behta rahe (Mazoor ki halat), to ek wuzu se us waqt ki farz aur nafal namazein padhi ja sakti hain jab tak waqt khatam na ho."
    ]
  },
  masail: {
    title: "Hanafi Masail",
    intro: "Hanafi fiqh ke mutabiq Haiz, Nifas aur Istihaza ke bunyadi usool:",
    items: [
      {
        q: "Haiz ki kam az kam aur zyada se zyada muddat kitni hai?",
        a: "Haiz ki kam az kam muddat 3 din aur 3 raatein (72 ghante) hai, aur zyada se zyada muddat 10 din aur 10 raatein (240 ghante) hai."
      },
      {
        q: "Do Haiz ke darmiyan paaki (Tuhr) ki muddat kitni honi chahiye?",
        a: "Do Haiz ke darmiyan kam az kam 15 din paaki hona zaroori hai. Agar 15 din se pehle dobara khoon aa jaye to sharai jaanch zaroori hoti hai."
      },
      {
        q: "Nifas ki muddat kitni hai?",
        a: "Nifas ki kam az kam koi muddat nahi, aur zyada se zyada muddat 40 din hai. 40 din ke baad aane wala khoon Istihaza hota hai (agar aadat is se kam na ho)."
      },
      {
        q: "Aadat (Pichli Aadat) badalne ka kya usool hai?",
        a: "Agar khoon 10 din ke andar hi band ho jaye (maslan pehle 5 din aata tha aur ab 7 din aaya), to ab 7 din Haiz shumar honge aur aadat badal jayegi. Lekin agar 10 din se badh jaye to pichli aadat ke mutabiq Haiz hoga aur baqi Istihaza."
      }
    ]
  },
  calendar: {
    title: "Tareekhon Ka Calendar",
    desc: "Apni aakhri calculation ke mutabiq Haiz, Istihaza aur Paaki ke dino ko calendar par dekhein.",
    legendHaiz: "Haiz",
    legendNifas: "Nifas",
    legendIstihaza: "Istihaza",
    legendPurity: "Paaki (Tuhr)",
    noData: "Abhi koi hisaab nahi kiya gaya. Pehle Haiz ya Nifas Calculator se hisaab karein."
  },
  history: {
    title: "Pichla Record",
    clearAll: "Tamam Record Saaf Karein",
    empty: "Abhi tak koi record mehfooz nahi kiya gaya.",
    typeHaiz: "Haiz",
    typeNifas: "Nifas",
    dateRange: "Tareekh",
    daysSummary: "Tafseel"
  },
  settings: {
    title: "Settings",
    showHijri: "Hijri Tareekh Bhi Dikhayein",
    showHijriDesc: "Gregorian (DD-MM-YYYY) tareekh ke saath Hijri tareekh bhi nazar aayegi. Hisaab hamesha Gregorian tareekh se hi hoga.",
    fontSize: "Likhai Ka Size",
    fontNormal: "Aam (Normal)",
    fontLarge: "Bada (Large)",
    language: "Zabaan (Language)",
    langRomanUrdu: "Roman Urdu",
    langEnglish: "English",
    save: "Settings Mehfooz Karein"
  },
  bookmarks: {
    title: "Bookmarks (Zaroori Tareekhein)",
    desc: "Apni aham tareekhein (jaise Haiz shuru, Paaki, ya koi yaad-dahani) yahan mehfooz karein.",
    dateLabel: "Tareekh",
    noteLabel: "Yaad-Dahani / Tafseel",
    notePlaceholder: "Maslan: Haiz shuru hua, ya Paaki ki tareekh...",
    addBtn: "Bookmark Mehfooz Karein",
    empty: "Abhi koi bookmark mehfooz nahi hai.",
    deleteBtn: "Hatayein",
    savedToast: "Bookmark mehfooz kar liya gaya hai.",
    errMissing: "Baraye meherbani tareekh aur tafseel dono darj karein."
  },
  help: {
    title: "Madad (Help)",
    howToUseTitle: "Istemaal Karne Ka Tareeqa",
    steps: [
      "1. 'Haiz Calculator' ya 'Nifas Calculator' par jayein.",
      "2. Khoon shuru hone aur band hone ki tareekh chunein (DD-MM-YYYY format mein nazar aayegi).",
      "3. Agar aapko apni pichli aadat aur paaki ke din yaad hain to woh darj karein.",
      "4. 'Hisaab Karein' par click karein. Aapko fori Natija aur Sharai Wazahat mil jayegi."
    ],
    bookNote: "Mazeed tafseel ke liye aap neeche di gayi kitab ka mutala kar sakti hain:"
  },
  askAi: {
    title: "Ask AI (Masla Poochein)",
    desc: "Apne masle ki poori tafseel (tareekhein, kitne din khoon aaya, delivery waghera) sada Roman Urdu mein likhein. System aapko Hanafi fiqh ke mutabiq har marhale ka alag aur aasaan hukm batayega.",
    inputLabel: "Apna Masla Yahan Likhein",
    inputPlaceholder: "Misal: 6 oct ko delivery hui, 27 din khoon aaya phir band ho gaya, phir 16 nov ko 2 din spotting hui...",
    exampleBtn: "Misal Bharain",
    submitBtn: "Jawab Hasil Karein",
    clearBtn: "Saaf Karein",
    resultTitle: "Sharai Hukm Aur Wazahat",
    summaryTitle: "Khulasa",
    episodesTitle: "Har Marhale Ka Alag Hukm",
    namazTitle: "Namaz Aur Roze Ka Hukm",
    errEmpty: "Baraye meherbani pehle apna masla likhein.",
    errNoDates: "Aapke likhe hue masle mein koi tareekh (maslan 6 oct, 16 nov) nahi mili. Baraye meherbani tareekhein aur din zaroor likhein.",
    sampleText: "6 oct ko delivery hui 27 din khoon aaya phir band ho gaya phir 16 nov ko 2 din phir se spotting hui phir ruk gaya aur phir 2 se 4 december phir se khoon aaya phir ruk gaya phir 10 december ko phir se aaya"
  }
};
