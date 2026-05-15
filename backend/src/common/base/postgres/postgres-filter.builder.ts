import {
  Repository,
  SelectQueryBuilder,
  FindManyOptions,
  FindOptionsOrder,
  FindOptionsWhere,
  ILike,
  Between,
  MoreThanOrEqual,
  LessThanOrEqual,
} from "typeorm";
import { BaseFilterOptions } from "../interfaces/base-repository.interface";

/**
 * Fluent builder that constructs TypeORM query options for PostgreSQL.
 *
 * Automatically injects `isDeleted = false` in all queries.
 * Supports search (case-insensitive ILIKE), date range, sorting, and pagination.
 *
 * @example
 * const opts = new PostgresFilterBuilder<CategoryEntity>(filter)
 *   .withSearchFields(['name', 'description'])
 *   .build();
 * const [items, total] = await repo.findAndCount(opts);
 */
export class PostgresFilterBuilder<T extends object> {
  private readonly options: BaseFilterOptions;
  private readonly relations: (keyof T)[] = [];
  private extraWhere: FindOptionsWhere<T> = {};
  private searchFields: string[] = [];

  constructor(options: BaseFilterOptions = {}, relations: (keyof T)[] = []) {
    this.options = options;
    this.relations = relations;
  }
  /**
   * Apply soft-delete filter to relations.
   * Ensures that only documents with isDeleted = false are loaded
   * for all relation joins (supports nested relations).
   */
  private applyRelationSoftDelete<E extends object>(
    qb: SelectQueryBuilder<E>,
    alias: string,
    relations: string[] = [],
  ): SelectQueryBuilder<E> {
    relations.forEach((relationPath) => {
      const parts = relationPath.split("."); // support nested relation
      let parentAlias = alias;

      parts.forEach((part, index) => {
        const relationAlias = parts.slice(0, index + 1).join("_");
        const paramName = `isDeleted_${relationAlias}`;

        qb.leftJoinAndSelect(
          `${parentAlias}.${part}`,
          relationAlias,
          `${relationAlias}.isDeleted = :${paramName}`,
          { [paramName]: false },
        );

        parentAlias = relationAlias;
      });
    });

    return qb;
  }
  /**
   * Specify which entity fields to search against when `filter.search` is set.
   * Overrides `filter.searchFields` if provided here.
   */
  withSearchFields(fields: string[]): this {
    this.searchFields = fields;
    return this;
  }

  /**
   * Merge additional, domain-specific where conditions.
   * Merged with AND semantics alongside the base conditions.
   */
  withWhere(conditions: FindOptionsWhere<T>): this {
    this.extraWhere = { ...this.extraWhere, ...conditions };
    return this;
  }

  /**
   * Build FindManyOptions for repo.findAndCount() / repo.find().
   * Always includes `isDeleted: false`.
   *
   * @deprecated For queries with relations, use buildQueryBuilder() instead
   * to ensure proper soft-delete filtering on relations.
   */
  build(): FindManyOptions<T> {
    const {
      page = 1,
      limit = 20,
      search,
      sortBy = "created",
      sortOrder = "DESC",
      fromDate,
      toDate,
      dateField = "created",
    } = this.options;

    const skip = (page - 1) * limit;

    // ── Base where: never return deleted records ──────────────────────────────
    const baseWhere: Record<string, unknown> = {
      isDeleted: false,
      ...this.extraWhere,
    };

    // ── Date range ────────────────────────────────────────────────────────────
    if (fromDate && toDate) {
      baseWhere[dateField] = Between(fromDate, toDate);
    } else if (fromDate) {
      baseWhere[dateField] = MoreThanOrEqual(fromDate);
    } else if (toDate) {
      baseWhere[dateField] = LessThanOrEqual(toDate);
    }

    // ── Full-text search (ILIKE across multiple fields) ───────────────────────
    const fields =
      this.searchFields.length > 0
        ? this.searchFields
        : (this.options.searchFields ?? []);

    let where: FindOptionsWhere<T> | FindOptionsWhere<T>[];

    if (search && fields.length > 0) {
      // One OR condition per searchable field
      where = fields.map((field) => ({
        ...baseWhere,
        [field]: ILike(`%${search}%`),
      })) as FindOptionsWhere<T>[];
    } else {
      where = baseWhere as FindOptionsWhere<T>;
    }

    return {
      where,
      skip,
      take: limit,
      order: { [sortBy]: sortOrder } as unknown as FindOptionsOrder<T>,
    };
  }

  /**
   * Build a raw SelectQueryBuilder for more complex queries
   * (joins, subqueries, GROUP BY, etc.).
   *
   * Always applies `alias.isDeleted = false`.
   */
  buildQueryBuilder<E extends object>(
    repo: Repository<E>,
    alias: string,
  ): SelectQueryBuilder<E> {
    const {
      page = 1,
      limit = 20,
      search,
      sortBy = "created",
      sortOrder = "DESC",
      fromDate,
      toDate,
      dateField = "created",
    } = this.options;

    const skip = (page - 1) * limit;

    let qb = repo
      .createQueryBuilder(alias)
      .where(`${alias}.isDeleted = :isDeleted`, { isDeleted: false })
      .orderBy(`${alias}.${sortBy}`, sortOrder)
      .skip(skip)
      .take(limit);

    if (fromDate) {
      qb.andWhere(`${alias}.${dateField} >= :fromDate`, { fromDate });
    }
    if (toDate) {
      qb.andWhere(`${alias}.${dateField} <= :toDate`, { toDate });
    }

    const fields =
      this.searchFields.length > 0
        ? this.searchFields
        : (this.options.searchFields ?? []);

    if (search && fields.length > 0) {
      const conditions = fields
        .map((f, i) => `${alias}.${f} ILIKE :search${i}`)
        .join(" OR ");
      const params = Object.fromEntries(
        fields.map((_, i) => [`search${i}`, `%${search}%`]),
      );
      qb.andWhere(`(${conditions})`, params);
    }
    qb = this.applyRelationSoftDelete(qb, alias, this.relations as string[]);

    return qb as unknown as SelectQueryBuilder<E>;
  }
}
