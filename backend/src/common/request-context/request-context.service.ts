import { Injectable } from "@nestjs/common";
import { AsyncLocalStorage } from "async_hooks";

export interface RequestContext {
  userEmail?: string;
  userId?: string;
  requestId?: string;
  ip?: string;
  certificate_code?: string;
  isRegisCertificate?: boolean;
  hrm_code?: string;
  permissionGroupIds?: string[];
}

@Injectable()
export class RequestContextService {
  private readonly storage = new AsyncLocalStorage<RequestContext>();

  run(ctx: RequestContext, fn: () => void): void {
    this.storage.run(ctx, fn);
  }

  get(): RequestContext | undefined {
    return this.storage.getStore();
  }

  getUserEmail(): string | undefined {
    return this.storage.getStore()?.userEmail;
  }

  getUserId(): string | undefined {
    return this.storage.getStore()?.userId;
  }

  getRequestId(): string | undefined {
    return this.storage.getStore()?.requestId;
  }

  getCertificate(): string | undefined {
    return this.storage.getStore()?.certificate_code;
  }

  getIsSelfSign(): boolean | undefined {
    return this.storage.getStore()?.isRegisCertificate;
  }
  getIp(): string | undefined {
    return this.storage.getStore()?.ip;
  }

  getHrmCode(): string | undefined {
    return this.storage.getStore()?.hrm_code;
  }

  getPermissionGroupIds(): string[] {
    return this.storage.getStore()?.permissionGroupIds ?? [];
  }
}
