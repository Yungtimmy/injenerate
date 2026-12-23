import { NextResponse } from "next/server";
import { KITCHEN_SESSION_COOKIE } from "@/lib/kitchen-session";

export const runtime = "nodejs";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(KITCHEN_SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
