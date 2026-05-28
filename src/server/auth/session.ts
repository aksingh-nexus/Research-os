import { getAuthCookieName, signSession } from "@/server/auth/jwt";
import { getSessionFromCookie } from "@/server/auth/session-cookie";
import { AppError } from "@/server/errors";
import type { SessionUser } from "@/types/domain";
import { isDemoMode } from "@/server/demo/mode";

export { signSession };

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getSessionFromCookie();
  if (!session) return null;

  if (isDemoMode()) return session;

  const { prisma } = await import("@/server/db/prisma");
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, email: true, name: true, isDisabled: true },
  });

  if (!user || user.isDisabled) return null;
  return { id: user.id, email: user.email, name: user.name };
}

export async function requireSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AppError("UNAUTHORIZED", "Authentication required.", 401);
  return user;
}

export function setAuthCookie(token: string) {
  return {
    name: getAuthCookieName(),
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  };
}

export function clearAuthCookie() {
  return {
    name: getAuthCookieName(),
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
}
