import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import type { ReportReason, ReportStatus } from "../entities/report.entity";

const REASONS: ReportReason[] = [
  "incorrect",
  "offensive",
  "spam",
  "duplicate",
  "other",
];

const STATUSES: ReportStatus[] = ["open", "resolved", "dismissed"];

export class CreateReportDto {
  @ApiProperty()
  @IsUUID("4")
  vocabularyId!: string;

  @ApiProperty({ enum: REASONS })
  @IsIn(REASONS)
  reason!: ReportReason;

  @ApiPropertyOptional({ maxLength: 400 })
  @IsOptional()
  @IsString()
  @MaxLength(400)
  detail?: string;
}

export class ListReportsDto {
  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ enum: STATUSES })
  @IsOptional()
  @IsIn(STATUSES)
  status?: ReportStatus;
}

export class UpdateReportStatusDto {
  @ApiProperty()
  @IsUUID("4")
  reportId!: string;

  @ApiProperty({ enum: STATUSES })
  @IsIn(STATUSES)
  status!: ReportStatus;
}
