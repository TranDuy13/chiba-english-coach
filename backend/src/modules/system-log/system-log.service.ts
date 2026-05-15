import { Injectable, Logger } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import {
  SystemLog,
  SystemLogDocument,
  LogLevel,
} from "./schemas/system-log.schema";
import { QueryLogDto } from "./dto/query-log.dto";
import { PaginatedData } from "../../common/interfaces/api-response.interface";
import { RequestContextService } from "../../common/request-context/request-context.service";

// ─── Log payload interface ────────────────────────────────────────────────────

/**
 * All fields that can be recorded in a single log entry.
 * Only `service` and `message` are required — everything else is optional
 * so callers only pass what they actually know.
 */
export interface LogPayload {
  /** Service / class name — e.g. 'auth', 'UserService', 'PaymentService' */
  service: string;

  /** Human-readable log message (supports Unicode / Vietnamese) */
  message: string;

  /** HTTP method: 'POST', 'GET', … */
  method?: string;

  /** URL path — e.g. '/api/auth/login' */
  path?: string;

  /** HTTP response / error status code */
  statusCode?: number;

  /** Request duration in milliseconds */
  duration?: number;

  /** Caller IP address */
  ip?: string;

  /** Authenticated user — email or user ID. Auto-filled from JWT context if omitted. */
  user?: string;

  /** Correlation ID from x-request-id header */
  requestId?: string;

  /** Error stack trace */
  stack?: string;

  /** Arbitrary extra data — request body, context-specific fields, etc. */
  meta?: Record<string, unknown>;
}

// ─── Service ─────────────────────────────────────────────────────────────────

@Injectable()
export class SystemLogService {
  private readonly logger = new Logger(SystemLogService.name);

  constructor(
    @InjectModel(SystemLog.name)
    private readonly logModel: Model<SystemLogDocument>,
    private readonly requestContextService: RequestContextService,
  ) {}

  // ── Write (fire-and-forget) ───────────────────────────────────────────────

  /**
   * Persist a log entry to MongoDB.
   * Never awaited — logging failures must never block or crash the app.
   * Auto-injects `user` (email), `ip`, and `requestId` from the current
   * request context (AsyncLocalStorage) when not explicitly provided.
   */
  private write(level: LogLevel, payload: LogPayload): void {
    const {
      service,
      message,
      method,
      path,
      statusCode,
      duration,
      stack,
      meta,
    } = payload;

    // Fall back to request context values when caller doesn't provide them
    const user = payload.user ?? this.requestContextService.getUserEmail();
    const ip = payload.ip ?? this.requestContextService.getIp();
    const requestId =
      payload.requestId ?? this.requestContextService.getRequestId();

    this.logModel
      .create({
        level,
        service,
        message,
        method: method?.toUpperCase(),
        path,
        statusCode,
        duration,
        ip,
        user,
        requestId,
        stack,
        meta: meta ?? {},
      })
      .catch((err) => {
        this.logger.warn(
          `[SystemLogService] Failed to persist log entry: ${err}`,
        );
      });
  }

  // ── Public log-level methods ──────────────────────────────────────────────

  error(payload: LogPayload): void {
    this.write(LogLevel.ERROR, payload);
  }

  warn(payload: LogPayload): void {
    this.write(LogLevel.WARN, payload);
  }

  info(payload: LogPayload): void {
    this.write(LogLevel.INFO, payload);
  }

  debug(payload: LogPayload): void {
    this.write(LogLevel.DEBUG, payload);
  }

  // ── Read ──────────────────────────────────────────────────────────────────

  async query(dto: QueryLogDto): Promise<PaginatedData<SystemLog>> {
    try {
      const filter: Record<string, unknown> = {};

      if (dto.level) filter["level"] = dto.level;
      if (dto.service)
        filter["service"] = { $regex: dto.service, $options: "i" };
      if (dto.method) filter["method"] = dto.method.toUpperCase();
      if (dto.path) filter["path"] = { $regex: dto.path, $options: "i" };
      if (dto.statusCode) filter["statusCode"] = dto.statusCode;
      if (dto.ip) filter["ip"] = dto.ip;
      if (dto.user) filter["user"] = { $regex: dto.user, $options: "i" };
      if (dto.requestId) filter["requestId"] = dto.requestId;

      if (dto.from || dto.to) {
        const dateFilter: Record<string, Date> = {};
        if (dto.from) dateFilter["$gte"] = new Date(dto.from);
        if (dto.to) dateFilter["$lte"] = new Date(dto.to);
        filter["createdAt"] = dateFilter;
      }

      const page = dto.page ?? 1;
      const limit = dto.limit ?? 20;
      const skip = (page - 1) * limit;

      const [items, total] = await Promise.all([
        this.logModel
          .find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean()
          .exec(),
        this.logModel.countDocuments(filter).exec(),
      ]);

      return {
        items: items as unknown as SystemLog[],
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    } catch (err) {
      this.logger.error("Failed to query system logs", err);
      throw err;
    }
  }
}
