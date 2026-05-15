import { NotFoundException } from "@nestjs/common";
import {
  DeepPartial,
  FindOptionsWhere,
  QueryDeepPartialEntity,
  Repository,
} from "typeorm";

import { AuditEntity } from "../../entities/audit.entity";
import {
  BaseFilterOptions,
  IBaseRepository,
} from "../interfaces/base-repository.interface";
import { PaginatedResult } from "../interfaces/paginated-result.interface";
import { PostgresFilterBuilder } from "./postgres-filter.builder";

/**
 * Generic TypeORM repository implementing IBaseRepository.
 * T must extend AuditEntity so audit fields (isDeleted, deletedBy, etc.)
 * are known at compile time.
 */
export class BasePostgresRepository<
  T extends AuditEntity,
> implements IBaseRepository<T> {
  constructor(protected readonly ormRepo: Repository<T>) {}

  // ── Create ────────────────────────────────────────────────────────────────

  async create(data: Partial<T>, createdBy?: string): Promise<T> {
    const entity = this.ormRepo.create({
      ...data,
      ...(createdBy ? { createdBy } : {}),
      isDeleted: false,
    } as DeepPartial<T>);
    return this.ormRepo.save(entity);
  }

  async createMany(data: Partial<T>[], createdBy?: string): Promise<T[]> {
    const entities = data.map((d) =>
      this.ormRepo.create({
        ...d,
        ...(createdBy ? { createdBy } : {}),
        isDeleted: false,
      } as DeepPartial<T>),
    );
    return this.ormRepo.save(entities);
  }

  // ── Read ──────────────────────────────────────────────────────────────────

  async findById(id: string): Promise<T | null> {
    return this.ormRepo.findOne({
      where: { id, isDeleted: false } as unknown as FindOptionsWhere<T>,
    });
  }

  async findOneBy(where: Record<string, unknown>): Promise<T | null> {
    return this.ormRepo.findOne({
      where: { ...where, isDeleted: false } as FindOptionsWhere<T>,
    });
  }

  async findAll(filter: BaseFilterOptions = {}): Promise<T[]> {
    const opts = new PostgresFilterBuilder<T>(filter).build();
    delete opts.skip;
    delete opts.take;
    opts.where = { ...opts.where, isDeleted: false } as FindOptionsWhere<T>;
    return this.ormRepo.find(opts);
  }

  async findPage(filter: BaseFilterOptions): Promise<PaginatedResult<T>> {
    const { page = 1, limit = 20 } = filter;
    const opts = new PostgresFilterBuilder<T>(filter).build();
    const [items, total] = await this.ormRepo.findAndCount(opts);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // ── Update ────────────────────────────────────────────────────────────────

  async update(id: string, data: Partial<T>, updatedBy?: string): Promise<T> {
    const payload: Partial<AuditEntity> & Partial<T> = {
      ...data,
      ...(updatedBy ? { modifiedBy: updatedBy } : {}),
      modified: new Date(),
    };

    const result = await this.ormRepo.update(
      { id, isDeleted: false } as unknown as FindOptionsWhere<T>,
      payload as unknown as QueryDeepPartialEntity<T>,
    );

    if (!result.affected || result.affected === 0)
      throw new NotFoundException(`Record with id '${id}' not found`);

    return (await this.findById(id))!;
  }

  async updateMany(
    ids: string[],
    data: Partial<T>,
    updatedBy?: string,
  ): Promise<number> {
    if (ids.length === 0) return 0;

    const payload: Partial<AuditEntity> & Partial<T> = {
      ...data,
      ...(updatedBy ? { modifiedBy: updatedBy } : {}),
      modified: new Date(),
    };

    const result = await this.ormRepo.update(
      ids,
      payload as unknown as QueryDeepPartialEntity<T>,
    );

    return result.affected ?? 0;
  }

  // ── Soft Delete ───────────────────────────────────────────────────────────

  async delete(id: string, deletedBy?: string): Promise<void> {
    const payload: Partial<AuditEntity> = {
      isDeleted: true,
      deleted: new Date(),
      ...(deletedBy ? { deletedBy } : {}),
    };

    const result = await this.ormRepo.update(
      { id, isDeleted: false } as unknown as FindOptionsWhere<T>,
      payload as unknown as QueryDeepPartialEntity<T>,
    );

    if (!result.affected || result.affected === 0)
      throw new NotFoundException(`Record with id '${id}' not found`);
  }

  async deleteMany(ids: string[], deletedBy?: string): Promise<number> {
    if (ids.length === 0) return 0;

    const payload: Partial<AuditEntity> = {
      isDeleted: true,
      deleted: new Date(),
      ...(deletedBy ? { deletedBy } : {}),
    };

    const result = await this.ormRepo.update(
      ids,
      payload as unknown as QueryDeepPartialEntity<T>,
    );

    return result.affected ?? 0;
  }

  // ── Escape hatch ──────────────────────────────────────────────────────────
}
