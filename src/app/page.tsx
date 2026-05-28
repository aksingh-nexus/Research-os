import { redirect } from "next/navigation";
import { getSessionFromCookie } from "@/server/auth/session-cookie";

export default async function Home() {
  const user = await getSessionFromCookie();
  redirect(user ? "/workspace" : "/auth/login");
}
