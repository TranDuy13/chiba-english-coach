import { Logger } from "@nestjs/common";
import { ClientSession, Document, Model } from "mongoose";

import { AuditLogService } from "../audit/audit-log.service";
import { RequestContextService } from "../request-context/request-context.service";
import { BaseRequestDto } from "../dto/base-request.dto";
import { AuditConfig, BaseService } from "./base.service";
import { PaginatedResult } from "./interfaces/paginated-result.interface";
import { BaseMongoRepository } from "./mongo/base-mongo.repository";
import { MongoFilterBuilder } from "./mongo/mongo-filter.builder";
import { AuditSchema } from "../entities/audit.schema";

/**
 * BaseMongoService<TDocument, TDto>
 *
 * Typed NestJS service base for MongoDB / Mongoose modules.
 *
 * Extends BaseService and overrides getPage to use MongoFilterBuilder<TDocument>
 * so all filters are strongly typed to the document schema.
 *
 * Subclasses override buildPageFilter() to add domain-specific search fields
 * and extra filter conditions — no need to override the full getPage method.
 *
 * @example
 * @Injectable()
 * export class ProductService extends BaseMongoService<ProductDocument, ProductDto> {
 *   constructor(
 *     @InjectModel(Product.name) model: Model<ProductDocument>,
 *     requestContext: RequestContextService,
 *     auditLog: AuditLogService,
 *   ) {
 *     super(model, requestContext, { enabled: true, entityName: "Product" }, auditLog);
 *   }
 *
 *   protected override buildPageFilter(filter: ProductDto) {
 *     return super.buildPageFilter(filter)
 *       .withSearchFields(["name", "description"])
 *       .withFilter({ category: filter.category });
 *   }
 * }
 */
export abstract class BaseMongoService<
  TDocument extends Document & AuditSchema,
  TDto extends BaseRequestDto,
> extends BaseService<TDocument, TDto> {
  protected override readonly logger: Logger;

  constructor(
    protected readonly model: Model<TDocument>,
    requestContext: RequestContextService,
    auditConfig?: AuditConfig,
    auditLogService?: AuditLogService,
  ) {
    super(
      new BaseMongoRepository<TDocument>(model),
      requestContext,
      auditConfig,
      auditLogService,
    );
    this.logger = new Logger(this.constructor.name);
  }

  /**
   * Build the filter for getPage. Override in subclasses to add
   * domain-specific search fields and filter conditions.
   */
  protected buildPageFilter(filter: TDto): MongoFilterBuilder<TDocument> {
    return new MongoFilterBuilder<TDocument>(filter);
  }

  /**
   * Runs `work` inside a single MongoDB session/transaction.
   * Automatically commits on success and aborts on any error.
   * Requires MongoDB replica set (or use mongoMemoryServer in tests).
   *
   * @example
   * await this.withSession(async (session) => {
   *   await this.model.create([docA], { session });
   *   await this.model.create([docB], { session });
   * });
   */
  protected async withSession<T>(
    work: (session: ClientSession) => Promise<T>,
  ): Promise<T> {
    const session = await this.model.db.startSession();
    session.startTransaction();
    try {
      const result = await work(session);
      await session.commitTransaction();
      return result;
    } catch (err) {
      await session.abortTransaction();
      throw err;
    } finally {
      await session.endSession();
    }
  }

  /**
   * Paginated query using MongoFilterBuilder<TDocument>.
   * isDeleted: false is injected by the builder automatically.
   */
  override async getPage(filter: TDto): Promise<PaginatedResult<TDocument>> {
    const { page = 1, limit = 20 } = filter;
    const {
      filter: mongoFilter,
      options,
      skip,
    } = this.buildPageFilter(filter).build();

    const [items, total] = await Promise.all([
      this.model
        .find(mongoFilter, null, options)
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.model.countDocuments(mongoFilter).exec(),
    ]);

    return {
      items: items as unknown as TDocument[],
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
