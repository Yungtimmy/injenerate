import { describe, expect, it } from "vitest";
import { canReadKitchen, visitorLabel } from "@/lib/kitchen-access";
import { kitchenStats, matchesKitchenSearch } from "@/lib/kitchen-stats";
import type { SavedCharacter } from "@/lib/saved-store";
import { defaultPick } from "@/lib/manifest";

describe("kitchen access", () => {
  it("lets only listed admin ids read Kitchen", () => {
    expect(canReadKitchen(null, ["admin-1"])).toBe(false);
    expect(canReadKitchen({ userId: "visitor", email: null }, ["admin-1"])).toBe(false);
    expect(canReadKitchen({ userId: "admin-1", email: "a@example.com" }, ["admin-1"])).toBe(true);
  });

  it("shows a short visitor label without exposing the full id", () => {
    expect(visitorLabel("7f3a91c2-1111-4111-8111-111111111111")).toBe("7f3a");
  });
});

function row(partial: Partial<SavedCharacter> = {}): SavedCharacter {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    visitorId: "7f3a91c2-1111-4111-8111-111111111111",
    comboKey: "combo",
    pick: defaultPick(),
    backgroundId: "bg-teal",
    name: "Late night leather",
    source: "save",
    previewMime: "image/webp",
    hasPreview: true,
    hasUpload: false,
    configHash: "abcd1234",
    createdAt: "2026-12-23T11:42:00.000Z",
    updatedAt: "2026-12-23T11:42:00.000Z",
    ...partial,
  };
}

describe("kitchen stats and search", () => {
  it("counts saves, visitors, and the most saved mask", () => {
    const stats = kitchenStats(
      [
        row(),
        row({
          id: "22222222-2222-4222-8222-222222222222",
          visitorId: "aaaaaaaa-1111-4111-8111-111111111111",
          pick: { ...defaultPick(), mask: "mask-gas-mask-2" },
        }),
        row({
          id: "33333333-3333-4333-8333-333333333333",
          pick: { ...defaultPick(), mask: "mask-gas-mask-2" },
        }),
      ],
      new Date("2026-12-23T18:00:00.000Z"),
    );
    expect(stats.total).toBe(3);
    expect(stats.visitors).toBe(2);
    expect(stats.mostSavedMask).toBe("Gas Mask 2");
  });

  it("searches by name or trait and can scope to one category", () => {
    const saved = row();
    expect(matchesKitchenSearch(saved, "late night", "all")).toBe(true);
    expect(matchesKitchenSearch(saved, "neon", "all")).toBe(true);
    expect(matchesKitchenSearch(saved, "neon", "mask")).toBe(true);
    expect(matchesKitchenSearch(saved, "neon", "body")).toBe(false);
  });
});
