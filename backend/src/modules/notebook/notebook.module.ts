import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { NotebookItemEntity } from "./entities/notebook-item.entity";
import { NotebookService } from "./notebook.service";
import { NotebookController } from "./notebook.controller";

@Module({
  imports: [TypeOrmModule.forFeature([NotebookItemEntity])],
  controllers: [NotebookController],
  providers: [NotebookService],
  exports: [NotebookService],
})
export class NotebookModule {}
