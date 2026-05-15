import { Injectable, NestMiddleware } from "@nestjs/common";
import { Request, Response, NextFunction } from "express";
import { JwtService } from "@nestjs/jwt";
import { ConfigService } from "@nestjs/config";
import { RequestContextService } from "./request-context.service";
import { JwtPayload } from "../interfaces/jwt-payload.interface";

/**
 * Runs before every request.
 * Verifies the JWT and stores email + userId + requestId + ip in
 * AsyncLocalStorage so that SystemLogService can auto-attach them to every log entry.
 * Invalid/expired tokens are silently ignored (context fields left undefined).
 */
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  constructor(
    private readonly requestContextService: RequestContextService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  use(req: Request, _res: Response, next: NextFunction): void {
    const requestId = req.headers["x-request-id"] as string | undefined;
    const ip = (req.headers["x-forwarded-for"] as string) ?? req.ip;

    let userEmail: string | undefined;
    let userId: string | undefined;
    let certificate_code: string | undefined;
    let isRegisCertificate: boolean | undefined;
    let hrm_code: string | undefined;
    let permissionGroupIds: string[] | undefined;

    const auth = req.headers.authorization;
    if (auth?.startsWith("Bearer ")) {
      const token = auth.slice(7);
      try {
        type DecodedToken = JwtPayload & {
          certificate_code?: string;
          isRegisCertificate?: boolean;
          hrm_code?: string;
        };
        const decoded = this.jwtService.verify<DecodedToken>(token, {
          secret: this.configService.get<string>("jwt.secret"),
        });
        userEmail = decoded.email;
        userId = decoded.sub;
        certificate_code = decoded.certificate_code;
        isRegisCertificate = decoded.isRegisCertificate;
        hrm_code = decoded.hrm_code;
        permissionGroupIds = Array.isArray(decoded.permissionGroupIds)
          ? (decoded.permissionGroupIds as string[])
          : undefined;
      } catch (err) {
        // Invalid or expired token — leave context fields undefined
        console.warn("[RequestContext] JWT verify failed — createdBy will be null:", (err as Error).message);
      }
    }

    this.requestContextService.run(
      {
        userEmail,
        userId,
        requestId,
        ip,
        certificate_code,
        isRegisCertificate,
        hrm_code,
        permissionGroupIds,
      },
      () => next(),
    );
  }
}
