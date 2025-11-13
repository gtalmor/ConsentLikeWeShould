import { Router } from "express";
import { z } from "zod";
import { adminAuth } from "../middleware/adminAuth";
import {
  generateApiKey,
  listApiKeys,
  revokeApiKey,
} from "../services/apiKeyService";
import { ConsentType } from "../types/consent";
import {
  createConsent,
  createConsentVersion,
  deactivateConsentVersion,
  deleteConsent,
  listConsents,
  publishConsentVersion,
  updateConsentDetails,
  updateDraftVersion,
} from "../services/consentService";
import { ConsentVersionModel } from "../models/ConsentVersion";

const router = Router();

const localizationSchema = z.object({
  language: z.string().min(2),
  html: z.string().min(1).optional(),
  label: z.string().min(1).optional(),
  description: z.string().optional(),
});

router.use(adminAuth);

router.post("/api-keys", async (req, res, next) => {
  const schema = z.object({
    label: z.string().min(3),
  });

  try {
    const { label } = schema.parse(req.body);
    const { apiKey, record } = await generateApiKey(label);
    res.status(201).json({
      apiKey,
      metadata: {
        id: record._id,
        label: record.label,
        prefix: record.prefix,
        createdAt: record.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/api-keys", async (_req, res, next) => {
  try {
    const keys = await listApiKeys();
    res.json(keys);
  } catch (error) {
    next(error);
  }
});

router.patch("/api-keys/:id/revoke", async (req, res, next) => {
  try {
    const key = await revokeApiKey(req.params.id);
    res.json(key);
  } catch (error) {
    next(error);
  }
});

router.post("/consents", async (req, res, next) => {
  const schema = z.object({
    name: z.string().min(3),
    description: z.string().optional(),
    type: z.nativeEnum(ConsentType),
  });

  try {
    const consent = await createConsent(schema.parse(req.body));
    res.status(201).json(consent);
  } catch (error) {
    next(error);
  }
});

router.get("/consents", async (_req, res, next) => {
  try {
    const consents = await listConsents();
    res.json(consents);
  } catch (error) {
    next(error);
  }
});

router.get("/consents/:id/versions", async (req, res, next) => {
  try {
    const versions = await ConsentVersionModel.find({
      consent: req.params.id,
    })
      .sort({ versionNumber: -1 })
      .lean();
    res.json(versions);
  } catch (error) {
    next(error);
  }
});

router.post("/consents/:id/versions", async (req, res, next) => {
  const schema = z.object({
    localizations: z.array(localizationSchema).min(1),
    metadata: z.record(z.string(), z.any()).optional(),
  });

  try {
    const payload = schema.parse(req.body);
    const version = await createConsentVersion(req.params.id, payload);
    res.status(201).json(version);
  } catch (error) {
    next(error);
  }
});

router.post(
  "/consents/:id/versions/:versionId/publish",
  async (req, res, next) => {
    try {
      const version = await publishConsentVersion(
        req.params.id,
        req.params.versionId,
      );
      res.json(version);
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/consents/:id/versions/:versionId/deactivate",
  async (req, res, next) => {
    try {
      const result = await deactivateConsentVersion(
        req.params.id,
        req.params.versionId,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);

router.patch("/consents/:id/versions/:versionId", async (req, res, next) => {
  const schema = z.object({
    localizations: z.array(localizationSchema).min(1),
    metadata: z.record(z.string(), z.any()).optional(),
  });

  try {
    const payload = schema.parse(req.body);
    const version = await updateDraftVersion(
      req.params.id,
      req.params.versionId,
      payload,
    );
    res.json(version);
  } catch (error) {
    next(error);
  }
});

router.patch("/consents/:id", async (req, res, next) => {
  const schema = z
    .object({
      name: z.string().min(3).optional(),
      description: z.string().optional(),
    })
    .refine((data) => data.name || data.description !== undefined, {
      message: "Provide at least one field to update",
    });

  try {
    const payload = schema.parse(req.body);
    const consent = await updateConsentDetails(req.params.id, payload);
    res.json(consent);
  } catch (error) {
    next(error);
  }
});

router.delete("/consents/:id", async (req, res, next) => {
  try {
    const consent = await deleteConsent(req.params.id);
    res.json(consent);
  } catch (error) {
    next(error);
  }
});

export default router;
