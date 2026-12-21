import { describe, expect, it } from "vitest";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { assetById, manifest } from "@/lib/manifest";
import { traitDiskPath } from "@/lib/validate-files";
import { readPngSize } from "@/lib/png";
import { EXPORT_PX } from "@/lib/export";
import { layerDestination, paintCharacter, type BitmapLike, type PaintContext } from "@/lib/render";

const CLOTH_JACKET = "clothing-black-leather-jacket";
const CLOTH_TOP = "clothing-inj-y2k-top";

function recordContext() {
  const calls: Array<{ image: BitmapLike; x: number; y: number; w: number; h: number }> = [];
  const ctx: PaintContext = {
    fillStyle: "",
    clearRect() {},
    fillRect() {},
    drawImage(image, x, y, w, h) {
      calls.push({ image, x, y, w, h });
    },
  };
  return { ctx, calls };
}

function paintBox(assetId: string, size: number) {
  const asset = assetById(assetId);
  if (!asset) throw new Error(assetId);
  const { ctx, calls } = recordContext();
  paintCharacter(ctx, {
    size,
    artboard: manifest.canvas.width,
    withBackground: false,
    background: { kind: "transparent" },
    layers: [{ asset, image: { width: 1, height: 1 } }],
  });
  return { asset, calls };
}

describe("render box", () => {
  it("draws an image background first, full-frame, then the trait", () => {
    const asset = assetById(CLOTH_TOP);
    if (!asset) throw new Error("missing cloth");
    const calls: Array<{ who: string; x: number; y: number; w: number; h: number }> = [];
    const ctx: PaintContext = {
      fillStyle: "",
      clearRect() {},
      fillRect() {},
      drawImage(image, x, y, w, h) {
        calls.push({ who: image.width === 4800 ? "background" : "trait", x, y, w, h });
      },
    };
    paintCharacter(ctx, {
      size: 2048,
      artboard: 4800,
      withBackground: true,
      background: { kind: "image" },
      backgroundImage: { width: 4800, height: 4800 },
      layers: [{ asset, image: { width: 2400, height: 2400 } }],
    });
    expect(calls).toEqual([
      { who: "background", x: 0, y: 0, w: 2048, h: 2048 },
      { who: "trait", x: 0, y: 0, w: 2048, h: 2048 },
    ]);
  });

  it("exports the selected background image into the png", async () => {
    const found = assetById("body-bronzy");
    if (!found) throw new Error("missing body");
    const asset = found;
    const size = 64;
    const trait = await loadImage(traitDiskPath(asset.file));

    async function render(file: string | null) {
      const backgroundImage = file ? await loadImage(traitDiskPath(file)) : null;
      const canvas = createCanvas(size, size);
      const ctx = canvas.getContext("2d");
      paintCharacter(ctx as unknown as PaintContext, {
        size,
        artboard: manifest.canvas.width,
        withBackground: Boolean(file),
        background: file ? { kind: "image" } : { kind: "transparent" },
        backgroundImage,
        layers: [{ asset, image: trait }],
      });
      const png = canvas.toBuffer("image/png");
      const decoded = await loadImage(png);
      const view = createCanvas(size, size);
      const viewCtx = view.getContext("2d");
      viewCtx.drawImage(decoded, 0, 0);
      return viewCtx.getImageData(0, 0, size, size).data;
    }

    const cream = await render("background/cream.png");
    const teal = await render("background/teal.png");
    const clear = await render(null);
    const corner = 0;
    expect(Array.from(clear.slice(corner, corner + 4))[3]).toBe(0);
    const creamCorner = Array.from(cream.slice(corner, corner + 4));
    const tealCorner = Array.from(teal.slice(corner, corner + 4));
    expect(creamCorner[3]).toBe(255);
    expect(tealCorner[3]).toBe(255);
    expect(creamCorner).not.toEqual(tealCorner);
  });

  it("draws every 4800px cloth layer into the same full-canvas box", () => {
    const aAsset = assetById(CLOTH_JACKET);
    const bAsset = assetById(CLOTH_TOP);
    expect(aAsset?.scale ?? 1).toBe(1);
    expect(bAsset?.scale ?? 1).toBe(1);

    for (const size of [128, 1024, 2048]) {
      const a = paintBox(CLOTH_JACKET, size);
      const b = paintBox(CLOTH_TOP, size);
      expect(a.calls).toHaveLength(1);
      expect(b.calls).toHaveLength(1);
      expect(a.calls[0]).toMatchObject({ x: 0, y: 0, w: size, h: size });
      expect(b.calls[0]).toMatchObject({ x: 0, y: 0, w: size, h: size });
      expect(layerDestination(a.asset, size, manifest.canvas.width)).toEqual(
        layerDestination(b.asset, size, manifest.canvas.width),
      );
    }
  });

  it("paints both cloths onto equal canvases and keeps the export png at 2048", async () => {
    const rendered = await Promise.all(
      [CLOTH_JACKET, CLOTH_TOP].map(async (id) => {
        const asset = assetById(id);
        if (!asset) throw new Error(id);
        const image = await loadImage(traitDiskPath(asset.file));
        expect(image.width * (asset.scale ?? 1)).toBe(manifest.canvas.width);
        const canvas = createCanvas(128, 128);
        const ctx = canvas.getContext("2d");
        paintCharacter(ctx as unknown as PaintContext, {
          size: 128,
          artboard: manifest.canvas.width,
          withBackground: false,
          background: { kind: "transparent" },
          layers: [{ asset, image }],
        });
        const png = canvas.toBuffer("image/png");
        expect(readPngSize(png)).toEqual({ width: 128, height: 128 });
        const pixels = ctx.getImageData(0, 0, 128, 128).data;
        let opaque = 0;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 16) opaque += 1;
        return { id, opaque };
      }),
    );

    expect(rendered[0].opaque).toBeGreaterThan(20);
    expect(rendered[1].opaque).toBeGreaterThan(20);

    expect(EXPORT_PX).toBe(2048);
    const canvas = createCanvas(EXPORT_PX, EXPORT_PX);
    const ctx = canvas.getContext("2d");
    paintCharacter(ctx as unknown as PaintContext, {
      size: EXPORT_PX,
      artboard: manifest.canvas.width,
      withBackground: false,
      background: { kind: "transparent" },
      layers: [],
    });
    const png = canvas.toBuffer("image/png");
    expect(readPngSize(png)).toEqual({ width: 2048, height: 2048 });
    expect(ctx.getImageData(0, 0, 1, 1).data[3]).toBe(0);
  });
});
