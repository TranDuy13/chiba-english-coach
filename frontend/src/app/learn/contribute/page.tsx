"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Sparkles, Trophy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { vocabularyService } from "@/lib/services";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/stores/auth.store";
import type { VocabularyLevel } from "@/lib/types";

const LEVELS: { value: VocabularyLevel; label: string }[] = [
  { value: "beginner", label: "Cơ bản" },
  { value: "intermediate", label: "Trung cấp" },
  { value: "advanced", label: "Nâng cao" },
];

export default function ContributePage() {
  const user = useAuth((s) => s.user);
  const isAdmin = user?.role === "admin";
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    word: "",
    phonetic: "",
    partOfSpeech: "",
    meaning: "",
    example: "",
    topic: "",
    level: "beginner" as VocabularyLevel,
  });

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      await vocabularyService.create({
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
          : `Đã gửi "${form.word}" — chờ admin duyệt để được +1 điểm`,
      );
      setForm({
        word: "",
        phonetic: "",
        partOfSpeech: "",
        meaning: "",
        example: "",
        topic: "",
        level: "beginner",
      });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Đóng góp thất bại");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-md py-lg md:px-lg">
      <motion.header
        initial={{ y: 8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4 }}
      >
        <span className="inline-flex items-center gap-1.5 rounded-apple-pill bg-primary/10 px-3 py-1 text-caption-strong text-primary">
          <Trophy className="size-3.5" />
          BXH Đại sứ
        </span>
        <h1 className="mt-md text-display-lg tracking-apple">
          Đóng góp một từ vựng
        </h1>
        <p className="mt-1 text-body text-muted-foreground">
          {isAdmin
            ? "Bạn là admin — từ vựng bạn thêm vào sẽ được duyệt ngay."
            : "Mỗi từ sẽ được admin duyệt trước khi xuất hiện. Mỗi lượt duyệt thành công bạn nhận +1 điểm đại sứ."}
        </p>
      </motion.header>

      <form
        onSubmit={onSubmit}
        className="mt-lg space-y-md rounded-apple-lg border border-apple-hairline bg-background p-lg"
      >
        <div className="grid gap-md sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="word">Từ vựng *</Label>
            <Input
              id="word"
              required
              maxLength={120}
              className="h-11"
              value={form.word}
              onChange={(e) => set("word", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phonetic">Phiên âm IPA</Label>
            <Input
              id="phonetic"
              placeholder="/ˈeksəmpl/"
              className="h-11"
              value={form.phonetic}
              onChange={(e) => set("phonetic", e.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-md sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="partOfSpeech">Từ loại</Label>
            <Input
              id="partOfSpeech"
              placeholder="noun / verb / adj..."
              className="h-11"
              value={form.partOfSpeech}
              onChange={(e) => set("partOfSpeech", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="topic">Chủ đề</Label>
            <Input
              id="topic"
              placeholder="Family, Business..."
              className="h-11"
              value={form.topic}
              onChange={(e) => set("topic", e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="meaning">Nghĩa tiếng Việt *</Label>
          <Input
            id="meaning"
            required
            maxLength={400}
            className="h-11"
            value={form.meaning}
            onChange={(e) => set("meaning", e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="example">Câu ví dụ</Label>
          <Textarea
            id="example"
            rows={3}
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
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {lv.label}
              </button>
            ))}
          </div>
        </div>

        <Button
          type="submit"
          className="w-full h-11 rounded-apple-pill text-button-large gap-2"
          disabled={loading}
        >
          {loading ? "Đang gửi..." : "Đóng góp từ này"}
          <Sparkles className="size-4" />
        </Button>
      </form>
    </div>
  );
}
