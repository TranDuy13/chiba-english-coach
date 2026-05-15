import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from "@nestjs/common";

import { UserService } from "../user/user.service";
import { ROLES } from "../../common/constants/role.constant";

/** Hardcoded credentials for the default admin shipped with the open-source app. */
const DEFAULT_ADMIN = {
  email: "chibadev@chiba.dev",
  username: "chibadev",
  password: "chiba191200@",
  displayName: "Chiba Dev Admin",
};

/**
 * Provision the default admin account on boot.
 * Idempotent — running multiple times is safe.
 */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(private readonly userService: UserService) {}

  async onApplicationBootstrap(): Promise<void> {
    try {
      const admin = await this.userService.ensureUser({
        email: DEFAULT_ADMIN.email,
        username: DEFAULT_ADMIN.username,
        password: DEFAULT_ADMIN.password,
        displayName: DEFAULT_ADMIN.displayName,
        role: ROLES.ADMIN,
      });
      this.logger.log(
        `Default admin ready — login as "${DEFAULT_ADMIN.username}" (${admin.email})`,
      );
    } catch (err) {
      this.logger.error(
        `Failed to provision default admin: ${(err as Error).message}`,
      );
    }
  }
}
