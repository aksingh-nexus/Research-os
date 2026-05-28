import { SignJWT, jwtVerify } from "jose";
import { getEnv } from "@/server/config/env";
import type { SessionUser } from "@/types/domain";

const COOKIE_NAME = "prooflayer_token";

export function getAuthCookieName() {
  return COOKIE_NAME;
}

function secretKey() {
  return new TextEncoder().encode(getEnv().JWT_SECRET);
}

export async function signSession(user: SessionUser): Promise<string> {
  return new SignJWT({ sub: user.id, email: user.email, name: user.name })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey());
}

export async function verifySession(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (!payload.sub || typeof payload.email !== "string") return null;
    return {
      id: payload.sub,
      email: payload.email,
      name: typeof payload.name === "string" ? payload.name : null,
    };
  } catch {
    return null;
  }
}
