import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { VocabularyEntity } from "./entities/vocabulary.entity";
import { VocabularyService } from "./vocabulary.service";
import { VocabularyController } from "./vocabulary.controller";
import { UserModule } from "../user/user.module";
import { NotebookModule } from "../notebook/notebook.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([VocabularyEntity]),
    UserModule,
    NotebookModule,
  ],
  controllers: [VocabularyController],
  providers: [VocabularyService],
  exports: [VocabularyService],
})
export class VocabularyModule {}
