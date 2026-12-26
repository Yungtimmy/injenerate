import { NextResponse } from "next/server";
import { manifest as builtManifest } from "@/lib/manifest";
import { readManifestFromDisk } from "@/lib/manifest-disk";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public catalog for the studio: the manifest on disk, including uploaded traits. */
export async function GET() {
  let manifest = builtManifest;
  try {
    manifest = await readManifestFromDisk();
  } catch {
    // Read-only host or missing file: fall back to the built-in catalog.
  }
  return NextResponse.json(manifest, { headers: { "Cache-Control": "no-store" } });
}
