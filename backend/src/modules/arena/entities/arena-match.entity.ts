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

/** Persisted summary of a finished 1v1 arena match — one row per match. */
@Entity({ name: "arena_matches" })
@Index(["playerAId"])
@Index(["playerBId"])
@Index(["created"])
export class ArenaMatchEntity extends AuditEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  /** Server-generated match identifier (matches the in-memory `matchId`). */
  @Index({ unique: true })
  @Column({ type: "uuid" })
  matchId: string;

  @ManyToOne(() => UserEntity, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "playerAId" })
  playerA: UserEntity | null;

  @Column({ type: "uuid" })
  playerAId: string;

  @Column({ type: "varchar", length: 80 })
  playerADisplayName: string;

  @Column({ type: "int", default: 0 })
  playerACorrect: number;

  @Column({ type: "int", default: 0 })
  playerATotalMs: number;

  @Column({ type: "int", default: 0 })
  playerARatingDelta: number;

  @ManyToOne(() => UserEntity, { onDelete: "SET NULL", nullable: true })
  @JoinColumn({ name: "playerBId" })
  playerB: UserEntity | null;

  @Column({ type: "uuid" })
  playerBId: string;

  @Column({ type: "varchar", length: 80 })
  playerBDisplayName: string;

  @Column({ type: "int", default: 0 })
  playerBCorrect: number;

  @Column({ type: "int", default: 0 })
  playerBTotalMs: number;

  @Column({ type: "int", default: 0 })
  playerBRatingDelta: number;

  /** `null` = draw. */
  @Column({ type: "uuid", nullable: true })
  winnerUserId: string | null;

  /** Reason hint shown in the result toast (e.g. "Đối thủ thoát"). */
  @Column({ type: "varchar", length: 200, nullable: true })
  reason: string | null;
}
