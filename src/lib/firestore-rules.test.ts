import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("firestore rules", () => {
  const rules = readFileSync(path.resolve(__dirname, "../../firestore.rules"), "utf8");

  it("denies client reads and writes of saved characters", () => {
    expect(rules).toContain("match /saved_characters/{characterId}");
    expect(rules).toContain("allow read, write: if false;");
    expect(rules).toContain("match /saved_character_uploads/{characterId}");
  });

  it("lets an admin read only their own admin document", () => {
    expect(rules).toContain("match /admins/{userId}");
    expect(rules).toContain("allow read: if isKitchenAdmin() && request.auth.uid == userId;");
    expect(rules).toContain("allow write: if false;");
  });
});
