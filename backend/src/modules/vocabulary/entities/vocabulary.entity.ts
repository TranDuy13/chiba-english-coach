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

export type VocabularyLevel = "beginner" | "intermediate" | "advanced";
export type VocabularyStatus = "pending" | "approved" | "hidden" | "rejected";

@Entity({ name: "vocabularies" })
export class VocabularyEntity extends AuditEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index()
  @Column({ type: "varchar", length: 120 })
  word: string;

  /** IPA / phonetic transcription. */
  @Column({ type: "varchar", length: 120, nullable: true })
  phonetic: string | null;

  /** Part of speech: noun, verb, adj, adv, phrase, idiom. */
  @Column({ type: "varchar", length: 24, nullable: true })
  partOfSpeech: string | null;

  @Column({ type: "varchar", length: 400 })
  meaning: string;

  @Column({ type: "text", nullable: true })
  example: string | null;

  @Column({ type: "varchar", length: 16, default: "beginner" })
  level: VocabularyLevel;

  /** Optional topic tag (Family, Travel, Business, ...). */
  @Index()
  @Column({ type: "varchar", length: 60, nullable: true })
  topic: string | null;

  @Index()
  @Column({ type: "varchar", length: 16, default: "approved" })
  status: VocabularyStatus;

  /** Number of unique reports — once >= 5 the entity flips to "hidden". */
  @Column({ type: "int", default: 0 })
  reportCount: number;

  /** Author. Nullable in case the author is removed later. */
  @ManyToOne(() => UserEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "authorId" })
  author: UserEntity | null;

  @Index()
  @Column({ type: "uuid", nullable: true })
  authorId: string | null;
}
