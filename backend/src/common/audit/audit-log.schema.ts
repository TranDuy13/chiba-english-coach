import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Document } from "mongoose";

export type AuditLogDocument = AuditLog & Document;

export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "DELETE_MANY"
  | "UPDATE_MANY"
  | "CREATE_MANY";

/** A single field-level change captured during an UPDATE operation. */
export interface AuditFieldChange {
  /** The property name (e.g. 'name'). */
  field: string;
  /** Value before the change. */
  from: unknown;
  /** Value after the change. */
  to: unknown;
}

/**
 * Persisted record of every audited data mutation.
 *
 * Stored in MongoDB collection `audit_logs` for high-volume writes and
 * flexible querying. Never stored in PostgreSQL to avoid schema coupling.
 *
 * Fields:
 *  - entityName  → which domain entity was affected (e.g. 'Category')
 *  - entityId    → primary key of the affected record
 *  - action      → CREATE | UPDATE | DELETE | DELETE_MANY | UPDATE_MANY | CREATE_MANY
 *  - performedBy → username from RequestContext (email or identifier)
 *  - changes     → field-level diff (only populated for UPDATE operations)
 *  - snapshot    → full before/after snapshots (useful for debugging)
 *  - meta        → arbitrary extra data (requestId, ip, etc.)
 */
@Schema({
  collection: "audit_logs",
  timestamps: false, // We manage `occurredAt` explicitly for clarity
  versionKey: false,
})
export class AuditLog {
  /** Name of the affected entity / collection (e.g. 'Category', 'User'). */
  @Prop({ required: true, index: true })
  entityName: string;

  /** Primary key (UUID or ObjectId string) of the affected record. */
  @Prop({ required: true, index: true })
  entityId: string;

  /** The mutation action performed. */
  @Prop({
    required: true,
    enum: [
      "CREATE",
      "UPDATE",
      "DELETE",
      "DELETE_MANY",
      "UPDATE_MANY",
      "CREATE_MANY",
    ],
    index: true,
  })
  action: AuditAction;

  /** Actor username or email (from RequestContextService). */
  @Prop({ index: true })
  performedBy?: string;

  /** Field-level diff. Only populated for UPDATE / UPDATE_MANY. */
  @Prop({ type: [Object], default: [] })
  changes: AuditFieldChange[];

  /** Full snapshot of the record BEFORE the mutation (UPDATE/DELETE). */
  @Prop({ type: Object })
  before?: Record<string, unknown>;

  /** Full snapshot of the record AFTER the mutation (CREATE/UPDATE). */
  @Prop({ type: Object })
  after?: Record<string, unknown>;

  /** Request tracing identifier (from RequestContextService). */
  @Prop()
  requestId?: string;

  /** Client IP address. */
  @Prop()
  ip?: string;

  /** When the mutation occurred. */
  @Prop({ default: () => new Date(), index: true })
  occurredAt: Date;
}

export const AuditLogSchema = SchemaFactory.createForClass(AuditLog);

// Compound index for the most common audit query pattern: entity timeline
AuditLogSchema.index({ entityName: 1, entityId: 1, occurredAt: -1 });
// Compound index for actor activity reports
AuditLogSchema.index({ performedBy: 1, occurredAt: -1 });
