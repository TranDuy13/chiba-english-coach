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

export type ExamLevel = "beginner" | "intermediate" | "advanced";

/**
 * Exam delivery format.
 *
 * - `vocab` (legacy default): server samples approved vocabularies at attempt
 *   start and builds MCQ questions on the fly. No sections.
 * - `toeic` / `ielts` / `custom`: admin authors **structured** sections +
 *   questions ahead of time. Sections carry their own audio / passage / kind
 *   and are snapshotted into the attempt verbatim.
 */
export type ExamFormat = "vocab" | "toeic" | "ielts" | "custom";

/**
 * A reusable exam template (admin-configured).
 * For `format = vocab`, questions are generated at attempt-start time by
 * sampling approved vocabularies. For TOEIC/IELTS/custom, questions live in
 * `exam_sections` + `exam_questions` and are authored by the admin.
 */
@Entity({ name: "exams" })
export class ExamEntity extends AuditEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index()
  @Column({ type: "varchar", length: 160 })
  title: string;

  @Column({ type: "text", nullable: true })
  description: string | null;

  @Column({ type: "varchar", length: 16, default: "beginner" })
  level: ExamLevel;

  @Column({ type: "varchar", length: 16, default: "vocab" })
  format: ExamFormat;

  /** Optional topic filter for the vocabulary pool. */
  @Column({ type: "varchar", length: 60, nullable: true })
  topic: string | null;

  /** Number of multiple-choice questions in each attempt. */
  @Column({ type: "int", default: 10 })
  questionCount: number;

  /** Number of distractor choices per question (always 1 correct + N distractors). */
  @Column({ type: "int", default: 3 })
  choicesPerQuestion: number;

  /** Time limit in seconds for an attempt. */
  @Column({ type: "int", default: 600 })
  durationSec: number;

  /** Only public exams appear in the learner catalog. */
  @Column({ type: "boolean", default: true })
  isPublished: boolean;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "authorId" })
  author: UserEntity | null;

  @Column({ type: "uuid", nullable: true })
  authorId: string | null;
}
