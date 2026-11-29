import { categories, manifest, type Background } from "@/lib/manifest";
import { cap, displayName, tierOf, type TierName } from "@/lib/format";

/** Studio solids. Image backgrounds stay in the manifest. */
export const SOLID_BACKGROUNDS: Background[] = [
  { id: "bg-color-ink", name: "Ink", kind: "color", value: "#12110f" },
  { id: "bg-color-ash", name: "Ash", kind: "color", value: "#4a453e" },
  { id: "bg-color-bone", name: "Bone", kind: "color", value: "#e4d9c8" },
  { id: "bg-color-ember", name: "Ember", kind: "color", value: "#7c3b2d" },
  { id: "bg-color-night", name: "Night", kind: "color", value: "#1a2233" },
];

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
for (const background of SOLID_BACKGROUNDS) catalog.set(background.id, background);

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

/**
 * Rail order: every manifest image, then solid colours, transparent, and upload.
 * Images stay a real category; the studio extras sit at the end of the same list.
 */
export function backgroundOptions(): BackgroundChoice[] {
  const images = manifest.backgrounds.filter((background) => background.kind === "image").map(asChoice);
  const colors = [
    ...manifest.backgrounds.filter((background) => background.kind === "color").map(asChoice),
    ...SOLID_BACKGROUNDS.map(asChoice),
  ];
  const transparentSources = manifest.backgrounds.filter((background) => background.kind === "transparent");
  const transparent: BackgroundChoice[] =
    transparentSources.length > 0
      ? transparentSources.map((background) => ({ ...asChoice(background), name: "None (transparent)" }))
      : [{ id: "bg-transparent", name: "None (transparent)", kind: "transparent" }];
  return [
    ...images,
    ...colors,
    ...transparent,
    { id: UPLOAD_BACKGROUND_ID, name: "Upload", kind: "upload" },
  ];
}

export function backgroundChoiceById(id: string): BackgroundChoice | null {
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
  let index = options.findIndex((option) => option.id === current);
  if (index < 0) index = 0;
  return options[(index + dir + options.length) % options.length].id;
}

/** Background, then the manifest categories, in rail and keyboard order. */
export function studioCategoryIds(): string[] {
  return [BACKGROUND_CATEGORY_ID, ...categories.map((category) => category.id)];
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

/** First manifest image. The studio never opens on an empty background. */
export function defaultBackgroundId(): string {
  const image = manifest.backgrounds.find((background) => background.kind === "image");
  if (!image) throw new Error("manifest has no image background");
  return image.id;
}
