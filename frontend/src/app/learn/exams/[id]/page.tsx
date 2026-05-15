"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Clock, Send, Trophy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { examService } from "@/lib/services";
import type { ExamAttempt } from "@/lib/types";
import { ApiError } from "@/lib/api";

type Phase = "loading" | "ready" | "submitting" | "done" | "error";

const LOCAL_KEY = (attemptId: string) => `chiba.exam.${attemptId}`;

export default function ExamTakePage() {
  const params = useParams<{ id: string }>();
  const examId = params?.id;
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("loading");
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [cursor, setCursor] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const submittedRef = useRef(false);

  // ── Bootstrapping ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!examId) return;
    let cancelled = false;
    (async () => {
      try {
        const a = await examService.start(examId);
        if (cancelled) return;
        // Restore local draft if present.
        const draft = localStorage.getItem(LOCAL_KEY(a.id));
        const restored = draft ? (JSON.parse(draft) as number[]) : null;
        const fresh =
          restored && restored.length === a.questions.length
            ? restored
            : new Array(a.questions.length).fill(-1);
        setAttempt(a);
        setAnswers(fresh);
        const expiresAt = new Date(a.expiresAt).getTime();
        setRemaining(Math.max(0, expiresAt - Date.now()));
        setPhase("ready");
      } catch (e) {
        toast.error(e instanceof ApiError ? e.message : "Không khởi tạo được bài thi");
        setPhase("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [examId]);

  // Persist answers locally so a reload doesn't lose work.
  useEffect(() => {
    if (attempt) {
      localStorage.setItem(LOCAL_KEY(attempt.id), JSON.stringify(answers));
    }
  }, [attempt, answers]);

  // ── Countdown ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "ready" || !attempt) return;
    const expiresAt = new Date(attempt.expiresAt).getTime();
    const tick = () => {
      const left = Math.max(0, expiresAt - Date.now());
      setRemaining(left);
      if (left <= 0 && !submittedRef.current) {
        submittedRef.current = true;
        void submit(true);
      }
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, attempt]);

  const submit = useCallback(
    async (auto = false) => {
      if (!attempt) return;
      setPhase("submitting");
      try {
        const submitted = await examService.submit(attempt.id, answers);
        setAttempt(submitted);
        localStorage.removeItem(LOCAL_KEY(attempt.id));
        toast.success(
          auto
            ? `Hết giờ — đã tự nộp. Bạn đúng ${submitted.correctCount}/${submitted.questions.length}.`
            : `Đã nộp bài: ${submitted.correctCount}/${submitted.questions.length}`,
        );
        setPhase("done");
      } catch (e) {
        toast.error(e instanceof ApiError ? e.message : "Không nộp được");
        setPhase("ready");
      }
    },
    [attempt, answers],
  );

  const select = (choiceIdx: number) => {
    if (phase !== "ready") return;
    setAnswers((prev) => {
      const next = [...prev];
      next[cursor] = choiceIdx;
      return next;
    });
  };

  const answeredCount = useMemo(
    () => answers.filter((a) => a !== -1).length,
    [answers],
  );

  if (phase === "loading") {
    return (
      <div className="mx-auto max-w-2xl px-md py-lg md:px-lg">
        <p className="text-body text-muted-foreground">Đang chuẩn bị bài thi...</p>
      </div>
    );
  }

  if (phase === "error" || !attempt) {
    return (
      <div className="mx-auto max-w-2xl px-md py-lg md:px-lg">
        <h1 className="text-display-md tracking-apple">Không mở được bài thi</h1>
        <p className="mt-2 text-body text-muted-foreground">
          Có thể chưa đủ từ vựng trong kho hoặc bài thi đã bị gỡ. Hãy quay lại danh sách.
        </p>
        <Button className="mt-md" onClick={() => router.push("/learn/exams")}>
          Quay lại
        </Button>
      </div>
    );
  }

  // ── Result view ───────────────────────────────────────────────────────────
  if (phase === "done") {
    return (
      <div className="mx-auto max-w-2xl px-md py-lg md:px-lg">
        <motion.section
          initial={{ y: 8, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="rounded-apple-lg border border-apple-hairline bg-background p-lg text-center"
        >
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
            <Trophy className="size-6" />
          </div>
          <h1 className="mt-md text-display-md tracking-apple">
            Bạn được {attempt.score} điểm
          </h1>
          <p className="mt-1 text-body text-muted-foreground">
            Đúng {attempt.correctCount}/{attempt.questions.length} câu
            {attempt.status === "expired" ? " (hết giờ)" : ""}
          </p>
          <div className="mt-md flex justify-center gap-2">
            <Link href={`/learn/exams/${examId}/leaderboard`}>
              <Button variant="outline" className="gap-1.5">
                <Trophy className="size-4" />
                Xem BXH
              </Button>
            </Link>
            <Link href="/learn/exams">
              <Button>Bài thi khác</Button>
            </Link>
          </div>
        </motion.section>

        <h2 className="mt-lg text-tagline">Xem lại đáp án</h2>
        <ul className="mt-md space-y-2">
          {attempt.questions.map((q, i) => {
            const picked = attempt.answers[i] ?? -1;
            const isCorrect = picked === q.correctIndex;
            return (
              <li
                key={i}
                className="rounded-apple-lg border border-apple-hairline bg-background p-md"
              >
                <p className="text-body-strong">
                  {i + 1}. {q.prompt}
                </p>
                <ul className="mt-2 space-y-1">
                  {q.choices.map((c, j) => {
                    const isPicked = picked === j;
                    const isAnswer = q.correctIndex === j;
                    return (
                      <li
                        key={j}
                        className={`rounded-apple-md px-3 py-1.5 text-body ${
                          isAnswer
                            ? "bg-emerald-100 text-emerald-800"
                            : isPicked
                              ? "bg-red-100 text-red-700"
                              : "text-muted-foreground"
                        }`}
                      >
                        {c}
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-1 text-fine-print text-muted-foreground">
                  {isCorrect ? "✓ Bạn trả lời đúng" : picked === -1 ? "— Chưa trả lời" : "✗ Chưa đúng"}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  // ── Take view ─────────────────────────────────────────────────────────────
  const total = attempt.questions.length;
  const q = attempt.questions[cursor];
  if (!q) return null;
  const mins = Math.floor(remaining / 60000);
  const secs = Math.floor((remaining % 60000) / 1000);
  const lowTime = remaining < 30000;

  return (
    <div className="mx-auto max-w-2xl px-md py-lg md:px-lg">
      <header className="flex items-center justify-between gap-md">
        <div>
          <span className="text-caption text-muted-foreground">
            Câu {cursor + 1} / {total} • Đã trả lời {answeredCount}/{total}
          </span>
        </div>
        <div
          className={`flex items-center gap-1.5 rounded-apple-pill px-3 py-1.5 text-button-utility ${
            lowTime ? "bg-red-100 text-red-700" : "bg-muted text-foreground"
          }`}
        >
          <Clock className="size-3.5" />
          {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
        </div>
      </header>

      <div className="mt-md h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <motion.div
          className="h-full bg-primary"
          initial={false}
          animate={{ width: `${((cursor + 1) / total) * 100}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={cursor}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2 }}
          className="mt-md rounded-apple-lg border border-apple-hairline bg-background p-lg"
        >
          <h2 className="text-display-md tracking-apple text-foreground">
            {q.prompt}
          </h2>
          {q.phonetic && (
            <p className="mt-1 text-body text-muted-foreground">{q.phonetic}</p>
          )}
          <ul className="mt-md grid gap-2">
            {q.choices.map((choice, i) => {
              const picked = answers[cursor] === i;
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => select(i)}
                    className={`group flex w-full items-center gap-3 rounded-apple-md border px-4 py-3 text-left text-body transition-colors active:scale-[0.99] ${
                      picked
                        ? "border-primary bg-primary/5 text-foreground"
                        : "border-apple-hairline bg-background hover:bg-muted"
                    }`}
                  >
                    <span
                      className={`grid size-7 shrink-0 place-items-center rounded-full border text-fine-print ${
                        picked
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border text-muted-foreground"
                      }`}
                    >
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="flex-1">{choice}</span>
                    {picked && <Check className="size-4 text-primary" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </motion.div>
      </AnimatePresence>

      <footer className="mt-md flex items-center justify-between gap-2">
        <Button
          variant="outline"
          disabled={cursor === 0}
          onClick={() => setCursor((c) => Math.max(0, c - 1))}
          className="gap-1.5"
        >
          <ArrowLeft className="size-3.5" />
          Câu trước
        </Button>
        {cursor < total - 1 ? (
          <Button
            onClick={() => setCursor((c) => Math.min(total - 1, c + 1))}
            className="gap-1.5"
          >
            Câu sau
            <ArrowRight className="size-3.5" />
          </Button>
        ) : (
          <Button
            onClick={() => submit(false)}
            disabled={phase === "submitting"}
            className="gap-1.5"
          >
            <Send className="size-3.5" />
            {phase === "submitting" ? "Đang nộp..." : "Nộp bài"}
          </Button>
        )}
      </footer>
    </div>
  );
}
