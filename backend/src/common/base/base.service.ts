import { BadRequestException, Logger, NotFoundException } from "@nestjs/common";

import { AuditLogService } from "../audit/audit-log.service";
import { RequestContextService } from "../request-context/request-context.service";
import {
  BaseFilterOptions,
  IBaseRepository,
} from "./interfaces/base-repository.interface";
import { PaginatedResult } from "./interfaces/paginated-result.interface";

export interface AuditConfig {
  /** Master switch – enable/disable audit logging for this service. */
  enabled: boolean;
  /** Entity name stored in audit_logs (e.g. "Category"). */
  entityName: string;
  /** Fields excluded from the field-level diff (e.g. ["password"]). */
  excludeFields?: string[];
}

/**
 * BaseService<TEntity, TDto>
 *
 * Abstract base class providing 9 standard CRUD operations via IBaseRepository.
 * All operations automatically:
 *  - Inject isDeleted = false in reads (delegated to the repository)
 *  - Populate createdBy / modifiedBy / deletedBy from RequestContextService
 *  - Emit audit log entries when auditConfig.enabled = true
 *
 * Do not extend this class directly — use BasePostgresService or BaseMongoService.
 */
export abstract class BaseService<TEntity extends object, TDto extends object> {
  protected readonly logger: Logger;

  constructor(
    protected readonly repository: IBaseRepository<TEntity>,
    protected readonly requestContext: RequestContextService,
    protected readonly auditConfig?: AuditConfig,
    protected readonly auditLogService?: AuditLogService,
  ) {
    this.logger = new Logger(this.constructor.name);
  }

  // ── Internal helpers ──────────────────────────────────────────────────────

  protected get actor(): string | undefined {
    return this.requestContext.getUserEmail();
  }

  private auditWrite(
    action: Parameters<AuditLogService["write"]>[0]["action"],
    entityId: string,
    opts: {
      before?: Record<string, unknown>;
      after?: Record<string, unknown>;
    } = {},
  ): void {
    if (!this.auditConfig?.enabled || !this.auditLogService) return;
    this.auditLogService.write({
      entityName: this.auditConfig.entityName,
      entityId,
      action,
      performedBy: this.actor,
      excludeFields: this.auditConfig.excludeFields,
      ...opts,
    });
  }

  private toSnapshot(entity: TEntity): Record<string, unknown> {
    return JSON.parse(JSON.stringify(entity)) as Record<string, unknown>;
  }

  protected resolveId(entity: TEntity): string {
    const rec = entity as unknown as Record<string, unknown>;
    return (
      (rec["id"] as string | undefined) ??
      (rec["_id"] as { toString(): string } | undefined)?.toString() ??
      "unknown"
    );
  }

  // ── CRUD ──────────────────────────────────────────────────────────────────

  async create(dto: TDto): Promise<TEntity> {
    const entity = await this.repository.create(
      dto as unknown as Partial<TEntity>,
      this.actor,
    );
    this.auditWrite("CREATE", this.resolveId(entity), {
      after: this.toSnapshot(entity),
    });
    return entity;
  }

  async createMany(dtos: TDto[]): Promise<TEntity[]> {
    if (dtos.length === 0) return [];
    const entities = await this.repository.createMany(
      dtos as unknown as Partial<TEntity>[],
      this.actor,
    );
    if (this.auditConfig?.enabled && this.auditLogService) {
      this.auditLogService.write({
        entityName: this.auditConfig.entityName,
        entityId: "bulk",
        action: "CREATE_MANY",
        performedBy: this.actor,
        after: { count: entities.length },
      });
    }
    return entities;
  }

  async getById(id: string): Promise<TEntity> {
    if (!id) throw new BadRequestException("id is required");
    const entity = await this.repository.findById(id);
    if (!entity) {
      throw new NotFoundException(
        `${this.auditConfig?.entityName ?? "Record"} with id '${id}' not found`,
      );
    }
    return entity;
  }

  async getAll(filter?: BaseFilterOptions): Promise<TEntity[]> {
    return this.repository.findAll(filter);
  }

  async getPage(filter: BaseFilterOptions): Promise<PaginatedResult<TEntity>> {
    return this.repository.findPage(filter);
  }

  async update(id: string, dto: Partial<TDto>): Promise<TEntity> {
    if (!id) throw new BadRequestException("id is required");
    const before = await this.getById(id);
    const beforeSnapshot = this.toSnapshot(before);
    const updated = await this.repository.update(
      id,
      dto as unknown as Partial<TEntity>,
      this.actor,
    );
    this.auditWrite("UPDATE", id, {
      before: beforeSnapshot,
      after: this.toSnapshot(updated),
    });
    return updated;
  }

  async updateMany(ids: string[], dto: Partial<TDto>): Promise<number> {
    if (ids.length === 0) return 0;
    const count = await this.repository.updateMany(
      ids,
      dto as unknown as Partial<TEntity>,
      this.actor,
    );
    if (this.auditConfig?.enabled && this.auditLogService) {
      this.auditLogService.write({
        entityName: this.auditConfig.entityName,
        entityId: "bulk",
        action: "UPDATE_MANY",
        performedBy: this.actor,
        after: { ids, count, changes: Object.keys(dto) },
      });
    }
    return count;
  }

  async delete(id: string): Promise<void> {
    if (!id) throw new BadRequestException("id is required");
    const entity = await this.getById(id);
    const beforeSnapshot = this.toSnapshot(entity);
    await this.repository.delete(id, this.actor);
    this.auditWrite("DELETE", id, { before: beforeSnapshot });
  }

  async deleteMany(ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const count = await this.repository.deleteMany(ids, this.actor);
    if (this.auditConfig?.enabled && this.auditLogService) {
      this.auditLogService.write({
        entityName: this.auditConfig.entityName,
        entityId: "bulk",
        action: "DELETE_MANY",
        performedBy: this.actor,
        after: { ids, count },
      });
    }
    return count;
  }
}
