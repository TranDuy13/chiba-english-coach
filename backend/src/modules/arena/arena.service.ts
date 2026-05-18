import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { randomUUID } from "crypto";

import { VocabularyService } from "../vocabulary/vocabulary.service";
import type { VocabularyEntity } from "../vocabulary/entities/vocabulary.entity";
import { UserService } from "../user/user.service";
import type { ArenaOutcome } from "../user/user.service";
import { UserEntity } from "../user/entities/user.entity";
import { ArenaMatchEntity } from "./entities/arena-match.entity";

/** Standard ELO K-factor for short-form matches. */
const ELO_K = 24;

/**
 * Real-time 1v1 vocabulary duel.
 *
 * Game rules (PRD §4.2 adapted to our content model):
 * - 5 multiple-choice questions per match (English word → Vietnamese meaning).
 * - 60 seconds total match timer.
 * - Each correct answer = 1 point; ties broken by total answer time.
 * - Both players see the same question simultaneously. The match advances
 *   either when both players have answered OR when the per-question timer
 *   (10s) elapses — whichever comes first.
 */

export interface ArenaPlayer {
  socketId: string;
  userId: string;
  displayName: string;
}

export interface ArenaQuestion {
  vocabularyId: string;
  prompt: string;
  phonetic: string | null;
  choices: string[];
  correctIndex: number;
}

interface PlayerAnswer {
  choiceIndex: number;
  /** ms since question.startedAt — used for tie-breaks. */
  responseMs: number;
}

interface ArenaMatch {
  matchId: string;
  players: [ArenaPlayer, ArenaPlayer];
  questions: ArenaQuestion[];
  /** answers[questionIndex][userId] = answer */
  answers: Map<string, PlayerAnswer>[];
  questionIndex: number;
  /** ms epoch when current question was emitted. */
  currentQuestionStartedAt: number;
  /** Setup so the questionTimer can be cleared on early advance. */
  questionTimer: NodeJS.Timeout | null;
  matchTimer: NodeJS.Timeout | null;
  finished: boolean;
}

/** One player's response to a single arena question. */
export interface ArenaAnswerBreakdown {
  userId: string;
  displayName: string;
  /** The text of the choice they picked, or `null` if they didn't answer. */
  choice: string | null;
  /** True if their pick matched `correctIndex`. */
  correct: boolean;
  /** ms since the question was emitted, or `null` if unanswered. */
  responseMs: number | null;
}

/** Per-question summary attached to the final result. */
export interface ArenaQuestionBreakdown {
  index: number;
  /** Source vocabulary id — lets the FE add the word into a notebook. */
  vocabularyId: string;
  prompt: string;
  phonetic: string | null;
  correctAnswer: string;
  answers: ArenaAnswerBreakdown[];
  /** userId of whoever answered correctly fastest, or `null` if neither did. */
  fastestCorrectUserId: string | null;
}

export interface ArenaResultPayload {
  matchId: string;
  scores: {
    userId: string;
    displayName: string;
    correct: number;
    totalTimeMs: number;
  }[];
  winnerUserId: string | null; // null = tie
  /** Per-question breakdown so the FE can render a detailed review. */
  questions: ArenaQuestionBreakdown[];
}

const QUESTION_COUNT = 5;
const QUESTION_TIME_MS = 10_000;
const MATCH_TIME_MS = 60_000;
const CHOICES_PER_QUESTION = 4;

@Injectable()
export class ArenaService {
  private readonly logger = new Logger(ArenaService.name);

  /** FIFO queue of waiting players. */
  private readonly queue: ArenaPlayer[] = [];

  /** Active matches by matchId. */
  private readonly matches = new Map<string, ArenaMatch>();

  /** Reverse index: socketId → matchId. */
  private readonly socketToMatch = new Map<string, string>();
  /** Reverse index: socketId → queue position (for cancellation). */
  private readonly socketsInQueue = new Set<string>();
  /**
   * Per-user LRU of recently-played vocabularyIds. Prevents the same words
   * from showing up across consecutive matches — `generateQuestions` excludes
   * the union of both players' recent IDs from the random pool.
   * Capped at `RECENT_HISTORY` per user.
   */
  private readonly recentByUser = new Map<string, string[]>();
  private static readonly RECENT_HISTORY = 40;

