import createHttpError from "http-errors";
import { Types } from "mongoose";
import {
  ConsentType,
  ConsentVersionStatus,
  Localization,
  UserConsentStatus,
} from "../types/consent";
import { ConsentModel } from "../models/Consent";
import { ConsentVersionModel } from "../models/ConsentVersion";
import { UserConsentModel } from "../models/UserConsent";
import { toSlug } from "../utils/slug";

const consentTypeDefaults: Record<
  ConsentType,
  { mandatory: boolean; immutableOnceAccepted: boolean }
> = {
  [ConsentType.DOCUMENT]: { mandatory: true, immutableOnceAccepted: true },
  [ConsentType.ATTRIBUTE]: { mandatory: false, immutableOnceAccepted: false },
  [ConsentType.LEGAL_BINDING]: { mandatory: false, immutableOnceAccepted: true },
};

type CreateConsentInput = {
  name: string;
  description?: string | undefined;
  type: ConsentType;
};

type UpdateConsentInput = {
  name?: string | undefined;
  description?: string | null | undefined;
};

type CreateConsentVersionInput = {
  localizations: Localization[];
  metadata?: Record<string, unknown> | undefined;
};

type UpdateConsentVersionInput = CreateConsentVersionInput;
type UserResponseInput = {
  consentId: string;
  versionId: string;
  userId: string;
  action: UserConsentStatus;
};

export const createConsent = async (input: CreateConsentInput) => {
  const slug = `${input.type}-${toSlug(input.name)}`;

  const existing = await ConsentModel.findOne({
    slug,
    type: input.type,
  });
  if (existing) {
    throw createHttpError(
      409,
      "Consent with the same name already exists for this category",
    );
  }

  const defaults = consentTypeDefaults[input.type];
  return ConsentModel.create({
    ...input,
    slug,
    mandatory: defaults.mandatory,
    immutableOnceAccepted: defaults.immutableOnceAccepted,
  });
};

export const listConsents = async () => {
  const consents = await ConsentModel.find()
    .populate("activeVersion")
    .sort({ createdAt: -1 })
    .lean();

  const consentIds = consents.map((consent) => consent._id);
  const usageCounts = await UserConsentModel.aggregate<{ _id: Types.ObjectId; total: number }>([
    { $match: { consent: { $in: consentIds } } },
    { $group: { _id: "$consent", total: { $sum: 1 } } },
  ]);

  const usageMap = usageCounts.reduce<Record<string, number>>((acc, entry) => {
    acc[String(entry._id)] = entry.total;
    return acc;
  }, {});

  return consents.map((consent) => ({
    ...consent,
    canDelete:
      !consent.activeVersion &&
      (usageMap[String(consent._id)] ?? 0) === 0,
  }));
};

const normalizeLocalizationPayload = (
  consentType: ConsentType,
  localizations: Localization[],
) => {
  return localizations.map((loc, index) => {
    const language = loc.language?.trim();
    if (!language) {
      throw createHttpError(
        400,
        `Localization #${index + 1} is missing a language code`,
      );
    }

    if (consentType === ConsentType.ATTRIBUTE) {
      const label = loc.label?.trim();
      if (!label) {
        throw createHttpError(
          400,
          "Attribute localizations must include a label",
        );
      }
      return {
        language,
        label,
        description: loc.description?.trim() || null,
      };
    }

    const html = loc.html?.trim();
    if (!html) {
      throw createHttpError(
        400,
        "Document and legal binding localizations require HTML content",
      );
    }
    return { language, html };
  });
};

