import { ApiError } from "./errors";

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function requireUuid(value: unknown, field = "id"): string {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    throw new ApiError(400, `Invalid ${field}.`, "invalid_input");
  }
  return value;
}

export function cleanText(value: unknown, maxLength: number, field: string): string {
  if (typeof value !== "string") {
    throw new ApiError(400, `${field} is required.`, "invalid_input");
  }
  const cleaned = value.replace(/\u0000/g, "").trim();
  if (!cleaned) throw new ApiError(400, `${field} is required.`, "invalid_input");
  if (cleaned.length > maxLength) {
    throw new ApiError(400, `${field} is too long.`, "invalid_input");
  }
  return cleaned;
}

export function optionalText(value: unknown, maxLength: number, field: string): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") {
    throw new ApiError(400, `${field} must be text.`, "invalid_input");
  }
  const cleaned = value.replace(/\u0000/g, "").trim();
  if (cleaned.length > maxLength) {
    throw new ApiError(400, `${field} is too long.`, "invalid_input");
  }
  return cleaned;
}

export function messageContent(value: unknown): string {
  if (typeof value !== "string") {
    throw new ApiError(400, "Message text is required.", "invalid_input");
  }
  const cleaned = value.replace(/\u0000/g, "").replace(/\r\n/g, "\n").trim();
  if (!cleaned) throw new ApiError(400, "Message text is required.", "invalid_input");
  if (cleaned.length > 4000) throw new ApiError(400, "Messages can contain up to 4000 characters.", "invalid_input");
  return cleaned;
}

export function sanitizeSearchTerm(value: string | null): string {
  return (value ?? "").replace(/[^a-zA-Z0-9_ .-]/g, "").trim().slice(0, 40);
}

export function parseLimit(value: string | null, fallback = 30, max = 60): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(Math.floor(parsed), 1), max);
}
