"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Crown,
  Frown,
  Heart,
  Lightbulb,
  Loader2,
  PartyPopper,
  RotateCcw,
  Spade,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/shell/page-hero";
import {
  flashcardService,
  hangmanService,
  notebookService,
  vocabularyService,
} from "@/lib/services";
import type { HangmanLeaderRow, Vocabulary } from "@/lib/types";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/stores/auth.store";

type Source = "deck" | "notebook" | "store";
type Status = "playing" | "won" | "lost";

const MAX_WRONG = 6;
const HINTS_PER_GAME = 3;
const MIN_LEN = 3;
const MAX_LEN = 14;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

/** Mirror of `HangmanService.computeScore` — display only; server is authoritative. */
function computeScore(
  word: string,
  won: boolean,
  wrong: number,
  hints: number,
): number {
  if (!won) return 0;
  const letters = word.replace(/[^a-zA-Z]/g, "").length;
  const livesLeft = Math.max(0, MAX_WRONG - wrong);
  return Math.max(0, 50 + letters * 5 + livesLeft * 10 - Math.min(3, hints) * 10);
}

export default function HangmanPage() {
  const me = useAuth((s) => s.user);

  const [source, setSource] = useState<Source>("store");
  const [loading, setLoading] = useState(true);
  const [pool, setPool] = useState<Vocabulary[]>([]);
  const [current, setCurrent] = useState<Vocabulary | null>(null);
  const [guessed, setGuessed] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [status, setStatus] = useState<Status>("playing");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [leaderboard, setLeaderboard] = useState<HangmanLeaderRow[]>([]);

  const startedAt = useRef<number>(Date.now());
  const recent = useRef<string[]>([]);
  const submitted = useRef(false);

  const target = useMemo(
    () => (current ? current.word.toUpperCase() : ""),
    [current],
  );
  const targetLetters = useMemo(
    () => new Set(target.split("").filter((c) => /[A-Z]/.test(c))),
    [target],
  );
  const hintsLeft = HINTS_PER_GAME - hintsUsed;

  const loadLeaderboard = useCallback(() => {
    hangmanService
      .leaderboard(10)
      .then(setLeaderboard)
      .catch(() => {
        /* leaderboard is non-critical */
      });
  }, []);

  // Pick the next word from the loaded pool, avoiding recently played ones.
  const nextWord = useCallback((words: Vocabulary[]) => {
    if (words.length === 0) {
      setCurrent(null);
      return;
    }
    const recentSet = new Set(recent.current);
    const fresh = words.filter(
      (v) => !recentSet.has(v.word.toUpperCase()),
    );
    const bag = fresh.length > 0 ? fresh : words;
    const pick = bag[Math.floor(Math.random() * bag.length)]!;
    recent.current = [pick.word.toUpperCase(), ...recent.current].slice(0, 40);

    setCurrent(pick);
    setGuessed(new Set());
    setWrong(0);
    setHintsUsed(0);
    setStatus("playing");
    setSaving(false);
    setSaved(false);
    submitted.current = false;
    startedAt.current = Date.now();
  }, []);

  const loadPool = useCallback(
    async (src: Source) => {
      setLoading(true);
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
          vocabs = (await vocabularyService.sample(120)).filter(Boolean);
        }

        // Single alphabetic words only, 3–14 letters, deduped by upper form.
        const seen = new Set<string>();
        const eligible = vocabs.filter((v) => {
          const w = v.word.trim();
          if (!/^[a-zA-Z]+$/.test(w)) return false;
          if (w.length < MIN_LEN || w.length > MAX_LEN) return false;
          const key = w.toUpperCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });

        setPool(eligible);
        nextWord(eligible);
      } catch (e) {
        toast.error(e instanceof ApiError ? e.message : "Không tải được từ");
        setPool([]);
        setCurrent(null);
      } finally {
        setLoading(false);
      }
    },
    [nextWord],
  );

  useEffect(() => {
    loadPool(source);
  }, [source, loadPool]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  const finish = useCallback(
    (won: boolean, finalWrong: number, finalHints: number) => {
      if (submitted.current || !current) return;
      submitted.current = true;
      setStatus(won ? "won" : "lost");
      hangmanService
        .submit({
          word: current.word,
          won,
          wrongGuesses: finalWrong,
          hintsUsed: finalHints,
          durationMs: Date.now() - startedAt.current,
        })
        .then(() => loadLeaderboard())
        .catch(() => {
          /* score save is best-effort */
        });
    },
    [current, loadLeaderboard],
  );

  const guessLetter = useCallback(
    (letter: string) => {
      if (status !== "playing" || !current) return;
      const L = letter.toUpperCase();
      if (!/[A-Z]/.test(L) || guessed.has(L)) return;

      const nextGuessed = new Set(guessed).add(L);
      setGuessed(nextGuessed);

      if (targetLetters.has(L)) {
        const allFound = [...targetLetters].every((c) => nextGuessed.has(c));
        if (allFound) finish(true, wrong, hintsUsed);
      } else {
        const nextWrong = wrong + 1;
        setWrong(nextWrong);
        if (nextWrong >= MAX_WRONG) finish(false, nextWrong, hintsUsed);
      }
    },
    [status, current, guessed, targetLetters, wrong, hintsUsed, finish],
  );

  const useHint = useCallback(() => {
    if (status !== "playing" || hintsLeft <= 0) return;
    const hidden = [...targetLetters].filter((c) => !guessed.has(c));
    if (hidden.length === 0) return;
    const reveal = hidden[Math.floor(Math.random() * hidden.length)]!;
    const nextGuessed = new Set(guessed).add(reveal);
    const nextHints = hintsUsed + 1;
    setGuessed(nextGuessed);
    setHintsUsed(nextHints);
    const allFound = [...targetLetters].every((c) => nextGuessed.has(c));
    if (allFound) finish(true, wrong, nextHints);
  }, [
    status,
    hintsLeft,
    targetLetters,
    guessed,
    hintsUsed,
    wrong,
    finish,
  ]);

  // Physical keyboard support.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[a-zA-Z]$/.test(e.key)) guessLetter(e.key);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guessLetter]);

  const addToNotebook = async () => {
    if (!current || saving || saved) return;
    setSaving(true);
    try {
      await notebookService.add(current.id);
      setSaved(true);
      toast.success(`Đã thêm "${current.word}" vào sổ tay`);
    } catch (e) {
      toast.error(
        e instanceof ApiError ? e.message : "Không thêm được vào sổ tay",
      );
    } finally {
      setSaving(false);
    }
  };

  const score =
    status === "playing"
      ? 0
      : computeScore(target, status === "won", wrong, hintsUsed);

  return (
    <div className="relative mx-auto max-w-apple-grid px-md py-lg md:px-lg">
      <PageHero
        eyebrow="Người treo cổ"
        title="Hangman"
        accent="Hangman"
        description="Đoán từng chữ cái để cứu người treo cổ. Sai tối đa 6 lần. Mỗi lượt có 3 gợi ý — chơi xong lưu từ vào sổ tay."
        icon={Spade}
        tone="amber"
        decorVariant="playful"
        backTo={{ href: "/games", label: "Trò chơi" }}
        actions={
          <>
            <div className="flex gap-1 rounded-apple-pill bg-muted">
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
              onClick={() => nextWord(pool)}
              disabled={loading || pool.length === 0}
              className="gap-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600 border-0 shadow-md shadow-orange-500/25"
            >
              <RotateCcw className="size-4" />
              Từ mới
            </Button>
          </>
        }
      />

      {loading && (
        <p className="mt-lg text-body text-muted-foreground">Đang tải từ...</p>
      )}

      {!loading && !current && (
        <div className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
          <p className="text-body text-muted-foreground">
            Chưa đủ từ phù hợp (3–14 chữ cái, chỉ chữ A–Z) trong{" "}
            {source === "deck"
              ? "deck của bạn"
              : source === "notebook"
                ? "sổ tay của bạn"
                : "kho từ vựng"}
            . Thêm vài từ rồi quay lại.
          </p>
        </div>
      )}

      {!loading && current && (
        <section className="mt-lg grid gap-lg lg:grid-cols-[1fr_300px]">
          <div className="rounded-apple-lg border border-apple-hairline bg-background p-lg">
            {/* Lives + hints */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                {Array.from({ length: MAX_WRONG }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`size-5 ${
                      i < MAX_WRONG - wrong
                        ? "fill-rose-500 text-rose-500"
                        : "text-muted-foreground/30"
                    }`}
                  />
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={useHint}
                disabled={status !== "playing" || hintsLeft <= 0}
                className="gap-1.5"
              >
                <Lightbulb className="size-4 text-amber-500" />
                Gợi ý ({hintsLeft}/{HINTS_PER_GAME})
              </Button>
            </div>

            <MonsterChomp wrong={wrong} max={MAX_WRONG} status={status} />

            {/* Word */}
            <div className="mt-lg flex flex-wrap justify-center gap-2">
              {current.word.split("").map((ch, i) => {
                const upper = ch.toUpperCase();
                const isLetter = /[A-Z]/.test(upper);
                const revealed =
                  !isLetter || guessed.has(upper) || status !== "playing";
                const missed =
                  status === "lost" && isLetter && !guessed.has(upper);
                return (
                  <span
                    key={i}
                    className={`grid h-12 w-9 place-items-center border-b-2 text-display-sm font-bold uppercase ${
                      missed
                        ? "border-rose-500 text-rose-500"
                        : "border-foreground/40 text-foreground"
                    }`}
                  >
                    {revealed ? ch : ""}
                  </span>
                );
              })}
            </div>

            {current.phonetic && status !== "playing" && (
              <p className="mt-2 text-center text-caption text-muted-foreground">
                {current.phonetic}
              </p>
            )}

            {/* Keyboard */}
            <div className="mx-auto mt-lg grid max-w-[520px] grid-cols-7 gap-1.5 sm:grid-cols-9">
              {ALPHABET.map((L) => {
                const used = guessed.has(L);
                const isWrong = used && !targetLetters.has(L);
                const isRight = used && targetLetters.has(L);
                return (
                  <button
                    key={L}
                    type="button"
                    onClick={() => guessLetter(L)}
                    disabled={used || status !== "playing"}
                    className={`aspect-square rounded-apple-md border text-button-utility font-semibold uppercase transition-colors disabled:cursor-default ${
                      isRight
                        ? "border-emerald-500 bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : isWrong
                          ? "border-rose-500 bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                          : "border-border bg-background text-foreground/80 hover:bg-muted disabled:opacity-50"
                    }`}
                  >
                    {L}
                  </button>
                );
              })}
            </div>

            {/* Result */}
            {status !== "playing" && (
              <motion.div
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className={`mt-lg rounded-apple-lg p-lg text-center ${
                  status === "won"
                    ? "bg-emerald-50 dark:bg-emerald-500/10"
                    : "bg-rose-50 dark:bg-rose-500/10"
                }`}
              >
                {status === "won" ? (
                  <PartyPopper className="mx-auto size-7 text-emerald-600" />
                ) : (
                  <Frown className="mx-auto size-7 text-rose-600" />
                )}
                <p
                  className={`mt-2 text-body-strong ${
                    status === "won" ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {status === "won"
                    ? `Tuyệt vời! +${score} điểm`
                    : "Hết lượt rồi!"}
                </p>
                <p className="mt-1 text-tagline">
                  {current.word}
                  {current.partOfSpeech ? (
                    <span className="ml-2 text-fine-print italic text-muted-foreground">
                      {current.partOfSpeech}
                    </span>
                  ) : null}
                </p>
                <p className="mt-1 text-body text-foreground/80">
                  {current.meaning}
                </p>
                {current.example && (
                  <p className="mt-1 text-caption italic text-muted-foreground">
                    “{current.example}”
                  </p>
                )}
                <div className="mt-md flex flex-wrap justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={addToNotebook}
                    disabled={saving || saved}
                    className="gap-2"
                  >
                    {saving ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Heart
                        className={`size-4 ${saved ? "fill-rose-500 text-rose-500" : ""}`}
                      />
                    )}
                    {saved ? "Đã lưu sổ tay" : "Lưu vào sổ tay"}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => nextWord(pool)}
                    className="gap-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600 border-0"
                  >
                    <RotateCcw className="size-3.5" />
                    Từ tiếp theo
                  </Button>
                </div>
              </motion.div>
            )}
          </div>

          {/* Leaderboard */}
          <aside className="rounded-apple-lg border border-apple-hairline bg-background p-md">
            <h2 className="flex items-center gap-2 px-2 pt-2 text-tagline">
              <Trophy className="size-4 text-amber-500" />
              Bảng xếp hạng
            </h2>
            <p className="px-2 text-fine-print text-muted-foreground">
              Theo tổng điểm tích lũy
            </p>
            {leaderboard.length === 0 && (
              <p className="px-2 py-md text-caption text-muted-foreground">
                Chưa có ai chơi. Hãy là người đầu tiên!
              </p>
            )}
            <ol className="mt-2 divide-y divide-border">
              {leaderboard.map((u, idx) => (
                <li
                  key={u.userId}
                  className="flex items-center gap-2 px-2 py-2"
                >
                  <span
                    className={`grid size-7 place-items-center rounded-full text-fine-print font-semibold ${
                      idx === 0
                        ? "bg-amber-200 text-amber-900"
                        : idx === 1
                          ? "bg-zinc-200 text-zinc-700"
                          : idx === 2
                            ? "bg-orange-200 text-orange-900"
                            : "bg-muted text-foreground/70"
                    }`}
                  >
                    {idx === 0 ? <Crown className="size-3.5" /> : idx + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-body-strong">
                    {u.displayName}
                    {me?.id === u.userId && (
                      <span className="ml-1 text-fine-print text-primary">
                        (bạn)
                      </span>
                    )}
                    <span className="block text-fine-print text-muted-foreground">
                      {u.games} ván · {u.wins} thắng
                    </span>
                  </span>
                  <span className="text-caption-strong text-amber-600">
                    {u.totalScore}
                  </span>
                </li>
              ))}
            </ol>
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

/**
 * Replaces the classic gallows: a hungry monster creeps toward the little
 * victim with every wrong guess. At `wrong === max` the monster reaches the
 * victim and gobbles them up (lost). On a win the monster is knocked out and
 * the victim cheers. Pure inline SVG + framer-motion — no external assets.
 */
function MonsterChomp({
  wrong,
  max,
  status,
}: {
  wrong: number;
  max: number;
  status: Status;
}) {
  const progress = Math.min(1, wrong / max);
  const eaten = status === "lost" || wrong >= max;
  const won = status === "won";

  // How close the monster is. Far right when safe, on top of the victim
  // once it has eaten; retreats off-screen (defeated) on a win.
  const monsterX = won ? 150 : eaten ? 56 : 168 - progress * 112;
  const monsterScale = won ? 0.95 : eaten ? 1.2 : 0.64 + progress * 0.5;
  const chompDuration = Math.max(0.34, 0.85 - progress * 0.42);

  const mouthOpen = "M 3 0 L -42 -27 Q -47 0 -42 27 Z";
  const mouthClosed = "M 3 0 L -42 -4 Q -43 0 -42 4 Z";

  // Deterministic spiky-fur silhouette so it doesn't jitter between renders.
  const fuzzPath = (rO: number, rI: number, n: number) => {
    let d = "";
    for (let i = 0; i < n; i++) {
      const at = (i / n) * Math.PI * 2;
      const av = ((i + 0.5) / n) * Math.PI * 2;
      const ro = rO + (i % 3 === 0 ? 5 : i % 3 === 1 ? -2 : 2);
      const tx = (Math.cos(at) * ro).toFixed(1);
      const ty = (Math.sin(at) * ro).toFixed(1);
      const vx = (Math.cos(av) * rI).toFixed(1);
      const vy = (Math.sin(av) * rI).toFixed(1);
      d += `${i === 0 ? "M" : "L"} ${tx} ${ty} L ${vx} ${vy} `;
    }
    return `${d}Z`;
  };
  const bodyPath = fuzzPath(44, 33, 16);

  return (
    <svg
      viewBox="0 0 200 220"
      className="mx-auto mt-lg h-56 w-auto"
      aria-hidden
    >
      <defs>
        <radialGradient id="monBody" cx="42%" cy="28%" r="82%">
          <stop offset="0%" stopColor="#52525b" />
          <stop offset="52%" stopColor="#27272a" />
          <stop offset="100%" stopColor="#09090b" />
        </radialGradient>
        <linearGradient id="monHorn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde9c8" />
          <stop offset="100%" stopColor="#c2854a" />
        </linearGradient>
      </defs>

      {/* Ground */}
      <ellipse cx="100" cy="204" rx="92" ry="9" className="fill-foreground/10" />

      {/* ── Victim ───────────────────────────────────────────────── */}
      {!eaten && (
        <g transform="translate(44 0)">
          <motion.g
            animate={
              won
                ? { y: [0, -14, 0] }
                : progress >= 0.5
                  ? { x: [-2, 2, -2], rotate: [-3, 3, -3] }
                  : { x: 0, rotate: 0 }
            }
            transition={{
              duration: won ? 0.6 : 0.35,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          >
          {/* legs */}
          <line
            x1="-5"
            y1="178"
            x2="-7"
            y2="196"
            stroke="#1e293b"
            strokeWidth={5}
            strokeLinecap="round"
          />
          <line
            x1="5"
            y1="178"
            x2="7"
            y2="196"
            stroke="#1e293b"
            strokeWidth={5}
            strokeLinecap="round"
          />
          {/* body */}
          <rect
            x="-11"
            y="150"
            width="22"
            height="32"
            rx="9"
            fill="#38bdf8"
          />
          {/* arms — up in panic / cheer */}
          <line
            x1="-10"
            y1="156"
            x2={won || progress > 0.4 ? -22 : -16}
            y2={won || progress > 0.4 ? 140 : 168}
            stroke="#38bdf8"
            strokeWidth={5}
            strokeLinecap="round"
          />
          <line
            x1="10"
            y1="156"
            x2={won || progress > 0.4 ? 22 : 16}
            y2={won || progress > 0.4 ? 140 : 168}
            stroke="#38bdf8"
            strokeWidth={5}
            strokeLinecap="round"
          />
          {/* head */}
          <circle cx="0" cy="138" r="11" fill="#fcd9b6" />
          <circle cx="-4" cy="136" r="1.7" fill="#1f2937" />
          <circle cx="4" cy="136" r="1.7" fill="#1f2937" />
          {won ? (
            <path
              d="M -4 142 Q 0 147 4 142"
              stroke="#1f2937"
              strokeWidth={1.6}
              fill="none"
              strokeLinecap="round"
            />
          ) : (
            <ellipse
              cx="0"
              cy="143"
              rx={1.6 + progress * 3}
              ry={1.6 + progress * 4}
              fill="#7f1d1d"
            />
          )}
          {progress >= 0.66 && !won && (
            <text
              x="0"
              y="118"
              textAnchor="middle"
              className="fill-rose-500"
              fontSize="20"
              fontWeight="700"
            >
              !
            </text>
          )}
          </motion.g>
        </g>
      )}

      {/* ── Monster ──────────────────────────────────────────────── */}
      <g transform="translate(0 150)">
      <motion.g
        animate={{
          x: monsterX,
          scale: monsterScale,
          rotate: won ? 96 : 0,
        }}
        transition={{ type: "spring", stiffness: 120, damping: 16 }}
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
      >
        <motion.g
          animate={
            eaten
              ? { scale: [1, 1.08, 0.97, 1] }
              : { scale: 1 }
          }
          transition={{
            duration: 0.5,
            repeat: eaten ? Infinity : 0,
            ease: "easeInOut",
          }}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
        >
          {/* feet — drawn first so the fuzzy body covers their tops */}
          <ellipse cx="-15" cy="40" rx="11" ry="7" fill="#0a0a0f" />
          <ellipse cx="17" cy="42" rx="11" ry="7" fill="#0a0a0f" />

          {/* horns (cream/tan, behind body) */}
          <path
            d="M -22 -34 Q -36 -54 -28 -70 Q -16 -52 -8 -36 Z"
            fill="url(#monHorn)"
            stroke="#8a5a2b"
            strokeOpacity={0.4}
            strokeWidth={1}
          />
          <path
            d="M 22 -34 Q 36 -54 28 -70 Q 16 -52 8 -36 Z"
            fill="url(#monHorn)"
            stroke="#8a5a2b"
            strokeOpacity={0.4}
            strokeWidth={1}
          />

          {/* fuzzy body silhouette */}
          <path
            d={bodyPath}
            fill="url(#monBody)"
            stroke="#a78bfa"
            strokeOpacity={0.28}
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
          {/* soft top highlight so it doesn't read as flat black */}
          <ellipse
            cx="-4"
            cy="-8"
            rx="28"
            ry="20"
            className="fill-white/5"
          />
          {/* belly bulge once it has swallowed the victim */}
          {eaten && (
            <ellipse
              cx="-4"
              cy="16"
              rx="22"
              ry="16"
              className="fill-white/10"
            />
          )}

          {/* mouth interior + chomping (left side, facing victim) */}
          <motion.path
            d={eaten ? mouthClosed : mouthOpen}
            fill="#7f1d1d"
            animate={
              won
                ? { d: mouthClosed }
                : eaten
                  ? { d: mouthClosed }
                  : { d: [mouthClosed, mouthOpen, mouthClosed] }
            }
            transition={{
              duration: chompDuration,
              repeat: won || eaten ? 0 : Infinity,
              ease: "easeInOut",
            }}
          />
          {!eaten && !won && (
            <ellipse cx="-30" cy="3" rx="6" ry="8" fill="#ef4444" />
          )}
          {/* square teeth (upper + lower rows) */}
          <g fill="#fafafa">
            <rect x="-20" y="-12" width="6" height="7" rx="1.5" />
            <rect x="-32" y="-10" width="6" height="7" rx="1.5" />
            <rect x="-20" y="5" width="6" height="7" rx="1.5" />
            <rect x="-32" y="3" width="6" height="7" rx="1.5" />
          </g>

          {/* victim's legs poking out while being chewed */}
          {eaten && (
            <g transform="translate(-30 -6)">
              <motion.g
                animate={{ rotate: [-14, 14, -14] }}
                transition={{
                  duration: 0.4,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                style={{
                  transformBox: "fill-box",
                  transformOrigin: "center",
                }}
              >
                <line
                  x1="0"
                  y1="0"
                  x2="-12"
                  y2="-16"
                  stroke="#1e293b"
                  strokeWidth={5}
                  strokeLinecap="round"
                />
                <line
                  x1="6"
                  y1="0"
                  x2="-2"
                  y2="-19"
                  stroke="#1e293b"
                  strokeWidth={5}
                  strokeLinecap="round"
                />
              </motion.g>
            </g>
          )}

          {/* big expressive eyes */}
          <ellipse cx="-13" cy="-13" rx="11" ry="13" fill="#ffffff" />
          <ellipse cx="12" cy="-15" rx="9" ry="11" fill="#ffffff" />
          {won ? (
            <g
              stroke="#1f2937"
              strokeWidth={2.6}
              strokeLinecap="round"
            >
              <line x1="-19" y1="-19" x2="-7" y2="-7" />
              <line x1="-19" y1="-7" x2="-7" y2="-19" />
              <line x1="6" y1="-21" x2="18" y2="-9" />
              <line x1="6" y1="-9" x2="18" y2="-21" />
            </g>
          ) : (
            <>
              {/* pupils look toward the victim (left) */}
              <circle cx="-15" cy="-10" r="4.6" fill="#0b0b14" />
              <circle cx="9" cy="-13" r="3.8" fill="#0b0b14" />
              <circle cx="-16.5" cy="-12.4" r="1.4" fill="#ffffff" />
              <circle cx="7.8" cy="-14.6" r="1.1" fill="#ffffff" />
            </>
          )}

          {/*
           * Grumpy brows — body-coloured wedges drawn ON TOP of the white
           * eyes, so the contrast (dark over white) creates the half-lidded
           * angry stare. Inner ends drop further as the monster closes in.
           */}
          {!won && (
            <g
              stroke="#18181b"
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line
                x1="-25"
                y1="-23"
                x2="-3"
                y2={-19 + progress * 5}
              />
              <line
                x1="-1"
                y1={-21 + progress * 5}
                x2="22"
                y2="-25"
              />
            </g>
          )}
        </motion.g>

        {/* dizzy stars when knocked out */}
        {won && (
          <g transform="translate(0 -54)">
            <motion.g
              animate={{ rotate: 360 }}
              transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
            >
              {[0, 120, 240].map((a) => {
                const r = 22;
                const x = Math.cos((a * Math.PI) / 180) * r;
                const y = Math.sin((a * Math.PI) / 180) * r;
                return (
                  <text
                    key={a}
                    x={x}
                    y={y}
                    textAnchor="middle"
                    fontSize="14"
                    className="fill-amber-400"
                  >
                    ★
                  </text>
                );
              })}
            </motion.g>
          </g>
        )}
      </motion.g>
      </g>
    </svg>
  );
}
