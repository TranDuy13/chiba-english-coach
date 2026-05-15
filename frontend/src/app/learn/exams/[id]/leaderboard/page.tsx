"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Trophy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { examService } from "@/lib/services";
import type { Exam, ExamAttempt } from "@/lib/types";
import { ApiError } from "@/lib/api";

export default function ExamLeaderboardPage() {
  const params = useParams<{ id: string }>();
  const examId = params?.id;

  const [exam, setExam] = useState<Exam | null>(null);
  const [rows, setRows] = useState<ExamAttempt[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!examId) return;
    let cancelled = false;
    (async () => {
      try {
        const [meta, lb] = await Promise.all([
          examService.getById(examId),
          examService.leaderboard(examId, 50),
        ]);
        if (cancelled) return;
        setExam(meta);
        setRows(lb);
      } catch (e) {
        toast.error(e instanceof ApiError ? e.message : "Không tải được BXH");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [examId]);

  return (
    <div className="mx-auto max-w-2xl px-md py-lg md:px-lg">
      <header>
        <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-primary/10 px-3 py-1 text-caption-strong text-primary">
          <Trophy className="size-3.5" />
          BXH bài thi
        </span>
        <h1 className="mt-md text-display-lg tracking-apple">
          {exam?.title ?? "Bảng xếp hạng"}
        </h1>
        <p className="mt-1 text-body text-muted-foreground">
          {loading ? "Đang tải..." : `${rows.length} lượt thi đã ghi nhận`}
        </p>
      </header>

      <section className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-md">
        {rows.length === 0 && !loading ? (
          <p className="py-md text-center text-body text-muted-foreground">
            Chưa có ai hoàn thành. Bạn có thể là người đầu tiên!
          </p>
        ) : (
          <ol className="divide-y divide-border">
            {rows.map((row, idx) => (
              <li key={row.id} className="flex items-center gap-3 py-2.5">
                <span
                  className={`grid size-8 place-items-center rounded-full text-caption-strong ${
                    idx === 0
                      ? "bg-amber-200 text-amber-900"
                      : idx === 1
                        ? "bg-zinc-200 text-zinc-700"
                        : idx === 2
                          ? "bg-orange-200 text-orange-900"
                          : "bg-muted text-foreground/70"
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="grid size-8 place-items-center rounded-full bg-primary/10 text-primary text-caption-strong">
                  {(row.user?.displayName ?? "?").charAt(0).toUpperCase()}
                </span>
                <span className="flex-1 truncate text-body-strong">
                  {row.user?.displayName ?? "(ẩn danh)"}
                </span>
                <span className="text-caption text-muted-foreground">
                  {row.correctCount}/{row.questions.length}
                </span>
                <span className="rounded-apple-pill bg-primary/10 px-2 py-0.5 text-caption-strong text-primary">
                  {row.score} đ
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="mt-md flex justify-end">
        <Link href={`/learn/exams/${examId}`}>
          <Button>Thi lại</Button>
        </Link>
      </div>
    </div>
  );
}
