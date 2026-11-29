import { describe, expect, it } from "vitest";
import { defaultPick, manifest, type Manifest } from "@/lib/manifest";
import { layerNumber, resolveRenderStack } from "@/lib/layers";

describe("layer ordering", () => {
  it("sorts the default character back to front", () => {
    const stack = resolveRenderStack(defaultPick());
    expect(stack.map((asset) => asset.category)).toEqual(["body", "clothing", "eyes", "horns"]);
    expect(stack.map((asset) => layerNumber(asset))).toEqual([20, 40, 60, 85]);
  });

  it("drops categories hidden by another selected asset and honours an asset layer override", () => {
    const source: Manifest = {
      version: 1,
      canvas: { width: 3600, height: 3600 },
      categories: [
        { id: "body", label: "Body", layer: 20, displayOrder: 1, required: true, allowNone: false, defaultAssetId: "body-a" },
        { id: "mouth", label: "Mouth", layer: 50, displayOrder: 2, required: true, allowNone: false, defaultAssetId: "mouth-a" },
        { id: "mask", label: "Mask", layer: 90, displayOrder: 3, required: false, allowNone: true },
        { id: "pet", label: "Pet", layer: 10, displayOrder: 4, required: false, allowNone: true },
      ],
      assets: [
        { id: "body-a", name: "Body", category: "body", file: "body.png", src: "body.png", displayOrder: 1 },
        { id: "mouth-a", name: "Mouth", category: "mouth", file: "mouth.png", src: "mouth.png", displayOrder: 1 },
        {
          id: "mask-a",
          name: "Mask",
          category: "mask",
          file: "mask.png",
          src: "mask.png",
          displayOrder: 1,
          hides: ["mouth"],
        },
        {
          id: "pet-front",
          name: "Parrot",
          category: "pet",
          file: "pet.png",
          src: "pet.png",
          displayOrder: 1,
          layer: 110,
        },
      ],
      backgrounds: [{ id: "bg-transparent", name: "Transparent", kind: "transparent" }],
    };

    const stack = resolveRenderStack(
      { body: "body-a", mouth: "mouth-a", mask: "mask-a", pet: "pet-front" },
      source,
    );
    expect(stack.map((asset) => asset.id)).toEqual(["body-a", "mask-a", "pet-front"]);
  });

  it("uses the shipped manifest layer table for horns above clothing and eyes", () => {
    const horns = manifest.categories.find((category) => category.id === "horns");
    const eyes = manifest.categories.find((category) => category.id === "eyes");
    const clothing = manifest.categories.find((category) => category.id === "clothing");
    expect(horns?.layer).toBe(85);
    expect(eyes?.layer).toBe(60);
    expect(clothing?.layer).toBe(40);
  });
});
