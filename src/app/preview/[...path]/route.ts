import type { NextRequest } from "next/server";
import { serveTraitImage } from "@/lib/serve-file";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await context.params;
  return serveTraitImage("preview", segments);
}
