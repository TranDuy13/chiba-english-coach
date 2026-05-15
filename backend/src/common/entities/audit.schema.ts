import { Prop } from "@nestjs/mongoose";

/**
 * AuditSchema — abstract base class for all MongoDB schemas.
 *
 * Mirror of AuditEntity (TypeORM) for Mongoose documents.
 * Provides the soft-delete and audit fields required by BaseMongoRepository:
 *   isDeleted, created, modified, createdBy, modifiedBy, deleted, deletedBy
 *
 * Usage — extend this class in any Mongoose schema:
 * @example
 * \@Schema({ collection: "products", timestamps: false, versionKey: false })
 * export class Product extends AuditSchema {
 *   \@Prop({ required: true })
 *   name: string;
 * }
 * export const ProductSchema = SchemaFactory.createForClass(Product);
 *
 * NestJS/Mongoose reads @Prop() decorators from the full prototype chain,
 * so all audit fields are automatically included in the generated schema.
 */
export abstract class AuditSchema {
  @Prop({ default: () => new Date(), index: true })
  created: Date;

  @Prop({ default: null })
  createdBy: string | null;

  @Prop({ default: () => new Date() })
  modified: Date;

  @Prop({ default: null })
  modifiedBy: string | null;

  @Prop({ default: null })
  deleted: Date | null;

  @Prop({ default: null })
  deletedBy: string | null;

  @Prop({ default: false, index: true })
  isDeleted: boolean;
}
