import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { FindOptionsWhere, Repository } from "typeorm";

import { BasePostgresService } from "../../common/base/base-postgres.service";
import { RequestContextService } from "../../common/request-context/request-context.service";
import { AuditLogService } from "../../common/audit/audit-log.service";

import { ExamEntity } from "./entities/exam.entity";
import {
  AttemptStatus,
  ExamAttemptEntity,
  ExamQuestionSnapshot,
} from "./entities/exam-attempt.entity";
import { CreateExamDto, ExamDto, UpdateExamDto } from "./dto/exam.dto";
import { VocabularyService } from "../vocabulary/vocabulary.service";
import { VocabularyEntity } from "../vocabulary/entities/vocabulary.entity";

@Injectable()
export class ExamService extends BasePostgresService<ExamEntity, ExamDto> {
  constructor(
    @InjectRepository(ExamEntity) examRepo: Repository<ExamEntity>,
    @InjectRepository(ExamAttemptEntity)
    private readonly attemptRepo: Repository<ExamAttemptEntity>,
    private readonly vocabularyService: VocabularyService,
    requestContext: RequestContextService,
    auditLog: AuditLogService,
  ) {
    super(
      examRepo,
      requestContext,
      { enabled: true, entityName: "Exam" },
      auditLog,
    );
  }

  protected override buildPageFilter(filter: ExamDto) {
    return super
      .buildPageFilter(filter)
      .withSearchFields(["title", "description"])
      .withWhere({
        ...(filter.level ? { level: filter.level } : {}),
        ...(typeof filter.isPublished === "boolean"
          ? { isPublished: filter.isPublished }
          : {}),
      } as FindOptionsWhere<ExamEntity>);
  }

  // ── Admin CRUD ──────────────────────────────────────────────────────────────

  async createExam(dto: CreateExamDto, authorId: string): Promise<ExamEntity> {
    return this.ormRepo.save(
      this.ormRepo.create({
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        level: dto.level ?? "beginner",
        topic: dto.topic?.trim() || null,
        questionCount: dto.questionCount ?? 10,
        choicesPerQuestion: dto.choicesPerQuestion ?? 3,
        durationSec: dto.durationSec ?? 600,
        isPublished: dto.isPublished ?? true,
        authorId,
        isDeleted: false,
      }),
    );
  }

  async updateExam(dto: UpdateExamDto): Promise<ExamEntity> {
    const { id, ...patch } = dto;
    await this.ormRepo.update(
      { id, isDeleted: false },
      {
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        ...(patch.description !== undefined
          ? { description: patch.description?.trim() || null }
          : {}),
        ...(patch.level !== undefined ? { level: patch.level } : {}),
        ...(patch.topic !== undefined
          ? { topic: patch.topic?.trim() || null }
          : {}),
        ...(patch.questionCount !== undefined
          ? { questionCount: patch.questionCount }
          : {}),
        ...(patch.choicesPerQuestion !== undefined
          ? { choicesPerQuestion: patch.choicesPerQuestion }
          : {}),
        ...(patch.durationSec !== undefined
          ? { durationSec: patch.durationSec }
          : {}),
        ...(patch.isPublished !== undefined
          ? { isPublished: patch.isPublished }
          : {}),
      },
    );
    const updated = await this.ormRepo.findOne({
      where: { id, isDeleted: false },
    });
    if (!updated) throw new NotFoundException("Exam not found");
    return updated;
  }

  // ── Learner flow ────────────────────────────────────────────────────────────

  async listPublished(filter: ExamDto) {
    return this.getPage({ ...filter, isPublished: true });
  }

  async startAttempt(
    userId: string,
    examId: string,
  ): Promise<ExamAttemptEntity> {
    const exam = await this.ormRepo.findOne({
      where: { id: examId, isDeleted: false },
    });
    if (!exam) throw new NotFoundException("Exam not found");
    if (!exam.isPublished) throw new ForbiddenException("Exam not published");

    // Reuse an active attempt if the learner has one for this exam.
    const existing = await this.attemptRepo.findOne({
      where: {
        userId,
        examId,
        status: "in_progress",
        isDeleted: false,
      },
    });
    if (existing && existing.expiresAt > new Date()) return existing;

    const pool = await this.vocabularyService.sampleApproved(
      Math.max(exam.questionCount, exam.questionCount * 3),
      { topic: exam.topic ?? undefined, level: exam.level },
    );
    if (pool.length < exam.questionCount) {
      throw new BadRequestException(
        "Không đủ từ vựng đã duyệt để tạo bài thi này.",
      );
    }

    const questions = this.buildQuestions(
      pool.slice(0, exam.questionCount),
      pool,
      exam.choicesPerQuestion,
    );

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + exam.durationSec * 1000);

