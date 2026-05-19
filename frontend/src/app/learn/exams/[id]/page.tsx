"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Send,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { examService } from "@/lib/services";
import type { ExamAttempt, ExamSectionSnapshot } from "@/lib/types";
import { ApiError, resolveAssetUrl } from "@/lib/api";

type Phase = "loading" | "ready" | "submitting" | "done" | "error";

const LOCAL_KEY = (attemptId: string) => `chiba.exam.${attemptId}`;
const LOCAL_KEY_ESSAY = (attemptId: string) => `chiba.exam.${attemptId}.essay`;

const SECTION_KIND_LABEL: Record<ExamSectionSnapshot["kind"], string> = {
  listening: "Nghe",
  reading: "Đọc",
  grammar: "Ngữ pháp",
  vocabulary: "Từ vựng",
  writing: "Viết",
  speaking: "Nói",
};

export default function ExamTakePage() {
  const params = useParams<{ id: string }>();
  const examId = params?.id;
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("loading");
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [essayAnswers, setEssayAnswers] = useState<string[]>([]);
  const [cursor, setCursor] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const submittedRef = useRef(false);

  const structured = (attempt?.sections?.length ?? 0) > 0;

  // ── Bootstrapping ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!examId) return;
    let cancelled = false;
    (async () => {
      try {
        const a = await examService.start(examId);
        if (cancelled) return;
        const draft = localStorage.getItem(LOCAL_KEY(a.id));
        const restored = draft ? (JSON.parse(draft) as number[]) : null;
        const freshAnswers =
          restored && restored.length === a.questions.length
            ? restored
            : new Array(a.questions.length).fill(-1);

        const essayDraft = localStorage.getItem(LOCAL_KEY_ESSAY(a.id));
        const restoredEssay = essayDraft
          ? (JSON.parse(essayDraft) as string[])
          : null;
        const freshEssay =
          restoredEssay && restoredEssay.length === a.questions.length
            ? restoredEssay
            : new Array(a.questions.length).fill("");

        setAttempt(a);
        setAnswers(freshAnswers);
        setEssayAnswers(freshEssay);
        const expiresAt = new Date(a.expiresAt).getTime();
        setRemaining(Math.max(0, expiresAt - Date.now()));
        setPhase("ready");
      } catch (e) {
        toast.error(
          e instanceof ApiError ? e.message : "Không khởi tạo được bài thi",
        );
        setPhase("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [examId]);

  // Persist drafts so a reload doesn't lose work.
  useEffect(() => {
    if (attempt) {
      localStorage.setItem(LOCAL_KEY(attempt.id), JSON.stringify(answers));
      localStorage.setItem(
        LOCAL_KEY_ESSAY(attempt.id),
        JSON.stringify(essayAnswers),
      );
    }
  }, [attempt, answers, essayAnswers]);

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
        const submitted = await examService.submit(
          attempt.id,
          answers,
          essayAnswers,
        );
        setAttempt(submitted);
        localStorage.removeItem(LOCAL_KEY(attempt.id));
        localStorage.removeItem(LOCAL_KEY_ESSAY(attempt.id));
        toast.success(
          auto
            ? `Hết giờ — đã tự nộp. Bạn đúng ${submitted.correctCount} câu.`
            : `Đã nộp bài: đúng ${submitted.correctCount} câu`,
        );
        setPhase("done");
      } catch (e) {
        toast.error(e instanceof ApiError ? e.message : "Không nộp được");
        setPhase("ready");
      }
    },
    [attempt, answers, essayAnswers],
  );

  const select = (questionIdx: number, choiceIdx: number) => {
    if (phase !== "ready") return;
    setAnswers((prev) => {
      const next = [...prev];
      next[questionIdx] = choiceIdx;
      return next;
    });
  };

  const setEssay = (questionIdx: number, text: string) => {
    if (phase !== "ready") return;
    setEssayAnswers((prev) => {
      const next = [...prev];
      next[questionIdx] = text;
      return next;
    });
  };

  const answeredCount = useMemo(
    () =>
      attempt
        ? attempt.questions.filter((q, i) =>
            q.kind === "mcq"
              ? answers[i] !== -1
              : (essayAnswers[i] ?? "").trim().length > 0,
          ).length
        : 0,
    [attempt, answers, essayAnswers],
  );

  if (phase === "loading") {
    return (
      <div className="mx-auto max-w-2xl px-md py-lg md:px-lg">
        <p className="text-body text-muted-foreground">
          Đang chuẩn bị bài thi...
        </p>
      </div>
    );
  }

  if (phase === "error" || !attempt) {
    return (
      <div className="mx-auto max-w-2xl px-md py-lg md:px-lg">
        <h1 className="text-display-md tracking-apple">
          Không mở được bài thi
        </h1>
        <p className="mt-2 text-body text-muted-foreground">
          Bài thi có thể chưa được soạn nội dung, chưa đủ từ vựng, hoặc đã bị
          gỡ. Hãy quay lại danh sách.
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
            Đúng {attempt.correctCount} câu trắc nghiệm
            {attempt.status === "expired" ? " (hết giờ)" : ""}
            {attempt.questions.some((q) => q.kind !== "mcq") &&
              " · Phần tự luận/nói chờ admin chấm"}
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
        <div className="mt-md space-y-lg">
          {renderReview(attempt, answers, essayAnswers)}
        </div>
      </div>
    );
  }

  // ── Take view ─────────────────────────────────────────────────────────────
  const total = attempt.questions.length;
  const mins = Math.floor(remaining / 60000);
  const secs = Math.floor((remaining % 60000) / 1000);
  const lowTime = remaining < 30000;

  const timerBar = (
    <header className="sticky top-0 z-10 -mx-md mb-md flex items-center justify-between gap-md border-b border-apple-hairline bg-background/90 px-md py-2 backdrop-blur md:-mx-lg md:px-lg">
      <span className="text-caption text-muted-foreground">
        Đã trả lời {answeredCount}/{total}
      </span>
      <div
        className={`flex items-center gap-1.5 rounded-apple-pill px-3 py-1.5 text-button-utility ${
          lowTime ? "bg-red-100 text-red-700" : "bg-muted text-foreground"
        }`}
      >
        <Clock className="size-3.5" />
        {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
      </div>
    </header>
  );

  // Structured (TOEIC/IELTS/custom): all sections on one scrollable page.
  if (structured) {
    let qIdx = -1;
    return (
      <div className="mx-auto max-w-3xl px-md py-lg md:px-lg">
        {timerBar}
        <div className="space-y-lg">
          {attempt.sections.map((section, sIdx) => {
            const sectionQuestions = attempt.questions
              .map((q, i) => ({ q, i }))
              .filter((x) => x.q.sectionIndex === sIdx);
            return (
              <section
                key={sIdx}
                className="rounded-apple-lg border border-apple-hairline bg-background p-lg"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded-apple-pill bg-primary/10 px-2 py-0.5 text-fine-print text-primary">
                    {SECTION_KIND_LABEL[section.kind]}
                  </span>
                  {section.code && (
                    <span className="rounded-apple-pill bg-muted px-2 py-0.5 text-fine-print text-muted-foreground">
                      {section.code}
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-tagline tracking-apple">
                  {section.title}
                </h2>
                {section.instructions && (
                  <p className="mt-1 whitespace-pre-line text-body text-muted-foreground">
                    {section.instructions}
                  </p>
                )}

                {section.audioUrl && (
                  <audio
                    controls
                    src={resolveAssetUrl(section.audioUrl)}
                    className="mt-md w-full"
                  />
                )}

                {section.passage && (
                  <div className="mt-md whitespace-pre-line rounded-apple-md bg-secondary/50 p-md text-body leading-relaxed">
                    {section.passage}
                  </div>
                )}

                <div className="mt-md space-y-md">
                  {sectionQuestions.map(({ q, i }) => {
                    qIdx = i;
                    return (
                      <div
                        key={i}
                        className="rounded-apple-md border border-apple-hairline p-md"
                      >
                        <p className="text-body-strong">
                          {qIdx + 1}. {q.prompt}
                        </p>
                        {q.imageUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolveAssetUrl(q.imageUrl)}
                            alt=""
                            className="mt-2 max-h-72 rounded-apple-md"
                          />
                        )}
                        {q.kind === "mcq" ? (
                          <ul className="mt-3 grid gap-2">
                            {q.choices.map((choice, j) => {
                              const picked = answers[i] === j;
                              return (
                                <li key={j}>
                                  <button
                                    type="button"
                                    onClick={() => select(i, j)}
                                    className={`flex w-full items-center gap-3 rounded-apple-md border px-4 py-2.5 text-left text-body transition-colors active:scale-[0.99] ${
                                      picked
                                        ? "border-primary bg-primary/5 text-foreground"
                                        : "border-apple-hairline bg-background hover:bg-muted"
                                    }`}
                                  >
                                    <span
                                      className={`grid size-6 shrink-0 place-items-center rounded-full border text-fine-print ${
                                        picked
                                          ? "border-primary bg-primary text-primary-foreground"
                                          : "border-border text-muted-foreground"
                                      }`}
                                    >
                                      {String.fromCharCode(65 + j)}
                                    </span>
                                    <span className="flex-1">{choice}</span>
                                    {picked && (
                                      <Check className="size-4 text-primary" />
                                    )}
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <div className="mt-3">
                            <Textarea
                              rows={q.kind === "essay" ? 8 : 4}
                              value={essayAnswers[i] ?? ""}
                              placeholder={
                                q.kind === "essay"
                                  ? "Viết bài làm của bạn..."
                                  : "Ghi chú / dàn ý phần nói (admin sẽ chấm)..."
                              }
                              onChange={(e) => setEssay(i, e.target.value)}
                            />
                            <p className="mt-1 text-fine-print text-muted-foreground">
                              Phần này admin chấm tay, không tính điểm tự động.
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <footer className="mt-lg flex justify-end">
          <Button
            onClick={() => submit(false)}
            disabled={phase === "submitting"}
            className="gap-1.5"
          >
            <Send className="size-4" />
            {phase === "submitting" ? "Đang nộp..." : "Nộp bài"}
          </Button>
        </footer>
      </div>
    );
  }

  // Legacy vocab flow: one question at a time.
  const q = attempt.questions[cursor];
  if (!q) return null;

  return (
    <div className="mx-auto max-w-2xl px-md py-lg md:px-lg">
      <header className="flex items-center justify-between gap-md">
        <span className="text-caption text-muted-foreground">
          Câu {cursor + 1} / {total} • Đã trả lời {answeredCount}/{total}
        </span>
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
            <p className="mt-1 text-body text-muted-foreground">
              {q.phonetic}
            </p>
          )}
          <ul className="mt-md grid gap-2">
            {q.choices.map((choice, i) => {
              const picked = answers[cursor] === i;
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => select(cursor, i)}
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

// ── Review (post-submit) ──────────────────────────────────────────────────────

function renderReview(
  attempt: ExamAttempt,
  answers: number[],
  essayAnswers: string[],
) {
  const structured = (attempt.sections?.length ?? 0) > 0;

  const QuestionReview = ({
    index,
  }: {
    index: number;
  }) => {
    const q = attempt.questions[index];
    const picked = attempt.answers[index] ?? answers[index] ?? -1;
    const essay = attempt.essayAnswers?.[index] ?? essayAnswers[index] ?? "";
    const isCorrect = q.kind === "mcq" && picked === q.correctIndex;
    return (
      <li className="rounded-apple-lg border border-apple-hairline bg-background p-md">
        <p className="text-body-strong">
          {index + 1}. {q.prompt}
        </p>
        {q.kind === "mcq" ? (
          <>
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
              {isCorrect
                ? "✓ Bạn trả lời đúng"
                : picked === -1
                  ? "— Chưa trả lời"
                  : "✗ Chưa đúng"}
            </p>
          </>
        ) : (
          <div className="mt-2">
            <p className="text-fine-print text-muted-foreground">Bài làm:</p>
            <div className="mt-1 whitespace-pre-line rounded-apple-md bg-secondary/50 p-3 text-body">
              {essay.trim() || "(Bạn chưa trả lời)"}
            </div>
            <p className="mt-1 text-fine-print text-amber-700">
              Chờ admin chấm tay
            </p>
          </div>
        )}
        {q.explanation && (
          <p className="mt-2 rounded-apple-md bg-muted px-3 py-2 text-fine-print text-muted-foreground">
            Giải thích: {q.explanation}
          </p>
        )}
      </li>
    );
  };

  if (!structured) {
    return (
      <ul className="space-y-2">
        {attempt.questions.map((_, i) => (
          <QuestionReview key={i} index={i} />
        ))}
      </ul>
    );
  }

  return attempt.sections.map((section, sIdx) => {
    const idxs = attempt.questions
      .map((q, i) => ({ q, i }))
      .filter((x) => x.q.sectionIndex === sIdx)
      .map((x) => x.i);
    return (
      <div key={sIdx}>
        <h3 className="text-body-strong">
          {section.code ? `${section.code} · ` : ""}
          {section.title}
        </h3>
        <ul className="mt-2 space-y-2">
          {idxs.map((i) => (
            <QuestionReview key={i} index={i} />
          ))}
        </ul>
      </div>
    );
  });
}
