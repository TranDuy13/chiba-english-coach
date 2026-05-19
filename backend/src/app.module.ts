import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { JwtModule } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import { ConfigModule } from "./config/config.module";
import { PostgresModule } from "./database/postgres/postgres.module";
import { MongoModule } from "./database/mongo/mongo.module";
import { RedisModule } from "./redis/redis.module";
import { AuditLogModule } from "./common/audit/audit-log.module";
import { SocketModule } from "./socket/socket.module";
import { RequestContextModule } from "./common/request-context/request-context.module";
import { RequestContextMiddleware } from "./common/request-context/request-context.middleware";
import { ApiKeyGuard } from "./common/guards/api-key.guard";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { SystemLogModule } from "./modules/system-log/system-log.module";
import { UserModule } from "./modules/user/user.module";
import { AuthModule } from "./modules/auth/auth.module";
import { VocabularyModule } from "./modules/vocabulary/vocabulary.module";
import { FlashcardModule } from "./modules/flashcard/flashcard.module";
import { NotebookModule } from "./modules/notebook/notebook.module";
import { SeedModule } from "./modules/seed/seed.module";
import { ReportModule } from "./modules/report/report.module";
import { ExamModule } from "./modules/exam/exam.module";
import { ArenaModule } from "./modules/arena/arena.module";
import { HangmanModule } from "./modules/hangman/hangman.module";
import { FileModule } from "./modules/file/file.module";

@Module({
  imports: [
    // ── Infrastructure (order matters: Config must be first) ──────────────
    ConfigModule, // @nestjs/config — loads .env, provides ConfigService globally
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>("jwt.secret"),
      }),
    }),
    RequestContextModule, // AsyncLocalStorage request context (@Global)
    PostgresModule, // TypeORM — PostgreSQL connection
    MongoModule, // Mongoose — MongoDB connection
    RedisModule, // ioredis — Redis (@Global, no re-import needed in features)
    SystemLogModule, // MongoDB-backed logging service
    AuditLogModule, // @Global — field-level audit log (MongoDB)

    // ── Transport ─────────────────────────────────────────────────────────
    SocketModule, // Socket.IO gateway
    // ── Feature modules ───────────────────────────────────────────────────
    UserModule,
    AuthModule,
    VocabularyModule,
    FlashcardModule,
    NotebookModule,
    ReportModule,
    ExamModule,
    ArenaModule,
    HangmanModule,
    FileModule,
    SeedModule,
  ],
  providers: [
    // ── Global guards (run on every route; @Public() bypasses both) ───────
    {
      provide: APP_GUARD,
      useClass: ApiKeyGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Runs before guards — soft-decodes JWT to populate request context for logging
    consumer.apply(RequestContextMiddleware).forRoutes("*");
  }
}
