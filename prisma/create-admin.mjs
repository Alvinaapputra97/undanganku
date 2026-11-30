import "dotenv/config";
import { randomBytes, scryptSync } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error("Set a valid ADMIN_EMAIL in .env before creating the admin.");
}
if (!password || password.length < 12 || password.length > 256) {
  throw new Error("Set an ADMIN_PASSWORD between 12 and 256 characters in .env.");
}

const salt = randomBytes(16).toString("hex");
const passwordHash = `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;
const prisma = new PrismaClient();

try {
  await prisma.user.upsert({
    where: { email },
    update: { name: "Administrator", passwordHash, role: "ADMIN", deletedAt: null },
    create: { name: "Administrator", email, passwordHash, role: "ADMIN" },
  });
  console.log(`Admin account is ready for ${email}.`);
} catch (error) {
  console.error("Could not create the admin account:", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
