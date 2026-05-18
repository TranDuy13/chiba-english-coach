"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Keyboard,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { SpeakButton } from "@/components/speak/speak-button";
import { flashcardService } from "@/lib/services";
import { useSpeak } from "@/lib/use-speak";
import { usePreferences } from "@/stores/preferences.store";
import { useStreak } from "@/stores/streak.store";
import type { FlashcardDue } from "@/lib/types";

type Status = "ready" | "done";

export interface FlashcardSessionProps {
  /** The cards to review (in order). */
  queue: FlashcardDue[];
  /** Optional context label shown in the session banner. */
  label?: string | null;
  /** Called when the learner exits early or finishes + clicks close. */
  onExit?: () => void;
  /** Called every time a card is reviewed (after the backend ack). */
  onReview?: (
    vocabularyId: string,
    result: "correct" | "wrong",
  ) => void;
}

/**
 * Self-contained flashcard study UI. Lift this into a Dialog, Sheet, or
 * an inline panel — it owns its own state, never reads from any route
 * params or shared session stores.
 *
 * Differences vs the `/flashcard` StudyMode:
 * - No "Ôn hôm nay" / "Toàn deck" / "Đã thuộc" tab — the caller already
 *   curated the queue.
 * - Smaller, modal-friendly footprint.
 * - Listen-mode + keyboard shortcuts left in.
 */
export function FlashcardSession({
  queue,
  label,
  onExit,
  onReview,
}: FlashcardSessionProps) {
  const { speak } = useSpeak();
  const autoPronounce = usePreferences((s) => s.autoPronounce);
  const setAutoPronounce = usePreferences((s) => s.setAutoPronounce);
  const bumpStreak = useStreak((s) => s.bump);

  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [stats, setStats] = useState({ correct: 0, wrong: 0 });
  const [status, setStatus] = useState<Status>("ready");

  // Reset state when the queue identity changes — supports re-entering
  // the same modal with a different selection.
  useEffect(() => {
    setIdx(0);
    setFlipped(false);
    setStats({ correct: 0, wrong: 0 });
    setStatus("ready");
  }, [queue]);

  const current = queue[idx];

  // Auto-pronounce when the front of a new card appears.
  useEffect(() => {
    if (status !== "ready" || !current || flipped || !autoPronounce) return;
    const t = setTimeout(() => speak(current.vocabulary.word), 150);
    return () => clearTimeout(t);
  }, [status, current, flipped, autoPronounce, speak]);

  const review = useCallback(
    async (result: "correct" | "wrong") => {
      if (!current || !flipped) return;
      setStats((s) => ({ ...s, [result]: s[result] + 1 }));
      try {
        await flashcardService.review(current.vocabulary.id, result);
        bumpStreak();
        onReview?.(current.vocabulary.id, result);
      } catch {
        /* keep optimistic */
      }
      if (idx + 1 >= queue.length) setStatus("done");
      else {
        setIdx((i) => i + 1);
        setFlipped(false);
      }
    },
    [current, flipped, idx, queue.length, bumpStreak, onReview],
  );

  // Keyboard shortcuts — scoped to this session.
  useEffect(() => {
    if (status !== "ready") return;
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
  }, [status, flipped, current, speak, review, queue.length]);

  const progress = useMemo(() => {
    if (queue.length === 0) return 0;
    return Math.round(((idx + (flipped ? 0.5 : 0)) / queue.length) * 100);
  }, [idx, flipped, queue.length]);

  if (queue.length === 0) {
    return (
      <div className="rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
        <p className="text-body text-muted-foreground">
          Chưa có thẻ nào để ôn.
        </p>
      </div>
    );
  }

  if (status === "done") {
    return (
      <div className="relative overflow-hidden rounded-apple-lg border border-emerald-300/60 bg-gradient-to-br from-emerald-50 via-background to-teal-50 dark:from-emerald-500/10 dark:to-teal-500/10 p-lg text-center">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-gradient-to-br from-emerald-400 to-teal-400 opacity-25 blur-3xl"
        />
        <motion.div
          initial={{ scale: 0.8, rotate: -10 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 220, damping: 14 }}
          className="relative mx-auto grid size-16 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-xl shadow-emerald-500/40"
        >
          <Sparkles className="size-7" strokeWidth={2.3} />
        </motion.div>
        <h2 className="relative mt-md text-display-md tracking-apple">
          Hoàn thành!
        </h2>
        <p className="relative mt-1 text-body text-muted-foreground">
          Đúng {stats.correct} • Sai {stats.wrong} • {queue.length} thẻ
        </p>
        {onExit && (
          <Button onClick={onExit} className="relative mt-md">
            Đóng phiên ôn
          </Button>
        )}
      </div>
    );
  }

  if (!current) return null;

  return (
    <div>
      {label && (
        <div className="mb-3 flex items-center justify-between rounded-apple-md bg-primary/5 border border-primary/20 px-3 py-2 text-caption text-primary">
          <span>
            Đang ôn · {label} — {queue.length} thẻ
          </span>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="text-fine-print font-semibold hover:underline underline-offset-4"
            >
              Thoát
            </button>
          )}
        </div>
      )}

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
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

      {/* 3D flip card with swipe gesture */}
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
        <motion.div
          onClick={() => setFlipped((f) => !f)}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.5, ease: [0.28, 0, 0.27, 1] }}
          className="relative w-full cursor-pointer select-none"
          style={{ transformStyle: "preserve-3d", minHeight: 240 }}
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
            <h2 className="text-display-lg tracking-apple text-foreground">
              {current.vocabulary.word}
            </h2>
            {current.vocabulary.phonetic && (
              <p className="mt-2 text-body text-muted-foreground">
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
        <div style={{ minHeight: 240 }} />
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
          Space lật · 1 chưa thuộc · 2 đã thuộc · P phát âm · ←/→ chuyển thẻ · vuốt trái/phải
        </span>
      </p>
    </div>
  );
}
