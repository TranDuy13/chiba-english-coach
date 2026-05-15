import { Global, Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { AuditLog, AuditLogSchema } from "./audit-log.schema";
import { AuditLogService } from "./audit-log.service";

/**
 * AuditLogModule — @Global so any module can inject AuditLogService
 * without re-importing this module.
 *
 * Import once in AppModule (after MongoModule).
 */
@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AuditLog.name, schema: AuditLogSchema },
    ]),
  ],
  providers: [AuditLogService],
  exports: [AuditLogService],
})
export class AuditLogModule {}
