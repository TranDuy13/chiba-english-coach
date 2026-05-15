import { SetMetadata } from "@nestjs/common";
import type { Role } from "../constants/role.constant";

export const ROLES_KEY = "roles";

/** Restrict a route or controller to one or more roles. Used by RolesGuard. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
