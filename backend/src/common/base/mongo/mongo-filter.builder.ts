import type { QueryFilter, QueryOptions, SortOrder } from "mongoose";
import { BaseFilterOptions } from "../interfaces/base-repository.interface";

export interface MongoQueryConfig<T> {
  filter: QueryFilter<T>;
  options: QueryOptions<T>;
  skip: number;
  limit: number;
  populate?: Record<string, unknown>[];
}

/**
 * Fluent builder that constructs Mongoose filter + query options.
 *
 * Automatically injects `isDeleted: false` in all queries.
 * Supports $regex search across multiple fields, date range, sorting, and pagination.
 *
 * @example
 * const { filter, options, skip, limit } = new MongoFilterBuilder<CategoryDocument>(filter)
 *   .withSearchFields(['name', 'description'])
 *   .build();
 * const [items, total] = await Promise.all([
 *   model.find(filter, null, options).skip(skip).limit(limit).lean(),
 *   model.countDocuments(filter),
 * ]);
 */
export class MongoFilterBuilder<T> {
  private readonly opts: BaseFilterOptions;
  private readonly relations: string[] = [];
  private extraFilter: QueryFilter<T> = {};
  private searchFields: string[] = [];

  constructor(opts: BaseFilterOptions = {}, relations: string[] = []) {
    this.opts = opts;
    this.relations = relations;
  }

  /** Specify searchable fields (case-insensitive $regex). */
  withSearchFields(fields: string[]): this {
    this.searchFields = fields;
    return this;
  }

  /** Merge additional, domain-specific filter conditions (AND semantics). */
  withFilter(conditions: QueryFilter<T>): this {
    this.extraFilter = { ...this.extraFilter, ...conditions };
    return this;
  }

  /**
   * Get populate options for relations with soft-delete filtering.
   * When relations are requested, adds `isDeleted: false` filter to the lookup.
   *
   * @note For MongoDB populate operations, add this to the relation queries
   */
  getPopulateOptions(): Record<string, unknown>[] {
    return this.relations.map((relation) => ({
      path: relation,
      match: { isDeleted: false }, // Filter deleted documents from related collections
    }));
  }

  /**
   * Build the Mongoose filter and options.
   * Always includes `isDeleted: false`.
   *
   * When relations are provided, automatically includes populate options
   * with soft-delete filtering (isDeleted: false on related documents).
   */
  build(): MongoQueryConfig<T> {
    const {
      page = 1,
      limit = 20,
      search,
      sortBy = "created",
      sortOrder = "DESC",
      fromDate,
      toDate,
      dateField = "created",
    } = this.opts;

    const skip = (page - 1) * limit;

    // ── Base filter: never return deleted documents ───────────────────────────
    const filter: QueryFilter<T> = {
      isDeleted: false,
      ...this.extraFilter,
    };

    // ── Date range ────────────────────────────────────────────────────────────
    if (fromDate || toDate) {
      const range: Record<string, Date> = {};
      if (fromDate) range["$gte"] = fromDate;
      if (toDate) range["$lte"] = toDate;
      (filter as Record<string, unknown>)[dateField] = range;
    }

    // ── Full-text search via $regex across multiple fields ────────────────────
    const fields =
      this.searchFields.length > 0
        ? this.searchFields
        : (this.opts.searchFields ?? []);

    if (search && fields.length > 0) {
      const regex = new RegExp(
        search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i",
      );
      (filter as Record<string, unknown>)["$or"] = fields.map((field) => ({
        [field]: { $regex: regex },
      }));
    }

    const mongoSortOrder: SortOrder = sortOrder === "ASC" ? 1 : -1;

    const options: QueryOptions<T> = {
      sort: { [sortBy]: mongoSortOrder },
      lean: true,
    };

    return {
      filter,
      options,
      skip,
      limit,
      populate: this.getPopulateOptions(),
    };
  }
}
