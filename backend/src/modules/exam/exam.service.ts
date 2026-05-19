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

import { ExamEntity, type ExamFormat } from "./entities/exam.entity";
import {
  AttemptStatus,
  ExamAttemptEntity,
  ExamQuestionSnapshot,
  ExamSectionSnapshot,
} from "./entities/exam-attempt.entity";
import { ExamSectionEntity } from "./entities/exam-section.entity";
import { ExamQuestionEntity } from "./entities/exam-question.entity";
import {
  CreateExamDto,
  DeleteQuestionDto,
  DeleteSectionDto,
  ExamDto,
  UpdateExamDto,
  UpsertQuestionDto,
  UpsertSectionDto,
} from "./dto/exam.dto";
import { EXAM_TEMPLATES } from "./exam.templates";
import { VocabularyService } from "../vocabulary/vocabulary.service";
import { VocabularyEntity } from "../vocabulary/entities/vocabulary.entity";

@Injectable()
export class ExamService extends BasePostgresService<ExamEntity, ExamDto> {
  constructor(
    @InjectRepository(ExamEntity) examRepo: Repository<ExamEntity>,
    @InjectRepository(ExamAttemptEntity)
    private readonly attemptRepo: Repository<ExamAttemptEntity>,
    @InjectRepository(ExamSectionEntity)
    private readonly sectionRepo: Repository<ExamSectionEntity>,
    @InjectRepository(ExamQuestionEntity)
    private readonly questionRepo: Repository<ExamQuestionEntity>,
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
    const format: ExamFormat = dto.format ?? "vocab";
    const exam = await this.ormRepo.save(
      this.ormRepo.create({
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        level: dto.level ?? "beginner",
        format,
        topic: dto.topic?.trim() || null,
        questionCount: dto.questionCount ?? 10,
        choicesPerQuestion: dto.choicesPerQuestion ?? 3,
        durationSec: dto.durationSec ?? 600,
        isPublished: dto.isPublished ?? true,
        authorId,
        isDeleted: false,
      }),
    );

    // Seed default section scaffolding for structured formats so the editor
    // opens to a useful starting point rather than an empty list.
    if (format !== "vocab") {
      await this.seedTemplateSections(exam.id, format);
    }

    return exam;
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
        ...(patch.format !== undefined ? { format: patch.format } : {}),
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

  // ── Section / Question authoring ────────────────────────────────────────────

  /**
   * Seed the standard section scaffolding for a given format.
   *
   * Idempotent on intent only: callers should ensure the target exam doesn't
   * already have sections, otherwise the seed will append on top of them.
   */
  private async seedTemplateSections(
    examId: string,
    format: ExamFormat,
  ): Promise<void> {
    const template = EXAM_TEMPLATES[format];
    if (!template.length) return;
    await this.sectionRepo.save(
      template.map((t, i) =>
        this.sectionRepo.create({
          examId,
          orderIndex: i,
          kind: t.kind,
          code: t.code,
          title: t.title,
          instructions: t.instructions,
          audioUrl: null,
          passage: null,
          isDeleted: false,
        }),
      ),
    );
  }

  async applyTemplate(examId: string, format: ExamFormat): Promise<void> {
    const exam = await this.ormRepo.findOne({
      where: { id: examId, isDeleted: false },
    });
    if (!exam) throw new NotFoundException("Exam not found");
    await this.ormRepo.update({ id: examId }, { format });
    await this.seedTemplateSections(examId, format);
  }

  async listSections(examId: string): Promise<ExamSectionEntity[]> {
    return this.sectionRepo.find({
      where: { examId, isDeleted: false },
      order: { orderIndex: "ASC", created: "ASC" },
    });
  }

  async listQuestionsBySections(
    sectionIds: string[],
  ): Promise<ExamQuestionEntity[]> {
    if (sectionIds.length === 0) return [];
    return this.questionRepo
      .createQueryBuilder("q")
      .where("q.sectionId IN (:...sectionIds)", { sectionIds })
      .andWhere("q.isDeleted = :d", { d: false })
      .orderBy("q.orderIndex", "ASC")
      .addOrderBy("q.created", "ASC")
      .getMany();
  }

  async upsertSection(dto: UpsertSectionDto): Promise<ExamSectionEntity> {
    const exam = await this.ormRepo.findOne({
      where: { id: dto.examId, isDeleted: false },
    });
    if (!exam) throw new NotFoundException("Exam not found");

    if (dto.id) {
      const existing = await this.sectionRepo.findOne({
        where: { id: dto.id, isDeleted: false },
      });
      if (!existing) throw new NotFoundException("Section not found");
      if (existing.examId !== dto.examId) {
        throw new BadRequestException("Section does not belong to this exam");
      }
      Object.assign(existing, {
        kind: dto.kind ?? existing.kind,
        code: dto.code ?? existing.code,
        title: dto.title.trim(),
        instructions: dto.instructions ?? existing.instructions,
        audioUrl: dto.audioUrl ?? existing.audioUrl,
        passage: dto.passage ?? existing.passage,
        orderIndex: dto.orderIndex ?? existing.orderIndex,
      });
      return this.sectionRepo.save(existing);
    }

    // New section — default orderIndex to "after the last one".
    const last = await this.sectionRepo
      .createQueryBuilder("s")
      .where("s.examId = :examId", { examId: dto.examId })
      .andWhere("s.isDeleted = :d", { d: false })
      .orderBy("s.orderIndex", "DESC")
      .getOne();
    const nextOrder =
      dto.orderIndex !== undefined
        ? dto.orderIndex
        : last
          ? last.orderIndex + 1
          : 0;

    return this.sectionRepo.save(
      this.sectionRepo.create({
        examId: dto.examId,
        kind: dto.kind ?? "reading",
        code: dto.code ?? null,
        title: dto.title.trim(),
        instructions: dto.instructions ?? null,
        audioUrl: dto.audioUrl ?? null,
        passage: dto.passage ?? null,
        orderIndex: nextOrder,
        isDeleted: false,
      }),
    );
  }

  async deleteSection(dto: DeleteSectionDto): Promise<void> {
    const section = await this.sectionRepo.findOne({
      where: { id: dto.id, isDeleted: false },
    });
    if (!section) throw new NotFoundException("Section not found");
    // Soft-delete the section and all its questions in one shot.
    await this.sectionRepo.update({ id: dto.id }, { isDeleted: true });
    await this.questionRepo
      .createQueryBuilder()
      .update()
      .set({ isDeleted: true })
      .where("sectionId = :sectionId", { sectionId: dto.id })
      .execute();
  }

  async upsertQuestion(dto: UpsertQuestionDto): Promise<ExamQuestionEntity> {
    const section = await this.sectionRepo.findOne({
      where: { id: dto.sectionId, isDeleted: false },
    });
    if (!section) throw new NotFoundException("Section not found");

    const kind = dto.kind ?? "mcq";
    const choices = kind === "mcq" ? (dto.choices ?? []) : [];
    const correctIndex = kind === "mcq" ? (dto.correctIndex ?? 0) : -1;
    if (kind === "mcq" && choices.length < 2) {
      throw new BadRequestException("Câu MCQ cần ít nhất 2 lựa chọn.");
    }
    if (
      kind === "mcq" &&
      (correctIndex < 0 || correctIndex >= choices.length)
    ) {
      throw new BadRequestException(
        "Đáp án đúng nằm ngoài danh sách lựa chọn.",
      );
    }

    if (dto.id) {
      const existing = await this.questionRepo.findOne({
        where: { id: dto.id, isDeleted: false },
      });
      if (!existing) throw new NotFoundException("Question not found");
      if (existing.sectionId !== dto.sectionId) {
        throw new BadRequestException(
          "Question does not belong to this section",
        );
      }
      Object.assign(existing, {
        kind,
        prompt: dto.prompt.trim(),
        choices,
        correctIndex,
        explanation: dto.explanation ?? existing.explanation,
        imageUrl: dto.imageUrl ?? existing.imageUrl,
        orderIndex: dto.orderIndex ?? existing.orderIndex,
      });
      return this.questionRepo.save(existing);
    }

    const last = await this.questionRepo
      .createQueryBuilder("q")
      .where("q.sectionId = :sectionId", { sectionId: dto.sectionId })
      .andWhere("q.isDeleted = :d", { d: false })
      .orderBy("q.orderIndex", "DESC")
      .getOne();
    const nextOrder =
      dto.orderIndex !== undefined
        ? dto.orderIndex
        : last
          ? last.orderIndex + 1
          : 0;

    return this.questionRepo.save(
      this.questionRepo.create({
        sectionId: dto.sectionId,
        kind,
        prompt: dto.prompt.trim(),
        choices,
        correctIndex,
        explanation: dto.explanation ?? null,
        imageUrl: dto.imageUrl ?? null,
        orderIndex: nextOrder,
        isDeleted: false,
      }),
    );
  }

  async deleteQuestion(dto: DeleteQuestionDto): Promise<void> {
    const existing = await this.questionRepo.findOne({
      where: { id: dto.id, isDeleted: false },
    });
    if (!existing) throw new NotFoundException("Question not found");
    await this.questionRepo.update({ id: dto.id }, { isDeleted: true });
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

    const { questions, sections } =
      exam.format === "vocab"
        ? await this.buildVocabAttempt(exam)
        : await this.buildStructuredAttempt(exam.id);

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + exam.durationSec * 1000);

    return this.attemptRepo.save(
      this.attemptRepo.create({
        userId,
        examId,
        questions,
        sections,
        answers: new Array(questions.length).fill(-1),
        essayAnswers: new Array(questions.length).fill(""),
        score: 0,
        correctCount: 0,
        status: "in_progress",
        startedAt,
        expiresAt,
        isDeleted: false,
      }),
    );
  }

