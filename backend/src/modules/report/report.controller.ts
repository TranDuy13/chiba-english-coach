import { Body, Controller, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { ApiPost } from "../../common/decorators/api-post.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { RolesGuard } from "../../common/guards/roles.guard";
import { ROLES } from "../../common/constants/role.constant";
import type { JwtPayload } from "../../common/interfaces/jwt-payload.interface";

import { ReportService } from "./report.service";
import {
  CreateReportDto,
  ListReportsDto,
  UpdateReportStatusDto,
} from "./dto/report.dto";

@ApiBearerAuth()
@ApiTags("report")
@Controller("report")
@UseGuards(RolesGuard)
export class ReportController {
  constructor(private readonly service: ReportService) {}

  /** Any authenticated learner can report a vocabulary. */
  @ApiPost("create")
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateReportDto) {
    return this.service.report(user.sub, dto);
  }

  /** Admin moderation queue. */
  @ApiPost("list")
  @Roles(ROLES.ADMIN)
  list(@Body() filter: ListReportsDto) {
    return this.service.listForAdmin(filter);
  }

  @ApiPost("resolve")
  @Roles(ROLES.ADMIN)
  resolve(@Body() dto: UpdateReportStatusDto) {
    return this.service.updateStatus(dto.reportId, dto.status);
  }
}
