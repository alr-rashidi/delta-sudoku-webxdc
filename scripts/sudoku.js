// sudoku.js - generator, solver, validator for 6x6, 9x9, 12x12
(function (global) {
  "use strict";

  // Symbol sets per size
  const SYMBOLS = {
    6: ["1", "2", "3", "4", "5", "6"],
    9: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
    12: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "A", "B", "C"],
  };

  // Region (block) dimensions: [rows, cols]
  const REGIONS = {
    6: [2, 3], // 2 rows x 3 cols = 6 cells per block, 3 blocks across, 2 down
    9: [3, 3],
    12: [3, 4], // 3 rows x 4 cols = 12 cells per block
  };

  function getSymbols(size) {
    return SYMBOLS[size] || SYMBOLS[9];
  }

  function getRegionDims(size) {
    return REGIONS[size] || REGIONS[9];
  }

  // Build list of cells in each region for a given size
  function buildRegions(size) {
    const [br, bc] = getRegionDims(size);
    const regions = [];
    const numRegions = size; // always size regions
    for (let r = 0; r < numRegions; r++) {
      regions.push([]);
    }
    const regionsPerRow = size / bc; // number of blocks per row
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const blockRow = Math.floor(row / br);
        const blockCol = Math.floor(col / bc);
        const regionIndex = blockRow * regionsPerRow + blockCol;
        regions[regionIndex].push([row, col]);
      }
    }
    return regions;
  }

  function regionOf(size, row, col) {
    const [br, bc] = getRegionDims(size);
    const regionsPerRow = size / bc;
    const blockRow = Math.floor(row / br);
    const blockCol = Math.floor(col / bc);
    return blockRow * regionsPerRow + blockCol;
  }

  // Create empty board (size x size) filled with 0 (empty)
  function emptyBoard(size) {
    const board = [];
    for (let i = 0; i < size; i++) {
      board.push(new Array(size).fill(0));
    }
    return board;
  }

  // Check if placing symbol at row,col is valid
  function isValid(board, size, row, col, symbol) {
    const symbols = getSymbols(size);
    for (let c = 0; c < size; c++) {
      if (board[row][c] === symbol) return false;
    }
    for (let r = 0; r < size; r++) {
      if (board[r][col] === symbol) return false;
    }
    const [br, bc] = getRegionDims(size);
    const regionsPerRow = size / bc;
    const blockRow = Math.floor(row / br);
    const blockCol = Math.floor(col / bc);
    const startRow = blockRow * br;
    const startCol = blockCol * bc;
    for (let r = startRow; r < startRow + br; r++) {
      for (let c = startCol; c < startCol + bc; c++) {
        if (board[r][c] === symbol) return false;
      }
    }
    return true;
  }

  // Fill board completely (used as basis for generation) using backtracking + randomization
  function fillBoard(board, size) {
    const symbols = getSymbols(size);
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (board[row][col] === 0) {
          // shuffle symbols
          const shuffled = symbols.slice();
          for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
          }
          for (const sym of shuffled) {
            if (isValid(board, size, row, col, sym)) {
              board[row][col] = sym;
              if (fillBoard(board, size)) return true;
              board[row][col] = 0;
            }
          }
          return false;
        }
      }
    }
    return true;
  }

  // Count solutions (up to limit) to ensure unique solution
  function countSolutions(board, size, limit) {
    const symbols = getSymbols(size);
    let count = 0;
    function solve() {
      if (count >= limit) return;
      for (let row = 0; row < size; row++) {
        for (let col = 0; col < size; col++) {
          if (board[row][col] === 0) {
            for (const sym of symbols) {
              if (isValid(board, size, row, col, sym)) {
                board[row][col] = sym;
                solve();
                board[row][col] = 0;
                if (count >= limit) return;
              }
            }
            return;
          }
        }
      }
      count++;
    }
    solve();
    return count;
  }

  // Difficulty: number of clues to keep (approx)
  // total cells = size*size
  const CLUE_COUNTS = {
    6: { easy: 18, medium: 14, hard: 11, challenge: 9 },
    9: { easy: 45, medium: 38, hard: 32, challenge: 27 },
    12: { easy: 80, medium: 68, hard: 56, challenge: 48 },
  };

  // Generate a puzzle: returns { solution: board, puzzle: board }
  function generate(size, difficulty) {
    const solution = emptyBoard(size);
    fillBoard(solution, size);

    const puzzle = solution.map(function (row) {
      return row.slice();
    });

    const totalCells = size * size;
    const targetClues = (CLUE_COUNTS[size] && CLUE_COUNTS[size][difficulty]) || Math.floor(totalCells * 0.5);
    const cellsToRemove = totalCells - targetClues;

    // Create list of all cell positions and shuffle
    const positions = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        positions.push([r, c]);
      }
    }
    for (let i = positions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [positions[i], positions[j]] = [positions[j], positions[i]];
    }

    let removed = 0;
    for (const [r, c] of positions) {
      if (removed >= cellsToRemove) break;
      const backup = puzzle[r][c];
      puzzle[r][c] = 0;
      // For performance, we don't always check uniqueness on larger boards
      // For 6x6 and 9x9 we check uniqueness; for 12x12 we skip (too slow)
      if (size <= 9) {
        const testBoard = puzzle.map(function (row) {
          return row.slice();
        });
        const solutions = countSolutions(testBoard, size, 2);
        if (solutions !== 1) {
          puzzle[r][c] = backup; // revert
        } else {
          removed++;
        }
      } else {
        removed++;
      }
    }

    return { solution: solution, puzzle: puzzle };
  }

  // Validate the full board: returns set of conflicting cell keys "r,c"
  function findConflicts(board, size) {
    const conflicts = new Set();
    const symbols = getSymbols(size);

    // rows
    for (let r = 0; r < size; r++) {
      const seen = {};
      for (let c = 0; c < size; c++) {
        const v = board[r][c];
        if (v === 0) continue;
        if (seen[v] != null) {
          conflicts.add(r + "," + c);
          conflicts.add(r + "," + seen[v]);
        } else {
          seen[v] = c;
        }
      }
    }
    // cols
    for (let c = 0; c < size; c++) {
      const seen = {};
      for (let r = 0; r < size; r++) {
        const v = board[r][c];
        if (v === 0) continue;
        if (seen[v] != null) {
          conflicts.add(r + "," + c);
          conflicts.add(seen[v] + "," + c);
        } else {
          seen[v] = r;
        }
      }
    }
    // regions
    const regions = buildRegions(size);
    for (const region of regions) {
      const seen = {};
      for (const [r, c] of region) {
        const v = board[r][c];
        if (v === 0) continue;
        const key = r + "," + c;
        if (seen[v] != null) {
          conflicts.add(key);
          conflicts.add(seen[v]);
        } else {
          seen[v] = key;
        }
      }
    }
    return conflicts;
  }

  // Check if board is complete and correct
  function isComplete(board, size, solution) {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (board[r][c] === 0) return false;
        if (solution && board[r][c] !== solution[r][c]) return false;
      }
    }
    // Also check no conflicts even if matches solution (should be fine)
    const conflicts = findConflicts(board, size);
    return conflicts.size === 0;
  }

  // Count how many times each symbol appears in the board (non-zero)
  function symbolCounts(board, size) {
    const symbols = getSymbols(size);
    const counts = {};
    symbols.forEach(function (s) {
      counts[s] = 0;
    });
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const v = board[r][c];
        if (v !== 0 && counts[v] != null) counts[v]++;
      }
    }
    return counts;
  }

  // Export puzzle as pretty text for clipboard
  function exportAsText(board, size, solution) {
    const symbols = getSymbols(size);
    const [br, bc] = getRegionDims(size);
    const regionsPerRow = size / bc;
    const cellWidth = size === 12 ? 2 : 1;
    const sep = size === 12 ? " " : " ";

    function pad(s) {
      s = String(s);
      if (s.length < cellWidth) return " ".repeat(cellWidth - s.length) + s;
      return s;
    }

    let lines = [];
    function makeLine(row) {
      let str = "";
      for (let c = 0; c < size; c++) {
        if (c > 0 && c % bc === 0) str += "|";
        const v = row[c];
        str += pad(v === 0 ? "." : v) + sep;
      }
      return str.trimEnd();
    }

    for (let r = 0; r < size; r++) {
      if (r > 0 && r % br === 0) {
        // separator line
        let sepLine = "";
        for (let c = 0; c < size; c++) {
          if (c > 0 && c % bc === 0) sepLine += "+";
          sepLine += "-".repeat(cellWidth) + sep;
        }
        lines.push(sepLine.trimEnd());
      }
      lines.push(makeLine(board[r]));
    }
    return lines.join("\n");
  }

  global.sudoku = {
    getSymbols: getSymbols,
    getRegionDims: getRegionDims,
    buildRegions: buildRegions,
    regionOf: regionOf,
    emptyBoard: emptyBoard,
    isValid: isValid,
    generate: generate,
    findConflicts: findConflicts,
    isComplete: isComplete,
    symbolCounts: symbolCounts,
    exportAsText: exportAsText,
  };
})(window);
