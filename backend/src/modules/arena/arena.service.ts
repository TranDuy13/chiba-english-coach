import { Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "crypto";

import { VocabularyService } from "../vocabulary/vocabulary.service";
import type { VocabularyEntity } from "../vocabulary/entities/vocabulary.entity";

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

export interface ArenaResultPayload {
  matchId: string;
  scores: { userId: string; displayName: string; correct: number; totalTimeMs: number }[];
  winnerUserId: string | null; // null = tie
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

  constructor(private readonly vocabularyService: VocabularyService) {}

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

    const questions = await this.generateQuestions();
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
  advance(matchId: string): {
    next: ArenaQuestion | null;
    result: ArenaResultPayload | null;
  } {
    const match = this.matches.get(matchId);
    if (!match || match.finished) return { next: null, result: null };

    match.questionIndex += 1;
    if (match.questionIndex >= QUESTION_COUNT) {
      return { next: null, result: this.finalize(match) };
    }
    match.currentQuestionStartedAt = Date.now();
    return {
      next: this.publicQuestion(match.questions[match.questionIndex]!),
      result: null,
    };
  }

  /** Hard-finalize and clean up — used by timers / disconnects. */
  finalize(match: ArenaMatch): ArenaResultPayload {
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

    // Clean up indexes.
    for (const p of match.players) {
      this.socketToMatch.delete(p.socketId);
    }
    this.matches.delete(match.matchId);

    return { matchId: match.matchId, scores, winnerUserId };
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
  handleDisconnect(socketId: string): {
    matchId: string;
    result: ArenaResultPayload;
  } | null {
    this.cancelQueue(socketId);
    const match = this.getMatchBySocket(socketId);
    if (!match) return null;
    const result = this.finalize(match);
    return { matchId: match.matchId, result };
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

  private async generateQuestions(): Promise<ArenaQuestion[]> {
    const pool = await this.vocabularyService.sampleApproved(
      Math.max(QUESTION_COUNT * 3, QUESTION_COUNT),
    );
    if (pool.length < QUESTION_COUNT) {
      this.logger.warn("Arena: vocabulary pool too small");
      return [];
    }
    const picks = pool.slice(0, QUESTION_COUNT);
    return picks.map((vocab: VocabularyEntity) => {
      const distractors = pool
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
