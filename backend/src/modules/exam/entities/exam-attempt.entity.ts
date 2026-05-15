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

/** Snapshot of one question delivered in an attempt. */
export interface ExamQuestionSnapshot {
  vocabularyId: string;
  prompt: string;            // English word shown to the learner
  phonetic: string | null;
  choices: string[];         // Vietnamese meanings (correct + distractors), shuffled
  correctIndex: number;      // Index of the correct choice in `choices`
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

  /** Learner-selected indices, parallel to `questions`. -1 if unanswered. */
  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  answers: number[];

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
