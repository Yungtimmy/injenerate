import { validateAssetFiles } from "../src/lib/validate-files";
import { manifest } from "../src/lib/manifest";

const errors = validateAssetFiles();
if (errors.length > 0) {
  for (const error of errors) console.error(error);
  process.exit(1);
}

console.log(
  `assets ok: ${manifest.assets.length} traits, ${manifest.backgrounds.length} backgrounds, canvas ${manifest.canvas.width}`,
);
