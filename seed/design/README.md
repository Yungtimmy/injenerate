# INJENERATE studio — design pack v1 (placeholder art)

Open `studio.html` in a browser. It is a working prototype, not a mockup: arrows cycle traits, the preview redraws, Reset works per category and for everything, and Download character exports a real 2048 × 2048 PNG from a canvas (transparent, a colour, or an uploaded image).

## Direction (unslop by @heydamir, CC BY 4.0)
- Product: a studio where the community builds an Injective character from stacked trait layers and downloads it
- Character: playful, exact, streetwise
- World: a print shop proof table, artwork pinned inside crop marks
- Moment: the character itself, the only colour on screen
- Signature: the blue print crop marks around the preview, which mark the export area

## Layout
- Desktop: 272px category rail (section labels, each row shows current pick plus ‹ ›), square preview with checkerboard for transparent, background chips under it with the export size, 320px detail panel (big cycler, colour chips for variants, every option as a thumbnail, reset this category, layer and rule)
- Phone 390: preview on top, background chips, sticky category chips, cycler, colour chips, thumbnails, fixed bar with Reset and Download character
- Keyboard: ← → cycle, ↑ ↓ change category

## Tokens
Graphite ramp #0f0f10 / #141415 / #19191b / #232325, text #ededed / #a1a1a6 / #85858b, hairlines 8% and 14%. One accent, Injective blue #4c8dff, for selection and the crop marks only. Primary button is off-white with dark text. Bricolage Grotesque 400/500/600, JetBrains Mono for meta. Radius 10 controls, 16 cards. Motion 120–200ms, cubic-bezier(.22,1,.36,1), no hover growth.

## Data (follows ARCHITECTURE.md §3–6)
- `assets/manifest.json` uses the schema in ARCHITECTURE.md §4 (version, canvas 2048×2048, categories, assets, backgrounds). The studio reads nothing else.
- `assets/<category>/<group>[--<variant>].png`: 66 placeholder traits, each a 2048×2048 RGBA full-frame PNG with no offsets. Every asset is tagged `placeholder`. The "Placeholder art" labels disappear once any asset without that tag is in the manifest.
- Layer order follows §5: pet 10, body 20, shoes 30, clothing 40, mouth 50, expression 55, eyes 60, face_detail 70, hair 80, mask 90, accessory 100, and the parrot overrides to 110. Render order is `asset.layer ?? category.layer`, after dropping anything in another pick's `hides`. The bandanas use `hides: ["mouth"]`.
- Arrows cycle groups (an asset with no group is its own group). The colour chips cycle `variant` within the group, and the chip colour is sampled from the PNG, so the art needs no extra field.
- The export is 2048 or 1024 (click the size). It goes through OffscreenCanvas, `convertToBlob`, and saves as `injenerate-<configHash>.png`, using a share sheet on phones when there is one. The URL keeps `?c=<base64 selection>`.
- UI-only data that is not in the manifest: rail section names and the thumbnail crop box per category.
- Run it from a server, because fetch needs http: `npx serve .` (or `python3 -m http.server`), then open `/studio.html`.
- To swap in real art: drop the PNGs into `assets/` and replace the manifest entries. No code changes.
