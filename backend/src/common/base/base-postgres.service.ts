import { Logger } from "@nestjs/common";
import { DataSource, EntityManager, QueryRunner, Repository } from "typeorm";

import { AuditEntity } from "../entities/audit.entity";
import { AuditLogService } from "../audit/audit-log.service";
import { RequestContextService } from "../request-context/request-context.service";
import { BaseRequestDto } from "../dto/base-request.dto";
import { AuditConfig, BaseService } from "./base.service";
import { PaginatedResult } from "./interfaces/paginated-result.interface";
import { BasePostgresRepository } from "./postgres/base-postgres.repository";
import { PostgresFilterBuilder } from "./postgres/postgres-filter.builder";

/**
 * BasePostgresService<TEntity, TDto>
 *
 * Typed NestJS service base for PostgreSQL / TypeORM modules.
 *
 * Extends BaseService and overrides getPage to use PostgresFilterBuilder<TEntity>
 * so all filters are strongly typed to the entity.
 *
 * Subclasses override buildPageFilter() to add domain-specific search fields
 * and where conditions — no need to override the full getPage method.
 *
 * @example
 * @Injectable()
 * export class CategoryService extends BasePostgresService<CategoryEntity, CategoryDto> {
 *   constructor(
 *     @InjectRepository(CategoryEntity) repo: Repository<CategoryEntity>,
 *     requestContext: RequestContextService,
 *     auditLog: AuditLogService,
 *   ) {
 *     super(repo, requestContext, { enabled: true, entityName: "Category" }, auditLog);
 *   }
 *
 *   protected override buildPageFilter(filter: CategoryDto) {
 *     return super.buildPageFilter(filter)
 *       .withSearchFields(["name", "description"])
 *       .withWhere({ isActive: filter.isActive } as Partial<CategoryEntity>);
 *   }
 * }
 */
export abstract class BasePostgresService<
  TEntity extends AuditEntity,
  TDto extends BaseRequestDto,
> extends BaseService<TEntity, TDto> {
  protected override readonly logger: Logger;

  constructor(
    protected readonly ormRepo: Repository<TEntity>,
    requestContext: RequestContextService,
    auditConfig?: AuditConfig,
    auditLogService?: AuditLogService,
  ) {
    super(
      new BasePostgresRepository(ormRepo),
      requestContext,
      auditConfig,
      auditLogService,
    );
    this.logger = new Logger(this.constructor.name);
  }

  /**
   * Build the filter for getPage. Override in subclasses to add
   * domain-specific search fields and where conditions.
   *
   * @example
   * protected override buildPageFilter(filter: CategoryDto) {
   *   return super.buildPageFilter(filter)
   *     .withSearchFields(["name", "description"])
   *     .withWhere({ isActive: filter.isActive });
   * }
   */
  protected buildPageFilter(
    filter: TDto,
    relations?: (keyof TEntity)[],
  ): PostgresFilterBuilder<TEntity> {
    return new PostgresFilterBuilder<TEntity>(filter, relations);
  }

  /**
   * Runs `work` inside a single PostgreSQL transaction.
   * Automatically commits on success and rolls back on any error.
   *
   * @example
   * await this.withTransaction(async (qr) => {
   *   await qr.manager.save(entityA);
   *   await qr.manager.save(entityB);
   * });
   */
  /**
   * Runs `work` inside a single PostgreSQL transaction.
   * Passes a `BasePostgresRepository<TEntity>` bound to the transaction manager,
   * so all standard repo methods (create, update, delete, …) are available
   * without duplicating SQL.
   *
   * @example
   * await this.withTransaction(async (repo) => {
   *   const user = await repo.findById(id);
   *   await repo.update(id, { ...dto }, this.actor);
   * });
   */
  protected async withTransaction<T>(
    work: (
      repo: BasePostgresRepository<TEntity>,
      manager: EntityManager,
    ) => Promise<T>,
  ): Promise<T> {
    const dataSource: DataSource = this.ormRepo.manager.connection;
    const qr: QueryRunner = dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();
    try {
      const txRepo = new BasePostgresRepository<TEntity>(
        qr.manager.getRepository(this.ormRepo.target),
      );
      const result = await work(txRepo, qr.manager);
      await qr.commitTransaction();
      return result;
    } catch (err) {
      await qr.rollbackTransaction();
      throw err;
    } finally {
      await qr.release();
    }
  }

  /**
   * Paginated query using PostgresFilterBuilder<TEntity>.
   * isDeleted = false is injected by the builder automatically.
   *
   * Always uses QueryBuilder to ensure soft-deleted related records
   * are also filtered (isDeleted = false on relations).
   */
  override async getPage(
    filter: TDto,
    relations?: (keyof TEntity)[],
  ): Promise<PaginatedResult<TEntity>> {
    const { page = 1, limit = 20 } = filter;

    // Always use QueryBuilder to ensure proper soft-delete filtering on relations
    const builder = this.buildPageFilter(filter, relations);
    const qb = builder.buildQueryBuilder(this.ormRepo, "entity");
    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Get single record by ID with optional relations.
   *
   * Always uses QueryBuilder to ensure soft-deleted related records
   * are also filtered (isDeleted = false on relations).
   */
  override async getById(
    id: string,
    relations?: (keyof TEntity)[],
  ): Promise<TEntity> {
    if (!id) throw new Error("id is required");

    // Always use QueryBuilder to ensure proper soft-delete filtering
    const builder = new PostgresFilterBuilder<TEntity>(
      { page: 1, limit: 1 },
      relations,
    );
    const qb = builder.buildQueryBuilder(this.ormRepo, "entity");
    qb.andWhere("entity.id = :id", { id });
    const entity = await qb.getOne();

    if (!entity) {
      throw new Error(
        `${this.constructor.name.replace("Service", "")} with id '${id}' not found`,
      );
    }
    return entity;
  }
}
