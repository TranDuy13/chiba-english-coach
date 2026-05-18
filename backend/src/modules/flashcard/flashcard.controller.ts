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
    const days = Math.min(366, Math.max(7, body?.days ?? 30));
    return this.service.timeseries(user.sub, days);
  }

  /** Paginated list of mastered cards (for the "Đã thuộc" tab). */
  @ApiPost("mastered")
  mastered(
    @CurrentUser() user: JwtPayload,
    @Body() body: { page?: number; limit?: number },
  ) {
    return this.service.mastered(
      user.sub,
      body?.page ?? 1,
      Math.min(200, body?.limit ?? 50),
    );
  }

  /** All cards in the learner's deck — used by the "Toàn deck" tab. */
  @ApiPost("deck")
  deck(
    @CurrentUser() user: JwtPayload,
    @Body()
    body: {
      page?: number;
      limit?: number;
      status?: "due" | "learning" | "mastered";
    },
  ) {
    return this.service.allInDeck(user.sub, {
      page: body?.page ?? 1,
      limit: Math.min(200, body?.limit ?? 50),
      status: body?.status,
    });
  }

  /** Reset selected mastered cards back to box 1 — "Học lại". */
  @ApiPost("relearn")
  async relearn(
    @CurrentUser() user: JwtPayload,
    @Body() body: { vocabularyIds: string[] },
  ) {
    const updated = await this.service.relearn(
      user.sub,
      body?.vocabularyIds ?? [],
    );
    return { updated };
  }

  /**
   * Build a ready-to-study queue from the given vocabularyIds.
   * Used by the notebook "Ôn tập" button to push items into StudyMode.
   */
  @ApiPost("studyVocabs")
  studyVocabs(
    @CurrentUser() user: JwtPayload,
    @Body() body: { vocabularyIds: string[] },
  ) {
    return this.service.studyVocabularies(user.sub, body?.vocabularyIds ?? []);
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
