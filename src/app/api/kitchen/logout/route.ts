import { NextResponse } from "next/server";
import { LOCAL_KITCHEN_COOKIE } from "@/lib/kitchen-session";
import { kitchenAuthMode } from "@/lib/store-mode";
import { createServerSupabase } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST() {
  if (kitchenAuthMode() === "supabase") {
    const supabase = await createServerSupabase();
    await supabase?.auth.signOut();
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(LOCAL_KITCHEN_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
