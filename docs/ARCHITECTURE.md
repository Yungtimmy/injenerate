# INJENERATE — Architecture (v1, off-chain)

Owner: Tebas · Master Engineer · Draft 2026-11-29 · Status: v1 built off this contract

## Implementation note (v1 build)

`asset.scale` maps a file's **native** pixels onto `manifest.canvas` (2400 × 1.5 = 3600, 1200 × 3 = 3600). It is not a multiplier on the output. Every trait is a full-frame square, so preview and export stretch each layer to the full destination (`drawImage(img, 0, 0, size, size)`). Multiplying the destination by `scale`, as an earlier studio prototype did, paints 2400px layers 1.5× too large and clips them off the canvas.

The running app exports **2048** only, which stays under the mobile Safari canvas limit. The artboard remains 3600². Repo layout: `public/traits/` (full-resolution PNGs, export only), `public/preview/` (1024 webp for preview and thumbnails), `src/data/manifest.json`. Injective minting is a seam only (`docs/INJECTIVE.md`). Randomize is included; trait locking and wallets are not.

## 1. Goals and non-goals
- v1: build a character by stacking transparent PNG layers, cycle traits with arrows, see a live preview, reset one or all, and export a real composite PNG.
- Not in v1: wallet, mint, on-chain metadata, auth, a backend DB. The architecture leaves seams for them (section 9).

## 2. Proposed stack and repo
- **Repo:** `Yungtimmy/injenerate` (private until launch).
- **Next.js 16 App Router + TypeScript + Tailwind**, hosted as a static site on Vercel. No server is needed in v1.
- **State:** a single `useReducer` store (or Zustand if it grows) holding `selection: Record<categoryId, assetId | null>` and `background`.
- **Rendering:** a stack of `<img>` elements for the preview, and Canvas 2D for the export (section 6).
- **Validation:** `zod` for the manifest, checked at build time and in CI.
- **Tests:** vitest for the reducer, manifest validation and layer ordering. Playwright for a smoke test: cycle every category and export.
- Assets are served from `/public/assets/...` and versioned in the repo. A Drive sync script imports them (section 7).

## 3. Canvas spec (the alignment contract)
- **Actual Drive art (29 Nov 2026):** the shared artboard is **3600 × 3600 px**, not 2048. Set `manifest.canvas` to the majority size (3600²). 47 files are 2400² and one is 1200²; use `asset.scale` (1.5 / 3) or re-export them to 3600 before treating a size mismatch as a CI failure. See §11 and `assets/INVENTORY.md`.
- v1 still assumes every trait PNG is the **same full-frame size**, RGBA, transparent everywhere except the trait, drawn in its final position inside that frame. 2048² remains a valid target if the artist later re-exports to that size; today the files are 3600².
- **Anchoring rule:** there are no per-asset x/y offsets. Alignment comes from the art: every file is exported from the same artboard. This is what makes any combination line up.
- Optional `offset {x,y}` and `scale` fields exist in the schema as an escape hatch for odd files. They default to 0 and 1, and their use is flagged in CI.
- The source art should be on one master artboard (e.g. 2048² Procreate/Figma/PS template), shared with the artist.

## 4. Manifest schema (`/public/assets/manifest.json`)
```ts
type Manifest = {
  version: 1;
  canvas: { width: 2048; height: 2048 };
  categories: Category[];
  assets: Asset[];
  backgrounds: Background[];
};

type Category = {
  id: string;            // "body", "hair", "eyes", "mouth", "clothing", "shoes", "mask", "accessory", "face_detail", "pet", "expression"
  label: string;         // shown on the tab
  layer: number;         // default z-order for this category (low = back)
  displayOrder: number;  // tab order in the UI
  required: boolean;     // required → never empty, always has a default
  defaultAssetId?: string;
  allowNone: boolean;    // optional categories show a "None" slot
};

type Asset = {
  id: string;            // stable, kebab-case: "hair-afro-black"
  name: string;          // "Afro"
  category: string;      // Category.id
  file: string;          // "hair/afro-black.png" (relative to /public/assets)
  thumb?: string;        // optional 256px thumbnail, auto-generated if missing
  displayOrder: number;  // order when cycling with arrows
  layer?: number;        // overrides the category layer for this asset (e.g. hat in front of hair)
  group?: string;        // variant group: "hoodie" (one item, many colours)
  variant?: string;      // "red" | "black" ... (colour/variant label inside the group)
  requires?: string[];   // reserved: compatibility rules
  excludes?: string[];   // reserved: e.g. a mask hides mouth
  hides?: string[];      // category ids hidden while this asset is selected (e.g. full mask hides "mouth")
  rarity?: number;       // reserved for later (section 9)
  tags?: string[];
};

type Background = { id: string; name: string; kind: "transparent" | "color" | "image"; value?: string };
```
- **Variants:** the arrows cycle **groups** (Hoodie, Jersey, ...). A colour chip row under the panel cycles the `variant` within the current group. If an asset has no group, it is its own group.
- **Validation (CI fails if any are true):** a duplicate id, an unknown category, a missing file, an image that isn't `manifest.canvas` and has no `scale` that maps it there, a required category with no default, or a `hides`/`excludes` entry pointing at an unknown id. (Do not hard-code 2048 — the real art is 3600², §11.)

