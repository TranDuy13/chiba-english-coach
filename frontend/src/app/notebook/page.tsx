"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { FileDown, Heart, Trash2, Volume2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { notebookService } from "@/lib/services";
import type { NotebookItem } from "@/lib/types";
import { ApiError } from "@/lib/api";

export default function NotebookPage() {
  const [items, setItems] = useState<NotebookItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notebookService.list(1, 100);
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

  const remove = async (vocabularyId: string) => {
    try {
      await notebookService.remove(vocabularyId);
      setItems((xs) => xs.filter((i) => i.vocabularyId !== vocabularyId));
      toast("Đã gỡ khỏi sổ tay");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không xoá được");
    }
  };

  const speak = (text: string) => {
    if (typeof window === "undefined") return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };

  return (
    <div className="mx-auto max-w-apple-grid px-md py-lg md:px-lg">
      <header className="flex items-end justify-between gap-md flex-wrap">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-primary/10 px-3 py-1 text-caption-strong text-primary">
            <Heart className="size-3.5 fill-primary" />
            Sổ tay cá nhân
          </span>
          <h1 className="mt-md text-display-lg tracking-apple">Từ vựng yêu thích</h1>
          <p className="mt-1 text-body text-muted-foreground">
            {loading ? "Đang tải..." : `${items.length} từ trong sổ tay`}
          </p>
        </div>
        {items.length > 0 && (
          <Link href="/notebook/print" target="_blank" rel="noopener">
            <Button variant="outline" className="gap-2">
              <FileDown className="size-4" />
              Xuất PDF
            </Button>
          </Link>
        )}
      </header>

      {!loading && items.length === 0 && (
        <div className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
          <p className="text-body text-muted-foreground">
            Sổ tay đang trống. Tới thư viện và bấm trái tim để lưu từ yêu thích.
          </p>
        </div>
      )}

      <section className="mt-lg grid gap-md sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, idx) => (
          <motion.article
            key={item.id}
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: Math.min(idx * 0.03, 0.2) }}
            className="rounded-apple-lg border border-apple-hairline bg-background p-lg"
          >
            <div className="flex items-start justify-between gap-2">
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
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => speak(item.vocabulary?.word ?? "")}
                  aria-label="Phát âm"
                >
                  <Volume2 className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => remove(item.vocabularyId)}
                  aria-label="Gỡ"
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </div>
            </div>
            <p className="mt-2 text-body line-clamp-2">
              {item.vocabulary?.meaning}
            </p>
            {item.note && (
              <p className="mt-2 text-caption text-muted-foreground">
                Ghi chú: {item.note}
              </p>
            )}
          </motion.article>
        ))}
      </section>
    </div>
  );
}
