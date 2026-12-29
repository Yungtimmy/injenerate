import { ogImageBytes } from "@/lib/og-image";

export const dynamic = "force-static";

export function GET() {
  const bytes = ogImageBytes();
  return new Response(new Blob([bytes as BlobPart], { type: "image/jpeg" }), {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "public, max-age=86400, s-maxage=604800",
    },
  });
}
