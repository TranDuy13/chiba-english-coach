import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { ExamEntity } from "./entities/exam.entity";
import { ExamAttemptEntity } from "./entities/exam-attempt.entity";
import { ExamService } from "./exam.service";
import { ExamController } from "./exam.controller";
import { VocabularyModule } from "../vocabulary/vocabulary.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([ExamEntity, ExamAttemptEntity]),
    VocabularyModule,
  ],
  controllers: [ExamController],
  providers: [ExamService],
  exports: [ExamService],
})
export class ExamModule {}
