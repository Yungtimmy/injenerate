import { describe, expect, it } from "vitest";
import path from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { assetById, manifest } from "@/lib/manifest";
import { traitDiskPath } from "@/lib/validate-files";
import { readPngSize } from "@/lib/png";
import { EXPORT_SIZES } from "@/lib/export";
import { layerDestination, paintCharacter, type BitmapLike, type PaintContext } from "@/lib/render";

const CLOTH_2400 = "clothing-ash-cloth-common";
const CLOTH_3600 = "clothing-ashen-cloak-common";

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
    const asset = assetById(CLOTH_3600);
    if (!asset) throw new Error("missing cloth");
    const calls: Array<{ who: string; x: number; y: number; w: number; h: number }> = [];
    const ctx: PaintContext = {
      fillStyle: "",
      clearRect() {},
      fillRect() {},
      drawImage(image, x, y, w, h) {
        calls.push({ who: image.width === 3600 ? "background" : "trait", x, y, w, h });
      },
    };
    paintCharacter(ctx, {
      size: 2048,
      artboard: 3600,
      withBackground: true,
      background: { kind: "image" },
      backgroundImage: { width: 3600, height: 3600 },
      layers: [{ asset, image: { width: 2400, height: 2400 } }],
    });
    expect(calls).toEqual([
      { who: "background", x: 0, y: 0, w: 2048, h: 2048 },
      { who: "trait", x: 0, y: 0, w: 2048, h: 2048 },
    ]);
  });

  it("exports the selected background image into the png", async () => {
    const found = assetById("body-abyss-flesh-epic");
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

    const ash = await render("background/ash-common.png");
    const blue = await render("background/fallen-blue-common.png");
    const clear = await render(null);
    const corner = 0;
    expect(Array.from(clear.slice(corner, corner + 4))[3]).toBe(0);
    const ashCorner = Array.from(ash.slice(corner, corner + 4));
    const blueCorner = Array.from(blue.slice(corner, corner + 4));
    expect(ashCorner[3]).toBe(255);
    expect(blueCorner[3]).toBe(255);
    expect(ashCorner).not.toEqual(blueCorner);
  });

  it("draws a 2400px cloth layer into the same full-canvas box as a 3600px cloth", () => {
    const small = assetById(CLOTH_2400);
    const large = assetById(CLOTH_3600);
    expect(small?.scale).toBe(1.5);
    expect(large?.scale ?? 1).toBe(1);

    for (const size of [128, 1024, 2048]) {
      const a = paintBox(CLOTH_2400, size);
      const b = paintBox(CLOTH_3600, size);
      expect(a.calls).toHaveLength(1);
      expect(b.calls).toHaveLength(1);
      expect(a.calls[0]).toMatchObject({ x: 0, y: 0, w: size, h: size });
      expect(b.calls[0]).toMatchObject({ x: 0, y: 0, w: size, h: size });
      expect(layerDestination(a.asset, size, manifest.canvas.width)).toEqual(
        layerDestination(b.asset, size, manifest.canvas.width),
      );
      // The seeded prototype multiplied the destination by scale, which clips 1.5× files.
      expect(size * (small?.scale ?? 1)).not.toBe(a.calls[0].w);
    }
  });

  it("paints both cloths onto equal canvases and keeps export pngs at 2048 and 1024", async () => {
    const rendered = await Promise.all(
      [CLOTH_2400, CLOTH_3600].map(async (id) => {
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
        let minX = 128;
        let minY = 128;
        let maxX = -1;
        let maxY = -1;
        let opaque = 0;
        for (let y = 0; y < 128; y += 1) {
          for (let x = 0; x < 128; x += 1) {
            const alpha = pixels[(y * 128 + x) * 4 + 3];
            if (alpha > 16) {
              opaque += 1;
              if (x < minX) minX = x;
              if (y < minY) minY = y;
              if (x > maxX) maxX = x;
              if (y > maxY) maxY = y;
            }
          }
        }
        return { id, opaque, box: { minX, minY, maxX, maxY } };
      }),
    );

    expect(rendered[0].opaque).toBeGreaterThan(20);
    expect(rendered[1].opaque).toBeGreaterThan(20);
    for (const result of rendered) {
      expect(result.box.minX).toBeGreaterThanOrEqual(0);
      expect(result.box.minY).toBeGreaterThanOrEqual(0);
      expect(result.box.maxX).toBeLessThan(128);
      expect(result.box.maxY).toBeLessThan(128);
    }

    const buggy = createCanvas(128, 128);
    const buggyCtx = buggy.getContext("2d");
    const small = assetById(CLOTH_2400);
    const smallImage = await loadImage(path.resolve(traitDiskPath(small!.file)));
    buggyCtx.drawImage(smallImage, 0, 0, 128 * (small!.scale ?? 1), 128 * (small!.scale ?? 1));
    const correct = rendered[0];
    const buggyPixels = buggyCtx.getImageData(0, 0, 128, 128).data;
    let buggyOpaque = 0;
    for (let i = 3; i < buggyPixels.length; i += 4) if (buggyPixels[i] > 16) buggyOpaque += 1;
    expect(buggyOpaque).not.toBe(correct.opaque);

    for (const size of EXPORT_SIZES) {
      const canvas = createCanvas(size, size);
      const ctx = canvas.getContext("2d");
      paintCharacter(ctx as unknown as PaintContext, {
        size,
        artboard: manifest.canvas.width,
        withBackground: size === 1024,
        background: { kind: "color", value: "#12110f" },
        layers: [],
      });
      const png = canvas.toBuffer("image/png");
      expect(readPngSize(png)).toEqual({ width: size, height: size });
      const corner = ctx.getImageData(0, 0, 1, 1).data;
      if (size === 1024) {
        expect(Array.from(corner)).toEqual([0x12, 0x11, 0x0f, 255]);
      } else {
        expect(corner[3]).toBe(0);
      }
    }
  });
});
