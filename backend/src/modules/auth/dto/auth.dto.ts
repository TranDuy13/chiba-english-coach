import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class RegisterDto {
  @ApiProperty({ example: "learner@example.com" })
  @IsEmail()
  @MaxLength(160)
  email!: string;

  @ApiProperty({ minLength: 6, maxLength: 80 })
  @IsString()
  @MinLength(6)
  @MaxLength(80)
  password!: string;

  @ApiProperty({ example: "Nguyễn Văn A", minLength: 2, maxLength: 80 })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  displayName!: string;

  @ApiPropertyOptional({ minimum: 4, maximum: 120 })
  @IsOptional()
  @IsInt()
  @Min(4)
  @Max(120)
  age?: number;

  @ApiPropertyOptional({ maxLength: 250 })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  address?: string;
}

export class LoginDto {
  /** Email or username (e.g. "chibadev"). */
  @ApiProperty({ description: "Email hoặc username" })
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  email!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  password!: string;
}
