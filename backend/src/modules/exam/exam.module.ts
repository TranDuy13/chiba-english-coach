import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { ExamEntity } from "./entities/exam.entity";
import { ExamAttemptEntity } from "./entities/exam-attempt.entity";
import { ExamSectionEntity } from "./entities/exam-section.entity";
import { ExamQuestionEntity } from "./entities/exam-question.entity";
import { ExamService } from "./exam.service";
import { ExamController } from "./exam.controller";
import { VocabularyModule } from "../vocabulary/vocabulary.module";
import { FileModule } from "../file/file.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ExamEntity,
      ExamAttemptEntity,
      ExamSectionEntity,
      ExamQuestionEntity,
    ]),
    VocabularyModule,
    FileModule,
  ],
  controllers: [ExamController],
  providers: [ExamService],
  exports: [ExamService],
})
export class ExamModule {}
