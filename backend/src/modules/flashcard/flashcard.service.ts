import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { FlashcardProgressEntity } from "./entities/flashcard-progress.entity";
import { VocabularyService } from "../vocabulary/vocabulary.service";
import type { VocabularyEntity } from "../vocabulary/entities/vocabulary.entity";

/**
 * Box → days-until-next-review map.
 * Mirrors a classic Leitner schedule: 1, 2, 4, 7, 15, 30 days.
 */
const LEITNER_INTERVAL_DAYS: Record<number, number> = {
  1: 1,
  2: 2,
  3: 4,
  4: 7,
  5: 15,
};
const MAX_BOX = 5;
const MASTERY_STREAK = 3;

export type FlashcardReviewResult = "correct" | "wrong";

export interface FlashcardDue {
  progress: FlashcardProgressEntity;
  vocabulary: VocabularyEntity;
}

@Injectable()
export class FlashcardService {
  constructor(
    @InjectRepository(FlashcardProgressEntity)
    private readonly progressRepo: Repository<FlashcardProgressEntity>,
    private readonly vocabularyService: VocabularyService,
  ) {}

  /** Cards due now for `userId`. Optionally bound by `limit`. */
  async getDue(userId: string, limit = 20): Promise<FlashcardDue[]> {
    const items = await this.progressRepo
      .createQueryBuilder("p")
      .leftJoinAndSelect("p.vocabulary", "v")
      .where("p.userId = :userId", { userId })
      .andWhere("p.isDeleted = :d", { d: false })
      .andWhere("v.isDeleted = :d2", { d2: false })
      .andWhere("v.status = :s", { s: "approved" })
      .andWhere("p.nextReviewAt <= :now", { now: new Date() })
      .orderBy("p.nextReviewAt", "ASC")
      .limit(limit)
      .getMany();

    return items.map((p) => ({ progress: p, vocabulary: p.vocabulary }));
  }

  /** Add new vocabularies to the learner deck (start at box 1, due now). */
  async addToDeck(
    userId: string,
    vocabularyIds: string[],
  ): Promise<FlashcardProgressEntity[]> {
    if (vocabularyIds.length === 0) return [];
    const existing = await this.progressRepo
      .createQueryBuilder("p")
      .where("p.userId = :userId", { userId })
      .andWhere("p.vocabularyId IN (:...ids)", { ids: vocabularyIds })
      .getMany();

    const existingSet = new Set(existing.map((p) => p.vocabularyId));
    const toCreate = vocabularyIds.filter((id) => !existingSet.has(id));
    if (toCreate.length === 0) return existing;

    const now = new Date();
    const rows = toCreate.map((vocabularyId) =>
      this.progressRepo.create({
        userId,
        vocabularyId,
        box: 1,
        correctStreak: 0,
        totalReviews: 0,
        nextReviewAt: now,
        lastReviewedAt: null,
        mastered: false,
        isDeleted: false,
      }),
    );
    const saved = await this.progressRepo.save(rows);
    return [...existing, ...saved];
  }

  /** Record a Leitner review outcome and reschedule the card. */
  async review(
    userId: string,
    vocabularyId: string,
    result: FlashcardReviewResult,
  ): Promise<FlashcardProgressEntity> {
    let progress = await this.progressRepo.findOne({
      where: { userId, vocabularyId, isDeleted: false },
    });

    if (!progress) {
      progress = this.progressRepo.create({
        userId,
        vocabularyId,
        box: 1,
        correctStreak: 0,
        totalReviews: 0,
        nextReviewAt: new Date(),
        mastered: false,
        isDeleted: false,
      });
    }

    if (result === "correct") {
      progress.box = Math.min(progress.box + 1, MAX_BOX);
      progress.correctStreak += 1;
    } else {
      progress.box = 1;
      progress.correctStreak = 0;
    }

    progress.totalReviews += 1;
    progress.lastReviewedAt = new Date();
    progress.nextReviewAt = this.nextReviewAt(progress.box);
    progress.mastered =
      progress.box >= MAX_BOX && progress.correctStreak >= MASTERY_STREAK;

    return this.progressRepo.save(progress);
  }

