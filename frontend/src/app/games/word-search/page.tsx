"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Eye,
  Heart,
  Loader2,
  RotateCcw,
  Search,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/shell/page-hero";
import {
  flashcardService,
  notebookService,
  vocabularyService,
} from "@/lib/services";
import type { Vocabulary } from "@/lib/types";
import { ApiError } from "@/lib/api";
import {
  cellsFor,
  generatePuzzle,
  lineLetters,
  matchWord,
  normalizeWord,
  type Placement,
  type WordSearchPuzzle,
} from "@/lib/word-search";

type Source = "deck" | "notebook" | "store";
const GRID_SIZE = 12;
const MIN_WORD_LEN = 3;
const MAX_WORD_LEN = GRID_SIZE;

interface WordItem {
  /** Vocabulary id, for adding to the notebook. */
  id: string;
  /** Normalized (uppercase, A–Z only). */
  upper: string;
  /** Original cased form for display in the panel. */
  display: string;
  /** Vietnamese meaning to reveal once found. */
  meaning: string;
}

export default function WordSearchPage() {
  const [source, setSource] = useState<Source>("store");
  const [loading, setLoading] = useState(true);
  const [puzzle, setPuzzle] = useState<WordSearchPuzzle | null>(null);
  const [items, setItems] = useState<WordItem[]>([]);
  const [found, setFound] = useState<Set<string>>(new Set());
  // Meanings the player chose to reveal (by upper) before finding the word.
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  // Notebook add state, keyed by vocabulary id.
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Set<string>>(new Set());

  // Drag selection state.
  const [start, setStart] = useState<{ row: number; col: number } | null>(null);
  const [hover, setHover] = useState<{ row: number; col: number } | null>(null);

  // Words used in recent puzzles (LRU) so "Lưới mới" doesn't repeat them.
  const recentWords = useRef<string[]>([]);

  const buildPuzzle = useCallback(async (src: Source) => {
    setLoading(true);
    setFound(new Set());
    setRevealed(new Set());
    setSaved(new Set());
    setSaving(new Set());
    setStart(null);
    setHover(null);
    try {
      let vocabs: Vocabulary[] = [];
      if (src === "deck") {
        const res = await flashcardService.deck({ page: 1, limit: 200 });
        vocabs = res.items
          .map((it) => it.vocabulary)
          .filter(Boolean) as Vocabulary[];
      } else if (src === "notebook") {
        const res = await notebookService.list(1, 200);
        vocabs = res.items
          .map((it) => it.vocabulary)
          .filter(Boolean) as Vocabulary[];
      } else {
        // Random words from the whole vocabulary store.
        vocabs = (await vocabularyService.sample(120)).filter(Boolean);
      }

      // Eligible words: 3–GRID_SIZE letters, A–Z only, no duplicates
      // (same normalized form keeps only the first occurrence).
      const seen = new Set<string>();
      const eligible = vocabs.filter((v) => {
        const u = normalizeWord(v.word);
        if (u.length < MIN_WORD_LEN || u.length > MAX_WORD_LEN) return false;
        if (seen.has(u)) return false;
        seen.add(u);
        return true;
      });

      // Prefer words not used in recent puzzles; fall back to recent ones
      // only if there aren't enough fresh words left.
      const recent = new Set(recentWords.current);
      const fresh = eligible.filter((v) => !recent.has(normalizeWord(v.word)));
      const stale = eligible.filter((v) => recent.has(normalizeWord(v.word)));
      const rand = () => Math.random() - 0.5;
      const pool = [...fresh.sort(rand), ...stale.sort(rand)];
      // Take up to 7 for a comfortable puzzle.
      const shuffled = pool.slice(0, 7);

      if (shuffled.length === 0) {
        setPuzzle(null);
        setItems([]);
        return;
      }

      const list: WordItem[] = shuffled.map((v) => ({
        id: v.id,
        upper: normalizeWord(v.word),
        display: v.word,
        meaning: v.meaning,
      }));
      const generated = generatePuzzle(
        list.map((l) => l.upper),
        GRID_SIZE,
      );
      // Keep only items actually placed in the puzzle so the panel matches.
      const placedSet = new Set(generated.placements.map((p) => p.word));
      const placedItems = list.filter((l) => placedSet.has(l.upper));
      setItems(placedItems);
      setPuzzle(generated);

      // Remember these words so the next "Lưới mới" avoids repeating them.
      // Cap the history at 60 so the pool can eventually recycle.
      recentWords.current = [
        ...placedItems.map((l) => l.upper),
        ...recentWords.current,
      ].slice(0, 60);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không tải được từ");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    buildPuzzle(source);
  }, [source, buildPuzzle]);

  const selection = useMemo(() => {
    if (!start || !hover || !puzzle) return null;
    return lineLetters(puzzle.grid, start, hover);
  }, [start, hover, puzzle]);

  const foundCells = useMemo(() => {
    if (!puzzle) return new Set<string>();
    const set = new Set<string>();
    for (const p of puzzle.placements) {
      if (found.has(p.word)) {
        for (const c of cellsFor(p)) set.add(`${c.row}-${c.col}`);
      }
    }
    return set;
  }, [puzzle, found]);

  const onPointerDown = (row: number, col: number) => {
    setStart({ row, col });
    setHover({ row, col });
  };
  const onPointerEnter = (row: number, col: number) => {
    if (start) setHover({ row, col });
  };
  const onPointerUp = () => {
    if (!start || !hover || !puzzle) {
      setStart(null);
      setHover(null);
      return;
    }
    const seg = lineLetters(puzzle.grid, start, hover);
    if (seg) {
      const upperWords = items.map((i) => i.upper);
      const hit = matchWord(seg.letters, upperWords);
      if (hit && !found.has(hit)) {
        setFound((s) => new Set(s).add(hit));
        const word = items.find((i) => i.upper === hit);
        toast.success(
          `Đúng rồi! "${word?.display ?? hit}" — ${word?.meaning ?? ""}`,
        );
      }
    }
    setStart(null);
    setHover(null);
  };

  const toggleReveal = (upper: string) => {
    setRevealed((s) => {
      const next = new Set(s);
      if (next.has(upper)) next.delete(upper);
      else next.add(upper);
      return next;
    });
  };

  const addToNotebook = async (w: WordItem) => {
    if (saving.has(w.id) || saved.has(w.id)) return;
    setSaving((s) => new Set(s).add(w.id));
    try {
      await notebookService.add(w.id);
      setSaved((s) => new Set(s).add(w.id));
      toast.success(`Đã thêm "${w.display}" vào sổ tay`);
    } catch (e) {
      toast.error(
        e instanceof ApiError ? e.message : "Không thêm được vào sổ tay",
      );
    } finally {
      setSaving((s) => {
        const next = new Set(s);
        next.delete(w.id);
        return next;
      });
    }
  };

  const allFound = items.length > 0 && found.size >= items.length;

  return (
    <div
      className="mx-auto max-w-apple-grid px-md py-lg md:px-lg"
      onMouseUp={onPointerUp}
      onMouseLeave={onPointerUp}
      onTouchEnd={onPointerUp}
    >
      <PageHero
        eyebrow="Tìm từ ô chữ"
        title="Word Search"
        accent="Search"
        description={`Tìm các từ ẩn theo hàng / cột (xuôi hoặc ngược) — các từ có thể đè chéo lên nhau. Lưới sinh ngẫu nhiên từ ${source === "deck" ? "deck Flashcard của bạn" : source === "notebook" ? "Sổ tay của bạn" : "kho từ vựng"}.`}
        icon={Search}
        tone="violet"
        decorVariant="playful"
        backTo={{ href: "/games", label: "Trò chơi" }}
        actions={
          <>
            <div className="flex gap-1 rounded-apple-pill bg-muted ">
              <SourceTab
                active={source === "deck"}
                onClick={() => setSource("deck")}
              >
                Từ deck
              </SourceTab>
              <SourceTab
                active={source === "notebook"}
                onClick={() => setSource("notebook")}
              >
                Từ sổ tay
              </SourceTab>
              <SourceTab
                active={source === "store"}
                onClick={() => setSource("store")}
              >
                Ngẫu nhiên
              </SourceTab>
            </div>
            <Button
              onClick={() => buildPuzzle(source)}
              className="gap-2 bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white hover:from-violet-600 hover:to-fuchsia-600 border-0 shadow-md shadow-fuchsia-500/25"
            >
              <RotateCcw className="size-4" />
              Lưới mới
            </Button>
          </>
        }
      />

      {loading && (
        <p className="mt-lg text-body text-muted-foreground">
          Đang sinh lưới...
        </p>
      )}

      {!loading && !puzzle && (
        <div className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
          <p className="text-body text-muted-foreground">
            Chưa có đủ từ A–Z trong{" "}
            {source === "deck"
              ? "deck của bạn"
              : source === "notebook"
                ? "sổ tay của bạn"
                : "kho từ vựng"}{" "}
            để sinh lưới. Thêm vài từ vựng (3 chữ trở lên) rồi quay lại.
          </p>
        </div>
      )}

      {!loading && puzzle && (
        <section className="mt-lg grid gap-lg lg:grid-cols-[1fr_280px]">
          <div className="rounded-apple-lg border border-apple-hairline bg-background p-md select-none">
            <div
              className="grid w-full max-w-[480px] mx-auto touch-none"
              style={{
                gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))`,
              }}
              onTouchMove={(e) => {
                // Prevent the page from scrolling while swiping to select.
                // React touch listeners are passive, so preventing default on
                // the cell buttons alone is unreliable on mobile.
                const t = e.touches[0];
                if (!t) return;
                const el = document.elementFromPoint(
                  t.clientX,
                  t.clientY,
                ) as HTMLElement | null;
                const data = el?.dataset?.cell;
                if (data) {
                  const [rr, cc] = data.split("-").map(Number);
                  if (rr !== undefined && cc !== undefined)
                    onPointerEnter(rr, cc);
                }
              }}
            >
              {puzzle.grid.flatMap((row, r) =>
                row.map((letter, c) => {
                  const isFound = foundCells.has(`${r}-${c}`);
                  const inSel = selection?.cells.some(
                    (cell) => cell.row === r && cell.col === c,
                  );
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onMouseDown={() => onPointerDown(r, c)}
                      onMouseEnter={() => onPointerEnter(r, c)}
                      onTouchStart={() => onPointerDown(r, c)}
                      data-cell={`${r}-${c}`}
                      className={`aspect-square flex items-center justify-center border border-border/40 text-button-utility font-semibold uppercase transition-colors touch-none ${
                        isFound
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : inSel
                            ? "bg-primary/15 text-primary"
                            : "bg-background text-foreground/80 hover:bg-muted"
                      }`}
                    >
                      {letter}
                    </button>
                  );
                }),
              )}
            </div>
          </div>

          <aside className="rounded-apple-lg border border-apple-hairline bg-background p-md">
            <h2 className="text-tagline">
              Từ cần tìm ({found.size}/{items.length})
            </h2>
            <ul className="mt-md space-y-2">
              {items.map((w) => {
                const done = found.has(w.upper);
                const showMeaning = done || revealed.has(w.upper);
                const isSaving = saving.has(w.id);
                const isSaved = saved.has(w.id);
                return (
                  <li key={w.upper} className="flex items-start gap-2">
                    {done ? (
                      <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                    ) : (
                      <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-border" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span
                        className={`font-medium ${done ? "text-muted-foreground line-through" : ""}`}
                      >
                        {w.display}
                      </span>
                      {showMeaning && (
                        <span className="block text-fine-print text-muted-foreground">
                          {w.meaning}
                        </span>
                      )}
                    </span>
                    {!done && (
                      <button
                        type="button"
                        onClick={() => toggleReveal(w.upper)}
                        title={
                          revealed.has(w.upper) ? "Ẩn nghĩa" : "Hiện nghĩa"
                        }
                        aria-label={
                          revealed.has(w.upper) ? "Ẩn nghĩa" : "Hiện nghĩa"
                        }
                        className={`shrink-0 rounded-apple-md p-1 transition-colors hover:bg-muted ${
                          revealed.has(w.upper)
                            ? "text-primary"
                            : "text-muted-foreground"
                        }`}
                      >
                        <Eye className="size-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => addToNotebook(w)}
                      disabled={isSaving || isSaved}
                      title={isSaved ? "Đã có trong sổ tay" : "Thêm vào sổ tay"}
                      aria-label={
                        isSaved ? "Đã có trong sổ tay" : "Thêm vào sổ tay"
                      }
                      className={`shrink-0 rounded-apple-md p-1 transition-colors hover:bg-muted disabled:cursor-default ${
                        isSaved
                          ? "text-red-600"
                          : "text-muted-foreground hover:text-primary"
                      }`}
                    >
                      {isSaving ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : isSaved ? (
                        <Heart className="size-4" />
                      ) : (
                        <Heart className="size-4" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            {allFound && (
              <motion.div
                initial={{ y: 8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="mt-md rounded-apple-md bg-primary/10 p-md text-center"
              >
                <Trophy className="mx-auto size-6 text-primary" />
                <p className="mt-2 text-body-strong text-primary">Tuyệt vời!</p>
                <p className="text-caption text-muted-foreground">
                  Bạn đã tìm hết các từ.
                </p>
                <Button
                  size="sm"
                  onClick={() => buildPuzzle(source)}
                  className="mt-md gap-2"
                >
                  <RotateCcw className="size-3.5" />
                  Chơi lại
                </Button>
              </motion.div>
            )}
          </aside>
        </section>
      )}
    </div>
  );
}

function SourceTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-apple-pill px-3 py-1.5 text-button-utility transition-colors active:scale-95 ${
        active
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground"
      }`}
    >
      {children}
    </button>
  );
}

// Suppress lint for an unused helper kept for future tracker UIs.
export type { Placement };
