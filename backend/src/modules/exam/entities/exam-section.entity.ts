import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";
import { AuditEntity } from "../../../common/entities/audit.entity";
import { ExamEntity } from "./exam.entity";

/**
 * What kind of skill the section tests. Used by the take-UI to pick the right
 * widget (audio player for `listening`, passage panel for `reading`,
 * textarea for `writing`, voice recorder for `speaking`, plain MCQ otherwise).
 */
export type ExamSectionKind =
  | "listening"
  | "reading"
  | "grammar"
  | "vocabulary"
  | "writing"
  | "speaking";

@Entity({ name: "exam_sections" })
@Index(["examId", "orderIndex"])
export class ExamSectionEntity extends AuditEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @ManyToOne(() => ExamEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "examId" })
  exam: ExamEntity;

  @Column({ type: "uuid" })
  examId: string;

  /** Position within the exam (0-based). Sections are rendered in this order. */
  @Column({ type: "int", default: 0 })
  orderIndex: number;

  @Column({ type: "varchar", length: 16, default: "reading" })
  kind: ExamSectionKind;

  /** Optional short tag like "Part 1" / "Section A" — surfaced in headings. */
  @Column({ type: "varchar", length: 32, nullable: true })
  code: string | null;

  @Column({ type: "varchar", length: 200 })
  title: string;

  /** Markdown-ish instructions shown above the question list. */
  @Column({ type: "text", nullable: true })
  instructions: string | null;

  /**
   * Public URL to an audio asset. Either an external URL or
   * `/api/v1/exam/audio/<gridFsId>` for files uploaded to our GridFS bucket.
   */
  @Column({ type: "text", nullable: true })
  audioUrl: string | null;

  /** Reading passage / writing-task prompt body. */
  @Column({ type: "text", nullable: true })
  passage: string | null;
}
