"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { reportService } from "@/lib/services";
import type { ReportStatus, VocabularyReport } from "@/lib/types";
import { ApiError } from "@/lib/api";

const STATUSES: { value: ReportStatus | ""; label: string }[] = [
  { value: "", label: "Tất cả" },
  { value: "open", label: "Đang mở" },
  { value: "resolved", label: "Đã xử lý" },
  { value: "dismissed", label: "Bỏ qua" },
];

const REASON_LABEL: Record<string, string> = {
  incorrect: "Sai nghĩa",
  offensive: "Phản cảm",
  spam: "Spam",
  duplicate: "Trùng lặp",
  other: "Khác",
};

export default function AdminReportsPage() {
  const [items, setItems] = useState<VocabularyReport[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [status, setStatus] = useState<ReportStatus | "">("open");
  const [pending, startTransition] = useTransition();

  const load = () => {
    startTransition(async () => {
      try {
        const res = await reportService.adminList({
          page,
          limit,
          status: status || undefined,
        });
        setItems(res.items);
        setTotal(res.total);
      } catch (e) {
        toast.error(e instanceof ApiError ? e.message : "Không tải được");
      }
    });
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status]);

  const resolve = async (reportId: string, next: ReportStatus) => {
    try {
      await reportService.adminResolve(reportId, next);
      toast.success(next === "resolved" ? "Đã xử lý" : "Đã bỏ qua");
      load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không cập nhật được");
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <>
      <header>
        <h1 className="text-display-lg tracking-apple">Báo cáo nội dung</h1>
        <p className="mt-1 text-body text-muted-foreground">
          Từ vựng nhận đủ 5 báo cáo &ldquo;open&rdquo; sẽ tự động chuyển trạng thái sang ẩn.
        </p>
      </header>

      <div className="mt-lg flex gap-1 rounded-apple-pill bg-muted p-1 w-fit">
        {STATUSES.map((s) => (
          <button
            key={s.value || "all"}
            type="button"
            onClick={() => setStatus(s.value)}
            className={`rounded-apple-pill px-3 py-1.5 text-button-utility transition-colors active:scale-95 ${
              status === s.value
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <section className="mt-md rounded-apple-lg border border-apple-hairline bg-background overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Từ vựng</TableHead>
              <TableHead>Người báo cáo</TableHead>
              <TableHead>Lý do</TableHead>
              <TableHead>Chi tiết</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="text-right">Hành động</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-md">
                  {pending ? "Đang tải..." : "Không có báo cáo nào"}
                </TableCell>
              </TableRow>
            )}
            {items.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">
                  {r.vocabulary?.word ?? "(đã xoá)"}
                  {r.vocabulary?.status === "hidden" && (
                    <span className="ml-2 rounded-apple-pill bg-zinc-200 px-2 py-0.5 text-fine-print text-zinc-700">
                      đang ẩn
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {r.user?.displayName ?? "—"}
                </TableCell>
                <TableCell>{REASON_LABEL[r.reason] ?? r.reason}</TableCell>
                <TableCell className="max-w-[260px] truncate text-muted-foreground">
                  {r.detail ?? "—"}
                </TableCell>
                <TableCell>
                  <span
                    className={`rounded-apple-pill px-2 py-0.5 text-fine-print ${
                      r.status === "open"
                        ? "bg-amber-100 text-amber-700"
                        : r.status === "resolved"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-zinc-200 text-zinc-700"
                    }`}
                  >
                    {r.status}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  {r.status === "open" && (
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => resolve(r.id, "resolved")}
                        aria-label="Đã xử lý"
                      >
                        <Check className="size-3.5 text-emerald-600" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => resolve(r.id, "dismissed")}
                        aria-label="Bỏ qua"
                      >
                        <XCircle className="size-3.5 text-muted-foreground" />
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <footer className="mt-md flex items-center justify-end gap-2">
        <Button
          variant="outline"
          disabled={page <= 1 || pending}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          Trước
        </Button>
        <span className="text-caption text-muted-foreground">
          Trang {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          disabled={page >= totalPages || pending}
          onClick={() => setPage((p) => p + 1)}
        >
          Sau
        </Button>
      </footer>
    </>
  );
}
