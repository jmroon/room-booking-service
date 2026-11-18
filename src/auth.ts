import type { Request } from "express";
import { UnauthorizedError } from "./errors";

/**
 * Returns the id of the signed-in user.
 *
 * The SSO gateway in front of this service authenticates the request and sets
 * `x-user-id`. The service is not reachable except through the gateway.
 */
export function requireUser(req: Request): string {
  const userId = req.header("x-user-id");
  if (!userId) throw new UnauthorizedError("not signed in");
  return userId;
}
