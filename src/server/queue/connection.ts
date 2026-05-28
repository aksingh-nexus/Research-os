import IORedis from "ioredis";
import { getEnv } from "@/server/config/env";

let connection: IORedis | null = null;

export function getRedisConnection() {
  if (!connection) {
    connection = new IORedis(getEnv().REDIS_URL, { maxRetriesPerRequest: null });
  }
  return connection;
}
