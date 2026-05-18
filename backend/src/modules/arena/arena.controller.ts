import { Body, Controller } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { ApiPost } from "../../common/decorators/api-post.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { JwtPayload } from "../../common/interfaces/jwt-payload.interface";

import { ArenaService } from "./arena.service";
import { UserService, type PublicUser } from "../user/user.service";

/**
 * REST endpoints for non-realtime arena features:
 * - per-user match history
 * - global ELO leaderboard
 *
 * Live gameplay (queue / answer / question) still flows through `ArenaGateway`
 * via Socket.IO events — that's intentional: keep one transport per concern.
 */
@ApiBearerAuth()
@ApiTags("arena")
@Controller("arena")
export class ArenaController {
  constructor(
    private readonly arenaService: ArenaService,
    private readonly userService: UserService,
  ) {}

  @ApiPost("history")
  history(
    @CurrentUser() user: JwtPayload,
    @Body() body: { limit?: number },
  ) {
    return this.arenaService.history(user.sub, body?.limit ?? 20);
  }

  @ApiPost("leaderboard")
  leaderboard(@Body() body: { limit?: number }): Promise<PublicUser[]> {
    return this.userService.arenaLeaderboard(body?.limit ?? 20);
  }
}