export const createConsentVersion = async (
  consentId: string,
  input: CreateConsentVersionInput,
) => {
  if (!Types.ObjectId.isValid(consentId)) {
    throw createHttpError(400, "Consent ID is not valid");
  }

  if (!input.localizations?.length) {
    throw createHttpError(400, "At least one localization entry is required");
  }

  const consent = await ConsentModel.findById(consentId);
  if (!consent) {
    throw createHttpError(404, "Consent not found");
  }

  if (
    consent.type === ConsentType.ATTRIBUTE &&
    consent.latestVersionNumber >= 1
  ) {
    throw createHttpError(
      400,
      "Attributes support a single definition. Edit the existing entry instead of creating a new version.",
    );
  }

  const normalizedLocalizations = normalizeLocalizationPayload(
    consent.type,
    input.localizations,
  );

  const versionNumber = consent.latestVersionNumber + 1;
  const version = await ConsentVersionModel.create({
    consent: consent._id,
    versionNumber,
    localizations: normalizedLocalizations,
    metadata: input.metadata,
    status: ConsentVersionStatus.DRAFT,
  });

  consent.latestVersionNumber = versionNumber;
  await consent.save();

  return version;
};

export const updateDraftVersion = async (
  consentId: string,
  versionId: string,
  input: UpdateConsentVersionInput,
) => {
  if (!Types.ObjectId.isValid(consentId) || !Types.ObjectId.isValid(versionId)) {
    throw createHttpError(400, "IDs provided are not valid");
  }

  if (!input.localizations?.length) {
    throw createHttpError(400, "At least one localization entry is required");
  }

  const consent = await ConsentModel.findById(consentId);
  if (!consent) {
    throw createHttpError(404, "Consent not found");
  }

  const version = await ConsentVersionModel.findOne({
    _id: versionId,
    consent: consentId,
  });

  if (!version) {
    throw createHttpError(404, "Version not found");
  }

  if (
    consent.type !== ConsentType.ATTRIBUTE &&
    version.status !== ConsentVersionStatus.DRAFT
  ) {
    throw createHttpError(400, "Only draft versions can be edited");
  }

  version.localizations = normalizeLocalizationPayload(
    consent.type,
    input.localizations,
  );
  version.metadata = input.metadata ?? null;
  await version.save();

  return version;
};

export const publishConsentVersion = async (
  consentId: string,
  versionId: string,
) => {
  const version = await ConsentVersionModel.findOne({
    _id: versionId,
    consent: consentId,
  });

  if (!version) {
    throw createHttpError(404, "Version not found");
  }

  if (version.status === ConsentVersionStatus.ACTIVE) {
    return version;
  }

  if (!version.localizations.length) {
    throw createHttpError(400, "Version must have localizations to be published");
  }

  await ConsentVersionModel.updateMany(
    { consent: consentId, status: ConsentVersionStatus.ACTIVE },
    {
      status: ConsentVersionStatus.INACTIVE,
      deactivatedAt: new Date(),
    },
  );

  version.status = ConsentVersionStatus.ACTIVE;
  version.publishedAt = new Date();
  version.deactivatedAt = null;
  await version.save();

  await ConsentModel.findByIdAndUpdate(consentId, {
    activeVersion: version._id,
  });

  return version;
};

export const deactivateConsentVersion = async (
  consentId: string,
  versionId: string,
) => {
  const version = await ConsentVersionModel.findOne({
    _id: versionId,
    consent: consentId,
  });

  if (!version) {
    throw createHttpError(404, "Version not found");
  }

  version.status = ConsentVersionStatus.DRAFT;
  version.deactivatedAt = new Date();
  await version.save();

  const fallback = await ConsentVersionModel.findOne({
    consent: consentId,
    status: ConsentVersionStatus.INACTIVE,
    _id: { $ne: version._id },
  })
    .sort({ versionNumber: -1 })
    .exec();

  if (fallback) {
    fallback.status = ConsentVersionStatus.ACTIVE;
    fallback.deactivatedAt = null;
    await fallback.save();
    await ConsentModel.findByIdAndUpdate(consentId, {
      activeVersion: fallback._id,
    });
  } else {
    await ConsentModel.findByIdAndUpdate(consentId, {
      activeVersion: null,
    });
  }

  return { deactivated: version, fallback };
};

