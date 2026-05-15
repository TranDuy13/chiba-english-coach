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

/** A vocabulary the user has saved into their personal notebook (favorites). */
@Entity({ name: "notebook_items" })
@Unique(["userId", "vocabularyId"])
@Index(["userId"])
export class NotebookItemEntity extends AuditEntity {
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

  /** Optional personal note. */
  @Column({ type: "varchar", length: 400, nullable: true })
  note: string | null;
}
