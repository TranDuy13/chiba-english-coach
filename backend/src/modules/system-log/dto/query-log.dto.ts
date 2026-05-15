import {
  IsDateString,
  IsEnum,
  IsInt,
  IsIP,
  IsOptional,
  IsPositive,
  IsString,
} from "class-validator";
import { Type } from "class-transformer";
import { LogLevel } from "../schemas/system-log.schema";
import { PaginationDto } from "src/common/dto/base-request.dto";

export class QueryLogDto extends PaginationDto {
  // ── Core filters ──────────────────────────────────────────────────────────

  @IsEnum(LogLevel)
  @IsOptional()
  level?: LogLevel;

  /** Partial match — 'auth' matches 'AuthService', 'auth-controller', etc. */
  @IsString()
  @IsOptional()
  service?: string;

  // ── HTTP context filters ───────────────────────────────────────────────────

  @IsString()
  @IsOptional()
  method?: string;

  /** Partial match on URL path */
  @IsString()
  @IsOptional()
  path?: string;

  @IsInt()
  @IsPositive()
  @IsOptional()
  @Type(() => Number)
  statusCode?: number;

  // ── Identity filters ───────────────────────────────────────────────────────

  @IsIP()
  @IsOptional()
  ip?: string;

  /** Partial match on email or user ID */
  @IsString()
  @IsOptional()
  user?: string;

  @IsString()
  @IsOptional()
  requestId?: string;

  // ── Date range ────────────────────────────────────────────────────────────

  /** ISO 8601 — inclusive lower bound on createdAt */
  @IsDateString()
  @IsOptional()
  from?: string;

  /** ISO 8601 — inclusive upper bound on createdAt */
  @IsDateString()
  @IsOptional()
  to?: string;
}
