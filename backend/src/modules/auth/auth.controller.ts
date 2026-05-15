import { Body, Controller } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";

import { ApiPost } from "../../common/decorators/api-post.decorator";
import { Allowanonymous } from "../../common/decorators/public.decorator";
import { AuthService, type AuthResult } from "./auth.service";
import { LoginDto, RegisterDto } from "./dto/auth.dto";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Allowanonymous()
  @ApiPost("register")
  register(@Body() dto: RegisterDto): Promise<AuthResult> {
    return this.authService.register(dto);
  }

  @Allowanonymous()
  @ApiPost("login")
  login(@Body() dto: LoginDto): Promise<AuthResult> {
    return this.authService.login(dto);
  }
}
