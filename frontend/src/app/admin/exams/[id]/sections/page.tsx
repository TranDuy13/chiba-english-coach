"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Loader2,
  Music,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { ApiError, resolveAssetUrl } from "@/lib/api";
import { examService } from "@/lib/services";
import type {
  Exam,
  ExamQuestion,
  ExamQuestionKind,
  ExamSection,
  ExamSectionKind,
} from "@/lib/types";

const SECTION_KINDS: { value: ExamSectionKind; label: string }[] = [
  { value: "listening", label: "Listening (nghe)" },
  { value: "reading", label: "Reading (đọc)" },
  { value: "grammar", label: "Grammar (ngữ pháp)" },
  { value: "vocabulary", label: "Vocabulary (từ vựng)" },
  { value: "writing", label: "Writing (viết)" },
  { value: "speaking", label: "Speaking (nói)" },
];

const QUESTION_KINDS: { value: ExamQuestionKind; label: string }[] = [
  { value: "mcq", label: "Trắc nghiệm" },
  { value: "essay", label: "Tự luận (viết)" },
  { value: "speaking", label: "Nói (ghi âm)" },
];

export default function ExamSectionsEditorPage() {
  const params = useParams<{ id: string }>();
  const examId = params?.id;

  const [exam, setExam] = useState<Exam | null>(null);
  const [sections, setSections] = useState<ExamSection[]>([]);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const reload = async () => {
    if (!examId) return;
    try {
      const [e, data] = await Promise.all([
        examService.getById(examId),
        examService.listSections(examId),
      ]);
      setExam(e);
      setSections(data.sections);
      setQuestions(data.questions);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không tải được nội dung",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId]);

  const questionsBySection = useMemo(() => {
    const map = new Map<string, ExamQuestion[]>();
    for (const q of questions) {
      const arr = map.get(q.sectionId) ?? [];
      arr.push(q);
      map.set(q.sectionId, arr);
    }
    return map;
  }, [questions]);

  const addSection = async () => {
    if (!examId) return;
    setBusy(true);
    try {
      await examService.upsertSection({
        examId,
        kind: "reading",
        title: `Phần ${sections.length + 1}`,
      });
      toast.success("Đã thêm phần");
      await reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không thêm được");
    } finally {
      setBusy(false);
    }
  };

  const applyTemplate = async () => {
    if (!examId || !exam) return;
    if (
      !confirm(
        `Áp lại template ${exam.format.toUpperCase()}? Thao tác này THÊM các phần mẫu vào danh sách hiện có (không xoá phần cũ).`,
      )
    )
      return;
    setBusy(true);
    try {
      await examService.applyTemplate(examId, exam.format);
      toast.success("Đã áp template");
      await reload();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không áp được");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <p className="text-body text-muted-foreground">Đang tải nội dung...</p>
    );
  }

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-md">
        <div>
          <Link
            href="/admin/exams"
            className="inline-flex items-center gap-1 text-caption text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            Quản lý bài thi
          </Link>
          <h1 className="mt-1 text-display-lg tracking-apple">
            Soạn nội dung: {exam?.title}
          </h1>
          <p className="mt-1 text-body text-muted-foreground">
            Cấu trúc{" "}
            <span className="font-medium uppercase">{exam?.format}</span> —{" "}
            {sections.length} phần ·{" "}
            {questions.length} câu. Listening dùng audio (upload hoặc URL),
            Writing/Speaking lưu bài cho admin chấm tay.
          </p>
        </div>
        <div className="flex gap-2">
          {exam && exam.format !== "vocab" && (
            <Button
              variant="outline"
              onClick={applyTemplate}
              disabled={busy}
              className="gap-1.5"
            >
              <Sparkles className="size-4" />
              Áp template {exam.format.toUpperCase()}
            </Button>
          )}
          <Button onClick={addSection} disabled={busy} className="gap-1.5">
            <Plus className="size-4" />
            Thêm phần
          </Button>
        </div>
      </header>

      {sections.length === 0 && (
        <div className="mt-lg rounded-apple-lg border border-apple-hairline bg-background p-lg text-center text-body text-muted-foreground">
          Chưa có phần nào. Bấm &quot;Thêm phần&quot; hoặc &quot;Áp
          template&quot; để bắt đầu.
        </div>
      )}

      <div className="mt-lg space-y-lg">
        {sections.map((section, idx) => (
          <SectionCard
            key={section.id}
            index={idx}
            section={section}
            questions={questionsBySection.get(section.id) ?? []}
            onChanged={reload}
          />
        ))}
      </div>
    </>
  );
}

// ── Section card ──────────────────────────────────────────────────────────────

function SectionCard({
  index,
  section,
  questions,
  onChanged,
}: {
  index: number;
  section: ExamSection;
  questions: ExamQuestion[];
  onChanged: () => Promise<void>;
}) {
  const [draft, setDraft] = useState(section);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => setDraft(section), [section]);

  const dirty =
    draft.kind !== section.kind ||
    (draft.code ?? "") !== (section.code ?? "") ||
    draft.title !== section.title ||
    (draft.instructions ?? "") !== (section.instructions ?? "") ||
    (draft.audioUrl ?? "") !== (section.audioUrl ?? "") ||
    (draft.passage ?? "") !== (section.passage ?? "");

  const save = async () => {
    if (!draft.title.trim()) {
      toast.error("Phần cần có tiêu đề");
      return;
    }
    setSaving(true);
    try {
      await examService.upsertSection({
        id: section.id,
        examId: section.examId,
        kind: draft.kind,
        code: draft.code?.trim() || null,
        title: draft.title.trim(),
        instructions: draft.instructions?.trim() || null,
        audioUrl: draft.audioUrl?.trim() || null,
        passage: draft.passage?.trim() || null,
      });
      toast.success("Đã lưu phần");
      await onChanged();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không lưu được");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirm(`Xoá phần "${section.title}" và toàn bộ câu hỏi bên trong?`))
      return;
    try {
      await examService.deleteSection(section.id);
      toast.success("Đã xoá phần");
      await onChanged();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không xoá được");
    }
  };

  const onPickAudio = async (file: File) => {
    setUploading(true);
    try {
      const res = await examService.uploadAudio(file);
      setDraft((d) => ({ ...d, audioUrl: res.url }));
      toast.success("Đã tải audio lên — nhớ bấm Lưu phần");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Tải audio thất bại",
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const showAudio = draft.kind === "listening";
  const showPassage =
    draft.kind === "reading" ||
    draft.kind === "writing" ||
    draft.kind === "grammar";

  return (
    <section className="rounded-apple-lg border border-apple-hairline bg-background">
      <div className="border-b border-apple-hairline p-md">
        <div className="flex flex-wrap items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-fine-print font-medium">
            {index + 1}
          </span>
          <NativeSelect
            value={draft.kind}
            onChange={(e) =>
              setDraft((d) => ({
                ...d,
                kind: e.target.value as ExamSectionKind,
              }))
            }
          >
            {SECTION_KINDS.map((k) => (
              <NativeSelectOption key={k.value} value={k.value}>
                {k.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Input
            value={draft.code ?? ""}
            placeholder="Mã (Part 1...)"
            onChange={(e) =>
              setDraft((d) => ({ ...d, code: e.target.value }))
            }
            className="h-8 w-32"
          />
          <Input
            value={draft.title}
            placeholder="Tiêu đề phần"
            onChange={(e) =>
              setDraft((d) => ({ ...d, title: e.target.value }))
            }
            className="h-8 flex-1 min-w-[180px]"
          />
          <Button
            size="sm"
            onClick={save}
            disabled={saving || !dirty}
            className="gap-1.5"
          >
            {saving ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Save className="size-3.5" />
            )}
            Lưu phần
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={remove}
            aria-label="Xoá phần"
          >
            <Trash2 className="size-3.5 text-destructive" />
          </Button>
        </div>

        <div className="mt-3 space-y-1.5">
          <Label className="text-fine-print">Hướng dẫn</Label>
          <Textarea
            rows={2}
            value={draft.instructions ?? ""}
            placeholder="Hướng dẫn hiển thị phía trên câu hỏi"
            onChange={(e) =>
              setDraft((d) => ({ ...d, instructions: e.target.value }))
            }
          />
        </div>

        {showAudio && (
          <div className="mt-3 space-y-1.5">
            <Label className="text-fine-print">Audio (Listening)</Label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="audio/*"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onPickAudio(f);
                }}
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="gap-1.5"
              >
                {uploading ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Music className="size-3.5" />
                )}
                Tải file audio
              </Button>
              <Input
                value={draft.audioUrl ?? ""}
                placeholder="hoặc dán URL audio (mp3...)"
                onChange={(e) =>
                  setDraft((d) => ({ ...d, audioUrl: e.target.value }))
                }
                className="h-8 flex-1 min-w-[200px]"
              />
            </div>
            {draft.audioUrl && (
              <audio
                controls
                src={resolveAssetUrl(draft.audioUrl)}
                className="mt-2 w-full"
              />
            )}
          </div>
        )}

        {showPassage && (
          <div className="mt-3 space-y-1.5">
            <Label className="text-fine-print">
              {draft.kind === "writing" ? "Đề bài viết" : "Đoạn văn"}
            </Label>
            <Textarea
              rows={6}
              value={draft.passage ?? ""}
              placeholder={
                draft.kind === "writing"
                  ? "Mô tả đề Writing task..."
                  : "Dán đoạn văn đọc hiểu vào đây..."
              }
              onChange={(e) =>
                setDraft((d) => ({ ...d, passage: e.target.value }))
              }
            />
          </div>
        )}
      </div>

      <QuestionList
        section={section}
        questions={questions}
        onChanged={onChanged}
      />
    </section>
  );
}

// ── Question list ─────────────────────────────────────────────────────────────

function QuestionList({
  section,
  questions,
  onChanged,
}: {
  section: ExamSection;
  questions: ExamQuestion[];
  onChanged: () => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);

  const defaultKind: ExamQuestionKind =
    section.kind === "writing"
      ? "essay"
      : section.kind === "speaking"
        ? "speaking"
        : "mcq";

  const addQuestion = async () => {
    setAdding(true);
    try {
      await examService.upsertQuestion({
        sectionId: section.id,
        kind: defaultKind,
        prompt: "Câu hỏi mới",
        choices: defaultKind === "mcq" ? ["", ""] : [],
        correctIndex: defaultKind === "mcq" ? 0 : -1,
      });
      await onChanged();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thêm câu được",
      );
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="p-md">
      <div className="flex items-center justify-between">
        <p className="text-caption text-muted-foreground">
          {questions.length} câu hỏi
        </p>
        <Button
          size="sm"
          variant="outline"
          onClick={addQuestion}
          disabled={adding}
          className="gap-1.5"
        >
          {adding ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Plus className="size-3.5" />
          )}
          Thêm câu
        </Button>
      </div>

      <div className="mt-3 space-y-3">
        {questions.map((q, i) => (
          <QuestionCard
            key={q.id}
            index={i}
            question={q}
            onChanged={onChanged}
          />
        ))}
      </div>
    </div>
  );
}

// ── Question card ─────────────────────────────────────────────────────────────

function QuestionCard({
  index,
  question,
  onChanged,
}: {
  index: number;
  question: ExamQuestion;
  onChanged: () => Promise<void>;
}) {
  const [draft, setDraft] = useState(question);
  const [saving, setSaving] = useState(false);

  useEffect(() => setDraft(question), [question]);

  const isMcq = draft.kind === "mcq";

  const save = async () => {
    if (!draft.prompt.trim()) {
      toast.error("Câu hỏi cần có nội dung");
      return;
    }
    if (isMcq) {
      const filled = draft.choices.filter((c) => c.trim());
      if (filled.length < 2) {
        toast.error("Câu trắc nghiệm cần ít nhất 2 đáp án");
        return;
      }
      if (draft.correctIndex < 0 || draft.correctIndex >= draft.choices.length) {
        toast.error("Chọn đáp án đúng");
        return;
      }
    }
    setSaving(true);
    try {
      await examService.upsertQuestion({
        id: question.id,
        sectionId: question.sectionId,
        kind: draft.kind,
        prompt: draft.prompt.trim(),
        choices: isMcq ? draft.choices.map((c) => c.trim()) : [],
        correctIndex: isMcq ? draft.correctIndex : -1,
        explanation: draft.explanation?.trim() || null,
        imageUrl: draft.imageUrl?.trim() || null,
      });
      toast.success("Đã lưu câu");
      await onChanged();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không lưu được");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirm("Xoá câu hỏi này?")) return;
    try {
      await examService.deleteQuestion(question.id);
      toast.success("Đã xoá câu");
      await onChanged();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Không xoá được");
    }
  };

  const setChoice = (i: number, val: string) =>
    setDraft((d) => {
      const choices = [...d.choices];
      choices[i] = val;
      return { ...d, choices };
    });

  const addChoice = () =>
    setDraft((d) => ({ ...d, choices: [...d.choices, ""] }));

  const removeChoice = (i: number) =>
    setDraft((d) => {
      const choices = d.choices.filter((_, j) => j !== i);
      let correctIndex = d.correctIndex;
      if (i === correctIndex) correctIndex = 0;
      else if (i < correctIndex) correctIndex -= 1;
      return { ...d, choices, correctIndex };
    });

  return (
    <div className="rounded-apple-md border border-apple-hairline bg-secondary/40 p-md">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-fine-print font-medium text-muted-foreground">
          Câu {index + 1}
        </span>
        <NativeSelect
          size="sm"
          value={draft.kind}
          onChange={(e) =>
            setDraft((d) => ({
              ...d,
              kind: e.target.value as ExamQuestionKind,
            }))
          }
        >
          {QUESTION_KINDS.map((k) => (
            <NativeSelectOption key={k.value} value={k.value}>
              {k.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <div className="ml-auto flex gap-1.5">
          <Button
            size="sm"
            onClick={save}
            disabled={saving}
            className="gap-1.5"
          >
            {saving ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Save className="size-3.5" />
            )}
            Lưu
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            onClick={remove}
            aria-label="Xoá câu"
          >
            <Trash2 className="size-3.5 text-destructive" />
          </Button>
        </div>
      </div>

      <Textarea
        rows={2}
        value={draft.prompt}
        placeholder="Nội dung câu hỏi"
        onChange={(e) =>
          setDraft((d) => ({ ...d, prompt: e.target.value }))
        }
        className="mt-2"
      />

      <Input
        value={draft.imageUrl ?? ""}
        placeholder="URL hình ảnh (tuỳ chọn, ví dụ TOEIC Part 1)"
        onChange={(e) =>
          setDraft((d) => ({ ...d, imageUrl: e.target.value }))
        }
        className="mt-2 h-8"
      />

      {isMcq && (
        <div className="mt-3 space-y-2">
          <Label className="text-fine-print">
            Đáp án (chấm tròn = đáp án đúng)
          </Label>
          {draft.choices.map((c, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="radio"
                name={`correct-${question.id}`}
                checked={draft.correctIndex === i}
                onChange={() =>
                  setDraft((d) => ({ ...d, correctIndex: i }))
                }
                className="size-4 accent-primary"
              />
              <span className="w-5 text-fine-print text-muted-foreground">
                {String.fromCharCode(65 + i)}
              </span>
              <Input
                value={c}
                onChange={(e) => setChoice(i, e.target.value)}
                className="h-8 flex-1"
              />
              {draft.choices.length > 2 && (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => removeChoice(i)}
                  aria-label="Xoá đáp án"
                >
                  <Trash2 className="size-3.5 text-muted-foreground" />
                </Button>
              )}
            </div>
          ))}
          {draft.choices.length < 6 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={addChoice}
              className="gap-1.5"
            >
              <Plus className="size-3.5" />
              Thêm đáp án
            </Button>
          )}
        </div>
      )}

      {!isMcq && (
        <p className="mt-2 text-fine-print text-muted-foreground">
          {draft.kind === "essay"
            ? "Học viên nhập bài viết. Không tự chấm — admin xem ở danh sách lượt thi."
            : "Học viên ghi âm / nhập ghi chú. Không tự chấm."}
        </p>
      )}

      <div className="mt-3 space-y-1.5">
        <Label className="text-fine-print">Giải thích (hiện sau khi nộp)</Label>
        <Textarea
          rows={2}
          value={draft.explanation ?? ""}
          onChange={(e) =>
            setDraft((d) => ({ ...d, explanation: e.target.value }))
          }
        />
      </div>
    </div>
  );
}
