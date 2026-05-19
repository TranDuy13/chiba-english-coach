import { Body, Controller, ParseArrayPipe, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { ApiPost } from "../../common/decorators/api-post.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { RolesGuard } from "../../common/guards/roles.guard";
import { ROLES } from "../../common/constants/role.constant";
import type { JwtPayload } from "../../common/interfaces/jwt-payload.interface";

import { ModerateAction, VocabularyService } from "./vocabulary.service";
import {
  CreateVocabularyDto,
  UpdateVocabularyDto,
  VocabularyDto,
} from "./dto/vocabulary.dto";

@ApiBearerAuth()
@ApiTags("vocabulary")
@Controller("vocabulary")
@UseGuards(RolesGuard)
export class VocabularyController {
  constructor(private readonly service: VocabularyService) {}

  /** Public-style listing for the learner library (any authenticated user). */
  @ApiPost("getPage")
  getPage(@Body() filter: VocabularyDto) {
    // Default: only show approved entries to regular users.
    return this.service.getPage({
      ...filter,
      status: filter.status ?? "approved",
    });
  }

  @ApiPost("getById/:id")
  getById(@Body() body: { id: string }) {
    return this.service.getById(body.id);
  }

  /** Admin-only: counts grouped by status for the moderation dashboard. */
  @ApiPost("statusCounts")
  @Roles(ROLES.ADMIN)
  statusCounts() {
    return this.service.getStatusCounts();
  }

  /** Sample N random approved words (used by flashcard onboarding). */
  @ApiPost("sample")
  sample(@Body() body: { limit?: number; topic?: string; level?: string }) {
    return this.service.sampleApproved(body?.limit ?? 20, {
      topic: body?.topic,
      level: body?.level,
    });
  }

  /** Any authenticated user can contribute. */
  @ApiPost("create")
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateVocabularyDto) {
    return this.service.createForUser(dto, user.sub, user.role);
  }
  @ApiPost("insertRange")
  insertRange(
    @CurrentUser() user: JwtPayload,
    @Body(new ParseArrayPipe({ items: CreateVocabularyDto }))
    dto: CreateVocabularyDto[], // Thêm ParseArrayPipe ở đây
  ) {
    return this.service.insertRange(dto, user.sub, user.role);
  }

  /** Admin-only updates. */
  @ApiPost("update/:id")
  @Roles(ROLES.ADMIN)
  update(@Body() body: UpdateVocabularyDto) {
    const { id, ...changes } = body;
    return this.service.update(id, changes);
  }

  /** Admin moderation: approve / reject / hide / restore. */
  @ApiPost("moderate")
  @Roles(ROLES.ADMIN)
  moderate(@Body() body: { id: string; action: ModerateAction }) {
    return this.service.moderate(body.id, body.action);
  }

  @ApiPost("delete/:id")
  @Roles(ROLES.ADMIN)
  async delete(@Body() body: { id: string }) {
    await this.service.delete(body.id);
    return { deleted: true };
  }
}
