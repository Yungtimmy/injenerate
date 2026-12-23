# Build notes

The design contract is [ARCHITECTURE.md](./ARCHITECTURE.md). The founder brief is [BRIEF.md](./BRIEF.md). This file is the map of the repo that was actually built.

## Layout

- `src/data/manifest.json` — source of truth, validated with zod when the app module loads and again by `npm test` / `npm run assets:check`
- `public/traits/` — full-resolution PNGs. Used only when exporting at 2048
- `public/preview/` — 1024 webp copies for the live preview and thumbnails. Regenerate with `npm run previews`
- `src/lib/render.ts` — `layerDestination` and `paintCharacter`. Scale is not applied a second time
- `src/app/page.tsx` — landing page (`/`) with the pfp heads slideshow
- `src/app/studio/page.tsx` — the character studio at `/studio`
- `src/components/Studio.tsx` — the studio UI ported from the design prototype
- `public/heads/` — landing slideshow WebP portraits and `manifest.json`

## Scale

Native width × `asset.scale` (default 1) must equal 3600. A 2400px cloth and a 3600px cloth are both drawn into the same output rectangle: `{ x: 0, y: 0, w: exportSize, h: exportSize }`.

## Backgrounds

Background is the fifth rail category. Plain is None (transparent) plus upload. Scenes are the 21 Drive images. Arrows cycle None and the scenes; the default and reset are transparent. Export draws a selected scene first, full-frame, then the trait stack. A custom upload is stored with the saved document so Kitchen can show it. A shared `?c=` link restores traits and the background. Download is always 2048 × 2048. Save character and Download both write one document per visitor and combination.

## Commands

```bash
npm test
npm run lint
npm run typecheck
npm run build
npm run dev
```

`npm run build` produces a Next.js server build. Saving and Kitchen need the env vars in `.env.example`. It does not deploy.
