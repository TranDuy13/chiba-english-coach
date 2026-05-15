/**
 * nameof — TypeScript equivalent of C# nameof operator.
 *
 * Returns the property name as a string, providing compile-time safety
 * against typos and surviving refactoring (rename symbol will update callers).
 *
 * @example
 * // Property names
 * nameof<UserEntity>('email')        // → 'email'
 * nameof<CategoryDto>('description') // → 'description'
 *
 * // Useful in filter builders, sort clauses, Swagger metadata, etc.
 * repo.findAndCount({ order: { [nameof<CategoryEntity>('name')]: 'ASC' } });
 */
export function nameof<T>(key: keyof T): string {
  return key as string;
}

/**
 * nameofFactory — create a reusable nameof helper bound to a specific type.
 * Avoids repeating the generic type parameter on every call.
 *
 * @example
 * const prop = nameofFactory<CategoryEntity>();
 * prop('name')        // → 'name'
 * prop('description') // → 'description'
 */
export function nameofFactory<T>(): (key: keyof T) => string {
  return (key: keyof T) => key as string;
}

/**
 * controllerPath — build a route path from the controller's route prefix
 * and a method name. Useful for building href links or redirect targets
 * without hard-coding strings.
 *
 * Requires `reflect-metadata` and that the controller class was decorated
 * with @Controller('prefix').
 *
 * @example
 * controllerPath(CategoryController, 'create')
 * // → '/categories/create'
 */
export function controllerPath<T extends object>(
  // eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
  target: Function,
  method: keyof T,
): string {
  const prefix: string =
    (Reflect.getMetadata("path", target) as string | undefined) ?? "";
  return `/${prefix}/${String(method)}`.replace("//", "/");
}
