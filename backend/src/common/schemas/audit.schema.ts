import { Prop } from "@nestjs/mongoose";

export abstract class AuditSchema {
  @Prop({ default: () => new Date(), index: true })
  created: Date;

  @Prop({ type: String, default: null })
  createdBy: string | null;

  @Prop({ default: () => new Date() })
  modified: Date;

  @Prop({ type: String, default: null })
  modifiedBy: string | null;

  @Prop({ type: Date, default: null })
  deleted: Date | null;

  @Prop({ type: String, default: null })
  deletedBy: string | null;

  @Prop({ default: false, index: true })
  isDeleted: boolean;
}
