/**
 * Pure word-search grid generator.
 * Places each word horizontally or vertically (forward or reversed) and
 * prefers placements that overlap existing letters so words cross each other,
 * making the puzzle harder. Fills remaining cells with random A–Z letters.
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

const DIRECTIONS: Direction[] = ["H", "V"];

/**
 * Try several candidate placements and pick the one that overlaps the most
 * existing letters — so words cross each other instead of sitting in empty
 * space. Falls back to the first valid candidate if none overlap.
 */
function tryPlace(
  grid: string[][],
  rawWord: string,
  size: number,
  maxAttempts = 200,
): Placement | null {
  const word = normalize(rawWord);
  if (word.length < 2 || word.length > size) return null;

  let best: { placement: Placement; overlaps: number } | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const direction = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)]!;
    const reversed = Math.random() < 0.5;
    const maxRow = direction === "V" ? size - word.length : size - 1;
    const maxCol = direction === "H" ? size - word.length : size - 1;
    const row = Math.floor(Math.random() * (maxRow + 1));
    const col = Math.floor(Math.random() * (maxCol + 1));

    const placement: Placement = { word, row, col, direction, reversed };
    const cells = cellsFor(placement);
    let ok = true;
    let overlaps = 0;
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i]!;
      const letter = word[i]!;
      const existing = grid[cell.row]?.[cell.col];
      if (existing && existing !== "" && existing !== letter) {
        ok = false;
        break;
      }
      if (existing === letter) overlaps++;
    }
    if (!ok) continue;

    if (!best || overlaps > best.overlaps) {
      best = { placement, overlaps };
      // 2+ overlaps is already a juicy crossing — take it and move on so
      // generation stays fast.
      if (overlaps >= 2) break;
    }
  }

  if (!best) return null;
  const committedCells = cellsFor(best.placement);
  for (let i = 0; i < committedCells.length; i++) {
    const cell = committedCells[i]!;
    grid[cell.row]![cell.col] = best.placement.word[i]!;
  }
  return best.placement;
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
