import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { canReadKitchen, type KitchenIdentity } from "@/lib/kitchen-access";
import { currentUserIsKitchenAdmin, listAdminIds } from "@/lib/saved-store";
import { kitchenAuthMode, storeMode } from "@/lib/store-mode";
import { createServerSupabase } from "@/lib/supabase/server";

export const LOCAL_KITCHEN_COOKIE = "injenerate.kitchen";

function localSecret(): string {
  return process.env.KITCHEN_SESSION_SECRET || process.env.KITCHEN_LOCAL_PASSWORD || "local-kitchen";
}

export function signLocalKitchenSession(email: string): string {
  const payload = Buffer.from(JSON.stringify({ email, iat: Date.now() }), "utf8").toString("base64url");
  const sig = createHmac("sha256", localSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function readLocalKitchenSession(token: string | undefined): KitchenIdentity | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", localSecret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { email?: string };
    const email = process.env.KITCHEN_LOCAL_EMAIL?.trim();
    if (!parsed.email || !email || parsed.email !== email) return null;
    return { userId: `local:${email}`, email };
  } catch {
    return null;
  }
}

export function verifyLocalKitchenLogin(email: string, password: string): boolean {
  const expectedEmail = process.env.KITCHEN_LOCAL_EMAIL?.trim();
  const expectedPassword = process.env.KITCHEN_LOCAL_PASSWORD ?? "";
  if (!expectedEmail || !expectedPassword) return false;
  const emailOk = email.trim() === expectedEmail;
  const a = Buffer.from(password);
  const b = Buffer.from(expectedPassword);
  const passwordOk = a.length === b.length && timingSafeEqual(a, b);
  return emailOk && passwordOk;
}

export async function getKitchenIdentity(): Promise<KitchenIdentity | null> {
  const mode = kitchenAuthMode();
  if (mode === "local") {
    const store = await cookies();
    return readLocalKitchenSession(store.get(LOCAL_KITCHEN_COOKIE)?.value);
  }
  if (mode !== "supabase") return null;
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return {
    userId: String(data.claims.sub),
    email: typeof data.claims.email === "string" ? data.claims.email : null,
  };
}

export async function requireKitchenAdmin(): Promise<KitchenIdentity | null> {
  const identity = await getKitchenIdentity();
  if (!identity) return null;
  if (storeMode() === "supabase") {
    return (await currentUserIsKitchenAdmin()) ? identity : null;
  }
  const adminIds = await listAdminIds();
  return canReadKitchen(identity, adminIds) ? identity : null;
}
