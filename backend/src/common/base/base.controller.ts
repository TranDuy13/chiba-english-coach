import { Body, HttpStatus, Logger, Param } from "@nestjs/common";
import { ApiPost } from "../decorators/api-post.decorator";
import { BaseService } from "./base.service";
import type { BaseFilterOptions } from "./interfaces/base-repository.interface";
import { PaginatedResult } from "./interfaces/paginated-result.interface";

/**
 * The minimum shape every module DTO must satisfy to work with BaseController.
 */
export interface IBaseDto {
  /** Primary key — required for update/delete operations. */
  id?: string;
  /** Multiple ids — required for bulk operations. */
  ids?: string[];
}

/**
 * BaseController<TEntity, TDto>
 *
 * Exposes 8 standard CRUD endpoints via @ApiPost directly.
 * Subclasses inherit all routes automatically and can override
 * any method with a stricter typed @Body() DTO for ValidationPipe support.
 *
 * Note: @Body() parameters in base class methods use the generic TDto type.
 * TypeScript generics are erased at runtime, so ValidationPipe cannot
 * validate the body structure for inherited (non-overridden) methods.
 * Override the method in the subclass with a concrete DTO type when
 * strict request validation is required.
 *
 * Route table (all HTTP POST):
 *  POST  create          — create one record
 *  POST  getById/:id     — get one record by primary key
 *  POST  update/:id      — update one record
 *  POST  getAll          — get all records (no pagination)
 *  POST  getPage         — paginated query
 *  POST  delete/:id      — soft-delete one record
 *  POST  deleteMany      — bulk soft-delete
 *  POST  updateMany      — bulk update
 *
 * @example
 * \@ApiTags('categories')
 * \@Controller('categories')
 * export class CategoryController extends BaseController<CategoryEntity, CategoryDto> {
 *   constructor(service: CategoryService) { super(service); }
 *
 *   // Override create to add ValidationPipe-compatible DTO typing
 *   override create(@Body() dto: CreateCategoryDto) {
 *     return super.create(dto as unknown as CategoryDto);
 *   }
 * }
 */
export abstract class BaseController<
  TEntity extends object,
  TDto extends IBaseDto & BaseFilterOptions,
> {
  protected readonly logger: Logger;

  constructor(protected readonly service: BaseService<TEntity, TDto>) {
    this.logger = new Logger(this.constructor.name);
  }

  // ── Standard CRUD endpoints ───────────────────────────────────────────────

  @ApiPost("create", HttpStatus.CREATED)
  create(@Body() dto: TDto): Promise<TEntity> {
    return this.service.create(dto);
  }

  @ApiPost("getById/:id")
  getById(@Param("id") id: string): Promise<TEntity> {
    return this.service.getById(id);
  }

  @ApiPost("update/:id")
  update(@Param("id") id: string, @Body() dto: TDto): Promise<TEntity> {
    return this.service.update(id, dto);
  }

  @ApiPost("getAll")
  getAll(@Body() filter?: TDto): Promise<TEntity[]> {
    return this.service.getAll(filter);
  }

  @ApiPost("getPage")
  getPage(@Body() filter: TDto): Promise<PaginatedResult<TEntity>> {
    return this.service.getPage(filter);
  }

  @ApiPost("delete/:id")
  async delete(@Param("id") id: string): Promise<{ deleted: boolean }> {
    await this.service.delete(id);
    return { deleted: true };
  }

  @ApiPost("deleteMany")
  async deleteMany(@Body() dto: IBaseDto): Promise<{ deleted: number }> {
    const count = await this.service.deleteMany(dto.ids ?? []);
    return { deleted: count };
  }

  @ApiPost("updateMany")
  updateMany(@Body() dto: TDto): Promise<number> {
    const { ids = [], ...changes } = dto;
    return this.service.updateMany(ids, changes as Partial<TDto>);
  }
}
