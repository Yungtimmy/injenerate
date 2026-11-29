import { readdir, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const sourceRoot = path.join(process.cwd(), "public", "traits");
const previewRoot = path.join(process.cwd(), "public", "preview");
const force = process.argv.includes("--force");
const edge = 1024;

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else if (entry.name.toLowerCase().endsWith(".png")) files.push(full);
  }
  return files;
}

async function main() {
  const files = await walk(sourceRoot);
  let written = 0;
  let skipped = 0;
  const queue = [...files];

  async function worker() {
    for (;;) {
      const file = queue.shift();
      if (!file) return;
      const relative = path.relative(sourceRoot, file).replace(/\.png$/i, ".webp");
      const dest = path.join(previewRoot, relative);
      if (!force) {
        try {
          const [srcStat, destStat] = await Promise.all([stat(file), stat(dest)]);
          if (destStat.mtimeMs >= srcStat.mtimeMs && destStat.size > 0) {
            skipped += 1;
            continue;
          }
        } catch {
          // preview missing
        }
      }
      await mkdir(path.dirname(dest), { recursive: true });
      await sharp(file)
        .resize(edge, edge, { fit: "fill" })
        .webp({ quality: 76, alphaQuality: 90, effort: 4 })
        .toFile(dest);
      written += 1;
      if ((written + skipped) % 15 === 0) {
        console.log(`${written + skipped}/${files.length}`);
      }
    }
  }

  await Promise.all([worker(), worker(), worker()]);
  console.log(`previews ready: ${files.length} (${written} written, ${skipped} unchanged) at ${edge}px webp`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
