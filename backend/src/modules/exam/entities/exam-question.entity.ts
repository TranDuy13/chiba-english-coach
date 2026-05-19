import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { AuditEntity } from "../../../common/entities/audit.entity";
import { ExamSectionEntity } from "./exam-section.entity";

/**
 * Question type. Drives both the editor and the take-UI:
 *  - `mcq`: classic single-correct multiple-choice (`choices` + `correctIndex`).
 *  - `essay`: free-form writing (no auto-grade — score stays 0 until admin
 *    manually reviews from the attempt list).
 *  - `speaking`: voice recording (also manual review).
 */
export type ExamQuestionKind = "mcq" | "essay" | "speaking";

@Entity({ name: "exam_questions" })
@Index(["sectionId", "orderIndex"])
export class ExamQuestionEntity extends AuditEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @ManyToOne(() => ExamSectionEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "sectionId" })
  section: ExamSectionEntity;

  @Column({ type: "uuid" })
  sectionId: string;

  @Column({ type: "int", default: 0 })
  orderIndex: number;

  @Column({ type: "varchar", length: 16, default: "mcq" })
  kind: ExamQuestionKind;

  @Column({ type: "text" })
  prompt: string;

  /** MCQ choices in display order. Empty for essay/speaking. */
  @Column({ type: "jsonb", default: () => "'[]'::jsonb" })
  choices: string[];

  /** 0-based correct answer index. -1 for non-MCQ. */
  @Column({ type: "int", default: -1 })
  correctIndex: number;

  /** Optional rationale shown in the review screen after submit. */
  @Column({ type: "text", nullable: true })
  explanation: string | null;

  /** Optional image URL displayed with the question (e.g. TOEIC Part 1). */
  @Column({ type: "text", nullable: true })
  imageUrl: string | null;
}
