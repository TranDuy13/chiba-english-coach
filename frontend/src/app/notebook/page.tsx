"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  CalendarDays,
  FileDown,
  GraduationCap,
  Heart,
  LayoutGrid,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { SpeakButton } from "@/components/speak/speak-button";
import { AddVocabularyDialog } from "@/components/vocabulary/add-vocabulary-dialog";
import { DecorBlobs } from "@/components/decor/decor-blobs";
import { FlashcardSession } from "@/components/flashcard/flashcard-session";
import { flashcardService, notebookService } from "@/lib/services";
import { bucketByDay } from "@/lib/bucket-by-day";
import type { FlashcardDue, NotebookItem, VocabularyStatus } from "@/lib/types";
import { ApiError } from "@/lib/api";

const STATUS_LABEL: Record<VocabularyStatus, { text: string; cls: string }> = {
  approved: {
    text: "Đã duyệt",
    cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  pending: {
    text: "Chờ duyệt",
    cls: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  },
  rejected: {
    text: "Bị từ chối",
    cls: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
  },
  hidden: {
    text: "Đã ẩn",
    cls: "bg-zinc-200 text-zinc-700 dark:bg-zinc-500/15 dark:text-zinc-300",
  },
};

type ViewMode = "grid" | "byDay";

export default function NotebookPage() {
  const [items, setItems] = useState<NotebookItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [view, setView] = useState<ViewMode>("byDay");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // In-page study session — when non-null, the page swaps to the
  // FlashcardSession view instead of navigating to /flashcard.
  const [session, setSession] = useState<{
    queue: FlashcardDue[];
    label: string;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notebookService.list(1, 200);
      setItems(res.items);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không tải được sổ tay");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const buckets = useMemo(
    () => bucketByDay(items, (it) => it.created),
    [items],
  );

  const remove = async (vocabularyId: string) => {
    try {
      await notebookService.remove(vocabularyId);
      setItems((xs) => xs.filter((i) => i.vocabularyId !== vocabularyId));
      setSelected((s) => {
        const next = new Set(s);
        next.delete(vocabularyId);
        return next;
      });
      toast("Đã gỡ khỏi sổ tay");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không xoá được");
    }
  };

  const toggleOne = (vocabularyId: string) => {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(vocabularyId)) next.delete(vocabularyId);
      else next.add(vocabularyId);
      return next;
    });
  };

  const toggleDay = (dayItems: NotebookItem[]) => {
    const ids = dayItems.map((it) => it.vocabularyId);
    const allSelected = ids.every((id) => selected.has(id));
    setSelected((s) => {
      const next = new Set(s);
      if (allSelected) for (const id of ids) next.delete(id);
      else for (const id of ids) next.add(id);
      return next;
    });
  };

  /** "Ôn tập" — open an inline flashcard session for the picked items. */
  const onStudy = async (idsArg?: string[], labelArg?: string) => {
    let ids: string[];
    let label: string;
    if (idsArg && idsArg.length > 0) {
      ids = idsArg;
      label = labelArg ?? `${ids.length} từ trong sổ tay`;
    } else if (selected.size > 0) {
      ids = Array.from(selected);
      label = `${ids.length} từ đã chọn`;
    } else {
      ids = items
        .filter((it) => Boolean(it.vocabulary))
        .map((it) => it.vocabularyId);
      label = "Toàn bộ sổ tay";
    }
    if (ids.length === 0) {
      toast("Không có từ nào để ôn");
      return;
    }
    setStarting(true);
    try {
      const queue = await flashcardService.studyVocabs(ids);
      if (queue.length === 0) {
        toast("Không có từ hợp lệ để ôn");
        return;
      }
      // Stay on the notebook page — render <FlashcardSession> inline.
      // No router.push, no shared store handoff.
      setSession({ queue, label });
      // Scroll top so the session view is in view on mobile.
      if (typeof window !== "undefined")
        window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không mở được phiên ôn");
    } finally {
      setStarting(false);
    }
  };

  const hasSelection = selected.size > 0;

  // ── In-page flashcard session view ──────────────────────────────────────
  if (session) {
    return (
      <div className="relative mx-auto max-w-2xl px-md py-lg pb-24 md:px-lg">
        <DecorBlobs variant="warm" className="opacity-40" />
        <button
          type="button"
          onClick={() => setSession(null)}
          className="relative inline-flex items-center gap-1.5 rounded-apple-pill border border-apple-hairline bg-background/80 backdrop-blur px-3 py-1.5 text-button-utility text-foreground/80 hover:bg-muted active:scale-95 transition"
        >
          <ArrowLeft className="size-3.5" />
          Quay lại sổ tay
        </button>
        <header className="relative mt-md">
          <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-gradient-to-r from-rose-500 to-pink-500 px-3 py-1 text-caption-strong text-white shadow-md shadow-pink-500/25">
            <GraduationCap className="size-3.5" />
            Ôn từ sổ tay
          </span>
          <h1 className="mt-md text-display-md tracking-apple">
            <span className="bg-gradient-to-r from-rose-500 via-pink-500 to-fuchsia-500 bg-clip-text text-transparent">
              {session.label}
            </span>
          </h1>
        </header>
        <div className="relative mt-md">
          <FlashcardSession
            queue={session.queue}
            label={session.label}
            onExit={() => {
              setSession(null);
              // Refresh notebook to pick up freshly-modified progress badges.
              void load();
            }}
          />
        </div>
      </div>
    );
  }

  // ── Browse list view ────────────────────────────────────────────────────
  return (
    <div className="relative mx-auto max-w-apple-grid px-md py-lg pb-32 md:px-lg">
      <DecorBlobs variant="warm" className="opacity-50" />
      <header className="flex items-end justify-between gap-md flex-wrap">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-gradient-to-r from-rose-500 to-pink-500 px-3 py-1 text-caption-strong text-white shadow-md shadow-pink-500/25">
            <Heart className="size-3.5 fill-white" />
            Sổ tay cá nhân
          </span>
          <h1 className="mt-md text-display-lg tracking-apple">Từ vựng của bạn</h1>
          <p className="mt-1 text-body text-muted-foreground">
            {loading ? "Đang tải..." : `${items.length} từ trong sổ tay`} · Tự
            thêm sẽ chỉ hiện ở đây cho đến khi admin duyệt.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <ViewToggle view={view} onChange={setView} />
          <Button
            onClick={() => onStudy()}
            disabled={items.length === 0 || starting}
            className="gap-2 bg-gradient-to-r from-sky-500 to-indigo-500 text-white hover:from-sky-600 hover:to-indigo-600 border-0 shadow-md shadow-indigo-500/25"
          >
            <GraduationCap className="size-4" />
            {starting ? "Đang mở..." : hasSelection ? `Ôn ${selected.size} từ` : "Ôn tất cả"}
          </Button>
          <AddVocabularyDialog onCreated={() => load()} />
          {items.length > 0 && (
            <Link href="/notebook/print" target="_blank" rel="noopener">
              <Button variant="outline" className="gap-2">
                <FileDown className="size-4" />
                Xuất PDF
              </Button>
            </Link>
          )}
        </div>
      </header>

      {!loading && items.length === 0 && (
        <div className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
          <p className="text-body text-muted-foreground">
            Sổ tay đang trống. Bấm <strong>Thêm từ</strong> ở trên hoặc tới thư viện và bấm trái tim để lưu từ yêu thích.
          </p>
        </div>
      )}

      {view === "byDay" ? (
        <div className="mt-lg space-y-lg">
          {buckets.map((bucket) => {
            const dayIds = bucket.items.map((it) => it.vocabularyId);
            const allSelected =
              dayIds.length > 0 && dayIds.every((id) => selected.has(id));
            const someSelected =
              !allSelected && dayIds.some((id) => selected.has(id));
            return (
              <section key={bucket.key}>
                <header className="flex items-center justify-between gap-2 mb-3">
                  <label className="flex items-center gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = someSelected;
                      }}
                      onChange={() => toggleDay(bucket.items)}
                      className="size-4 cursor-pointer accent-rose-500"
                    />
                    <span className="inline-flex items-center gap-1.5 text-tagline">
                      <CalendarDays className="size-4 text-rose-500" />
                      {bucket.label}
                    </span>
                    <span className="text-caption text-muted-foreground">
                      {bucket.items.length} từ
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => void onStudy(dayIds, bucket.label)}
                    disabled={starting || dayIds.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-apple-pill border border-apple-hairline bg-background/70 px-3 py-1 text-fine-print font-semibold text-foreground/80 hover:bg-muted active:scale-95 transition"
                  >
                    <GraduationCap className="size-3.5" />
                    Ôn cả nhóm
                  </button>
                </header>
                <div className="grid gap-md sm:grid-cols-2 lg:grid-cols-3">
                  {bucket.items.map((item, idx) => (
                    <NotebookCard
                      key={item.id}
                      item={item}
                      index={idx}
                      isSelected={selected.has(item.vocabularyId)}
                      onToggle={() => toggleOne(item.vocabularyId)}
                      onRemove={() => remove(item.vocabularyId)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <section className="mt-lg grid gap-md sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, idx) => (
            <NotebookCard
              key={item.id}
              item={item}
              index={idx}
              isSelected={selected.has(item.vocabularyId)}
              onToggle={() => toggleOne(item.vocabularyId)}
              onRemove={() => remove(item.vocabularyId)}
            />
          ))}
        </section>
      )}

      {/* Sticky selection bar */}
      {hasSelection && (
        <motion.div
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          className="fixed bottom-4 min-w-[280px] right-0 translate-x-1/2 z-30 flex items-center gap-3 rounded-apple-pill bg-foreground text-background px-4 py-2 shadow-xl shadow-foreground/30"
        >
          <span className="text-button-utility font-semibold">
            Đã chọn {selected.size} từ
          </span>
          <Button
            size="sm"
            onClick={() => void onStudy()}
            disabled={starting}
            className="gap-1.5 bg-gradient-to-r from-sky-500 to-indigo-500 text-white border-0 shadow"
          >
            <GraduationCap className="size-3.5" />
            Ôn ngay
          </Button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="text-fine-print text-background/70 hover:text-background"
          >
            Bỏ chọn
          </button>
        </motion.div>
      )}
    </div>
  );
}

function ViewToggle({
  view,
  onChange,
}: {
  view: ViewMode;
  onChange: (v: ViewMode) => void;
}) {
  return (
    <div className="flex gap-1 rounded-apple-pill bg-muted p-1">
      <button
        type="button"
        onClick={() => onChange("byDay")}
        className={`inline-flex items-center gap-1.5 rounded-apple-pill px-3 py-1.5 text-fine-print transition-colors active:scale-95 ${
          view === "byDay"
            ? "bg-background text-foreground shadow-sm"
            : "text-muted-foreground"
        }`}
      >
        <CalendarDays className="size-3.5" />
        Theo ngày
      </button>
      <button
        type="button"
        onClick={() => onChange("grid")}
        className={`inline-flex items-center gap-1.5 rounded-apple-pill px-3 py-1.5 text-fine-print transition-colors active:scale-95 ${
          view === "grid"
            ? "bg-background text-foreground shadow-sm"
            : "text-muted-foreground"
        }`}
      >
        <LayoutGrid className="size-3.5" />
        Lưới
      </button>
    </div>
  );
}

function NotebookCard({
  item,
  index,
  isSelected,
  onToggle,
  onRemove,
}: {
  item: NotebookItem;
  index: number;
  isSelected: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const status = item.vocabulary?.status;
  const statusInfo = status ? STATUS_LABEL[status] : null;
  return (
    <motion.article
      initial={{ y: 8, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: Math.min(index * 0.02, 0.2) }}
      className={`relative rounded-apple-lg border bg-background p-lg transition-colors cursor-pointer ${
        isSelected
          ? "border-rose-400/70 bg-rose-50/40 dark:bg-rose-500/5 ring-2 ring-rose-300/50"
          : "border-apple-hairline hover:bg-muted/40"
      }`}
      onClick={onToggle}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0 flex-1">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={onToggle}
            onClick={(e) => e.stopPropagation()}
            className="mt-1 size-4 cursor-pointer accent-rose-500 shrink-0"
          />
          <div className="min-w-0">
            <h3 className="text-tagline tracking-apple truncate">
              {item.vocabulary?.word}
            </h3>
            {item.vocabulary?.phonetic && (
              <p className="text-caption text-muted-foreground">
                {item.vocabulary.phonetic}
              </p>
            )}
          </div>
        </div>
        <div
          className="flex gap-1 items-center shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <SpeakButton text={item.vocabulary?.word ?? ""} />
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onRemove}
            aria-label="Gỡ"
          >
            <Trash2 className="size-4 text-destructive" />
          </Button>
        </div>
      </div>
      <p className="mt-2 text-body line-clamp-2">{item.vocabulary?.meaning}</p>
      {statusInfo && status !== "approved" && (
        <div className="mt-2 flex items-center gap-2">
          <span
            className={`rounded-apple-pill px-2 py-0.5 text-fine-print ${statusInfo.cls}`}
          >
            {statusInfo.text}
          </span>
          {status === "pending" && (
            <span className="text-fine-print text-muted-foreground">
              Chưa hiển thị công khai
            </span>
          )}
        </div>
      )}
      {item.note && (
        <p className="mt-2 text-caption text-muted-foreground">
          Ghi chú: {item.note}
        </p>
      )}
    </motion.article>
  );
}
