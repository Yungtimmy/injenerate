import { assetById, categories } from "@/lib/manifest";
import { backgroundById } from "@/lib/backgrounds";
import { displayName } from "@/lib/format";
import { configHash } from "@/lib/export";

/**
 * CW721-shaped metadata seam. v1 does not upload or mint.
 * See docs/INJECTIVE.md.
 */
export function toMetadata(pick: Record<string, string | null>, backgroundId: string) {
  const attributes: Array<{ trait_type: string; value: string }> = [];
  for (const category of categories) {
    const asset = assetById(pick[category.id]);
    if (!asset) continue;
    const variant = asset.variant ? ` ${asset.variant}` : "";
    attributes.push({
      trait_type: category.label,
      value: `${displayName(asset.name)}${variant}`.trim(),
    });
  }
  const background = backgroundById(backgroundId);
  if (background && background.kind !== "transparent") {
    attributes.push({ trait_type: "Background", value: displayName(background.name) });
  }
  const hash = configHash(pick, backgroundId);
  return {
    name: `INJENERATE #${hash}`,
    description: "Off-chain INJENERATE character. Injective minting is not part of v1.",
    image: `injenerate-${hash}.png`,
    attributes,
  };
}
