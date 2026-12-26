import type { NextRequest } from "next/server";
import { deleteTrait, TraitAdminError, updateTrait } from "@/lib/trait-admin";
import {
  adminErrorResponse,
  catalogResponse,
  isAuthorizedRequest,
  unauthorized,
} from "@/lib/upload-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  if (!isAuthorizedRequest(request)) return unauthorized();
  const { id } = await context.params;
  try {
    const contentType = request.headers.get("content-type") ?? "";
    const input: { name?: unknown; tier?: unknown; image?: Buffer | null; move?: unknown } = {};
    if (contentType.includes("multipart/form-data")) {
      let form: FormData;
      try {
        form = await request.formData();
      } catch {
        throw new TraitAdminError("The upload did not arrive. Try again.");
      }
      if (form.has("name")) input.name = form.get("name");
      if (form.has("tier")) input.tier = form.get("tier");
      if (form.has("move")) input.move = form.get("move");
      const file = form.get("image");
      if (file instanceof File && file.size > 0) input.image = Buffer.from(await file.arrayBuffer());
    } else {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        throw new TraitAdminError("That edit did not arrive. Try again.");
      }
      if (!body || typeof body !== "object") throw new TraitAdminError("That edit did not arrive. Try again.");
      const record = body as Record<string, unknown>;
      if ("name" in record) input.name = record.name;
      if ("tier" in record) input.tier = record.tier;
      if ("move" in record) input.move = record.move;
    }
    const manifest = await updateTrait(id, input);
    return await catalogResponse(manifest);
  } catch (error) {
    return adminErrorResponse(error);
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  if (!isAuthorizedRequest(request)) return unauthorized();
  const { id } = await context.params;
  try {
    const manifest = await deleteTrait(id);
    return await catalogResponse(manifest);
  } catch (error) {
    return adminErrorResponse(error);
  }
}
