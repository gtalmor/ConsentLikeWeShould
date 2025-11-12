import express from "express";
import cors from "cors";
import createHttpError from "http-errors";
import adminRouter from "./routes/admin";
import publicRouter from "./routes/public";
import { env } from "./config/env";

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/admin", adminRouter);
app.use("/api", publicRouter);

app.use((_req, _res, next) => {
  next(createHttpError(404, "Route not found"));
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = err.status ?? 500;
  res.status(status).json({
    message: err.message ?? "Unexpected error",
    status,
    stack: env.NODE_ENV === "development" ? err.stack : undefined,
  });
});

export default app;
