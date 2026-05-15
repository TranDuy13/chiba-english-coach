/**
 * FormDataHelper — utilities for transforming multipart/form-data payloads.
 *
 * NestJS + Multer deserializes all form fields as strings.
 * These helpers coerce them to the correct JavaScript types before
 * handing them to the service layer.
 *
 * @example
 * // In a controller that receives multipart/form-data:
 * @Post('upload')
 * @UseInterceptors(FileInterceptor('file'))
 * upload(@Body() rawBody: Record<string, string>, @UploadedFile() file: Express.Multer.File) {
 *   const dto = FormDataHelper.transform<UploadDto>(rawBody, {
 *     booleans: ['isPublic'],
 *     numbers: ['order', 'size'],
 *     arrays: ['tags'],
 *     jsons: ['metadata'],
 *   });
 * }
 */

export interface TransformOptions {
  /** Field names whose string values should be coerced to booleans. */
  booleans?: string[];
  /** Field names whose string values should be coerced to numbers. */
  numbers?: string[];
  /** Field names whose comma-separated or JSON-array string values should become arrays. */
  arrays?: string[];
  /** Field names whose string values should be JSON.parsed. */
  jsons?: string[];
}

/** Trim whitespace from a string value. Non-string values are returned as empty string. */
export function trimString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export class FormDataHelper {
  /**
   * Transform a raw form-data object into a typed DTO.
   * Unknown fields are passed through unchanged.
   */
  static transform<T extends object>(
    raw: Record<string, unknown>,
    opts: TransformOptions = {},
  ): T {
    const result: Record<string, unknown> = { ...raw };

    for (const field of opts.booleans ?? []) {
      if (field in result) {
        result[field] = FormDataHelper.parseBoolean(result[field]);
      }
    }

    for (const field of opts.numbers ?? []) {
      if (field in result) {
        result[field] = FormDataHelper.parseNumber(result[field]);
      }
    }

    for (const field of opts.arrays ?? []) {
      if (field in result) {
        result[field] = FormDataHelper.parseArray(result[field]);
      }
    }

    for (const field of opts.jsons ?? []) {
      if (field in result) {
        result[field] = FormDataHelper.parseJson(result[field]);
      }
    }

    return result as T;
  }

  /**
   * Coerce a form value to boolean.
   * 'true' | '1' | 'yes' → true; everything else → false.
   */
  static parseBoolean(value: unknown): boolean {
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value !== 0;
    const str = String(value).toLowerCase().trim();
    return str === "true" || str === "1" || str === "yes";
  }

  /**
   * Coerce a form value to number. Returns NaN if unparseable.
   */
  static parseNumber(value: unknown): number {
    if (typeof value === "number") return value;
    return Number(value);
  }

  /**
   * Parse a comma-separated string or JSON array string into an array.
   * Already-array values are returned as-is.
   *
   * @example
   * parseArray('a,b,c')        // → ['a', 'b', 'c']
   * parseArray('["a","b"]')    // → ['a', 'b']
   * parseArray(['a', 'b'])     // → ['a', 'b']
   */
  static parseArray<T = string>(value: unknown): T[] {
    if (Array.isArray(value)) return value as T[];
    if (typeof value !== "string") return [];

    const trimmed = value.trim();
    if (trimmed.startsWith("[")) {
      try {
        return JSON.parse(trimmed) as T[];
      } catch {
        // fall through to CSV
      }
    }

    return trimmed
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean) as unknown as T[];
  }

  /**
   * Parse a JSON string. Returns null on failure.
   */
  static parseJson<T = unknown>(value: unknown): T | null {
    if (typeof value !== "string") return value as T;
    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }

  /**
   * Trim a string value. Non-string values are returned as-is.
   */
  static trimString<T>(value: T): string | T {
    return typeof value === "string" ? value.trim() : value;
  }

  /**
   * Recursively strip undefined and null values from an object.
   * Useful for cleaning up form payloads before passing to the service.
   */
  static stripEmpty<T extends object>(obj: T): Partial<T> {
    return Object.fromEntries(
      Object.entries(obj).filter(
        ([, v]) => v !== undefined && v !== null && v !== "",
      ),
    ) as Partial<T>;
  }
}