## 5. Layer order (back → front, default)
| layer | category | required |
|---|---|---|
| 0 | background (export only) | yes, default transparent |
| 10 | pet (behind) | no |
| 20 | body / skin | **yes** |
| 30 | shoes | no |
| 40 | clothing | no |
| 50 | mouth / teeth | **yes** |
| 55 | expression | no (overrides eyes and mouth when set, via `hides`) |
| 60 | eyes | **yes** |
| 70 | face details / stickers | no |
| 80 | hair | no (bald is a valid "None") |
| 85 | horns | no (present in the Drive pack; sits above hair, below mask) |
| 90 | mask | no (`hides: ["mouth"]` for full masks) |
| 100 | accessories (glasses, chains, earrings, hats) | no |
| 110 | pet (front, e.g. parrot on shoulder) | no (asset-level `layer` override) |

- **Render order** = sort the selected assets by `asset.layer ?? category.layer`, then drop any category listed in another selected asset's `hides`.
- Gaps of 10 leave room to insert new categories without renumbering.
- **Defaults:** required categories start on `defaultAssetId`. Optional categories start on their `defaultAssetId` if they set one (e.g. hair, clothing, shoes so the first screen isn't a bare body), otherwise None. "Reset category" goes back to that category's default, and "Reset all" restores every default.

## 6. Preview and PNG export
- **Preview:** a CSS-stacked `<img>` per layer in a square, `object-fit: contain` container. The selected assets are preloaded (plus ±1 neighbour in each category) so the arrows feel instant. The background is rendered as a separate element so "transparent" shows a checkerboard.
- **Export (real composite, not a screenshot):**
  1. Create an `OffscreenCanvas` (fall back to `<canvas>`) at **`manifest.canvas`** (today **3600 × 3600**, not 2048 — see §11).
  2. Fill the background: none for transparent, `fillRect` for a colour, or `drawImage` (cover-fit) for an image.
  3. `await img.decode()` for each layer in render order, then `drawImage` to the canvas size (plus any offset/scale — required today for the 2400² and 1200² files).
  4. `canvas.convertToBlob({ type: "image/png" })`, then download via an object URL as `injenerate-<shortHash>.png`.
- Size options: **canvas size (default, HQ; 3600 today)** and **half-size (social)**. Everything is the same origin, so the canvas is never tainted (assets live in `/public`).
- A **deterministic config hash** (sorted `category:assetId` + bg) names the file and later becomes the token's trait fingerprint.
- Mobile Safari: keep the canvas ≤ 4096² for memory safety (2048 is fine). Use `navigator.share({ files })` when available, for sharing straight to X, Telegram or Discord.

## 7. Adding a new asset (the artist/founder workflow)
1. Export the PNG from the master 2048² artboard with a transparent background.
2. Drop it in Drive as `INJENERATE/assets/<category>/<name>[--<variant>].png` (e.g. `clothing/hoodie--red.png`).
3. Run `npm run assets:sync`. The script pulls from Drive (or a local folder), validates the size and alpha, generates thumbnails, and **adds or updates entries in manifest.json** with defaults (displayOrder appended, layer from the category).
4. Optionally edit manifest.json for name, layer override, `hides`, and so on.
5. `npm run assets:check` (also run in CI), then open a PR. The preview deploy shows the new trait. Merge it, and it's live.
- **A new category** is a single entry in `categories` plus a folder. No code changes.
- The first import can be done by me from the Drive link the founder shares. The sync script can read a public or shared Drive folder.

## 8. Code layout
```
src/
  lib/manifest.ts      // zod schema, load, validate, indexes by category
  lib/selection.ts     // reducer: next/prev/setVariant/reset/resetAll, defaults
  lib/layers.ts        // resolveRenderStack(selection, manifest) → ordered assets (hides/excludes)
  lib/export.ts        // compositePng(stack, bg, size) → Blob; configHash()
  components/Preview.tsx, TraitPanel.tsx, CategoryTabs.tsx, BackgroundPicker.tsx, DownloadButton.tsx
scripts/assets-sync.ts, scripts/assets-check.ts
public/assets/manifest.json, public/assets/<category>/*.png
```
- The URL state (`?c=<configHash or base64 selection>`) makes a design shareable and restorable with no backend. This is the seed for "saved designs" and "sharing".

## 9. Seams for later Injective features (not built in v1)
- **Metadata:** `toMetadata(selection)` gives `{ name, image, attributes: [{trait_type: category.label, value: asset.name}] }`. This is the standard NFT JSON (CW721 on Injective).
- **Minting:** add a `/mint` flow that uploads the exported PNG and metadata (IPFS/Arweave), then calls a CW721 contract via the Injective wallet (Keplr/Leap/MetaMask through `@injectivelabs/wallet-ts`). The `configHash` enforces uniqueness on-chain or in the indexer.
- **Rarity:** `asset.rarity` weights feed both a **Randomize** button (weighted pick per category) and the rarity score.
- **Trait locking:** add `locked: Set<categoryId>` to the state, which Randomize respects.
- **Saved designs / collections:** v1 uses URL plus localStorage. Saved characters now live in Cloud Firestore; Kitchen reads them for admins.
- **Marketplace:** out of scope. Metadata stays standard so existing Injective marketplaces (e.g. Talis) can list it.

## 10. Test plan (founder step 10)
- Unit: reducer cycling wraps around, reset and reset-all, required categories never empty, `hides` logic, deterministic hash.
- **Combination check:** a script renders N random plus all "extreme" combos (every hat × every hair, masks × mouths) to `/tmp/combos/*.png` as a contact sheet, so misalignment is easy to see.
- Playwright: on desktop and at 390px, cycle each category, change the bg, download, and assert the PNG is 2048² with alpha preserved.


## 11. Asset inventory (from Drive, 2026-11-29)

Read-only copy of the founder Drive folder `1PSFgfiCAPf6MZXZr1DLHq23bwTPfIEIu` (tebasv2@gmail.com). Nothing in Drive was changed. Local mirror: `/workspace/injenerate/assets/` — this is an **untouched** snapshot (the directory is write-protected). Index: [`assets/_drive_index.json`](assets/_drive_index.json). Full table and flags: [`assets/INVENTORY.md`](assets/INVENTORY.md).

**Build source:** `/workspace/injenerate/traits/` (same five category folders). This is the cleaned, build-ready copy the studio should load (`root` pointing at `traits/`). Filenames are kebab-case with typos fixed; mapping and cleanup notes are in [`traits/RENAMES.md`](traits/RENAMES.md). `manifest.json` paths are relative to that root (e.g. `horns/m-p-ash-rare.png`). [`manifest.mirror.json`](manifest.mirror.json) is the pre-clean snapshot that still points at the original `assets/` filenames.

**Counts:** 117 PNG files in `traits/` — background 21, body 27, cloth 23, eye 19, horns 27. The mirror still has all 118 originals. One near-duplicate (`eye/ember eye epic().png`) was dropped from the build copy.

**Canvas:** majority size is **3600 × 3600**, RGBA. 70 of the original 118 are already 3600²; 47 are 2400² (scale 1.5) and `body/ash-flesh.png` (was `body/ash flesh@2x.png`) is 1200² (scale 3). Pixel sizes were not resampled. All three sizes share one artboard: bounding-box centres match once scaled, and unscaled 2400 layers pasted top-left do not line up (`assets_check/combo_common_ash_UNSCALED.png`). Cleaned alignment proofs: `assets_check/clean_*.png`.

**Alignment:** with scale applied, eyes sit on the face, horns on the head, and cloth on the torso (see `assets_check/combo_*.png`, `assets_check/clean_*.png`, and `sheet_<category>.png`). Body centres are effectively identical across all 27 bodies. Cloth/horn bbox spreads are silhouette or style, not a wrong artboard.

**Flags (mirror vs build copy):**
- Size mismatch: the 48 smaller files above; the old `@2x`/`@3x` suffixes did not reliably match pixel size and were stripped in `traits/`.
- No opaque backgrounds on trait layers; all backgrounds are fully opaque.
- No non-PNG files. `eye/ember eye epic.png` and `eye/ember eye epic().png` are near-copies (same alpha, colour differs in the iris). The build copy keeps the first and drops the second; both remain in `assets/`.
- `eye/primordial-04.png` (was `primodial 04`) has a much larger bbox because of a sparkle field; the iris itself is correctly placed.
- `horns/m-p-ash-rare.png` and `horns/m-p-obsidian-rare.png` had 25 stray pixels in the bottom-right corner. Those were cleared (alpha set to 0) in `traits/` only; the main horn bbox is unchanged. The mirror files are untouched.
- Odd names in the mirror (typos `lengendary`, `emberr`, `primodial`, `infenal`; `Artboard 1` suffixes; double spaces; mixed-case horn prefixes) are cleaned in `traits/`.

**Missing vs the brief's category list:** no assets for hair, mouth, shoes, masks, accessories, face details, pets, or expressions. The art is a left-facing bust (no legs). Mouth, teeth, eyebrows and a scalp patch are painted into the body; most eye layers also include a mouth overlay.

**Layer table:** horns added at **85** (above hair 80, below mask 90), optional, `allowNone: true`. Clothing is optional; body and eyes are required. Defaults are the first alphabetical asset in each required category (`body/abyss-flesh-epic.png`, `eye/abyss-flame-eyes.png`).

## Waiting on the founder
- The Google Drive asset folder link (and confirmation that the art is on one shared full-frame artboard; if not, I'll add per-asset offsets in the import step).
- A go to create `Yungtimmy/injenerate` and build v1 once this doc and the Frontend Dev pack are approved.
