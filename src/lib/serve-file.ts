import { NextResponse } from "next/server";
import { readStoredTraitImage, type StoredImageKind } from "@/lib/manifest-disk";

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

function contentTypeFor(relative: string): string | null {
  const dot = relative.lastIndexOf(".");
  if (dot < 0) return null;
  return CONTENT_TYPES[relative.slice(dot).toLowerCase()] ?? null;
}

/** Serve a trait image or preview from cloud storage, with the built-in files as fallback. */
export async function serveTraitImage(
  kind: StoredImageKind,
  segments: string[],
): Promise<NextResponse> {
  const relative = segments.join("/");
  if (
    !relative ||
    relative.includes("\0") ||
    segments.some(
      (part) =>
        part === "" ||
        part === "." ||
        part === ".." ||
        part.includes("/") ||
        part.includes("\\"),
    )
  ) {
    return new NextResponse("Not found", { status: 404 });
  }
  const type = contentTypeFor(relative);
  if (!type) return new NextResponse("Not found", { status: 404 });
  const bytes = await readStoredTraitImage(kind, relative);
  if (!bytes) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Blob([new Uint8Array(bytes)], { type }), {
    headers: {
      "Content-Type": type,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "no-cache",
    },
  });
}
