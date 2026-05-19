"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Pencil, Plus, Search, Trash2, X } from "lucide-react";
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
import { ApiError } from "@/lib/api";
import { vocabularyService } from "@/lib/services";
import type {
  Vocabulary,
  VocabularyLevel,
  VocabularyStatus,
} from "@/lib/types";

const STATUSES: { value: VocabularyStatus; label: string }[] = [
  { value: "approved", label: "Đã duyệt" },
  { value: "pending", label: "Chờ duyệt" },
  { value: "hidden", label: "Đã ẩn" },
  { value: "rejected", label: "Từ chối" },
];

const LEVELS: { value: VocabularyLevel; label: string }[] = [
  { value: "beginner", label: "Cơ bản" },
  { value: "intermediate", label: "Trung cấp" },
  { value: "advanced", label: "Nâng cao" },
];

interface EditForm {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaning: string;
  example: string;
  topic: string;
  level: VocabularyLevel;
  status: VocabularyStatus;
}

const emptyForm: EditForm = {
  word: "",
  phonetic: "",
  partOfSpeech: "",
  meaning: "",
  example: "",
  topic: "",
  level: "beginner",
  status: "approved",
};

type StatusCounts = Record<"all" | VocabularyStatus, number>;
const EMPTY_COUNTS: StatusCounts = {
  all: 0,
  pending: 0,
  approved: 0,
  hidden: 0,
  rejected: 0,
};

