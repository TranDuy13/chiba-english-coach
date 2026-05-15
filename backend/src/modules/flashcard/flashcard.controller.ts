import { Body, Controller } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { ApiPost } from "../../common/decorators/api-post.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { JwtPayload } from "../../common/interfaces/jwt-payload.interface";

import { FlashcardService } from "./flashcard.service";
import { AddDeckDto, GetDueDto, ReviewDto } from "./dto/flashcard.dto";

@ApiBearerAuth()
@ApiTags("flashcard")
@Controller("flashcard")
export class FlashcardController {
  constructor(private readonly service: FlashcardService) {}

  @ApiPost("due")
  due(@CurrentUser() user: JwtPayload, @Body() body: GetDueDto) {
    return this.service.getDue(user.sub, body?.limit ?? 20);
  }

  @ApiPost("add")
  add(@CurrentUser() user: JwtPayload, @Body() body: AddDeckDto) {
    return this.service.addToDeck(user.sub, body.vocabularyIds);
  }

  @ApiPost("review")
  review(@CurrentUser() user: JwtPayload, @Body() body: ReviewDto) {
    return this.service.review(user.sub, body.vocabularyId, body.result);
  }

  @ApiPost("stats")
  stats(@CurrentUser() user: JwtPayload) {
    return this.service.stats(user.sub);
  }

  /** Last N days of reviews (default 30) for the analytics chart. */
  @ApiPost("timeseries")
  timeseries(
    @CurrentUser() user: JwtPayload,
    @Body() body: { days?: number },
  ) {
    const days = Math.min(180, Math.max(7, body?.days ?? 30));
    return this.service.timeseries(user.sub, days);
  }

  /** Used by the onboarding flow if the learner has no deck yet. */
  @ApiPost("seed")
  async seed(
    @CurrentUser() user: JwtPayload,
    @Body() body: { sampleSize?: number },
  ) {
    const added = await this.service.seedDeckIfEmpty(
      user.sub,
      body?.sampleSize ?? 20,
    );
    return { added };
  }
}
