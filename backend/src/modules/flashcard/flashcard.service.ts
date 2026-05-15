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
