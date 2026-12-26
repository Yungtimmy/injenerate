import { NextResponse, type NextRequest } from "next/server";
import { addTrait, TraitAdminError } from "@/lib/trait-admin";
import { readManifestFromDisk } from "@/lib/manifest-disk";
import {
  adminErrorResponse,
  catalogResponse,
  isAuthorizedRequest,
  unauthorized,
} from "@/lib/upload-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isAuthorizedRequest(request)) return unauthorized();
  try {
    return NextResponse.json({ ok: true, manifest: await readManifestFromDisk() });
  } catch (error) {
    return adminErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  if (!isAuthorizedRequest(request)) return unauthorized();
  try {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new TraitAdminError("The upload did not arrive. Try again.");
    }
    const file = form.get("image");
    if (!(file instanceof File)) throw new TraitAdminError("Choose a PNG image to upload");
    const bytes = Buffer.from(await file.arrayBuffer());
    const manifest = await addTrait({
      category: form.get("category"),
      name: form.get("name"),
      tier: form.get("tier"),
      image: bytes,
    });
    return await catalogResponse(manifest);
  } catch (error) {
    return adminErrorResponse(error);
  }
}
