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

type CreateConsentVersionInput = {
  localizations: Localization[];
  metadata?: Record<string, unknown> | undefined;
};

type UserResponseInput = {
  consentId: string;
  versionId: string;
  userId: string;
  action: UserConsentStatus;
};

export const createConsent = async (input: CreateConsentInput) => {
  const slug = toSlug(input.name);

  const existing = await ConsentModel.findOne({ slug });
  if (existing) {
    throw createHttpError(409, "Consent with similar name already exists");
  }

  const defaults = consentTypeDefaults[input.type];
  return ConsentModel.create({
    ...input,
    slug,
    mandatory: defaults.mandatory,
    immutableOnceAccepted: defaults.immutableOnceAccepted,
  });
};

export const listConsents = async () =>
  ConsentModel.find()
    .populate("activeVersion")
    .sort({ createdAt: -1 })
    .lean();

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

  const versionNumber = consent.latestVersionNumber + 1;
  const version = await ConsentVersionModel.create({
    consent: consent._id,
    versionNumber,
    localizations: input.localizations,
    metadata: input.metadata,
    status: ConsentVersionStatus.DRAFT,
  });

  consent.latestVersionNumber = versionNumber;
  await consent.save();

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

type ConsentSummary = {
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
