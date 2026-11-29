import type { Asset } from "@/lib/manifest";

export type BitmapLike = { width: number; height: number };

export type PaintContext = {
  clearRect(x: number, y: number, w: number, h: number): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  drawImage(image: BitmapLike, dx: number, dy: number, dw: number, dh: number): void;
  fillStyle: string;
};

export type PaintBackground =
  | { kind: "transparent" }
  | { kind: "color"; value: string }
  | { kind: "image" };

/**
 * Destination of one trait on an output canvas.
 *
 * Every trait is a full-frame square. `scale` already describes how the file's
 * native pixels map onto the artboard (native × scale = artboard). Stretching
 * the bitmap to the output canvas is the same placement. Multiplying the
 * destination by `scale` again (the seeded studio bug) pushes 1.5× files off
 * the canvas.
 *
 * `offset` is in artboard pixels and defaults to 0.
 */
export function layerDestination(
  asset: Pick<Asset, "offset">,
  outputSize: number,
  artboard: number,
): { x: number; y: number; w: number; h: number } {
  const factor = outputSize / artboard;
  return {
    x: (asset.offset?.x ?? 0) * factor,
    y: (asset.offset?.y ?? 0) * factor,
    w: outputSize,
    h: outputSize,
  };
}

export function paintCharacter(
  ctx: PaintContext,
  options: {
    size: number;
    artboard: number;
    withBackground: boolean;
    background: PaintBackground;
    backgroundImage?: BitmapLike | null;
    layers: Array<{ asset: Asset; image: BitmapLike }>;
  },
): void {
  const { size } = options;
  ctx.clearRect(0, 0, size, size);

  if (options.withBackground && options.background.kind === "color") {
    ctx.fillStyle = options.background.value;
    ctx.fillRect(0, 0, size, size);
  } else if (options.withBackground && options.background.kind === "image" && options.backgroundImage) {
    const image = options.backgroundImage;
    const cover = Math.max(size / image.width, size / image.height);
    const width = image.width * cover;
    const height = image.height * cover;
    ctx.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
  }

  for (const layer of options.layers) {
    const box = layerDestination(layer.asset, size, options.artboard);
    ctx.drawImage(layer.image, box.x, box.y, box.w, box.h);
  }
}
