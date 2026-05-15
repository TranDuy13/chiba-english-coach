import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsInt,
  IsIn,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
} from "class-validator";
import { Type } from "class-transformer";

/**
 * BaseRequestDto — shared base for all module DTOs.
 *
 * Bundles the most common query/filter fields so every module DTO
 * inherits them without duplication.
 *
 * Architecture constraint: ALL endpoints use HTTP POST, so pagination
 * and filter parameters live in the request body (not query string).
 *
 * Modules extend this class and add domain-specific fields:
 * @example
 * export class CategoryDto extends BaseRequestDto {
 *   @IsOptional() @IsString() name?: string;
 *   @IsOptional() @IsBoolean() isActive?: boolean;
 * }
 */
export class BaseRequestDto {
  // ── Identity ─────────────────────────────────────────────────────────────

  @ApiPropertyOptional({
    description: "Primary key — required for get/update/delete",
    format: "uuid",
  })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiPropertyOptional({
    description: "List of primary keys — required for bulk operations",
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsUUID("4", { each: true })
  ids?: string[];

  // ── Pagination ────────────────────────────────────────────────────────────

  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: "Page number (1-based)",
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({
    example: 20,
    minimum: 1,
    maximum: 100,
    description: "Items per page",
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(100)
  @Type(() => Number)
  limit?: number = 20;

  // ── Search & Sort ─────────────────────────────────────────────────────────

  @ApiPropertyOptional({
    description: "Full-text search term (applied across searchable fields)",
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @ApiPropertyOptional({ description: "Field name to sort by" })
  @IsOptional()
  @IsString()
  sortBy?: string;

  @ApiPropertyOptional({ enum: ["ASC", "DESC"], default: "DESC" })
  @IsOptional()
  @IsIn(["ASC", "DESC"])
  sortOrder?: "ASC" | "DESC" = "DESC";

  // ── Date range ────────────────────────────────────────────────────────────

  @ApiPropertyOptional({
    description: "Filter records created/modified after this date",
    type: String,
    format: "date-time",
  })
  @IsOptional()
  @Type(() => Date)
  fromDate?: Date;

  @ApiPropertyOptional({
    description: "Filter records created/modified before this date",
    type: String,
    format: "date-time",
  })
  @IsOptional()
  @Type(() => Date)
  toDate?: Date;
}

/**
 * @deprecated Use BaseRequestDto instead.
 * Kept for backwards compatibility with existing modules.
 */
export class PaginationDto extends BaseRequestDto {}
