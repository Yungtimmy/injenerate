export const PREVIEW_EDGE = 1024;

export function traitPublicPath(file: string): string {
  return `/traits/${file}`;
}

export function previewPublicPath(file: string): string {
  return `/preview/${file.replace(/\.png$/i, ".webp")}`;
}

/**
 * Thumbnail crops are authored against a 2048 reference (the studio prototype)
 * and scaled onto the 1024 preview copies.
 */
export const THUMB_CROP: Record<string, [number, number, number]> = {
  body: [300, 480, 1480],
  clothing: [380, 1180, 1340],
  face: [860, 720, 700],
  mask: [520, 420, 1120],
};

export function thumbStyle(
  categoryId: string,
  files: string[],
  boxPx: number,
): {
  backgroundImage?: string;
  backgroundSize?: string;
  backgroundPosition?: string;
  backgroundRepeat?: "no-repeat";
} {
  if (files.length === 0 || boxPx <= 0) return {};
  const crop = THUMB_CROP[categoryId] ?? [0, 0, 2048];
  const [x, y, w] = crop.map((value) => (value * PREVIEW_EDGE) / 2048);
  const scale = boxPx / w;
  const size = PREVIEW_EDGE * scale;
  const position = `${-x * scale}px ${-y * scale}px`;
  return {
    backgroundImage: files.map((file) => `url('${previewPublicPath(file)}')`).join(","),
    backgroundSize: files.map(() => `${size}px ${size}px`).join(","),
    backgroundPosition: files.map(() => position).join(","),
    backgroundRepeat: "no-repeat" as const,
  };
}
