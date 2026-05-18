import { Body, Controller } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { ApiPost } from "../../common/decorators/api-post.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { JwtPayload } from "../../common/interfaces/jwt-payload.interface";

import { HangmanService } from "./hangman.service";
import { HangmanQueryDto, SubmitHangmanDto } from "./dto/hangman.dto";

/**
 * REST endpoints for the single-player Hangman game:
 * - submit a finished game (server recomputes the score)
 * - per-user history
 * - global aggregate leaderboard
 */
@ApiBearerAuth()
@ApiTags("hangman")
@Controller("hangman")
export class HangmanController {
  constructor(private readonly service: HangmanService) {}

  @ApiPost("submit")
  submit(@CurrentUser() user: JwtPayload, @Body() body: SubmitHangmanDto) {
    return this.service.submit(user.sub, body);
  }

  @ApiPost("history")
  history(@CurrentUser() user: JwtPayload, @Body() body: HangmanQueryDto) {
    return this.service.history(user.sub, body?.limit ?? 20);
  }

  @ApiPost("leaderboard")
  leaderboard(@Body() body: HangmanQueryDto) {
    return this.service.leaderboard(body?.limit ?? 20);
  }
}
