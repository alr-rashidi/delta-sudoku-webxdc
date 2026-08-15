// i18n module - all visible strings, Persian + English
(function(global) {
  "use strict";

  const translations = {
    fa: {
      langName: "فارسی",
      appTitle: "دلتاسودوکو",
      difficulty: "درجه سختی",
      easy: "آسان",
      medium: "متوسط",
      hard: "سخت",
      all: "همه",
      challenge: "چالشی",
      normal: "عادی",
      shared: "مشترک",
      sharedResult: "پازل مشترک",
      size: "اندازه سودوکو",
      size6: "۶×۶",
      size9: "۹×۹",
      size12: "۱۲×۱۲",
      startGame: "آغاز بازی",
      shareAndPlay: "هم‌رسانی پازل مشترک",
      allResults: "نتایج همه بازیکنان",
      noResults: "هیچ نتیجه‌ای با این فیلترها یافت نشد",
      home: "خانه",
      settings: "تنظیمات",
      reset: "بازنشانی",
      pause: "مکث",
      resume: "ادامه",
      menu: "منو",
      quit: "انصراف",
      copy: "رونویسی",
      undo: "برگرداندن",
      hint: "راهنما",
      noteMode: "حالت یادداشت",
      eraseMode: "حالت پاک‌کن",
      youWon: "شما برنده شدید!",
      youQuit: "شما انصراف دادید",
      youLost: "شما باختید!",
      showSolved: "نمایش حل‌شده",
      showMine: "نسخه من",
      mistakes: "اشتباه",
      hintsUsed: "راهنما",
      notesCount: "یادداشت",
      theme: "پوسته",
      light: "روشن",
      dark: "تیره",
      gameStyle: "سبک بازی",
      loseAfter3: "باخت با ۳ اشتباه",
      disableHint: "غیرفعال کردن راهنما",
      showTimer: "نمایش زمان‌سنج",
      regionColors: "رنگ‌آمیزی ناحیه‌ها",
      autoCleanNotes: "پاک‌سازی خودکار یادداشت‌ها",
      language: "زبان",
      backToGame: "بازگشت به بازی",
      shareText: "یباید یک سودوکو مشترک رو حل کنیم!",
      updateWon: "برنده شد",
      updateQuit: "انصراف داد",
      player: "بازیکن",
      solvedIn: "حل در",
      back: "برگشت",
      confirmReset: "همه اعداد واردشده پاک شوند؟",
      clipboardCopied: "در بریده‌دان رونویسی شد",
      error: "خطا",
      generating: "در حال ساخت سودوکو…",
      sharing: "در حال ساخت فایل هم‌رسانی…",
      paused: "بازی متوقف شد",
      noSelection: "ابتدا یک خانه را انتخاب کنید",
      hintDisabled: "راهنما غیرفعال است",
      gameOver3: "بازی تمام شد! بیش از ۳ اشتباه",
      seconds: "ثانیه",
      minutes: "دقیقه",
    },
    en: {
      langName: "English",
      appTitle: "DeltaSudoku",
      difficulty: "Difficulty",
      easy: "Easy",
      medium: "Medium",
      hard: "Hard",
      all: "All",
      challenge: "Challenge",
      normal: "Normal",
      shared: "Shared",
      sharedResult: "Shared Puzzle",
      size: "Sudoku size",
      size6: "6×6",
      size9: "9×9",
      size12: "12×12",
      startGame: "Start Game",
      shareAndPlay: "Share a Puzzle",
      home: "Home",
      settings: "Settings",
      allResults: "All results:",
      noResults: "No results found with these filters",
      reset: "Reset",
      pause: "Pause",
      resume: "Resume",
      menu: "Menu",
      quit: "Quit",
      copy: "Copy",
      undo: "Undo",
      hint: "Hint",
      noteMode: "Note Mode",
      eraseMode: "Erase Mode",
      youWon: "You won!",
      youQuit: "You quit",
      youLost: "You lost!",
      showSolved: "Show solved",
      showMine: "My version",
      mistakes: "Mistakes",
      hintsUsed: "Hints",
      notesCount: "Notes",
      theme: "Theme",
      light: "Light",
      dark: "Dark",
      gameStyle: "Game style",
      loseAfter3: "Lose after 3 mistakes",
      disableHint: "Disable hint",
      showTimer: "Show timer",
      regionColors: "Region colors",
      autoCleanNotes: "Auto-clean notes",
      language: "Language",
      backToGame: "Back to game",
      shareText: "Lets solve same sudoku toghether!",
      updateWon: "won",
      updateQuit: "quit",
      player: "Player",
      solvedIn: "solved in",
      back: "Back",
      confirmReset: "Clear all entered numbers?",
      clipboardCopied: "Copied to clipboard",
      error: "Error",
      generating: "Generating Sudoku…",
      sharing: "Building share file…",
      paused: "Game paused",
      noSelection: "Select a cell first",
      hintDisabled: "Hint is disabled",
      gameOver3: "Game over! More than 3 mistakes",
      seconds: "s",
      minutes: "m",
    },
  };

  let currentLang = "fa";

  function detectLang() {
    let lang = (navigator.language || "fa").toLowerCase();
    if (lang.indexOf("fa") === 0) return "fa";
    return "en";
  }

  function setLang(lang) {
    currentLang = translations[lang] ? lang : "en";
  }

  function getLang() {
    return currentLang;
  }

  function getLangs() {
    let langs = {};
    for (const lang in translations) {
      langs[lang] = translations[lang].langName;
    }
    return langs;
  }

  function t(key) {
    const dict = translations[currentLang] || translations.en;
    return dict[key] != null
      ? dict[key]
      : translations.en[key] != null
        ? translations.en[key]
        : key;
  }

  function isRTL() {
    return currentLang === "fa";
  }

  global.i18n = {
    setLang,
    getLang,
    getLangs,
    detectLang,
    t,
    isRTL,
    available: Object.keys(translations),
  };
})(window);
