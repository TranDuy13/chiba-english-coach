"use client";

import { motion } from "framer-motion";
import {
  Check,
  Crown,
  Flame,
  Headphones,
  Heart,
  Lightbulb,
  Search,
  Spade,
  Swords,
  Trophy,
  Volume2,
  X,
} from "lucide-react";

/**
 * Pure visual mockups for the landing page — no real data, no router calls.
 * Each Mock returns a self-contained card so the landing can stack them
 * side-by-side with marketing copy in alternating columns.
 */

export function FlashcardMock() {
  return (
    <div className="relative" style={{ perspective: "1200px" }}>
      <motion.div
        initial={{ rotateY: 0 }}
        animate={{ rotateY: [0, 180, 180, 0, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: [0.28, 0, 0.27, 1] }}
        style={{ transformStyle: "preserve-3d" }}
        className="relative mx-auto w-full max-w-md aspect-[4/3]"
      >
        {/* Front */}
        <div
          className="absolute inset-0 rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-sky-50 via-background to-indigo-50 dark:from-sky-500/10 dark:via-background dark:to-indigo-500/10 shadow-xl shadow-indigo-500/15 p-lg flex flex-col items-center justify-center"
          style={{ backfaceVisibility: "hidden" }}
        >
          <span className="text-fine-print text-muted-foreground tracking-wide">
            CÂU 3 / 10 · Box 2
          </span>
          <h3 className="mt-2 text-hero-display text-foreground tracking-apple">
            ephemeral
          </h3>
          <p className="mt-1 text-body text-muted-foreground">/ɪˈfem.ər.əl/</p>
          <span className="mt-md inline-flex items-center gap-1.5 rounded-apple-pill bg-muted px-3 py-1.5 text-fine-print">
            <Volume2 className="size-3.5" />
            1× · ▾
          </span>
        </div>
        {/* Back */}
        <div
          className="absolute inset-0 rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-emerald-50 via-background to-teal-50 dark:from-emerald-500/10 dark:via-background dark:to-teal-500/10 shadow-xl shadow-teal-500/15 p-lg flex flex-col items-center justify-center text-center"
          style={{
            backfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
          }}
        >
          <p className="text-display-md tracking-apple text-foreground">
            ngắn ngủi, chóng tàn
          </p>
          <p className="mt-md text-body italic text-muted-foreground">
            “Fame is so ephemeral.”
          </p>
        </div>
      </motion.div>
    </div>
  );
}

export function ListenMock() {
  return (
    <div className="mx-auto w-full max-w-md rounded-apple-lg border border-apple-hairline bg-background p-lg shadow-xl shadow-violet-500/10">
      <div className="flex flex-col items-center text-center">
        <motion.div
          animate={{ scale: [1, 1.08, 1] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          className="grid size-20 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-xl shadow-fuchsia-500/40"
        >
          <Headphones className="size-9" strokeWidth={2.3} />
        </motion.div>
        <p className="mt-md text-tagline">Nghe và chọn nghĩa đúng</p>
      </div>
      <ul className="mt-md grid gap-2">
        {[
          { label: "A", text: "trật tự, gọn gàng", state: "idle" },
          { label: "B", text: "ngắn ngủi, chóng tàn", state: "correct" },
          { label: "C", text: "lung lay, không vững", state: "idle" },
          { label: "D", text: "kéo dài mãi", state: "idle" },
        ].map((c) => (
          <li
            key={c.label}
            className={`flex items-center gap-3 rounded-apple-md border px-3 py-2 text-body ${
              c.state === "correct"
                ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-500/10"
                : "border-apple-hairline"
            }`}
          >
            <span
              className={`grid size-7 place-items-center rounded-full text-fine-print font-semibold ${
                c.state === "correct"
                  ? "bg-emerald-500 text-white"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {c.label}
            </span>
            <span className="flex-1">{c.text}</span>
            {c.state === "correct" && (
              <Check className="size-4 text-emerald-500" />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ArenaMock() {
  return (
    <div className="mx-auto w-full max-w-md">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <Player name="Bạn" elo={1280} variant="you" />
        <div className="grid size-12 place-items-center rounded-full bg-gradient-to-br from-fuchsia-500 to-pink-500 text-white shadow-xl shadow-fuchsia-500/40">
          <Swords className="size-6" />
        </div>
        <Player name="Mai" elo={1244} variant="opp" />
      </div>
      <div className="mt-md rounded-apple-lg border border-apple-hairline bg-background p-md shadow-lg">
        <div className="flex items-center justify-between text-fine-print text-muted-foreground">
          <span>Câu 4 / 5</span>
          <motion.span
            animate={{ scale: [1, 1.06, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
            className="rounded-apple-pill bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300 px-2 py-0.5 font-semibold"
          >
            ⏱ 2s
          </motion.span>
        </div>
        <p className="mt-2 text-display-md tracking-apple text-center">
          government
        </p>
        <div className="mt-md grid grid-cols-2 gap-2">
          {["bệnh viện", "chính phủ", "trường học", "quân đội"].map((m, i) => (
            <div
              key={m}
              className={`rounded-apple-md border px-2 py-1.5 text-fine-print text-center ${
                i === 1
                  ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 font-semibold text-emerald-700 dark:text-emerald-300"
                  : "border-apple-hairline"
              }`}
            >
              {m}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Player({
  name,
  elo,
  variant,
}: {
  name: string;
  elo: number;
  variant: "you" | "opp";
}) {
  const tone =
    variant === "you"
      ? "from-sky-500 to-indigo-500"
      : "from-rose-500 to-pink-500";
  return (
    <div className="rounded-apple-lg border border-apple-hairline bg-background p-3 text-center shadow">
      <div
        className={`mx-auto grid size-12 place-items-center rounded-full bg-gradient-to-br ${tone} text-white text-tagline font-semibold shadow-lg`}
      >
        {name.charAt(0)}
      </div>
      <p className="mt-2 text-body-strong">{name}</p>
      <p className="text-fine-print text-muted-foreground">ELO {elo}</p>
    </div>
  );
}

export function NotebookMock() {
  const words = [
    { word: "perseverance", meaning: "sự kiên trì", saved: true },
    { word: "nostalgia", meaning: "nỗi nhớ", saved: true },
    { word: "epiphany", meaning: "khoảnh khắc bừng tỉnh", saved: true },
    { word: "serendipity", meaning: "sự tình cờ may mắn", saved: true },
  ];
  return (
    <div className="mx-auto w-full max-w-md rounded-apple-lg border border-apple-hairline bg-background p-md shadow-xl shadow-rose-500/10">
      <header className="flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-gradient-to-r from-rose-500 to-pink-500 px-3 py-1 text-fine-print font-semibold text-white shadow-md">
          <Heart className="size-3 fill-white" />
          Sổ tay · Hôm nay
        </span>
        <span className="text-fine-print text-muted-foreground">
          4 / 12 từ
        </span>
      </header>
      <ul className="space-y-2">
        {words.map((w) => (
          <li
            key={w.word}
            className="flex items-center gap-3 rounded-apple-md border border-rose-300/60 bg-rose-50/50 dark:bg-rose-500/5 px-3 py-2"
          >
            <span className="grid size-5 place-items-center rounded border border-rose-400 bg-rose-500 text-white text-[10px]">
              ✓
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-body-strong">{w.word}</p>
              <p className="text-fine-print text-muted-foreground truncate">
                {w.meaning}
              </p>
            </div>
            <Heart className="size-4 text-rose-500 fill-rose-500" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function GamesMock() {
  return (
    <div className="mx-auto w-full max-w-md grid grid-cols-2 gap-3">
      {/* Word search mini grid */}
      <div className="rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-violet-100 to-fuchsia-100 dark:from-violet-500/15 dark:to-fuchsia-500/15 p-md shadow-lg shadow-fuchsia-500/15">
        <div className="grid size-8 place-items-center rounded-apple-md bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-md">
          <Search className="size-4" />
        </div>
        <p className="mt-2 text-body-strong">Word Search</p>
        <div className="mt-2 grid grid-cols-5 gap-0.5 text-[9px] font-semibold uppercase">
          {("HELLOWORLDFLAPPYBIRDS").split("").slice(0, 25).map((ch, i) => {
            const found = [0, 1, 2, 3, 4].includes(i);
            return (
              <span
                key={i}
                className={`aspect-square grid place-items-center rounded-sm ${
                  found
                    ? "bg-emerald-200 text-emerald-800 dark:bg-emerald-500/30"
                    : "bg-background/70 text-foreground/70"
                }`}
              >
                {ch}
              </span>
            );
          })}
        </div>
      </div>
      {/* Dictation */}
      <div className="rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-sky-100 to-teal-100 dark:from-sky-500/15 dark:to-teal-500/15 p-md shadow-lg shadow-teal-500/15">
        <div className="grid size-8 place-items-center rounded-apple-md bg-gradient-to-br from-sky-500 to-teal-500 text-white shadow-md">
          <Headphones className="size-4" />
        </div>
        <p className="mt-2 text-body-strong">Dictation</p>
        <div className="mt-2 rounded-apple-md bg-background/70 px-2 py-2 text-fine-print text-center">
          🔊 ...nghe...
        </div>
        <div className="mt-1 rounded-apple-md border border-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-1 text-fine-print">
          <Check className="size-3 inline text-emerald-500" />
          <span className="ml-1">resilient</span>
        </div>
      </div>
      {/* Listen mode */}
      <div className="rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-500/15 dark:to-orange-500/15 p-md shadow-lg shadow-orange-500/15">
        <div className="grid size-8 place-items-center rounded-apple-md bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-md">
          <Volume2 className="size-4" />
        </div>
        <p className="mt-2 text-body-strong">Listen mode</p>
        <p className="mt-1 text-fine-print text-muted-foreground">
          Nghe → đoán nghĩa, 4 phương án.
        </p>
      </div>
      {/* Arena */}
      <div className="rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-rose-100 to-pink-100 dark:from-rose-500/15 dark:to-pink-500/15 p-md shadow-lg shadow-pink-500/15">
        <div className="grid size-8 place-items-center rounded-apple-md bg-gradient-to-br from-rose-500 to-pink-500 text-white shadow-md">
          <Swords className="size-4" />
        </div>
        <p className="mt-2 text-body-strong">Đấu trường</p>
        <p className="mt-1 text-fine-print text-muted-foreground">
          Real-time 1vs1 — leo BXH ELO.
        </p>
      </div>
    </div>
  );
}

export function HangmanMock() {
  // EPHEMERAL — reveal a few letters, keep the rest as blanks.
  const word = "EPHEMERAL".split("");
  const revealed = new Set(["E", "M", "R"]);
  const wrongLetters = ["A", "S", "T"];
  const lives = 4;

  return (
    <div className="mx-auto w-full max-w-md rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-emerald-50 via-background to-lime-50 dark:from-emerald-500/10 dark:via-background dark:to-lime-500/10 p-md shadow-xl shadow-emerald-500/15">
      <header className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-gradient-to-r from-emerald-500 to-lime-500 px-3 py-1 text-fine-print font-semibold text-white shadow-md">
          <Spade className="size-3" />
          Hangman · Lượt 3
        </span>
        <div className="flex items-center gap-0.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Heart
              key={i}
              className={`size-3.5 ${
                i < lives
                  ? "fill-rose-500 text-rose-500"
                  : "text-muted-foreground/40"
              }`}
            />
          ))}
        </div>
      </header>

      {/* Word slots */}
      <div className="mt-md flex flex-wrap justify-center gap-1.5">
        {word.map((ch, i) => {
          const shown = revealed.has(ch);
          return (
            <motion.span
              key={i}
              initial={{ y: 6, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: i * 0.05, duration: 0.4 }}
              className={`grid size-8 place-items-center rounded-apple-md border text-tagline font-bold ${
                shown
                  ? "border-emerald-400 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-apple-hairline bg-background/70 text-foreground/30"
              }`}
            >
              {shown ? ch : "_"}
            </motion.span>
          );
        })}
      </div>

      {/* Hint row */}
      <div className="mt-md flex items-center gap-2 rounded-apple-md border border-amber-300/60 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-500/10 px-3 py-2">
        <Lightbulb className="size-4 text-amber-500" />
        <span className="text-fine-print text-foreground/80">
          Gợi ý: <span className="italic">ngắn ngủi, chóng tàn</span>
        </span>
        <span className="ml-auto rounded-apple-pill bg-amber-500/20 px-2 py-0.5 text-fine-print font-semibold text-amber-700 dark:text-amber-300">
          2 / 3
        </span>
      </div>

      {/* Alphabet keys */}
      <div className="mt-md grid grid-cols-9 gap-1">
        {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((ch) => {
          const used = revealed.has(ch);
          const wrong = wrongLetters.includes(ch);
          return (
            <span
              key={ch}
              className={`aspect-square grid place-items-center rounded-sm text-[10px] font-semibold ${
                used
                  ? "bg-emerald-500 text-white shadow"
                  : wrong
                    ? "bg-rose-500/15 text-rose-500 line-through"
                    : "bg-background/70 text-foreground/70 border border-apple-hairline"
              }`}
            >
              {ch}
            </span>
          );
        })}
      </div>

      <p className="mt-md text-center text-fine-print text-muted-foreground">
        +50 điểm khi đoán đúng · BXH tổng điểm tích lũy
      </p>
    </div>
  );
}

export function LeaderboardMock() {
  const rows = [
    { rank: 1, name: "An", points: 312, you: false },
    { rank: 2, name: "Bạn", points: 280, you: true },
    { rank: 3, name: "Minh", points: 244, you: false },
    { rank: 4, name: "Thảo", points: 210, you: false },
  ];
  return (
    <div className="mx-auto w-full max-w-md rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-500/10 dark:to-orange-500/10 p-md shadow-xl shadow-orange-500/15">
      <header className="flex items-center gap-2 mb-2">
        <div className="grid size-9 place-items-center rounded-apple-md bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-md">
          <Trophy className="size-4" />
        </div>
        <div>
          <p className="text-body-strong">BXH Đại sứ tri thức</p>
          <p className="text-fine-print text-muted-foreground">
            Tuần này · cập nhật mỗi giờ
          </p>
        </div>
      </header>
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li
            key={r.rank}
            className={`flex items-center gap-2 rounded-apple-md px-2 py-1.5 ${
              r.you
                ? "bg-gradient-to-r from-amber-200/60 to-orange-200/60 dark:from-amber-500/20 dark:to-orange-500/20"
                : ""
            }`}
          >
            <span
              className={`grid size-7 place-items-center rounded-full text-fine-print font-semibold shadow ${
                r.rank === 1
                  ? "bg-gradient-to-br from-amber-300 to-amber-500 text-white"
                  : r.rank === 2
                    ? "bg-gradient-to-br from-zinc-300 to-zinc-400 text-white"
                    : r.rank === 3
                      ? "bg-gradient-to-br from-orange-300 to-orange-500 text-white"
                      : "bg-muted text-foreground/70"
              }`}
            >
              {r.rank === 1 ? <Crown className="size-3.5" /> : r.rank}
            </span>
            <span className="flex-1 text-body-strong">
              {r.name}
              {r.you && (
                <span className="ml-1 text-fine-print text-amber-700 dark:text-amber-300">
                  (bạn)
                </span>
              )}
            </span>
            <span className="inline-flex items-center gap-1 rounded-apple-pill bg-background/70 px-2 py-0.5 text-fine-print font-semibold text-amber-700 dark:text-amber-300">
              {r.points} đ
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StreakMock() {
  const days = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const flame = [true, true, true, true, false, false, false];
  return (
    <div className="mx-auto w-full max-w-md rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-orange-50 to-rose-50 dark:from-orange-500/10 dark:to-rose-500/10 p-lg shadow-xl shadow-orange-500/15">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-fine-print text-muted-foreground">Chuỗi ngày</p>
          <p className="text-display-md tracking-apple bg-gradient-to-r from-amber-500 to-orange-500 bg-clip-text text-transparent leading-none">
            4 ngày
          </p>
        </div>
        <motion.div
          animate={{ rotate: [-6, 6, -6], scale: [1, 1.05, 1] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          className="grid size-14 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-xl shadow-orange-500/40"
        >
          <Flame className="size-7 fill-white" />
        </motion.div>
      </div>
      <div className="mt-md grid grid-cols-7 gap-1.5">
        {days.map((d, i) => (
          <div key={d} className="text-center">
            <p className="text-fine-print text-muted-foreground">{d}</p>
            <div
              className={`mt-1 grid h-9 place-items-center rounded-apple-md text-sm ${
                flame[i]
                  ? "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow"
                  : "bg-background/70 text-muted-foreground"
              }`}
            >
              {flame[i] ? "🔥" : "·"}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Heatmap mock — calendar-grid showing 18 weeks of "activity" with 5 color
 * buckets, mirroring the real `<StreakHeatmap />` look so the landing matches
 * what a logged-in user actually sees.
 */
export function HeatmapMock() {
  // Hand-crafted intensity pattern (7 rows × 18 cols, values 0–4).
  // Earlier weeks are sparser; the most recent two weeks form a hot streak.
  const PATTERN: number[][] = [
    [0, 1, 0, 0, 2, 1, 0, 0, 1, 0, 0, 2, 1, 3, 2, 1, 2, 3],
    [1, 0, 2, 1, 0, 1, 3, 2, 0, 1, 2, 0, 3, 2, 4, 3, 2, 4],
    [0, 1, 1, 2, 3, 0, 1, 2, 1, 3, 2, 1, 4, 3, 2, 4, 3, 4],
    [2, 0, 0, 1, 2, 3, 0, 1, 2, 0, 3, 4, 2, 1, 3, 2, 4, 3],
    [1, 2, 1, 0, 3, 2, 1, 0, 3, 2, 1, 3, 4, 2, 1, 4, 2, 4],
    [0, 0, 2, 1, 0, 1, 2, 3, 0, 1, 2, 0, 1, 3, 2, 3, 4, 3],
    [0, 1, 0, 2, 1, 0, 1, 2, 1, 0, 3, 2, 1, 4, 3, 2, 3, 4],
  ];
  const LEVEL_CLASS = [
    "bg-muted/70",
    "bg-emerald-200 dark:bg-emerald-500/25",
    "bg-emerald-400 dark:bg-emerald-500/50",
    "bg-emerald-600 dark:bg-emerald-400/80",
    "bg-emerald-700 dark:bg-emerald-300",
  ];
  const MONTH_COLS = [0, 5, 9, 14]; // sparse month markers
  const MONTH_LABELS = ["Th1", "Th2", "Th3", "Th4"];

  return (
    <div className="mx-auto w-full max-w-md rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-orange-50 via-background to-rose-50 dark:from-orange-500/10 dark:via-background dark:to-rose-500/10 p-lg shadow-xl shadow-orange-500/15">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-fine-print text-muted-foreground">
            Heatmap chuỗi học · 18 tuần
          </p>
          <p className="mt-0.5 text-display-md tracking-apple leading-none bg-gradient-to-r from-amber-500 to-rose-500 bg-clip-text text-transparent">
            42 ngày
          </p>
          <p className="mt-1 text-fine-print text-muted-foreground">
            Kỷ lục 58 · 312 lượt ôn
          </p>
        </div>
        <motion.div
          animate={{ rotate: [-6, 6, -6], scale: [1, 1.05, 1] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          className="grid size-12 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-orange-500/40"
        >
          <Flame className="size-6 fill-white" />
        </motion.div>
      </div>

      {/* Month labels */}
      <div
        className="mt-md grid pl-7 text-fine-print text-muted-foreground"
        style={{
          gridTemplateColumns: `repeat(${PATTERN[0]!.length}, minmax(0, 1fr))`,
          columnGap: 2,
        }}
      >
        {PATTERN[0]!.map((_, ci) => {
          const idx = MONTH_COLS.indexOf(ci);
          return (
            <span key={ci} className="h-3 leading-3">
              {idx >= 0 ? MONTH_LABELS[idx] : ""}
            </span>
          );
        })}
      </div>

      {/* Grid */}
      <div className="mt-1 flex gap-1">
        <div className="flex w-6 flex-col gap-[2px] pr-1 text-fine-print text-muted-foreground">
          {["CN", "T2", "T3", "T4", "T5", "T6", "T7"].map((w, i) => (
            <span
              key={w}
              className="flex h-3 items-center"
              style={{ visibility: i % 2 === 1 ? "visible" : "hidden" }}
            >
              {w}
            </span>
          ))}
        </div>
        <div className="flex gap-[2px]">
          {PATTERN[0]!.map((_, ci) => (
            <div key={ci} className="flex flex-col gap-[2px]">
              {PATTERN.map((row, ri) => {
                const lvl = row[ci]!;
                // Animate the most recent column's last cell as "today".
                const isToday = ci === PATTERN[0]!.length - 1 && ri === 6;
                if (isToday) {
                  return (
                    <motion.span
                      key={ri}
                      animate={{ opacity: [1, 0.6, 1] }}
                      transition={{
                        duration: 1.6,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className={`size-3 rounded-[3px] border border-black/5 dark:border-white/10 ring-2 ring-amber-400/70 ${LEVEL_CLASS[lvl]}`}
                    />
                  );
                }
                return (
                  <span
                    key={ri}
                    className={`size-3 rounded-[3px] border border-black/5 dark:border-white/10 ${LEVEL_CLASS[lvl]}`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-2 flex items-center gap-2 pl-7 text-fine-print text-muted-foreground">
        <span>Ít</span>
        {LEVEL_CLASS.map((cls, i) => (
          <span
            key={i}
            className={`size-3 rounded-[3px] border border-black/5 dark:border-white/10 ${cls}`}
          />
        ))}
        <span>Nhiều</span>
      </div>
    </div>
  );
}

export function FeatureBullet({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
        <Check className="size-3" strokeWidth={3} />
      </span>
      <span className="text-body text-foreground/80">{children}</span>
    </li>
  );
}

// Re-export the X icon so we don't have to chase a separate import path.
export { X };