    return this.attemptRepo.save(
      this.attemptRepo.create({
        userId,
        examId,
        questions,
        answers: new Array(questions.length).fill(-1),
        score: 0,
        correctCount: 0,
        status: "in_progress",
        startedAt,
        expiresAt,
        isDeleted: false,
      }),
    );
  }

  async submitAttempt(
    userId: string,
    attemptId: string,
    answers: number[],
  ): Promise<ExamAttemptEntity> {
    const attempt = await this.attemptRepo.findOne({
      where: { id: attemptId, isDeleted: false },
    });
    if (!attempt) throw new NotFoundException("Attempt not found");
    if (attempt.userId !== userId) throw new ForbiddenException("Not your attempt");
    if (attempt.status !== "in_progress") return attempt;

    const now = new Date();
    const isExpired = attempt.expiresAt <= now;

    const finalAnswers = Array.from(
      { length: attempt.questions.length },
      (_, i) => answers[i] ?? -1,
    );

    let correct = 0;
    attempt.questions.forEach((q, i) => {
      if (finalAnswers[i] === q.correctIndex) correct += 1;
    });

    attempt.answers = finalAnswers;
    attempt.correctCount = correct;
    attempt.score = Math.round(
      (correct / Math.max(1, attempt.questions.length)) * 100,
    );
    attempt.status = isExpired ? "expired" : "submitted";
    attempt.submittedAt = now;

    return this.attemptRepo.save(attempt);
  }

  async myAttempts(userId: string, examId?: string) {
    const qb = this.attemptRepo
      .createQueryBuilder("a")
      .where("a.userId = :userId", { userId })
      .andWhere("a.isDeleted = :d", { d: false })
      .orderBy("a.created", "DESC")
      .limit(50);
    if (examId) qb.andWhere("a.examId = :examId", { examId });
    return qb.getMany();
  }

  async leaderboard(examId: string, limit = 20) {
    return this.attemptRepo
      .createQueryBuilder("a")
      .leftJoinAndSelect("a.user", "u", "u.isDeleted = :d2", { d2: false })
      .where("a.examId = :examId", { examId })
      .andWhere("a.isDeleted = :d", { d: false })
      .andWhere("a.status IN (:...st)", { st: ["submitted", "expired"] })
      .orderBy("a.score", "DESC")
      .addOrderBy("a.submittedAt", "ASC")
      .limit(limit)
      .getMany();
  }

  /** Pull the learner-safe view of an attempt (no correctIndex leakage). */
  async getAttemptForLearner(userId: string, attemptId: string) {
    const attempt = await this.attemptRepo.findOne({
      where: { id: attemptId, isDeleted: false },
    });
    if (!attempt) throw new NotFoundException("Attempt not found");
    if (attempt.userId !== userId) throw new ForbiddenException("Not your attempt");

    const reveal = attempt.status !== "in_progress";
    return {
      ...attempt,
      questions: attempt.questions.map((q) =>
        reveal
          ? q
          : {
              vocabularyId: q.vocabularyId,
              prompt: q.prompt,
              phonetic: q.phonetic,
              choices: q.choices,
              correctIndex: -1 as const,
            },
      ),
    };
  }

  private buildQuestions(
    selected: VocabularyEntity[],
    pool: VocabularyEntity[],
    choicesPerQuestion: number,
  ): ExamQuestionSnapshot[] {
    return selected.map((vocab) => {
      const distractors = pool
        .filter((v) => v.id !== vocab.id && v.meaning !== vocab.meaning)
        .sort(() => Math.random() - 0.5)
        .slice(0, Math.max(1, choicesPerQuestion - 1))
        .map((v) => v.meaning);

      const choices = [...distractors, vocab.meaning].sort(
        () => Math.random() - 0.5,
      );
      const correctIndex = choices.indexOf(vocab.meaning);

      return {
        vocabularyId: vocab.id,
        prompt: vocab.word,
        phonetic: vocab.phonetic,
        choices,
        correctIndex,
      };
    });
  }
}

export type { AttemptStatus };
