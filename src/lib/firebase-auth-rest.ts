import { firebaseApiKey, firebaseEmulatorEnabled } from "@/lib/store-mode";

type SignInResult = { idToken: string; localId: string; email: string | null };

export async function signInWithFirebasePassword(email: string, password: string): Promise<SignInResult | null> {
  const apiKey = firebaseApiKey() || (firebaseEmulatorEnabled() ? "demo-api-key" : null);
  if (!apiKey) return null;
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim();
  const base = host
    ? `http://${host}/identitytoolkit.googleapis.com/v1`
    : "https://identitytoolkit.googleapis.com/v1";
  const response = await fetch(`${base}/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  if (!response.ok) return null;
  const payload = (await response.json()) as { idToken?: string; localId?: string; email?: string };
  if (!payload.idToken || !payload.localId) return null;
  return { idToken: payload.idToken, localId: payload.localId, email: payload.email ?? email };
}
