// game.js - game screen logic, board rendering, actions, notes, undo, etc.
(function (global) {
  "use strict";

  const SAVE_KEY = "deltasudoku_save";

  // Game state
  let state = null;
  let cellElements = []; // cached cell DOM elements for incremental render
  let regionMap = null; // pre-computed region index per cell
  let regionDims = null; // [br, bc]
  let regionsPerRow = 0;
  let cachedConflicts = null;
  let cachedCounts = null;
  let renderQueued = false;

  function createState(puzzle, solution, size, difficulty, isShared) {
    return {
      size: size,
      difficulty: difficulty,
      isShared: !!isShared,
      puzzle: puzzle.map(function (r) {
        return r.slice();
      }),
      solution: solution.map(function (r) {
        return r.slice();
      }),
      board: puzzle.map(function (r) {
        return r.slice();
      }),
      notes: [],
      selected: null,
      selectedNumber: null,
      noteMode: false,
      eraseMode: false,
      paused: false,
      startTime: Date.now(),
      elapsed: 0,
      timerInterval: null,
      history: [],
      hintsUsed: 0,
      mistakes: 0,
      mistakesCount: 0,
      finished: false,
      quit: false,
      won: false,
      lost: false,
    };
  }

  function initNotes(size) {
    const notes = [];
    for (let r = 0; r < size; r++) {
      const row = [];
      for (let c = 0; c < size; c++) {
        row.push([]);
      }
      notes.push(row);
    }
    return notes;
  }

  function precomputeRegions(size) {
    regionDims = global.sudoku.getRegionDims(size);
    regionsPerRow = size / regionDims[1];
    regionMap = [];
    for (let r = 0; r < size; r++) {
      const row = [];
      for (let c = 0; c < size; c++) {
        const blockRow = Math.floor(r / regionDims[0]);
        const blockCol = Math.floor(c / regionDims[1]);
        row.push(blockRow * regionsPerRow + blockCol);
      }
      regionMap.push(row);
    }
  }

  function regionOfFast(r, c) {
    return regionMap[r][c];
  }

  function startGame(puzzle, solution, size, difficulty, isShared) {
    state = createState(puzzle, solution, size, difficulty, isShared);
    state.notes = initNotes(size);
    precomputeRegions(size);
    cachedConflicts = null;
    cachedCounts = null;
    renderGame();
    startTimer();
    saveGame();
  }

  // ---- Save / Restore ----

  function serializeState() {
    if (!state) return null;
    // Convert notes (arrays of arrays) to serializable form
    const notesSer = state.notes.map(function (row) {
      return row.map(function (set) {
        return set.slice();
      });
    });
    return {
      size: state.size,
      difficulty: state.difficulty,
      isShared: state.isShared,
      puzzle: state.puzzle,
      solution: state.solution,
      board: state.board,
      notes: notesSer,
      startTime: state.startTime,
      elapsed: state.elapsed,
      hintsUsed: state.hintsUsed,
      mistakes: state.mistakes,
      finished: state.finished,
      won: state.won,
      quit: state.quit,
      lost: state.lost,
    };
  }

  function saveGame() {
    if (!state || state.finished) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(serializeState()));
    } catch (e) {}
  }

  function clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (e) {}
  }

  function hasSavedGame() {
    try {
      return !!localStorage.getItem(SAVE_KEY);
    } catch (e) {
      return false;
    }
  }

  function restoreGame() {
    let data;
    try {
      data = JSON.parse(localStorage.getItem(SAVE_KEY));
    } catch (e) {
      return false;
    }
    if (!data || !data.puzzle || !data.solution) return false;

    state = createState(
      data.puzzle,
      data.solution,
      data.size,
      data.difficulty,
      data.isShared,
    );
    state.board = data.board.map(function (r) {
      return r.slice();
    });
    // Restore notes
    state.notes = data.notes.map(function (row) {
      return row.map(function (arr) {
        return arr.slice();
      });
    });
    state.elapsed = data.elapsed || 0;
    state.startTime = Date.now() - state.elapsed;
    state.hintsUsed = data.hintsUsed || 0;
    state.mistakes = data.mistakes || 0;
    state.finished = !!data.finished;
    state.won = !!data.won;
    state.quit = !!data.quit;
    state.lost = !!data.lost;

    precomputeRegions(state.size);
    cachedConflicts = null;
    cachedCounts = null;

    if (state.finished) {
      showResult();
    } else {
      renderGame();
      startTimer();
    }
    return true;
  }

  // ---- Timer ----

  function startTimer() {
    if (state.timerInterval) clearInterval(state.timerInterval);
    state.timerInterval = setInterval(function () {
      if (!state.paused && !state.finished) {
        state.elapsed = Date.now() - state.startTime;
        updateTimerDisplay();
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function pauseTimer() {
    if (state.paused || state.finished) return;
    state.paused = true;
    state.elapsed = Date.now() - state.startTime;
    const overlay = document.getElementById("pause-overlay");
    if (overlay) overlay.style.display = "flex";
    const btn = document.getElementById("btn-pause");
    if (btn) btn.textContent = global.i18n.t("resume");
  }

  function resumeTimer() {
    if (!state.paused || state.finished) return;
    state.paused = false;
    state.startTime = Date.now() - state.elapsed;
    const overlay = document.getElementById("pause-overlay");
    if (overlay) overlay.style.display = "none";
    const btn = document.getElementById("btn-pause");
    if (btn) btn.textContent = global.i18n.t("pause");
  }

  function formatTime(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    const t = global.i18n.t;
    return m + t("minutes") + " " + s + t("seconds");
  }

  function formatTimeShort(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function updateTimerDisplay() {
    const el = document.getElementById("timer-display");
    if (el) {
      const show = global.settings.get("showTimer");
      el.style.display = show ? "" : "none";
      el.textContent = formatTimeShort(state.elapsed);
    }
  }

  // ---- Game logic ----

  function isGiven(r, c) {
    return state.puzzle[r][c] !== 0;
  }

  function pushHistory(action) {
    state.history.push(action);
  }

  function undo() {
    if (state.history.length === 0) return;
    const action = state.history.pop();
    if (action.type === "set" || action.type === "hint") {
      state.board[action.r][action.c] = action.prevValue;
      state.notes[action.r][action.c] = action.prevNotes
        ? action.prevNotes.slice()
        : [];
      // Restore notes that were auto-cleaned when this number was placed
      if (action.cleanedNotes) {
        for (let i = 0; i < action.cleanedNotes.length; i++) {
          const cn = action.cleanedNotes[i];
          const notes = state.notes[cn.r][cn.c];
          if (notes.indexOf(cn.symbol) < 0) {
            notes.push(cn.symbol);
          }
        }
      }
    } else if (action.type === "note") {
      const notes = state.notes[action.r][action.c];
      if (action.added) {
        const idx = notes.indexOf(action.symbol);
        if (idx >= 0) notes.splice(idx, 1);
      } else {
        notes.push(action.symbol);
      }
    } else if (action.type === "erase") {
      state.board[action.r][action.c] = action.prevValue;
      state.notes[action.r][action.c] = action.prevNotes
        ? action.prevNotes.slice()
        : [];
    }
    invalidateCache();
    requestRender();
    saveGame();
  }

  function selectCell(r, c) {
    if (state.paused || state.finished) return;

    // Tapping the already-selected cell
    if (state.selected && state.selected.r === r && state.selected.c === c) {
      // If a number is selected, place it (instead of just clearing selection)
      if (state.selectedNumber != null && !isGiven(r, c) && !state.eraseMode) {
        placeInCell(r, c, state.selectedNumber);
      } else {
        state.selected = null;
        state.selectedNumber = null;
        requestRender();
      }
      return;
    }

    state.selected = { r: r, c: c };

    // If erase mode is active → erase the cell (if not given)
    if (state.eraseMode) {
      if (!isGiven(r, c)) {
        eraseCell(r, c);
      }
      requestRender();
      return;
    }

    // If a number is selected, place it
    if (state.selectedNumber != null && !isGiven(r, c)) {
      placeInCell(r, c, state.selectedNumber);
    }

    // If tapping a given cell, highlight all same numbers
    if (isGiven(r, c)) {
      state.selectedNumber = state.board[r][c];
    }

    requestRender();
  }

  function selectNumber(symbol) {
    if (state.paused || state.finished) return;
    if (state.selectedNumber === symbol) {
      state.selectedNumber = null;
    } else {
      state.selectedNumber = symbol;
    }
    requestRender();
  }

  function placeInCell(r, c, symbol) {
    if (state.paused || state.finished || isGiven(r, c)) return;

    if (state.eraseMode) {
      eraseCell(r, c);
      return;
    }

    if (state.noteMode) {
      toggleNote(r, c, symbol);
      return;
    }

    const prevValue = state.board[r][c];
    const prevNotes = state.notes[r][c].slice();
    state.board[r][c] = symbol;
    state.notes[r][c] = [];

    // Auto-clean notes and record what was removed for undo
    let cleanedNotes = [];
    if (global.settings.get("autoCleanNotes")) {
      cleanedNotes = autoCleanNotes(r, c, symbol);
    }

    pushHistory({
      type: "set",
      r: r,
      c: c,
      prevValue: prevValue,
      prevNotes: prevNotes,
      cleanedNotes: cleanedNotes,
    });

    if (!isValidPlacement(state.board, state.size, r, c, symbol)) {
      state.mistakes++;
      if (global.settings.get("loseAfter3") && state.mistakes >= 3) {
        invalidateCache();
        requestRender();
        endGame(false, false, true);
        return;
      }
    }

    invalidateCache();
    requestRender();
    checkWin();
    saveGame();
  }

  // Removes notes of `symbol` from row/col/region of (row,col).
  // Returns list of {r, c, symbol} that were actually removed (for undo).
  function autoCleanNotes(row, col, symbol) {
    const cleaned = [];
    const size = state.size;
    // Row
    for (let c = 0; c < size; c++) {
      if (c === col) continue;
      if (removeNote(row, c, symbol)) {
        cleaned.push({ r: row, c: c, symbol: symbol });
      }
    }
    // Col
    for (let r = 0; r < size; r++) {
      if (r === row) continue;
      if (removeNote(r, col, symbol)) {
        cleaned.push({ r: r, c: col, symbol: symbol });
      }
    }
    // Region
    const region = regionOfFast(row, col);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (r === row && c === col) continue;
        if (regionOfFast(r, c) === region) {
          if (removeNote(r, c, symbol)) {
            cleaned.push({ r: r, c: c, symbol: symbol });
          }
        }
      }
    }
    return cleaned;
  }

  // Returns true if a note was actually removed
  function removeNote(r, c, symbol) {
    const notes = state.notes[r][c];
    const idx = notes.indexOf(symbol);
    if (idx >= 0) {
      notes.splice(idx, 1);
      return true;
    }
    return false;
  }

  function toggleNote(r, c, symbol) {
    if (isGiven(r, c)) return;
    const notes = state.notes[r][c];
    const idx = notes.indexOf(symbol);
    let added;
    if (idx >= 0) {
      notes.splice(idx, 1);
      added = false;
    } else {
      notes.push(symbol);
      added = true;
    }
    pushHistory({ type: "note", r: r, c: c, symbol: symbol, added: added });
    invalidateCache();
    requestRender();
    saveGame();
  }

  function eraseCell(r, c) {
    if (isGiven(r, c)) return;
    const prevValue = state.board[r][c];
    const prevNotes = state.notes[r][c].slice();
    state.board[r][c] = 0;
    state.notes[r][c] = [];
    pushHistory({
      type: "erase",
      r: r,
      c: c,
      prevValue: prevValue,
      prevNotes: prevNotes,
    });
    invalidateCache();
    requestRender();
    saveGame();
  }

  function useHint() {
    if (global.settings.get("disableHint")) {
      alert(global.i18n.t("hintDisabled"));
      return;
    }
    if (!state.selected) {
      alert(global.i18n.t("noSelection"));
      return;
    }
    const r = state.selected.r;
    const c = state.selected.c;
    if (isGiven(r, c)) return;
    const correct = state.solution[r][c];
    const prevValue = state.board[r][c];
    const prevNotes = state.notes[r][c].slice();
    state.board[r][c] = correct;
    state.notes[r][c] = [];
    state.hintsUsed++;

    let cleanedNotes = [];
    if (global.settings.get("autoCleanNotes")) {
      cleanedNotes = autoCleanNotes(r, c, correct);
    }

    pushHistory({
      type: "hint",
      r: r,
      c: c,
      prevValue: prevValue,
      prevNotes: prevNotes,
      cleanedNotes: cleanedNotes,
    });

    invalidateCache();
    requestRender();
    checkWin();
    saveGame();
  }

  function toggleNoteMode() {
    state.noteMode = !state.noteMode;
    state.eraseMode = false;
    renderActions();
  }

  function toggleEraseMode() {
    state.eraseMode = !state.eraseMode;
    state.noteMode = false;
    renderActions();
  }

  function resetGame() {
    if (!confirm(global.i18n.t("confirmReset"))) return;
    state.board = state.puzzle.map(function (r) {
      return r.slice();
    });
    state.notes = initNotes(state.size);
    state.history = [];
    state.mistakes = 0;
    state.hintsUsed = 0;
    state.selected = null;
    state.selectedNumber = null;
    invalidateCache();
    requestRender();
    saveGame();
  }

  function togglePause() {
    if (state.paused) {
      resumeTimer();
    } else {
      pauseTimer();
    }
  }

  // ---- Caching ----

  function invalidateCache() {
    cachedConflicts = null;
    cachedCounts = null;
  }

  function getConflicts() {
    if (!cachedConflicts) {
      cachedConflicts = global.sudoku.findConflicts(state.board, state.size);
    }
    return cachedConflicts;
  }

  function getCounts() {
    if (!cachedCounts) {
      cachedCounts = global.sudoku.symbolCounts(state.board, state.size);
    }
    return cachedCounts;
  }

  // Check if a note at (r,c) for symbol conflicts with any placed number
  function noteIsWrong(r, c, symbol) {
    const size = state.size;
    // Check row
    for (let cc = 0; cc < size; cc++) {
      if (cc !== c && state.board[r][cc] === symbol) return true;
    }
    // Check col
    for (let rr = 0; rr < size; rr++) {
      if (rr !== r && state.board[rr][c] === symbol) return true;
    }
    // Check region
    const region = regionOfFast(r, c);
    for (let rr = 0; rr < size; rr++) {
      for (let cc = 0; cc < size; cc++) {
        if (rr === r && cc === c) continue;
        if (regionOfFast(rr, cc) === region && state.board[rr][cc] === symbol)
          return true;
      }
    }
    return false;
  }

  function updateConflicts() {
    const conflicts = getConflicts();
    state.mistakesCount = conflicts.size / 2;
    const boardEl = document.getElementById("sudoku-board");
    if (!boardEl) return;
    const cells = boardEl.querySelectorAll(".cell");
    cells.forEach(function (cell) {
      cell.classList.remove("conflict");
    });
    conflicts.forEach(function (key) {
      const parts = key.split(",");
      const r = parts[0],
        c = parts[1];
      const cell = boardEl.querySelector(
        '[data-r="' + r + '"][data-c="' + c + '"]',
      );
      if (cell) cell.classList.add("conflict");
    });
  }

  function checkWin() {
    if (global.sudoku.isComplete(state.board, state.size, state.solution)) {
      endGame(true, false, false);
    }
  }

  function endGame(won, quit, lost) {
    state.finished = true;
    state.won = won;
    state.quit = quit;
    state.lost = !!lost;
    stopTimer();
    state.elapsed = Date.now() - state.startTime;

    if (state.isShared && quit) {
      try {
        localStorage.setItem("sharedGameQuit", "true");
      } catch (e) {}
    }

    sendGameUpdate(won, quit, lost);
    clearSave();
    showResult();
  }

  function sendGameUpdate(won, quit, lost) {
    if (!global.webxdc) return;
    // Only send updates for shared games; suppress solo quit announcements
    if (!state.isShared && quit && !won && !lost) return;

    const name = global.webxdc.selfName || global.webxdc.selfAddr || global.i18n.t("player");
    const t = global.i18n.t;
    const diffName = t(state.difficulty);
    const sizeName = state.size + "x" + state.size;
    const timeStr = formatTime(state.elapsed);
    let info;
    let payload;
    if (won) {
      info = name + " - " + diffName + " " + sizeName + " - " + timeStr;
      payload = {
        type: "won",
        name: name,
        difficulty: state.difficulty,
        size: state.size,
        time: state.elapsed,
        shared: !!state.isShared,
      };
    } else if (lost) {
      info = name + " - " + t("youLost") + " - " + diffName + " " + sizeName;
      payload = {
        type: "lost",
        name: name,
        difficulty: state.difficulty,
        size: state.size,
        shared: !!state.isShared,
      };
    } else {
      info = name + " " + t("updateQuit") + " - " + diffName + " " + sizeName;
      payload = {
        type: "quit",
        name: name,
        difficulty: state.difficulty,
        size: state.size,
        shared: !!state.isShared,
      };
    }
    global.webxdc.sendUpdate({ payload: payload, info: info }, info);
  }

  function quitGame() {
    endGame(false, true, false);
  }

  function isValidPlacement(board, size, row, col, symbol) {
    for (let c = 0; c < size; c++) {
      if (c !== col && board[row][c] === symbol) return false;
    }
    for (let r = 0; r < size; r++) {
      if (r !== row && board[r][col] === symbol) return false;
    }
    const region = regionOfFast(row, col);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (r === row && c === col) continue;
        if (regionOfFast(r, c) === region && board[r][c] === symbol)
          return false;
      }
    }
    return true;
  }

  // ---- Rendering (incremental) ----

  function requestRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(function () {
      renderQueued = false;
      renderBoardIncremental();
      renderNumberRow();
      renderActions();
    });
  }

  function renderGame() {
    const t = global.i18n.t;
    const app = document.getElementById("app");
    app.innerHTML = `
      <div id="game-screen" class="screen">
        <div class="game-topbar">
          <button id="btn-menu" class="icon-btn" title="${t("menu")}">⋮</button>
          <div class="topbar-center">
            <button id="btn-pause" class="icon-btn">${t("pause")}</button>
            <span id="timer-display" class="timer-display"></span>
          </div>
          <button id="btn-reset" class="icon-btn" title="${t("reset")}">↻</button>
        </div>
        <div id="menu-dropdown" class="menu-dropdown hidden">
          <button id="menu-quit" class="menu-quit-btn">${t("quit")}</button>
          <button id="menu-settings">${t("settings")}</button>
          <button id="menu-copy">${t("copy")}</button>
        </div>
        <div id="board-wrapper" class="board-wrapper">
          <div id="sudoku-board" class="sudoku-board"></div>
          <div id="pause-overlay" class="pause-overlay" style="display:none;">
            <div class="pause-text">${t("paused")}</div>
          </div>
        </div>
        <div id="number-row" class="number-row"></div>
        <div id="action-row" class="action-row">
          <button id="btn-undo" class="action-btn">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="m 5 2 c -0.265625 0 -0.519531 0.105469 -0.707031 0.292969 l -4 4 c -0.3906252 0.390625 -0.3906252 1.023437 0 1.414062 l 4 4 c 0.390625 0.390625 1.023437 0.390625 1.414062 0 s 0.390625 -1.023437 0 -1.414062 l -2.292969 -2.292969 h 8.585938 c 1.117188 0 2 0.882812 2 2 s -0.882812 2 -2 2 c -0.550781 0 -1 0.449219 -1 1 s 0.449219 1 1 1 c 2.195312 0 4 -1.800781 4 -4 s -1.804688 -4 -4 -4 h -8.585938 l 2.292969 -2.292969 c 0.390625 -0.390625 0.390625 -1.023437 0 -1.414062 c -0.1875 -0.1875 -0.441406 -0.292969 -0.707031 -0.292969 z m 0 0" fill="#222222"/></svg>
          </button>
          <button id="btn-hint" class="action-btn">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="m 7.980469 0.0078125 c -0.429688 0 -0.8125 0.2734375 -0.949219 0.6835935 l -1.449219 4.339844 l -4.589843 -0.015625 c -0.9804692 -0.003906 -1.382813 1.257813 -0.582032 1.820313 l 3.625 2.554687 l -1.5 4.285156 c -0.316406 0.902344 0.6875 1.691407 1.492188 1.171875 l 4.003906 -2.59375 l 3.894531 2.585938 c 0.800781 0.53125 1.816407 -0.257813 1.5 -1.160156 l -1.503906 -4.289063 l 3.644531 -2.578125 c 0.789063 -0.5625 0.394532 -1.808594 -0.574218 -1.8125 l -4.660157 -0.015625 l -1.402343 -4.285156 c -0.132813 -0.410157 -0.515626 -0.6875002 -0.949219 -0.6914065 z m 0 0" fill="#222222"/></svg>
          </button>
          <button id="btn-note" class="action-btn">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="m 11 0.976562 l -2 2 h 1.5 c 0.132812 0 0.257812 0.050782 0.351562 0.144532 l 1.984376 1.988281 c 0.09375 0.09375 0.148437 0.21875 0.148437 0.351563 v 1.589843 l 2.074219 -2.074219 v -1.941406 l -2.058594 -2.058594 z m -3 3 l -7 7 v 4 h 4.058594 l 6.925781 -6.925781 v -2.382812 l -1.691406 -1.691407 z m 0 0" fill="#222222"/></svg>
          </button>
          <button id="btn-erase" class="action-btn">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="m 8.613281 1.03125 c -0.511719 0 -1.027343 0.195312 -1.421875 0.589844 l -6.554687 6.554687 c -0.789063 0.789063 -0.789063 2.058594 0 2.847657 l 3.683593 3.683593 c 0.1875 0.1875 0.441407 0.292969 0.707032 0.292969 h 10.4375 c 0.277344 0 0.5 -0.222656 0.5 -0.5 s -0.222656 -0.5 -0.5 -0.5 h -4.390625 l 4.289062 -4.207031 c 0.789063 -0.789063 0.789063 -2.058594 0 -2.847657 l -5.320312 -5.320312 s 0 -0.003906 -0.003907 -0.003906 c -0.394531 -0.394532 -0.910156 -0.589844 -1.425781 -0.589844 z m 0 1.992188 c 0.003907 0.003906 0.003907 0.003906 0.003907 0 v 0.007812 h 0.003906 c 0.003906 0.003906 0.003906 0.003906 0.007812 0.007812 l 5.316406 5.316407 c 0.003907 0.003906 0.011719 0.007812 0.011719 0.007812 v 0.007813 l -3.472656 3.40625 l -5.320313 -5.300782 l 3.441407 -3.4375 c 0.003906 -0.003906 0.007812 -0.011718 0.007812 -0.011718 z m -4.15625 4.164062 l 5.3125 5.292969 l -0.53125 0.519531 h -3.796875 l -3.390625 -3.386719 c -0.003906 -0.007812 -0.007812 -0.011719 -0.011719 -0.011719 v -0.003906 c 0.003907 0 0.007813 -0.003906 0.011719 -0.007812 z m 0 0"/><path d="m 4.457031 7.1875 l 5.3125 5.292969 l -0.53125 0.519531 h -3.796875 l -3.390625 -3.386719 c -0.003906 -0.007812 -0.007812 -0.011719 -0.011719 -0.011719 v -0.003906 h 0.003907 s 0.003906 -0.003906 0.007812 -0.007812 z m 0 0" fill-opacity="0.329412"/></g></svg>
          </button>
        </div>
      </div>
    `;
    attachGameEvents();
    renderBoardFull();
    renderNumberRow();
    renderActions();
    updateTimerDisplay();
    updateConflicts();
  }

  function attachGameEvents() {
    document.getElementById("btn-menu").addEventListener("click", function (e) {
      e.stopPropagation();
      const dd = document.getElementById("menu-dropdown");
      dd.classList.toggle("hidden");
    });
    document.addEventListener("click", function () {
      const dd = document.getElementById("menu-dropdown");
      if (dd) dd.classList.add("hidden");
    });
    document.getElementById("menu-quit").addEventListener("click", quitGame);
    document
      .getElementById("menu-settings")
      .addEventListener("click", function () {
        // Pause timer when entering settings from game
        pauseTimer();
        global.app.showSettings(true);
      });
    document
      .getElementById("menu-copy")
      .addEventListener("click", copyToClipboard);
    document.getElementById("btn-pause").addEventListener("click", togglePause);
    document.getElementById("btn-reset").addEventListener("click", resetGame);
    document.getElementById("btn-undo").addEventListener("click", undo);
    document.getElementById("btn-hint").addEventListener("click", useHint);
    document
      .getElementById("btn-note")
      .addEventListener("click", toggleNoteMode);
    document
      .getElementById("btn-erase")
      .addEventListener("click", toggleEraseMode);
    // Hide bottom nav during game
    const nav = document.getElementById("bottom-nav");
    if (nav) nav.style.display = "none";
  }

  // Full board build (creates all DOM elements)
  function renderBoardFull() {
    const size = state.size;
    const boardEl = document.getElementById("sudoku-board");
    if (!boardEl) return;

    boardEl.style.gridTemplateColumns = "repeat(" + size + ", 1fr)";
    boardEl.style.gridTemplateRows = "repeat(" + size + ", 1fr)";
    boardEl.innerHTML = "";
    cellElements = [];

    for (let r = 0; r < size; r++) {
      const row = [];
      for (let c = 0; c < size; c++) {
        const cell = document.createElement("div");
        cell.className = "cell";
        cell.dataset.r = r;
        cell.dataset.c = c;
        cell.addEventListener("click", function () {
          selectCell(r, c);
        });
        boardEl.appendChild(cell);
        row.push(cell);
      }
      cellElements.push(row);
    }

    renderBoardIncremental();
  }

  // Incremental board update (only changes classes/content of existing cells)
  function renderBoardIncremental() {
    const size = state.size;
    const symbols = global.sudoku.getSymbols(size);
    const selected = state.selected;
    const selNum = state.selectedNumber;
    const conflicts = getConflicts();

    // Determine which cells to highlight for same-number
    // When a number is selected (either from number row or by tapping a given),
    // highlight only same-number cells. No row/col/region highlight.
    // When a cell is selected by tapping (no number selected), highlight row/col/region.
    const useNumberHighlight = selNum != null;
    const useCellHighlight = selected && selNum == null && !state.eraseMode;

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const cell = cellElements[r][c];
        const val = state.board[r][c];

        // Reset classes (keep cell, given, user-entry, result-cell)
        cell.classList.remove(
          "region-alt",
          "highlight",
          "selected",
          "same-number",
          "conflict",
        );

        // Region shading
        const regionIdx = regionOfFast(r, c);
        const blockRow = Math.floor(regionIdx / regionsPerRow);
        const blockCol = regionIdx % regionsPerRow;
        if (
          global.settings.get("regionColors") &&
          (blockRow + blockCol) % 2 === 1
        ) {
          cell.classList.add("region-alt");
        }

        // Highlighting logic
        if (useNumberHighlight) {
          // Only highlight same-number cells
          if (val !== 0 && val === selNum) {
            cell.classList.add("same-number");
          }
        } else if (useCellHighlight) {
          const sameRow = selected.r === r;
          const sameCol = selected.c === c;
          const sameRegion =
            regionOfFast(r, c) === regionOfFast(selected.r, selected.c);
          if (sameRow || sameCol || sameRegion) {
            cell.classList.add("highlight");
          }
          if (sameRow && sameCol) {
            cell.classList.add("selected");
          }
        }

        // Given vs user
        if (isGiven(r, c)) {
          cell.classList.add("given");
        } else if (val !== 0) {
          cell.classList.add("user-entry");
        }

        // Conflict
        if (conflicts.has(r + "," + c)) {
          cell.classList.add("conflict");
        }

        // Content
        if (val !== 0) {
          cell.textContent = val;
        } else {
          const notes = state.notes[r][c];
          if (notes.length > 0) {
            // Check if we need to rebuild note grid
            const existingGrid = cell.querySelector(".note-grid");
            if (!existingGrid || cell.dataset.notesSig !== notes.join(",")) {
              cell.textContent = "";
              const noteGrid = document.createElement("div");
              noteGrid.className = "note-grid";
              let noteCols, noteRows;
              if (size === 12) {
                noteCols = 4;
                noteRows = 3;
              } else if (size === 6) {
                noteCols = 3;
                noteRows = 2;
              } else {
                noteCols = 3;
                noteRows = 3;
              }
              noteGrid.style.gridTemplateColumns =
                "repeat(" + noteCols + ", 1fr)";
              noteGrid.style.gridTemplateRows = "repeat(" + noteRows + ", 1fr)";

              for (let i = 0; i < symbols.length; i++) {
                const sym = symbols[i];
                const ns = document.createElement("div");
                ns.className = "note-cell";
                if (notes.indexOf(sym) >= 0) {
                  ns.textContent = sym;
                  // Check if this note is wrong (conflicts with placed numbers)
                  if (noteIsWrong(r, c, sym)) {
                    ns.classList.add("note-wrong");
                  } else if (selNum === sym) {
                    ns.classList.add("note-highlight");
                  }
                }
                noteGrid.appendChild(ns);
              }
              cell.appendChild(noteGrid);
              cell.dataset.notesSig = notes.join(",");
            } else {
              // Update note-highlight/wrong classes on existing note cells
              const noteCells = existingGrid.querySelectorAll(".note-cell");
              noteCells.forEach(function (ns, i) {
                ns.classList.remove("note-highlight", "note-wrong");
                const sym = symbols[i];
                if (notes.indexOf(sym) >= 0) {
                  if (noteIsWrong(r, c, sym)) {
                    ns.classList.add("note-wrong");
                  } else if (selNum === sym) {
                    ns.classList.add("note-highlight");
                  }
                }
              });
            }
          } else {
            cell.textContent = "";
            delete cell.dataset.notesSig;
          }
        }
      }
    }
  }

  function renderNumberRow() {
    const size = state.size;
    const symbols = global.sudoku.getSymbols(size);
    const counts = getCounts();
    const numRow = document.getElementById("number-row");
    if (!numRow) return;
    numRow.innerHTML = "";

    const rows = size === 12 ? 2 : 1;
    const perRow = rows === 2 ? 6 : symbols.length;

    for (let row = 0; row < rows; row++) {
      const rowDiv = document.createElement("div");
      rowDiv.className = "number-sub-row";
      for (
        let i = row * perRow;
        i < (row + 1) * perRow && i < symbols.length;
        i++
      ) {
        const sym = symbols[i];
        const remaining = size - counts[sym];
        const btn = document.createElement("button");
        btn.className = "number-btn";
        if (remaining === 0) {
          btn.classList.add("complete");
          btn.disabled = true;
        }
        if (state.selectedNumber === sym) {
          btn.classList.add("selected-num");
        }
        btn.innerHTML =
          '<span class="num-symbol">' +
          sym +
          '</span><span class="num-count">' +
          remaining +
          "</span>";
        btn.addEventListener("click", function () {
          selectNumber(sym);
        });
        rowDiv.appendChild(btn);
      }
      numRow.appendChild(rowDiv);
    }
  }

  function renderActions() {
    const t = global.i18n.t;
    const noteBtn = document.getElementById("btn-note");
    const eraseBtn = document.getElementById("btn-erase");
    if (noteBtn) {
      // noteBtn.textContent = t("noteMode");
      noteBtn.classList.toggle("active", state.noteMode);
    }
    if (eraseBtn) {
      // eraseBtn.textContent = t("eraseMode");
      eraseBtn.classList.toggle("active", state.eraseMode);
    }
  }

  function copyToClipboard() {
    const text = global.sudoku.exportAsText(
      state.board,
      state.size,
      state.solution,
    );
    navigator.clipboard
      .writeText(text)
      .then(function () {
        alert(global.i18n.t("clipboardCopied"));
      })
      .catch(function () {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand("copy");
          alert(global.i18n.t("clipboardCopied"));
        } catch (e) {}
        document.body.removeChild(ta);
      });
  }

  // ---- Result screen ----

  function showResult() {
    const t = global.i18n.t;
    const app = document.getElementById("app");
    const won = state.won;
    const quit = state.quit;
    const lost = state.lost;

    const diffName = t(state.difficulty);
    const sizeName = state.size + "x" + state.size;
    const timeStr = formatTime(state.elapsed);

    let message;
    if (won) message = t("youWon");
    else if (lost) message = t("youLost");
    else message = t("youQuit");

    app.innerHTML = `
      <div id="result-screen" class="screen">
        <div class="result-topbar">
          <button id="btn-back-home" class="icon-btn">${t("back")}</button>
          ${quit || lost ? `<button id="btn-toggle-solved" class="icon-btn">${t("showSolved")}</button>` : ""}
        </div>
        <div id="result-board" class="sudoku-board result-board"></div>
        <div class="result-message">${message}</div>
        <div class="result-time">${timeStr}</div>
        <div class="chips-row">
          <div class="chip">${diffName} - ${sizeName}</div>
          <div class="chip">${t("hintsUsed")}: ${state.hintsUsed}</div>
          <div class="chip">${t("mistakes")}: ${state.mistakes}</div>
          <div class="chip">${t("notesCount")}: ${countTotalNotes()}</div>
        </div>
      </div>
    `;

    document
      .getElementById("btn-back-home")
      .addEventListener("click", function () {
        global.app.showHome();
      });

    let showSolved = false;
    if (quit || lost) {
      document
        .getElementById("btn-toggle-solved")
        .addEventListener("click", function () {
          showSolved = !showSolved;
          this.textContent = showSolved ? t("showMine") : t("showSolved");
          renderResultBoard(showSolved);
        });
    }

    renderResultBoard(false);
  }

  function countTotalNotes() {
    let count = 0;
    for (let r = 0; r < state.size; r++) {
      for (let c = 0; c < state.size; c++) {
        count += state.notes[r][c].length;
      }
    }
    return count;
  }

  function renderResultBoard(showSolved) {
    const size = state.size;
    const boardEl = document.getElementById("result-board");
    if (!boardEl) return;
    boardEl.style.gridTemplateColumns = "repeat(" + size + ", 1fr)";
    boardEl.style.gridTemplateRows = "repeat(" + size + ", 1fr)";
    boardEl.innerHTML = "";

    const displayBoard = showSolved ? state.solution : state.board;

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const cell = document.createElement("div");
        cell.className = "cell result-cell";
        const regionIdx = regionOfFast(r, c);
        const blockRow = Math.floor(regionIdx / regionsPerRow);
        const blockCol = regionIdx % regionsPerRow;
        if (
          global.settings.get("regionColors") &&
          (blockRow + blockCol) % 2 === 1
        ) {
          cell.classList.add("region-alt");
        }
        const val = displayBoard[r][c];
        if (val !== 0) {
          cell.textContent = val;
          if (isGiven(r, c)) {
            cell.classList.add("given");
          } else {
            cell.classList.add("user-entry");
          }
        }
        boardEl.appendChild(cell);
      }
    }
  }

  function getState() {
    return state;
  }

  function rerender() {
    if (state && state.finished) {
      showResult();
    } else if (state) {
      renderGame();
    }
  }

  // Called when returning from settings to game
  function resumeFromSettings() {
    if (!state || state.finished) return;
    resumeTimer();
  }

  global.game = {
    startGame: startGame,
    undo: undo,
    useHint: useHint,
    toggleNoteMode: toggleNoteMode,
    toggleEraseMode: toggleEraseMode,
    resetGame: resetGame,
    togglePause: togglePause,
    quitGame: quitGame,
    copyToClipboard: copyToClipboard,
    selectCell: selectCell,
    selectNumber: selectNumber,
    rerender: rerender,
    resumeFromSettings: resumeFromSettings,
    getState: getState,
    formatTime: formatTime,
    hasSavedGame: hasSavedGame,
    restoreGame: restoreGame,
    clearSave: clearSave,
  };
})(window);
