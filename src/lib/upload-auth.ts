import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const UPLOAD_COOKIE = "injenerate_upload";
export const UPLOAD_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
/** Used when UPLOAD_PASSWORD is not set. Set UPLOAD_PASSWORD in the server environment to change it. */
export const DEFAULT_UPLOAD_PASSWORD = "Angel245#";

export function uploadPassword(): string {
  const fromEnv = process.env.UPLOAD_PASSWORD?.trim();
  return fromEnv && fromEnv.length > 0 ? fromEnv : DEFAULT_UPLOAD_PASSWORD;
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function checkUploadPassword(candidate: unknown): boolean {
  if (typeof candidate !== "string" || candidate.length === 0 || candidate.length > 200) return false;
  return timingSafeEqual(digest(candidate), digest(uploadPassword()));
}

export function uploadSessionToken(): string {
  return createHmac("sha256", `injenerate-upload:${uploadPassword()}`).update("upload-admin-v1").digest("hex");
}

export function isUploadAuthorized(cookieValue: string | undefined | null): boolean {
  if (!cookieValue) return false;
  const expected = Buffer.from(uploadSessionToken(), "utf8");
  const actual = Buffer.from(cookieValue, "utf8");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
