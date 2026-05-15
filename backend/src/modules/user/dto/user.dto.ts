import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MaxLength,
} from "class-validator";
import { BaseRequestDto } from "../../../common/dto/base-request.dto";
import { ROLES, type Role } from "../../../common/constants/role.constant";

export class UserDto extends BaseRequestDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  @MaxLength(160)
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  displayName?: string;

  @ApiPropertyOptional({ enum: Object.values(ROLES) })
  @IsOptional()
  @IsIn(Object.values(ROLES))
  role?: Role;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  avatarUrl?: string | null;

  @ApiPropertyOptional({ minimum: 4, maximum: 120 })
  @IsOptional()
  @IsInt()
  @Min(4)
  @Max(120)
  age?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(250)
  address?: string | null;
}
