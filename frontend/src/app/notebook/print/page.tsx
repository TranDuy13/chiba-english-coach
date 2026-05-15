"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { notebookService } from "@/lib/services";
import type { NotebookItem } from "@/lib/types";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/stores/auth.store";

/**
 * Print-optimized rendering of the learner's notebook.
 * Use `window.print()` (or Cmd/Ctrl+P) to save as PDF —
 * no server-side library needed.
 */
export default function NotebookPrintPage() {
  const user = useAuth((s) => s.user);
  const [items, setItems] = useState<NotebookItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    notebookService
      .list(1, 500)
      .then((r) => setItems(r.items))
      .catch((e: unknown) => {
        const msg = e instanceof ApiError ? e.message : "Không tải được sổ tay";
        // eslint-disable-next-line no-console
        console.error(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  // Auto-open the print dialog once data is ready.
  useEffect(() => {
    if (!loading && items.length > 0) {
      const t = setTimeout(() => window.print(), 400);
      return () => clearTimeout(t);
    }
  }, [loading, items.length]);

  const today = new Date().toLocaleDateString("vi-VN");

  return (
    <div className="min-h-screen bg-white text-black">
      {/* Floating toolbar — hidden in print */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-white/95 px-md py-3 print:hidden border-b border-zinc-200">
        <div>
          <p className="text-button-utility font-semibold">Xem trước trang in</p>
          <p className="text-fine-print text-zinc-500">
            Nhấn nút bên phải hoặc Cmd/Ctrl + P → chọn &ldquo;Save as PDF&rdquo;
          </p>
        </div>
        <Button onClick={() => window.print()} className="gap-2">
          <Printer className="size-4" />
          In / Lưu PDF
        </Button>
      </div>

      <main className="mx-auto max-w-3xl px-md py-12 print:px-0 print:py-6">
        {/* Cover */}
        <header className="border-b-2 border-black/80 pb-6 mb-6">
          <p className="text-sm uppercase tracking-widest text-zinc-500">
            Chiba English Coach
          </p>
          <h1 className="mt-1 text-4xl font-semibold">Sổ tay từ vựng</h1>
          <p className="mt-2 text-zinc-600">
            {user?.displayName ? `Người học: ${user.displayName} · ` : ""}
            Ngày xuất: {today} · Tổng cộng {items.length} từ
          </p>
        </header>

        {loading && <p className="text-zinc-500">Đang tải...</p>}
        {!loading && items.length === 0 && (
          <p className="text-zinc-500">
            Sổ tay đang trống — quay lại thư viện và lưu vài từ trước khi xuất.
          </p>
        )}

        <ol className="space-y-5">
          {items.map((item, idx) => (
            <li
              key={item.id}
              className="break-inside-avoid border-b border-zinc-200 pb-4"
            >
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-zinc-400 text-sm w-8 shrink-0 tabular-nums">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <div className="flex-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h2 className="text-2xl font-semibold">
                      {item.vocabulary?.word}
                    </h2>
                    {item.vocabulary?.phonetic && (
                      <span className="text-zinc-500 italic">
                        {item.vocabulary.phonetic}
                      </span>
                    )}
                    {item.vocabulary?.partOfSpeech && (
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-700">
                        {item.vocabulary.partOfSpeech}
                      </span>
                    )}
                    {item.vocabulary?.level && (
                      <span className="rounded-full border border-zinc-300 px-2 py-0.5 text-xs text-zinc-700">
                        {item.vocabulary.level}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-zinc-900">{item.vocabulary?.meaning}</p>
                  {item.vocabulary?.example && (
                    <p className="mt-1 text-sm italic text-zinc-600">
                      “{item.vocabulary.example}”
                    </p>
                  )}
                  {item.note && (
                    <p className="mt-1 text-sm text-zinc-600">
                      <span className="font-medium">Ghi chú:</span> {item.note}
                    </p>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>

        <footer className="mt-12 pt-4 border-t border-zinc-200 text-center text-xs text-zinc-400 print:fixed print:bottom-2 print:left-0 print:right-0">
          Chiba English Coach · Open source · chiba-english-coach
        </footer>
      </main>

      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 16mm 18mm;
          }
          body {
            background: white !important;
          }
        }
      `}</style>
    </div>
  );
}
