import { NextResponse } from "next/server";
import { SaveValidationError, validateSaveRequest } from "@/lib/save-character";
import { upsertSavedCharacter } from "@/lib/saved-store";
import { refreshManifestFromDisk } from "@/lib/manifest-disk";
import { storeMode } from "@/lib/store-mode";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (storeMode() === "off") {
    return NextResponse.json({ error: "Saving is unavailable right now" }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Save payload is invalid" }, { status: 400 });
  }

  try {
    await refreshManifestFromDisk();
    const validated = validateSaveRequest(body);
    const saved = await upsertSavedCharacter(validated);
    return NextResponse.json({
      id: saved.id,
      source: saved.source,
      name: saved.name,
    });
  } catch (error) {
    if (error instanceof SaveValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Could not save this character";
    if (/rate limit/i.test(message)) {
      return NextResponse.json({ error: "Too many saves from this browser. Try again later." }, { status: 429 });
    }
    console.error(error);
    return NextResponse.json({ error: "Could not save this character" }, { status: 500 });
  }
}