  /** Legacy vocab-pool attempt (samples approved vocabularies). */
  private async buildVocabAttempt(exam: ExamEntity): Promise<{
    questions: ExamQuestionSnapshot[];
    sections: ExamSectionSnapshot[];
  }> {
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
    return { questions, sections: [] };
  }

  /** Structured (TOEIC/IELTS/custom) attempt: snapshot admin-authored sections. */
  private async buildStructuredAttempt(examId: string): Promise<{
    questions: ExamQuestionSnapshot[];
    sections: ExamSectionSnapshot[];
  }> {
    const sectionEntities = await this.listSections(examId);
    if (sectionEntities.length === 0) {
      throw new BadRequestException(
        "Bài thi chưa được soạn nội dung. Vui lòng quay lại sau.",
      );
    }

    const sections: ExamSectionSnapshot[] = sectionEntities.map((s) => ({
      sectionId: s.id,
      kind: s.kind,
      code: s.code,
      title: s.title,
      instructions: s.instructions,
      audioUrl: s.audioUrl,
      passage: s.passage,
    }));

    const questionEntities = await this.listQuestionsBySections(
      sectionEntities.map((s) => s.id),
    );
    const bySection = new Map<string, ExamQuestionEntity[]>();
    for (const q of questionEntities) {
      const arr = bySection.get(q.sectionId) ?? [];
      arr.push(q);
      bySection.set(q.sectionId, arr);
    }

    const questions: ExamQuestionSnapshot[] = [];
    sectionEntities.forEach((section, sectionIndex) => {
      const qs = bySection.get(section.id) ?? [];
      for (const q of qs) {
        questions.push({
          vocabularyId: null,
          questionId: q.id,
          sectionIndex,
          kind: q.kind,
          prompt: q.prompt,
          phonetic: null,
          choices: q.kind === "mcq" ? q.choices : [],
          correctIndex: q.kind === "mcq" ? q.correctIndex : -1,
          explanation: q.explanation,
          imageUrl: q.imageUrl,
        });
      }
    });

    if (questions.length === 0) {
      throw new BadRequestException(
        "Bài thi chưa có câu hỏi nào. Vui lòng quay lại sau.",
      );
    }

    return { questions, sections };
  }