export const listActiveConsentVersions = async () =>
  ConsentVersionModel.find({ status: ConsentVersionStatus.ACTIVE })
    .populate("consent")
    .sort({ versionNumber: -1 })
    .lean();

export const updateConsentDetails = async (
  consentId: string,
  input: UpdateConsentInput,
) => {
  if (!Types.ObjectId.isValid(consentId)) {
    throw createHttpError(400, "Consent ID is not valid");
  }

  const consent = await ConsentModel.findById(consentId);
  if (!consent) {
    throw createHttpError(404, "Consent not found");
  }

  if (input.name && input.name.trim() && input.name.trim() !== consent.name) {
    const constraintsViolation = consent.activeVersion
      ? "Cannot rename consent while a version is active"
      : false;
    if (constraintsViolation) {
      throw createHttpError(400, constraintsViolation);
    }
    const usageCount = await UserConsentModel.countDocuments({ consent: consentId });
    if (usageCount > 0) {
      throw createHttpError(
        400,
        "Cannot rename consent after users have signed it",
      );
    }
    const candidateSlug = `${consent.type}-${toSlug(input.name)}`;
    const existing = await ConsentModel.findOne({
      slug: candidateSlug,
      type: consent.type,
      _id: { $ne: consentId },
    });
    if (existing) {
      throw createHttpError(
        409,
        "Another consent already uses that name in this category",
      );
    }
    consent.name = input.name.trim();
    consent.slug = candidateSlug;
  }

  if (input.description !== undefined) {
    const trimmed = input.description?.trim();
    consent.set("description", trimmed || undefined);
  }

  await consent.save();
  return consent;
};

export const deleteConsent = async (consentId: string) => {
  if (!Types.ObjectId.isValid(consentId)) {
    throw createHttpError(400, "Consent ID is not valid");
  }

  const consent = await ConsentModel.findById(consentId);
  if (!consent) {
    throw createHttpError(404, "Consent not found");
  }

  const activeVersionExists = await ConsentVersionModel.exists({
    consent: consentId,
    status: ConsentVersionStatus.ACTIVE,
  });

  if (activeVersionExists) {
    throw createHttpError(400, "Cannot delete consent while an active version exists");
  }

  const usageCount = await UserConsentModel.countDocuments({ consent: consentId });
  if (usageCount > 0) {
    throw createHttpError(
      400,
      "Cannot delete consent that has been accepted by users",
    );
  }

  await ConsentVersionModel.deleteMany({ consent: consentId });
  await ConsentModel.findByIdAndDelete(consentId);

  return consent;
};

export const recordUserResponse = async (input: UserResponseInput) => {
  const consent = await ConsentModel.findById(input.consentId);
  if (!consent) {
    throw createHttpError(404, "Consent not found");
  }

  const version = await ConsentVersionModel.findOne({
    _id: input.versionId,
    consent: consent._id,
  });

  if (!version) {
    throw createHttpError(404, "Version not found for consent");
  }

  if (version.status !== ConsentVersionStatus.ACTIVE) {
    throw createHttpError(400, "Only active versions can be signed");
  }

  if (
    consent.type !== ConsentType.ATTRIBUTE &&
    input.action !== UserConsentStatus.ACCEPTED
  ) {
    throw createHttpError(400, "This consent can only be accepted, not declined");
  }

  if (consent.mandatory && input.action === UserConsentStatus.DECLINED) {
    throw createHttpError(400, "Mandatory consents cannot be declined");
  }

  const signedAt = new Date();
  const record = await UserConsentModel.findOneAndUpdate(
    {
      userId: input.userId,
      consent: consent._id,
      consentVersion: version._id,
    },
    {
      userId: input.userId,
      consent: consent._id,
      consentVersion: version._id,
      consentType: consent.type,
      status: input.action,
      mandatory: consent.mandatory,
      immutable: consent.immutableOnceAccepted,
      signedAt,
      revokedAt: input.action === UserConsentStatus.DECLINED ? signedAt : null,
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    },
  ).lean();

  return record;
};

