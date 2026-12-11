import { createHmac, timingSafeEqual } from "crypto";

export const WORKSPACE_COOKIE = "calcdesk_ws";
const DEFAULT_MINUTES = 60;

function getSecret(): string {
  const secret = process.env.WORKSPACE_COOKIE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) {
    throw new Error("WORKSPACE_COOKIE_SECRET is not configured.");
  }
  return secret;
}

function sign(payload: string): string {
  return createHmac("sha256", getSecret()).update(payload).digest("base64url");
}

export function createWorkspaceToken(userId: string, minutes = DEFAULT_MINUTES): string {
  const expires = Date.now() + Math.min(Math.max(minutes, 1), 60) * 60_000;
  const payload = `${userId}.${expires}`;
  return `${payload}.${sign(payload)}`;
}

export function verifyWorkspaceToken(token: string | undefined, userId: string): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [tokenUserId, expiresRaw, signature] = parts;
  if (tokenUserId !== userId) return false;
  const expires = Number(expiresRaw);
  if (!Number.isFinite(expires) || expires < Date.now()) return false;
  const expected = sign(`${tokenUserId}.${expiresRaw}`);
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(actualBuffer, expectedBuffer);
}

export function workspaceCookieOptions(maxAgeSeconds = DEFAULT_MINUTES * 60) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