  constructor(
    private readonly vocabularyService: VocabularyService,
    private readonly userService: UserService,
    @InjectRepository(ArenaMatchEntity)
    private readonly arenaMatchRepo: Repository<ArenaMatchEntity>,
  ) {}

  // ── Queue management ──────────────────────────────────────────────────────

  /**
   * Add a player to the matchmaking queue. If another player is already
   * waiting, return the paired match instead of queueing.
   */
  async enqueue(
    player: ArenaPlayer,
  ): Promise<
    | { status: "queued" }
    | { status: "matched"; match: ArenaMatch; firstQuestion: ArenaQuestion }
  > {
    if (this.socketToMatch.has(player.socketId)) {
      return { status: "queued" };
    }
    // Same user cannot match themselves.
    const opponent = this.queue.find((p) => p.userId !== player.userId);
    if (!opponent) {
      if (!this.socketsInQueue.has(player.socketId)) {
        this.queue.push(player);
        this.socketsInQueue.add(player.socketId);
      }
      return { status: "queued" };
    }

    // Pull opponent out of the queue.
    this.queue.splice(this.queue.indexOf(opponent), 1);
    this.socketsInQueue.delete(opponent.socketId);

    const questions = await this.generateQuestions([opponent, player]);
    if (questions.length < QUESTION_COUNT) {
      // Not enough vocab — put opponent back, signal queued so user retries later.
      this.queue.unshift(opponent);
      this.socketsInQueue.add(opponent.socketId);
      throw new Error("Kho từ vựng chưa đủ để mở Đấu trường.");
    }

    const matchId = randomUUID();
    const match: ArenaMatch = {
      matchId,
      players: [opponent, player],
      questions,
      answers: questions.map(() => new Map()),
      questionIndex: 0,
      currentQuestionStartedAt: Date.now(),
      questionTimer: null,
      matchTimer: null,
      finished: false,
    };
    this.matches.set(matchId, match);
    this.socketToMatch.set(opponent.socketId, matchId);
    this.socketToMatch.set(player.socketId, matchId);

    return {
      status: "matched",
      match,
      firstQuestion: this.publicQuestion(questions[0]!),
    };
  }

  /** Player explicitly cancels their queue spot. */
  cancelQueue(socketId: string): void {
    const idx = this.queue.findIndex((p) => p.socketId === socketId);
    if (idx >= 0) this.queue.splice(idx, 1);
    this.socketsInQueue.delete(socketId);
  }

  // ── Match flow ────────────────────────────────────────────────────────────

  getMatchBySocket(socketId: string): ArenaMatch | null {
    const id = this.socketToMatch.get(socketId);
    if (!id) return null;
    return this.matches.get(id) ?? null;
  }

  getMatch(matchId: string): ArenaMatch | null {
    return this.matches.get(matchId) ?? null;
  }

  /**
   * Record a player's answer. Returns `"advance"` when the question is now
   * resolved (both players answered) so the caller can move forward.
   */
  recordAnswer(
    matchId: string,
    userId: string,
    questionIndex: number,
    choiceIndex: number,
  ): "advance" | "wait" | "ignored" {
    const match = this.matches.get(matchId);
    if (!match || match.finished) return "ignored";
    if (questionIndex !== match.questionIndex) return "ignored";

    const bucket = match.answers[questionIndex];
    if (!bucket || bucket.has(userId)) return "ignored";

    bucket.set(userId, {
      choiceIndex,
      responseMs: Date.now() - match.currentQuestionStartedAt,
    });

    return bucket.size >= 2 ? "advance" : "wait";
  }

