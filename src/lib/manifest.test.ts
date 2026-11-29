import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  artboardSpan,
  assetById,
  assetScale,
  defaultPick,
  manifest,
  manifestSchema,
  validateManifest,
} from "@/lib/manifest";
import { readPngSize } from "@/lib/png";
import { readTraitPngSize, traitDiskPath, validateAssetFiles } from "@/lib/validate-files";

describe("manifest schema", () => {
  it("parses the shipped manifest", () => {
    expect(manifest.version).toBe(1);
    expect(manifest.canvas).toEqual({ width: 3600, height: 3600 });
    expect(manifest.assets.length).toBeGreaterThan(90);
    expect(manifestSchema.parse(manifest).categories.map((category) => category.id)).toEqual([
      "body",
      "clothing",
      "eyes",
      "horns",
    ]);
  });

  it("rejects a broken document", () => {
    expect(() => manifestSchema.parse({ version: 2 })).toThrow();
  });

  it("rejects duplicate ids and a required category with no default", () => {
    const duplicate = structuredClone(manifest);
    duplicate.assets[1].id = duplicate.assets[0].id;
    expect(validateManifest(duplicate).some((error) => error.includes("duplicate asset id"))).toBe(true);

    const missingDefault = structuredClone(manifest);
    const body = missingDefault.categories.find((category) => category.id === "body");
    if (!body) throw new Error("body missing");
    body.defaultAssetId = undefined;
    body.required = true;
    expect(validateManifest(missingDefault).some((error) => error.includes("no defaultAssetId"))).toBe(true);

    const unknownHide = structuredClone(manifest);
    unknownHide.assets[0].hides = ["not-a-category"];
    expect(validateManifest(unknownHide).some((error) => error.includes("hides unknown"))).toBe(true);
  });

  it("keeps the founder defaults", () => {
    expect(defaultPick()).toMatchObject({
      body: "body-abyss-flesh-epic",
      clothing: "clothing-ash-cloth-common",
      eyes: "eyes-abyss-flame-eyes",
      horns: "horns-m-c-obsidian-rare",
    });
  });
});

describe("trait files", () => {
  it("every src exists and has a preview", () => {
    expect(validateAssetFiles()).toEqual([]);
  });

  it("native width × scale equals the artboard for every asset", () => {
    for (const asset of manifest.assets) {
      const size = readTraitPngSize(asset.src);
      const scale = assetScale(asset);
      expect(artboardSpan(size.width, scale), asset.id).toBe(manifest.canvas.width);
      expect(artboardSpan(size.height, scale), asset.id).toBe(manifest.canvas.height);
      expect(asset.file).toBe(asset.src);
      expect(readFileSync(traitDiskPath(asset.src)).byteLength).toBeGreaterThan(32);
    }
  });

  it("reads a png header", () => {
    const asset = assetById("clothing-ash-cloth-common");
    expect(asset?.scale).toBe(1.5);
    expect(readPngSize(readFileSync(traitDiskPath(asset!.src)))).toEqual({ width: 2400, height: 2400 });
  });
});
