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
 * A reusable exam template (admin-configured).
 * Questions are generated at attempt-start time by sampling approved
 * vocabularies — config drives the size, level, and time limit.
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
