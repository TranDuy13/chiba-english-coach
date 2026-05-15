import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { FlashcardProgressEntity } from "./entities/flashcard-progress.entity";
import { FlashcardService } from "./flashcard.service";
import { FlashcardController } from "./flashcard.controller";
import { VocabularyModule } from "../vocabulary/vocabulary.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([FlashcardProgressEntity]),
    VocabularyModule,
  ],
  controllers: [FlashcardController],
  providers: [FlashcardService],
  exports: [FlashcardService],
})
export class FlashcardModule {}
