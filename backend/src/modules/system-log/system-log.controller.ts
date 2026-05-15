import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { SystemLogService } from "./system-log.service";
import { QueryLogDto } from "./dto/query-log.dto";

@Controller("system-logs")
export class SystemLogController {
  constructor(private readonly systemLogService: SystemLogService) {}

  @Post("query")
  @HttpCode(HttpStatus.OK)
  async query(@Body() dto: QueryLogDto) {
    return await this.systemLogService.query(dto);
  }
}
