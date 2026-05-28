import { clearAuthCookie } from "@/server/auth/session";
import { jsonOk } from "@/server/http";

export async function POST() {
  const response = jsonOk({ ok: true });
  response.cookies.set(clearAuthCookie());
  return response;
}
