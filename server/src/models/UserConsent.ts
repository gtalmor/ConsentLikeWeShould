import { Schema, model, Document, Types } from "mongoose";
import {
  ConsentType,
  UserConsentStatus,
} from "../types/consent";

export interface UserConsentDocument extends Document {
  userId: string;
  consent: Types.ObjectId;
  consentVersion: Types.ObjectId;
  consentType: ConsentType;
  status: UserConsentStatus;
  mandatory: boolean;
  immutable: boolean;
  signedAt: Date;
  revokedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const UserConsentSchema = new Schema<UserConsentDocument>(
  {
    userId: { type: String, required: true, index: true },
    consent: {
      type: Schema.Types.ObjectId,
      ref: "Consent",
      required: true,
      index: true,
    },
    consentVersion: {
      type: Schema.Types.ObjectId,
      ref: "ConsentVersion",
      required: true,
    },
    consentType: {
      type: String,
      enum: Object.values(ConsentType),
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(UserConsentStatus),
      required: true,
    },
    mandatory: { type: Boolean, default: false },
    immutable: { type: Boolean, default: false },
    signedAt: { type: Date, required: true },
    revokedAt: { type: Date },
  },
  { timestamps: true },
);

UserConsentSchema.index(
  { userId: 1, consent: 1, consentVersion: 1 },
  { unique: true, name: "user_consent_unique" },
);

export const UserConsentModel = model<UserConsentDocument>(
  "UserConsent",
  UserConsentSchema,
);