  async submitAttempt(
    userId: string,
    attemptId: string,
    answers: number[],
    essayAnswers?: string[],
  ): Promise<ExamAttemptEntity> {
    const attempt = await this.attemptRepo.findOne({
      where: { id: attemptId, isDeleted: false },
    });
    if (!attempt) throw new NotFoundException("Attempt not found");
    if (attempt.userId !== userId)
      throw new ForbiddenException("Not your attempt");
    if (attempt.status !== "in_progress") return attempt;

    const now = new Date();
    const isExpired = attempt.expiresAt <= now;

    const total = attempt.questions.length;
    const finalAnswers = Array.from(
      { length: total },
      (_, i) => answers[i] ?? -1,
    );
    const finalEssays = Array.from(
      { length: total },
      (_, i) => essayAnswers?.[i] ?? attempt.essayAnswers?.[i] ?? "",
    );

    // Auto-grade only MCQ questions. Essay / speaking stay 0 and require
    // admin manual review (out of scope for this round — surfaced as
    // `essayAnswers` on the attempt entity).
    let correct = 0;
    let mcqTotal = 0;
    attempt.questions.forEach((q, i) => {
      if (q.kind === "mcq") {
        mcqTotal += 1;
        if (finalAnswers[i] === q.correctIndex) correct += 1;
      }
    });

    attempt.answers = finalAnswers;
    attempt.essayAnswers = finalEssays;
    attempt.correctCount = correct;
    attempt.score = Math.round(
      (correct / Math.max(1, mcqTotal || total)) * 100,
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
    if (attempt.userId !== userId)
      throw new ForbiddenException("Not your attempt");

    const reveal = attempt.status !== "in_progress";
    return {
      ...attempt,
      questions: attempt.questions.map((q) =>
        reveal
          ? q
          : ({
              ...q,
              correctIndex: -1,
              explanation: null,
            } as ExamQuestionSnapshot),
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
        questionId: null,
        sectionIndex: null,
        kind: "mcq",
        prompt: vocab.word,
        phonetic: vocab.phonetic,
        choices,
        correctIndex,
        explanation: null,
        imageUrl: null,
      };
    });
  }
}

export type { AttemptStatus };
