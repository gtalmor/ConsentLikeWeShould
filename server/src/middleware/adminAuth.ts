import { NextFunction, Request, Response } from "express";
import createHttpError from "http-errors";
import { env } from "../config/env";

export const adminAuth = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const token = req.header("x-admin-token");
  if (!token || token !== env.ADMIN_TOKEN) {
    return next(
      createHttpError(401, "Admin token missing or does not match expected value"),
    );
  }

  next();
};
