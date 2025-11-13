import { Schema, model, Document, Types } from "mongoose";
import { ConsentVersionStatus, Localization } from "../types/consent";

export interface ConsentVersionDocument extends Document {
  consent: Types.ObjectId;
  versionNumber: number;
  status: ConsentVersionStatus;
  localizations: Localization[];
  metadata?: Record<string, unknown> | null;
  publishedAt?: Date | null;
  deactivatedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const LocalizationSchema = new Schema<Localization>(
  {
    language: { type: String, required: true },
    html: { type: String },
    label: { type: String },
    description: { type: String },
  },
  { _id: false },
);

const ConsentVersionSchema = new Schema<ConsentVersionDocument>(
  {
    consent: {
      type: Schema.Types.ObjectId,
      ref: "Consent",
      required: true,
      index: true,
    },
    versionNumber: { type: Number, required: true },
    status: {
      type: String,
      enum: Object.values(ConsentVersionStatus),
      default: ConsentVersionStatus.DRAFT,
    },
    localizations: { type: [LocalizationSchema], default: [] },
    metadata: { type: Schema.Types.Mixed },
    publishedAt: { type: Date },
    deactivatedAt: { type: Date },
  },
  { timestamps: true },
);

ConsentVersionSchema.index(
  { consent: 1, versionNumber: 1 },
  { unique: true, name: "consent_version_unique" },
);

export const ConsentVersionModel = model<ConsentVersionDocument>(
  "ConsentVersion",
  ConsentVersionSchema,
);
