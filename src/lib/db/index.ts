import "server-only";

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL must be set to connect to PostgreSQL.");
}

const globalForPostgres = globalThis as typeof globalThis & {
  postgresClient?: ReturnType<typeof postgres>;
};

const client = globalForPostgres.postgresClient ?? postgres(databaseUrl, {
  max: process.env.NODE_ENV === "development" ? 1 : 10,
  prepare: false,
});

if (process.env.NODE_ENV !== "production") {
  globalForPostgres.postgresClient = client;
}

export const db = drizzle(client, { schema });
export { client as postgresClient };

export function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

export function isMissingRow(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "02000";
}
