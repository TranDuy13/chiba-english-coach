import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from "class-validator";

export class GetDueDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class AddDeckDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsUUID("4", { each: true })
  vocabularyIds: string[];
}

export class ReviewDto {
  @ApiProperty()
  @IsUUID("4")
  vocabularyId: string;

  @ApiProperty({ enum: ["correct", "wrong"] })
  @IsIn(["correct", "wrong"])
  result: "correct" | "wrong";
}
