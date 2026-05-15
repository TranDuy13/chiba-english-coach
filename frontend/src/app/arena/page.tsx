"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Crown, Loader2, Swords, Timer, Trophy, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/stores/auth.store";
import { connectSocket, disconnectSocket } from "@/lib/socket";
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
  const [opponent, setOpponent] = useState<ArenaMatchFoundPayload["opponent"] | null>(null);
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
    <div className="mx-auto max-w-2xl px-md py-lg md:px-lg">
      <header>
        <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-primary/10 px-3 py-1 text-caption-strong text-primary">
          <Swords className="size-3.5" />
          Đấu trường 1vs1
        </span>
        <h1 className="mt-md text-display-lg tracking-apple">Thi nhanh với cộng đồng</h1>
        <p className="mt-1 text-body text-muted-foreground">
          {totalQuestions} câu trắc nghiệm · {Math.round(matchDurationMs / 1000)} giây.
          Trả lời đúng và nhanh hơn đối thủ để giành chiến thắng.
        </p>
      </header>

      <AnimatePresence mode="wait">
        {phase === "idle" && (
          <motion.section
            key="idle"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center"
          >
            <div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
              <Swords className="size-6" />
            </div>
            <h2 className="mt-md text-tagline">Sẵn sàng?</h2>
            <p className="mt-1 text-body text-muted-foreground">
              Hệ thống sẽ ghép bạn với người đang chờ. Nếu chưa có ai, bạn sẽ được thông báo khi tìm thấy đối thủ.
            </p>
            <Button onClick={enterQueue} size="lg" className="mt-md gap-2 rounded-apple-pill h-12 px-6 text-button-large">
              <Swords className="size-4" />
              Vào hàng chờ
            </Button>
          </motion.section>
        )}

        {phase === "queueing" && (
          <motion.section
            key="queue"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center"
          >
            <Loader2 className="mx-auto size-8 animate-spin text-primary" />
            <h2 className="mt-md text-tagline">Đang tìm đối thủ...</h2>
            <p className="mt-1 text-body text-muted-foreground">
              Vui lòng đừng đóng tab. Bạn có thể huỷ và quay lại sau.
            </p>
            <Button onClick={cancelQueue} variant="outline" className="mt-md gap-2">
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
              <h2 className="text-hero-display tracking-apple">{question.prompt}</h2>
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
            className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center"
          >
            <div className="mx-auto grid size-14 place-items-center rounded-full bg-primary/10 text-primary">
              {isWinner ? (
                <Crown className="size-7" />
              ) : isTie ? (
                <Swords className="size-7" />
              ) : (
                <Trophy className="size-7" />
              )}
            </div>
            <h2 className="mt-md text-display-md tracking-apple">
              {isWinner ? "Chiến thắng!" : isTie ? "Hoà" : "Cố lên lần sau!"}
            </h2>
            {result.reason && (
              <p className="mt-1 text-caption text-muted-foreground">{result.reason}</p>
            )}

            <div className="mt-md grid grid-cols-2 gap-3 text-left">
              <div
                className={`rounded-apple-lg border p-md ${
                  isWinner ? "border-primary bg-primary/5" : "border-apple-hairline"
                }`}
              >
                <p className="text-caption text-muted-foreground">Bạn</p>
                <p className="text-display-md tracking-apple">{myScore?.correct ?? 0}</p>
                <p className="text-fine-print text-muted-foreground">
                  {Math.round((myScore?.totalTimeMs ?? 0) / 100) / 10}s tổng
                </p>
              </div>
              <div className="rounded-apple-lg border border-apple-hairline p-md">
                <p className="text-caption text-muted-foreground truncate">
                  {opponentScore?.displayName ?? "Đối thủ"}
                </p>
                <p className="text-display-md tracking-apple">
                  {opponentScore?.correct ?? 0}
                </p>
                <p className="text-fine-print text-muted-foreground">
                  {Math.round((opponentScore?.totalTimeMs ?? 0) / 100) / 10}s tổng
                </p>
              </div>
            </div>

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
