import {
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from "typeorm";
import { AuditEntity } from "../../../common/entities/audit.entity";
import { ROLES, type Role } from "../../../common/constants/role.constant";

@Entity({ name: "users" })
export class UserEntity extends AuditEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index({ unique: true })
  @Column({ type: "varchar", length: 160 })
  email: string;

  /** Optional handle for username login (e.g. "chibadev"). */
  @Index({ unique: true })
  @Column({ type: "varchar", length: 80, nullable: true })
  username: string | null;

  @Column({ type: "varchar", length: 80 })
  displayName: string;

  /** Bcrypt hash. Never returned in API responses (stripped by service). */
  @Column({ type: "varchar", length: 200 })
  password: string;

  @Column({
    type: "varchar",
    length: 16,
    default: ROLES.USER,
  })
  role: Role;

  /** Total contribution points (vocabulary approvals, etc.). */
  @Column({ type: "int", default: 0 })
  contributionPoints: number;

  /** Optional avatar URL. */
  @Column({ type: "varchar", length: 400, nullable: true })
  avatarUrl: string | null;

  /** Tuổi — optional, set at registration. */
  @Column({ type: "int", nullable: true })
  age: number | null;

  /** Địa chỉ — optional free-text address. */
  @Column({ type: "varchar", length: 250, nullable: true })
  address: string | null;

  /** Arena ELO rating — seed at 1000, K-factor 24. */
  @Index()
  @Column({ type: "int", default: 1000 })
  arenaRating: number;

  @Column({ type: "int", default: 0 })
  arenaWins: number;

  @Column({ type: "int", default: 0 })
  arenaLosses: number;

  @Column({ type: "int", default: 0 })
  arenaDraws: number;
}
