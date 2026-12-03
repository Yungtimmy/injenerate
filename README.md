# INJENERATE

Off-chain character studio. Stack transparent trait layers, preview them live, and download a real composite PNG. Injective minting is a later seam, not part of v1.

The look follows the studio prototype: warm ash greys, one tarnished-gold accent, IBM Plex, four-tick rarity from `tier`. Unslop method by [@heydamir](https://github.com/heydamir), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Use it

```bash
npm install
npm run dev
```

Open the dev server. `/` is the landing page; the builder is at `/studio`. Arrows cycle traits (optional categories include None). Background is the fifth rail item and phone chip. Its panel has Plain (None / transparent, and upload) and Scenes (the 21 image backgrounds). It defaults to transparent, randomize includes it, and a chosen scene is drawn first at full frame. Download Character writes `injenerate-<hash>.png` at 2048 × 2048. The URL `?c=` restores that character.

Keyboard: ← → cycle the active category, ↑ ↓ change category.

## Art and scale

Traits live in `public/traits/`. The artboard is 3600×3600. `scale` brings a smaller file up to that artboard (2400×1.5, one 1200×3 body). Every file is a full-frame square, so the preview and the export stretch each layer to the output canvas. They do not multiply the canvas by `scale` again.

Preview and thumbnails use committed 1024 webp copies in `public/preview/`. Full-resolution PNGs are only decoded for a 2048 export. Regenerate previews with `npm run previews`.

## Checks

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

`npm test` covers the manifest schema, every `src` on disk, native width × scale = 3600, URL round-trip, layer order, and a 2048 export, including a render check that a 2400px cloth covers the same box as a 3600px cloth.

The static build is `output: 'export'`. This repo does not configure Vercel and does not deploy.

## Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — design contract
- [docs/BRIEF.md](docs/BRIEF.md) — founder brief
- [docs/BUILD.md](docs/BUILD.md) — repo map and the scale rule
- [docs/INJECTIVE.md](docs/INJECTIVE.md) — minting seam (not built)
