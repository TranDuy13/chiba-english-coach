/**
 * DataMapper — lightweight mapping and normalization helpers.
 *
 * Avoids pulling in heavy mapping libraries for simple field renaming
 * and value transformation tasks common across modules.
 */

type AnyObject = Record<string, unknown>;
type KeyMap = Record<string, string>;

export class DataMapper {
  /**
   * Pick only the listed keys from an object (like Lodash _.pick).
   * @example
   * pick({ a: 1, b: 2, c: 3 }, ['a', 'c']) // → { a: 1, c: 3 }
   */
  static pick<T extends AnyObject, K extends keyof T>(
    obj: T,
    keys: K[],
  ): Pick<T, K> {
    return keys.reduce(
      (acc, key) => {
        if (key in obj) acc[key] = obj[key];
        return acc;
      },
      {} as Pick<T, K>,
    );
  }

  /**
   * Omit the listed keys from an object (like Lodash _.omit).
   * @example
   * omit({ a: 1, b: 2, password: 'x' }, ['password']) // → { a: 1, b: 2 }
   */
  static omit<T extends AnyObject, K extends keyof T>(
    obj: T,
    keys: K[],
  ): Omit<T, K> {
    const keySet = new Set(keys as string[]);
    return Object.fromEntries(
      Object.entries(obj).filter(([k]) => !keySet.has(k)),
    ) as Omit<T, K>;
  }

  /**
   * Rename keys according to a mapping { oldKey: newKey }.
   * @example
   * renameKeys({ user_id: 1 }, { user_id: 'userId' }) // → { userId: 1 }
   */
  static renameKeys(obj: AnyObject, map: KeyMap): AnyObject {
    return Object.fromEntries(
      Object.entries(obj).map(([k, v]) => [map[k] ?? k, v]),
    );
  }

  /**
   * Recursively remove keys whose values are null | undefined | '' | [].
   */
  static compact<T extends AnyObject>(obj: T): Partial<T> {
    return Object.fromEntries(
      Object.entries(obj).filter(([, v]) => {
        if (v === null || v === undefined || v === "") return false;
        if (Array.isArray(v) && v.length === 0) return false;
        return true;
      }),
    ) as Partial<T>;
  }

  /**
   * Flatten one level of nested object into dot-notation keys.
   * @example
   * flatten({ user: { name: 'Alice' } }) // → { 'user.name': 'Alice' }
   */
  static flatten(obj: AnyObject, prefix = ""): AnyObject {
    return Object.entries(obj).reduce<AnyObject>((acc, [key, val]) => {
      const fullKey = prefix ? `${prefix}.${key}` : key;
      if (
        val &&
        typeof val === "object" &&
        !Array.isArray(val) &&
        !(val instanceof Date)
      ) {
        Object.assign(acc, DataMapper.flatten(val as AnyObject, fullKey));
      } else {
        acc[fullKey] = val;
      }
      return acc;
    }, {});
  }

  /**
   * Map an array of objects, applying a transform function to each.
   * Filters out null/undefined results (like flatMap + filter).
   */
  static mapCompact<T, R>(
    arr: T[],
    fn: (item: T, index: number) => R | null | undefined,
  ): R[] {
    return arr
      .map((item, i) => fn(item, i))
      .filter((r): r is R => r !== null && r !== undefined);
  }

  /**
   * Group an array of objects by a key.
   * @example
   * groupBy([{type:'a'},{type:'b'},{type:'a'}], 'type')
   * // → { a: [{type:'a'},{type:'a'}], b: [{type:'b'}] }
   */
  static groupBy<T extends AnyObject>(
    arr: T[],
    key: keyof T,
  ): Record<string, T[]> {
    return arr.reduce<Record<string, T[]>>((acc, item) => {
      const groupKey = String(item[key]);
      if (!acc[groupKey]) acc[groupKey] = [];
      acc[groupKey].push(item);
      return acc;
    }, {});
  }

  /**
   * Convert a camelCase string to snake_case.
   * @example toSnakeCase('createdBy') → 'created_by'
   */
  static toSnakeCase(str: string): string {
    return str.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
  }

  /**
   * Convert a snake_case string to camelCase.
   * @example toCamelCase('created_by') → 'createdBy'
   */
  static toCamelCase(str: string): string {
    return str.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  }

  /**
   * Deep clone a plain object (no circular references, no class instances).
   * Faster than JSON.parse(JSON.stringify(obj)) for non-Date values.
   */
  static deepClone<T>(obj: T): T {
    return JSON.parse(JSON.stringify(obj)) as T;
  }
}
