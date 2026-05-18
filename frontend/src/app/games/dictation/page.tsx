"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Eye,
  EyeOff,
  Headphones,
  RotateCcw,
  Volume2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHero } from "@/components/shell/page-hero";
import { flashcardService, notebookService } from "@/lib/services";
import type { Vocabulary } from "@/lib/types";
import { ApiError } from "@/lib/api";
import { useSpeak } from "@/lib/use-speak";

type Source = "deck" | "notebook";

interface Round {
  vocab: Vocabulary;
  /** Locked-in attempt text. Empty until user submits. */
  attempt: string;
  /** "correct" | "wrong" | null while in progress. */
  result: "correct" | "wrong" | null;
}

const SESSION_SIZE = 10;

/** Strip diacritics + punctuation + collapse whitespace for fair compare. */
function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export default function DictationPage() {
  const { speak } = useSpeak();
  const [source, setSource] = useState<Source>("deck");
  const [loading, setLoading] = useState(true);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState("");
  const [showHint, setShowHint] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const startSession = useCallback(async (src: Source) => {
    setLoading(true);
    setIdx(0);
    setInput("");
    setShowHint(false);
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
      const picked = vocabs
        .filter((v) => v.word && v.word.trim().length > 0)
        .sort(() => Math.random() - 0.5)
        .slice(0, SESSION_SIZE);
      setRounds(
        picked.map((v) => ({ vocab: v, attempt: "", result: null })),
      );
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không tải được từ");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    startSession(source);
  }, [source, startSession]);

  const round = rounds[idx];

  // Auto-play the current word on mount + when moving to next round.
  useEffect(() => {
    if (!round) return;
    const t = setTimeout(() => speak(round.vocab.word), 250);
    inputRef.current?.focus();
    return () => clearTimeout(t);
  }, [idx, round, speak]);

  const score = useMemo(
    () => rounds.filter((r) => r.result === "correct").length,
    [rounds],
  );
  const completed = rounds.length > 0 && rounds.every((r) => r.result !== null);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!round || round.result !== null) return;
    const guess = normalize(input);
    const truth = normalize(round.vocab.word);
    const ok = guess === truth;
    setRounds((rs) =>
      rs.map((r, i) =>
        i === idx ? { ...r, attempt: input, result: ok ? "correct" : "wrong" } : r,
      ),
    );
  };

  const next = () => {
    if (idx + 1 < rounds.length) {
      setIdx((i) => i + 1);
      setInput("");
      setShowHint(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-md py-lg md:px-lg">
      <PageHero
        eyebrow="Chép chính tả"
        title="Dictation"
        accent="Dictation"
        description="Nghe phát âm và gõ lại chính xác. Không phân biệt hoa thường, bỏ qua dấu câu."
        icon={Headphones}
        tone="emerald"
        decorVariant="cool"
        backTo={{ href: "/games", label: "Trò chơi" }}
        actions={
          <>
            <div className="flex gap-1 rounded-apple-pill bg-muted p-1">
              <SrcTab active={source === "deck"} onClick={() => setSource("deck")}>
                Từ deck
              </SrcTab>
              <SrcTab active={source === "notebook"} onClick={() => setSource("notebook")}>
                Từ sổ tay
              </SrcTab>
            </div>
            <Button
              onClick={() => startSession(source)}
              className="gap-2 bg-gradient-to-r from-sky-500 to-teal-500 text-white hover:from-sky-600 hover:to-teal-600 border-0 shadow-md shadow-teal-500/25"
            >
              <RotateCcw className="size-4" />
              Lượt mới
            </Button>
          </>
        }
      />

      {loading && (
        <p className="mt-lg text-body text-muted-foreground">Đang tải...</p>
      )}

      {!loading && rounds.length === 0 && (
        <div className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
          <p className="text-body text-muted-foreground">
            Chưa có từ nào để luyện. Thêm vài từ vào {source === "deck" ? "deck" : "sổ tay"} rồi quay lại.
          </p>
        </div>
      )}

      {!loading && round && !completed && (
        <>
          <div className="mt-md h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <motion.div
              className="h-full bg-primary"
              initial={false}
              animate={{ width: `${((idx + 1) / rounds.length) * 100}%` }}
            />
          </div>
          <p className="mt-1 text-caption text-muted-foreground">
            Câu {idx + 1} / {rounds.length} · Đúng {score}
          </p>

          <section className="mt-md rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
            <button
              type="button"
              onClick={() => speak(round.vocab.word)}
              aria-label="Nghe lại"
              className="mx-auto grid size-20 place-items-center rounded-full bg-primary/10 text-primary hover:bg-primary/15 active:scale-95 transition"
            >
              <Volume2 className="size-9" />
            </button>
            <p className="mt-md text-tagline">
              {round.result === null ? "Nghe và gõ lại từ" : round.vocab.word}
            </p>
            {round.vocab.phonetic && round.result !== null && (
              <p className="text-caption text-muted-foreground">
                {round.vocab.phonetic}
              </p>
            )}
            {round.result !== null && (
              <p className="mt-2 text-body text-muted-foreground">
                {round.vocab.meaning}
              </p>
            )}

            <form onSubmit={onSubmit} className="mt-md flex items-stretch gap-2">
              <Input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Gõ từ bạn vừa nghe..."
                disabled={round.result !== null}
                className="h-12 flex-1"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
              />
              {round.result === null ? (
                <Button type="submit" className="h-12 px-5">
                  Kiểm tra
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={next}
                  disabled={idx + 1 >= rounds.length}
                  className="h-12 px-5"
                >
                  Tiếp
                </Button>
              )}
            </form>

            {round.result !== null && (
              <div
                className={`mt-md inline-flex items-center gap-2 rounded-apple-pill px-3 py-1.5 text-caption-strong ${
                  round.result === "correct"
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                    : "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300"
                }`}
              >
                {round.result === "correct" ? (
                  <>
                    <Check className="size-4" />
                    Chính xác!
                  </>
                ) : (
                  <>
                    <X className="size-4" />
                    Bạn gõ: &ldquo;{round.attempt}&rdquo;
                  </>
                )}
              </div>
            )}

            {round.result === null && (
              <div className="mt-md flex items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowHint((s) => !s)}
                  className="gap-1.5"
                >
                  {showHint ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  {showHint ? "Ẩn gợi ý" : "Xem gợi ý"}
                </Button>
                {showHint && (
                  <span className="text-caption text-muted-foreground">
                    {round.vocab.word.length} ký tự · bắt đầu bằng{" "}
                    <strong>{round.vocab.word.charAt(0).toUpperCase()}</strong>
                  </span>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {!loading && completed && (
        <motion.section
          initial={{ y: 8, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center"
        >
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
            <Headphones className="size-6" />
          </div>
          <h2 className="mt-md text-display-md tracking-apple">
            Đúng {score}/{rounds.length}
          </h2>
          <p className="mt-1 text-body text-muted-foreground">
            {score === rounds.length
              ? "Đôi tai tinh tường! Sẵn sàng cho lượt khó hơn chưa?"
              : "Cứ nghe lại các từ bạn còn sai để cải thiện nhé."}
          </p>
          <Button
            onClick={() => startSession(source)}
            className="mt-md gap-2"
          >
            <RotateCcw className="size-4" />
            Lượt mới
          </Button>

          <ul className="mt-lg text-left space-y-2">
            {rounds.map((r, i) => (
              <li
                key={r.vocab.id}
                className="flex items-start gap-2 rounded-apple-md border border-apple-hairline px-3 py-2"
              >
                <span
                  className={`mt-0.5 grid size-5 place-items-center rounded-full text-fine-print ${
                    r.result === "correct"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {r.result === "correct" ? "✓" : "✗"}
                </span>
                <div className="flex-1">
                  <p className="text-body-strong">
                    {i + 1}. {r.vocab.word}
                    {r.vocab.phonetic && (
                      <span className="ml-2 text-fine-print text-muted-foreground">
                        {r.vocab.phonetic}
                      </span>
                    )}
                  </p>
                  <p className="text-caption text-muted-foreground">{r.vocab.meaning}</p>
                  {r.result === "wrong" && (
                    <p className="text-fine-print text-red-600">
                      Bạn gõ: &ldquo;{r.attempt}&rdquo;
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </motion.section>
      )}
    </div>
  );
}

function SrcTab({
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
