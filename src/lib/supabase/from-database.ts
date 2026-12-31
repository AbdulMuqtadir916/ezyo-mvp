import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/** Whether our database sent this request. It knows the same secret as we do. */
export function isFromDatabase(request: Request) {
  const secret = process.env.DATABASE_WEBHOOK_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret || !authorization) return false;
  // The same length for both, and the same time whether the first or last letter is wrong.
  const hash = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(hash(authorization), hash(`Bearer ${secret}`));
}
