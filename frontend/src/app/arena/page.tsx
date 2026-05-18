"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Crown,
  Heart,
  Loader2,
  Plus,
  Swords,
  Timer,
  Trophy,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/shell/page-hero";
import { useAuth } from "@/stores/auth.store";
import { connectSocket, disconnectSocket } from "@/lib/socket";
import { notebookService } from "@/lib/services";
import { ApiError } from "@/lib/api";
import type {
  ArenaEndPayload,
  ArenaMatchFoundPayload,
  ArenaQuestionPayload,
} from "@/lib/types";

const EVT = {
  QUEUE: "arena:queue",
  CANCEL: "arena:cancel",
  ANSWER: "arena:answer",
  QUEUED: "arena:queued",
  MATCH: "arena:match_found",
  QUESTION: "arena:question",
  END: "arena:end",
  ERROR: "arena:error",
} as const;

type Phase = "idle" | "queueing" | "in_match" | "done";

export default function ArenaPage() {
  const user = useAuth((s) => s.user);
  const token = useAuth((s) => s.token);

  const [phase, setPhase] = useState<Phase>("idle");
  const [opponent, setOpponent] = useState<
    ArenaMatchFoundPayload["opponent"] | null
  >(null);
  const [question, setQuestion] = useState<ArenaQuestionPayload | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [result, setResult] = useState<ArenaEndPayload | null>(null);
  const [questionLeftMs, setQuestionLeftMs] = useState(0);
  const [matchDurationMs, setMatchDurationMs] = useState(60_000);
  const [totalQuestions, setTotalQuestions] = useState(5);
  const matchIdRef = useRef<string | null>(null);

  // ── Socket lifecycle ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!token) return;
    const socket = connectSocket(token);

    const onQueued = () => setPhase("queueing");
    const onMatch = (payload: ArenaMatchFoundPayload) => {
      matchIdRef.current = payload.matchId;
      setOpponent(payload.opponent);
      setTotalQuestions(payload.totalQuestions);
      setMatchDurationMs(payload.matchDurationMs);
      setPhase("in_match");
      setResult(null);
      toast.success(`Tìm thấy đối thủ: ${payload.opponent.displayName}`);
    };
    const onQuestion = (q: ArenaQuestionPayload) => {
      setQuestion(q);
      setPicked(null);
      setQuestionLeftMs(q.questionDurationMs);
    };
    const onEnd = (payload: ArenaEndPayload) => {
      setResult(payload);
      setPhase("done");
      setQuestion(null);
      matchIdRef.current = null;
      if (payload.reason) toast(payload.reason);
    };
    const onError = (e: { message?: string }) => {
      toast.error(e?.message ?? "Đấu trường gặp lỗi");
      setPhase("idle");
    };

    socket.on(EVT.QUEUED, onQueued);
    socket.on(EVT.MATCH, onMatch);
    socket.on(EVT.QUESTION, onQuestion);
    socket.on(EVT.END, onEnd);
    socket.on(EVT.ERROR, onError);

    return () => {
      socket.off(EVT.QUEUED, onQueued);
      socket.off(EVT.MATCH, onMatch);
      socket.off(EVT.QUESTION, onQuestion);
      socket.off(EVT.END, onEnd);
      socket.off(EVT.ERROR, onError);
      // Don't disconnect — let user keep socket open for reconnects.
    };
  }, [token]);

  // Clean up matchmaking when navigating away
  useEffect(() => {
    return () => {
      if (phase === "queueing") {
        try {
          connectSocket(token ?? undefined).emit(EVT.CANCEL);
        } catch {
          /* socket may already be gone */
        }
      }
      // Close socket only on full unmount of page (component-level)
      disconnectSocket();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Per-question countdown ────────────────────────────────────────────────
  useEffect(() => {
    if (!question) return;
    const end = Date.now() + question.questionDurationMs;
    const tick = () => setQuestionLeftMs(Math.max(0, end - Date.now()));
    tick();
    const interval = setInterval(tick, 100);
    return () => clearInterval(interval);
  }, [question]);

  const enterQueue = useCallback(() => {
    if (!token) return;
    setPhase("queueing");
    setResult(null);
    const socket = connectSocket(token);
    socket.emit(EVT.QUEUE);
  }, [token]);

  const cancelQueue = useCallback(() => {
    if (!token) return;
    connectSocket(token).emit(EVT.CANCEL);
    setPhase("idle");
  }, [token]);

  const answer = useCallback(
    (choiceIndex: number) => {
      if (!token || !question || picked !== null || !matchIdRef.current) return;
      setPicked(choiceIndex);
      connectSocket(token).emit(EVT.ANSWER, {
        matchId: matchIdRef.current,
        questionIndex: question.index,
        choiceIndex,
      });
    },
    [token, question, picked],
  );

  const me = user?.id ?? "";
  const myScore = result?.scores.find((s) => s.userId === me);
  const opponentScore = result?.scores.find((s) => s.userId !== me);
  const isWinner = result?.winnerUserId === me;
  const isTie = result?.winnerUserId === null;

  return (
    <div
      className={`relative mx-auto px-md py-lg md:px-lg transition-[max-width] ${
        phase === "done" ? "max-w-4xl" : "max-w-2xl"
      }`}
    >
      <PageHero
        eyebrow="Đấu trường 1vs1"
        title="Thi đấu nhanh"
        accent="nhanh"
        description={`${totalQuestions} câu trắc nghiệm · ${Math.round(matchDurationMs / 1000)} giây — trả lời đúng và nhanh hơn đối thủ để giành chiến thắng.`}
        icon={Swords}
        tone="fuchsia"
        decorVariant="playful"
        meta={
          user && (
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-3 rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-fuchsia-50 to-pink-50 dark:from-fuchsia-500/10 dark:to-pink-500/10 px-4 py-2 shadow-sm">
                <div className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-fuchsia-500 to-pink-500 text-white shadow-md">
                  <Trophy className="size-5" />
                </div>
                <div>
                  <p className="text-fine-print text-foreground/60 leading-none">
                    ELO HIỆN TẠI
                  </p>
                  <p className="text-tagline tracking-apple bg-gradient-to-r from-fuchsia-600 to-pink-600 dark:from-fuchsia-300 dark:to-pink-300 bg-clip-text text-transparent leading-none mt-0.5">
                    {user.arenaRating}
                  </p>
                  <p className="text-fine-print text-foreground/60 leading-none mt-1">
                    {user.arenaWins}W · {user.arenaLosses}L · {user.arenaDraws}D
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-fuchsia-50 to-pink-50 dark:from-fuchsia-500/10 dark:to-pink-500/10 px-4 py-2 shadow-sm">
                <div className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-fuchsia-500 to-pink-500 text-white shadow-md">
                  <Trophy className="size-5" />
                </div>
                <div>
                  <p className="text-fine-print text-foreground/60 leading-none">
                    LỊCH SỬ ĐẤU TRƯỜNG
                  </p>
                  <p className="text-tagline tracking-apple bg-gradient-to-r from-fuchsia-600 to-pink-600 dark:from-fuchsia-300 dark:to-pink-300 bg-clip-text text-transparent leading-none mt-0.5">
                    BẢNG XẾP HẠNG
                  </p>
                  <p className="text-fine-print text-foreground/60 leading-none">
                    ------------------------------
                  </p>
                </div>
              </div>
            </div>
          )
        }
      />

      <AnimatePresence mode="wait">
        {phase === "idle" && (
          <motion.section
            key="idle"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="relative mt-lg overflow-hidden rounded-apple-lg border border-fuchsia-200/50 dark:border-fuchsia-500/20 bg-gradient-to-br from-fuchsia-50 via-background to-pink-50 dark:from-fuchsia-500/10 dark:via-background dark:to-pink-500/10 p-lg text-center shadow-lg shadow-fuchsia-500/10"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-gradient-to-br from-fuchsia-400 to-pink-400 opacity-25 blur-3xl"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -bottom-16 -left-16 size-48 rounded-full bg-gradient-to-br from-violet-400 to-fuchsia-400 opacity-20 blur-3xl"
            />
            <motion.div
              initial={{ scale: 0.85, rotate: -8 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 220, damping: 14 }}
              className="relative mx-auto grid size-20 place-items-center rounded-full bg-gradient-to-br from-fuchsia-500 to-pink-500 text-white shadow-xl shadow-fuchsia-500/40"
            >
              <Swords className="size-9" strokeWidth={2.3} />
            </motion.div>
            <h2 className="relative mt-md text-display-md tracking-apple">
              Sẵn sàng{" "}
              <span className="bg-gradient-to-r from-fuchsia-500 to-pink-500 bg-clip-text text-transparent">
                vào trận
              </span>
              ?
            </h2>
            <p className="relative mx-auto mt-2 max-w-md text-body text-muted-foreground">
              Hệ thống sẽ ghép bạn với người đang chờ. Nếu chưa có ai, bạn sẽ
              được thông báo ngay khi tìm thấy đối thủ.
            </p>
            <Button
              onClick={enterQueue}
              size="lg"
              className="relative mt-md gap-2 rounded-apple-pill h-12 px-7 text-button-large bg-gradient-to-r from-fuchsia-500 to-pink-500 text-white hover:from-fuchsia-600 hover:to-pink-600 border-0 shadow-xl shadow-fuchsia-500/40"
            >
              <Swords className="size-4" />
              Vào hàng chờ
            </Button>
            <p className="relative mt-md text-fine-print text-muted-foreground">
              Mỗi trận thắng +{" "}
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                ~24 ELO
              </span>
              {" · "}thua{" "}
              <span className="font-semibold text-rose-600 dark:text-rose-400">
                - 24 ELO
              </span>
              {" · "}hoà{" "}
              <span className="font-semibold text-foreground/60">±0</span>
            </p>
          </motion.section>
        )}

        {phase === "queueing" && (
          <motion.section
            key="queue"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="relative mt-lg overflow-hidden rounded-apple-lg border border-apple-hairline bg-gradient-to-br from-sky-50 via-background to-indigo-50 dark:from-sky-500/10 dark:via-background dark:to-indigo-500/10 p-lg text-center"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 size-48 rounded-full bg-gradient-to-br from-sky-400 to-indigo-400 opacity-20 blur-3xl"
            />
            <div className="relative mx-auto grid size-20 place-items-center">
              <div className="absolute inset-0 rounded-full border-2 border-sky-200 dark:border-sky-500/30" />
              <motion.div
                className="absolute inset-0 rounded-full border-t-2 border-r-2 border-sky-500"
                animate={{ rotate: 360 }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
              />
              <Loader2 className="size-8 text-sky-500 animate-pulse" />
            </div>
            <h2 className="relative mt-md text-tagline">Đang tìm đối thủ...</h2>
            <p className="relative mt-1 text-body text-muted-foreground">
              Vui lòng đừng đóng tab — sẽ tự động ghép cặp khi có người vào.
            </p>
            <Button
              onClick={cancelQueue}
              variant="outline"
              className="relative mt-md gap-2"
            >
              <X className="size-4" />
              Huỷ
            </Button>
          </motion.section>
        )}

        {phase === "in_match" && question && (
          <motion.section
            key={`q-${question.index}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="mt-lg"
          >
            <div className="flex items-center justify-between">
              <span className="text-caption text-muted-foreground">
                Câu {question.index + 1} / {totalQuestions}
              </span>
              <div className="flex items-center gap-2 text-button-utility text-muted-foreground">
                {opponent && (
                  <span className="rounded-apple-pill bg-muted px-2 py-0.5 text-fine-print">
                    vs {opponent.displayName}
                  </span>
                )}
                <span
                  className={`flex items-center gap-1 rounded-apple-pill px-2 py-0.5 text-fine-print ${
                    questionLeftMs < 3000
                      ? "bg-red-100 text-red-700"
                      : "bg-muted text-foreground"
                  }`}
                >
                  <Timer className="size-3" />
                  {Math.ceil(questionLeftMs / 1000)}s
                </span>
              </div>
            </div>
            <div className="mt-md h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <motion.div
                className="h-full bg-primary"
                initial={false}
                animate={{
                  width: `${(questionLeftMs / question.questionDurationMs) * 100}%`,
                }}
                transition={{ duration: 0.1 }}
              />
            </div>

            <div className="mt-md rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
              <h2 className="text-hero-display tracking-apple">
                {question.prompt}
              </h2>
              {question.phonetic && (
                <p className="mt-1 text-body text-muted-foreground">
                  {question.phonetic}
                </p>
              )}
            </div>

            <ul className="mt-md grid gap-2">
              {question.choices.map((choice, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => answer(i)}
                    disabled={picked !== null}
                    className={`group flex w-full items-center gap-3 rounded-apple-md border px-4 py-3 text-left text-body transition-colors active:scale-[0.99] disabled:cursor-not-allowed ${
                      picked === i
                        ? "border-primary bg-primary/5 text-foreground"
                        : "border-apple-hairline bg-background hover:bg-muted"
                    } ${picked !== null && picked !== i ? "opacity-50" : ""}`}
                  >
                    <span
                      className={`grid size-7 shrink-0 place-items-center rounded-full border text-fine-print ${
                        picked === i
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border text-muted-foreground"
                      }`}
                    >
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="flex-1">{choice}</span>
                  </button>
                </li>
              ))}
            </ul>
            {picked !== null && (
              <p className="mt-md text-center text-caption text-muted-foreground">
                Đã gửi — đợi đối thủ trả lời...
              </p>
            )}
          </motion.section>
        )}

        {phase === "done" && result && (
          <motion.section
            key="done"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={`relative mt-lg overflow-hidden rounded-apple-lg border p-lg text-center ${
              isWinner
                ? "border-emerald-300/60 bg-gradient-to-br from-emerald-50 via-background to-teal-50 dark:border-emerald-500/30 dark:from-emerald-500/10 dark:to-teal-500/10 shadow-xl shadow-emerald-500/15"
                : isTie
                  ? "border-amber-300/60 bg-gradient-to-br from-amber-50 via-background to-orange-50 dark:border-amber-500/30 dark:from-amber-500/10 dark:to-orange-500/10 shadow-lg shadow-amber-500/15"
                  : "border-rose-300/60 bg-gradient-to-br from-rose-50 via-background to-pink-50 dark:border-rose-500/30 dark:from-rose-500/10 dark:to-pink-500/10 shadow-lg shadow-rose-500/15"
            }`}
          >
            <div
              aria-hidden
              className={`pointer-events-none absolute -top-16 -right-16 size-48 rounded-full opacity-25 blur-3xl ${
                isWinner
                  ? "bg-gradient-to-br from-emerald-400 to-teal-400"
                  : isTie
                    ? "bg-gradient-to-br from-amber-400 to-orange-400"
                    : "bg-gradient-to-br from-rose-400 to-pink-400"
              }`}
            />
            <motion.div
              initial={{ scale: 0.8, rotate: -10 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 220, damping: 14 }}
              className={`relative mx-auto grid size-20 place-items-center rounded-full text-white shadow-xl ${
                isWinner
                  ? "bg-gradient-to-br from-emerald-500 to-teal-500 shadow-emerald-500/40"
                  : isTie
                    ? "bg-gradient-to-br from-amber-500 to-orange-500 shadow-orange-500/40"
                    : "bg-gradient-to-br from-rose-500 to-pink-500 shadow-pink-500/40"
              }`}
            >
              {isWinner ? (
                <Crown className="size-9" strokeWidth={2.3} />
              ) : isTie ? (
                <Swords className="size-9" strokeWidth={2.3} />
              ) : (
                <Trophy className="size-9" strokeWidth={2.3} />
              )}
            </motion.div>
            <h2 className="relative mt-md text-display-md tracking-apple">
              {isWinner
                ? "Chiến thắng!"
                : isTie
                  ? "Hoà rồi 🤝"
                  : "Cố lên lần sau!"}
            </h2>
            {result.reason && (
              <p className="relative mt-1 text-caption text-muted-foreground">
                {result.reason}
              </p>
            )}

            <div className="relative mt-md grid grid-cols-2 gap-3 text-left">
              <ScoreCard
                label="Bạn"
                score={myScore?.correct ?? 0}
                timeMs={myScore?.totalTimeMs ?? 0}
                highlight={isWinner}
              />
              <ScoreCard
                label={opponentScore?.displayName ?? "Đối thủ"}
                score={opponentScore?.correct ?? 0}
                timeMs={opponentScore?.totalTimeMs ?? 0}
                highlight={!isWinner && !isTie}
                muted
              />
            </div>

            {result.questions && result.questions.length > 0 && (
              <QuestionBreakdown questions={result.questions} meId={me} />
            )}

            <Button onClick={enterQueue} className="mt-md gap-2">
              <Swords className="size-4" />
              Đấu trận khác
            </Button>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

function QuestionBreakdown({
  questions,
  meId,
}: {
  questions: import("@/lib/types").ArenaQuestionBreakdown[];
  meId: string;
}) {
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [savingAll, setSavingAll] = useState(false);

  const saveOne = useCallback(
    async (vocabularyId: string, word: string) => {
      if (saved.has(vocabularyId)) return;
      try {
        await notebookService.add(vocabularyId, "Từ trong Đấu trường");
        setSaved((s) => new Set(s).add(vocabularyId));
        toast.success(`Đã lưu "${word}" vào sổ tay`);
      } catch (err) {
        // 409 = đã có trong sổ tay → coi như đã lưu, đừng làm phiền user.
        if (err instanceof ApiError && err.status === 409) {
          setSaved((s) => new Set(s).add(vocabularyId));
          toast(`"${word}" đã có sẵn trong sổ tay`);
        } else {
          toast.error(err instanceof ApiError ? err.message : "Không lưu được");
        }
      }
    },
    [saved],
  );

  // Lưu hàng loạt các câu mà người chơi này (meId) trả lời sai / bỏ qua.
  const wrongQuestions = useMemo(
    () =>
      questions.filter((q) => {
        const me = q.answers.find((a) => a.userId === meId);
        return me ? !me.correct : false;
      }),
    [questions, meId],
  );

  const saveAllWrong = useCallback(async () => {
    if (wrongQuestions.length === 0 || savingAll) return;
    setSavingAll(true);
    let added = 0;
    let already = 0;
    let failed = 0;
    for (const q of wrongQuestions) {
      if (saved.has(q.vocabularyId)) {
        already += 1;
        continue;
      }
      try {
        await notebookService.add(q.vocabularyId, "Từ trong Đấu trường");
        setSaved((s) => new Set(s).add(q.vocabularyId));
        added += 1;
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          setSaved((s) => new Set(s).add(q.vocabularyId));
          already += 1;
        } else {
          failed += 1;
        }
      }
    }
    setSavingAll(false);
    const parts: string[] = [];
    if (added > 0) parts.push(`thêm ${added}`);
    if (already > 0) parts.push(`${already} đã có sẵn`);
    if (failed > 0) parts.push(`${failed} lỗi`);
    toast.success(`Sổ tay: ${parts.join(" · ") || "không có gì để lưu"}`);
  }, [wrongQuestions, savingAll, saved]);

  return (
    <section className="relative mt-md text-left">
      <header className="flex items-end justify-between gap-2 flex-wrap mb-2">
        <h3 className="px-1 text-tagline">Chi tiết từng câu</h3>
        {wrongQuestions.length > 0 && (
          <Button
            size="sm"
            onClick={() => void saveAllWrong()}
            disabled={savingAll}
            className="gap-1.5 bg-gradient-to-r from-rose-500 to-pink-500 text-white hover:from-rose-600 hover:to-pink-600 border-0 shadow-md shadow-pink-500/25"
          >
            <Heart className="size-3.5 fill-white" />
            {savingAll
              ? "Đang lưu..."
              : `Lưu ${wrongQuestions.length} câu sai vào sổ tay`}
          </Button>
        )}
      </header>

      <ul className="mt-2 grid gap-2 lg:grid-cols-2">
        {questions.map((q) => {
          const isSaved = saved.has(q.vocabularyId);
          const meAns = q.answers.find((a) => a.userId === meId);
          const meWrong = meAns ? !meAns.correct : false;
          return (
            <li
              key={q.index}
              className="rounded-apple-lg border border-apple-hairline bg-background/80 backdrop-blur p-md"
            >
              {/* Title row — title always first, save button on the right with shrink-0 */}
              <header className="flex items-start justify-between gap-2">
                <p className="text-body-strong flex-1 min-w-0 break-words">
                  <span className="text-muted-foreground mr-1">
                    {q.index + 1}.
                  </span>
                  {q.prompt}
                  {q.phonetic && (
                    <span className="ml-2 text-caption text-muted-foreground italic">
                      {q.phonetic}
                    </span>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => void saveOne(q.vocabularyId, q.prompt)}
                  disabled={isSaved}
                  title={
                    isSaved
                      ? "Đã có trong sổ tay"
                      : "Lưu vào sổ tay để ôn lại"
                  }
                  className={`shrink-0 inline-flex items-center gap-1 rounded-apple-pill border px-2 py-0.5 text-fine-print font-semibold transition-colors active:scale-95 whitespace-nowrap ${
                    isSaved
                      ? "border-rose-400/60 bg-rose-500/15 text-rose-600 dark:text-rose-300 cursor-default"
                      : meWrong
                        ? "border-rose-400/60 bg-rose-500 text-white hover:bg-rose-600"
                        : "border-apple-hairline bg-background hover:bg-muted"
                  }`}
                >
                  {isSaved ? (
                    <>
                      <Check className="size-3" />
                      Đã lưu
                    </>
                  ) : (
                    <>
                      <Plus className="size-3" />
                      Sổ tay
                    </>
                  )}
                </button>
              </header>

              {/* Correct-answer chip on its own row — wraps freely. */}
              <div className="mt-2">
                <span className="inline-block rounded-apple-pill bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 px-2 py-0.5 text-fine-print font-semibold break-words max-w-full">
                  Đáp án: {q.correctAnswer}
                </span>
              </div>

              <div className="mt-2 grid gap-1.5">
                {q.answers.map((a) => {
                  const isMe = a.userId === meId;
                  const isFastest = q.fastestCorrectUserId === a.userId;
                  return (
                    <div
                      key={a.userId}
                      className={`rounded-apple-md border px-2 py-1.5 text-fine-print ${
                        a.correct
                          ? "border-emerald-300/60 bg-emerald-50/80 dark:bg-emerald-500/10"
                          : a.choice === null
                            ? "border-zinc-300/60 bg-zinc-50/60 dark:bg-zinc-500/10"
                            : "border-rose-300/60 bg-rose-50/80 dark:bg-rose-500/10"
                      }`}
                    >
                      {/* Row 1: status + name + time + fastest chip */}
                      <div className="flex items-center gap-2">
                        <span
                          className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                            a.correct
                              ? "bg-emerald-500 text-white"
                              : a.choice === null
                                ? "bg-zinc-400 text-white"
                                : "bg-rose-500 text-white"
                          }`}
                        >
                          {a.correct ? "✓" : a.choice === null ? "–" : "✗"}
                        </span>
                        <span className="font-medium truncate">
                          {isMe ? "Bạn" : a.displayName}
                        </span>
                        <span className="ml-auto flex items-center gap-1 shrink-0">
                          {a.responseMs !== null && (
                            <span className="text-muted-foreground tabular-nums">
                              {(a.responseMs / 1000).toFixed(1)}s
                            </span>
                          )}
                          {isFastest && (
                            <span
                              title="Nhanh nhất ở câu này"
                              className="rounded-apple-pill bg-gradient-to-r from-amber-400 to-orange-400 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-sm whitespace-nowrap"
                            >
                              ⚡ nhanh
                            </span>
                          )}
                        </span>
                      </div>
                      {/* Row 2: the choice text — wraps freely, never truncates */}
                      <p className="mt-0.5 pl-7 text-muted-foreground break-words">
                        {a.choice ?? "không trả lời"}
                      </p>
                    </div>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ScoreCard({
  label,
  score,
  timeMs,
  highlight,
  muted,
}: {
  label: string;
  score: number;
  timeMs: number;
  highlight?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={`relative rounded-apple-lg border p-md ${
        highlight
          ? "border-emerald-400/60 bg-emerald-50 dark:bg-emerald-500/10"
          : muted
            ? "border-apple-hairline bg-background/60"
            : "border-apple-hairline bg-background"
      }`}
    >
      <p className="text-caption text-muted-foreground truncate">{label}</p>
      <p
        className={`mt-1 text-display-md tracking-apple ${
          highlight
            ? "bg-gradient-to-r from-emerald-500 to-teal-500 bg-clip-text text-transparent"
            : ""
        }`}
      >
        {score}
      </p>
      <p className="text-fine-print text-muted-foreground">
        {Math.round(timeMs / 100) / 10}s tổng
      </p>
    </div>
  );
}
