import type { Asset } from "@/lib/manifest";
import type { ResolvedBackground } from "@/lib/backgrounds";
import { UPLOAD_BACKGROUND_ID } from "@/lib/backgrounds";
import { previewImageBlob } from "@/lib/draw";
import { readVisitorId } from "@/lib/visitor";
import type { SaveSource } from "@/lib/save-character";

async function blobToPayload(blob: Blob): Promise<{ mime: "image/webp" | "image/png" | "image/jpeg"; data: string }> {
  const mime = blob.type === "image/png" || blob.type === "image/jpeg" ? blob.type : "image/webp";
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return { mime, data: btoa(binary) };
}

async function fileToPayload(file: Blob): Promise<{ mime: "image/webp" | "image/png" | "image/jpeg"; data: string } | null> {
  const mime = file.type === "image/png" || file.type === "image/jpeg" || file.type === "image/webp" ? file.type : null;
  if (!mime) return null;
  return blobToPayload(new Blob([file], { type: mime }));
}

export async function persistCharacter(options: {
  pick: Record<string, string | null>;
  background: ResolvedBackground;
  layers: Asset[];
  source: SaveSource;
  name?: string | null;
  uploadFile?: Blob | null;
}): Promise<{ ok: true; source: SaveSource } | { ok: false; error: string }> {
  try {
    const preview = await previewImageBlob({ layers: options.layers, background: options.background });
    const upload =
      options.background.id === UPLOAD_BACKGROUND_ID && options.uploadFile
        ? await fileToPayload(options.uploadFile)
        : null;
    if (options.background.id === UPLOAD_BACKGROUND_ID && !upload) {
      return { ok: false, error: "Could not read the uploaded background" };
    }
    const response = await fetch("/api/characters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitorId: readVisitorId(window.localStorage),
        pick: options.pick,
        backgroundId: options.background.id,
        source: options.source,
        name: options.name ?? null,
        preview: await blobToPayload(preview),
        upload,
      }),
    });
    const payload = (await response.json().catch(() => null)) as { error?: string; source?: SaveSource } | null;
    if (!response.ok) {
      return { ok: false, error: payload?.error || "Could not save this character" };
    }
    return { ok: true, source: payload?.source ?? options.source };
  } catch {
    return { ok: false, error: "Could not save this character" };
  }
}
