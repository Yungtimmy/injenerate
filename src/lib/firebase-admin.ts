import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import {
  firebaseClientEmail,
  firebaseConfigured,
  firebaseEmulatorEnabled,
  firebasePrivateKey,
  firebaseProjectId,
} from "@/lib/store-mode";

let app: App | null = null;

export function getFirebaseApp(): App {
  if (!firebaseConfigured()) throw new Error("Firebase is not configured");
  if (app) return app;
  if (getApps()[0]) {
    app = getApps()[0]!;
    return app;
  }

  const projectId = firebaseProjectId();
  if (!projectId) throw new Error("FIREBASE_PROJECT_ID is not set");

  if (firebaseEmulatorEnabled()) {
    app = initializeApp({ projectId });
    return app;
  }

  const clientEmail = firebaseClientEmail();
  const privateKey = firebasePrivateKey();
  if (!clientEmail || !privateKey) throw new Error("Firebase service account is not set");
  app = initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
    projectId,
  });
  return app;
}

export function getAdminAuth(): Auth {
  return getAuth(getFirebaseApp());
}

export function getAdminDb(): Firestore {
  return getFirestore(getFirebaseApp());
}
