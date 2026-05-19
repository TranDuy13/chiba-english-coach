"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { Clock, GraduationCap, Layers, Trophy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/shell/page-hero";
import { examService } from "@/lib/services";
import { ApiError } from "@/lib/api";
import type { Exam, ExamLevel } from "@/lib/types";

const LEVELS: { value: ExamLevel | ""; label: string }[] = [
  { value: "", label: "Tất cả" },
  { value: "beginner", label: "Cơ bản" },
  { value: "intermediate", label: "Trung cấp" },
  { value: "advanced", label: "Nâng cao" },
];

export default function ExamCatalogPage() {
  const [items, setItems] = useState<Exam[]>([]);
  const [total, setTotal] = useState(0);
  const [level, setLevel] = useState<ExamLevel | "">("");
  const [pending, startTransition] = useTransition();

  const load = () => {
    startTransition(async () => {
      try {
        const res = await examService.list({
          page: 1,
          limit: 30,
          level: level || undefined,
          sortBy: "created",
          sortOrder: "DESC",
        });
        setItems(res.items);
        setTotal(res.total);
      } catch (e) {
        toast.error(e instanceof ApiError ? e.message : "Không tải được bài thi");
      }
    });
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  return (
    <div className="relative mx-auto max-w-apple-grid px-md py-lg md:px-lg">
      <PageHero
        eyebrow="Đề thi"
        title="Thư viện bài thi"
        accent="bài thi"
        description={`Mỗi bài thi tự sinh câu hỏi trắc nghiệm từ kho từ vựng. ${pending ? "Đang tải..." : `${total} bài thi`}`}
        icon={GraduationCap}
        tone="emerald"
        decorVariant="fresh"
      />

      <div className="mt-lg flex gap-1 rounded-apple-pill bg-muted p-1 w-fit">
        {LEVELS.map((lv) => (
          <button
            key={lv.value || "all"}
            type="button"
            onClick={() => setLevel(lv.value)}
            className={`rounded-apple-pill px-3 py-1.5 text-button-utility transition-colors active:scale-95 ${
              level === lv.value
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground"
            }`}
          >
            {lv.label}
          </button>
        ))}
      </div>

      {items.length === 0 && !pending && (
        <div className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center">
          <p className="text-body text-muted-foreground">
            Chưa có bài thi nào được công bố. Quay lại sau nhé!
          </p>
        </div>
      )}

      <section className="mt-md grid gap-md sm:grid-cols-2 lg:grid-cols-3">
        {items.map((exam, idx) => (
          <motion.article
            key={exam.id}
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: Math.min(idx * 0.03, 0.2) }}
            className="flex flex-col rounded-apple-lg border border-apple-hairline bg-background p-lg"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-tagline tracking-apple truncate">
                  {exam.title}
                </h3>
                {exam.description && (
                  <p className="mt-1 text-caption text-muted-foreground line-clamp-2">
                    {exam.description}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                {exam.format && exam.format !== "vocab" && (
                  <span
                    className={`rounded-apple-pill px-2 py-0.5 text-fine-print font-medium ${
                      exam.format === "toeic"
                        ? "bg-violet-100 text-violet-700"
                        : exam.format === "ielts"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {exam.format.toUpperCase()}
                  </span>
                )}
                <span className="rounded-apple-pill bg-muted px-2 py-0.5 text-fine-print text-muted-foreground">
                  {exam.level}
                </span>
              </div>
            </div>

            <div className="mt-md flex items-center gap-3 text-caption text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Layers className="size-3.5" />
                {exam.questionCount} câu
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" />
                {Math.round(exam.durationSec / 60)} phút
              </span>
              {exam.topic && (
                <span className="rounded-apple-pill bg-muted px-2 py-0.5 text-fine-print">
                  {exam.topic}
                </span>
              )}
            </div>

            <div className="mt-md flex justify-end gap-2">
              <Link href={`/learn/exams/${exam.id}/leaderboard`}>
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Trophy className="size-3.5" />
                  BXH
                </Button>
              </Link>
              <Link href={`/learn/exams/${exam.id}`}>
                <Button size="sm">Bắt đầu</Button>
              </Link>
            </div>
          </motion.article>
        ))}
      </section>
    </div>
  );
}
