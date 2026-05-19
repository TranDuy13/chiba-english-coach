import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayMaxSize,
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
import type { ExamFormat, ExamLevel } from "../entities/exam.entity";
import type { ExamSectionKind } from "../entities/exam-section.entity";
import type { ExamQuestionKind } from "../entities/exam-question.entity";

const LEVELS: ExamLevel[] = ["beginner", "intermediate", "advanced"];
const FORMATS: ExamFormat[] = ["vocab", "toeic", "ielts", "custom"];
const SECTION_KINDS: ExamSectionKind[] = [
  "listening",
  "reading",
  "grammar",
  "vocabulary",
  "writing",
  "speaking",
];
const QUESTION_KINDS: ExamQuestionKind[] = ["mcq", "essay", "speaking"];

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

  @ApiPropertyOptional({ enum: FORMATS })
  @IsOptional()
  @IsIn(FORMATS)
  format?: ExamFormat;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  topic?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 200 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  questionCount?: number;

  @ApiPropertyOptional({ minimum: 2, maximum: 6 })
  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(6)
  choicesPerQuestion?: number;

  @ApiPropertyOptional({ minimum: 60, maximum: 14400 })
  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(14400)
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

  @ApiPropertyOptional({
    description:
      "Free-text essay/speaking answers, parallel to answers. Empty string for non-applicable questions.",
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  essayAnswers?: string[];
}

// ── Sections ─────────────────────────────────────────────────────────────────

export class UpsertSectionDto {
  @ApiPropertyOptional({ description: "Omit to create, supply to update." })
  @IsOptional()
  @IsUUID("4")
  id?: string;

  @ApiProperty()
  @IsUUID("4")
  examId!: string;

  @ApiPropertyOptional({ enum: SECTION_KINDS })
  @IsOptional()
  @IsIn(SECTION_KINDS)
  kind?: ExamSectionKind;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(32)
  code?: string | null;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  instructions?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  audioUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  passage?: string | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 999 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  orderIndex?: number;
}

export class DeleteSectionDto {
  @ApiProperty()
  @IsUUID("4")
  id!: string;
}

export class ListSectionsDto {
  @ApiProperty()
  @IsUUID("4")
  examId!: string;
}

export class ApplyTemplateDto {
  @ApiProperty()
  @IsUUID("4")
  examId!: string;

  @ApiProperty({ enum: FORMATS })
  @IsIn(FORMATS)
  format!: ExamFormat;
}

// ── Questions ────────────────────────────────────────────────────────────────

export class UpsertQuestionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID("4")
  id?: string;

  @ApiProperty()
  @IsUUID("4")
  sectionId!: string;

  @ApiPropertyOptional({ enum: QUESTION_KINDS })
  @IsOptional()
  @IsIn(QUESTION_KINDS)
  kind?: ExamQuestionKind;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  prompt!: string;

  @ApiPropertyOptional({
    description: "Display order of MCQ choices. Empty for essay/speaking.",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  choices?: string[];

  @ApiPropertyOptional({ description: "0-based correct index, -1 for non-MCQ" })
  @IsOptional()
  @IsInt()
  @Min(-1)
  @Max(5)
  correctIndex?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  explanation?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  imageUrl?: string | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 999 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  orderIndex?: number;
}

export class DeleteQuestionDto {
  @ApiProperty()
  @IsUUID("4")
  id!: string;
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
