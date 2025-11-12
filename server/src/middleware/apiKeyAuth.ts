import { NextFunction, Request, Response } from "express";
import { verifyApiKey } from "../services/apiKeyService";

export const apiKeyAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const header = req.header("x-api-key");
    const apiKey = await verifyApiKey(header ?? undefined);
    req.apiKey = apiKey;
    next();
  } catch (error) {
    next(error);
  }
};
