import { NextResponse } from "next/server";
import { getSavedPreview } from "@/lib/saved-store";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const preview = await getSavedPreview(id);
  if (!preview) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(preview.bytes), {
    headers: {
      "Content-Type": preview.mime,
      "Cache-Control": "public, max-age=60",
    },
  });
}
