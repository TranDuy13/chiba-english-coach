"use client";

import { useEffect, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { Heart, Plus, Search, Volume2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ReportButton } from "@/components/report/report-dialog";
import {
  flashcardService,
  notebookService,
  vocabularyService,
} from "@/lib/services";
import type { Vocabulary, VocabularyLevel } from "@/lib/types";
import { ApiError } from "@/lib/api";

const LEVELS: { value: VocabularyLevel | ""; label: string }[] = [
  { value: "", label: "Tất cả" },
  { value: "beginner", label: "Cơ bản" },
  { value: "intermediate", label: "Trung cấp" },
  { value: "advanced", label: "Nâng cao" },
];

export default function VocabularyLibraryPage() {
  const [items, setItems] = useState<Vocabulary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(12);
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState<VocabularyLevel | "">("");
  const [pending, startTransition] = useTransition();

  const load = (opts?: { reset?: boolean }) => {
    const targetPage = opts?.reset ? 1 : page;
    startTransition(async () => {
      try {
        const res = await vocabularyService.getPage({
          page: targetPage,
          limit,
          search: search || undefined,
          level: level || undefined,
          sortBy: "created",
          sortOrder: "DESC",
        });
        setItems(res.items);
        setTotal(res.total);
        if (opts?.reset) setPage(1);
      } catch (e) {
        toast.error(e instanceof ApiError ? e.message : "Không tải được danh sách");
      }
    });
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, level]);

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    load({ reset: true });
  };

  return (
    <div className="mx-auto max-w-apple-grid px-md py-lg md:px-lg">
      <header>
        <h1 className="text-display-lg tracking-apple">Thư viện từ vựng</h1>
        <p className="mt-1 text-body text-muted-foreground">
          Lọc theo cấp độ, tìm kiếm và thêm vào deck Flashcard của bạn.
        </p>
      </header>

      <form
        onSubmit={onSearch}
        className="mt-lg flex flex-wrap items-center gap-2"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm từ, nghĩa, chủ đề..."
            className="h-11 pl-9"
          />
        </div>
        <div className="flex gap-1 rounded-apple-pill bg-muted p-1">
          {LEVELS.map((lv) => (
            <button
              key={lv.value || "all"}
              type="button"
              onClick={() => setLevel(lv.value)}
              className={`rounded-apple-pill px-3 py-1.5 text-button-utility transition-colors active:scale-95 ${
                level === lv.value
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {lv.label}
            </button>
          ))}
        </div>
        <Button type="submit" className="h-11 rounded-apple-pill px-5">
          Tìm
        </Button>
      </form>

      <p className="mt-md text-caption text-muted-foreground">
        {pending ? "Đang tải..." : `${total} kết quả`}
      </p>

      <section className="mt-md grid gap-md sm:grid-cols-2 lg:grid-cols-3">
        {items.map((v, idx) => (
          <VocabCard key={v.id} vocab={v} index={idx} />
        ))}
      </section>

      <footer className="mt-lg flex items-center justify-center gap-2">
        <Button
          variant="outline"
          disabled={page <= 1 || pending}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          Trước
        </Button>
        <span className="text-caption text-muted-foreground">
          Trang {page} / {Math.max(1, Math.ceil(total / limit))}
        </span>
        <Button
          variant="outline"
          disabled={page >= Math.ceil(total / limit) || pending}
          onClick={() => setPage((p) => p + 1)}
        >
          Sau
        </Button>
      </footer>
    </div>
  );
}

function VocabCard({ vocab, index }: { vocab: Vocabulary; index: number }) {
  const [favorited, setFavorited] = useState<boolean | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    notebookService
      .has(vocab.id)
      .then((r) => setFavorited(r.exists))
      .catch(() => setFavorited(false));
  }, [vocab.id]);

  const onAddToDeck = async () => {
    setAdding(true);
    try {
      await flashcardService.add([vocab.id]);
      toast.success(`Đã thêm "${vocab.word}" vào deck`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không thêm được");
    } finally {
      setAdding(false);
    }
  };

  const onToggleFavorite = async () => {
    try {
      if (favorited) {
        await notebookService.remove(vocab.id);
        setFavorited(false);
        toast("Đã gỡ khỏi sổ tay");
      } else {
        await notebookService.add(vocab.id);
        setFavorited(true);
        toast.success("Đã thêm vào sổ tay");
      }
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không cập nhật được");
    }
  };

  const speak = () => {
    if (typeof window === "undefined") return;
    const utter = new SpeechSynthesisUtterance(vocab.word);
    utter.lang = "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  };

  return (
    <motion.article
      initial={{ y: 8, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: Math.min(index * 0.03, 0.2), duration: 0.3 }}
      className="rounded-apple-lg border border-apple-hairline bg-background p-lg"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-tagline tracking-apple truncate">{vocab.word}</h3>
          {vocab.phonetic && (
            <p className="text-caption text-muted-foreground">{vocab.phonetic}</p>
          )}
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon-sm" onClick={speak} aria-label="Phát âm">
            <Volume2 className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggleFavorite}
            aria-label="Yêu thích"
          >
            <Heart
              className={`size-4 ${favorited ? "fill-primary text-primary" : ""}`}
            />
          </Button>
          <ReportButton vocabularyId={vocab.id} />
        </div>
      </div>
      <p className="mt-2 text-body line-clamp-2">{vocab.meaning}</p>
      {vocab.example && (
        <p className="mt-2 text-caption text-muted-foreground italic line-clamp-2">
          “{vocab.example}”
        </p>
      )}
      <div className="mt-md flex items-center justify-between">
        <div className="flex gap-1.5">
          <span className="rounded-apple-pill bg-muted px-2 py-0.5 text-fine-print text-muted-foreground">
            {vocab.level}
          </span>
          {vocab.topic && (
            <span className="rounded-apple-pill bg-muted px-2 py-0.5 text-fine-print text-muted-foreground">
              {vocab.topic}
            </span>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onAddToDeck}
          disabled={adding}
          className="gap-1.5"
        >
          <Plus className="size-3.5" />
          Vào deck
        </Button>
      </div>
    </motion.article>
  );
}