  /**
   * Advance to the next question (or finish the match).
   * Returns the next question to broadcast, or the final result.
   */
  async advance(matchId: string): Promise<{
    next: ArenaQuestion | null;
    result: ArenaResultPayload | null;
  }> {
    const match = this.matches.get(matchId);
    if (!match || match.finished) return { next: null, result: null };

    match.questionIndex += 1;
    if (match.questionIndex >= QUESTION_COUNT) {
      return { next: null, result: await this.finalize(match) };
    }
    match.currentQuestionStartedAt = Date.now();
    return {
      next: this.publicQuestion(match.questions[match.questionIndex]!),
      result: null,
    };
  }

  /**
   * Hard-finalize and clean up — used by timers / disconnects.
   *
   * Async because it also persists the match to Postgres and applies the
   * ELO delta to both players. Cleanup of in-memory indexes still happens
   * synchronously up front so a duplicate finalize() during cleanup races
   * resolves to a no-op.
   */
  async finalize(match: ArenaMatch): Promise<ArenaResultPayload> {
    match.finished = true;
    if (match.questionTimer) clearTimeout(match.questionTimer);
    if (match.matchTimer) clearTimeout(match.matchTimer);

    const scores = match.players.map((p) => {
      let correct = 0;
      let totalTimeMs = 0;
      for (let i = 0; i < match.questions.length; i++) {
        const answer = match.answers[i]?.get(p.userId);
        if (!answer) continue;
        totalTimeMs += answer.responseMs;
        if (answer.choiceIndex === match.questions[i]!.correctIndex) correct += 1;
      }
      return {
        userId: p.userId,
        displayName: p.displayName,
        correct,
        totalTimeMs,
      };
    });

    const [a, b] = scores;
    let winnerUserId: string | null = null;
    if (a && b) {
      if (a.correct !== b.correct) {
        winnerUserId = a.correct > b.correct ? a.userId : b.userId;
      } else if (a.totalTimeMs !== b.totalTimeMs) {
        winnerUserId = a.totalTimeMs < b.totalTimeMs ? a.userId : b.userId;
      }
    }

    // Build per-question breakdown so the FE can render a detailed review.
    const questions: ArenaQuestionBreakdown[] = match.questions.map((q, i) => {
      const bucket = match.answers[i] ?? new Map<string, PlayerAnswer>();
      const answers: ArenaAnswerBreakdown[] = match.players.map((p) => {
        const ans = bucket.get(p.userId);
        const choiceIdx = ans?.choiceIndex ?? -1;
        const choice =
          choiceIdx >= 0 && choiceIdx < q.choices.length
            ? (q.choices[choiceIdx] ?? null)
            : null;
        return {
          userId: p.userId,
          displayName: p.displayName,
          choice,
          correct: choiceIdx === q.correctIndex,
          responseMs: ans?.responseMs ?? null,
        };
      });
      // Whoever got it right with the smallest responseMs wins the question.
      const correctAnswers = answers.filter((a) => a.correct);
      const fastest = correctAnswers.length
        ? correctAnswers.reduce((best, cur) =>
            (cur.responseMs ?? Infinity) < (best.responseMs ?? Infinity)
              ? cur
              : best,
          )
        : null;
      return {
        index: i,
        vocabularyId: q.vocabularyId,
        prompt: q.prompt,
        phonetic: q.phonetic,
        correctAnswer: q.choices[q.correctIndex] ?? "",
        answers,
        fastestCorrectUserId: fastest?.userId ?? null,
      };
    });

    // Clean up indexes (do this before async I/O so dup finalize is a no-op).
    for (const p of match.players) {
      this.socketToMatch.delete(p.socketId);
    }
    this.matches.delete(match.matchId);

    // Persist + apply ELO outside the main game loop.
    await this.persistAndRate(match, scores, winnerUserId);

    return { matchId: match.matchId, scores, winnerUserId, questions };
  }

  // ── ELO + history ─────────────────────────────────────────────────────────

