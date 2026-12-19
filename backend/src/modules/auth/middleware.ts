import type { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "./tokens.js";
import { Errors } from "../../lib/errors.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: { id: string; role: "PLAYER" | "ADMIN" };
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(Errors.unauthorized("Missing bearer token"));
  }
  try {
    const payload = verifyAccessToken(header.slice("Bearer ".length));
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    next(Errors.unauthorized("Invalid or expired token"));
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.user?.role !== "ADMIN") {
    return next(Errors.forbidden("Admin only"));
  }
  next();
}

/**
 * Fills in req.user when a usable token is present and carries on regardless.
 * For endpoints that are readable by anyone but say more to the player
 * concerned — a match page that also knows whether *you* are in it.
 */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return next();
  try {
    const payload = verifyAccessToken(header.slice("Bearer ".length));
    req.user = { id: payload.sub, role: payload.role };
  } catch {
    // A bad or expired token is treated as no token, not as an error: the
    // page still renders, just without your own state on it.
  }
  next();
}
