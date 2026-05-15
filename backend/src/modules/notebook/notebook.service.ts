import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { NotebookItemEntity } from "./entities/notebook-item.entity";

@Injectable()
export class NotebookService {
  constructor(
    @InjectRepository(NotebookItemEntity)
    private readonly repo: Repository<NotebookItemEntity>,
  ) {}

  async list(
    userId: string,
    page = 1,
    limit = 20,
  ): Promise<{ items: NotebookItemEntity[]; total: number; page: number; limit: number; totalPages: number }> {
    const [items, total] = await this.repo
      .createQueryBuilder("n")
      .leftJoinAndSelect("n.vocabulary", "v", "v.isDeleted = :d", { d: false })
      .where("n.userId = :userId", { userId })
      .andWhere("n.isDeleted = :d2", { d2: false })
      .orderBy("n.created", "DESC")
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async add(
    userId: string,
    vocabularyId: string,
    note?: string,
  ): Promise<NotebookItemEntity> {
    const existing = await this.repo.findOne({
      where: { userId, vocabularyId, isDeleted: false },
    });
    if (existing) throw new ConflictException("Already in notebook");

    const entity = this.repo.create({
      userId,
      vocabularyId,
      note: note?.trim() || null,
      isDeleted: false,
    });
    return this.repo.save(entity);
  }

  async remove(userId: string, vocabularyId: string): Promise<void> {
    const result = await this.repo.update(
      { userId, vocabularyId, isDeleted: false },
      { isDeleted: true, deleted: new Date() },
    );
    if (!result.affected) throw new NotFoundException("Notebook item not found");
  }

  async hasFavorite(userId: string, vocabularyId: string): Promise<boolean> {
    const count = await this.repo.count({
      where: { userId, vocabularyId, isDeleted: false },
    });
    return count > 0;
  }
}
