import { apiPost, apiUpload } from "@/lib/api";
import type {
  ArenaMatchRow,
  Exam,
  ExamAttempt,
  ExamFormat,
  ExamLevel,
  ExamQuestion,
  ExamQuestionKind,
  ExamSection,
  ExamSectionKind,
  FlashcardDue,
  FlashcardStats,
  HangmanLeaderRow,
  HangmanScoreRow,
  NotebookItem,
  PaginatedResult,
  PublicUser,
  ReportReason,
  ReportStatus,
  Vocabulary,
  VocabularyReport,
} from "@/lib/types";

export const userService = {
  me: () => apiPost<PublicUser>("/users/me"),
  leaderboard: (limit = 20) =>
    apiPost<PublicUser[]>("/users/leaderboard", { limit }),
  updateMe: (patch: Partial<PublicUser>) =>
    apiPost<PublicUser>("/users/updateMe", patch),
  adminGetPage: (filter: Record<string, unknown>) =>
    apiPost<PaginatedResult<PublicUser>>("/users/getPage", filter),
};

export const vocabularyService = {
  getPage: (filter: Record<string, unknown>) =>
    apiPost<PaginatedResult<Vocabulary>>("/vocabulary/getPage", filter),
  getById: (id: string) =>
    apiPost<Vocabulary>("/vocabulary/getById/" + id, { id }),
  sample: (limit = 20, opts: { topic?: string; level?: string } = {}) =>
    apiPost<Vocabulary[]>("/vocabulary/sample", { limit, ...opts }),
  create: (input: {
    word: string;
    meaning: string;
    phonetic?: string;
    partOfSpeech?: string;
    example?: string;
    level?: string;
    topic?: string;
  }) => apiPost<Vocabulary>("/vocabulary/create", input),
  update: (id: string, patch: Partial<Vocabulary>) =>
    apiPost<Vocabulary>("/vocabulary/update/" + id, { id, ...patch }),
  delete: (id: string) =>
    apiPost<{ deleted: boolean }>("/vocabulary/delete/" + id, { id }),
  moderate: (id: string, action: "approve" | "reject" | "hide" | "restore") =>
    apiPost<Vocabulary>("/vocabulary/moderate", { id, action }),
  statusCounts: () =>
    apiPost<Record<"all" | "pending" | "approved" | "hidden" | "rejected", number>>(
      "/vocabulary/statusCounts",
    ),
};

export const flashcardService = {
  due: (limit = 20) => apiPost<FlashcardDue[]>("/flashcard/due", { limit }),
  add: (vocabularyIds: string[]) =>
    apiPost<unknown>("/flashcard/add", { vocabularyIds }),
  review: (vocabularyId: string, result: "correct" | "wrong") =>
    apiPost<unknown>("/flashcard/review", { vocabularyId, result }),
  stats: () => apiPost<FlashcardStats>("/flashcard/stats"),
  seed: (sampleSize = 20) =>
    apiPost<{ added: number }>("/flashcard/seed", { sampleSize }),
  timeseries: (days = 30) =>
    apiPost<{ date: string; reviewed: number; mastered: number }[]>(
      "/flashcard/timeseries",
      { days },
    ),
  mastered: (page = 1, limit = 50) =>
    apiPost<PaginatedResult<FlashcardDue>>("/flashcard/mastered", {
      page,
      limit,
    }),
  deck: (
    opts: {
      page?: number;
      limit?: number;
      status?: "due" | "learning" | "mastered";
    } = {},
  ) => apiPost<PaginatedResult<FlashcardDue>>("/flashcard/deck", opts),
  relearn: (vocabularyIds: string[]) =>
    apiPost<{ updated: number }>("/flashcard/relearn", { vocabularyIds }),
  studyVocabs: (vocabularyIds: string[]) =>
    apiPost<FlashcardDue[]>("/flashcard/studyVocabs", { vocabularyIds }),
};

export const notebookService = {
  list: (page = 1, limit = 20) =>
    apiPost<PaginatedResult<NotebookItem>>("/notebook/list", { page, limit }),
  add: (vocabularyId: string, note?: string) =>
    apiPost<NotebookItem>("/notebook/add", { vocabularyId, note }),
  remove: (vocabularyId: string) =>
    apiPost<{ removed: boolean }>("/notebook/remove", { vocabularyId }),
  has: (vocabularyId: string) =>
    apiPost<{ exists: boolean }>("/notebook/has", { vocabularyId }),
};