export type ConsentSummary = {
  consentId: string;
  consentName: string;
  consentType: ConsentType;
  versionId: string;
  versionNumber: number;
  mandatory: boolean;
  immutable: boolean;
  status: "pending" | "accepted" | "declined";
  lastUpdated?: Date | null;
};

export const getUserConsentSummary = async (userId: string) => {
  const activeVersions = await ConsentVersionModel.find({
    status: ConsentVersionStatus.ACTIVE,
  })
    .populate("consent")
    .lean();

  const consentIds = activeVersions
    .map((v) => {
      const consent = v.consent as { _id: Types.ObjectId } | null;
      return consent?._id;
    })
    .filter((id): id is Types.ObjectId => Boolean(id));

  const userRecords = await UserConsentModel.find({
    userId,
    consent: { $in: consentIds },
  }).lean();

  const summary: ConsentSummary[] = activeVersions.map((version) => {
    const consent = version.consent as unknown as {
      _id: Types.ObjectId;
      name: string;
      type: ConsentType;
      mandatory: boolean;
      immutableOnceAccepted: boolean;
    };
    const recordForVersion = userRecords.find(
      (record) =>
        record.consent?.toString() === String(consent._id) &&
        record.consentVersion?.toString() === String(version._id),
    );

    const status = recordForVersion
      ? (recordForVersion.status === UserConsentStatus.ACCEPTED
          ? "accepted"
          : "declined")
      : "pending";

    return {
      consentId: String(consent._id),
      consentName: consent.name,
      consentType: consent.type,
      versionId: String(version._id),
      versionNumber: version.versionNumber,
      mandatory: consent.mandatory,
      immutable: consent.immutableOnceAccepted,
      status,
      lastUpdated: recordForVersion?.updatedAt ?? null,
    };
  });

  const pendingMandatory = summary.filter(
    (item) => item.mandatory && item.status === "pending",
  );

  const pendingOptional = summary.filter(
    (item) => !item.mandatory && item.status === "pending",
  );

  const accepted = summary.filter((item) => item.status === "accepted");
  const declined = summary.filter((item) => item.status === "declined");

  return {
    userId,
    pendingMandatory,
    pendingOptional,
    accepted,
    declined,
  };
};

export const getPendingConsentsByType = async (userId: string) => {
  if (!userId?.trim()) {
    throw createHttpError(400, "User ID is required");
  }

  const summary = await getUserConsentSummary(userId);
  const pendingByType: Record<ConsentType, ConsentSummary[]> = {
    [ConsentType.DOCUMENT]: [],
    [ConsentType.ATTRIBUTE]: [],
    [ConsentType.LEGAL_BINDING]: [],
  };

  [...summary.pendingMandatory, ...summary.pendingOptional].forEach((item) => {
    pendingByType[item.consentType]?.push(item);
  });

  return {
    userId,
    pendingByType,
  };
};

export const listAttributeSigners = async (consentId: string) => {
  if (!Types.ObjectId.isValid(consentId)) {
    throw createHttpError(400, "Consent ID is not valid");
  }

  const consent = await ConsentModel.findById(consentId);
  if (!consent) {
    throw createHttpError(404, "Consent not found");
  }

  if (consent.type !== ConsentType.ATTRIBUTE) {
    throw createHttpError(400, "Only attribute consents support this operation");
  }

  const records = await UserConsentModel.find({
    consent: consent._id,
    status: UserConsentStatus.ACCEPTED,
  })
    .sort({ signedAt: -1 })
    .lean();

  return {
    consentId: String(consent._id),
    consentName: consent.name,
    signers: records.map((record) => ({
      userId: record.userId,
      consentVersion: record.consentVersion?.toString(),
      signedAt: record.signedAt,
      lastUpdated: record.updatedAt,
      immutable: record.immutable,
      mandatory: record.mandatory,
    })),
  };
};
