/**
 * Tiny fetch wrapper for the Nest backend.
 *
 * Backend expects:
 *  - `x-api-key` on every request (except @Allowanonymous)
 *  - `Authorization: Bearer <jwt>` for authenticated routes
 *  - All endpoints are HTTP POST; success bodies are wrapped in
 *    `{ success, data, timestamp, requestId }`
 */

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:10885/api/v1";
const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? "";

const TOKEN_KEY = "chiba.token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token);
    document.cookie = `${TOKEN_KEY}=${token}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`;
  } else {
    window.localStorage.removeItem(TOKEN_KEY);
    document.cookie = `${TOKEN_KEY}=; path=/; max-age=0; SameSite=Lax`;
  }
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export const API_BASE_URL = BASE_URL;

/**
 * Resolve a stored asset URL to something the browser can load.
 *
 * Backend stores GridFS audio as a root-relative `/api/v1/exam/audio/<id>`.
 * Prepend the API origin so `<audio src>` works regardless of which host the
 * frontend is served from. Absolute http(s) URLs are returned untouched.
 */
export function resolveAssetUrl(url: string | null | undefined): string {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  const origin = BASE_URL.replace(/\/api\/v1\/?$/, "");
  return `${origin}${url.startsWith("/") ? "" : "/"}${url}`;
}

/**
 * Upload a file as multipart/form-data. `field` is the form-data field name
 * the backend's `FileInterceptor` expects (e.g. "file"). All other behavior
 * matches `apiPost`: x-api-key + Bearer auth, envelope-unwrapped response.
 */
export async function apiUpload<T = unknown>(
  path: string,
  file: File,
  opts: { field?: string; extras?: Record<string, string> } = {},
): Promise<T> {
  const form = new FormData();
  form.append(opts.field ?? "file", file, file.name);
  if (opts.extras) {
    for (const [k, v] of Object.entries(opts.extras)) form.append(k, v);
  }

  const headers: Record<string, string> = { "x-api-key": API_KEY };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers,
    body: form,
    cache: "no-store",
  });

  type ApiEnvelope = {
    success?: boolean;
    data?: unknown;
    error?: { message?: string };
    message?: string;
  };

  let parsed: ApiEnvelope | null = null;
  try {
    parsed = (await res.json()) as ApiEnvelope;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const msg =
      parsed?.error?.message ??
      parsed?.message ??
      `Upload failed (${res.status})`;
    throw new ApiError(res.status, msg, parsed);
  }

  return (parsed?.data ?? parsed) as T;
}

export async function apiPost<T = unknown>(
  path: string,
  body: unknown = {},
  opts: { token?: string | null } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-api-key": API_KEY,
  };
  const token = opts.token ?? getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body ?? {}),
    cache: "no-store",
  });

  type ApiEnvelope = {
    success?: boolean;
    data?: unknown;
    error?: { message?: string };
    message?: string;
  };

  let parsed: ApiEnvelope | null = null;
  try {
    parsed = (await res.json()) as ApiEnvelope;
  } catch {
    parsed = null;
  }

  if (!res.ok) {
    const msg =
      parsed?.error?.message ??
      parsed?.message ??
      `Request failed (${res.status})`;
    throw new ApiError(res.status, msg, parsed);
  }

  return (parsed?.data ?? parsed) as T;
}
