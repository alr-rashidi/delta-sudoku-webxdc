// main.js - app entry point, navigation, home screen, settings screen
(function(global) {
  "use strict";

  let currentPage = "home";
  let fromGame = false; // whether settings was opened from game

  // Leaderboard data
  let receivedResults = [];
  let filterLSize = "all";
  let filterLDiff = "all";
  let filterLShared = "all";

  const t = global.i18n.t;

  function init() {
    // Load settings
    const s = global.settings.getAll();
    let lang = s.lang;
    if (!lang) {
      lang = global.i18n.detectLang();
    }
    global.i18n.setLang(lang);
    applyTheme(s.theme);
    applyDir();

    // Register webxdc update listener
    if (global.webxdc) {
      global.webxdc.setUpdateListener(handleUpdate, 0);
    }

    // Check if we have a shared puzzle
    global.xdcBuilder.loadPuzzleJson().then(function(puzzleData) {
      if (puzzleData && puzzleData.puzzle && puzzleData.solution) {
        // Jump straight into the shared game
        startSharedGame(puzzleData);
      } else if (global.game.hasSavedGame()) {
        // Resume saved game
        global.game.restoreGame();
      } else {
        showHome();
      }
    });

    global.xdcBuilder.loadPuzzleJson().then(function(puzzleData) {
      const hasQuitShared = localStorage.getItem("sharedGameQuit") === "true";

      if (
        puzzleData &&
        puzzleData.puzzle &&
        puzzleData.solution &&
        !hasQuitShared
      ) {
        startSharedGame(puzzleData);
      } else if (global.game.hasSavedGame()) {
        global.game.restoreGame();
      } else {
        showHome();
      }
    });
  }

  function handleUpdate(update) {
    console.log("Received update:", update);

    if (
      update.payload &&
      (update.payload.type === "won" || update.payload.type === "lost")
    ) {
      const payload = update.payload;
      // Avoid duplicates (by name + size + time)
      const exists = receivedResults.some(
        (r) =>
          r.name === payload.name &&
          r.size === payload.size &&
          r.time === payload.time,
      );

      if (!exists) {
        receivedResults.unshift({
          name: payload.name,
          difficulty: payload.difficulty,
          size: payload.size,
          time: payload.time || 0,
          type: payload.type,
          shared: !!payload.shared,
        });

        // Keep only last 20 entries
        if (receivedResults.length > 20) receivedResults.length = 20;

        // Refresh leaderboard if on home
        if (currentPage === "home") {
          renderLeaderboard();
        }
      }
    }
  }

  function startSharedGame(puzzleData) {
    const size = puzzleData.size || 9;
    const difficulty = puzzleData.difficulty || "medium";
    global.game.startGame(
      puzzleData.puzzle,
      puzzleData.solution,
      size,
      difficulty,
      true,
    );
  }

  function applyTheme(theme) {
    document.body.classList.toggle("dark", theme === "dark");
    document.body.classList.toggle("light", theme === "light");
  }

  function applyDir() {
    document.documentElement.dir = global.i18n.isRTL() ? "rtl" : "ltr";
    document.documentElement.lang = global.i18n.getLang();
    document.title = t("appTitle");
  }

  // ---- Home screen ----
  function showHome() {
    currentPage = "home";
    fromGame = false;
    const app = document.getElementById("app");

    app.innerHTML = `
      <div id="home-screen" class="screen home-screen">
        <h1 class="app-title">${t("appTitle")}</h1>
        
        <div class="home-section">
          <label class="section-label">${t("difficulty")}</label>
          <div class="option-row" id="difficulty-row">
            <button class="opt-btn active" data-diff="easy">${t("easy")}</button>
            <button class="opt-btn" data-diff="medium">${t("medium")}</button>
            <button class="opt-btn" data-diff="hard">${t("hard")}</button>
            <button class="opt-btn" data-diff="challenge">${t("challenge")}</button>
          </div>
        </div>
        
        <div class="home-section">
          <label class="section-label">${t("size")}</label>
          <div class="option-row" id="size-row">
            <button class="opt-btn active" data-size="6">${t("size6")}</button>
            <button class="opt-btn" data-size="9">${t("size9")}</button>
            <button class="opt-btn" data-size="12">${t("size12")}</button>
          </div>
        </div>
        
        <div class="home-buttons">
          <button id="btn-start" class="primary-btn">${t("startGame")}</button>
          <button id="btn-share" class="secondary-btn">${t("shareAndPlay")}</button>
        </div>

        <!-- Leaderboard Section -->
<div class="home-section leaderboard-section" id="leaderboard-section">
          <label class="section-label">${t("allResults")}</label>
          <div id="leaderboard-filters"></div>
          <div id="players-list" class="players-list"></div>
        </div>
      </div>
    `;

    renderBottomNav();
    attachHomeEvents();
    renderLeaderboard();
  }

  let selectedDifficulty = "easy";
  let selectedSize = 6;

  function attachHomeEvents() {
    const diffRow = document.getElementById("difficulty-row");
    diffRow.querySelectorAll(".opt-btn").forEach(function(btn) {
      btn.addEventListener("click", function() {
        diffRow.querySelectorAll(".opt-btn").forEach(function(b) {
          b.classList.remove("active");
        });
        btn.classList.add("active");
        selectedDifficulty = btn.dataset.diff;
      });
    });

    const sizeRow = document.getElementById("size-row");
    sizeRow.querySelectorAll(".opt-btn").forEach(function(btn) {
      btn.addEventListener("click", function() {
        sizeRow.querySelectorAll(".opt-btn").forEach(function(b) {
          b.classList.remove("active");
        });
        btn.classList.add("active");
        selectedSize = parseInt(btn.dataset.size, 10);
      });
    });

    document.getElementById("btn-start").addEventListener("click", function() {
      global.game.clearSave();
      startNewGame(selectedDifficulty, selectedSize);
    });

    document.getElementById("btn-share").addEventListener("click", function() {
      shareGame(selectedDifficulty, selectedSize);
    });

    attachLeaderboardFilters();
  }

  function attachLeaderboardFilters() {
    if (receivedResults.length === 0) {
      return;
    }

    // Size filter
    const lSizeRow = document.getElementById("leaderboard-size-row");
    lSizeRow.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", function() {
        lSizeRow
          .querySelectorAll(".filter-btn")
          .forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        filterLSize = btn.dataset.lsize;
        renderLeaderboard();
      });
    });

    // Difficulty filter
    const lDiffRow = document.getElementById("leaderboard-diff-row");
    lDiffRow.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", function() {
        lDiffRow
          .querySelectorAll(".filter-btn")
          .forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        filterLDiff = btn.dataset.ldiff;
        renderLeaderboard();
      });
    });
  }

  function renderLeaderboard() {
    const container = document.getElementById("players-list");
    const filterContainer = document.getElementById("leaderboard-filters");
    const section = document.getElementById("leaderboard-section");

    if (!container || !section) return;

    if (receivedResults.length === 0) {
      section.style.display = "none";
      return;
    }
    section.style.display = "block";

    // Calculate available filters
    const availableSizes = new Set(
      receivedResults.map((r) => r.size.toString()),
    );
    const availableDiffs = new Set(receivedResults.map((r) => r.difficulty));

    // Render filters. The size and difficulty rows are useless when viewing
    // only shared puzzles (all entries share one size/difficulty), so hide them.
    let filterHTML = "";
    // Only show the shared/normal filter if at least one shared result exists
    if (receivedResults.some((r) => r.shared)) {
      filterHTML += `
    <div class="option-row leaderboard-filter-row" id="leaderboard-shared-row">
      <button class="opt-btn filter-btn ${filterLShared === "all" ? "active" : ""}" data-lshared="all">${t("all")}</button>
      <button class="opt-btn filter-btn ${filterLShared === "normal" ? "active" : ""}" data-lshared="normal">${t("normal")}</button>
      <button class="opt-btn filter-btn ${filterLShared === "shared" ? "active" : ""}" data-lshared="shared">${t("shared")}</button>
    </div>
  `;
    }

    if (filterLShared !== "shared") {
      filterHTML += `
    <div class="option-row leaderboard-filter-row" id="leaderboard-size-row">
      <button class="opt-btn filter-btn ${filterLSize === "all" ? "active" : ""}" data-lsize="all">${t("all")}</button>
  `;

      ["6", "9", "12"].forEach((size) => {
        if (availableSizes.has(size)) {
          filterHTML += `
        <button class="opt-btn filter-btn ${filterLSize === size ? "active" : ""}" data-lsize="${size}">${size}×${size}</button>
      `;
        }
      });
      filterHTML += `</div>`;

      filterHTML += `
    <div class="option-row leaderboard-filter-row" id="leaderboard-diff-row">
      <button class="opt-btn filter-btn ${filterLDiff === "all" ? "active" : ""}" data-ldiff="all">${t("all")}</button>
  `;

      const diffOrder = ["easy", "medium", "hard", "challenge"];
      diffOrder.forEach((d) => {
        if (availableDiffs.has(d)) {
          const label = t ? t(d) : d;
          filterHTML += `
        <button class="opt-btn filter-btn ${filterLDiff === d ? "active" : ""}" data-ldiff="${d}">${label}</button>
      `;
        }
      });
      filterHTML += `</div>`;
    }

    filterContainer.innerHTML = filterHTML;

    // Re-attach events
    attachLeaderboardFilters();

    // Filter and render results
    let filtered = receivedResults.filter((result) => {
      const sizeMatch =
        filterLSize === "all" || String(result.size) === filterLSize;
      const diffMatch =
        filterLDiff === "all" || result.difficulty === filterLDiff;
      const sharedMatch =
        filterLShared === "all" ||
        (filterLShared === "shared" && result.shared) ||
        (filterLShared === "normal" && !result.shared);
      return sizeMatch && diffMatch && sharedMatch;
    });

    if (filtered.length === 0) {
      container.innerHTML = `<div class="leaderboard-empty">${t("noResults")}</div>`;
      return;
    }

    // Sort by solve time, fastest first (entries without a recorded time go last)
    filtered.sort((a, b) => (a.time || Infinity) - (b.time || Infinity));

    let html = `<div class="leaderboard-scroll">`;
    filtered.forEach((r, index) => {
      const timeStr = r.time ? formatTimeDisplay(r.time) : "—";
      const diffName = t ? t(r.difficulty) : r.difficulty;
      const rank = index + 1;

      // Medal colors for the top 3 (rank-1/2/3), muted for the rest
      const rankClass = rank <= 3 ? ` rank-${rank}` : "";

      // Shared puzzle results get a plain-text tag below the name and accent
      // styling, except when the Shared filter is active (then it's redundant)
      const sharedTag =
        r.shared && filterLShared !== "shared"
          ? `<div class="leaderboard-tag">${t("sharedResult")}</div>`
          : "";
      const rowClass = r.shared
        ? "leaderboard-row leaderboard-row--shared"
        : "leaderboard-row";

      html += `
      <div class="${rowClass}">
        <div class="leaderboard-rank${rankClass}">${rank}</div>
        <div class="leaderboard-name">
          ${r.name}${sharedTag}
        </div>
        <div class="leaderboard-meta">
          ${diffName} • ${r.size}×${r.size}<br>
          <span class="leaderboard-time">${timeStr}</span>
        </div>
      </div>
    `;
    });
    html += `</div>`;
    container.innerHTML = html;
  }

  function attachLeaderboardFilters() {
    // Size
    const lSizeRow = document.getElementById("leaderboard-size-row");
    if (lSizeRow) {
      lSizeRow.querySelectorAll(".filter-btn").forEach((btn) => {
        btn.addEventListener("click", function() {
          lSizeRow
            .querySelectorAll(".filter-btn")
            .forEach((b) => b.classList.remove("active"));
          this.classList.add("active");
          filterLSize = this.dataset.lsize;
          renderLeaderboard();
        });
      });
    }

    // Difficulty
    const lDiffRow = document.getElementById("leaderboard-diff-row");
    if (lDiffRow) {
      lDiffRow.querySelectorAll(".filter-btn").forEach((btn) => {
        btn.addEventListener("click", function() {
          lDiffRow
            .querySelectorAll(".filter-btn")
            .forEach((b) => b.classList.remove("active"));
          this.classList.add("active");
          filterLDiff = this.dataset.ldiff;
          renderLeaderboard();
        });
      });
    }

    // Shared / Normal
    const lSharedRow = document.getElementById("leaderboard-shared-row");
    if (lSharedRow) {
      lSharedRow.querySelectorAll(".filter-btn").forEach((btn) => {
        btn.addEventListener("click", function() {
          lSharedRow
            .querySelectorAll(".filter-btn")
            .forEach((b) => b.classList.remove("active"));
          this.classList.add("active");
          filterLShared = this.dataset.lshared;
          renderLeaderboard();
        });
      });
    }
  }

  function formatTimeDisplay(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function startNewGame(difficulty, size) {
    showLoading(t("generating"));
    // Use setTimeout to let loading render
    setTimeout(function() {
      const result = global.sudoku.generate(size, difficulty);
      hideLoading();
      global.game.startGame(result.puzzle, result.solution, size, difficulty);
    }, 50);
  }

  async function shareGame(difficulty, size) {
    showLoading(t("generating"));
    try {
      const result = global.sudoku.generate(size, difficulty);
      const puzzleData = {
        puzzle: result.puzzle,
        solution: result.solution,
        size: size,
        difficulty: difficulty,
      };
      showLoading(t("sharing"));
      const blob = await global.xdcBuilder.buildXdc(puzzleData);
      hideLoading();

      if (global.webxdc) {
        await global.webxdc.sendToChat({
          file: {
            blob: blob,
            name: "DeltaSudoku.xdc",
          },
          text: t("shareText"),
        });
      } else {
        // Fallback: download
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "DeltaSudoku.xdc";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function() {
          URL.revokeObjectURL(url);
        }, 1000);
      }
    } catch (e) {
      hideLoading();
      console.error(e);
      alert(t("error") + ": " + e.message);
    }
  }

  function showLoading(msg) {
    let overlay = document.getElementById("loading-overlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "loading-overlay";
      overlay.className = "loading-overlay";
      overlay.innerHTML =
        '<div class="spinner"></div><div class="loading-text"></div>';
      document.body.appendChild(overlay);
    }
    overlay.querySelector(".loading-text").textContent = msg;
    overlay.style.display = "flex";
  }

  function hideLoading() {
    const overlay = document.getElementById("loading-overlay");
    if (overlay) overlay.style.display = "none";
  }

  // ---- Settings screen ----

  function showSettings(fromGameArg) {
    currentPage = "settings";
    fromGame = !!fromGameArg;
    const s = global.settings.getAll();
    const app = document.getElementById("app");
    app.innerHTML = `
      <div id="settings-screen" class="screen settings-screen">
        <div class="settings-topbar">
          ${fromGame ? `<button id="btn-back-game" class="icon-btn">${t("backToGame")}</button>` : `<h2>${t("settings")}</h2>`}
        </div>
        <div class="settings-section">
          <label class="section-label">${t("theme")}</label>
          <div class="option-row">
            <button class="opt-btn ${s.theme === "light" ? "active" : ""}" data-theme="light">${t("light")}</button>
            <button class="opt-btn ${s.theme === "dark" ? "active" : ""}" data-theme="dark">${t("dark")}</button>
          </div>
        </div>
        <div class="settings-section">
          <label class="section-label">${t("gameStyle")}</label>
          <div class="toggle-row">
            <span>${t("loseAfter3")}</span>
            <label class="switch">
              <input type="checkbox" id="toggle-lose3" ${s.loseAfter3 ? "checked" : ""}>
              <span class="slider"></span>
            </label>
          </div>
          <div class="toggle-row">
            <span>${t("disableHint")}</span>
            <label class="switch">
              <input type="checkbox" id="toggle-disablehint" ${s.disableHint ? "checked" : ""}>
              <span class="slider"></span>
            </label>
          </div>
          <div class="toggle-row">
            <span>${t("showTimer")}</span>
            <label class="switch">
              <input type="checkbox" id="toggle-showtimer" ${s.showTimer ? "checked" : ""}>
              <span class="slider"></span>
            </label>
          </div>
          <div class="toggle-row">
            <span>${t("regionColors")}</span>
            <label class="switch">
              <input type="checkbox" id="toggle-regioncolors" ${s.regionColors ? "checked" : ""}>
              <span class="slider"></span>
            </label>
          </div>
          <div class="toggle-row">
            <span>${t("autoCleanNotes")}</span>
            <label class="switch">
              <input type="checkbox" id="toggle-autocleannotes" ${s.autoCleanNotes ? "checked" : ""}>
              <span class="slider"></span>
            </label>
          </div>
        </div>
        <div class="settings-section">
          <label class="section-label">${t("language")}</label>
          <select id="lang-select" class="lang-select">
            ${Object.entries(global.i18n.getLangs())
        .map(
          ([code, name]) =>
            `<option value="${code}" ${global.i18n.getLang() === code ? "selected" : ""}>${name}</option>`,
        )
        .join("")}
          </select>
        </div>
      </div>
    `;
    if (fromGame) {
      renderBottomNavHidden();
    } else {
      renderBottomNav();
    }
    attachSettingsEvents();
  }

  function attachSettingsEvents() {
    // Theme buttons
    document.querySelectorAll("[data-theme]").forEach(function(btn) {
      btn.addEventListener("click", function() {
        document.querySelectorAll("[data-theme]").forEach(function(b) {
          b.classList.remove("active");
        });
        btn.classList.add("active");
        const theme = btn.dataset.theme;
        global.settings.set("theme", theme);
        applyTheme(theme);
      });
    });

    // Toggles
    document
      .getElementById("toggle-lose3")
      .addEventListener("change", function() {
        global.settings.set("loseAfter3", this.checked);
      });
    document
      .getElementById("toggle-disablehint")
      .addEventListener("change", function() {
        global.settings.set("disableHint", this.checked);
      });
    document
      .getElementById("toggle-showtimer")
      .addEventListener("change", function() {
        global.settings.set("showTimer", this.checked);
        const gs = global.game.getState();
        if (gs) {
          const el = document.getElementById("timer-display");
          if (el) el.style.display = this.checked ? "" : "none";
        }
      });

    document
      .getElementById("toggle-regioncolors")
      .addEventListener("change", function() {
        global.settings.set("regionColors", this.checked);
        const gs = global.game.getState();
        if (gs) {
          global.game.rerender();
        }
      });

    document
      .getElementById("toggle-autocleannotes")
      .addEventListener("change", function() {
        global.settings.set("autoCleanNotes", this.checked);
      });

    // Language select
    const langSelect = document.getElementById("lang-select");
    if (langSelect) {
      langSelect.addEventListener("change", function() {
        const lang = this.value;
        global.settings.set("lang", lang);
        global.i18n.setLang(lang);
        applyDir();
        // Re-render current page
        if (fromGame) {
          showSettings(true);
        } else {
          showSettings(false);
        }
      });
    }

    // Back to game - resume timer
    const backGame = document.getElementById("btn-back-game");
    if (backGame) {
      backGame.addEventListener("click", function() {
        global.game.rerender();
        global.game.resumeFromSettings();
      });
    }
  }

  // ---- Bottom navigation ----

  function renderBottomNav() {
    let nav = document.getElementById("bottom-nav");
    if (!nav) {
      nav = document.createElement("nav");
      nav.id = "bottom-nav";
      nav.className = "bottom-nav";
      document.body.appendChild(nav);
    }
    nav.innerHTML = `
      <button class="nav-btn ${currentPage === "home" ? "active" : ""}" data-nav="home">
<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
    <g>
        <path d="m 12 16 c 1.660156 0 3 -1.339844 3 -3 v -6 c 0 -0.929688 -0.414062 -1.8125 -1.128906 -2.410156 l -4.460938 -3.71875 c -0.816406 -0.679688 -2.003906 -0.679688 -2.820312 0 l -4.460938 3.71875 c -0.714844 0.597656 -1.128906 1.480468 -1.128906 2.410156 v 6 c 0 1.660156 1.339844 3 3 3 z m -9 -3 v -6 c 0 -0.335938 0.148438 -0.65625 0.410156 -0.871094 l 4.460938 -3.71875 c 0.074218 -0.0625 0.183594 -0.0625 0.257812 0 l 4.460938 3.71875 c 0.261718 0.214844 0.410156 0.535156 0.410156 0.871094 v 6 c 0 0.546875 -0.453125 1 -1 1 h -8 c -0.546875 0 -1 -0.453125 -1 -1 z m 0 0"/>
        <path d="m 7 8 h 2 c 0.550781 0 1 0.449219 1 1 v 5 c 0 0.550781 -0.449219 1 -1 1 h -2 c -0.550781 0 -1 -0.449219 -1 -1 v -5 c 0 -0.550781 0.449219 -1 1 -1 z m 0 0"/>
    </g>
</svg>
      </button>
      <button class="nav-btn ${currentPage === "settings" ? "active" : ""}" data-nav="settings">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="m 7.5 1.019531 c -0.550781 0 -0.996094 0.445313 -0.996094 0.996094 v 0.453125 c -0.472656 0.128906 -0.929687 0.320312 -1.355468 0.566406 l -0.324219 -0.324218 c -0.390625 -0.390626 -1.019531 -0.390626 -1.410157 0 l -0.703124 0.707031 c -0.390626 0.390625 -0.390626 1.019531 0 1.410156 l 0.320312 0.320313 c -0.246094 0.425781 -0.433594 0.882812 -0.5625 1.355468 h -0.453125 c -0.550781 0 -0.996094 0.445313 -0.996094 0.996094 v 1 c 0 0.550781 0.445313 0.996094 0.996094 0.996094 h 0.449219 c 0.132812 0.472656 0.320312 0.929687 0.566406 1.355468 l -0.320312 0.320313 c -0.390626 0.390625 -0.390626 1.019531 0 1.410156 l 0.703124 0.707031 c 0.390626 0.390626 1.019532 0.390626 1.410157 0 l 0.320312 -0.320312 c 0.429688 0.242188 0.882813 0.433594 1.359375 0.558594 v 0.457031 c 0 0.550781 0.445313 0.996094 0.996094 0.996094 h 0.996094 c 0.554687 0 1 -0.445313 1 -0.996094 v -0.453125 c 0.472656 -0.128906 0.929687 -0.320312 1.355468 -0.566406 l 0.320313 0.324218 c 0.390625 0.390626 1.019531 0.390626 1.410156 0 l 0.707031 -0.707031 c 0.390626 -0.390625 0.390626 -1.019531 0 -1.410156 l -0.320312 -0.320313 c 0.242188 -0.425781 0.433594 -0.882812 0.558594 -1.355468 h 0.453125 c 0.554687 0 1 -0.445313 1 -0.996094 v -1 c 0 -0.550781 -0.445313 -0.996094 -1 -0.996094 h -0.449219 c -0.128906 -0.472656 -0.320312 -0.929687 -0.566406 -1.355468 l 0.324218 -0.320313 c 0.390626 -0.390625 0.390626 -1.019531 0 -1.410156 l -0.707031 -0.707031 c -0.390625 -0.390626 -1.019531 -0.390626 -1.410156 0 l -0.320313 0.320312 c -0.425781 -0.242188 -0.882812 -0.429688 -1.355468 -0.558594 v -0.457031 c 0 -0.550781 -0.445313 -0.996094 -1 -0.996094 z m 0.515625 3.976563 c 1.660156 0 3 1.34375 3 3 s -1.339844 3 -3 3 c -1.65625 0 -3 -1.34375 -3 -3 s 1.34375 -3 3 -3 z m 0 0" fill="#222222"/></svg>
      </button>
    `;
    nav.style.display = "";
    nav.querySelectorAll(".nav-btn").forEach(function(btn) {
      btn.addEventListener("click", function() {
        const target = btn.dataset.nav;
        if (target === "home") showHome();
        else if (target === "settings") showSettings(false);
      });
    });
  }

  function renderBottomNavHidden() {
    const nav = document.getElementById("bottom-nav");
    if (nav) nav.style.display = "none";
  }

  // ---- Public API ----

  global.app = {
    init: init,
    showHome: showHome,
    showSettings: showSettings,
  };

  // Start when DOM ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
