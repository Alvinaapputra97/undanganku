import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

const isDevelopment = process.env.NODE_ENV === "development";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(randomUUID()).toString("base64");
  const isSecureRequest = request.nextUrl.protocol === "https:";
  const pathname = request.nextUrl.pathname;
  const allowsInvitationStyleAttributes = pathname === "/preview"
    || pathname.startsWith("/undangan/")
    || /^\/akun\/undangan\/[^/]+$/.test(pathname);
  const allowsYouTubePlayer = pathname === "/preview"
    || pathname.startsWith("/undangan/")
    || /^\/akun\/undangan\/[^/]+$/.test(pathname);
  const cspHeader = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://cdn.jsdelivr.net 'wasm-unsafe-eval'${isDevelopment ? " 'unsafe-eval'" : ""}${allowsYouTubePlayer ? " https://www.youtube.com" : ""}`,
    `style-src 'self' 'nonce-${nonce}'`,
    ...(allowsInvitationStyleAttributes ? ["style-src-attr 'unsafe-inline'"] : []),
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https: blob:",
    "media-src 'self' data: blob: https:",
    ...(allowsYouTubePlayer ? ["frame-src 'self' https://www.youtube.com"] : []),
    "worker-src 'self' blob: https://cdn.jsdelivr.net",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isSecureRequest ? ["upgrade-insecure-requests"] : []),
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("Content-Security-Policy", cspHeader);
  return response;
}
