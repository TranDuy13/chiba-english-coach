"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { vocabularyService } from "@/lib/services";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/stores/auth.store";
import type { Vocabulary, VocabularyLevel } from "@/lib/types";

const LEVELS: { value: VocabularyLevel; label: string }[] = [
  { value: "beginner", label: "Cơ bản" },
  { value: "intermediate", label: "Trung cấp" },
  { value: "advanced", label: "Nâng cao" },
];

interface AddVocabularyDialogProps {
  /**
   * Optional custom trigger. If omitted, a default "Thêm từ" button is rendered.
   */
  trigger?: React.ReactNode;
  /** Called with the saved vocabulary after the create call succeeds. */
  onCreated?: (vocab: Vocabulary) => void;
}

const emptyForm = {
  word: "",
  phonetic: "",
  partOfSpeech: "",
  meaning: "",
  example: "",
  topic: "",
  level: "beginner" as VocabularyLevel,
};

/**
 * Inline "Thêm từ vựng" dialog reused by Notebook + Flashcard.
 *
 * Behaviour mirrors the standalone `/learn/contribute` page:
 * - User-submitted vocab lands as `status='pending'` and is auto-pinned to
 *   the contributor's notebook (server side).
 * - Admins skip the moderation queue and publish instantly.
 */
export function AddVocabularyDialog({
  trigger,
  onCreated,
}: AddVocabularyDialogProps) {
  const user = useAuth((s) => s.user);
  const isAdmin = user?.role === "admin";
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!form.word.trim() || !form.meaning.trim()) {
      toast.error("Vui lòng nhập từ và nghĩa");
      return;
    }
    setLoading(true);
    try {
      const created = await vocabularyService.create({
        word: form.word.trim(),
        phonetic: form.phonetic.trim() || undefined,
        partOfSpeech: form.partOfSpeech.trim() || undefined,
        meaning: form.meaning.trim(),
        example: form.example.trim() || undefined,
        topic: form.topic.trim() || undefined,
        level: form.level,
      });
      toast.success(
        isAdmin
          ? `Đã thêm "${form.word}" vào kho (đã duyệt)`
          : `Đã thêm "${form.word}" vào sổ tay — chờ admin duyệt để công khai`,
      );
      onCreated?.(created);
      setForm(emptyForm);
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thêm được");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <span onClick={() => setOpen(true)} role="button" className="inline-flex">
        {trigger ?? (
          <Button className="gap-2">
            <Plus className="size-4" />
            Thêm từ
          </Button>
        )}
      </span>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" />
              Thêm từ vựng
            </DialogTitle>
            <DialogDescription>
              {isAdmin
                ? "Là admin, từ bạn thêm sẽ được duyệt ngay và xuất hiện trong kho chung."
                : "Từ vựng sẽ vào sổ tay của bạn ngay. Khi admin duyệt, nó sẽ xuất hiện cho mọi người và bạn được +1 điểm đóng góp."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="vw-word">Từ vựng *</Label>
                <Input
                  id="vw-word"
                  required
                  maxLength={120}
                  value={form.word}
                  onChange={(e) => set("word", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vw-phonetic">Phiên âm IPA</Label>
                <Input
                  id="vw-phonetic"
                  placeholder="/ˈeksəmpl/"
                  value={form.phonetic}
                  onChange={(e) => set("phonetic", e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="vw-pos">Từ loại</Label>
                <Input
                  id="vw-pos"
                  placeholder="noun / verb / adj..."
                  value={form.partOfSpeech}
                  onChange={(e) => set("partOfSpeech", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vw-topic">Chủ đề</Label>
                <Input
                  id="vw-topic"
                  placeholder="Family, Business..."
                  value={form.topic}
                  onChange={(e) => set("topic", e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vw-meaning">Nghĩa tiếng Việt *</Label>
              <Input
                id="vw-meaning"
                required
                maxLength={400}
                value={form.meaning}
                onChange={(e) => set("meaning", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vw-example">Câu ví dụ</Label>
              <Textarea
                id="vw-example"
                rows={2}
                value={form.example}
                onChange={(e) => set("example", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Cấp độ</Label>
              <div className="flex gap-1 rounded-apple-pill bg-muted p-1 w-fit">
                {LEVELS.map((lv) => (
                  <button
                    key={lv.value}
                    type="button"
                    onClick={() => set("level", lv.value)}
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

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Huỷ
              </Button>
              <Button type="submit" disabled={loading} className="gap-2">
                {loading ? "Đang lưu..." : "Lưu vào sổ tay"}
                <Sparkles className="size-4" />
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
