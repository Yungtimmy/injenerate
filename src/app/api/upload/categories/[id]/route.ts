import type { NextRequest } from "next/server";
import { deleteCategory, TraitAdminError, updateCategory } from "@/lib/trait-admin";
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
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new TraitAdminError("Enter a category name and draw layer");
    }
    const record = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
    const manifest = await updateCategory(id, { label: record.label, layer: record.layer });
    return await catalogResponse(manifest);
  } catch (error) {
    return adminErrorResponse(error);
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  if (!isAuthorizedRequest(request)) return unauthorized();
  const { id } = await context.params;
  try {
    const manifest = await deleteCategory(id);
    return await catalogResponse(manifest);
  } catch (error) {
    return adminErrorResponse(error);
  }
}
