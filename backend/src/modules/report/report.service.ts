import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { VocabularyEntity } from "../vocabulary/entities/vocabulary.entity";
import {
  ReportStatus,
  VocabularyReportEntity,
} from "./entities/report.entity";
import { CreateReportDto, ListReportsDto } from "./dto/report.dto";

/** Number of unique open reports that auto-hides the vocabulary. */
export const REPORT_HIDE_THRESHOLD = 5;

@Injectable()
export class ReportService {
  constructor(
    @InjectRepository(VocabularyReportEntity)
    private readonly repo: Repository<VocabularyReportEntity>,
    @InjectRepository(VocabularyEntity)
    private readonly vocabRepo: Repository<VocabularyEntity>,
  ) {}

  async report(
    userId: string,
    dto: CreateReportDto,
  ): Promise<{ created: boolean; reportCount: number; hidden: boolean }> {
    const vocab = await this.vocabRepo.findOne({
      where: { id: dto.vocabularyId, isDeleted: false },
    });
    if (!vocab) throw new NotFoundException("Vocabulary not found");

    const existing = await this.repo.findOne({
      where: { userId, vocabularyId: dto.vocabularyId, isDeleted: false },
    });
    if (existing) {
      throw new ConflictException("Bạn đã báo cáo từ này rồi");
    }

    await this.repo.save(
      this.repo.create({
        userId,
        vocabularyId: dto.vocabularyId,
        reason: dto.reason,
        detail: dto.detail?.trim() || null,
        status: "open",
        isDeleted: false,
      }),
    );

    // Recount open reports atomically and flip status if needed.
    const reportCount = await this.repo.count({
      where: {
        vocabularyId: dto.vocabularyId,
        status: "open",
        isDeleted: false,
      },
    });

    const hidden = reportCount >= REPORT_HIDE_THRESHOLD;
    await this.vocabRepo.update(
      { id: dto.vocabularyId },
      {
        reportCount,
        ...(hidden ? { status: "hidden" as const } : {}),
      },
    );

    return { created: true, reportCount, hidden };
  }

  async listForAdmin(filter: ListReportsDto) {
    const { page = 1, limit = 20, status } = filter;
    const qb = this.repo
      .createQueryBuilder("r")
      .leftJoinAndSelect("r.vocabulary", "v", "v.isDeleted = :d", { d: false })
      .leftJoinAndSelect("r.user", "u", "u.isDeleted = :d2", { d2: false })
      .where("r.isDeleted = :d3", { d3: false })
      .orderBy("r.created", "DESC")
      .skip((page - 1) * limit)
      .take(limit);
    if (status) qb.andWhere("r.status = :status", { status });

    const [items, total] = await qb.getManyAndCount();
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async updateStatus(
    reportId: string,
    nextStatus: ReportStatus,
  ): Promise<VocabularyReportEntity> {
    const report = await this.repo.findOne({
      where: { id: reportId, isDeleted: false },
    });
    if (!report) throw new NotFoundException("Report not found");
    report.status = nextStatus;
    await this.repo.save(report);

    // Recount and reconcile vocab status.
    const reportCount = await this.repo.count({
      where: {
        vocabularyId: report.vocabularyId,
        status: "open",
        isDeleted: false,
      },
    });
    const vocab = await this.vocabRepo.findOne({
      where: { id: report.vocabularyId, isDeleted: false },
    });
    if (vocab) {
      const shouldBeHidden = reportCount >= REPORT_HIDE_THRESHOLD;
      vocab.reportCount = reportCount;
      if (shouldBeHidden && vocab.status !== "hidden") vocab.status = "hidden";
      if (!shouldBeHidden && vocab.status === "hidden") vocab.status = "approved";
      await this.vocabRepo.save(vocab);
    }

    return report;
  }
}
