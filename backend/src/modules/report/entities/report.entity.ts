import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from "typeorm";
import { AuditEntity } from "../../../common/entities/audit.entity";
import { UserEntity } from "../../user/entities/user.entity";
import { VocabularyEntity } from "../../vocabulary/entities/vocabulary.entity";

export type ReportReason =
  | "incorrect"
  | "offensive"
  | "spam"
  | "duplicate"
  | "other";

export type ReportStatus = "open" | "resolved" | "dismissed";

/** A single user's report against a vocabulary entry. */
@Entity({ name: "vocabulary_reports" })
@Unique(["userId", "vocabularyId"])
@Index(["vocabularyId"])
export class VocabularyReportEntity extends AuditEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user: UserEntity;

  @Column({ type: "uuid" })
  userId: string;

  @ManyToOne(() => VocabularyEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "vocabularyId" })
  vocabulary: VocabularyEntity;

  @Column({ type: "uuid" })
  vocabularyId: string;

  @Column({ type: "varchar", length: 24, default: "other" })
  reason: ReportReason;

  @Column({ type: "varchar", length: 400, nullable: true })
  detail: string | null;

  @Column({ type: "varchar", length: 16, default: "open" })
  status: ReportStatus;
}
