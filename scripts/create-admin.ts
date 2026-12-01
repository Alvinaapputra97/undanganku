import "dotenv/config";

import { randomBytes, scryptSync } from "node:crypto";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "../src/lib/db/schema";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error("Set a valid ADMIN_EMAIL in .env before creating the admin.");
}
if (!password || password.length < 12 || password.length > 256) {
  throw new Error("Set an ADMIN_PASSWORD between 12 and 256 characters in .env.");
}
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL must be set to create an admin.");

const salt = randomBytes(16).toString("hex");
const passwordHash = `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;
const client = postgres(process.env.DATABASE_URL, { prepare: false });
const db = drizzle(client, { schema });

try {
  await db.insert(schema.users).values({
    name: "Administrator",
    email,
    passwordHash,
    role: "ADMIN",
  }).onConflictDoUpdate({
    target: schema.users.email,
    set: { name: "Administrator", passwordHash, role: "ADMIN", deletedAt: null },
  });
  console.log(`Admin account is ready for ${email}.`);
} catch (error) {
  console.error("Could not create the admin account:", error);
  process.exitCode = 1;
} finally {
  await client.end();
}
