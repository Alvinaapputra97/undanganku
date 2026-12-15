import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export function dokuApiBaseUrl(isProduction: boolean) {
  return isProduction ? "https://api.doku.com" : "https://api-sandbox.doku.com";
}

export function dokuBodyDigest(body: string) {
  return createHash("sha256").update(body, "utf8").digest("base64");
}

export function createDokuSignature({
  clientId,
  requestId,
  timestamp,
  timestampHeader,
  requestTarget,
  body,
  secretKey,
}: {
  clientId: string;
  requestId: string;
  timestamp: string;
  timestampHeader: "Request-Timestamp" | "Response-Timestamp";
  requestTarget: string;
  body: string;
  secretKey: string;
}) {
  const components = [
    `Client-Id:${clientId}`,
    `Request-Id:${requestId}`,
    `${timestampHeader}:${timestamp}`,
    `Request-Target:${requestTarget}`,
    `Digest:${dokuBodyDigest(body)}`,
  ].join("\n");
  return createHmac("sha256", secretKey).update(components, "utf8").digest();
}

export function createDokuGetSignature({
  clientId,
  requestId,
  timestamp,
  timestampHeader,
  requestTarget,
  secretKey,
}: {
  clientId: string;
  requestId: string;
  timestamp: string;
  timestampHeader: "Request-Timestamp" | "Response-Timestamp";
  requestTarget: string;
  secretKey: string;
}) {
  const components = [
    `Client-Id:${clientId}`,
    `Request-Id:${requestId}`,
    `${timestampHeader}:${timestamp}`,
    `Request-Target:${requestTarget}`,
  ].join("\n");
  return createHmac("sha256", secretKey).update(components, "utf8").digest();
}

export function hasValidDokuSignature(expected: Buffer, supplied: string | null) {
  if (!supplied?.startsWith("HMACSHA256=")) return false;
  const encoded = supplied.slice("HMACSHA256=".length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return false;
  const actual = Buffer.from(encoded, "base64");
  return actual.length === expected.length && timingSafeEqual(expected, actual);
}
