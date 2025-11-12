import { Router } from "express";
import { z } from "zod";
import { apiKeyAuth } from "../middleware/apiKeyAuth";
import {
  getUserConsentSummary,
  listActiveConsentVersions,
  recordUserResponse,
} from "../services/consentService";
import { UserConsentStatus } from "../types/consent";

const router = Router();

router.use(apiKeyAuth);

router.get("/consents/active", async (_req, res, next) => {
  try {
    const consents = await listActiveConsentVersions();
    res.json(consents);
  } catch (error) {
    next(error);
  }
});

router.post(
  "/consents/:consentId/versions/:versionId/respond",
  async (req, res, next) => {
    const schema = z.object({
      userId: z.string().min(1),
      action: z.nativeEnum(UserConsentStatus),
    });

    try {
      const payload = schema.parse(req.body);
      const record = await recordUserResponse({
        ...payload,
        consentId: req.params.consentId,
        versionId: req.params.versionId,
      });
      res.json(record);
    } catch (error) {
      next(error);
    }
  },
);

router.get("/users/:userId/consents/summary", async (req, res, next) => {
  try {
    const summary = await getUserConsentSummary(req.params.userId);
    res.json(summary);
  } catch (error) {
    next(error);
  }
});

export default router;
