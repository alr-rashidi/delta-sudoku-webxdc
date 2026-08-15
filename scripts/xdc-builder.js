// xdc-builder.js - builds a new .xdc (zip with deflate) in-browser using fflate
(function(global) {
  "use strict";

  // Files that make up the app. These are fetched at runtime from the current
  // origin so the generated .xdc is a standalone copy of the app.
  const APP_FILES = [
    "index.html",
    "style.css",
    "scripts/game.js",
    "scripts/i18n.js",
    "scripts/main.js",
    "scripts/settings.js",
    "scripts/sudoku.js",
    "scripts/xdc-builder.js",
    "webxdc.js",
    "libraries/fflate.js",
    "manifest.toml",
    "icon.png",
  ];

  async function fetchFile(path) {
    const resp = await fetch(path);
    if (!resp.ok)
      throw new Error("Failed to fetch " + path + ": " + resp.status);
    const text = await resp.text();
    return new TextEncoder().encode(text);
  }

  async function fetchBinary(path) {
    const resp = await fetch(path);
    if (!resp.ok)
      throw new Error("Failed to fetch " + path + ": " + resp.status);
    const buf = await resp.arrayBuffer();
    return new Uint8Array(buf);
  }

  // Build a .xdc Blob containing the app files + puzzle.json
  async function buildXdc(puzzleData) {
    const fflate = global.fflate;
    if (!fflate) throw new Error("fflate not loaded");

    const files = {};

    // Fetch all app files
    for (const path of APP_FILES) {
      try {
        if (path.endsWith(".png") || path.endsWith(".jpg")) {
          files[path] = await fetchBinary(path);
        } else {
          files[path] = await fetchFile(path);
        }
      } catch (e) {
        // Skip files that don't exist (e.g. icon)
        console.warn("Skipping " + path + ": " + e.message);
      }
    }

    // Try to fetch icon
    try {
      files["icon.png"] = await fetchBinary("icon.png");
    } catch (e) {
      // no icon, fine
    }

    // Add puzzle.json
    files["puzzle.json"] = new TextEncoder().encode(JSON.stringify(puzzleData));

    // zipSync uses deflate compression by default
    const zipped = fflate.zipSync(files, { level: 6 });
    return new Blob([zipped], { type: "application/zip" });
  }

  // Load puzzle.json from current page (if this instance was opened from a shared .xdc)
  async function loadPuzzleJson() {
    try {
      const resp = await fetch("puzzle.json");
      if (!resp.ok) return null;
      return await resp.json();
    } catch (e) {
      return null;
    }
  }

  global.xdcBuilder = {
    buildXdc: buildXdc,
    loadPuzzleJson: loadPuzzleJson,
    APP_FILES: APP_FILES,
  };
})(window);