  /**
   * Persist the finished match and update both players' ELO.
   * Errors are logged but never thrown — the live gameplay flow must not
   * fail just because the audit write failed.
   */
  private async persistAndRate(
    match: ArenaMatch,
    scores: ArenaResultPayload["scores"],
    winnerUserId: string | null,
  ): Promise<void> {
    try {
      const [pA, pB] = match.players;
      const sA = scores.find((s) => s.userId === pA?.userId);
      const sB = scores.find((s) => s.userId === pB?.userId);
      if (!pA || !pB || !sA || !sB) return;

      const ratingA = await this.fetchRating(pA.userId);
      const ratingB = await this.fetchRating(pB.userId);
      const outcomeA: ArenaOutcome =
        winnerUserId === null ? "draw" : winnerUserId === pA.userId ? "win" : "loss";
      const outcomeB: ArenaOutcome =
        winnerUserId === null ? "draw" : winnerUserId === pB.userId ? "win" : "loss";

      const deltaA = this.eloDelta(ratingA, ratingB, outcomeA);
      const deltaB = this.eloDelta(ratingB, ratingA, outcomeB);

      await Promise.all([
        this.userService.applyArenaOutcome(pA.userId, deltaA, outcomeA),
        this.userService.applyArenaOutcome(pB.userId, deltaB, outcomeB),
      ]);

      await this.arenaMatchRepo.save(
        this.arenaMatchRepo.create({
          matchId: match.matchId,
          playerAId: pA.userId,
          playerADisplayName: pA.displayName,
          playerACorrect: sA.correct,
          playerATotalMs: sA.totalTimeMs,
          playerARatingDelta: deltaA,
          playerBId: pB.userId,
          playerBDisplayName: pB.displayName,
          playerBCorrect: sB.correct,
          playerBTotalMs: sB.totalTimeMs,
          playerBRatingDelta: deltaB,
          winnerUserId,
          isDeleted: false,
        }),
      );
    } catch (err) {
      this.logger.error(
        `Failed to persist arena match ${match.matchId}: ${(err as Error).message}`,
      );
    }
  }

  private async fetchRating(userId: string): Promise<number> {
    try {
      const u: UserEntity = await this.userService.getById(userId);
      return u.arenaRating ?? 1000;
    } catch {
      return 1000;
    }
  }

  /** Standard ELO delta with K-factor 24, returned as a rounded integer. */
  private eloDelta(
    self: number,
    opponent: number,
    outcome: ArenaOutcome,
  ): number {
    const expected = 1 / (1 + Math.pow(10, (opponent - self) / 400));
    const actual = outcome === "win" ? 1 : outcome === "draw" ? 0.5 : 0;
    return Math.round(ELO_K * (actual - expected));
  }

  // ── History / leaderboard queries (used by ArenaController) ──────────────

  async history(userId: string, limit = 20): Promise<ArenaMatchEntity[]> {
    return this.arenaMatchRepo
      .createQueryBuilder("m")
      .where("m.isDeleted = :d", { d: false })
      .andWhere("(m.playerAId = :u OR m.playerBId = :u)", { u: userId })
      .orderBy("m.created", "DESC")
      .limit(limit)
      .getMany();
  }

  /** Bind setTimeout handles for cleanup. */
  attachTimers(
    matchId: string,
    questionTimer: NodeJS.Timeout,
    matchTimer: NodeJS.Timeout,
  ): void {
    const match = this.matches.get(matchId);
    if (!match) return;
    if (match.questionTimer) clearTimeout(match.questionTimer);
    if (match.matchTimer) clearTimeout(match.matchTimer);
    match.questionTimer = questionTimer;
    match.matchTimer = matchTimer;
  }

  attachQuestionTimer(matchId: string, timer: NodeJS.Timeout): void {
    const match = this.matches.get(matchId);
    if (!match) return;
    if (match.questionTimer) clearTimeout(match.questionTimer);
    match.questionTimer = timer;
  }

  /**
   * Handle player disconnect mid-match — forfeit gracefully.
   * Returns the result if the match should now end.
   */
  async handleDisconnect(socketId: string): Promise<{
    matchId: string;
    result: ArenaResultPayload;
    socketIds: string[];
  } | null> {
    this.cancelQueue(socketId);
    const match = this.getMatchBySocket(socketId);
    if (!match) return null;
    // Snapshot socket ids BEFORE finalize cleans up indexes.
    const socketIds = match.players.map((p) => p.socketId);
    const result = await this.finalize(match);
    return { matchId: match.matchId, result, socketIds };
  }

