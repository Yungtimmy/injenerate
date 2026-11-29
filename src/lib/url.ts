import { assetById, categories, defaultAssetId } from "@/lib/manifest";
import { defaultBackgroundId, isKnownBackground } from "@/lib/backgrounds";
import { initialStudioState, isExportSize, type StudioState } from "@/lib/selection";

type UrlPayload = {
  s?: Record<string, string | null>;
  bg?: string;
  size?: number;
};

export function encodeConfig(state: Pick<StudioState, "pick" | "backgroundId" | "exportSize">): string {
  const selection: Record<string, string> = {};
  for (const [categoryId, assetId] of Object.entries(state.pick)) {
    if (assetId) selection[categoryId] = assetId;
  }
  const payload: UrlPayload = {
    s: selection,
    bg: state.backgroundId,
    size: state.exportSize,
  };
  const json = JSON.stringify(payload);
  if (typeof btoa === "function") return btoa(json);
  return Buffer.from(json, "utf8").toString("base64");
}

export function decodeConfig(raw: string): StudioState | null {
  try {
    const normalized = raw.replace(/ /g, "+");
    const json = typeof atob === "function" ? atob(normalized) : Buffer.from(normalized, "base64").toString("utf8");
    const payload = JSON.parse(json) as UrlPayload;
    if (!payload || typeof payload !== "object" || !payload.s || typeof payload.s !== "object") return null;

    const base = initialStudioState();
    const pick: Record<string, string | null> = {};
    for (const category of categories) {
      const value = payload.s[category.id];
      if (typeof value !== "string" || value.length === 0) {
        pick[category.id] = category.required ? defaultAssetId(category) : null;
        continue;
      }
      const asset = assetById(value);
      if (!asset || asset.category !== category.id) {
        pick[category.id] = category.required ? defaultAssetId(category) : null;
        continue;
      }
      pick[category.id] = asset.id;
    }

    const backgroundId =
      typeof payload.bg === "string" && isKnownBackground(payload.bg) ? payload.bg : defaultBackgroundId();
    const exportSize = typeof payload.size === "number" && isExportSize(payload.size) ? payload.size : base.exportSize;

    return {
      pick,
      activeId: base.activeId,
      backgroundId,
      exportSize,
    };
  } catch {
    return null;
  }
}
