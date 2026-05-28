import { NextRequest } from "next/server";
import { verifyPassword } from "@/server/auth/password";
import { signSession, setAuthCookie } from "@/server/auth/session";
import { jsonError, jsonOk, requireBody } from "@/server/http";
import { loginSchema } from "@/server/validation/auth";
import { AppError } from "@/server/errors";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

export async function POST(req: NextRequest) {
  try {
    if (isDemoMode()) {
      const user = demo.getUser();
      const token = await signSession(user);
      const response = jsonOk({ user });
      response.cookies.set(setAuthCookie(token));
      return response;
    }
    const { prisma } = await import("@/server/db/prisma");
    const body = requireBody(loginSchema, await req.json());
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    if (!user?.passwordHash) throw new AppError("INVALID_CREDENTIALS", "Invalid email or password.", 401);

    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) throw new AppError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
    if (user.isDisabled) throw new AppError("FORBIDDEN", "Account is disabled.", 403);

    const token = await signSession({ id: user.id, email: user.email, name: user.name });
    const response = jsonOk({
      user: { id: user.id, email: user.email, name: user.name },
    });
    response.cookies.set(setAuthCookie(token));
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