  // ── Utilities ─────────────────────────────────────────────────────────────

  queueSize(): number {
    return this.queue.length;
  }

  static config = {
    QUESTION_COUNT,
    QUESTION_TIME_MS,
    MATCH_TIME_MS,
  };

  private publicQuestion(q: ArenaQuestion): ArenaQuestion {
    return {
      vocabularyId: q.vocabularyId,
      prompt: q.prompt,
      phonetic: q.phonetic,
      choices: q.choices,
      // Server-side struct retains the correct index; we strip when emitting.
      correctIndex: q.correctIndex,
    };
  }

  /**
   * Append `ids` to the per-user LRU. Newest at the back. Old entries beyond
   * `RECENT_HISTORY` are evicted.
   */
  private markRecent(userId: string, ids: string[]): void {
    if (ids.length === 0) return;
    const dedup = new Set(ids);
    const prior = (this.recentByUser.get(userId) ?? []).filter(
      (id) => !dedup.has(id),
    );
    const merged = [...prior, ...ids];
    if (merged.length > ArenaService.RECENT_HISTORY) {
      merged.splice(0, merged.length - ArenaService.RECENT_HISTORY);
    }
    this.recentByUser.set(userId, merged);
  }

  /**
   * Sample 5 questions + per-question distractors for the given match-up.
   *
   * Strategy to avoid repeating words across consecutive matches:
   * 1. Pull recent vocabularyIds from BOTH players (LRU `recentByUser`).
   * 2. Ask Postgres for a *large* random pool (≥ 50) that EXCLUDES those IDs.
   * 3. Fall back to no exclusion if the corpus is too small after filtering.
   * 4. Slice the first 5 of the random pool as the questions; the remaining
   *    rows act as the distractor pool (shuffled fresh per question).
   *
   * Also records the picked vocabularyIds back into both players' LRU so the
   * NEXT match excludes them too.
   */
  private async generateQuestions(
    players: [ArenaPlayer, ArenaPlayer],
  ): Promise<ArenaQuestion[]> {
    const exclude = new Set<string>();
    for (const p of players) {
      for (const id of this.recentByUser.get(p.userId) ?? []) exclude.add(id);
    }
    const excludeIds = Array.from(exclude);
    // Generous pool size — wider than `QUESTION_COUNT * 3` so distractors stay
    // varied even when the corpus is small.
    const POOL_SIZE = Math.max(50, QUESTION_COUNT * 8);

    let pool = await this.vocabularyService.sampleApproved(POOL_SIZE, {
      excludeIds: excludeIds.length > 0 ? excludeIds : undefined,
    });

    // Fallback: if exclusion left us starved, drop the exclusion list.
    if (pool.length < QUESTION_COUNT) {
      pool = await this.vocabularyService.sampleApproved(POOL_SIZE);
    }
    if (pool.length < QUESTION_COUNT) {
      this.logger.warn("Arena: vocabulary pool too small");
      return [];
    }

    // Final defensive shuffle so the slice isn't deterministic.
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const picks = shuffled.slice(0, QUESTION_COUNT);

    // Mark what we picked so the next match for these users avoids them.
    const pickedIds = picks.map((v) => v.id);
    for (const p of players) this.markRecent(p.userId, pickedIds);

    return picks.map((vocab: VocabularyEntity) => {
      const distractors = shuffled
        .filter((v) => v.id !== vocab.id && v.meaning !== vocab.meaning)
        .sort(() => Math.random() - 0.5)
        .slice(0, CHOICES_PER_QUESTION - 1)
        .map((v) => v.meaning);
      const choices = [...distractors, vocab.meaning].sort(
        () => Math.random() - 0.5,
      );
      return {
        vocabularyId: vocab.id,
        prompt: vocab.word,
        phonetic: vocab.phonetic,
        choices,
        correctIndex: choices.indexOf(vocab.meaning),
      };
    });
  }
}