export default function AdminVocabularyPage() {
  const [items, setItems] = useState<Vocabulary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<VocabularyStatus | "">("");
  const [levelFilter, setLevelFilter] = useState<VocabularyLevel | "">("");
  const [counts, setCounts] = useState<StatusCounts>(EMPTY_COUNTS);
  const [pending, startTransition] = useTransition();

  const [editing, setEditing] = useState<Vocabulary | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<EditForm>(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = (opts?: { reset?: boolean }) => {
    const targetPage = opts?.reset ? 1 : page;
    startTransition(async () => {
      try {
        const res = await vocabularyService.getPage({
          page: targetPage,
          limit,
          search: search || undefined,
          status: statusFilter || undefined,
          level: levelFilter || undefined,
          sortBy: "created",
          sortOrder: "DESC",
        });
        setItems(res.items);
        setTotal(res.total);
        if (opts?.reset) setPage(1);
      } catch (e) {
        toast.error(e instanceof ApiError ? e.message : "Không tải được");
      }
    });
  };

  const loadCounts = async () => {
    try {
      const c = await vocabularyService.statusCounts();
      setCounts({ ...EMPTY_COUNTS, ...c });
    } catch {
      // counts are advisory — silently fall back to zeros
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusFilter, levelFilter]);

  useEffect(() => {
    loadCounts();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (v: Vocabulary) => {
    setEditing(v);
    setForm({
      word: v.word,
      phonetic: v.phonetic ?? "",
      partOfSpeech: v.partOfSpeech ?? "",
      meaning: v.meaning,
      example: v.example ?? "",
      topic: v.topic ?? "",
      level: v.level,
      status: v.status,
    });
    setOpen(true);
  };

  const onDelete = async (v: Vocabulary) => {
    if (!confirm(`Xoá "${v.word}"?`)) return;
    try {
      await vocabularyService.delete(v.id);
      toast.success("Đã xoá");
      load();
      loadCounts();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không xoá được");
    }
  };

  const onModerate = async (
    v: Vocabulary,
    action: "approve" | "reject" | "hide" | "restore",
  ) => {
    try {
      await vocabularyService.moderate(v.id, action);
      const label =
        action === "approve"
          ? "Đã duyệt — +1 điểm cho người đóng góp"
          : action === "reject"
            ? "Đã từ chối"
            : action === "hide"
              ? "Đã ẩn"
              : "Đã khôi phục";
      toast.success(label);
      load();
      loadCounts();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Không cập nhật được");
    }
  };

  const selectStatus = (next: VocabularyStatus | "") => {
    if (next === statusFilter) return;
    setStatusFilter(next);
    setPage(1);
  };

  const selectLevel = (next: VocabularyLevel | "") => {
    if (next === levelFilter) return;
    setLevelFilter(next);
    setPage(1);
  };

  const onSave = async () => {
    if (!form.word.trim() || !form.meaning.trim()) {
      toast.error("Vui lòng nhập từ và nghĩa");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await vocabularyService.update(editing.id, {
          word: form.word.trim(),
          phonetic: form.phonetic.trim() || null,
          partOfSpeech: form.partOfSpeech.trim() || null,
          meaning: form.meaning.trim(),
          example: form.example.trim() || null,
          topic: form.topic.trim() || null,
          level: form.level,
          status: form.status,
        });
        toast.success("Đã cập nhật");
      } else {
        await vocabularyService.create({
          word: form.word.trim(),
          phonetic: form.phonetic.trim() || undefined,
          partOfSpeech: form.partOfSpeech.trim() || undefined,
          meaning: form.meaning.trim(),
          example: form.example.trim() || undefined,
          topic: form.topic.trim() || undefined,
          level: form.level,
        });
        toast.success("Đã thêm");
      }
      setOpen(false);
      load();
      loadCounts();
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
          <h1 className="text-display-lg tracking-apple">Quản lý từ vựng</h1>
          <p className="mt-1 text-body text-muted-foreground">
            Thêm, sửa, ẩn hoặc xoá từ vựng trong hệ thống.
          </p>
        </div>
        <Button onClick={openCreate} className="gap-2 h-11 rounded-apple-pill">
          <Plus className="size-4" />
          Thêm từ
        </Button>
      </header>

      <section className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load({ reset: true });
          }}
          className="flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm từ, nghĩa, chủ đề..."
                className="h-10 pl-9"
              />
            </div>
            <Button type="submit">Tìm</Button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap gap-1 rounded-apple-pill bg-muted p-1">
              <button
                type="button"
                onClick={() => selectStatus("")}
                className={`rounded-apple-pill px-3 py-1.5 text-button-utility transition-colors active:scale-95 ${
                  statusFilter === ""
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground"
                }`}
              >
                Tất cả
                <span className="ml-1.5 text-fine-print opacity-70">
                  {counts.all}
                </span>
              </button>
              {STATUSES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => selectStatus(s.value)}
                  className={`rounded-apple-pill px-3 py-1.5 text-button-utility transition-colors active:scale-95 ${
                    statusFilter === s.value
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground"
                  }`}
                >
                  {s.label}
                  <span className="ml-1.5 text-fine-print opacity-70">
                    {counts[s.value]}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-apple-pill bg-muted p-1">
              <span className="px-2 text-fine-print text-muted-foreground">
                Cấp độ
              </span>
              <button
                type="button"
                onClick={() => selectLevel("")}
                className={`rounded-apple-pill px-3 py-1.5 text-button-utility transition-colors active:scale-95 ${
                  levelFilter === ""
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground"
                }`}
              >
                Tất cả
              </button>
              {LEVELS.map((lv) => (
                <button
                  key={lv.value}
                  type="button"
                  onClick={() => selectLevel(lv.value)}
                  className={`rounded-apple-pill px-3 py-1.5 text-button-utility transition-colors active:scale-95 ${
                    levelFilter === lv.value
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground"
                  }`}
                >
                  {lv.label}
                </button>
              ))}
            </div>
          </div>
        </form>
      </section>

      <section className="mt-md rounded-apple-lg border border-apple-hairline bg-background overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Từ</TableHead>
              <TableHead>Nghĩa</TableHead>
              <TableHead>Cấp độ</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead>Báo cáo</TableHead>
              <TableHead className="text-right">Hành động</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-md">
                  {pending ? "Đang tải..." : "Không có dữ liệu"}
                </TableCell>
              </TableRow>
            )}
            {items.map((v) => (
              <TableRow key={v.id}>
                <TableCell className="font-medium">
                  {v.word}
                  {v.phonetic && (
                    <span className="ml-2 text-fine-print text-muted-foreground">
                      {v.phonetic}
                    </span>
                  )}
                </TableCell>
                <TableCell className="max-w-[260px] truncate">{v.meaning}</TableCell>
                <TableCell>{v.level}</TableCell>
                <TableCell>
                  <span
                    className={`rounded-apple-pill px-2 py-0.5 text-fine-print ${
                      v.status === "approved"
                        ? "bg-emerald-100 text-emerald-700"
                        : v.status === "pending"
                          ? "bg-amber-100 text-amber-700"
                          : v.status === "hidden"
                            ? "bg-zinc-200 text-zinc-700"
                            : "bg-red-100 text-red-700"
                    }`}
                  >
                    {v.status}
                  </span>
                </TableCell>
                <TableCell>{v.reportCount}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    {v.status === "pending" && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => onModerate(v, "approve")}
                          aria-label="Duyệt"
                        >
                          <Check className="size-3.5 text-emerald-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => onModerate(v, "reject")}
                          aria-label="Từ chối"
                        >
                          <X className="size-3.5 text-red-600" />
                        </Button>
                      </>
                    )}
                    {v.status === "hidden" && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => onModerate(v, "restore")}
                        aria-label="Khôi phục"
                      >
                        <Check className="size-3.5 text-emerald-600" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => openEdit(v)}
                      aria-label="Sửa"
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onDelete(v)}
                      aria-label="Xoá"
                    >
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  </div>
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Sửa từ vựng" : "Thêm từ vựng"}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? "Cập nhật thông tin chi tiết và trạng thái hiển thị."
                : "Điền thông tin để thêm một từ mới vào hệ thống."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="word">Từ *</Label>
                <Input
                  id="word"
                  value={form.word}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, word: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phonetic">IPA</Label>
                <Input
                  id="phonetic"
                  value={form.phonetic}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, phonetic: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="partOfSpeech">Từ loại</Label>
                <Input
                  id="partOfSpeech"
                  value={form.partOfSpeech}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, partOfSpeech: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="topic">Chủ đề</Label>
                <Input
                  id="topic"
                  value={form.topic}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, topic: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="meaning">Nghĩa *</Label>
              <Input
                id="meaning"
                value={form.meaning}
                onChange={(e) =>
                  setForm((f) => ({ ...f, meaning: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="example">Ví dụ</Label>
              <Textarea
                id="example"
                rows={2}
                value={form.example}
                onChange={(e) =>
                  setForm((f) => ({ ...f, example: e.target.value }))
                }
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
                      onClick={() =>
                        setForm((f) => ({ ...f, level: lv.value }))
                      }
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
              {editing && (
                <div className="space-y-1.5">
                  <Label>Trạng thái</Label>
                  <div className="flex flex-wrap gap-1 rounded-apple-pill bg-muted p-1 w-fit">
                    {STATUSES.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        onClick={() =>
                          setForm((f) => ({ ...f, status: s.value }))
                        }
                        className={`rounded-apple-pill px-2 py-1 text-fine-print transition-colors active:scale-95 ${
                          form.status === s.value
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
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
