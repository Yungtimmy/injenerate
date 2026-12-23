import { NextResponse } from "next/server";
import {
  LOCAL_KITCHEN_COOKIE,
  signLocalKitchenSession,
  verifyLocalKitchenLogin,
} from "@/lib/kitchen-session";
import { kitchenAuthMode } from "@/lib/store-mode";
import { createServerSupabase } from "@/lib/supabase/server";
import { listAdminIds } from "@/lib/saved-store";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const mode = kitchenAuthMode();
  if (mode === "off") {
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

  if (mode === "local") {
    if (!verifyLocalKitchenLogin(email, password)) {
      return NextResponse.json({ error: "Those admin details did not match" }, { status: 401 });
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set(LOCAL_KITCHEN_COOKIE, signLocalKitchenSession(email), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
    });
    return response;
  }

  const supabase = await createServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "Kitchen is not configured" }, { status: 503 });
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return NextResponse.json({ error: "Those admin details did not match" }, { status: 401 });
  }
  const adminIds = await listAdminIds();
  if (!adminIds.includes(data.user.id)) {
    await supabase.auth.signOut();
    return NextResponse.json({ error: "This account is not a Kitchen admin" }, { status: 403 });
  }
  return NextResponse.json({ ok: true });
}
