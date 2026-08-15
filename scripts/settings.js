// settings.js - persistent user settings via localStorage
(function (global) {
  "use strict";

  const KEY = "deltasudoku-settings";

  const defaults = {
    theme: "light", // light | dark
    loseAfter3: false,
    disableHint: false,
    showTimer: true,
    regionColors: true,
    autoCleanNotes: true,
    lang: null, // null = auto-detect, or "fa"/"en"
  };

  let settings = null;

  function load() {
    if (settings) return settings;
    try {
      const raw = localStorage.getItem(KEY);
      settings = raw ? Object.assign({}, defaults, JSON.parse(raw)) : Object.assign({}, defaults);
    } catch (e) {
      settings = Object.assign({}, defaults);
    }
    return settings;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch (e) {}
  }

  function get(key) {
    return load()[key];
  }

  function set(key, value) {
    load()[key] = value;
    save();
  }

  function getAll() {
    return Object.assign({}, load());
  }

  function setAll(obj) {
    settings = Object.assign({}, defaults, obj);
    save();
  }

  global.settings = {
    get: get,
    set: set,
    getAll: getAll,
    setAll: setAll,
    defaults: defaults,
  };
})(window);
