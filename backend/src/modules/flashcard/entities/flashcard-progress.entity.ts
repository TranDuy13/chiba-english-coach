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

/**
 * Leitner box state per (user, vocabulary).
 * Box 1 = hardest (review every day), Box 5 = mastered (review every 30 days).
 */
@Entity({ name: "flashcard_progress" })
@Unique(["userId", "vocabularyId"])
@Index(["userId", "nextReviewAt"])
export class FlashcardProgressEntity extends AuditEntity {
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

  /** Leitner box (1..5). Higher = longer interval. */
  @Column({ type: "int", default: 1 })
  box: number;

  /** Consecutive correct answers — needs 3 in a row to be considered mastered. */
  @Column({ type: "int", default: 0 })
  correctStreak: number;

  /** Total reviews. */
  @Column({ type: "int", default: 0 })
  totalReviews: number;

  /** When this card becomes due again. */
  @Column({ type: "timestamptz" })
  nextReviewAt: Date;

  @Column({ type: "timestamptz", nullable: true })
  lastReviewedAt: Date | null;

  /** True once box >= 5 AND correctStreak >= 3. */
  @Column({ type: "boolean", default: false })
  mastered: boolean;
}
