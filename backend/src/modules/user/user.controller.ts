import { Body, Controller, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { ApiPost } from "../../common/decorators/api-post.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { RolesGuard } from "../../common/guards/roles.guard";
import { ROLES } from "../../common/constants/role.constant";
import type { JwtPayload } from "../../common/interfaces/jwt-payload.interface";

import { UserService, type PublicUser } from "./user.service";
import { UserDto } from "./dto/user.dto";

@ApiBearerAuth()
@ApiTags("users")
@Controller("users")
@UseGuards(RolesGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  /** Currently authenticated user profile. */
  @ApiPost("me")
  async me(@CurrentUser() user: JwtPayload): Promise<PublicUser> {
    const entity = await this.userService.getById(user.sub);
    return UserService.toPublic(entity);
  }

  /** Public leaderboard — any authenticated user. */
  @ApiPost("leaderboard")
  leaderboard(@Body() body: { limit?: number }): Promise<PublicUser[]> {
    return this.userService.leaderboard(body?.limit ?? 20);
  }

  /** Update profile fields (self). */
  @ApiPost("updateMe")
  async updateMe(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UserDto,
  ): Promise<PublicUser> {
    const { email: _email, role: _role, ...patch } = dto;
    const updated = await this.userService.update(user.sub, patch);
    return UserService.toPublic(updated);
  }

  /** Admin: list users paginated. */
  @ApiPost("getPage")
  @Roles(ROLES.ADMIN)
  async getPage(@Body() filter: UserDto) {
    const page = await this.userService.getPage(filter);
    return { ...page, items: page.items.map(UserService.toPublic) };
  }
}
