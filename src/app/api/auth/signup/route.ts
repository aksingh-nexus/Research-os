import { NextRequest } from "next/server";
import { hashPassword } from "@/server/auth/password";
import { signSession, setAuthCookie } from "@/server/auth/session";
import { jsonCreated, jsonError, requireBody } from "@/server/http";
import { signupSchema } from "@/server/validation/auth";
import { AppError } from "@/server/errors";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

export async function POST(req: NextRequest) {
  try {
    if (isDemoMode()) {
      const user = demo.getUser();
      const token = await signSession(user);
      const response = jsonCreated({ user });
      response.cookies.set(setAuthCookie(token));
      return response;
    }
    const { prisma } = await import("@/server/db/prisma");
    const body = requireBody(signupSchema, await req.json());
    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) throw new AppError("EMAIL_EXISTS", "Email is already registered.", 409);

    const passwordHash = await hashPassword(body.password);
    const user = await prisma.user.create({
      data: { email: body.email, name: body.name, passwordHash },
      select: { id: true, email: true, name: true },
    });

    const token = await signSession(user);
    const response = jsonCreated({ user });
    response.cookies.set(setAuthCookie(token));
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
