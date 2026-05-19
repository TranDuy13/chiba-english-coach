import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { AuditEntity } from "../../../common/entities/audit.entity";
import { UserEntity } from "../../user/entities/user.entity";
import { ExamEntity } from "./exam.entity";

/** Snapshot of one section in a structured attempt. */
export interface ExamSectionSnapshot {
  /** Original ExamSection id (for traceability when admin manually grades). */
  sectionId: string | null;
  kind:
    | "listening"
    | "reading"
    | "grammar"
    | "vocabulary"
    | "writing"
    | "speaking";
  code: string | null;
  title: string;
  instructions: string | null;
  audioUrl: string | null;
  passage: string | null;
}

/**
 * Snapshot of one question delivered in an attempt.
 *
 * Legacy vocab-style attempts populate `vocabularyId / phonetic` and leave
 * `section / kind / explanation / imageUrl` null. Structured (TOEIC/IELTS/
 * custom) attempts populate `section / questionId / kind / explanation /
 * imageUrl` and leave `vocabularyId / phonetic` null.
 *
 * `kind = "essay" | "speaking"` are not auto-graded — `correctIndex` stays -1
 * and answers stay in `essayAnswers` (parallel to `answers`).
 */
export interface ExamQuestionSnapshot {
  vocabularyId: string | null;
  questionId: string | null;
  /** Index into `ExamAttemptEntity.sections`, or null for vocab attempts. */
  sectionIndex: number | null;
  kind: "mcq" | "essay" | "speaking";
  prompt: string;
  phonetic: string | null;
  choices: string[];
  correctIndex: number;
  explanation: string | null;
  imageUrl: string | null;
}

export type AttemptStatus = "in_progress" | "submitted" | "expired";

@Entity({ name: "exam_attempts" })
@Index(["userId", "examId"])
@Index(["examId", "score"])
export class ExamAttemptEntity extends AuditEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: UserEntity;

  @Column({ type: "uuid" })
  userId: string;

  @ManyToOne(() => ExamEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "examId" })
  exam: ExamEntity;

  @Column({ type: "uuid" })
  examId: string;

  @Column({ type: "jsonb" })
  questions: ExamQuestionSnapshot[];

  /** Sections referenced by `questions[i].sectionIndex`. Empty for legacy vocab attempts. */
  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  sections: ExamSectionSnapshot[];

  /** Learner-selected indices, parallel to `questions`. -1 if unanswered. */
  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  answers: number[];

  /**
   * Free-text answers (essay) or recording URLs (speaking), parallel to
   * `questions`. Empty string for non-applicable questions.
   */
  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  essayAnswers: string[];

  @Column({ type: "int", default: 0 })
  score: number;

  @Column({ type: "int", default: 0 })
  correctCount: number;

  @Column({ type: "varchar", length: 16, default: "in_progress" })
  status: AttemptStatus;

  @Column({ type: "timestamptz" })
  startedAt: Date;

  @Column({ type: "timestamptz" })
  expiresAt: Date;

  @Column({ type: "timestamptz", nullable: true })
  submittedAt: Date | null;
}
