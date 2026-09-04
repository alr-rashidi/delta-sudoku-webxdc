<p align="center">
  <img src="./icon.png" alt="icon">
</p>
<h1 align="center">Delta Sudoku</h1>

**Delta Sudoku** is a [webxdc](https://webxdc.org) app that runs inside **Delta Chat**, letting you play and share Sudoku puzzles with your chat members:

- 🧩 **Three board sizes** — Play 6×6, 9×9 or 12×12 puzzles (12×12 uses digits 1–9 plus A, B, C)
- 🎯 **Four difficulties** — Easy, Medium, Hard and Challenge, each with a different number of given clues
- ✏️ **Notes, eraser & undo** — Jot candidate notes, erase entries, and undo any action
- 💡 **Hints** — Fill in the correct number for the selected cell (can be disabled for a strict game)
- ⏱️ **Timer** — Track your solve time, or hide it
- ❌ **Lose after 3 mistakes** — Optional hardcore mode that ends the game after three wrong entries
- 🎨 **Region colors & conflict highlighting** — Alternating region shading and instant highlighting of conflicting entries
- 🔁 **Auto-clean notes** — Placing a number automatically removes it from the notes of its row, column and region
- 📊 **Leaderboard** — Every player's win or loss is broadcast to the chat; sort results by fastest solve time and filter by size, difficulty or shared puzzles
- 🔗 **Share a puzzle** — Package the app with a fresh puzzle inside and send it to a chat; everyone who opens it plays the same puzzle
- 📝 **Copy as text** — Export the board as an ASCII grid to the clipboard
- 🖥️ **Result screen** — Review your board or flip to the solved solution, with stats on hints, mistakes and notes
- 💾 **Auto-resume** — An in-progress game is saved locally and restored when you reopen the app
- 🌐 **Multi-language support** — All UI text is managed through i18n files
- 🎨 **Light & dark themes**

## Screenshot

![home](./git-assets/home.webp) ![in-game](./git-assets/in-game.webp)

## Development

The app is plain HTML/CSS/JS with no build step. Open `index.html` directly in a browser to develop — outside Delta Chat a built-in `webxdc` fallback kicks in, so the app works with `localStorage` persistence and sharing simply becomes a file download.

To test real chat integration, you have two options:
1. Run /git-assets/make-xdc.sh and it will create /temp/app.xdc
2. Package the app directory into a `.zip` archive, rename the extension to `.xdc`, and send it into any supported messenger(like DeltaChat).

### Adding a language

Add a new dictionary entry in `/scripts/i18n.js` (copy the `en` block and translate the strings).
