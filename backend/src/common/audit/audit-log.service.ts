import { Injectable, Logger } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import {
  AuditLog,
  AuditLogDocument,
  AuditAction,
  AuditFieldChange,
} from "./audit-log.schema";
import { RequestContextService } from "../request-context/request-context.service";
import { PaginatedResult } from "../base/interfaces/paginated-result.interface";

export interface WriteAuditPayload {
  entityName: string;
  entityId: string;
  action: AuditAction;
  /** Pass `before` to enable field-level diff computation on UPDATE. */
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  /** Fields to exclude from the diff (e.g. 'password', 'token'). */
  excludeFields?: string[];
  /** Explicit actor — falls back to RequestContext.userEmail if omitted. */
  performedBy?: string;
}

export interface QueryAuditDto {
  entityName?: string;
  entityId?: string;
  action?: AuditAction;
  performedBy?: string;
  fromDate?: Date;
  toDate?: Date;
  page?: number;
  limit?: number;
}

/**
 * AuditLogService — write and query the audit_logs MongoDB collection.
 *
 * All writes are fire-and-forget (never throw, never block the request).
 * Reads are synchronous and paginated.
 *
 * Inject this service into any BaseService subclass and pass it to the
 * super() constructor to enable audit logging for that module.
 */
@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(
    @InjectModel(AuditLog.name)
    private readonly auditModel: Model<AuditLogDocument>,
    private readonly requestContext: RequestContextService,
  ) {}

  // ── Write (fire-and-forget) ─────────────────────────────────────────────────

  /**
   * Persist an audit entry. Never throws — logs errors internally.
   * Safe to call without awaiting.
   */
  write(payload: WriteAuditPayload): void {
    const ctx = this.requestContext.get();

    const changes =
      payload.action === "UPDATE" || payload.action === "UPDATE_MANY"
        ? this.computeDiff(
            payload.before ?? {},
            payload.after ?? {},
            payload.excludeFields ?? [],
          )
        : [];

    this.auditModel
      .create({
        entityName: payload.entityName,
        entityId: payload.entityId,
        action: payload.action,
        performedBy: payload.performedBy ?? ctx?.userEmail,
        changes,
        before: payload.before,
        after: payload.after,
        requestId: ctx?.requestId,
        ip: ctx?.ip,
        occurredAt: new Date(),
      })
      .catch((err: unknown) => {
        this.logger.error(
          `AuditLog write failed [${payload.entityName}#${payload.entityId}]`,
          err,
        );
      });
  }

  // ── Query ───────────────────────────────────────────────────────────────────

  async query(dto: QueryAuditDto): Promise<PaginatedResult<AuditLog>> {
    const page = dto.page ?? 1;
    const limit = Math.min(dto.limit ?? 20, 100);
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {};

    if (dto.entityName) filter["entityName"] = dto.entityName;
    if (dto.entityId) filter["entityId"] = dto.entityId;
    if (dto.action) filter["action"] = dto.action;
    if (dto.performedBy)
      filter["performedBy"] = new RegExp(dto.performedBy, "i");

    if (dto.fromDate || dto.toDate) {
      const range: Record<string, Date> = {};
      if (dto.fromDate) range["$gte"] = dto.fromDate;
      if (dto.toDate) range["$lte"] = dto.toDate;
      filter["occurredAt"] = range;
    }

    const [items, total] = await Promise.all([
      this.auditModel
        .find(filter)
        .sort({ occurredAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.auditModel.countDocuments(filter).exec(),
    ]);

    return {
      items: items as unknown as AuditLog[],
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // ── Helpers ─────────────────────────────────────────────────────────────────

  /**
   * Compute a field-level diff between two snapshots.
   * Only includes fields that actually changed.
   *
   * @example
   * computeDiff({ name: 'Chicken' }, { name: 'Pig' })
   * // → [{ field: 'name', from: 'Chicken', to: 'Pig' }]
   */
  computeDiff(
    before: Record<string, unknown>,
    after: Record<string, unknown>,
    excludeFields: string[] = [],
  ): AuditFieldChange[] {
    const ALWAYS_EXCLUDE = new Set([
      "modified",
      "modifiedBy",
      "created",
      "createdBy",
      "deleted",
      "deletedBy",
      "isDeleted",
      "__v",
      ...excludeFields,
    ]);

    const allKeys = new Set([...Object.keys(before), ...Object.keys(after)]);
    const changes: AuditFieldChange[] = [];

    for (const key of allKeys) {
      if (ALWAYS_EXCLUDE.has(key)) continue;
      if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
        changes.push({ field: key, from: before[key], to: after[key] });
      }
    }

    return changes;
  }
}
