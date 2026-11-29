import { categories, manifest, type Background } from "@/lib/manifest";
import { cap, displayName, tierOf, type TierName } from "@/lib/format";

export const UPLOAD_BACKGROUND_ID = "bg-upload";
export const BACKGROUND_CATEGORY_ID = "background";

export type BackgroundChoice = {
  id: string;
  name: string;
  kind: "transparent" | "color" | "image" | "upload";
  value?: string;
  tier?: string;
  tags?: string[];
};

export type ResolvedBackground = {
  id: string;
  name: string;
  kind: "transparent" | "color" | "image";
  value?: string;
  tier: TierName | null;
  objectUrl?: string;
};

const catalog = new Map<string, Background>();
for (const background of manifest.backgrounds) catalog.set(background.id, background);

export function backgroundById(id: string): Background | null {
  return catalog.get(id) ?? null;
}

export function isKnownBackground(id: string): boolean {
  return catalog.has(id);
}

function asChoice(background: Background): BackgroundChoice {
  return {
    id: background.id,
    name: background.name,
    kind: background.kind,
    value: background.value,
    tier: background.tier,
    tags: background.tags,
  };
}

const UPLOAD_CHOICE: BackgroundChoice = { id: UPLOAD_BACKGROUND_ID, name: "Upload", kind: "upload" };

/**
 * Arrow cycle, manifest order: None (transparent), then the 21 scene images.
 * Upload is a Plain tile, not a step on the arrows (same as the design reference).
 */
export function backgroundOptions(): BackgroundChoice[] {
  const transparentSources = manifest.backgrounds.filter((background) => background.kind === "transparent");
  const transparent: BackgroundChoice[] =
    transparentSources.length > 0
      ? transparentSources.map((background) => ({ ...asChoice(background), name: "None (transparent)" }))
      : [{ id: "bg-transparent", name: "None (transparent)", kind: "transparent" }];
  const images = manifest.backgrounds.filter((background) => background.kind === "image").map(asChoice);
  return [...transparent, ...images];
}

/** Plain group: None/transparent, then upload your own. */
export function plainBackgrounds(): BackgroundChoice[] {
  return [...backgroundOptions().filter((option) => option.kind !== "image"), UPLOAD_CHOICE];
}

/** Scenes group: the Drive image backgrounds. */
export function sceneBackgrounds(): BackgroundChoice[] {
  return backgroundOptions().filter((option) => option.kind === "image");
}

export function backgroundChoiceById(id: string): BackgroundChoice | null {
  if (id === UPLOAD_BACKGROUND_ID) return UPLOAD_CHOICE;
  return backgroundOptions().find((option) => option.id === id) ?? null;
}

/** Name only. The panel heading uses this; the tier sits on the rarity line. */
export function backgroundChoiceName(id: string): string {
  if (id === UPLOAD_BACKGROUND_ID) return "Upload";
  const choice = backgroundChoiceById(id);
  if (!choice) return "Background";
  if (choice.kind === "transparent") return "None (transparent)";
  return displayName(choice.name);
}

/** Rail label, same shape as the other categories: name, then the tier. */
export function backgroundChoiceLabel(id: string): string {
  const name = backgroundChoiceName(id);
  const choice = backgroundChoiceById(id);
  const tier = choice ? tierOf(choice) : null;
  if (!tier || choice?.kind === "transparent" || choice?.kind === "upload") return name;
  return `${name} · ${cap(tier)}`;
}

export function cycleBackgroundId(current: string, dir: -1 | 1): string {
  const options = backgroundOptions();
  const index = options.findIndex((option) => option.id === current);
  if (index < 0) return dir < 0 ? options[options.length - 1].id : options[0].id;
  return options[(index + dir + options.length) % options.length].id;
}

/** Trait categories, then Background as the 5th rail item and phone chip. */
export function studioCategoryIds(): string[] {
  return [...categories.map((category) => category.id), BACKGROUND_CATEGORY_ID];
}

export function resolveBackground(id: string, uploadUrl?: string | null): ResolvedBackground {
  if (id === UPLOAD_BACKGROUND_ID) {
    if (uploadUrl) return { id, name: "Your image", kind: "image", tier: null, objectUrl: uploadUrl };
    return { id, name: "Upload", kind: "transparent", tier: null };
  }
  const found = backgroundById(id) ?? backgroundById(defaultBackgroundId());
  if (!found) {
    return { id: "bg-transparent", name: "None (transparent)", kind: "transparent", tier: null };
  }
  if (found.kind === "transparent") {
    return { id: found.id, name: "None (transparent)", kind: "transparent", tier: null };
  }
  return {
    id: found.id,
    name: found.name,
    kind: found.kind,
    value: found.value,
    tier: tierOf(found),
  };
}

/** Design reference: background defaults to transparent (manifest backgrounds[0]). */
export function defaultBackgroundId(): string {
  const none = backgroundOptions().find((option) => option.kind === "transparent");
  return none?.id ?? backgroundOptions()[0].id;
}
