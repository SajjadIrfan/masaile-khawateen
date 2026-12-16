// Complete English Language System

window.ENGLISH = {
  app: {
    title: "Hanafi Haiz & Istihaza Calculator",
    subtitle: "Easy and authentic Islamic calculation for women's rulings",
    referenceLabel: "Authentic Book (PDF):",
    referenceTitle: "Haddiya-e-Khawateen (Shaykh Muhammad Usman)",
    referenceUrl: "https://ia800508.us.archive.org/0/items/HaddiyaEKhawateenByShaykhMuhammadUsman/HaddiyaEKhawateenByShaykhMuhammadUsman.pdf"
  },
  nav: {
    home: "Home",
    haiz: "Haiz Calculator",
    nifas: "Nifas Calculator",
    istihaza: "Istihaza",
    masail: "Hanafi Masail",
    calendar: "Calendar",
    history: "History",
    bookmarks: "Bookmarks",
    settings: "Settings",
    help: "Help",
    askAi: "Ask AI"
  },
  home: {
    welcomeTitle: "Welcome",
    welcomeDesc: "This application is designed to calculate Haiz, Nifas, and Istihaza days according to Hanafi fiqh.",
    quickStart: "Quick Start",
    haizCardDesc: "Calculate menstruation (Haiz) days from start and end dates.",
    nifasCardDesc: "Calculate post-natal bleeding (Nifas) after childbirth.",
    istihazaCardDesc: "Understand irregular bleeding (Istihaza) and prayer/fasting rules.",
    importantNoteTitle: "Important Note",
    importantNoteText: "This calculator is based on general Hanafi principles. For complex cases, please consult a qualified Mufti or scholar."
  },
  form: {
    startDate: "Bleeding Start Date",
    endDate: "Bleeding End Date",
    previousHabit: "Previous Habit (Days)",
    previousHabitPlaceholder: "e.g. 5 days (leave blank if first time)",
    purityDays: "Purity Days (Tuhr)",
    purityDaysPlaceholder: "Days of purity since last bleeding (e.g. 20)",
    bleedingHistory: "Bleeding History / Notes",
    bleedingHistoryPlaceholder: "Write any extra details or previous record here...",
    isFirstTime: "Is this the first time? (Mubtadia)",
    calculate: "Calculate",
    reset: "Reset",
    dateFormatHint: "Format: DD-MM-YYYY (Gregorian date is used for calculation)",
    hijriPreview: "Hijri Date:"
  },
  nifasForm: {
    deliveryDate: "Childbirth (Delivery) Date",
    endDate: "Bleeding End Date",
    previousHabit: "Previous Habit (Nifas days)",
    previousHabitPlaceholder: "e.g. 30 days (leave blank if first time)",
    calculate: "Calculate",
    reset: "Reset"
  },
  result: {
    title: "Result",
    explanation: "Islamic Explanation",
    haizDays: "Haiz Days",
    nifasDays: "Nifas Days",
    istihazaDays: "Istihaza Days",
    totalDays: "Total Days",
    status: "Ruling Status",
    saveToHistory: "Save to History",
    savedToast: "Record saved successfully."
  },
  messages: {
    haizReady: "Your Haiz Calculator result is ready.",
    nifasReady: "Your Nifas Calculator result is ready.",
    habitConsidered: "Your previous habit has been considered in this calculation.",
    furtherCheckNeeded: "Based on your data, further scholarly verification is recommended.",
    errMissingDates: "Please enter both start and end dates.",
    errEndBeforeStart: "End date cannot be earlier than start date.",
    errInvalidHabit: "Previous habit must be between 3 and 10 days (for Haiz).",
    errInvalidNifasHabit: "Previous Nifas habit must be between 1 and 40 days.",
    errInvalidPurity: "Purity days must be 0 or greater.",
    historyCleared: "History cleared.",
    settingsSaved: "Settings saved."
  },
  istihaza: {
    title: "Istihaza (Irregular Bleeding)",
    intro: "When bleeding is less than the minimum Haiz duration (3 days), or exceeds the maximum Haiz (10 days) or Nifas (40 days) duration, the extra days are counted as Istihaza.",
    rulesTitle: "Key Rules of Istihaza",
    rules: [
      "Prayers and fasting are not excused during Istihaza; perform fresh Wudu for each prayer time.",
      "Reciting the Quran and entering the Masjid are permissible (with Wudu).",
      "If bleeding is continuous (Ma'zoor state), one Wudu suffices for all prayers within that prayer time."
    ]
  },
  masail: {
    title: "Hanafi Masail",
    intro: "Basic Hanafi fiqh rules for Haiz, Nifas, and Purity (Tuhr):",
    items: [
      {
        q: "What is the minimum and maximum duration of Haiz?",
        a: "Minimum is 3 days and 3 nights (72 hours), and maximum is 10 days and 10 nights (240 hours)."
      },
      {
        q: "How many days of purity (Tuhr) are required between two Haiz?",
        a: "At least 15 days of purity are required between two Haiz periods."
      },
      {
        q: "What is the duration of Nifas?",
        a: "There is no minimum for Nifas, and the maximum is 40 days. Bleeding beyond 40 days is Istihaza (unless a prior habit exists)."
      },
      {
        q: "When does a habit (Aadat) change?",
        a: "If bleeding stops within 10 days (e.g. previously 5 days, now 7 days), all 7 days are Haiz and the habit changes. If it exceeds 10 days, the previous habit is Haiz and the rest is Istihaza."
      }
    ]
  },
  calendar: {
    title: "Calendar",
    desc: "View Haiz, Istihaza, and Purity days from your last calculation.",
    legendHaiz: "Haiz",
    legendNifas: "Nifas",
    legendIstihaza: "Istihaza",
    legendPurity: "Purity (Tuhr)",
    noData: "No calculation yet. Please run Haiz or Nifas Calculator first."
  },
  history: {
    title: "History",
    clearAll: "Clear All History",
    empty: "No saved records yet.",
    typeHaiz: "Haiz",
    typeNifas: "Nifas",
    dateRange: "Date",
    daysSummary: "Summary"
  },
  settings: {
    title: "Settings",
    showHijri: "Show Hijri Date",
    showHijriDesc: "Display Hijri date alongside Gregorian (DD-MM-YYYY). Calculations always use Gregorian dates.",
    fontSize: "Font Size",
    fontNormal: "Normal",
    fontLarge: "Large",
    language: "Language",
    langRomanUrdu: "Roman Urdu",
    langEnglish: "English",
    save: "Save Settings"
  },
  bookmarks: {
    title: "Bookmarks (Important Dates)",
    desc: "Save your important dates (e.g. Haiz start, Purity, or reminders) here.",
    dateLabel: "Date",
    noteLabel: "Reminder / Note",
    notePlaceholder: "e.g. Haiz started, or Purity date...",
    addBtn: "Save Bookmark",
    empty: "No bookmarks saved yet.",
    deleteBtn: "Delete",
    savedToast: "Bookmark saved.",
    errMissing: "Please enter both date and note."
  },
  help: {
    title: "Help",
    howToUseTitle: "How to Use",
    steps: [
      "1. Go to 'Haiz Calculator' or 'Nifas Calculator'.",
      "2. Select bleeding start and end dates (shown in DD-MM-YYYY).",
      "3. Enter your previous habit and purity days if known.",
      "4. Click 'Calculate' to see your Result and Islamic Explanation."
    ],
    bookNote: "For more details, you can refer to the following book:"
  },
  askAi: {
    title: "Ask AI",
    desc: "Describe your situation (dates, bleeding days, delivery, etc.) in simple text. The system will provide a structured Hanafi fiqh ruling.",
    inputLabel: "Write Your Question Here",
    inputPlaceholder: "Example: Delivery on 6 oct, 27 days bleeding then stopped, then 16 nov 2 days spotting...",
    exampleBtn: "Fill Example",
    submitBtn: "Get Answer",
    clearBtn: "Clear",
    resultTitle: "Islamic Ruling & Explanation",
    summaryTitle: "Summary",
    episodesTitle: "Episode-by-Episode Ruling",
    namazTitle: "Prayer & Fasting Ruling",
    errEmpty: "Please write your question first.",
    errNoDates: "No dates (e.g. 6 oct, 16 nov) were found. Please include dates and days.",
    sampleText: "6 oct ko delivery hui 27 din khoon aaya phir band ho gaya phir 16 nov ko 2 din phir se spotting hui phir ruk gaya aur phir 2 se 4 december phir se khoon aaya phir ruk gaya phir 10 december ko phir se aaya"
  }
};
