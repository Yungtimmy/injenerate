export type StoreMode = "firebase" | "off";

export function firebaseProjectId(): string | null {
  return process.env.FIREBASE_PROJECT_ID?.trim() || process.env.GCLOUD_PROJECT?.trim() || null;
}

export function firebaseClientEmail(): string | null {
  return process.env.FIREBASE_CLIENT_EMAIL?.trim() || null;
}

export function firebasePrivateKey(): string | null {
  const raw = process.env.FIREBASE_PRIVATE_KEY;
  if (!raw) return null;
  return raw.replace(/\\n/g, "\n");
}

export function firebaseApiKey(): string | null {
  return process.env.FIREBASE_API_KEY?.trim() || null;
}

export function firebaseEmulatorEnabled(): boolean {
  return Boolean(process.env.FIRESTORE_EMULATOR_HOST?.trim() && firebaseProjectId());
}

export function firebaseConfigured(): boolean {
  if (firebaseEmulatorEnabled()) return true;
  return Boolean(firebaseProjectId() && firebaseClientEmail() && firebasePrivateKey() && firebaseApiKey());
}

export function storeMode(): StoreMode {
  return firebaseConfigured() ? "firebase" : "off";
}

export function kitchenAuthMode(): "firebase" | "off" {
  return firebaseConfigured() ? "firebase" : "off";
}
