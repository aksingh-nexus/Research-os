import { redirect } from "next/navigation";
import { getSessionFromCookie } from "@/server/auth/session-cookie";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionFromCookie();
  if (!user) {
    redirect("/auth/login");
  }
  return children;
}
