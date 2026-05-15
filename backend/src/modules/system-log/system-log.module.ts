import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { SystemLog, SystemLogSchema } from "./schemas/system-log.schema";
import { SystemLogService } from "./system-log.service";
import { SystemLogController } from "./system-log.controller";
import { RequestContextModule } from "src/common/request-context/request-context.module";

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SystemLog.name, schema: SystemLogSchema },
    ]),
    RequestContextModule,
  ],
  providers: [SystemLogService],
  controllers: [SystemLogController],
  exports: [SystemLogService],
})
export class SystemLogModule {}
