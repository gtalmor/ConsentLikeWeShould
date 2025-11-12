import { Schema, model, Document, Types } from "mongoose";
import { ConsentType } from "../types/consent";

export interface ConsentDocument extends Document {
  name: string;
  slug: string;
  description?: string;
  type: ConsentType;
  mandatory: boolean;
  immutableOnceAccepted: boolean;
  activeVersion?: Types.ObjectId | null;
  latestVersionNumber: number;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ConsentSchema = new Schema<ConsentDocument>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String },
    type: {
      type: String,
      required: true,
      enum: Object.values(ConsentType),
    },
    mandatory: { type: Boolean, default: false },
    immutableOnceAccepted: { type: Boolean, default: false },
    activeVersion: { type: Schema.Types.ObjectId, ref: "ConsentVersion" },
    latestVersionNumber: { type: Number, default: 0 },
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true },
);

ConsentSchema.index({ slug: 1 }, { unique: true });

export const ConsentModel = model<ConsentDocument>("Consent", ConsentSchema);
