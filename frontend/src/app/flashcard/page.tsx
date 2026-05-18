"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Keyboard,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { SpeakButton } from "@/components/speak/speak-button";
import { AddVocabularyDialog } from "@/components/vocabulary/add-vocabulary-dialog";
import { flashcardService } from "@/lib/services";
import { bucketByDay } from "@/lib/bucket-by-day";
import type { FlashcardDue } from "@/lib/types";
import { ApiError } from "@/lib/api";
import { useSpeak } from "@/lib/use-speak";
import { usePreferences } from "@/stores/preferences.store";
import { useStreak } from "@/stores/streak.store";
import { useStudySession } from "@/stores/study-session.store";

type LoadState = "loading" | "ready" | "empty" | "done";
type Tab = "study" | "deck" | "mastered";
type DeckFilter = "all" | "due" | "learning" | "mastered";

export default function FlashcardPage() {
  const [tab, setTab] = useState<Tab>("study");
  // Optional ad-hoc study queue — set when user clicks "Ôn ngay" from
  // Toàn deck / Đã thuộc, OR consumed from cross-route study session (e.g.
  // Notebook → /flashcard). When null, StudyMode fetches due cards.
  const [customQueue, setCustomQueue] = useState<FlashcardDue[] | null>(null);
  const [customLabel, setCustomLabel] = useState<string | null>(null);
  const consumeSession = useStudySession((s) => s.consume);

  // Pull any pending cross-route study session on mount.
  useEffect(() => {
    const { queue, label } = consumeSession();
    if (queue && queue.length > 0) {
      setCustomQueue(queue);
      setCustomLabel(label);
      setTab("study");
    }
  }, [consumeSession]);

  const startStudy = (items: FlashcardDue[], label: string | null = null) => {
    if (items.length === 0) return;
    setCustomQueue(items);
    setCustomLabel(label);
    setTab("study");
  };

  const exitCustom = () => {
    setCustomQueue(null);
    setCustomLabel(null);
  };

  return (
    <div className="mx-auto max-w-2xl px-md py-lg md:px-lg">
      <header className="flex items-end justify-between gap-md flex-wrap">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-gradient-to-r from-sky-500 to-indigo-500 px-3 py-1 text-caption-strong text-white shadow-md shadow-indigo-500/25">
            <Sparkles className="size-3.5" />
            Phiên học Leitner
          </span>
          <h1 className="mt-md text-display-lg tracking-apple">
            <span className="bg-gradient-to-r from-sky-500 to-indigo-500 bg-clip-text text-transparent">
              Flashcard
            </span>
          </h1>
        </div>
        <AddVocabularyDialog />
      </header>

      <div className="mt-md flex gap-1 rounded-apple-pill bg-muted p-1 w-fit">
        <TabButton
          active={tab === "study"}
          onClick={() => {
            setCustomQueue(null);
            setCustomLabel(null);
            setTab("study");
          }}
        >
          Ôn hôm nay
        </TabButton>
        <TabButton active={tab === "deck"} onClick={() => setTab("deck")}>
          Toàn deck
        </TabButton>
        <TabButton active={tab === "mastered"} onClick={() => setTab("mastered")}>
          Đã thuộc
        </TabButton>
      </div>

      {tab === "study" && (
        <StudyMode
          customQueue={customQueue}
          customLabel={customLabel}
          onExitCustom={exitCustom}
        />
      )}
      {tab === "deck" && <DeckMode onStudy={(items) => startStudy(items, "Toàn deck")} />}
      {tab === "mastered" && (
        <MasteredMode onStudy={(items) => startStudy(items, "Đã thuộc")} />
      )}
    </div>
  );
}

