/**
 * Pure word-search grid generator.
 * Places each word in a random horizontal/vertical direction (forward or
 * reverse) at random positions until placed or `maxAttempts` is exhausted.
 * Fills remaining cells with random uppercase A–Z letters.
 *
 * Lives in `lib/` (no React) so the page component stays focused on UI.
 */

export type Direction = "H" | "V";
export interface Placement {
  word: string;
  /** Row index of the first letter. */
  row: number;
  /** Column index of the first letter. */
  col: number;
  direction: Direction;
  reversed: boolean;
}

export interface WordSearchPuzzle {
  size: number;
  /** size×size matrix of uppercase letters. */
  grid: string[][];
  /** Words actually placed (some may be skipped if they don't fit). */
  placements: Placement[];
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function randomChar(): string {
  return ALPHABET[Math.floor(Math.random() * ALPHABET.length)]!;
}

function normalize(word: string): string {
  return word
    .toUpperCase()
    .replace(/[^A-Z]/g, ""); // Strip spaces, punctuation, diacritics.
}

/**
 * Returns a list of (row, col) cells the placed word occupies.
 * Direction is `H` = horizontal (column increments) or `V` = vertical.
 */
export function cellsFor(p: Placement): { row: number; col: number }[] {
  const cells: { row: number; col: number }[] = [];
  for (let i = 0; i < p.word.length; i++) {
    const offset = p.reversed ? p.word.length - 1 - i : i;
    cells.push({
      row: p.direction === "V" ? p.row + offset : p.row,
      col: p.direction === "H" ? p.col + offset : p.col,
    });
  }
  return cells;
}

function tryPlace(
  grid: string[][],
  rawWord: string,
  size: number,
  maxAttempts = 80,
): Placement | null {
  const word = normalize(rawWord);
  if (word.length < 2 || word.length > size) return null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const direction: Direction = Math.random() < 0.5 ? "H" : "V";
    const reversed = Math.random() < 0.5;
    const maxRow = direction === "V" ? size - word.length : size - 1;
    const maxCol = direction === "H" ? size - word.length : size - 1;
    const row = Math.floor(Math.random() * (maxRow + 1));
    const col = Math.floor(Math.random() * (maxCol + 1));

    // Check fit — cells must be empty or already match the letter we want.
    const placement: Placement = { word, row, col, direction, reversed };
    const cells = cellsFor(placement);
    let ok = true;
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i]!;
      const letter = word[i]!;
      const existing = grid[cell.row]?.[cell.col];
      if (existing && existing !== "" && existing !== letter) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    // Commit.
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i]!;
      grid[cell.row]![cell.col] = word[i]!;
    }
    return placement;
  }
  return null;
}

export function generatePuzzle(
  words: string[],
  size = 12,
): WordSearchPuzzle {
  const grid: string[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ""),
  );

  // Place the longest words first — they're hardest to fit.
  const sorted = [...new Set(words.map(normalize))]
    .filter((w) => w.length >= 2 && w.length <= size)
    .sort((a, b) => b.length - a.length);

  const placements: Placement[] = [];
  for (const w of sorted) {
    const p = tryPlace(grid, w, size);
    if (p) placements.push(p);
  }

  // Fill empties with random letters so words blend in.
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!grid[r]![c]) grid[r]![c] = randomChar();
    }
  }

  return { size, grid, placements };
}

/**
 * Given a selection (start + end cell), if the cells form a valid straight
 * line (same row, same column), return the letters along that line — else null.
 */
export function lineLetters(
  grid: string[][],
  start: { row: number; col: number },
  end: { row: number; col: number },
): { letters: string; cells: { row: number; col: number }[] } | null {
  if (start.row === end.row) {
    const r = start.row;
    const [c1, c2] = start.col < end.col ? [start.col, end.col] : [end.col, start.col];
    const cells: { row: number; col: number }[] = [];
    let letters = "";
    for (let c = c1; c <= c2; c++) {
      cells.push({ row: r, col: c });
      letters += grid[r]?.[c] ?? "";
    }
    return { letters, cells };
  }
  if (start.col === end.col) {
    const c = start.col;
    const [r1, r2] = start.row < end.row ? [start.row, end.row] : [end.row, start.row];
    const cells: { row: number; col: number }[] = [];
    let letters = "";
    for (let r = r1; r <= r2; r++) {
      cells.push({ row: r, col: c });
      letters += grid[r]?.[c] ?? "";
    }
    return { letters, cells };
  }
  return null;
}

/** Match `letters` (forward and reversed) against the placed words list. */
export function matchWord(
  letters: string,
  words: string[],
): string | null {
  const reversed = letters.split("").reverse().join("");
  for (const w of words) {
    const upper = normalize(w);
    if (upper === letters || upper === reversed) return upper;
  }
  return null;
}

export { normalize as normalizeWord };
