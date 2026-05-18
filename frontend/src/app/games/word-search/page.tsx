"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Check, RotateCcw, Search, Trophy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/shell/page-hero";
import { flashcardService, notebookService } from "@/lib/services";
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

type Source = "deck" | "notebook";
const GRID_SIZE = 12;
const MIN_WORD_LEN = 3;
const MAX_WORD_LEN = GRID_SIZE;

interface WordItem {
  /** Normalized (uppercase, A–Z only). */
  upper: string;
  /** Original cased form for display in the panel. */
  display: string;
  /** Vietnamese meaning to reveal once found. */
  meaning: string;
}

export default function WordSearchPage() {
  const [source, setSource] = useState<Source>("deck");
  const [loading, setLoading] = useState(true);
  const [puzzle, setPuzzle] = useState<WordSearchPuzzle | null>(null);
  const [items, setItems] = useState<WordItem[]>([]);
  const [found, setFound] = useState<Set<string>>(new Set());

  // Drag selection state.
  const [start, setStart] = useState<{ row: number; col: number } | null>(null);
  const [hover, setHover] = useState<{ row: number; col: number } | null>(null);

  const buildPuzzle = useCallback(
    async (src: Source) => {
      setLoading(true);
      setFound(new Set());
      setStart(null);
      setHover(null);
      try {
        let vocabs: Vocabulary[] = [];
        if (src === "deck") {
          const res = await flashcardService.deck({ page: 1, limit: 200 });
          vocabs = res.items
            .map((it) => it.vocabulary)
            .filter(Boolean) as Vocabulary[];
        } else {
          const res = await notebookService.list(1, 200);
          vocabs = res.items
            .map((it) => it.vocabulary)
            .filter(Boolean) as Vocabulary[];
        }

        // Eligible words: 3–GRID_SIZE letters, A–Z only.
        const eligible = vocabs.filter((v) => {
          const u = normalizeWord(v.word);
          return u.length >= MIN_WORD_LEN && u.length <= MAX_WORD_LEN;
        });
        // Take up to 10 random ones for a comfortable puzzle.
        const shuffled = eligible.sort(() => Math.random() - 0.5).slice(0, 10);

        if (shuffled.length === 0) {
          setPuzzle(null);
          setItems([]);
          return;
        }

        const list: WordItem[] = shuffled.map((v) => ({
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
        setItems(list.filter((l) => placedSet.has(l.upper)));
        setPuzzle(generated);
      } catch (e) {
        toast.error(e instanceof ApiError ? e.message : "Không tải được từ");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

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
        toast.success(`Đúng rồi! "${word?.display ?? hit}" — ${word?.meaning ?? ""}`);
      }
    }
    setStart(null);
    setHover(null);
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
        description={`Tìm các từ ẩn theo hàng / cột (xuôi hoặc ngược). Lưới sinh ngẫu nhiên từ ${source === "deck" ? "deck Flashcard" : "Sổ tay"} của bạn.`}
        icon={Search}
        tone="violet"
        decorVariant="playful"
        backTo={{ href: "/games", label: "Trò chơi" }}
        actions={
          <>
            <div className="flex gap-1 rounded-apple-pill bg-muted p-1">
              <SourceTab active={source === "deck"} onClick={() => setSource("deck")}>
                Từ deck
              </SourceTab>
              <SourceTab active={source === "notebook"} onClick={() => setSource("notebook")}>
                Từ sổ tay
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
        <p className="mt-lg text-body text-muted-foreground">Đang sinh lưới...</p>
      )}

      {!loading && !puzzle && (
        <div className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
          <p className="text-body text-muted-foreground">
            Chưa có đủ từ A–Z trong {source === "deck" ? "deck" : "sổ tay"} của bạn để sinh lưới. Thêm vài từ vựng (3 chữ trở lên) rồi quay lại.
          </p>
        </div>
      )}

      {!loading && puzzle && (
        <section className="mt-lg grid gap-lg lg:grid-cols-[1fr_280px]">
          <div className="rounded-apple-lg border border-apple-hairline bg-background p-md select-none">
            <div
              className="grid w-full max-w-[480px] mx-auto"
              style={{ gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))` }}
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
                      onTouchStart={(e) => {
                        e.preventDefault();
                        onPointerDown(r, c);
                      }}
                      onTouchMove={(e) => {
                        const t = e.touches[0];
                        if (!t) return;
                        const el = document.elementFromPoint(t.clientX, t.clientY) as HTMLElement | null;
                        const data = el?.dataset?.cell;
                        if (data) {
                          const [rr, cc] = data.split("-").map(Number);
                          if (rr !== undefined && cc !== undefined)
                            onPointerEnter(rr, cc);
                        }
                      }}
                      data-cell={`${r}-${c}`}
                      className={`aspect-square flex items-center justify-center border border-border/40 text-button-utility font-semibold uppercase transition-colors ${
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
                return (
                  <li
                    key={w.upper}
                    className={`flex items-center gap-2 ${done ? "line-through text-muted-foreground" : ""}`}
                  >
                    {done ? (
                      <Check className="size-4 text-emerald-600" />
                    ) : (
                      <span className="grid size-4 place-items-center rounded-full border border-border" />
                    )}
                    <span className="flex-1">
                      <span className="font-medium">{w.display}</span>
                      {done && (
                        <span className="block text-fine-print">{w.meaning}</span>
                      )}
                    </span>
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
        active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
      }`}
    >
      {children}
    </button>
  );
}

// Suppress lint for an unused helper kept for future tracker UIs.
export type { Placement };
