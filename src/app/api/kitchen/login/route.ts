import { NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebase-admin";
import { signInWithFirebasePassword } from "@/lib/firebase-auth-rest";
import { KITCHEN_SESSION_COOKIE, KITCHEN_SESSION_MS } from "@/lib/kitchen-session";
import { isKitchenAdmin } from "@/lib/saved-store";
import { kitchenAuthMode } from "@/lib/store-mode";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (kitchenAuthMode() === "off") {
    return NextResponse.json({ error: "Kitchen is not configured" }, { status: 503 });
  }

  let body: { email?: string; password?: string };
  try {
    body = (await request.json()) as { email?: string; password?: string };
  } catch {
    return NextResponse.json({ error: "Sign-in failed" }, { status: 400 });
  }

  const email = body.email?.trim() ?? "";
  const password = body.password ?? "";
  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
  }

  const signedIn = await signInWithFirebasePassword(email, password);
  if (!signedIn) {
    return NextResponse.json({ error: "Those admin details did not match" }, { status: 401 });
  }
  if (!(await isKitchenAdmin(signedIn.localId))) {
    return NextResponse.json({ error: "This account is not a Kitchen admin" }, { status: 403 });
  }

  const session = await getAdminAuth().createSessionCookie(signedIn.idToken, { expiresIn: KITCHEN_SESSION_MS });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(KITCHEN_SESSION_COOKIE, session, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: Math.floor(KITCHEN_SESSION_MS / 1000),
  });
  return response;
}
