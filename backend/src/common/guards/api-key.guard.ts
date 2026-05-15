import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import { Request } from "express";
import {
  AllowanonymousKEY,
  IS_PUBLIC_KEY,
} from "../decorators/public.decorator";

/**
 * ApiKeyGuard — validates the static `x-api-key` header against the server env.
 * Applied globally; skips routes/controllers marked with @Public().
 *
 * Clients must send:
 *   x-api-key: <API_KEY from .env>
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    // Skip guard for routes/controllers marked @Public() or @Allowanonymous()
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const isAnonymous = this.reflector.getAllAndOverride<boolean>(
      AllowanonymousKEY,
      [context.getHandler(), context.getClass()],
    );
    if (isPublic || isAnonymous) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const apiKey = request.headers["x-api-key"];
    const expected = this.configService.get<string>("jwt.apiKey");

    if (!expected) {
      throw new UnauthorizedException("API key not configured on server");
    }

    if (!apiKey || apiKey !== expected) {
      throw new UnauthorizedException("Invalid or missing API key");
    }

    return true;
  }
}
