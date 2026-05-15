import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { Request, Response } from "express";
import { SystemLogService } from "src/modules/system-log/system-log.service";

// Shape returned by NestJS HttpException.getResponse()
interface HttpErrorBody {
  message?: string | string[];
  error?: string;
  statusCode?: number;
}

function extractMessage(
  errorResponse: string | HttpErrorBody,
  fallback = "An unexpected error occurred",
): string {
  if (typeof errorResponse === "string") {
    return errorResponse;
  }
  const { message } = errorResponse;
  if (Array.isArray(message)) {
    return message.join(", ");
  }
  return message ?? fallback;
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  constructor(private readonly systemLogService: SystemLogService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const errorResponse: string | HttpErrorBody =
      exception instanceof HttpException
        ? (exception.getResponse() as string | HttpErrorBody)
        : { message: "Internal server error" };

    const message = extractMessage(errorResponse);

    const stack = exception instanceof Error ? exception.stack : undefined;

    // 1. Console log via NestJS Logger
    try {
      this.logger.error(
        `[${status}] ${request.method} ${request.url} — ${message}`,
        stack,
      );
    } catch (e: unknown) {
      // NestJS Logger itself failed — fall back to process.stderr so the
      // original exception is never lost, even if the logger transport is broken
      this.logger.error(
        `[GlobalExceptionFilter] Logger.error threw: ${(e as Error)?.message}\n` +
          `Original exception [${status}]: ${message}\n`,
      );
    }

    // 2. Persist to MongoDB (non-blocking fire-and-forget)
    try {
      this.systemLogService.error({
        service: GlobalExceptionFilter.name,
        message,
        method: request.method,
        path: request.url,
        statusCode: status,
        ip: (request.headers["x-forwarded-for"] as string) ?? request.ip,
        requestId: request.headers["x-request-id"] as string,
        stack,
        meta: {
          body: request.body,
          userAgent: request.headers["user-agent"],
        },
      });
    } catch (e: unknown) {
      // systemLogService failed — fall back to stderr so the log is not silently lost
      process.stderr.write(
        `[GlobalExceptionFilter] systemLogService.error threw: ${(e as Error)?.message}\n` +
          `Original exception [${status}]: ${message}\n`,
      );
    }

    // 3. Return standardised error envelope
    response.status(status).json({
      success: false,
      statusCode: status,
      message,
      data: null,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
