/**
 * Normalises any caught value to a proper Error instance.
 * TypeScript types caught values as `unknown` (with useUnknownInCatchVariables)
 * or `any`, both of which prevent safe property access.
 *
 * Usage:
 *   } catch (err) {
 *     const error = toError(err);
 *     console.error(error.message, error.stack);
 *   }
 */
export function toError(err: unknown): Error {
  return err instanceof Error ? err : new Error(String(err));
}

/**
 * Returns true if the HTTP status code indicates success (2xx).
 */
export function isSuccessStatus(status: number): boolean {
  return status >= 200 && status < 300;
}
