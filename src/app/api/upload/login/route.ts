import { NextResponse, type NextRequest } from "next/server";
import {
  checkUploadPassword,
  UPLOAD_COOKIE,
  UPLOAD_COOKIE_MAX_AGE,
  uploadSessionToken,
} from "@/lib/upload-auth";

export const runtime = "nodejs";

const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 10;
const attempts = new Map<string, { count: number; resetAt: number }>();

function clientKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip")?.trim() || "local";
}

export async function POST(request: NextRequest) {
  const key = clientKey(request);
  const now = Date.now();
  const entry = attempts.get(key);
  if (entry && entry.resetAt > now && entry.count >= MAX_ATTEMPTS) {
    return NextResponse.json({ error: "Too many tries. Wait a minute and try again." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter the upload password" }, { status: 400 });
  }
  const password =
    body && typeof body === "object" && "password" in body ? (body as { password?: unknown }).password : undefined;

  if (!checkUploadPassword(password)) {
    if (!entry || entry.resetAt <= now) attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    else entry.count += 1;
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }

  attempts.delete(key);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(UPLOAD_COOKIE, uploadSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: UPLOAD_COOKIE_MAX_AGE,
  });
  return response;
}
