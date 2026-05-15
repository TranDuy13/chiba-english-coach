import type { Role } from "../constants/role.constant";

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
  permissionGroupIds?: string[];
  iat?: number;
  exp?: number;
}
