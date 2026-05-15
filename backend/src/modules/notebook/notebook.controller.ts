import { Body, Controller } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { ApiPost } from "../../common/decorators/api-post.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { JwtPayload } from "../../common/interfaces/jwt-payload.interface";

import { NotebookService } from "./notebook.service";
import { AddFavoriteDto, ListFavoritesDto } from "./dto/notebook.dto";

@ApiBearerAuth()
@ApiTags("notebook")
@Controller("notebook")
export class NotebookController {
  constructor(private readonly service: NotebookService) {}

  @ApiPost("list")
  list(@CurrentUser() user: JwtPayload, @Body() body: ListFavoritesDto) {
    return this.service.list(user.sub, body?.page ?? 1, body?.limit ?? 20);
  }

  @ApiPost("add")
  add(@CurrentUser() user: JwtPayload, @Body() body: AddFavoriteDto) {
    return this.service.add(user.sub, body.vocabularyId, body.note);
  }

  @ApiPost("remove")
  async remove(
    @CurrentUser() user: JwtPayload,
    @Body() body: { vocabularyId: string },
  ) {
    await this.service.remove(user.sub, body.vocabularyId);
    return { removed: true };
  }

  @ApiPost("has")
  async has(
    @CurrentUser() user: JwtPayload,
    @Body() body: { vocabularyId: string },
  ) {
    const exists = await this.service.hasFavorite(user.sub, body.vocabularyId);
    return { exists };
  }
}
