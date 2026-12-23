import { cookies } from "next/headers";
import { getAdminAuth } from "@/lib/firebase-admin";
import { isKitchenAdmin } from "@/lib/saved-store";
import { kitchenAuthMode } from "@/lib/store-mode";
import type { KitchenIdentity } from "@/lib/kitchen-access";

export const KITCHEN_SESSION_COOKIE = "injenerate.kitchen";
export const KITCHEN_SESSION_MS = 60 * 60 * 24 * 5 * 1000;

export async function getKitchenIdentity(): Promise<KitchenIdentity | null> {
  if (kitchenAuthMode() !== "firebase") return null;
  const store = await cookies();
  const token = store.get(KITCHEN_SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const decoded = await getAdminAuth().verifySessionCookie(token, true);
    return { userId: decoded.uid, email: decoded.email ?? null };
  } catch {
    return null;
  }
}

export async function requireKitchenAdmin(): Promise<KitchenIdentity | null> {
  const identity = await getKitchenIdentity();
  if (!identity) return null;
  return (await isKitchenAdmin(identity.userId)) ? identity : null;
}
