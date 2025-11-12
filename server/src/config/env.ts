import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  MONGO_URI: z.string().min(1, "MONGO_URI is required"),
  ADMIN_TOKEN: z.string().min(8, "ADMIN_TOKEN must be at least 8 characters"),
  API_KEY_LENGTH: z.coerce.number().min(24).max(64).default(40),
});

export type Env = z.infer<typeof EnvSchema>;
export const env: Env = EnvSchema.parse(process.env);
