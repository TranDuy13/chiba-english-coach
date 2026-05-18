import { Injectable, ConflictException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { FindOptionsWhere, Repository } from "typeorm";
import * as bcrypt from "bcrypt";

import { BasePostgresService } from "../../common/base/base-postgres.service";
import { RequestContextService } from "../../common/request-context/request-context.service";
import { AuditLogService } from "../../common/audit/audit-log.service";
import { PostgresFilterBuilder } from "../../common/base/postgres/postgres-filter.builder";
import { UserEntity } from "./entities/user.entity";
import { UserDto } from "./dto/user.dto";
import { ROLES, type Role } from "../../common/constants/role.constant";
import {
  resolveAchievement,
  type AchievementTier,
} from "../../common/constants/achievement.constant";

const BCRYPT_ROUNDS = 10;

export interface PublicUser {
  id: string;
  email: string;
  username: string | null;
  displayName: string;
  role: Role;
  contributionPoints: number;
  avatarUrl: string | null;
  age: number | null;
  address: string | null;
  achievement: AchievementTier;
  arenaRating: number;
  arenaWins: number;
  arenaLosses: number;
  arenaDraws: number;
  created: Date;
}

export type ArenaOutcome = "win" | "loss" | "draw";

@Injectable()
export class UserService extends BasePostgresService<UserEntity, UserDto> {
  constructor(
    @InjectRepository(UserEntity) repo: Repository<UserEntity>,
    requestContext: RequestContextService,
    auditLog: AuditLogService,
  ) {
    super(
      repo,
      requestContext,
      { enabled: true, entityName: "User", excludeFields: ["password"] },
      auditLog,
    );
  }

  protected override buildPageFilter(filter: UserDto) {
    return super
      .buildPageFilter(filter)
      .withSearchFields(["email", "displayName"])
      .withWhere({
        ...(filter.role ? { role: filter.role } : {}),
      } as FindOptionsWhere<UserEntity>);
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return this.ormRepo.findOne({
      where: { email: email.toLowerCase(), isDeleted: false },
    });
  }

  async findByUsername(username: string): Promise<UserEntity | null> {
    return this.ormRepo.findOne({
      where: { username: username.toLowerCase(), isDeleted: false },
    });
  }

  /** Lookup by email-or-username — used for the login handle. */
  async findByLogin(handle: string): Promise<UserEntity | null> {
    const value = handle.toLowerCase().trim();
    if (value.includes("@")) return this.findByEmail(value);
    return this.findByUsername(value);
  }

  async register(input: {
    email: string;
    password: string;
    displayName: string;
    age?: number | null;
    address?: string | null;
  }): Promise<PublicUser> {
    const email = input.email.toLowerCase().trim();
    const existing = await this.findByEmail(email);
    if (existing) throw new ConflictException("Email already registered");

    const hash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const entity = this.ormRepo.create({
      email,
      password: hash,
      displayName: input.displayName.trim(),
      role: ROLES.USER,
      contributionPoints: 0,
      age: input.age ?? null,
      address: input.address?.trim() || null,
      isDeleted: false,
    });
    const saved = await this.ormRepo.save(entity);
    return UserService.toPublic(saved);
  }

  async verifyPassword(user: UserEntity, raw: string): Promise<boolean> {
    return bcrypt.compare(raw, user.password);
  }

  /**
   * Idempotently provision a user with a fixed role.
   * Used by the bootstrap seed to create the default admin account.
   */
  async ensureUser(input: {
    email: string;
    username?: string;
    password: string;
    displayName: string;
    role: Role;
  }): Promise<UserEntity> {
    const email = input.email.toLowerCase().trim();
    const username = input.username?.toLowerCase().trim() || null;

    const byEmail = await this.findByEmail(email);
    if (byEmail) return byEmail;

    const byUsername = username
      ? await this.findByUsername(username)
      : null;
    if (byUsername) return byUsername;

    const hash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const entity = this.ormRepo.create({
      email,
      username,
      password: hash,
      displayName: input.displayName,
      role: input.role,
      contributionPoints: 0,
      isDeleted: false,
    });
    return this.ormRepo.save(entity);
  }

  async incrementContribution(userId: string, delta: number): Promise<void> {
    await this.ormRepo.increment(
      { id: userId, isDeleted: false },
      "contributionPoints",
      delta,
    );
  }

  /** Returns the leaderboard of top contributors. */
  async leaderboard(limit = 20): Promise<PublicUser[]> {
    const builder = new PostgresFilterBuilder<UserEntity>({
      page: 1,
      limit,
      sortBy: "contributionPoints",
      sortOrder: "DESC",
    });
    const qb = builder.buildQueryBuilder(this.ormRepo, "entity");
    const items = await qb.getMany();
    return items.map(UserService.toPublic);
  }

  static toPublic(u: UserEntity): PublicUser {
    return {
      id: u.id,
      email: u.email,
      username: u.username,
      displayName: u.displayName,
      role: u.role,
      contributionPoints: u.contributionPoints,
      avatarUrl: u.avatarUrl,
      age: u.age,
      address: u.address,
      achievement: resolveAchievement(u.contributionPoints ?? 0),
      arenaRating: u.arenaRating ?? 1000,
      arenaWins: u.arenaWins ?? 0,
      arenaLosses: u.arenaLosses ?? 0,
      arenaDraws: u.arenaDraws ?? 0,
      created: u.created,
    };
  }

  /** Atomically apply an arena outcome — used by `ArenaService.finalize`. */
  async applyArenaOutcome(
    userId: string,
    ratingDelta: number,
    outcome: ArenaOutcome,
  ): Promise<void> {
    const entity = await this.ormRepo.findOne({
      where: { id: userId, isDeleted: false },
    });
    if (!entity) return;
    entity.arenaRating = Math.max(
      100,
      (entity.arenaRating ?? 1000) + ratingDelta,
    );
    if (outcome === "win") entity.arenaWins = (entity.arenaWins ?? 0) + 1;
    else if (outcome === "loss") entity.arenaLosses = (entity.arenaLosses ?? 0) + 1;
    else entity.arenaDraws = (entity.arenaDraws ?? 0) + 1;
    await this.ormRepo.save(entity);
  }

  /** Top arena players by rating. */
  async arenaLeaderboard(limit = 20): Promise<PublicUser[]> {
    const rows = await this.ormRepo
      .createQueryBuilder("u")
      .where("u.isDeleted = :d", { d: false })
      .orderBy("u.arenaRating", "DESC")
      .limit(limit)
      .getMany();
    return rows.map(UserService.toPublic);
  }
}
