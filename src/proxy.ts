import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const AUTH_COOKIE = "prooflayer_token";

function jwtSecret() {
  const secret = process.env.JWT_SECRET ?? "demo-secret-demo-secret";
  return new TextEncoder().encode(secret);
}

async function hasValidSession(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(AUTH_COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, jwtSecret());
    return Boolean(payload.sub && typeof payload.email === "string");
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const authed = await hasValidSession(request);
  if (authed) return NextResponse.next();

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/auth/login";
  loginUrl.search = "";
  const nextPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  if (nextPath && nextPath !== "/") {
    loginUrl.searchParams.set("next", nextPath);
  }

  const response = NextResponse.redirect(loginUrl);
  if (request.cookies.get(AUTH_COOKIE)?.value) {
    response.cookies.delete(AUTH_COOKIE);
  }
  return response;
}

export const config = {
  matcher: ["/workspace", "/workspace/:path*"],
};
