import { describe, expect, it } from "vitest";
import { defaultPick } from "@/lib/manifest";
import {
  comboKey,
  nextSaveSource,
  normalizeCharacterName,
  SaveValidationError,
  validateSaveRequest,
} from "@/lib/save-character";

const visitorId = "2f1c0a6e-7b44-4d2a-9c1e-6a8b0d4f1234";

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    visitorId,
    pick: defaultPick(),
    backgroundId: "bg-transparent",
    source: "save",
    ...overrides,
  };
}

describe("save validation", () => {
  it("accepts a complete studio selection", () => {
    const saved = validateSaveRequest(validPayload({ name: "  Late night leather  " }));
    expect(saved.pick).toEqual(defaultPick());
    expect(saved.name).toBe("Late night leather");
    expect(saved.source).toBe("save");
    expect(saved.comboKey).toBe(comboKey(defaultPick(), "bg-transparent"));
  });

  it("rejects unknown traits, missing categories, and junk backgrounds", () => {
    expect(() => validateSaveRequest(validPayload({ pick: { ...defaultPick(), body: "hair-afro" } }))).toThrow(
      SaveValidationError,
    );
    expect(() => validateSaveRequest(validPayload({ pick: { body: "body-bronzy" } }))).toThrow(SaveValidationError);
    expect(() => validateSaveRequest(validPayload({ backgroundId: "bg-not-real" }))).toThrow(SaveValidationError);
    expect(() => validateSaveRequest(validPayload({ pick: { ...defaultPick(), extra: "nope" } }))).toThrow(
      SaveValidationError,
    );
    expect(() => validateSaveRequest(validPayload({ visitorId: "not-a-uuid" }))).toThrow(SaveValidationError);
  });

  it("requires an uploaded image only for custom backgrounds", () => {
    expect(() => validateSaveRequest(validPayload({ backgroundId: "bg-upload" }))).toThrow(SaveValidationError);
    expect(() =>
      validateSaveRequest(
        validPayload({
          upload: { mime: "image/png", data: Buffer.from("not-an-image").toString("base64") },
        }),
      ),
    ).toThrow(SaveValidationError);
  });

  it("upgrades a download row to save and never downgrades a save", () => {
    expect(nextSaveSource(null, "download")).toBe("download");
    expect(nextSaveSource("download", "save")).toBe("save");
    expect(nextSaveSource("save", "download")).toBe("save");
    expect(nextSaveSource("save", "save")).toBe("save");
  });

  it("treats a blank name as untitled", () => {
    expect(normalizeCharacterName("   ")).toBeNull();
    expect(() => normalizeCharacterName("x".repeat(81))).toThrow(SaveValidationError);
  });
});
