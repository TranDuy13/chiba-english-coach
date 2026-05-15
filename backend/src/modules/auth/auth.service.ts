import { Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";

import { UserService } from "../user/user.service";
import type { PublicUser } from "../user/user.service";
import type { JwtPayload } from "../../common/interfaces/jwt-payload.interface";
import { RegisterDto, LoginDto } from "./dto/auth.dto";

export interface AuthResult {
  token: string;
  user: PublicUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResult> {
    const user = await this.userService.register({
      email: dto.email,
      password: dto.password,
      displayName: dto.displayName,
      age: dto.age ?? null,
      address: dto.address ?? null,
    });
    return { token: this.sign(user), user };
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const entity = await this.userService.findByLogin(dto.email);
    if (!entity) throw new UnauthorizedException("Invalid credentials");

    const ok = await this.userService.verifyPassword(entity, dto.password);
    if (!ok) throw new UnauthorizedException("Invalid credentials");

    const user = UserService.toPublic(entity);
    return { token: this.sign(user), user };
  }

  private sign(user: PublicUser): string {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    return this.jwtService.sign(payload, {
      secret: this.configService.get<string>("jwt.secret"),
      expiresIn:
        (this.configService.get<string>("jwt.expiresIn") as
          | "7d"
          | undefined) ?? "7d",
    });
  }
}
