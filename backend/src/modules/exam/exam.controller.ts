import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";

import { ApiPost } from "../../common/decorators/api-post.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Allowanonymous } from "../../common/decorators/public.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { RolesGuard } from "../../common/guards/roles.guard";
import { ROLES } from "../../common/constants/role.constant";
import type { JwtPayload } from "../../common/interfaces/jwt-payload.interface";

import { ExamService } from "./exam.service";
import { GridFSService } from "../file/gridfs.service";
import {
  AnswerAttemptDto,
  ApplyTemplateDto,
  CreateExamDto,
  DeleteQuestionDto,
  DeleteSectionDto,
  ExamDto,
  LeaderboardDto,
  ListSectionsDto,
  StartAttemptDto,
  UpdateExamDto,
  UpsertQuestionDto,
  UpsertSectionDto,
} from "./dto/exam.dto";

@ApiBearerAuth()
@ApiTags("exam")
@Controller("exam")
@UseGuards(RolesGuard)
export class ExamController {
  constructor(
    private readonly service: ExamService,
    private readonly gridFs: GridFSService,
  ) {}

  // ── Catalog ───────────────────────────────────────────────────────────────

  /** Learner-facing list (only published exams). */
  @ApiPost("list")
  list(@Body() filter: ExamDto) {
    return this.service.listPublished(filter);
  }

  @ApiPost("getById")
  getById(@Body() body: { id: string }) {
    return this.service.getById(body.id);
  }

  // ── Admin CRUD ────────────────────────────────────────────────────────────

  @ApiPost("adminGetPage")
  @Roles(ROLES.ADMIN)
  adminGetPage(@Body() filter: ExamDto) {
    return this.service.getPage(filter);
  }

  @ApiPost("create")
  @Roles(ROLES.ADMIN)
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateExamDto) {
    return this.service.createExam(dto, user.sub);
  }

  @ApiPost("update")
  @Roles(ROLES.ADMIN)
  update(@Body() dto: UpdateExamDto) {
    return this.service.updateExam(dto);
  }

  @ApiPost("delete")
  @Roles(ROLES.ADMIN)
  async delete(@Body() body: { id: string }) {
    await this.service.delete(body.id);
    return { deleted: true };
  }

  // ── Attempt flow ──────────────────────────────────────────────────────────

  @ApiPost("startAttempt")
  start(@CurrentUser() user: JwtPayload, @Body() dto: StartAttemptDto) {
    return this.service.startAttempt(user.sub, dto.examId);
  }

  @ApiPost("getAttempt")
  getAttempt(
    @CurrentUser() user: JwtPayload,
    @Body() body: { attemptId: string },
  ) {
    return this.service.getAttemptForLearner(user.sub, body.attemptId);
  }

  @ApiPost("submitAttempt")
  submit(@CurrentUser() user: JwtPayload, @Body() dto: AnswerAttemptDto) {
    return this.service.submitAttempt(
      user.sub,
      dto.attemptId,
      dto.answers,
      dto.essayAnswers,
    );
  }

  @ApiPost("myAttempts")
  myAttempts(
    @CurrentUser() user: JwtPayload,
    @Body() body: { examId?: string },
  ) {
    return this.service.myAttempts(user.sub, body?.examId);
  }

  @ApiPost("leaderboard")
  leaderboard(@Body() dto: LeaderboardDto) {
    return this.service.leaderboard(dto.examId, dto.limit ?? 20);
  }

  // ── Section / Question authoring (admin) ──────────────────────────────────

  /**
   * List all sections + their questions for an exam. Used by both the admin
   * editor and the learner take page (questions are also returned but the
   * take page only consumes the structure for navigation — actual answer
   * tracking lives in the attempt entity).
   */
  @ApiPost("sections/list")
  async listSections(@Body() dto: ListSectionsDto) {
    const sections = await this.service.listSections(dto.examId);
    const questions = await this.service.listQuestionsBySections(
      sections.map((s) => s.id),
    );
    return { sections, questions };
  }

  @ApiPost("sections/upsert")
  @Roles(ROLES.ADMIN)
  upsertSection(@Body() dto: UpsertSectionDto) {
    return this.service.upsertSection(dto);
  }

  @ApiPost("sections/delete")
  @Roles(ROLES.ADMIN)
  async deleteSection(@Body() dto: DeleteSectionDto) {
    await this.service.deleteSection(dto);
    return { deleted: true };
  }

  @ApiPost("sections/applyTemplate")
  @Roles(ROLES.ADMIN)
  async applyTemplate(@Body() dto: ApplyTemplateDto) {
    await this.service.applyTemplate(dto.examId, dto.format);
    const sections = await this.service.listSections(dto.examId);
    return { sections };
  }

  @ApiPost("questions/upsert")
  @Roles(ROLES.ADMIN)
  upsertQuestion(@Body() dto: UpsertQuestionDto) {
    return this.service.upsertQuestion(dto);
  }

  @ApiPost("questions/delete")
  @Roles(ROLES.ADMIN)
  async deleteQuestion(@Body() dto: DeleteQuestionDto) {
    await this.service.deleteQuestion(dto);
    return { deleted: true };
  }

  // ── Audio asset (GridFS) ──────────────────────────────────────────────────

  /**
   * Upload an audio (mp3 / m4a / wav) file to GridFS. Returns a relative URL
   * the section editor stores into `exam_sections.audioUrl`.
   *
   * Multipart form-data with field `file`. Admin-only.
   */
  @Post("audio/upload")
  @Roles(ROLES.ADMIN)
  @UseInterceptors(FileInterceptor("file"))
  async uploadAudio(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      return { id: null, url: null };
    }
    const id = await this.gridFs.uploadSingleFile(file);
    return {
      id: id.toString(),
      url: `/api/v1/exam/audio/${id.toString()}`,
    };
  }

  /**
   * Stream an uploaded audio file by GridFS id.
   *
   * Anonymous-accessible so the browser's `<audio>` element can hit it
   * without bespoke headers. Ids are random ObjectIds so URLs are
   * effectively unguessable.
   */
  @Get("audio/:id")
  @Allowanonymous()
  streamAudio(@Param("id") id: string, @Res() res: Response) {
    return this.gridFs.streamFileById(id, res);
  }
}
