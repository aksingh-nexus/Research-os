import { cookies } from "next/headers";
import { getAuthCookieName, verifySession } from "@/server/auth/jwt";
import type { SessionUser } from "@/types/domain";

/** Read session from JWT cookie only (no database). Safe for layouts and proxy fallbacks. */
export async function getSessionFromCookie(): Promise<SessionUser | null> {
  const token = (await cookies()).get(getAuthCookieName())?.value;
  if (!token) return null;
  return verifySession(token);
}
