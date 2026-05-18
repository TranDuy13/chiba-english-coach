import {
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { Logger } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import { Server, Socket } from "socket.io";

import { UserService } from "../user/user.service";
import {
  ArenaService,
  type ArenaPlayer,
  type ArenaQuestion,
  type ArenaResultPayload,
} from "./arena.service";
import type { JwtPayload } from "../../common/interfaces/jwt-payload.interface";

export const ARENA_EVENTS = {
  // C → S
  QUEUE: "arena:queue",
  CANCEL: "arena:cancel",
  ANSWER: "arena:answer",
  // S → C
  QUEUED: "arena:queued",
  MATCH_FOUND: "arena:match_found",
  QUESTION: "arena:question",
  END: "arena:end",
  ERROR: "arena:error",
} as const;

interface AnswerPayload {
  matchId: string;
  questionIndex: number;
  choiceIndex: number;
}

/**
 * Real-time 1v1 socket gateway — listens on the default namespace (`/`).
 *
 * Authenticates via `socket.handshake.auth.token` (JWT). Falls back to a
 * polite error if the token is missing or expired so the client can guide
 * the user to log in again.
 */
@WebSocketGateway({
  cors: {
    origin: process.env.SOCKET_CORS_ORIGIN ?? "*",
    credentials: true,
  },
  namespace: "/",
})
export class ArenaGateway implements OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ArenaGateway.name);

  constructor(
    private readonly arenaService: ArenaService,
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async handleDisconnect(client: Socket): Promise<void> {
    const ended = await this.arenaService.handleDisconnect(client.id);
    if (ended) {
      this.emitEnd(ended.result, "Đối thủ đã thoát giữa trận", ended.socketIds);
    }
  }

  // ── arena:queue ──────────────────────────────────────────────────────────

  @SubscribeMessage(ARENA_EVENTS.QUEUE)
  async onQueue(@ConnectedSocket() client: Socket): Promise<void> {
    const auth = await this.identify(client);
    if (!auth) {
      client.emit(ARENA_EVENTS.ERROR, { message: "Phiên đăng nhập hết hạn" });
      return;
    }

    try {
      const result = await this.arenaService.enqueue(auth);
      if (result.status === "queued") {
        client.emit(ARENA_EVENTS.QUEUED, {
          queueSize: this.arenaService.queueSize(),
        });
        return;
      }

      const { match, firstQuestion } = result;
      for (const player of match.players) {
        const opponent = match.players.find((p) => p.userId !== player.userId)!;
        this.server.to(player.socketId).emit(ARENA_EVENTS.MATCH_FOUND, {
          matchId: match.matchId,
          opponent: {
            userId: opponent.userId,
            displayName: opponent.displayName,
          },
          totalQuestions: ArenaService.config.QUESTION_COUNT,
          matchDurationMs: ArenaService.config.MATCH_TIME_MS,
          questionDurationMs: ArenaService.config.QUESTION_TIME_MS,
        });
      }
      this.broadcastQuestion(match.matchId, 0, firstQuestion);
      this.scheduleMatchTimer(match.matchId);
    } catch (err) {
      this.logger.warn(`Arena queue failed: ${(err as Error).message}`);
      client.emit(ARENA_EVENTS.ERROR, {
        message: (err as Error).message ?? "Không thể vào hàng chờ",
      });
    }
  }

  // ── arena:cancel ─────────────────────────────────────────────────────────

  @SubscribeMessage(ARENA_EVENTS.CANCEL)
  onCancel(@ConnectedSocket() client: Socket): void {
    this.arenaService.cancelQueue(client.id);
  }

  // ── arena:answer ─────────────────────────────────────────────────────────

  @SubscribeMessage(ARENA_EVENTS.ANSWER)
  async onAnswer(
    @MessageBody() payload: AnswerPayload,
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    const auth = await this.identify(client);
    if (!auth) return;

    const status = this.arenaService.recordAnswer(
      payload.matchId,
      auth.userId,
      payload.questionIndex,
      payload.choiceIndex,
    );
    if (status === "advance") {
      this.advanceMatch(payload.matchId);
    }
  }

  // ── Internal flow helpers ────────────────────────────────────────────────

  private broadcastQuestion(
    matchId: string,
    index: number,
    question: ArenaQuestion,
  ): void {
    const match = this.arenaService.getMatch(matchId);
    if (!match) return;
    const safeQuestion = {
      index,
      vocabularyId: question.vocabularyId,
      prompt: question.prompt,
      phonetic: question.phonetic,
      choices: question.choices,
      questionDurationMs: ArenaService.config.QUESTION_TIME_MS,
    };
    for (const player of match.players) {
      this.server.to(player.socketId).emit(ARENA_EVENTS.QUESTION, safeQuestion);
    }
    // Each question has its own watchdog timer.
    const t = setTimeout(() => {
      void this.advanceMatch(matchId);
    }, ArenaService.config.QUESTION_TIME_MS);
    this.arenaService.attachQuestionTimer(matchId, t);
  }

  private scheduleMatchTimer(matchId: string): void {
    const matchTimer = setTimeout(() => {
      void (async () => {
        const match = this.arenaService.getMatch(matchId);
        if (!match) return;
        // Snapshot socket ids BEFORE finalize wipes the in-memory match.
        const socketIds = match.players.map((p) => p.socketId);
        const result = await this.arenaService.finalize(match);
        this.emitEnd(result, "Hết thời gian — kết thúc trận", socketIds);
      })();
    }, ArenaService.config.MATCH_TIME_MS);
    this.arenaService.attachTimers(matchId, setTimeout(() => {}, 0), matchTimer);
  }

  private async advanceMatch(matchId: string): Promise<void> {
    const match = this.arenaService.getMatch(matchId);
    if (!match || match.finished) return;
    // Snapshot socket ids while the match is still in-memory.
    const socketIds = match.players.map((p) => p.socketId);
    const { next, result } = await this.arenaService.advance(matchId);
    if (result) {
      this.emitEnd(result, null, socketIds);
      return;
    }
    if (next) {
      this.broadcastQuestion(matchId, match.questionIndex, next);
    }
  }

  /**
   * Push the final result to the two players directly via their socketIds —
   * avoids iterating namespace.sockets (which crashed with `not iterable`
   * under socket.io's Adapter map) and works even after the match has been
   * removed from the in-memory index.
   */
  private emitEnd(
    result: ArenaResultPayload,
    reason: string | null,
    socketIds: string[],
  ): void {
    const payload = { ...result, reason };
    for (const sid of socketIds) {
      try {
        this.server.to(sid).emit(ARENA_EVENTS.END, payload);
      } catch (err) {
        this.logger.warn(
          `Failed to emit arena:end to ${sid}: ${(err as Error).message}`,
        );
      }
    }
  }

  /**
   * Decode the JWT attached to `socket.handshake.auth.token`, look up the
   * user once, and cache the identity on `socket.data` for quick reuse.
   */
  private async identify(client: Socket): Promise<ArenaPlayer | null> {
    const cached = client.data as { arena?: ArenaPlayer; userId?: string };
    if (cached.arena) return cached.arena;

    const token = (client.handshake.auth?.token ?? "") as string;
    if (!token) return null;
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(token, {
        secret: this.configService.get<string>("jwt.secret"),
      });
    } catch {
      return null;
    }

    let displayName = payload.email;
    try {
      const profile = await this.userService.getById(payload.sub);
      displayName = profile.displayName;
    } catch {
      // Fall back to email if profile lookup fails.
    }

    const player: ArenaPlayer = {
      socketId: client.id,
      userId: payload.sub,
      displayName,
    };
    client.data = { ...cached, arena: player, userId: payload.sub };
    return player;
  }
}