export const reportService = {
  create: (input: {
    vocabularyId: string;
    reason: ReportReason;
    detail?: string;
  }) =>
    apiPost<{ created: boolean; reportCount: number; hidden: boolean }>(
      "/report/create",
      input,
    ),
  adminList: (filter: { page?: number; limit?: number; status?: ReportStatus }) =>
    apiPost<PaginatedResult<VocabularyReport>>("/report/list", filter),
  adminResolve: (reportId: string, status: ReportStatus) =>
    apiPost<VocabularyReport>("/report/resolve", { reportId, status }),
};

export const arenaService = {
  history: (limit = 20) =>
    apiPost<ArenaMatchRow[]>("/arena/history", { limit }),
  leaderboard: (limit = 20) =>
    apiPost<PublicUser[]>("/arena/leaderboard", { limit }),
};

export const hangmanService = {
  submit: (input: {
    word: string;
    won: boolean;
    wrongGuesses: number;
    hintsUsed: number;
    durationMs?: number;
  }) => apiPost<HangmanScoreRow>("/hangman/submit", input),
  history: (limit = 20) =>
    apiPost<HangmanScoreRow[]>("/hangman/history", { limit }),
  leaderboard: (limit = 20) =>
    apiPost<HangmanLeaderRow[]>("/hangman/leaderboard", { limit }),
};

export const examService = {
  list: (filter: Record<string, unknown>) =>
    apiPost<PaginatedResult<Exam>>("/exam/list", filter),
  getById: (id: string) => apiPost<Exam>("/exam/getById", { id }),

  adminGetPage: (filter: Record<string, unknown>) =>
    apiPost<PaginatedResult<Exam>>("/exam/adminGetPage", filter),
  create: (input: {
    title: string;
    description?: string;
    level?: ExamLevel;
    format?: ExamFormat;
    topic?: string;
    questionCount?: number;
    choicesPerQuestion?: number;
    durationSec?: number;
    isPublished?: boolean;
  }) => apiPost<Exam>("/exam/create", input),
  update: (input: {
    id: string;
    title?: string;
    description?: string;
    level?: ExamLevel;
    format?: ExamFormat;
    topic?: string;
    questionCount?: number;
    choicesPerQuestion?: number;
    durationSec?: number;
    isPublished?: boolean;
  }) => apiPost<Exam>("/exam/update", input),
  delete: (id: string) =>
    apiPost<{ deleted: boolean }>("/exam/delete", { id }),

  start: (examId: string) =>
    apiPost<ExamAttempt>("/exam/startAttempt", { examId }),
  getAttempt: (attemptId: string) =>
    apiPost<ExamAttempt>("/exam/getAttempt", { attemptId }),
  submit: (
    attemptId: string,
    answers: number[],
    essayAnswers?: string[],
  ) =>
    apiPost<ExamAttempt>("/exam/submitAttempt", {
      attemptId,
      answers,
      essayAnswers,
    }),
  myAttempts: (examId?: string) =>
    apiPost<ExamAttempt[]>("/exam/myAttempts", { examId }),
  leaderboard: (examId: string, limit = 20) =>
    apiPost<ExamAttempt[]>("/exam/leaderboard", { examId, limit }),

  // ── Structured exam authoring ─────────────────────────────────────────────
  listSections: (examId: string) =>
    apiPost<{ sections: ExamSection[]; questions: ExamQuestion[] }>(
      "/exam/sections/list",
      { examId },
    ),
  upsertSection: (input: {
    id?: string;
    examId: string;
    kind?: ExamSectionKind;
    code?: string | null;
    title: string;
    instructions?: string | null;
    audioUrl?: string | null;
    passage?: string | null;
    orderIndex?: number;
  }) => apiPost<ExamSection>("/exam/sections/upsert", input),
  deleteSection: (id: string) =>
    apiPost<{ deleted: boolean }>("/exam/sections/delete", { id }),
  applyTemplate: (examId: string, format: ExamFormat) =>
    apiPost<{ sections: ExamSection[] }>("/exam/sections/applyTemplate", {
      examId,
      format,
    }),
  upsertQuestion: (input: {
    id?: string;
    sectionId: string;
    kind?: ExamQuestionKind;
    prompt: string;
    choices?: string[];
    correctIndex?: number;
    explanation?: string | null;
    imageUrl?: string | null;
    orderIndex?: number;
  }) => apiPost<ExamQuestion>("/exam/questions/upsert", input),
  deleteQuestion: (id: string) =>
    apiPost<{ deleted: boolean }>("/exam/questions/delete", { id }),
  uploadAudio: (file: File) =>
    apiUpload<{ id: string; url: string }>("/exam/audio/upload", file),
};
