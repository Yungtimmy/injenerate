import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defaultPick } from "@/lib/manifest";
import { validateSaveRequest } from "@/lib/save-character";

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.FIREBASE_PROJECT_ID || "demo-injenerate";

describe("firebase emulator store", () => {
  beforeAll(() => {
    if (!emulator) return;
    process.env.FIREBASE_PROJECT_ID = projectId;
    process.env.FIRESTORE_EMULATOR_HOST = emulator;
  });

  afterAll(async () => {
    if (!emulator) return;
    const { getAdminDb } = await import("@/lib/firebase-admin");
    const db = getAdminDb();
    for (const name of ["saved_characters", "saved_character_uploads", "save_rate_limits", "admins"]) {
      const snap = await db.collection(name).get();
      await Promise.all(snap.docs.map((doc) => doc.ref.delete()));
    }
  });

  it("upserts one document per visitor and combination and upgrades download to save", async () => {
    if (!emulator) return;
    const { upsertSavedCharacter, listSavedCharacters } = await import("@/lib/saved-store");
    const visitorId = "2f1c0a6e-7b44-4d2a-9c1e-6a8b0d4f1234";
    const first = validateSaveRequest({
      visitorId,
      pick: defaultPick(),
      backgroundId: "bg-transparent",
      source: "download",
    });
    const downloaded = await upsertSavedCharacter(first);
    expect(downloaded.source).toBe("download");

    const saved = await upsertSavedCharacter(
      validateSaveRequest({
        visitorId,
        pick: defaultPick(),
        backgroundId: "bg-transparent",
        source: "save",
        name: "Late night leather",
      }),
    );
    expect(saved.id).toBe(downloaded.id);
    expect(saved.source).toBe("save");
    expect(saved.name).toBe("Late night leather");

    const again = await upsertSavedCharacter(first);
    expect(again.source).toBe("save");
    const rows = await listSavedCharacters();
    expect(rows.filter((row) => row.visitorId === visitorId)).toHaveLength(1);
  });

  it("blocks anonymous Firestore reads of saved characters", async () => {
    if (!emulator) return;
    const response = await fetch(
      `http://${emulator}/v1/projects/${projectId}/databases/(default)/documents/saved_characters`,
    );
    expect(response.status).toBeGreaterThanOrEqual(400);
  });
});
