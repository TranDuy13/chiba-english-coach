export type Role = "user" | "admin";

export interface AchievementTier {
  key: string;
  label: string;
  minPoints: number;
}

export interface PublicUser {
  id: string;
  email: string;
  username: string | null;
  displayName: string;
  role: Role;
  contributionPoints: number;
  avatarUrl: string | null;
  age: number | null;
  address: string | null;
  achievement: AchievementTier;
  arenaRating: number;
  arenaWins: number;
  arenaLosses: number;
  arenaDraws: number;
  created: string;
}

export interface ArenaMatchRow {
  id: string;
  matchId: string;
  playerAId: string;
  playerADisplayName: string;
  playerACorrect: number;
  playerATotalMs: number;
  playerARatingDelta: number;
  playerBId: string;
  playerBDisplayName: string;
  playerBCorrect: number;
  playerBTotalMs: number;
  playerBRatingDelta: number;
  winnerUserId: string | null;
  created: string;
}

export interface HangmanScoreRow {
  id: string;
  userId: string;
  displayName: string;
  word: string;
  won: boolean;
  score: number;
  wrongGuesses: number;
  hintsUsed: number;
  durationMs: number;
  created: string;
}

export interface HangmanLeaderRow {
  userId: string;
  displayName: string;
  games: number;
  totalScore: number;
  bestScore: number;
  wins: number;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export type VocabularyLevel = "beginner" | "intermediate" | "advanced";
export type VocabularyStatus = "pending" | "approved" | "hidden" | "rejected";

export interface Vocabulary {
  id: string;
  word: string;
  phonetic: string | null;
  partOfSpeech: string | null;
  meaning: string;
  example: string | null;
  level: VocabularyLevel;
  topic: string | null;
  status: VocabularyStatus;
  reportCount: number;
  authorId: string | null;
  created: string;
  modified: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface FlashcardDue {
  progress: {
    id: string;
    box: number;
    correctStreak: number;
    totalReviews: number;
    nextReviewAt: string;
    lastReviewedAt: string | null;
    mastered: boolean;
    vocabularyId: string;
  };
  vocabulary: Vocabulary;
}

export interface FlashcardStats {
  total: number;
  mastered: number;
  dueToday: number;
  byBox: Record<number, number>;
}

export interface NotebookItem {
  id: string;
  userId: string;
  vocabularyId: string;
  note: string | null;
  created: string;
  vocabulary: Vocabulary;
}

// ── Reports ────────────────────────────────────────────────────────────────
export type ReportReason =
  | "incorrect"
  | "offensive"
  | "spam"
  | "duplicate"
  | "other";

export type ReportStatus = "open" | "resolved" | "dismissed";

export interface VocabularyReport {
  id: string;
  userId: string;
  vocabularyId: string;
  reason: ReportReason;
  detail: string | null;
  status: ReportStatus;
  created: string;
  user?: PublicUser;
  vocabulary?: Vocabulary;
}

// ── Exams ──────────────────────────────────────────────────────────────────
export type ExamLevel = "beginner" | "intermediate" | "advanced";
export type AttemptStatus = "in_progress" | "submitted" | "expired";
export type ExamFormat = "vocab" | "toeic" | "ielts" | "custom";

export type ExamSectionKind =
  | "listening"
  | "reading"
  | "grammar"
  | "vocabulary"
  | "writing"
  | "speaking";

export type ExamQuestionKind = "mcq" | "essay" | "speaking";

export interface Exam {
  id: string;
  title: string;
  description: string | null;
  level: ExamLevel;
  format: ExamFormat;
  topic: string | null;
  questionCount: number;
  choicesPerQuestion: number;
  durationSec: number;
  isPublished: boolean;
  authorId: string | null;
  created: string;
  modified: string;
}

export interface ExamSection {
  id: string;
  examId: string;
  orderIndex: number;
  kind: ExamSectionKind;
  code: string | null;
  title: string;
  instructions: string | null;
  audioUrl: string | null;
  passage: string | null;
}

export interface ExamQuestion {
  id: string;
  sectionId: string;
  orderIndex: number;
  kind: ExamQuestionKind;
  prompt: string;
  choices: string[];
  correctIndex: number;
  explanation: string | null;
  imageUrl: string | null;
}

export interface ExamSectionSnapshot {
  sectionId: string | null;
  kind: ExamSectionKind;
  code: string | null;
  title: string;
  instructions: string | null;
  audioUrl: string | null;
  passage: string | null;
}

export interface ExamQuestionSnapshot {
  vocabularyId: string | null;
  questionId: string | null;
  sectionIndex: number | null;
  kind: ExamQuestionKind;
  prompt: string;
  phonetic: string | null;
  choices: string[];
  /** -1 while the attempt is in progress (hidden by the server). */
  correctIndex: number;
  explanation: string | null;
  imageUrl: string | null;
}

// ── Arena (Socket.IO 1v1) ──────────────────────────────────────────────────
export interface ArenaQuestionPayload {
  index: number;
  vocabularyId: string;
  prompt: string;
  phonetic: string | null;
  choices: string[];
  questionDurationMs: number;
}

export interface ArenaMatchFoundPayload {
  matchId: string;
  opponent: { userId: string; displayName: string };
  totalQuestions: number;
  matchDurationMs: number;
  questionDurationMs: number;
}

export interface ArenaAnswerBreakdown {
  userId: string;
  displayName: string;
  /** Text of the choice picked, or null if unanswered. */
  choice: string | null;
  correct: boolean;
  /** ms since the question appeared. null if unanswered. */
  responseMs: number | null;
}

export interface ArenaQuestionBreakdown {
  index: number;
  vocabularyId: string;
  prompt: string;
  phonetic: string | null;
  correctAnswer: string;
  answers: ArenaAnswerBreakdown[];
  /** userId of whoever answered correctly fastest. */
  fastestCorrectUserId: string | null;
}

export interface ArenaEndPayload {
  matchId: string;
  scores: {
    userId: string;
    displayName: string;
    correct: number;
    totalTimeMs: number;
  }[];
  winnerUserId: string | null;
  reason: string | null;
  questions: ArenaQuestionBreakdown[];
}

export interface ExamAttempt {
  id: string;
  userId: string;
  examId: string;
  questions: ExamQuestionSnapshot[];
  sections: ExamSectionSnapshot[];
  answers: number[];
  essayAnswers: string[];
  score: number;
  correctCount: number;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  user?: PublicUser;
}
