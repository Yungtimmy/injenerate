import { manifest, type Asset } from "@/lib/manifest";
import { previewPublicPath, traitPublicPath } from "@/lib/paths";
import { paintCharacter, type PaintBackground, type PaintContext } from "@/lib/render";
import type { ResolvedBackground } from "@/lib/backgrounds";
import { EXPORT_PX } from "@/lib/export";

const previewCache = new Map<string, Promise<HTMLImageElement>>();
const fullCache = new Map<string, HTMLImageElement>();
const objectCache = new Map<string, Promise<HTMLImageElement>>();

function loadElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      if (typeof image.decode === "function") {
        image.decode().then(() => resolve(image)).catch(() => resolve(image));
      } else {
        resolve(image);
      }
    };
    image.onerror = () => reject(new Error(`Failed to load ${src}`));
    image.src = src;
  });
}

export function loadPreview(file: string): Promise<HTMLImageElement> {
  const src = previewPublicPath(file);
  let pending = previewCache.get(src);
  if (!pending) {
    pending = loadElement(src);
    previewCache.set(src, pending);
    pending.catch(() => previewCache.delete(src));
  }
  return pending;
}

/** Full-resolution traits are used for export only, and only a few stay cached. */
export async function loadFull(file: string): Promise<HTMLImageElement> {
  const src = traitPublicPath(file);
  const cached = fullCache.get(src);
  if (cached) {
    fullCache.delete(src);
    fullCache.set(src, cached);
    return cached;
  }
  const image = await loadElement(src);
  fullCache.set(src, image);
  while (fullCache.size > 8) {
    const oldest = fullCache.keys().next().value;
    if (!oldest) break;
    fullCache.delete(oldest);
  }
  return image;
}

function loadObjectUrl(src: string): Promise<HTMLImageElement> {
  let pending = objectCache.get(src);
  if (!pending) {
    pending = loadElement(src);
    objectCache.set(src, pending);
  }
  return pending;
}

function asPaint(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D): PaintContext {
  return {
    clearRect: (x, y, w, h) => ctx.clearRect(x, y, w, h),
    fillRect: (x, y, w, h) => ctx.fillRect(x, y, w, h),
    drawImage: (image, x, y, w, h) => {
      ctx.drawImage(image as CanvasImageSource, x, y, w, h);
    },
    set fillStyle(value: string) {
      ctx.fillStyle = value;
    },
    get fillStyle() {
      return typeof ctx.fillStyle === "string" ? ctx.fillStyle : "#000000";
    },
  };
}

export function toPaintBackground(background: ResolvedBackground): PaintBackground {
  if (background.kind === "color" && background.value) return { kind: "color", value: background.value };
  if (background.kind === "image") return { kind: "image" };
  return { kind: "transparent" };
}

export async function drawCharacter(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  options: {
    size: number;
    layers: Asset[];
    background: ResolvedBackground;
    withBackground: boolean;
    quality: "preview" | "full";
  },
): Promise<void> {
  const loader = options.quality === "full" ? loadFull : loadPreview;
  const images = await Promise.all(options.layers.map((layer) => loader(layer.file)));
  let backgroundImage: HTMLImageElement | null = null;
  if (options.withBackground && options.background.kind === "image") {
    if (options.background.objectUrl) backgroundImage = await loadObjectUrl(options.background.objectUrl);
    else if (options.background.value) backgroundImage = await loader(options.background.value);
  }
  paintCharacter(asPaint(ctx), {
    size: options.size,
    artboard: manifest.canvas.width,
    withBackground: options.withBackground,
    background: toPaintBackground(options.background),
    backgroundImage,
    layers: options.layers.map((asset, index) => ({ asset, image: images[index] })),
  });
}

export async function compositePngBlob(options: {
  layers: Asset[];
  background: ResolvedBackground;
}): Promise<Blob> {
  const size = EXPORT_PX;
  const canvas =
    typeof OffscreenCanvas !== "undefined"
      ? new OffscreenCanvas(size, size)
      : Object.assign(document.createElement("canvas"), { width: size, height: size });
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context unavailable");
  await drawCharacter(ctx, {
    size,
    layers: options.layers,
    background: options.background,
    withBackground: options.background.kind !== "transparent",
    quality: "full",
  });
  if ("convertToBlob" in canvas && typeof canvas.convertToBlob === "function") {
    return canvas.convertToBlob({ type: "image/png" });
  }
  const element = canvas as HTMLCanvasElement;
  return new Promise((resolve, reject) => {
    element.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("png encode failed"))), "image/png");
  });
}

/** Small composite used as the Kitchen preview. Kept well under the save payload cap. */
export async function previewImageBlob(options: {
  layers: Asset[];
  background: ResolvedBackground;
}): Promise<Blob> {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context unavailable");
  await drawCharacter(ctx, {
    size,
    layers: options.layers,
    background: options.background,
    withBackground: options.background.kind !== "transparent",
    quality: "preview",
  });
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("preview encode failed"))),
      "image/webp",
      0.86,
    );
  });
}

const swatches = new Map<string, Promise<string>>();

/** Dominant bright colour sampled from the preview, used for variant chips. */
export function swatchColor(file: string): Promise<string> {
  const cached = swatches.get(file);
  if (cached) return cached;
  const pending = loadPreview(file).then((image) => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return "#8a847a";
    ctx.drawImage(image, 0, 0, 64, 64);
    const data = ctx.getImageData(0, 0, 64, 64).data;
    const buckets = new Map<string, [number, number, number, number]>();
    for (let i = 0; i < data.length; i += 16) {
      const alpha = data[i + 3];
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (alpha < 200 || r + g + b < 120) continue;
      const key = `${r >> 4},${g >> 4},${b >> 4}`;
      const bucket = buckets.get(key) ?? [0, 0, 0, 0];
      bucket[0] += 1;
      bucket[1] += r;
      bucket[2] += g;
      bucket[3] += b;
      buckets.set(key, bucket);
    }
    const top = [...buckets.values()].sort((a, b) => b[0] - a[0])[0] ?? [1, 128, 128, 128];
    return `rgb(${(top[1] / top[0]) | 0},${(top[2] / top[0]) | 0},${(top[3] / top[0]) | 0})`;
  });
  swatches.set(file, pending);
  pending.catch(() => swatches.delete(file));
  return pending;
}
