import { manifest, type Background } from "@/lib/manifest";
import { tierOf, type TierName } from "@/lib/format";

/** Studio solids. Image backgrounds stay in the manifest. */
export const SOLID_BACKGROUNDS: Background[] = [
  { id: "bg-color-ink", name: "Ink", kind: "color", value: "#12110f" },
  { id: "bg-color-ash", name: "Ash", kind: "color", value: "#4a453e" },
  { id: "bg-color-bone", name: "Bone", kind: "color", value: "#e4d9c8" },
  { id: "bg-color-ember", name: "Ember", kind: "color", value: "#7c3b2d" },
  { id: "bg-color-night", name: "Night", kind: "color", value: "#1a2233" },
];

export const UPLOAD_BACKGROUND_ID = "bg-upload";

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

/** Picker order: transparent, solids, then manifest images. */
export function pickerBackgrounds(): Background[] {
  const transparent = manifest.backgrounds.filter((background) => background.kind === "transparent");
  const colors = manifest.backgrounds.filter((background) => background.kind === "color");
  const images = manifest.backgrounds.filter((background) => background.kind === "image");
  return [...transparent, ...colors, ...SOLID_BACKGROUNDS, ...images];
}

export function resolveBackground(id: string, uploadUrl?: string | null): ResolvedBackground {
  if (id === UPLOAD_BACKGROUND_ID && uploadUrl) {
    return { id, name: "Your image", kind: "image", tier: null, objectUrl: uploadUrl };
  }
  const found = backgroundById(id) ?? backgroundById("bg-transparent");
  if (!found) {
    return { id: "bg-transparent", name: "Transparent", kind: "transparent", tier: null };
  }
  return {
    id: found.id,
    name: found.name,
    kind: found.kind,
    value: found.value,
    tier: tierOf(found),
  };
}

export function defaultBackgroundId(): string {
  return manifest.backgrounds.find((background) => background.kind === "transparent")?.id ?? manifest.backgrounds[0].id;
}
