import type { NextRequest } from "next/server";
import { addCategory, TraitAdminError } from "@/lib/trait-admin";
import {
  adminErrorResponse,
  catalogResponse,
  isAuthorizedRequest,
  unauthorized,
} from "@/lib/upload-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!isAuthorizedRequest(request)) return unauthorized();
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new TraitAdminError("Enter a category name and draw layer");
    }
    const record = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
    const manifest = await addCategory({ label: record.label, layer: record.layer });
    return await catalogResponse(manifest);
  } catch (error) {
    return adminErrorResponse(error);
  }
}
