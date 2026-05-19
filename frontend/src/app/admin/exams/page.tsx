"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { examService } from "@/lib/services";
import type { Exam, ExamFormat, ExamLevel } from "@/lib/types";
import { ApiError } from "@/lib/api";

const LEVELS: { value: ExamLevel; label: string }[] = [
  { value: "beginner", label: "Cơ bản" },
  { value: "intermediate", label: "Trung cấp" },
  { value: "advanced", label: "Nâng cao" },
];

const FORMATS: {
  value: ExamFormat;
  label: string;
  hint: string;
}[] = [
  {
    value: "vocab",
    label: "Tự sinh từ vựng",
    hint: "Server tự sinh câu trắc nghiệm từ kho từ đã duyệt theo cấp độ + chủ đề. Không cần soạn câu.",
  },
  {
    value: "toeic",
    label: "TOEIC",
    hint: "7 part chuẩn TOEIC (Listening 1-4 + Reading 5-7). Cần soạn nội dung từng phần.",
  },
  {
    value: "ielts",
    label: "IELTS",
    hint: "Listening 4 / Reading 3 / Writing 2 / Speaking 3 part. Writing & Speaking lưu bài, admin chấm tay.",
  },
  {
    value: "custom",
    label: "Tự do",
    hint: "Admin tự định nghĩa các phần (Listening / Reading / Grammar / ...).",
  },
];

const FORMAT_LABEL: Record<ExamFormat, string> = {
  vocab: "Từ vựng",
  toeic: "TOEIC",
  ielts: "IELTS",
  custom: "Tự do",
};

interface ExamForm {
  title: string;
  description: string;
  level: ExamLevel;
  format: ExamFormat;
  topic: string;
  questionCount: number;
  choicesPerQuestion: number;
  durationMin: number;
  isPublished: boolean;
}

const emptyForm: ExamForm = {
  title: "",
  description: "",
  level: "beginner",
  format: "vocab",
  topic: "",
  questionCount: 10,
  choicesPerQuestion: 4,
  durationMin: 10,
  isPublished: true,
};

