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

/**
 * One row per finished Hangman game.
 *
 * Single-player, so (unlike Arena) there is no ELO — the leaderboard is a
 * simple aggregate (SUM(score)) grouped by player. `score` is computed
 * server-side in `HangmanService` so the client can't inflate it.
 */
@Entity({ name: "hangman_scores" })
@Index(["userId"])
@Index(["created"])
export class HangmanScoreEntity extends AuditEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @ManyToOne(() => UserEntity, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "userId" })
  user: UserEntity | null;

  @Column({ type: "uuid" })
  userId: string;

  @Column({ type: "varchar", length: 80 })
  displayName: string;

  /** The word the player had to guess (original casing). */
  @Column({ type: "varchar", length: 80 })
  word: string;

  @Column({ type: "boolean", default: false })
  won: boolean;

  /** Server-computed points (>= 0). */
  @Column({ type: "int", default: 0 })
  score: number;

  @Column({ type: "int", default: 0 })
  wrongGuesses: number;

  @Column({ type: "int", default: 0 })
  hintsUsed: number;

  @Column({ type: "int", default: 0 })
  durationMs: number;
}
