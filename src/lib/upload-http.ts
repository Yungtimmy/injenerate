import { NextResponse, type NextRequest } from "next/server";
import { isUploadAuthorized, UPLOAD_COOKIE } from "@/lib/upload-auth";
import { TraitAdminError } from "@/lib/trait-admin";
import { syncCatalog } from "@/lib/catalog-sync";
import type { Manifest } from "@/lib/manifest";

export function isAuthorizedRequest(request: NextRequest): boolean {
  return isUploadAuthorized(request.cookies.get(UPLOAD_COOKIE)?.value);
}

export function unauthorized(): NextResponse {
  return NextResponse.json({ error: "Your upload session ended. Reload the page and enter the password again." }, { status: 401 });
}

export function adminErrorResponse(error: unknown): NextResponse {
  if (error instanceof TraitAdminError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  console.error(error);
  const readOnlyDisk = /EROFS|EACCES|EPERM|read-only/i.test(message);
  const hint = readOnlyDisk
    ? "This server does not allow file uploads. Add SUPABASE_SECRET_KEY in the server settings so uploads save to cloud storage."
    : "";
  return NextResponse.json(
    { error: `Could not save this change. ${hint}`.trim() },
    { status: 500 },
  );
}

export async function catalogResponse(manifest: Manifest): Promise<NextResponse> {
  const sync = await syncCatalog(manifest);
  return NextResponse.json({ ok: true, manifest, warning: sync.warning });
}
