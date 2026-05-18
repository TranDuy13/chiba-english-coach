import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { UserService } from "../user/user.service";
import { UserEntity } from "../user/entities/user.entity";
import { HangmanScoreEntity } from "./entities/hangman-score.entity";
import type { SubmitHangmanDto } from "./dto/hangman.dto";

/** Wrong guesses allowed before the gallows is complete. */
export const HANGMAN_MAX_WRONG = 6;

/** One player's aggregate standing on the Hangman leaderboard. */
export interface HangmanLeaderRow {
  userId: string;
  displayName: string;
  games: number;
  totalScore: number;
  bestScore: number;
  wins: number;
}

@Injectable()
export class HangmanService {
  private readonly logger = new Logger(HangmanService.name);

  constructor(
    @InjectRepository(HangmanScoreEntity)
    private readonly repo: Repository<HangmanScoreEntity>,
    private readonly userService: UserService,
  ) {}

  /**
   * Points for a finished game. Computed here (never trusted from the client):
   * a loss is always 0; a win rewards longer words, surviving lives, and
   * penalises each hint used.
   */
  static computeScore(input: {
    word: string;
    won: boolean;
    wrongGuesses: number;
    hintsUsed: number;
  }): number {
    if (!input.won) return 0;
    const letters = input.word.replace(/[^a-zA-Z]/g, "").length;
    const livesLeft = Math.max(0, HANGMAN_MAX_WRONG - input.wrongGuesses);
    const raw =
      50 + letters * 5 + livesLeft * 10 - Math.min(3, input.hintsUsed) * 10;
    return Math.max(0, raw);
  }

  async submit(
    userId: string,
    dto: SubmitHangmanDto,
  ): Promise<HangmanScoreEntity> {
    let displayName = "Người chơi";
    try {
      const u: UserEntity = await this.userService.getById(userId);
      displayName = u.displayName || displayName;
    } catch {
      // Fall back to the default — a missing profile must not block the save.
    }

    const score = HangmanService.computeScore(dto);
    const entity = this.repo.create({
      userId,
      displayName,
      word: dto.word.slice(0, 80),
      won: dto.won,
      score,
      wrongGuesses: dto.wrongGuesses,
      hintsUsed: dto.hintsUsed,
      durationMs: dto.durationMs ?? 0,
      isDeleted: false,
    });
    return this.repo.save(entity);
  }

  async history(userId: string, limit = 20): Promise<HangmanScoreEntity[]> {
    return this.repo
      .createQueryBuilder("h")
      .where("h.isDeleted = :d", { d: false })
      .andWhere("h.userId = :u", { u: userId })
      .orderBy("h.created", "DESC")
      .limit(limit)
      .getMany();
  }

  /** Top players by accumulated score (ties broken by best single game). */
  async leaderboard(limit = 20): Promise<HangmanLeaderRow[]> {
    const rows = await this.repo
      .createQueryBuilder("h")
      .leftJoin(UserEntity, "u", "u.id = h.userId")
      .select("h.userId", "userId")
      .addSelect("COALESCE(u.displayName, MAX(h.displayName))", "displayName")
      .addSelect("COUNT(*)", "games")
      .addSelect("COALESCE(SUM(h.score), 0)", "totalScore")
      .addSelect("COALESCE(MAX(h.score), 0)", "bestScore")
      .addSelect("SUM(CASE WHEN h.won THEN 1 ELSE 0 END)", "wins")
      .where("h.isDeleted = :d", { d: false })
      .groupBy("h.userId")
      .addGroupBy("u.displayName")
      .orderBy('"totalScore"', "DESC")
      .addOrderBy('"bestScore"', "DESC")
      .limit(limit)
      .getRawMany<{
        userId: string;
        displayName: string;
        games: string;
        totalScore: string;
        bestScore: string;
        wins: string;
      }>();

    return rows.map((r) => ({
      userId: r.userId,
      displayName: r.displayName,
      games: Number(r.games),
      totalScore: Number(r.totalScore),
      bestScore: Number(r.bestScore),
      wins: Number(r.wins),
    }));
  }
}
