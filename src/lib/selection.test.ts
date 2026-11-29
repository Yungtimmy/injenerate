import { describe, expect, it } from "vitest";
import { assetById, groupKey, groupsOf } from "@/lib/manifest";
import {
  backgroundChoiceLabel,
  backgroundOptions,
  defaultBackgroundId,
  plainBackgrounds,
  sceneBackgrounds,
  studioCategoryIds,
} from "@/lib/backgrounds";
import { initialStudioState, mulberry32, selectionReducer } from "@/lib/selection";

function groupOf(assetId: string | null): string | null {
  const asset = assetById(assetId);
  return asset ? groupKey(asset) : null;
}

describe("selection", () => {
  it("cycles through every group and wraps", () => {
    const start = initialStudioState();
    const groups = groupsOf("clothing");
    let state = start;
    const seen: Array<string | null> = [groupOf(state.pick.clothing)];
    for (let i = 0; i < groups.length; i += 1) {
      state = selectionReducer(state, { type: "cycle", categoryId: "clothing", dir: 1 });
      seen.push(groupOf(state.pick.clothing));
    }
    expect(seen[seen.length - 1]).toBe(seen[0]);
    expect(new Set(seen).size).toBe(groups.length);
    expect(seen).toContain(null);
    const stepped = selectionReducer(state, { type: "cycle", categoryId: "clothing", dir: -1 });
    expect(groupOf(stepped.pick.clothing)).not.toBe(groupOf(state.pick.clothing));
  });

  it("never empties a required category", () => {
    let state = initialStudioState();
    for (let i = 0; i < 40; i += 1) {
      state = selectionReducer(state, { type: "cycle", categoryId: "body", dir: 1 });
      expect(state.pick.body).toBeTruthy();
      state = selectionReducer(state, { type: "set", categoryId: "body", assetId: null });
      expect(state.pick.body).toBeTruthy();
    }
  });

  it("resets one category and resets all back to the defaults", () => {
    let state = initialStudioState();
    const clothing = state.pick.clothing;
    const horns = state.pick.horns;
    state = selectionReducer(state, { type: "cycle", categoryId: "clothing", dir: 1 });
    state = selectionReducer(state, { type: "set", categoryId: "horns", assetId: null });
    expect(state.pick.clothing).not.toBe(clothing);
    expect(state.pick.horns).toBeNull();
    state = selectionReducer(state, { type: "reset", categoryId: "clothing" });
    expect(state.pick.clothing).toBe("clothing-ash-cloth-common");
    expect(state.pick.horns).toBeNull();
    state = selectionReducer(state, { type: "resetAll" });
    expect(state.pick.clothing).toBe(clothing);
    expect(state.pick.horns).toBe(horns);
    expect(state.pick).toEqual(initialStudioState().pick);
  });

  it("randomize is deterministic for a seed and keeps required traits", () => {
    const a = selectionReducer(initialStudioState(), { type: "randomize", rng: mulberry32(7) });
    const b = selectionReducer(initialStudioState(), { type: "randomize", rng: mulberry32(7) });
    expect(a.pick).toEqual(b.pick);
    expect(a.backgroundId).toBe(b.backgroundId);
    expect(a.pick.body).toBeTruthy();
    expect(a.pick.eyes).toBeTruthy();
    expect(backgroundOptions().some((option) => option.id === a.backgroundId && option.kind !== "upload")).toBe(true);
    const c = selectionReducer(initialStudioState(), { type: "randomize", rng: mulberry32(8) });
    expect(c.pick).not.toEqual(a.pick);
  });

  it("cycles every background, including the 21 images, and wraps", () => {
    const options = backgroundOptions();
    const scenes = sceneBackgrounds();
    const plain = plainBackgrounds();
    expect(scenes).toHaveLength(21);
    expect(scenes.every((option) => option.kind === "image")).toBe(true);
    expect(plain.map((option) => option.kind)).toEqual(["transparent", "upload"]);
    expect(options.filter((option) => option.kind === "image")).toHaveLength(21);
    expect(options.some((option) => option.kind === "upload" || option.kind === "color")).toBe(false);
    const none = options.find((option) => option.kind === "transparent");
    expect(none).toBeTruthy();
    expect(backgroundChoiceLabel(none!.id)).toBe("None (transparent)");
    expect(studioCategoryIds().at(-1)).toBe("background");
    expect(studioCategoryIds().slice(0, 4)).toEqual(["body", "clothing", "eyes", "horns"]);

    let state = initialStudioState();
    expect(state.backgroundId).toBe(defaultBackgroundId());
    expect(options[0].id).toBe(state.backgroundId);
    expect(options[0].kind).toBe("transparent");

    const seen = [state.backgroundId];
    for (let i = 0; i < options.length; i += 1) {
      state = selectionReducer(state, { type: "cycle", categoryId: "background", dir: 1 });
      seen.push(state.backgroundId);
    }
    expect(seen[seen.length - 1]).toBe(seen[0]);
    expect(new Set(seen)).toEqual(new Set(options.map((option) => option.id)));

    const back = selectionReducer(state, { type: "cycle", categoryId: "background", dir: -1 });
    expect(back.backgroundId).toBe(options[options.length - 1].id);

    state = selectionReducer(state, { type: "set", categoryId: "background", assetId: "bg-transparent" });
    expect(state.backgroundId).toBe("bg-transparent");
    state = selectionReducer(state, { type: "reset", categoryId: "background" });
    expect(state.backgroundId).toBe(defaultBackgroundId());
    state = selectionReducer(state, { type: "cycle", categoryId: "background", dir: 1 });
    state = selectionReducer(state, { type: "resetAll" });
    expect(state.backgroundId).toBe(defaultBackgroundId());
    expect(state.pick).toEqual(initialStudioState().pick);
  });
});