export default function AdminExamsPage() {
  const [items, setItems] = useState<Exam[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [pending, startTransition] = useTransition();

  const [editing, setEditing] = useState<Exam | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ExamForm>(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = () => {
    startTransition(async () => {
      try {
        const res = await examService.adminGetPage({
          page,
          limit,
          sortBy: "created",
          sortOrder: "DESC",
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
  }, [page]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (exam: Exam) => {
    setEditing(exam);
    setForm({
      title: exam.title,
      description: exam.description ?? "",
      level: exam.level,
      format: exam.format ?? "vocab",
      topic: exam.topic ?? "",
      questionCount: exam.questionCount,
      choicesPerQuestion: exam.choicesPerQuestion,
      durationMin: Math.round(exam.durationSec / 60),
      isPublished: exam.isPublished,
    });
    setOpen(true);
  };

  const onDelete = async (exam: Exam) => {
    if (!confirm(`Xoá "${exam.title}"? (các lượt thi cũ sẽ giữ lại)`)) return;
    try {
      await examService.delete(exam.id);
      toast.success("Đã xoá");
      load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không xoá được");
    }
  };

  const onSave = async () => {
    if (!form.title.trim()) {
      toast.error("Vui lòng nhập tiêu đề");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        level: form.level,
        format: form.format,
        topic: form.topic.trim() || undefined,
        questionCount: form.questionCount,
        choicesPerQuestion: form.choicesPerQuestion,
        durationSec: form.durationMin * 60,
        isPublished: form.isPublished,
      };
      if (editing) {
        await examService.update({ id: editing.id, ...payload });
        toast.success("Đã cập nhật");
      } else {
        const created = await examService.create(payload);
        toast.success(
          form.format === "vocab"
            ? "Đã thêm bài thi"
            : "Đã thêm — mở tiếp để soạn nội dung từng phần.",
        );
        if (form.format !== "vocab") {
          window.location.href = `/admin/exams/${created.id}/sections`;
          return;
        }
      }
      setOpen(false);
      load();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không lưu được");
    } finally {
      setSaving(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <>
      <header className="flex items-end justify-between gap-md flex-wrap">
        <div>
          <h1 className="text-display-lg tracking-apple">Quản lý bài thi</h1>
          <p className="mt-1 text-body text-muted-foreground">
            Cấu hình số câu, thời gian, chủ đề và trạng thái công bố.
          </p>
        </div>
        <Button onClick={openCreate} className="gap-2 h-11 rounded-apple-pill">
          <Plus className="size-4" />
          Thêm bài thi
        </Button>
      </header>

      <section className="mt-lg rounded-apple-lg border border-apple-hairline bg-background overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tiêu đề</TableHead>
              <TableHead>Cấu trúc</TableHead>
              <TableHead>Cấp độ</TableHead>
              <TableHead>Câu</TableHead>
              <TableHead>Thời gian</TableHead>
              <TableHead>Công bố</TableHead>
              <TableHead className="text-right">Hành động</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-md">
                  {pending ? "Đang tải..." : "Chưa có bài thi nào"}
                </TableCell>
              </TableRow>
            )}
            {items.map((e) => {
              const format = e.format ?? "vocab";
              return (
                <TableRow key={e.id}>
                  <TableCell className="font-medium">
                    {e.title}
                    {e.topic && (
                      <span className="ml-2 rounded-apple-pill bg-muted px-2 py-0.5 text-fine-print text-muted-foreground">
                        {e.topic}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <span
                      className={`rounded-apple-pill px-2 py-0.5 text-fine-print ${
                        format === "vocab"
                          ? "bg-sky-100 text-sky-700"
                          : format === "toeic"
                            ? "bg-violet-100 text-violet-700"
                            : format === "ielts"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      {FORMAT_LABEL[format]}
                    </span>
                  </TableCell>
                  <TableCell>{e.level}</TableCell>
                  <TableCell>{e.questionCount}</TableCell>
                  <TableCell>{Math.round(e.durationSec / 60)} phút</TableCell>
                  <TableCell>
                    <span
                      className={`rounded-apple-pill px-2 py-0.5 text-fine-print ${
                        e.isPublished
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-zinc-200 text-zinc-700"
                      }`}
                    >
                      {e.isPublished ? "Đã công bố" : "Nháp"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {format !== "vocab" && (
                        <Link href={`/admin/exams/${e.id}/sections`}>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Soạn nội dung"
                            title="Soạn nội dung"
                          >
                            <ListChecks className="size-3.5" />
                          </Button>
                        </Link>
                      )}
                      <Button variant="ghost" size="icon-sm" onClick={() => openEdit(e)} aria-label="Sửa">
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => onDelete(e)} aria-label="Xoá">
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </section>

      <footer className="mt-md flex items-center justify-end gap-2">
        <Button variant="outline" disabled={page <= 1 || pending} onClick={() => setPage((p) => Math.max(1, p - 1))}>
          Trước
        </Button>
        <span className="text-caption text-muted-foreground">
          Trang {page} / {totalPages}
        </span>
        <Button variant="outline" disabled={page >= totalPages || pending} onClick={() => setPage((p) => p + 1)}>
          Sau
        </Button>
      </footer>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Sửa bài thi" : "Thêm bài thi"}</DialogTitle>
            <DialogDescription>
              {form.format === "vocab"
                ? "Câu hỏi được tự sinh từ kho từ vựng đã duyệt theo cấp độ + chủ đề bạn chọn."
                : "Bài thi cấu trúc — sau khi lưu, bạn vào trang soạn nội dung từng phần (audio / đoạn văn / câu hỏi)."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Cấu trúc bài thi</Label>
              <div className="grid grid-cols-2 gap-2">
                {FORMATS.map((opt) => {
                  const active = form.format === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({ ...f, format: opt.value }))
                      }
                      className={`rounded-apple-md border px-3 py-2 text-left transition-colors active:scale-[0.99] ${
                        active
                          ? "border-primary bg-primary/5"
                          : "border-apple-hairline bg-background hover:bg-muted"
                      }`}
                    >
                      <p className="text-body-strong">{opt.label}</p>
                      <p className="text-fine-print text-muted-foreground">
                        {opt.hint}
                      </p>
                    </button>
                  );
                })}
              </div>
              {editing && (form.format !== editing.format) && (
                <p className="text-fine-print text-amber-700">
                  Đổi cấu trúc không tự xoá section cũ. Bạn cần vào trang
                  &quot;Soạn nội dung&quot; để dọn dẹp / áp template mới.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="title">Tiêu đề *</Label>
              <Input
                id="title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">Mô tả</Label>
              <Textarea
                id="description"
                rows={2}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Cấp độ</Label>
                <div className="flex gap-1 rounded-apple-pill bg-muted p-1 w-fit">
                  {LEVELS.map((lv) => (
                    <button
                      key={lv.value}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, level: lv.value }))}
                      className={`rounded-apple-pill px-3 py-1.5 text-button-utility transition-colors active:scale-95 ${
                        form.level === lv.value
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground"
                      }`}
                    >
                      {lv.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="topic">Chủ đề</Label>
                <Input
                  id="topic"
                  value={form.topic}
                  onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="questionCount">Số câu</Label>
                <Input
                  id="questionCount"
                  type="number"
                  min={1}
                  max={50}
                  value={form.questionCount}
                  onChange={(e) => setForm((f) => ({ ...f, questionCount: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="choicesPerQuestion">Đáp án/câu</Label>
                <Input
                  id="choicesPerQuestion"
                  type="number"
                  min={2}
                  max={6}
                  value={form.choicesPerQuestion}
                  onChange={(e) => setForm((f) => ({ ...f, choicesPerQuestion: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="durationMin">Thời gian (phút)</Label>
                <Input
                  id="durationMin"
                  type="number"
                  min={1}
                  max={120}
                  value={form.durationMin}
                  onChange={(e) => setForm((f) => ({ ...f, durationMin: Number(e.target.value) }))}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={form.isPublished}
                onCheckedChange={(v) => setForm((f) => ({ ...f, isPublished: Boolean(v) }))}
              />
              <Label>Công bố cho học viên</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Huỷ
            </Button>
            <Button onClick={onSave} disabled={saving}>
              {saving ? "Đang lưu..." : editing ? "Cập nhật" : "Thêm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
