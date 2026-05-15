import { Body, Controller, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { ApiPost } from "../../common/decorators/api-post.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { RolesGuard } from "../../common/guards/roles.guard";
import { ROLES } from "../../common/constants/role.constant";
import type { JwtPayload } from "../../common/interfaces/jwt-payload.interface";

import { ExamService } from "./exam.service";
import {
  AnswerAttemptDto,
  CreateExamDto,
  ExamDto,
  LeaderboardDto,
  StartAttemptDto,
  UpdateExamDto,
} from "./dto/exam.dto";

@ApiBearerAuth()
@ApiTags("exam")
@Controller("exam")
@UseGuards(RolesGuard)
export class ExamController {
  constructor(private readonly service: ExamService) {}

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
    return this.service.submitAttempt(user.sub, dto.attemptId, dto.answers);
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
}
