"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { reportService } from "@/lib/services";
import type { ReportReason } from "@/lib/types";

const REASONS: { value: ReportReason; label: string }[] = [
  { value: "incorrect", label: "Sai chính tả / sai nghĩa" },
  { value: "offensive", label: "Nội dung phản cảm" },
  { value: "spam", label: "Spam / quảng cáo" },
  { value: "duplicate", label: "Trùng lặp" },
  { value: "other", label: "Khác" },
];

interface ReportButtonProps {
  vocabularyId: string;
  variant?: "icon" | "text";
}

export function ReportButton({ vocabularyId, variant = "icon" }: ReportButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("incorrect");
  const [detail, setDetail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await reportService.create({
        vocabularyId,
        reason,
        detail: detail.trim() || undefined,
      });
      toast.success(
        res.hidden
          ? "Đã ghi nhận — từ này đã bị ẩn vì đủ 5 báo cáo"
          : `Đã gửi báo cáo (${res.reportCount}/5)`,
      );
      setOpen(false);
      setReason("incorrect");
      setDetail("");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không gửi được báo cáo");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {variant === "icon" ? (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Báo cáo"
          onClick={() => setOpen(true)}
        >
          <Flag className="size-4" />
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5"
          onClick={() => setOpen(true)}
        >
          <Flag className="size-3.5" />
          Báo cáo
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Báo cáo nội dung</DialogTitle>
            <DialogDescription>
              Cảm ơn bạn đã giúp giữ chất lượng nội dung. Nếu một từ nhận đủ 5
              lượt báo cáo, nó sẽ tự động bị ẩn.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Lý do</Label>
              <div className="flex flex-wrap gap-1 rounded-apple-pill bg-muted p-1 w-fit">
                {REASONS.map((r) => (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => setReason(r.value)}
                    className={`rounded-apple-pill px-2 py-1 text-fine-print transition-colors active:scale-95 ${
                      reason === r.value
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="detail">Chi tiết (tuỳ chọn)</Label>
              <Textarea
                id="detail"
                rows={3}
                maxLength={400}
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Huỷ
            </Button>
            <Button onClick={onSubmit} disabled={submitting}>
              {submitting ? "Đang gửi..." : "Gửi báo cáo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
