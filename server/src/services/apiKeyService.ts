import crypto from "crypto";
import createHttpError from "http-errors";
import { env } from "../config/env";
import { ApiKeyDocument, ApiKeyModel } from "../models/ApiKey";

const hashKey = (value: string): string =>
  crypto.createHash("sha256").update(value).digest("hex");

export const generateApiKey = async (
  label: string,
): Promise<{ apiKey: string; record: ApiKeyDocument }> => {
  const rawKey = crypto
    .randomBytes(env.API_KEY_LENGTH)
    .toString("hex")
    .slice(0, env.API_KEY_LENGTH);

  const prefix = rawKey.slice(0, 8);
  const existing = await ApiKeyModel.findOne({ prefix });
  if (existing) {
    return generateApiKey(label);
  }

  const record = await ApiKeyModel.create({
    label,
    prefix,
    keyHash: hashKey(rawKey),
  });

  return { apiKey: rawKey, record };
};

export const verifyApiKey = async (rawKey?: string): Promise<ApiKeyDocument> => {
  if (!rawKey) {
    throw createHttpError(401, "API key is required");
  }

  const prefix = rawKey.slice(0, 8);
  const record = await ApiKeyModel.findOne({ prefix });
  if (!record || record.isRevoked()) {
    throw createHttpError(401, "API key is invalid or revoked");
  }

  const incomingHash = hashKey(rawKey);
  if (incomingHash !== record.keyHash) {
    throw createHttpError(401, "API key is invalid");
  }

  record.lastUsedAt = new Date();
  await record.save();
  return record;
};

export const revokeApiKey = async (id: string): Promise<ApiKeyDocument> => {
  const record = await ApiKeyModel.findById(id);
  if (!record) {
    throw createHttpError(404, "API key not found");
  }

  if (!record.revokedAt) {
    record.revokedAt = new Date();
    await record.save();
  }

  return record;
};

export const listApiKeys = async (): Promise<ApiKeyDocument[]> =>
  ApiKeyModel.find().sort({ createdAt: -1 }).exec();
