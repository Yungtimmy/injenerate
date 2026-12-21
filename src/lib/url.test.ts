import { describe, expect, it } from "vitest";
import { initialStudioState, selectionReducer } from "@/lib/selection";
import { configHash, exportFilename } from "@/lib/export";
import { defaultBackgroundId } from "@/lib/backgrounds";
import { decodeConfig, encodeConfig } from "@/lib/url";

describe("url state", () => {
  it("round-trips a character and background without an export size", () => {
    let state = initialStudioState();
    state = selectionReducer(state, { type: "cycle", categoryId: "clothing", dir: 1 });
    state = selectionReducer(state, { type: "set", categoryId: "mask", assetId: null });
    state = selectionReducer(state, { type: "background", backgroundId: "bg-studio-light" });

    const encoded = encodeConfig(state);
    const payload = JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as Record<string, unknown>;
    expect(payload).not.toHaveProperty("size");
    const decoded = decodeConfig(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded?.pick).toEqual(state.pick);
    expect(decoded?.backgroundId).toBe("bg-studio-light");
    expect(decoded).not.toHaveProperty("exportSize");

    const legacy = Buffer.from(JSON.stringify({ ...payload, size: 1024 }), "utf8").toString("base64");
    expect(decodeConfig(legacy)?.backgroundId).toBe("bg-studio-light");
    expect(decodeConfig(legacy)).not.toHaveProperty("exportSize");
  });

  it("round-trips the default transparent background", () => {
    const state = initialStudioState();
    expect(state.backgroundId).toBe(defaultBackgroundId());
    expect(state.backgroundId).toBe("bg-transparent");
    const decoded = decodeConfig(encodeConfig(state));
    expect(decoded?.backgroundId).toBe("bg-transparent");
  });

  it("restores required defaults when the payload omits them and ignores garbage", () => {
    const encoded = encodeConfig({
      pick: { clothing: "clothing-black-leather-jacket", mask: null, body: null, face: null },
      backgroundId: "bg-transparent",
    });
    const payload = JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as { s: Record<string, string> };
    delete payload.s.body;
    delete payload.s.face;
    payload.s.clothing = "not-a-real-trait";
    const decoded = decodeConfig(Buffer.from(JSON.stringify(payload), "utf8").toString("base64"));
    expect(decoded?.pick.body).toBe("body-bronzy");
    expect(decoded?.pick.face).toBe("face-smile-black");
    expect(decoded?.pick.clothing).toBeNull();
    expect(decodeConfig("%%%")).toBeNull();
  });

  it("names the file from a stable hash that ignores key order", () => {
    const expected = configHash(initialStudioState().pick, "bg-transparent");
    const reordered = configHash(
      {
        mask: "mask-neon-bandana",
        body: "body-bronzy",
        face: "face-smile-black",
        clothing: "clothing-black-leather-jacket",
      },
      "bg-transparent",
    );
    expect(reordered).toBe(expected);
    expect(exportFilename(initialStudioState().pick, "bg-transparent")).toBe(`injenerate-${expected}.png`);
    expect(configHash({ a: "none" }, "bg-transparent")).not.toBe(expected);
  });
});
