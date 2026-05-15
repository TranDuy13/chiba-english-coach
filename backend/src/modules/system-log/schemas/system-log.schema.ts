import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { Document } from "mongoose";

export type SystemLogDocument = SystemLog & Document;

export enum LogLevel {
  ERROR = "error",
  WARN = "warn",
  INFO = "info",
  DEBUG = "debug",
}

@Schema({ timestamps: true, collection: "system_logs" })
export class SystemLog {
  // ── Core ─────────────────────────────────────────────────────────────────

  @Prop({ required: true, enum: LogLevel, index: true })
  level: LogLevel;

  /** Service / class name that emitted the log — e.g. 'auth', 'UserService' */
  @Prop({ required: true, index: true })
  service: string;

  @Prop({ required: true })
  message: string;

  // ── HTTP context ──────────────────────────────────────────────────────────

  /** HTTP method: POST, GET, … */
  @Prop({ uppercase: true })
  method?: string;

  /** Request URL path — e.g. '/api/auth/login' */
  @Prop({ index: true })
  path?: string;

  /** HTTP response status code — e.g. 401, 500 */
  @Prop({ index: true })
  statusCode?: number;

  /** Request duration in milliseconds */
  @Prop()
  duration?: number;

  // ── Identity ──────────────────────────────────────────────────────────────

  /** Caller IP address */
  @Prop({ index: true })
  ip?: string;

  /** Authenticated user — email or userId */
  @Prop({ index: true })
  user?: string;

  /** Correlation / trace ID from x-request-id header */
  @Prop({ index: true })
  requestId?: string;

  // ── Extra payload ─────────────────────────────────────────────────────────

  /** Stack trace (errors only) */
  @Prop()
  stack?: string;

  /** Arbitrary extra data — request body, params, etc. */
  @Prop({ type: Object, default: {} })
  meta: Record<string, unknown>;

  // createdAt / updatedAt injected by { timestamps: true }
}

export const SystemLogSchema = SchemaFactory.createForClass(SystemLog);

// Compound index: level + service queries are the most common dashboard filter
SystemLogSchema.index({ level: 1, service: 1, createdAt: -1 });
