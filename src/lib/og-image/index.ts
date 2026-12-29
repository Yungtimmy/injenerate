import { ogImagePart0 } from "./part-0";
import { ogImagePart1 } from "./part-1";
import { ogImagePart2 } from "./part-2";
import { ogImagePart3 } from "./part-3";

/** Link preview image (480x480 JPEG), stored as base64 text parts. */
export const OG_IMAGE_WIDTH = 480;
export const OG_IMAGE_HEIGHT = 480;

const OG_IMAGE_BASE64 = ogImagePart0 + ogImagePart1 + ogImagePart2 + ogImagePart3;

let cached: Uint8Array | null = null;

export function ogImageBytes(): Uint8Array {
  if (!cached) {
    cached = new Uint8Array(Buffer.from(OG_IMAGE_BASE64, "base64"));
  }
  return cached;
}
