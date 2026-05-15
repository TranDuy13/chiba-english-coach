import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { VocabularyReportEntity } from "./entities/report.entity";
import { VocabularyEntity } from "../vocabulary/entities/vocabulary.entity";
import { ReportService } from "./report.service";
import { ReportController } from "./report.controller";

@Module({
  imports: [
    TypeOrmModule.forFeature([VocabularyReportEntity, VocabularyEntity]),
  ],
  controllers: [ReportController],
  providers: [ReportService],
  exports: [ReportService],
})
export class ReportModule {}
