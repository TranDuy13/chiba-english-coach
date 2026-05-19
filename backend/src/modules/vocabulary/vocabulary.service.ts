import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { FindOptionsWhere, Repository } from "typeorm";

import { BasePostgresService } from "../../common/base/base-postgres.service";
import { RequestContextService } from "../../common/request-context/request-context.service";
import { AuditLogService } from "../../common/audit/audit-log.service";
import { ROLES, type Role } from "../../common/constants/role.constant";
import { UserService } from "../user/user.service";
import { NotebookService } from "../notebook/notebook.service";

import {
  VocabularyEntity,
  type VocabularyStatus,
} from "./entities/vocabulary.entity";
import { CreateVocabularyDto, VocabularyDto } from "./dto/vocabulary.dto";

/** Contribution points awarded per approval / revoked per rejection. */
export const CONTRIBUTION_POINTS_PER_APPROVE = 1;

export type ModerateAction = "approve" | "reject" | "hide" | "restore";

@Injectable()
export class VocabularyService extends BasePostgresService<
  VocabularyEntity,
  VocabularyDto
> {
  constructor(
    @InjectRepository(VocabularyEntity) repo: Repository<VocabularyEntity>,
    private readonly userService: UserService,
    private readonly notebookService: NotebookService,
    requestContext: RequestContextService,
    auditLog: AuditLogService,
  ) {
    super(
      repo,
      requestContext,
      { enabled: true, entityName: "Vocabulary" },
      auditLog,
    );
  }

  protected override buildPageFilter(filter: VocabularyDto) {
    return super
      .buildPageFilter(filter)
      .withSearchFields(["word", "meaning", "example", "topic"])
      .withWhere({
        ...(filter.level ? { level: filter.level } : {}),
        ...(filter.topic ? { topic: filter.topic } : {}),
        ...(filter.status ? { status: filter.status } : {}),
      } as FindOptionsWhere<VocabularyEntity>);
  }

  /**
   * Authenticated user creates a vocabulary entry.
   *
   * Default status depends on the actor role:
   * - **admin** → `approved` (instantly public, no contribution point — admins
   *   curate the catalog, they don't compete on the contributor leaderboard).
   * - **user** → `pending` (queues into the moderation backlog). Contribution
   *   points are awarded only when an admin approves.
   */
  async insertRange(
    dto: CreateVocabularyDto[],
    authorId: string,
    authorRole: Role,
  ): Promise<VocabularyEntity[]> {
    // Dùng map để biến mảng DTO thành một mảng các Promise
    const promises = dto.map((element) =>
      this.createForUser(element, authorId, authorRole),
    );

    // Đợi tất cả các Promise hoàn thành và trả về mảng kết quả
    return await Promise.all(promises);
  }
  async createForUser(
    dto: CreateVocabularyDto,
    authorId: string,
    authorRole: Role,
  ): Promise<VocabularyEntity> {
    const initialStatus: VocabularyStatus =
      authorRole === ROLES.ADMIN ? "approved" : "pending";
    const saved = await this.ormRepo.save(
      this.ormRepo.create({
        ...dto,
        word: dto.word.trim(),
        meaning: dto.meaning.trim(),
        level: dto.level ?? "beginner",
        status: initialStatus,
        reportCount: 0,
        authorId,
        isDeleted: false,
      }),
    );

    // Auto-pin the new contribution into the author's personal notebook so it
    // is immediately discoverable while they wait for moderation. Idempotent —
    // swallow conflicts (e.g. retried request) so the contribute flow never
    // fails because of an already-existing notebook row.
    try {
      await this.notebookService.add(authorId, saved.id, "Đóng góp của tôi");
    } catch {
      /* ignore — already in notebook */
    }

    return saved;
  }

  /**
   * Admin moderation: transition status + reconcile contributor points.
   *
   * Points logic (only counts the *delta* against `approved`):
   * - was not approved → `approved` ⇒ +1 to author
   * - was `approved` → not approved ⇒ -1 from author
   * - all other transitions ⇒ no point change
   */
  async moderate(
    vocabularyId: string,
    action: ModerateAction,
  ): Promise<VocabularyEntity> {
    const vocab = await this.ormRepo.findOne({
      where: { id: vocabularyId, isDeleted: false },
    });
    if (!vocab) throw new NotFoundException("Vocabulary not found");

    const next: VocabularyStatus =
      action === "approve"
        ? "approved"
        : action === "reject"
          ? "rejected"
          : action === "hide"
            ? "hidden"
            : "approved"; // restore

    const wasApproved = vocab.status === "approved";
    const willBeApproved = next === "approved";

    vocab.status = next;
    await this.ormRepo.save(vocab);

    if (vocab.authorId) {
      if (!wasApproved && willBeApproved) {
        await this.userService.incrementContribution(
          vocab.authorId,
          CONTRIBUTION_POINTS_PER_APPROVE,
        );
      } else if (wasApproved && !willBeApproved) {
        await this.userService.incrementContribution(
          vocab.authorId,
          -CONTRIBUTION_POINTS_PER_APPROVE,
        );
      }
    }

    return vocab;
  }

  /** Override soft-delete so we can also decrement the contributor's points. */
  override async delete(id: string): Promise<void> {
    const vocab = await this.ormRepo.findOne({
      where: { id, isDeleted: false },
    });
    if (!vocab) throw new NotFoundException("Vocabulary not found");
    const wasApproved = vocab.status === "approved";
    await super.delete(id);
    if (wasApproved && vocab.authorId) {
      await this.userService.incrementContribution(
        vocab.authorId,
        -CONTRIBUTION_POINTS_PER_APPROVE,
      );
    }
  }

  /**
   * Random sample of approved vocabulary rows.
   *
   * Use `excludeIds` to bias the result away from words the caller has
   * already shown to the user recently (e.g. Arena keeps a per-player
   * "seen lately" set so consecutive matches don't keep recycling the
   * same words).
   */
  async sampleApproved(
    limit: number,
    opts: {
      topic?: string;
      level?: string;
      excludeIds?: string[];
    } = {},
  ): Promise<VocabularyEntity[]> {
    const qb = this.ormRepo
      .createQueryBuilder("v")
      .where("v.isDeleted = :d", { d: false })
      .andWhere("v.status = :s", { s: "approved" });

    if (opts.topic) qb.andWhere("v.topic = :t", { t: opts.topic });
    if (opts.level) qb.andWhere("v.level = :l", { l: opts.level });
    if (opts.excludeIds && opts.excludeIds.length > 0) {
      qb.andWhere("v.id NOT IN (:...excludeIds)", {
        excludeIds: opts.excludeIds,
      });
    }

    return qb.orderBy("RANDOM()").limit(limit).getMany();
  }

  /**
   * Counts grouped by status (admin moderation dashboard).
   *
   * Returns the count of each {@link VocabularyStatus} plus an "all" total.
   * Statuses with zero rows are still returned (as 0) so the UI can show a
   * stable tab layout without conditionals.
   */
  async getStatusCounts(): Promise<Record<VocabularyStatus | "all", number>> {
    const rows = await this.ormRepo
      .createQueryBuilder("v")
      .select("v.status", "status")
      .addSelect("COUNT(*)", "count")
      .where("v.isDeleted = :d", { d: false })
      .groupBy("v.status")
      .getRawMany<{ status: VocabularyStatus; count: string }>();

    const result: Record<VocabularyStatus | "all", number> = {
      all: 0,
      pending: 0,
      approved: 0,
      hidden: 0,
      rejected: 0,
    };
    for (const row of rows) {
      const n = Number(row.count) || 0;
      result[row.status] = n;
      result.all += n;
    }
    return result;
  }

  async findByIds(ids: string[]): Promise<VocabularyEntity[]> {
    if (ids.length === 0) return [];
    return this.ormRepo
      .createQueryBuilder("v")
      .where("v.id IN (:...ids)", { ids })
      .andWhere("v.isDeleted = :d", { d: false })
      .getMany();
  }
}
