import { PaginatedResult } from "./paginated-result.interface";

/**
 * Shared filter options supported by both PostgreSQL and MongoDB base repositories.
 * Extend this in module-specific DTOs to add domain filters.
 */
export interface BaseFilterOptions {
  page?: number;
  limit?: number;
  search?: string;
  /** Fields to search across when `search` is provided. */
  searchFields?: string[];
  sortBy?: string;
  sortOrder?: "ASC" | "DESC";
  fromDate?: Date;
  toDate?: Date;
  /** Date field to apply fromDate/toDate range on. Defaults to 'created'. */
  dateField?: string;
}

/**
 * Database-agnostic repository contract.
 * Both BasePostgresRepository and BaseMongoRepository implement this interface.
 * isDeleted = false is automatically injected in ALL read queries.
 */
export interface IBaseRepository<T> {
  /** Insert one record. createdBy is auto-populated from RequestContext when omitted. */
  create(data: Partial<T>, createdBy?: string): Promise<T>;

  /** Bulk insert. Atomic in Mongo (insertMany), batched in TypeORM. */
  createMany(data: Partial<T>[], createdBy?: string): Promise<T[]>;

  /** Find by primary key; returns null if not found or soft-deleted. */
  findById(id: string): Promise<T | null>;

  /** Find a single record by arbitrary WHERE criteria (no isDeleted guard injected). */
  findOneBy(where: Record<string, unknown>): Promise<T | null>;

  /** Return all non-deleted records matching the filter. */
  findAll(filter?: BaseFilterOptions): Promise<T[]>;

  /** Paginated query. Automatically appends isDeleted=false. */
  findPage(filter: BaseFilterOptions): Promise<PaginatedResult<T>>;

  /**
   * Update a single record by id.
   * Returns the updated entity/document.
   */
  update(id: string, data: Partial<T>, updatedBy?: string): Promise<T>;

  /**
   * Bulk update. Returns the number of affected rows/documents.
   */
  updateMany(
    ids: string[],
    data: Partial<T>,
    updatedBy?: string,
  ): Promise<number>;

  /**
   * Soft-delete: sets isDeleted=true, deleted=now, deletedBy=actor.
   * Does NOT physically remove the row/document.
   */
  delete(id: string, deletedBy?: string): Promise<void>;

  /**
   * Bulk soft-delete. Returns the count of updated records.
   */
  deleteMany(ids: string[], deletedBy?: string): Promise<number>;
}
