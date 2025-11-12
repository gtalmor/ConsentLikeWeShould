import type { ApiKeyDocument } from "../models/ApiKey";

declare global {
  namespace Express {
    interface Request {
      apiKey?: ApiKeyDocument;
    }
  }
}

export {};
