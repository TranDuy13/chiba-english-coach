import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { BaseRequestDto } from "../../../common/dto/base-request.dto";
import type { ExamLevel } from "../entities/exam.entity";

const LEVELS: ExamLevel[] = ["beginner", "intermediate", "advanced"];

export class ExamDto extends BaseRequestDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;

  @ApiPropertyOptional({ enum: LEVELS })
  @IsOptional()
  @IsIn(LEVELS)
  level?: ExamLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class CreateExamDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1200)
  description?: string;

  @ApiPropertyOptional({ enum: LEVELS })
  @IsOptional()
  @IsIn(LEVELS)
  level?: ExamLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  topic?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 50 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  questionCount?: number;

  @ApiPropertyOptional({ minimum: 2, maximum: 6 })
  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(6)
  choicesPerQuestion?: number;

  @ApiPropertyOptional({ minimum: 60, maximum: 7200 })
  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(7200)
  durationSec?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class UpdateExamDto extends CreateExamDto {
  @ApiProperty()
  @IsUUID("4")
  id!: string;
}

export class StartAttemptDto {
  @ApiProperty()
  @IsUUID("4")
  examId!: string;
}

export class AnswerAttemptDto {
  @ApiProperty()
  @IsUUID("4")
  attemptId!: string;

  @ApiProperty({ description: "Indices of selected choices, -1 = unanswered" })
  @IsArray()
  @IsInt({ each: true })
  answers!: number[];
}

export class LeaderboardDto {
  @ApiProperty()
  @IsUUID("4")
  examId!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
