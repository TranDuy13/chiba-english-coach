import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe, Logger } from "@nestjs/common";
import { IoAdapter } from "@nestjs/platform-socket.io";
import { ConfigService } from "@nestjs/config";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import { ResponseInterceptor } from "./common/interceptors/response.interceptor";
import { GlobalExceptionFilter } from "./common/filters/global-exception.filter";
import { SystemLogService } from "./modules/system-log/system-log.service";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ["error", "warn", "log", "debug", "verbose"],
  });

  const configService = app.get(ConfigService);
  const systemLogService = app.get(SystemLogService);
  const logger = new Logger("Bootstrap");

  // ── Global prefix ──────────────────────────────────────────────────────────
  app.setGlobalPrefix("api/v1");

  // ── CORS ───────────────────────────────────────────────────────────────────
  app.enableCors({
    origin: process.env.CORS_ORIGIN ?? "*",
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "x-request-id",
      "x-api-key",
    ],
  });

  // ── Validation pipe ────────────────────────────────────────────────────────
  // whitelist: strips unknown properties from DTOs
  // forbidNonWhitelisted: throws 400 if unknown properties are present
  // transform: auto-casts primitives and class instances
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // ── Response interceptor (standard envelope) ───────────────────────────────
  app.useGlobalInterceptors(new ResponseInterceptor());

  // ── Exception filter (logs to MongoDB) ────────────────────────────────────
  // Must use app.get() because useGlobalFilters() is outside the DI container
  app.useGlobalFilters(new GlobalExceptionFilter(systemLogService));

  // ── Swagger (non-production only) ──────────────────────────────────────────
  if (configService.get<string>("app.env") !== "production") {
    const swaggerConfig = new DocumentBuilder()
      .setTitle("Esign Extension API")
      .setDescription("API documentation for the Esign Extension backend")
      .setVersion("1.0")
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup("api/docs", app, document);
    logger.log(
      `Swagger docs available at: http://localhost:${configService.get<number>("app.port", 3000)}/api/docs`,
    );
  }

  // ── Socket.IO adapter ──────────────────────────────────────────────────────
  app.useWebSocketAdapter(new IoAdapter(app));

  // ── Start ──────────────────────────────────────────────────────────────────
  const port = configService.get<number>("app.port", 3000);
  await app.listen(port);
  logger.log(`Application running on: http://localhost:${port}/api/v1`);
  logger.log(`Environment: ${configService.get<string>("app.env")}`);
}

bootstrap().catch((err) => {
  console.error("Fatal error during bootstrap:", err);
  process.exit(1);
});
