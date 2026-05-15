import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument } from "mongoose";
import { AuditSchema } from "../../common/schemas/audit.schema";

export type VersionFileDocument = HydratedDocument<VersionFile>;

@Schema({ timestamps: false, versionKey: false })
export class VersionFile extends AuditSchema {
  @Prop()
  owner: string;

  @Prop()
  owner_id: string;

  @Prop({ index: true })
  document_id: string;

  @Prop()
  document_type: string;

  @Prop()
  co_author: string[];

  @Prop()
  extension: string;

  @Prop()
  filename: string;

  @Prop()
  filetype: string;

  @Prop({ type: Object, default: {} })
  metadata: Record<string, any>;
}

export const VersionFileSchema = SchemaFactory.createForClass(VersionFile);
