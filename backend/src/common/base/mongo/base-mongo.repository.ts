/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { NotFoundException } from "@nestjs/common";
import { Types } from "mongoose";
import type { Document, Model, QueryFilter } from "mongoose";

import {
  BaseFilterOptions,
  IBaseRepository,
} from "../interfaces/base-repository.interface";
import { PaginatedResult } from "../interfaces/paginated-result.interface";
import { MongoFilterBuilder, MongoQueryConfig } from "./mongo-filter.builder";
import { AuditSchema } from "../../entities/audit.schema";

/**
 * Generic Mongoose repository implementing IBaseRepository.
 * isDeleted: false is automatically injected in ALL read operations.
 */
export class BaseMongoRepository<
  T extends Document & AuditSchema,
> implements IBaseRepository<T> {
  constructor(protected readonly model: Model<T>) {}

  // ── Create ────────────────────────────────────────────────────────────────

  async create(data: Partial<T>, createdBy?: string): Promise<T> {
    const doc = new this.model({
      ...data,
      ...(createdBy ? { createdBy } : {}),
      isDeleted: false,
    });
    return doc.save();
  }

  async createMany(data: Partial<T>[], createdBy?: string): Promise<T[]> {
    const docs = data.map((d) => ({
      ...d,
      ...(createdBy ? { createdBy } : {}),
      isDeleted: false,
    }));
    return this.model.insertMany(docs) as unknown as Promise<T[]>;
  }

  // ── Read ──────────────────────────────────────────────────────────────────

  async findById(id: string): Promise<T | null> {
    if (!Types.ObjectId.isValid(id) && !/^[0-9a-fA-F-]{36}$/.test(id))
      return null;
    const filter = { _id: id, isDeleted: false } as unknown as QueryFilter<T>;
    return this.model.findOne(filter).lean().exec() as Promise<T | null>;
  }

  async findOneBy(where: Record<string, unknown>): Promise<T | null> {
    return this.model
      .findOne(where as QueryFilter<T>)
      .lean()
      .exec();
  }

  async findAll(filter: BaseFilterOptions = {}): Promise<T[]> {
    const { filter: mongoFilter, options }: MongoQueryConfig<T> =
      new MongoFilterBuilder<T>(filter).build();
    return this.model.find(mongoFilter, null, options).lean().exec();
  }

  async findPage(filter: BaseFilterOptions): Promise<PaginatedResult<T>> {
    const { page = 1, limit = 20 } = filter;
    const {
      filter: mongoFilter,
      options,
      skip,
    } = new MongoFilterBuilder<T>(filter).build();

    const [items, total] = await Promise.all([
      this.model
        .find(mongoFilter, null, options)
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.model.countDocuments(mongoFilter).exec(),
    ]);

    return {
      items: items as unknown as T[],
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // ── Update ────────────────────────────────────────────────────────────────

  async update(id: string, data: Partial<T>, updatedBy?: string): Promise<T> {
    const filter = { _id: id, isDeleted: false } as unknown as QueryFilter<T>;
    const updated = await this.model
      .findOneAndUpdate(
        filter,
        {
          $set: {
            ...data,
            ...(updatedBy ? { modifiedBy: updatedBy } : {}),
            modified: new Date(),
          },
        },
        { new: true, lean: true },
      )
      .exec();
    if (!updated)
      throw new NotFoundException(`Record with id '${id}' not found`);
    return updated as T;
  }

  async updateMany(
    ids: string[],
    data: Partial<T>,
    updatedBy?: string,
  ): Promise<number> {
    if (ids.length === 0) return 0;
    const filter: QueryFilter<T> = {
      _id: { $in: ids },
      isDeleted: false,
    };
    const result = await this.model
      .updateMany(filter, {
        $set: {
          ...data,
          ...(updatedBy ? { modifiedBy: updatedBy } : {}),
          modified: new Date(),
        },
      })
      .exec();
    return result.modifiedCount;
  }

  // ── Soft Delete ───────────────────────────────────────────────────────────

  async delete(id: string, deletedBy?: string): Promise<void> {
    const filter: QueryFilter<T> = { _id: id, isDeleted: false };
    const result = await this.model
      .updateOne(filter, {
        $set: {
          isDeleted: true,
          deleted: new Date(),
          ...(deletedBy ? { deletedBy } : {}),
        },
      })
      .exec();
    if (result.matchedCount === 0)
      throw new NotFoundException(`Record with id '${id}' not found`);
  }

  async deleteMany(ids: string[], deletedBy?: string): Promise<number> {
    if (ids.length === 0) return 0;
    const filter: QueryFilter<T> = {
      _id: { $in: ids },
      isDeleted: false,
    };
    const result = await this.model
      .updateMany(filter, {
        $set: {
          isDeleted: true,
          deleted: new Date(),
          ...(deletedBy ? { deletedBy } : {}),
        },
      })
      .exec();
    return result.modifiedCount;
  }
}
