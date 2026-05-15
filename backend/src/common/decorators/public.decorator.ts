import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_KEY = "isPublic";

/** Mark a controller or route handler as publicly accessible (no auth required). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const AllowanonymousKEY = "AllowanonymousKey";

/** Mark a controller or route handler as publicly accessible (no auth required). */
export const Allowanonymous = () => SetMetadata(AllowanonymousKEY, true);
