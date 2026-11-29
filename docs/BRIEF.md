# INJENERATE — NFT Character Builder / Trait Customization Studio (founder brief, 2026-11-29)

v1 is OFF-CHAIN: no wallet, mint, tx, on-chain metadata, or auth. Injective minting later.

## Core
- Users build a character by stacking transparent PNG trait layers. Each category has left/right arrows to cycle options, and the preview updates instantly.
- Categories (extensible, not final): Base/Body (skin tones, variations), Head/Hair (bald, afro, low cut, taper fade...), Eyes, Teeth/Mouth, Clothing (shirts, hoodies, jackets, jerseys), Clothing colors/variants, Shoes, Masks, Accessories (chains, glasses, earrings, hats), Face stickers/details, Pets (parrots, etc.), Reactions/Expressions.
- Asset system is data-driven, never hardcoded per trait. Each asset has: name, category, image file, display order, layer order, optional variant/group. Assets come from founder's Google Drive.
- UI has two parts: a large character preview (proportions kept, layers aligned, transparency supported, changeable background) and a trait panel (name/thumbnail, left/right arrows, current selection shown). Optional categories can be empty; required ones show a default.
- UX: switch categories, cycle traits, reset one category, reset all, preview before export.
- Export: a real composite PNG (not a screenshot), character only, no UI or branding. Transparent or chosen bg colour/image, high resolution, clearly visible "Download Character" button. Ready to share on X, Discord and Telegram.
- Design: a modern, dark NFT creation studio that feels like a creative tool, not a form. Preview is the hero. Minimal clutter. Desktop + mobile. Usability over decoration.
- Architecture must leave room for: Injective wallet, minting, metadata, rarity, trait locking, randomize, saved designs, sharing, collections, marketplace. Do not build these yet.

## Build order (founder)
1 requirements, 2 layer architecture, 3 asset categorising/loading, 4 rendering/compositing, 5 preview, 6 trait panel, 7 arrow switching, 8 reset, 9 PNG export, 10 test combos for alignment.
No static mockups: trait switching, preview and download must actually work.