  /** Per-user learning analytics — for charts. */
  async stats(userId: string): Promise<{
    total: number;
    mastered: number;
    dueToday: number;
    byBox: Record<number, number>;
  }> {
    const rows = await this.progressRepo
      .createQueryBuilder("p")
      .where("p.userId = :userId", { userId })
      .andWhere("p.isDeleted = :d", { d: false })
      .getMany();

    const total = rows.length;
    const mastered = rows.filter((r) => r.mastered).length;
    const now = new Date();
    const dueToday = rows.filter((r) => r.nextReviewAt <= now).length;
    const byBox: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const r of rows) {
      byBox[r.box] = (byBox[r.box] ?? 0) + 1;
    }
    return { total, mastered, dueToday, byBox };
  }

  /**
   * Per-day reviews timeseries — last `days` calendar days.
   * Used by the Learning Analytics chart.
   *
   * Returns one bucket per day even if there were no reviews,
   * so the chart has a continuous x-axis.
   */
  async timeseries(
    userId: string,
    days = 30,
  ): Promise<{ date: string; reviewed: number; mastered: number }[]> {
    const since = new Date();
    since.setDate(since.getDate() - (days - 1));
    since.setHours(0, 0, 0, 0);

    type Row = { day: string; reviewed: string; mastered: string };
    const rows = (await this.progressRepo
      .createQueryBuilder("p")
      .select("to_char(p.lastReviewedAt, 'YYYY-MM-DD')", "day")
      .addSelect("COUNT(*)", "reviewed")
      .addSelect(
        "SUM(CASE WHEN p.mastered = true THEN 1 ELSE 0 END)",
        "mastered",
      )
      .where("p.userId = :userId", { userId })
      .andWhere("p.isDeleted = :d", { d: false })
      .andWhere("p.lastReviewedAt >= :since", { since })
      .groupBy("day")
      .getRawMany()) as Row[];

    const byDay = new Map<string, { reviewed: number; mastered: number }>();
    for (const r of rows) {
      byDay.set(r.day, {
        reviewed: Number(r.reviewed ?? 0),
        mastered: Number(r.mastered ?? 0),
      });
    }

    const result: { date: string; reviewed: number; mastered: number }[] = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(since);
      d.setDate(since.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      const found = byDay.get(key) ?? { reviewed: 0, mastered: 0 };
      result.push({ date: key, ...found });
    }
    return result;
  }

  /**
   * Paginated list of **every** card in the learner's deck — used by the
   * "Toàn deck" tab so people can find words they previously added.
   *
   * Optional `status` filter narrows the result to one of:
   *   `due`        — `nextReviewAt <= now` and not mastered
   *   `learning`   — not yet mastered (any due time)
   *   `mastered`   — `mastered = true`
   */
  async allInDeck(
    userId: string,
    opts: {
      page?: number;
      limit?: number;
      status?: "due" | "learning" | "mastered";
    } = {},
  ): Promise<{
    items: FlashcardDue[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = opts.page ?? 1;
    const limit = opts.limit ?? 50;
    const qb = this.progressRepo
      .createQueryBuilder("p")
      .leftJoinAndSelect("p.vocabulary", "v", "v.isDeleted = :d2", { d2: false })
      .where("p.userId = :userId", { userId })
      .andWhere("p.isDeleted = :d", { d: false })
      .orderBy("p.mastered", "ASC")
      .addOrderBy("p.nextReviewAt", "ASC")
      .skip((page - 1) * limit)
      .take(limit);

    if (opts.status === "due") {
      qb.andWhere("p.mastered = :m", { m: false }).andWhere(
        "p.nextReviewAt <= :now",
        { now: new Date() },
      );
    } else if (opts.status === "learning") {
      qb.andWhere("p.mastered = :m", { m: false });
    } else if (opts.status === "mastered") {
      qb.andWhere("p.mastered = :m", { m: true });
    }

    const [rows, total] = await qb.getManyAndCount();
    return {
      items: rows.map((p) => ({ progress: p, vocabulary: p.vocabulary })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Paginated list of mastered cards (`mastered = true`) for the user.
   * Joins vocabulary so the FE can render the word + meaning directly.
   */
  async mastered(
    userId: string,
    page = 1,
    limit = 50,
  ): Promise<{
    items: FlashcardDue[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const qb = this.progressRepo
      .createQueryBuilder("p")
      .leftJoinAndSelect("p.vocabulary", "v", "v.isDeleted = :d2", { d2: false })
      .where("p.userId = :userId", { userId })
      .andWhere("p.isDeleted = :d", { d: false })
      .andWhere("p.mastered = :m", { m: true })
      .orderBy("p.modified", "DESC")
      .skip((page - 1) * limit)
      .take(limit);

    const [rows, total] = await qb.getManyAndCount();
    return {
      items: rows.map((p) => ({ progress: p, vocabulary: p.vocabulary })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Reset selected cards back to "needs practice":
   * box=1, correctStreak=0, mastered=false, nextReviewAt=now.
   *
   * Returns the number of progress rows updated.
   */
  async relearn(userId: string, vocabularyIds: string[]): Promise<number> {
    if (vocabularyIds.length === 0) return 0;
    const result = await this.progressRepo
      .createQueryBuilder()
      .update(FlashcardProgressEntity)
      .set({
        box: 1,
        correctStreak: 0,
        mastered: false,
        nextReviewAt: new Date(),
      })
      .where("userId = :userId", { userId })
      .andWhere("vocabularyId IN (:...ids)", { ids: vocabularyIds })
      .andWhere("isDeleted = :d", { d: false })
      .execute();
    return result.affected ?? 0;
  }

  /**
   * Ensure the given vocabularies are in the learner's deck, then return
   * them as ready-to-study `FlashcardDue` rows.
   *
   * Used by "Ôn tập" in the notebook page — caller passes the notebook's
   * vocabularyIds, gets back a queue compatible with the StudyMode UI.
   * Order is preserved (matches `vocabularyIds`), so the learner reviews
   * cards in the order they appear in the source list.
   */
  async studyVocabularies(
    userId: string,
    vocabularyIds: string[],
  ): Promise<FlashcardDue[]> {
    if (vocabularyIds.length === 0) return [];
    await this.addToDeck(userId, vocabularyIds);
    const rows = await this.progressRepo
      .createQueryBuilder("p")
      .leftJoinAndSelect("p.vocabulary", "v", "v.isDeleted = :d2", { d2: false })
      .where("p.userId = :userId", { userId })
      .andWhere("p.vocabularyId IN (:...ids)", { ids: vocabularyIds })
      .andWhere("p.isDeleted = :d", { d: false })
      .getMany();

    // Preserve caller's ordering.
    const byId = new Map(rows.map((p) => [p.vocabularyId, p]));
    return vocabularyIds
      .map((id) => byId.get(id))
      .filter((p): p is FlashcardProgressEntity => Boolean(p))
      .filter((p) => Boolean(p.vocabulary))
      .map((p) => ({ progress: p, vocabulary: p.vocabulary }));
  }

  /** Pre-fill an empty deck with sampled approved words. */
  async seedDeckIfEmpty(userId: string, sampleSize = 20): Promise<number> {
    const existing = await this.progressRepo.count({
      where: { userId, isDeleted: false },
    });
    if (existing > 0) return 0;

    const sample = await this.vocabularyService.sampleApproved(sampleSize);
    if (sample.length === 0) return 0;
    await this.addToDeck(
      userId,
      sample.map((v) => v.id),
    );
    return sample.length;
  }

  private nextReviewAt(box: number): Date {
    const days = LEITNER_INTERVAL_DAYS[box] ?? 30;
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }
}
