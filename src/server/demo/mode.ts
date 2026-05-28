import { getEnv } from "@/server/config/env";

export function isDemoMode() {
  return getEnv().DEMO_MODE;
}

