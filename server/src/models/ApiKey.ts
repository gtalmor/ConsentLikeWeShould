import { Schema, model, Document } from "mongoose";

export interface ApiKeyDocument extends Document {
  label: string;
  prefix: string;
  keyHash: string;
  revokedAt?: Date | null;
  lastUsedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  isRevoked: () => boolean;
}

const ApiKeySchema = new Schema<ApiKeyDocument>(
  {
    label: { type: String, required: true },
    prefix: { type: String, required: true, unique: true },
    keyHash: { type: String, required: true },
    revokedAt: { type: Date },
    lastUsedAt: { type: Date },
  },
  { timestamps: true },
);

ApiKeySchema.methods.isRevoked = function isRevoked(): boolean {
  return Boolean(this.revokedAt);
};

export const ApiKeyModel = model<ApiKeyDocument>("ApiKey", ApiKeySchema);