function TabButton({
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
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

// ── Study mode (Leitner) ────────────────────────────────────────────────────

function StudyMode({
  customQueue,
  customLabel,
  onExitCustom,
}: {
  customQueue: FlashcardDue[] | null;
  customLabel: string | null;
  onExitCustom: () => void;
}) {
  const { speak } = useSpeak();
  const autoPronounce = usePreferences((s) => s.autoPronounce);
  const setAutoPronounce = usePreferences((s) => s.setAutoPronounce);
  const bumpStreak = useStreak((s) => s.bump);

  const [state, setState] = useState<LoadState>("loading");
  const [queue, setQueue] = useState<FlashcardDue[]>([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [stats, setStats] = useState({ correct: 0, wrong: 0 });
  const [seeding, setSeeding] = useState(false);
  type StudyKind = "flip" | "listen";
  const [kind, setKind] = useState<StudyKind>("flip");

  const current = queue[idx];
  const isCustomSession = customQueue !== null;

  const loadDue = useCallback(async () => {
    setState("loading");
    try {
      const due = await flashcardService.due(20);
      if (due.length === 0) {
        setState("empty");
      } else {
        setQueue(due);
        setIdx(0);
        setFlipped(false);
        setStats({ correct: 0, wrong: 0 });
        setState("ready");
      }
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không tải được thẻ");
      setState("empty");
    }
  }, []);

  // Custom queue takes precedence — short-circuits the "load due" effect.
  useEffect(() => {
    if (customQueue && customQueue.length > 0) {
      setQueue(customQueue);
      setIdx(0);
      setFlipped(false);
      setStats({ correct: 0, wrong: 0 });
      setState("ready");
    } else {
      loadDue();
    }
  }, [customQueue, loadDue]);

  // Auto-pronounce when the front of a new card appears.
  useEffect(() => {
    if (state !== "ready" || !current || flipped || !autoPronounce) return;
    const t = setTimeout(() => speak(current.vocabulary.word), 150);
    return () => clearTimeout(t);
  }, [state, current, flipped, autoPronounce, speak]);

  const onSeed = async () => {
    setSeeding(true);
    try {
      const { added } = await flashcardService.seed(20);
      if (added === 0) toast("Chưa có từ vựng trong hệ thống. Hãy đóng góp trước!");
      else {
        toast.success(`Đã thêm ${added} thẻ vào deck — bắt đầu nào!`);
        await loadDue();
      }
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không khởi tạo được deck");
    } finally {
      setSeeding(false);
    }
  };

  const review = useCallback(
    async (result: "correct" | "wrong") => {
      if (!current || !flipped) return;
      setStats((s) => ({ ...s, [result]: s[result] + 1 }));
      try {
        await flashcardService.review(current.vocabulary.id, result);
        bumpStreak();
      } catch {
        /* keep optimistic */
      }
      if (idx + 1 >= queue.length) setState("done");
      else {
        setIdx((i) => i + 1);
        setFlipped(false);
      }
    },
    [current, flipped, idx, queue.length, bumpStreak],
  );

  // Keyboard shortcuts.
  useEffect(() => {
    if (state !== "ready") return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA") return;
      if (e.code === "Space" || e.key === " ") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === "1") {
        e.preventDefault();
        if (flipped) void review("wrong");
      } else if (e.key === "2") {
        e.preventDefault();
        if (flipped) void review("correct");
      } else if (e.key.toLowerCase() === "p") {
        e.preventDefault();
        if (current) speak(current.vocabulary.word);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setIdx((i) => Math.max(0, i - 1));
        setFlipped(false);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setIdx((i) => Math.min(queue.length - 1, i + 1));
        setFlipped(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, flipped, current, speak, review, queue.length]);

  const progress = useMemo(() => {
    if (queue.length === 0) return 0;
    return Math.round(((idx + (flipped ? 0.5 : 0)) / queue.length) * 100);
  }, [idx, flipped, queue.length]);

  if (state === "loading") {
    return (
      <p className="mt-lg text-body text-muted-foreground">Đang tải thẻ...</p>
    );
  }

  if (state === "empty") {
    return (
      <div className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
        <h2 className="text-tagline">Chưa có thẻ nào đến hạn</h2>
        <p className="mt-2 text-body text-muted-foreground">
          Hãy thêm từ vựng vào deck từ thư viện, hoặc khởi tạo nhanh một bộ mẫu để học ngay.
        </p>
        <div className="mt-md flex justify-center gap-2">
          <Button onClick={onSeed} disabled={seeding}>
            {seeding ? "Đang khởi tạo..." : "Khởi tạo deck mẫu"}
          </Button>
          <Link href="/learn/vocabulary">
            <Button variant="outline">Mở thư viện</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (state === "done") {
    return (
      <div className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
          <Sparkles className="size-6" />
        </div>
        <h2 className="mt-md text-display-md tracking-apple">Hoàn thành!</h2>
        <p className="mt-1 text-body text-muted-foreground">
          Bạn vừa ôn xong {queue.length} thẻ • Đúng {stats.correct} • Sai {stats.wrong}
        </p>
        <div className="mt-md flex justify-center gap-2 flex-wrap">
          {isCustomSession ? (
            <Button
              onClick={() => {
                onExitCustom();
              }}
              className="gap-2"
            >
              <RotateCcw className="size-4" />
              Về danh sách thẻ
            </Button>
          ) : (
            <Button onClick={loadDue} className="gap-2">
              <RotateCcw className="size-4" />
              Tải thêm thẻ
            </Button>
          )}
          <Link href="/learn">
            <Button variant="outline">Quay lại trang chính</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!current) return null;

  return (
    <>
      {isCustomSession && (
        <div className="mt-md flex items-center justify-between rounded-apple-md bg-primary/5 border border-primary/20 px-3 py-2 text-caption text-primary">
          <span>
            Phiên ôn tuỳ chọn{customLabel ? ` · từ ${customLabel}` : ""} — {queue.length} thẻ
          </span>
          <button
            type="button"
            onClick={onExitCustom}
            className="text-fine-print font-semibold hover:underline underline-offset-4"
          >
            Thoát
          </button>
        </div>
      )}
      <div className="mt-md h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <motion.div
          className="h-full bg-primary"
          initial={false}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>
      <div className="mt-1 flex items-center justify-between text-caption text-muted-foreground">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={idx === 0}
            onClick={() => {
              setIdx((i) => Math.max(0, i - 1));
              setFlipped(false);
            }}
            aria-label="Thẻ trước"
            title="Thẻ trước"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span>
            {idx + 1} / {queue.length} • Box {current.progress.box}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={idx >= queue.length - 1}
            onClick={() => {
              setIdx((i) => Math.min(queue.length - 1, i + 1));
              setFlipped(false);
            }}
            aria-label="Thẻ sau"
            title="Thẻ sau"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <button
          type="button"
          onClick={() => setAutoPronounce(!autoPronounce)}
          className="inline-flex items-center gap-1 text-fine-print hover:text-foreground"
          title="Auto-pronounce khi mở thẻ"
        >
          <Volume2 className="size-3" />
          Auto {autoPronounce ? "BẬT" : "TẮT"}
        </button>
      </div>

      {/* Study mode switcher — flip card vs listen-only multiple choice */}
      <div className="mt-md flex gap-1 rounded-apple-pill bg-muted p-1 w-fit">
        <button
          type="button"
          onClick={() => setKind("flip")}
          className={`rounded-apple-pill px-3 py-1 text-fine-print transition-colors active:scale-95 ${
            kind === "flip"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground"
          }`}
        >
          Lật thẻ
        </button>
        <button
          type="button"
          onClick={() => {
            setKind("listen");
            setFlipped(false);
          }}
          className={`rounded-apple-pill px-3 py-1 text-fine-print transition-colors active:scale-95 ${
            kind === "listen"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground"
          }`}
        >
          Nghe → đoán nghĩa
        </button>
      </div>

      {kind === "listen" && (
        <ListenCard
          key={current.vocabulary.id}
          card={current}
          queue={queue}
          onAnswer={(result) => void review(result)}
          speak={speak}
        />
      )}

      {kind === "flip" && (
      <>
      {/* 3D flip card — wrapped in a draggable shell. Swipe left = chưa thuộc,
          swipe right = đã thuộc. Only fires after the card is flipped so the
          learner has actually seen the answer. */}
      <motion.div
        className="mt-md mx-auto relative"
        style={{ perspective: "1200px" }}
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.6}
        dragSnapToOrigin
        whileDrag={{ cursor: "grabbing" }}
        onDragEnd={(_, info) => {
          if (!flipped) return;
          const SWIPE = 120;
          if (info.offset.x > SWIPE) void review("correct");
          else if (info.offset.x < -SWIPE) void review("wrong");
        }}
      >
        {/* Direction hints — show only when card is flipped + actively dragging */}
        {flipped && (
          <>
            <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-apple-pill bg-red-500/15 px-2 py-1 text-fine-print font-semibold text-red-600 opacity-0 transition-opacity">
              ← Chưa thuộc
            </div>
            <div className="pointer-events-none absolute right-3 top-3 z-10 rounded-apple-pill bg-emerald-500/15 px-2 py-1 text-fine-print font-semibold text-emerald-600 opacity-0 transition-opacity">
              Đã thuộc →
            </div>
          </>
        )}
        <motion.div
          onClick={() => setFlipped((f) => !f)}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.5, ease: [0.28, 0, 0.27, 1] }}
          className="relative w-full cursor-pointer select-none"
          style={{ transformStyle: "preserve-3d", minHeight: 280 }}
        >
          {/* Front */}
          <div
            className="absolute inset-0 overflow-hidden rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-sky-50 via-background to-indigo-50 dark:from-sky-500/10 dark:via-background dark:to-indigo-500/10 p-lg flex flex-col justify-center text-center"
            style={{ backfaceVisibility: "hidden" }}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -top-12 -right-12 size-32 rounded-full bg-gradient-to-br from-sky-300 to-indigo-300 opacity-25 blur-2xl"
            />
            <h2 className="text-hero-display tracking-apple text-foreground">
              {current.vocabulary.word}
            </h2>
            {current.vocabulary.phonetic && (
              <p className="mt-2 text-lead text-muted-foreground">
                {current.vocabulary.phonetic}
              </p>
            )}
            <div
              className="mt-md mx-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <SpeakButton text={current.vocabulary.word} variant="lg" />
            </div>
            <p className="mt-md text-fine-print text-muted-foreground">
              Bấm thẻ hoặc <kbd className="font-mono">Space</kbd> để lật
            </p>
          </div>
          {/* Back */}
          <div
            className="absolute inset-0 overflow-hidden rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-emerald-50 via-background to-teal-50 dark:from-emerald-500/10 dark:via-background dark:to-teal-500/10 p-lg flex flex-col justify-center text-center"
            style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -bottom-12 -left-12 size-32 rounded-full bg-gradient-to-br from-emerald-300 to-teal-300 opacity-25 blur-2xl"
            />
            <p className="text-display-md tracking-apple text-foreground">
              {current.vocabulary.meaning}
            </p>
            {current.vocabulary.example && (
              <p className="mt-md text-body text-muted-foreground italic">
                “{current.vocabulary.example}”
              </p>
            )}
          </div>
        </motion.div>

        {/* Side nav arrows — large hit targets next to the card */}
        <button
          type="button"
          aria-label="Thẻ trước"
          title="Thẻ trước"
          disabled={idx === 0}
          onClick={(e) => {
            e.stopPropagation();
            setIdx((i) => Math.max(0, i - 1));
            setFlipped(false);
          }}
          className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 sm:-translate-x-4 z-10 grid size-10 place-items-center rounded-full bg-background border border-apple-hairline shadow-sm text-foreground/70 hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed active:scale-95 transition"
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          type="button"
          aria-label="Thẻ sau"
          title="Thẻ sau"
          disabled={idx >= queue.length - 1}
          onClick={(e) => {
            e.stopPropagation();
            setIdx((i) => Math.min(queue.length - 1, i + 1));
            setFlipped(false);
          }}
          className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1 sm:translate-x-4 z-10 grid size-10 place-items-center rounded-full bg-background border border-apple-hairline shadow-sm text-foreground/70 hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed active:scale-95 transition"
        >
          <ChevronRight className="size-5" />
        </button>

        {/* Spacer to take up space since the card is absolutely positioned. */}
      </motion.div>

      <AnimatePresence mode="wait">
        {!flipped ? (
          <motion.div
            key="flip"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <Button
              size="lg"
              className="mt-md w-full h-12 rounded-apple-pill text-button-large"
              onClick={() => setFlipped(true)}
            >
              Hiện đáp án
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key="answer"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-md grid grid-cols-2 gap-md"
          >
            <Button
              size="lg"
              variant="destructive"
              className="h-12 rounded-apple-pill text-button-large gap-2"
              onClick={() => void review("wrong")}
            >
              <X className="size-4" />
              Chưa thuộc
              <kbd className="ml-1 rounded bg-black/10 px-1 text-fine-print">1</kbd>
            </Button>
            <Button
              size="lg"
              className="h-12 rounded-apple-pill text-button-large gap-2"
              onClick={() => void review("correct")}
            >
              <Check className="size-4" />
              Đã thuộc
              <kbd className="ml-1 rounded bg-white/15 px-1 text-fine-print">2</kbd>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="mt-md text-center text-fine-print text-muted-foreground inline-flex items-center justify-center gap-1 w-full">
        <Keyboard className="size-3" />
        <span>
          Space lật · 1 chưa thuộc · 2 đã thuộc · P phát âm · ←/→ chuyển thẻ · vuốt trái/phải sau khi lật
        </span>
      </p>
      </>
      )}
    </>
  );
}

// ── Listen card (Nghe → đoán nghĩa) ─────────────────────────────────────────
//
// 4 multiple-choice tile picker. The correct answer is the current card's
// meaning; distractors are randomly drawn from the rest of the queue and (if
// the queue is short) padded with placeholder text so the layout stays
// 4-square. The card auto-plays once on mount; learner can replay any time.
//
// On pick:
//  - correct → green flash → onAnswer("correct") → study mode advances.
//  - wrong   → red flash + reveal the correct choice → user clicks "Tiếp"
//              to send onAnswer("wrong").

function ListenCard({
  card,
  queue,
  onAnswer,
  speak,
}: {
  card: FlashcardDue;
  queue: FlashcardDue[];
  onAnswer: (result: "correct" | "wrong") => void;
  speak: (text: string) => void;
}) {
  const word = card.vocabulary.word;
  const meaning = card.vocabulary.meaning;

  const choices = useMemo(() => {
    const distractors = queue
      .filter((c) => c.vocabulary.id !== card.vocabulary.id)
      .map((c) => c.vocabulary.meaning)
      .filter((m) => m && m !== meaning);
    const pool = Array.from(new Set(distractors));
    // Fisher–Yates-ish: sort by random key.
    const picks = pool.sort(() => Math.random() - 0.5).slice(0, 3);
    while (picks.length < 3) picks.push(`— phương án ${picks.length + 1}`);
    return [...picks, meaning].sort(() => Math.random() - 0.5);
  }, [card.vocabulary.id, meaning, queue]);

  const correctIdx = choices.indexOf(meaning);
  const [picked, setPicked] = useState<number | null>(null);

  // Auto-play once when card mounts.
  useEffect(() => {
    const t = setTimeout(() => speak(word), 200);
    return () => clearTimeout(t);
  }, [word, speak]);

  const onPick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === correctIdx) {
      setTimeout(() => onAnswer("correct"), 600);
    }
  };

  return (
    <section className="mt-md">
      <div className="rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
        <button
          type="button"
          onClick={() => speak(word)}
          aria-label="Nghe lại"
          className="mx-auto grid size-20 place-items-center rounded-full bg-primary/10 text-primary hover:bg-primary/15 active:scale-95 transition"
        >
          <Volume2 className="size-9" />
        </button>
        <p className="mt-md text-tagline tracking-apple">
          {picked === null ? "Nghe và chọn nghĩa đúng" : word}
        </p>
        {card.vocabulary.phonetic && picked !== null && (
          <p className="text-caption text-muted-foreground">
            {card.vocabulary.phonetic}
          </p>
        )}
      </div>

      <div className="mt-md grid gap-2 sm:grid-cols-2">
        {choices.map((choice, i) => {
          const isCorrect = i === correctIdx;
          const isPicked = picked === i;
          const reveal = picked !== null;
          const cls = !reveal
            ? "border-apple-hairline bg-background hover:bg-muted"
            : isCorrect
              ? "border-emerald-500 bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
              : isPicked
                ? "border-red-500 bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300"
                : "border-apple-hairline bg-background opacity-60";
          return (
            <button
              key={`${choice}-${i}`}
              type="button"
              onClick={() => onPick(i)}
              disabled={reveal}
              className={`flex items-center gap-3 rounded-apple-md border px-4 py-3 text-left text-body transition-colors active:scale-[0.99] disabled:cursor-default ${cls}`}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full border border-current text-fine-print">
                {String.fromCharCode(65 + i)}
              </span>
              <span className="flex-1">{choice}</span>
              {reveal && isCorrect && <Check className="size-4" />}
              {reveal && isPicked && !isCorrect && <X className="size-4" />}
            </button>
          );
        })}
      </div>

      {picked !== null && picked !== correctIdx && (
        <Button
          size="lg"
          className="mt-md w-full h-12 rounded-apple-pill text-button-large"
          onClick={() => onAnswer("wrong")}
        >
          Tiếp
        </Button>
      )}
    </section>
  );
}

// ── Mastered tab (Đã thuộc) ─────────────────────────────────────────────────

function MasteredMode({
  onStudy,
}: {
  onStudy: (items: FlashcardDue[]) => void;
}) {
  const [items, setItems] = useState<FlashcardDue[]>([]);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [view, setView] = useState<"byDay" | "flat">("byDay");
  const loadedOnce = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await flashcardService.mastered(1, 200);
      setItems(res.items);
      setTotal(res.total);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không tải được");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!loadedOnce.current) {
      loadedOnce.current = true;
      load();
    }
  }, [load]);

  const buckets = useMemo(
    () => bucketByDay(items, (it) => it.progress.lastReviewedAt),
    [items],
  );

  const toggle = (vocabId: string) => {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(vocabId)) next.delete(vocabId);
      else next.add(vocabId);
      return next;
    });
  };

  const toggleDay = (dayItems: FlashcardDue[]) => {
    const ids = dayItems.map((it) => it.vocabulary.id);
    const allSelected = ids.every((id) => selected.has(id));
    setSelected((s) => {
      const next = new Set(s);
      if (allSelected) for (const id of ids) next.delete(id);
      else for (const id of ids) next.add(id);
      return next;
    });
  };

  const onSelectAll = () => {
    if (selected.size === items.length) setSelected(new Set());
    else setSelected(new Set(items.map((i) => i.vocabulary.id)));
  };

  const onRelearn = async () => {
    if (selected.size === 0) return;
    setSubmitting(true);
    try {
      const { updated } = await flashcardService.relearn(Array.from(selected));
      toast.success(`Đã reset ${updated} thẻ — qua tab "Ôn hôm nay" để bắt đầu`);
      setSelected(new Set());
      await load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không học lại được");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-md pb-24">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-body text-muted-foreground">
          {loading ? "Đang tải..." : `${total} thẻ đã thuộc`}
          {selected.size > 0 && ` • Đã chọn ${selected.size}`}
        </p>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <ViewToggle view={view} onChange={setView} />
          {items.length > 0 && (
            <>
              <Button variant="ghost" size="sm" onClick={onSelectAll}>
                {selected.size === items.length ? "Bỏ chọn tất cả" : "Chọn tất cả"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={selected.size === 0}
                onClick={() => {
                  const chosen = items.filter((it) => selected.has(it.vocabulary.id));
                  onStudy(chosen);
                }}
                className="gap-1.5"
              >
                <BookOpen className="size-3.5" />
                Ôn ({selected.size})
              </Button>
              <Button
                size="sm"
                disabled={selected.size === 0 || submitting}
                onClick={onRelearn}
                className="gap-1.5"
              >
                <GraduationCap className="size-3.5" />
                Học lại ({selected.size})
              </Button>
            </>
          )}
        </div>
      </div>

      {!loading && items.length === 0 && (
        <div className="mt-md rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
          <p className="text-body text-muted-foreground">
            Bạn chưa có thẻ nào ở trạng thái đã thuộc. Cứ ôn nhé!
          </p>
        </div>
      )}

      {view === "byDay" ? (
        <div className="mt-md space-y-md">
          {buckets.map((bucket) => {
            const dayIds = bucket.items.map((it) => it.vocabulary.id);
            const allSelected =
              dayIds.length > 0 && dayIds.every((id) => selected.has(id));
            const someSelected =
              !allSelected && dayIds.some((id) => selected.has(id));
            return (
              <section key={bucket.key}>
                <DayHeader
                  label={`Đã thuộc · ${bucket.label}`}
                  count={bucket.items.length}
                  allSelected={allSelected}
                  someSelected={someSelected}
                  onToggle={() => toggleDay(bucket.items)}
                  onStudy={() => onStudy(bucket.items)}
                  tone="emerald"
                />
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                  {bucket.items.map((item) => (
                    <MasteredCard
                      key={item.vocabulary.id}
                      item={item}
                      isSelected={selected.has(item.vocabulary.id)}
                      onToggle={() => toggle(item.vocabulary.id)}
                      onStudy={() => onStudy([item])}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      ) : (
        <ul className="mt-md grid gap-2 sm:grid-cols-2">
          {items.map((item) => (
            <MasteredCard
              key={item.vocabulary.id}
              item={item}
              isSelected={selected.has(item.vocabulary.id)}
              onToggle={() => toggle(item.vocabulary.id)}
              onStudy={() => onStudy([item])}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function MasteredCard({
  item,
  isSelected,
  onToggle,
  onStudy,
}: {
  item: FlashcardDue;
  isSelected: boolean;
  onToggle: () => void;
  onStudy: () => void;
}) {
  return (
    <li
      className={`flex items-start gap-3 rounded-apple-lg border p-md cursor-pointer transition-colors ${
        isSelected
          ? "border-primary bg-primary/5"
          : "border-apple-hairline bg-background hover:bg-muted"
      }`}
      onClick={onToggle}
    >
      <input
        type="checkbox"
        checked={isSelected}
        onChange={onToggle}
        onClick={(e) => e.stopPropagation()}
        className="mt-1 size-4 cursor-pointer accent-primary"
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-body-strong truncate">{item.vocabulary.word}</h3>
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <SpeakButton text={item.vocabulary.word} />
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onStudy}
              aria-label="Ôn ngay"
              title="Ôn ngay"
            >
              <BookOpen className="size-3.5" />
            </Button>
          </div>
        </div>
        {item.vocabulary.phonetic && (
          <p className="text-fine-print text-muted-foreground">
            {item.vocabulary.phonetic}
          </p>
        )}
        <p className="mt-1 text-caption text-muted-foreground line-clamp-2">
          {item.vocabulary.meaning}
        </p>
        <div className="mt-2 flex items-center gap-2 text-fine-print">
          <span className="rounded-apple-pill bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 px-2 py-0.5">
            ✓ Đã thuộc
          </span>
          <span className="text-muted-foreground">
            Box {item.progress.box} · streak {item.progress.correctStreak}
          </span>
        </div>
      </div>
    </li>
  );
}

// ── Shared helpers ──────────────────────────────────────────────────────────

function ViewToggle({
  view,
  onChange,
}: {
  view: "byDay" | "flat";
  onChange: (v: "byDay" | "flat") => void;
}) {
  return (
    <div className="flex gap-1 rounded-apple-pill bg-muted p-1">
      <button
        type="button"
        onClick={() => onChange("byDay")}
        className={`rounded-apple-pill px-3 py-1.5 text-fine-print transition-colors active:scale-95 ${
          view === "byDay"
            ? "bg-background text-foreground shadow-sm"
            : "text-muted-foreground"
        }`}
      >
        Theo ngày
      </button>
      <button
        type="button"
        onClick={() => onChange("flat")}
        className={`rounded-apple-pill px-3 py-1.5 text-fine-print transition-colors active:scale-95 ${
          view === "flat"
            ? "bg-background text-foreground shadow-sm"
            : "text-muted-foreground"
        }`}
      >
        Tất cả
      </button>
    </div>
  );
}

function DayHeader({
  label,
  count,
  allSelected,
  someSelected,
  onToggle,
  onStudy,
  tone,
}: {
  label: string;
  count: number;
  allSelected: boolean;
  someSelected: boolean;
  onToggle: () => void;
  onStudy: () => void;
  tone: "sky" | "emerald" | "rose";
}) {
  const accent =
    tone === "emerald"
      ? "text-emerald-500 accent-emerald-500"
      : tone === "rose"
        ? "text-rose-500 accent-rose-500"
        : "text-sky-500 accent-sky-500";
  return (
    <header className="flex items-center justify-between gap-2 mb-2">
      <label className="flex items-center gap-3 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={allSelected}
          ref={(el) => {
            if (el) el.indeterminate = someSelected;
          }}
          onChange={onToggle}
          className={`size-4 cursor-pointer ${accent.split(" ")[1]}`}
        />
        <span className={`inline-flex items-center gap-1.5 text-body-strong`}>
          <CalendarDays className={`size-4 ${accent.split(" ")[0]}`} />
          {label}
        </span>
        <span className="text-caption text-muted-foreground">{count} từ</span>
      </label>
      <button
        type="button"
        onClick={onStudy}
        disabled={count === 0}
        className="inline-flex items-center gap-1.5 rounded-apple-pill border border-apple-hairline bg-background/70 px-3 py-1 text-fine-print font-semibold text-foreground/80 hover:bg-muted active:scale-95 transition"
      >
        <BookOpen className="size-3.5" />
        Ôn cả nhóm
      </button>
    </header>
  );
}

// ── Toàn deck (all cards user has added) ────────────────────────────────────

function DeckMode({
  onStudy,
}: {
  onStudy: (items: FlashcardDue[]) => void;
}) {
  const [items, setItems] = useState<FlashcardDue[]>([]);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState<DeckFilter>("all");
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"byDay" | "flat">("byDay");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await flashcardService.deck({
        page: 1,
        limit: 200,
        status: filter === "all" ? undefined : filter,
      });
      setItems(res.items);
      setTotal(res.total);
      setSelected(new Set()); // reset selection when filter changes
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không tải được");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const buckets = useMemo(
    () => bucketByDay(items, (it) => it.progress.lastReviewedAt ?? it.progress.nextReviewAt),
    [items],
  );

  const filterTabs: { value: DeckFilter; label: string }[] = [
    { value: "all", label: "Tất cả" },
    { value: "due", label: "Đến hạn" },
    { value: "learning", label: "Đang học" },
    { value: "mastered", label: "Đã thuộc" },
  ];

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleDay = (dayItems: FlashcardDue[]) => {
    const ids = dayItems.map((it) => it.vocabulary.id);
    const allSelected = ids.every((id) => selected.has(id));
    setSelected((s) => {
      const next = new Set(s);
      if (allSelected) for (const id of ids) next.delete(id);
      else for (const id of ids) next.add(id);
      return next;
    });
  };

  const onStudySelected = () => {
    const chosen = items.filter((it) => selected.has(it.vocabulary.id));
    if (chosen.length === 0) return;
    onStudy(chosen);
  };

  return (
    <section className="mt-md pb-24">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-body text-muted-foreground">
          {loading ? "Đang tải..." : `${total} thẻ trong deck`}
          {selected.size > 0 && ` • Đã chọn ${selected.size}`}
        </p>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <ViewToggle view={view} onChange={setView} />
          {selected.size > 0 ? (
            <Button
              size="sm"
              onClick={onStudySelected}
              className="gap-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white border-0"
            >
              <BookOpen className="size-3.5" />
              Ôn ({selected.size})
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              disabled={items.length === 0}
              onClick={() => onStudy(items)}
              className="gap-1.5"
            >
              <BookOpen className="size-3.5" />
              Ôn cả tab ({items.length})
            </Button>
          )}
          <div className="flex gap-1 rounded-apple-pill bg-muted p-1">
            {filterTabs.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setFilter(f.value)}
                className={`rounded-apple-pill px-3 py-1 text-fine-print transition-colors active:scale-95 ${
                  filter === f.value
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!loading && items.length === 0 && (
        <div className="mt-md rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
          <p className="text-body text-muted-foreground">
            Chưa có thẻ nào ở mục này. Thêm từ vào deck từ <strong>Thư viện từ vựng</strong> rồi quay lại.
          </p>
        </div>
      )}

      {view === "byDay" ? (
        <div className="mt-md space-y-md">
          {buckets.map((bucket) => {
            const dayIds = bucket.items.map((it) => it.vocabulary.id);
            const allSelected =
              dayIds.length > 0 && dayIds.every((id) => selected.has(id));
            const someSelected =
              !allSelected && dayIds.some((id) => selected.has(id));
            return (
              <section key={bucket.key}>
                <DayHeader
                  label={`Ôn gần nhất · ${bucket.label}`}
                  count={bucket.items.length}
                  allSelected={allSelected}
                  someSelected={someSelected}
                  onToggle={() => toggleDay(bucket.items)}
                  onStudy={() => onStudy(bucket.items)}
                  tone="sky"
                />
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                  {bucket.items.map((item) => (
                    <DeckCard
                      key={item.progress.id}
                      item={item}
                      isSelected={selected.has(item.vocabulary.id)}
                      onToggle={() => toggle(item.vocabulary.id)}
                      onStudy={() => onStudy([item])}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      ) : (
        <ul className="mt-md grid gap-2 sm:grid-cols-2">
          {items.map((item) => (
            <DeckCard
              key={item.progress.id}
              item={item}
              isSelected={selected.has(item.vocabulary.id)}
              onToggle={() => toggle(item.vocabulary.id)}
              onStudy={() => onStudy([item])}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function DeckCard({
  item,
  isSelected,
  onToggle,
  onStudy,
}: {
  item: FlashcardDue;
  isSelected: boolean;
  onToggle: () => void;
  onStudy: () => void;
}) {
  const isMastered = item.progress.mastered;
  const isDue =
    !isMastered && new Date(item.progress.nextReviewAt) <= new Date();
  const statusLabel = isMastered
    ? "Đã thuộc"
    : isDue
      ? "Đến hạn"
      : "Đang học";
  const statusClass = isMastered
    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
    : isDue
      ? "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
      : "bg-muted text-muted-foreground";
  return (
    <li
      onClick={onToggle}
      className={`rounded-apple-lg border p-md cursor-pointer transition-colors ${
        isSelected
          ? "border-primary bg-primary/5"
          : "border-apple-hairline bg-background hover:bg-muted"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0 flex-1">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={onToggle}
            onClick={(e) => e.stopPropagation()}
            className="mt-1 size-4 cursor-pointer accent-primary shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 flex-wrap">
              <h3 className="text-body-strong truncate">{item.vocabulary.word}</h3>
              {item.vocabulary.phonetic && (
                <span className="text-fine-print text-muted-foreground">
                  {item.vocabulary.phonetic}
                </span>
              )}
            </div>
            <p className="mt-1 text-caption text-muted-foreground line-clamp-2">
              {item.vocabulary.meaning}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <SpeakButton text={item.vocabulary.word} />
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onStudy}
            aria-label="Ôn thẻ này"
            title="Ôn thẻ này"
          >
            <BookOpen className="size-3.5" />
          </Button>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2 text-fine-print text-muted-foreground flex-wrap">
        <span className={`rounded-apple-pill px-2 py-0.5 ${statusClass}`}>
          {statusLabel}
        </span>
        <span>Box {item.progress.box}</span>
        <span>•</span>
        <span>
          Đến hạn{" "}
          {new Date(item.progress.nextReviewAt).toLocaleDateString("vi-VN")}
        </span>
      </div>
    </li>
  );
}
