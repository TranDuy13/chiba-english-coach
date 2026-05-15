"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, RotateCcw, Sparkles, Volume2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { flashcardService } from "@/lib/services";
import type { FlashcardDue } from "@/lib/types";
import { ApiError } from "@/lib/api";

type LoadState = "loading" | "ready" | "empty" | "done";

export default function FlashcardStudyPage() {
  const [state, setState] = useState<LoadState>("loading");
  const [queue, setQueue] = useState<FlashcardDue[]>([]);
  const [idx, setIdx] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [stats, setStats] = useState({ correct: 0, wrong: 0 });
  const [seeding, setSeeding] = useState(false);

  const current = queue[idx];

  const loadDue = useCallback(async () => {
    setState("loading");
    try {
      const due = await flashcardService.due(20);
      if (due.length === 0) {
        setState("empty");
      } else {
        setQueue(due);
        setIdx(0);
        setShowAnswer(false);
        setStats({ correct: 0, wrong: 0 });
        setState("ready");
      }
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không tải được thẻ");
      setState("empty");
    }
  }, []);

  useEffect(() => {
    loadDue();
  }, [loadDue]);

  const onSeed = async () => {
    setSeeding(true);
    try {
      const { added } = await flashcardService.seed(20);
      if (added === 0) {
        toast("Chưa có từ vựng trong hệ thống. Hãy đóng góp trước!");
      } else {
        toast.success(`Đã thêm ${added} thẻ vào deck — bắt đầu nào!`);
        await loadDue();
      }
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không khởi tạo được deck");
    } finally {
      setSeeding(false);
    }
  };

  const review = async (result: "correct" | "wrong") => {
    if (!current) return;
    setStats((s) => ({
      ...s,
      [result]: s[result] + 1,
    }));
    try {
      await flashcardService.review(current.vocabulary.id, result);
    } catch {
      /* keep local progress optimistic */
    }
    if (idx + 1 >= queue.length) {
      setState("done");
    } else {
      setIdx((i) => i + 1);
      setShowAnswer(false);
    }
  };

  const speak = () => {
    if (typeof window === "undefined" || !current) return;
    const utter = new SpeechSynthesisUtterance(current.vocabulary.word);
    utter.lang = "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  };

  const progress = useMemo(() => {
    if (queue.length === 0) return 0;
    return Math.round(((idx + (showAnswer ? 0.5 : 0)) / queue.length) * 100);
  }, [idx, showAnswer, queue.length]);

  return (
    <div className="mx-auto max-w-2xl px-md py-lg md:px-lg">
      <header>
        <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-primary/10 px-3 py-1 text-caption-strong text-primary">
          <Sparkles className="size-3.5" />
          Phiên học Leitner
        </span>
        <h1 className="mt-md text-display-lg tracking-apple">Flashcard</h1>
      </header>

      {state === "loading" && (
        <p className="mt-lg text-body text-muted-foreground">Đang tải thẻ...</p>
      )}

      {state === "empty" && (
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
      )}

      {state === "done" && (
        <div className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
            <Sparkles className="size-6" />
          </div>
          <h2 className="mt-md text-display-md tracking-apple">Hoàn thành!</h2>
          <p className="mt-1 text-body text-muted-foreground">
            Bạn vừa ôn xong {queue.length} thẻ • Đúng {stats.correct} • Sai {stats.wrong}
          </p>
          <div className="mt-md flex justify-center gap-2">
            <Button onClick={loadDue} className="gap-2">
              <RotateCcw className="size-4" />
              Tải thêm thẻ
            </Button>
            <Link href="/learn">
              <Button variant="outline">Quay lại trang chính</Button>
            </Link>
          </div>
        </div>
      )}

      {state === "ready" && current && (
        <>
          <div className="mt-md h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <motion.div
              className="h-full bg-primary"
              initial={false}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
          <p className="mt-1 text-caption text-muted-foreground">
            {idx + 1} / {queue.length} • Box {current.progress.box}
          </p>

          <AnimatePresence mode="wait">
            <motion.div
              key={current.vocabulary.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className="mt-md rounded-apple-lg border border-apple-hairline bg-background p-lg min-h-[260px] flex flex-col justify-center text-center"
            >
              <h2 className="text-hero-display tracking-apple text-foreground">
                {current.vocabulary.word}
              </h2>
              {current.vocabulary.phonetic && (
                <p className="mt-2 text-lead text-muted-foreground">
                  {current.vocabulary.phonetic}
                </p>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={speak}
                className="mt-md mx-auto gap-1.5"
              >
                <Volume2 className="size-4" /> Phát âm
              </Button>

              {showAnswer && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-md border-t border-border pt-md"
                >
                  <p className="text-tagline text-foreground">
                    {current.vocabulary.meaning}
                  </p>
                  {current.vocabulary.example && (
                    <p className="mt-2 text-body text-muted-foreground italic">
                      “{current.vocabulary.example}”
                    </p>
                  )}
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>

          {!showAnswer ? (
            <Button
              size="lg"
              className="mt-md w-full h-12 rounded-apple-pill text-button-large"
              onClick={() => setShowAnswer(true)}
            >
              Hiện đáp án
            </Button>
          ) : (
            <div className="mt-md grid grid-cols-2 gap-md">
              <Button
                size="lg"
                variant="destructive"
                className="h-12 rounded-apple-pill text-button-large gap-2"
                onClick={() => review("wrong")}
              >
                <X className="size-4" />
                Chưa thuộc
              </Button>
              <Button
                size="lg"
                className="h-12 rounded-apple-pill text-button-large gap-2"
                onClick={() => review("correct")}
              >
                <Check className="size-4" />
                Đã thuộc
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
