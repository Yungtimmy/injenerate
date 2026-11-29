# traits/ rename map

Built 29 Nov 2026 (Africa/Lagos). Source is the read-only Drive mirror at `assets/`. Nothing in `assets/` or Google Drive was modified.

Build source for the studio is `traits/` (pass `root=../traits/` or equivalent). Paths in `manifest.json` are relative to that root, e.g. `horns/m-p-ash-rare.png`. `manifest.mirror.json` is the pre-clean snapshot that still points at the original `assets/` filenames.

## Counts

| Category folder | assets/ (mirror) | traits/ (build) |
|---|---:|---:|
| background | 21 | 21 |
| body | 27 | 27 |
| cloth | 23 | 23 |
| eye | 20 | 19 |
| horns | 27 | 27 |
| **total** | **118** | **117** |

- Filenames changed: **117**
- Copied unchanged (already clean): **0**
- Dropped: **1** (`eye/ember eye epic().png`)
- Pixel-edited (alpha only): **2** (the two `m-p` rare horns)

## Cleanup notes

### Filename rules

Kebab-case, lowercase, no spaces or parentheses. Typos fixed: `lengendary` → `legendary`, `emberr` → `ember`, `primodial` → `primordial`, `infenal` → `infernal`. `Artboard 1` suffixes stripped. Double spaces collapsed. Misleading `@2x` / `@3x` suffixes dropped (they do not match pixel size). Original pixel dimensions are kept; `scale` in the manifest is 1.5 for 2400² files and 3 for the one 1200² file (`body/ash-flesh.png`).

### Horn prefixes

Prefixes were kept and normalized to lowercase kebab-case (`l_c` → `l-c`, `m_p` → `m-p`, both `S_c` and `s_c` → `s-c`).

The prefixes already had display names in the pre-clean manifest, and those names match the file sizes: first letter is size (`l` large / 3600, `m` medium / 3600, `s` small / 2400, plus `stub` written in full / 2400); second letter is shape (`c` curved, `p` pointed, `s` straight). Those meanings were kept in the display names and are documented here; the filename prefixes themselves were only normalized, not expanded.

### Stray pixels

- `m_p ash rare.png` → `traits/horns/m-p-ash-rare.png`: cleared **25** isolated opaque pixels in the bottom-right corner (x=3595-3599 y=3595-3599) by setting alpha to 0. Full bbox before (inflated by the cluster): x=1221–3599 y=465–3599. Main-horn bbox before: x=1221–2188 y=465–1555. BBox after: x=1221–2188 y=465–1555. Main shape untouched: True. Size unchanged at 3600×3600. A separate 1-pixel alpha=1 speck inside the horn area was left alone (not part of the corner cluster).
- `m_p obsidian rare.png` → `traits/horns/m-p-obsidian-rare.png`: cleared **25** isolated opaque pixels in the bottom-right corner (x=3595-3599 y=3595-3599) by setting alpha to 0. Full bbox before (inflated by the cluster): x=1221–3599 y=465–3599. Main-horn bbox before: x=1221–2188 y=465–1555. BBox after: x=1221–2188 y=465–1555. Main shape untouched: True. Size unchanged at 3600×3600. A separate 1-pixel alpha=1 speck inside the horn area was left alone (not part of the corner cluster).

### Duplicate ember eye

Kept `eye/ember eye epic.png` → `eye/ember-eye-epic.png`. Dropped `eye/ember eye epic().png`.

Pixel diff (RGBA, same 3600×3600 canvases): **17,215** of 12,960,000 pixels differ (0.1328%). RGB differs in 17,215 pixels; **alpha is identical** (opaque counts 66,644 / 66,644; only-in-keep 0, only-in-drop 0). Max channel abs diff **222**; mean abs among differing pixels 101.076; MSE (all pixels) 24.8794, MSE among differing pixels 18730.01. Diff bbox x=1047–1544 y=1794–2203 (498×410), i.e. the eye/iris region, not the whole sheet. 16,008 pixels are opaque in both but have different colour. Same silhouette, different colour in the iris/glow — near-copies, not byte-identical.

### Tiers

Each asset and image background has an explicit `tier` when it can be read from the (typo-corrected) filename, name, variant, or tags: `common`, `rare`, `epic`, `legendary`, `primordial`. Misspelled tags and ids (`lengendary`, `primodial`) were corrected. Unsuffixed body variants already marked `variant: common` are tagged `common`. The primordial I–VI bodies and primordial 04–06 eyes are `primordial`. Assets with no evident tier are left without a `tier` field (not guessed).

Tier counts are in the build report; unset ids are listed there.

## Mapping (original Drive filename → new path)

| Original (`assets/`) | New (`traits/`) | Action | Size | scale |
|---|---|---|---|---:|
| `background/abyss cathedral lengendary.png` | `background/abyss-cathedral-legendary.png` | copied | 3600×3600 |  |
| `background/abyss common.png` | `background/abyss-common.png` | copied | 3600×3600 |  |
| `background/abyss epic.png` | `background/abyss-epic.png` | copied | 3600×3600 |  |
| `background/abyss rare.png` | `background/abyss-rare.png` | copied | 3600×3600 |  |
| `background/ash common.png` | `background/ash-common.png` | copied | 3600×3600 |  |
| `background/ash rare.png` | `background/ash-rare.png` | copied | 3600×3600 |  |
| `background/bone dust common.png` | `background/bone-dust-common.png` | copied | 3600×3600 |  |
| `background/bone rare.png` | `background/bone-rare.png` | copied | 3600×3600 |  |
| `background/corruption common.png` | `background/corruption-common.png` | copied | 3600×3600 |  |
| `background/corruption epic.png` | `background/corruption-epic.png` | copied | 3600×3600 |  |
| `background/demon citadel legendary.png` | `background/demon-citadel-legendary.png` | copied | 3600×3600 |  |
| `background/ember rare.png` | `background/ember-rare.png` | copied | 3600×3600 |  |
| `background/emberr common.png` | `background/ember-common.png` | copied | 3600×3600 |  |
| `background/fallen blue common.png` | `background/fallen-blue-common.png` | copied | 3600×3600 |  |
| `background/infernal common.png` | `background/infernal-common.png` | copied | 3600×3600 |  |
| `background/infernal epic.png` | `background/infernal-epic.png` | copied | 3600×3600 |  |
| `background/infernal rare.png` | `background/infernal-rare.png` | copied | 3600×3600 |  |
| `background/infernal throne room legendary.png` | `background/infernal-throne-room-legendary.png` | copied | 3600×3600 |  |
| `background/rune chamber  epic.png` | `background/rune-chamber-epic.png` | copied | 3600×3600 |  |
| `background/shadow chamber epic.png` | `background/shadow-chamber-epic.png` | copied | 3600×3600 |  |
| `background/void rare.png` | `background/void-rare.png` | copied | 3600×3600 |  |
| `body/abyss flesh epic@3x.png` | `body/abyss-flesh-epic.png` | copied | 3600×3600 |  |
| `body/abyss flesh legendary.png` | `body/abyss-flesh-legendary.png` | copied | 2400×2400 | 1.5 |
| `body/abyss flesh rare@2x.png` | `body/abyss-flesh-rare.png` | copied | 2400×2400 | 1.5 |
| `body/abyss flesh@2x.png` | `body/abyss-flesh.png` | copied | 2400×2400 | 1.5 |
| `body/ash flesh epic@2x.png` | `body/ash-flesh-epic.png` | copied | 2400×2400 | 1.5 |
| `body/ash flesh legendary@2x.png` | `body/ash-flesh-legendary.png` | copied | 2400×2400 | 1.5 |
| `body/ash flesh rare@2x.png` | `body/ash-flesh-rare.png` | copied | 2400×2400 | 1.5 |
| `body/ash flesh@2x.png` | `body/ash-flesh.png` | copied | 1200×1200 | 3 |
| `body/bone flesh epic@2x.png` | `body/bone-flesh-epic.png` | copied | 2400×2400 | 1.5 |
| `body/bone flesh rare@2x.png` | `body/bone-flesh-rare.png` | copied | 2400×2400 | 1.5 |
| `body/bone flesh@2x.png` | `body/bone-flesh.png` | copied | 2400×2400 | 1.5 |
| `body/infernal flesh epic@2x.png` | `body/infernal-flesh-epic.png` | copied | 2400×2400 | 1.5 |
| `body/infernal flesh legendary@2x.png` | `body/infernal-flesh-legendary.png` | copied | 2400×2400 | 1.5 |
| `body/infernal flesh rare@2x.png` | `body/infernal-flesh-rare.png` | copied | 2400×2400 | 1.5 |
| `body/infernal flesh@2x.png` | `body/infernal-flesh.png` | copied | 2400×2400 | 1.5 |
| `body/obsidian flesh epic@2x.png` | `body/obsidian-flesh-epic.png` | copied | 2400×2400 | 1.5 |
| `body/obsidian flesh rare@2x.png` | `body/obsidian-flesh-rare.png` | copied | 2400×2400 | 1.5 |
| `body/obsidian flesh@2x.png` | `body/obsidian-flesh.png` | copied | 2400×2400 | 1.5 |
| `body/pale fallen epic.png` | `body/pale-fallen-epic.png` | copied | 2400×2400 | 1.5 |
| `body/pale fallen rare@2x.png` | `body/pale-fallen-rare.png` | copied | 2400×2400 | 1.5 |
| `body/pale flesh@2x.png` | `body/pale-flesh.png` | copied | 2400×2400 | 1.5 |
| `body/primodial I.png` | `body/primordial-i.png` | copied | 3600×3600 |  |
| `body/primodial II cataclysm.png` | `body/primordial-ii-cataclysm.png` | copied | 3600×3600 |  |
| `body/primodial III ruin.png` | `body/primordial-iii-ruin.png` | copied | 3600×3600 |  |
| `body/primodial IV void.png` | `body/primordial-iv-void.png` | copied | 3600×3600 |  |
| `body/primodial V fallen.png` | `body/primordial-v-fallen.png` | copied | 3600×3600 |  |
| `body/primodial VI the rot.png` | `body/primordial-vi-the-rot.png` | copied | 3600×3600 |  |
| `cloth/CLOAK.png` | `cloth/cloak.png` | copied | 3600×3600 |  |
| `cloth/abyss armor legendary.png` | `cloth/abyss-armor-legendary.png` | copied | 3600×3600 |  |
| `cloth/abyss cloth common@2x.png` | `cloth/abyss-cloth-common.png` | copied | 2400×2400 | 1.5 |
| `cloth/abyss sovereign cloak legendary.png` | `cloth/abyss-sovereign-cloak-legendary.png` | copied | 3600×3600 |  |
| `cloth/ash cloth common@2x.png` | `cloth/ash-cloth-common.png` | copied | 2400×2400 | 1.5 |
| `cloth/ashen cloak common.png` | `cloth/ashen-cloak-common.png` | copied | 3600×3600 |  |
| `cloth/basic armor rare.png` | `cloth/basic-armor-rare.png` | copied | 3600×3600 |  |
| `cloth/basic chestplate rare.png` | `cloth/basic-chestplate-rare.png` | copied | 3600×3600 |  |
| `cloth/bone cloth common@2x.png` | `cloth/bone-cloth-common.png` | copied | 2400×2400 | 1.5 |
| `cloth/bone ritual cloak epic.png` | `cloth/bone-ritual-cloak-epic.png` | copied | 3600×3600 |  |
| `cloth/defence ritual cloak rare.png` | `cloth/defence-ritual-cloak-rare.png` | copied | 3600×3600 |  |
| `cloth/ember cloth common@2x.png` | `cloth/ember-cloth-common.png` | copied | 2400×2400 | 1.5 |
| `cloth/infenal monarch robes legendary.png` | `cloth/infernal-monarch-robes-legendary.png` | copied | 3600×3600 |  |
| `cloth/infernal cloth common@2x.png` | `cloth/infernal-cloth-common.png` | copied | 2400×2400 | 1.5 |
| `cloth/infernal rune chestplate legendary.png` | `cloth/infernal-rune-chestplate-legendary.png` | copied | 3600×3600 |  |
| `cloth/moss cloth common@2x.png` | `cloth/moss-cloth-common.png` | copied | 2400×2400 | 1.5 |
| `cloth/reinforced ritual cloak rare.png` | `cloth/reinforced-ritual-cloak-rare.png` | copied | 3600×3600 |  |
| `cloth/shadow ritual cloak epic.png` | `cloth/shadow-ritual-cloak-epic.png` | copied | 3600×3600 |  |
| `cloth/void cloth common@2x.png` | `cloth/void-cloth-common.png` | copied | 2400×2400 | 1.5 |
| `cloth/worn abyss cloak common.png` | `cloth/worn-abyss-cloak-common.png` | copied | 3600×3600 |  |
| `cloth/worn armor epic.png` | `cloth/worn-armor-epic.png` | copied | 3600×3600 |  |
| `cloth/worn chestplate epic.png` | `cloth/worn-chestplate-epic.png` | copied | 3600×3600 |  |
| `cloth/worn rune chestplate  epic.png` | `cloth/worn-rune-chestplate-epic.png` | copied | 3600×3600 |  |
| `eye/abyss flame eyes.png` | `eye/abyss-flame-eyes.png` | copied | 3600×3600 |  |
| `eye/amber glow rare.png` | `eye/amber-glow-rare.png` | copied | 2400×2400 | 1.5 |
| `eye/ash grey common.png` | `eye/ash-grey-common.png` | copied | 2400×2400 | 1.5 |
| `eye/celestial eyes.png` | `eye/celestial-eyes.png` | copied | 3600×3600 |  |
| `eye/clouded white common.png` | `eye/clouded-white-common.png` | copied | 2400×2400 | 1.5 |
| `eye/crimson glow rare.png` | `eye/crimson-glow-rare.png` | copied | 2400×2400 | 1.5 |
| `eye/dull black common.png` | `eye/dull-black-common.png` | copied | 2400×2400 | 1.5 |
| `eye/dull crimson common.png` | `eye/dull-crimson-common.png` | copied | 2400×2400 | 1.5 |
| `eye/ember eye epic().png` | `— (dropped)` | dropped-near-duplicate |  |  |
| `eye/ember eye epic.png` | `eye/ember-eye-epic.png` | copied | 3600×3600 |  |
| `eye/golden eyes.png` | `eye/golden-eyes.png` | copied | 3600×3600 |  |
| `eye/primodial 04.png` | `eye/primordial-04.png` | copied | 3600×3600 |  |
| `eye/primodial 05.png` | `eye/primordial-05.png` | copied | 3600×3600 |  |
| `eye/primodial 06.png` | `eye/primordial-06.png` | copied | 3600×3600 |  |
| `eye/purple abyss common.png` | `eye/purple-abyss-common.png` | copied | 2400×2400 | 1.5 |
| `eye/purple glow rare.png` | `eye/purple-glow-rare.png` | copied | 2400×2400 | 1.5 |
| `eye/runic eyes epic.png` | `eye/runic-eyes-epic.png` | copied | 3600×3600 |  |
| `eye/split iris epic.png` | `eye/split-iris-epic.png` | copied | 3600×3600 |  |
| `eye/void eyes epic.png` | `eye/void-eyes-epic.png` | copied | 3600×3600 |  |
| `eye/white glow rare.png` | `eye/white-glow-rare.png` | copied | 2400×2400 | 1.5 |
| `horns/S_c ash commonArtboard 1.png` | `horns/s-c-ash-common.png` | copied | 2400×2400 | 1.5 |
| `horns/S_p crimson commonArtboard 1.png` | `horns/s-p-crimson-common.png` | copied | 2400×2400 | 1.5 |
| `horns/S_p obsidian commonArtboard 1.png` | `horns/s-p-obsidian-common.png` | copied | 2400×2400 | 1.5 |
| `horns/S_s ash commonArtboard 1.png` | `horns/s-s-ash-common.png` | copied | 2400×2400 | 1.5 |
| `horns/S_s bone commonArtboard 1.png` | `horns/s-s-bone-common.png` | copied | 2400×2400 | 1.5 |
| `horns/S_s obsidian commonArtboard 1.png` | `horns/s-s-obsidian-common.png` | copied | 2400×2400 | 1.5 |
| `horns/abyss ram horn.png` | `horns/abyss-ram-horn.png` | copied | 3600×3600 |  |
| `horns/broken obsidian commonArtboard 1.png` | `horns/broken-obsidian-common.png` | copied | 2400×2400 | 1.5 |
| `horns/l_c abyss.png` | `horns/l-c-abyss.png` | copied | 3600×3600 |  |
| `horns/l_c bone.png` | `horns/l-c-bone.png` | copied | 3600×3600 |  |
| `horns/l_c obsidian.png` | `horns/l-c-obsidian.png` | copied | 3600×3600 |  |
| `horns/m_c bone rare.png` | `horns/m-c-bone-rare.png` | copied | 3600×3600 |  |
| `horns/m_c crimson rare.png` | `horns/m-c-crimson-rare.png` | copied | 3600×3600 |  |
| `horns/m_c obsidian rare.png` | `horns/m-c-obsidian-rare.png` | copied | 3600×3600 |  |
| `horns/m_p ash rare.png` | `horns/m-p-ash-rare.png` | copied-stray-pixels-cleared | 3600×3600 |  |
| `horns/m_p obsidian rare.png` | `horns/m-p-obsidian-rare.png` | copied-stray-pixels-cleared | 3600×3600 |  |
| `horns/obsidian ram horn.png` | `horns/obsidian-ram-horn.png` | copied | 3600×3600 |  |
| `horns/s_c bone commonArtboard 1.png` | `horns/s-c-bone-common.png` | copied | 2400×2400 | 1.5 |
| `horns/s_c crimson commonArtboard 1.png` | `horns/s-c-crimson-common.png` | copied | 2400×2400 | 1.5 |
| `horns/stub ash commonArtboard 1.png` | `horns/stub-ash-common.png` | copied | 2400×2400 | 1.5 |
| `horns/stub bone commonArtboard 1.png` | `horns/stub-bone-common.png` | copied | 2400×2400 | 1.5 |
| `horns/stub obsidian commonArtboard 1.png` | `horns/stub-obsidian-common.png` | copied | 2400×2400 | 1.5 |
| `horns/twisted horn bone rare.png` | `horns/twisted-horn-bone-rare.png` | copied | 3600×3600 |  |
| `horns/twisted horn corruption  epic.png` | `horns/twisted-horn-corruption-epic.png` | copied | 3600×3600 |  |
| `horns/twisted horn crimson rare.png` | `horns/twisted-horn-crimson-rare.png` | copied | 3600×3600 |  |
| `horns/twisted horn epic.png` | `horns/twisted-horn-epic.png` | copied | 3600×3600 |  |
| `horns/twisted horn obsidian rare.png` | `horns/twisted-horn-obsidian-rare.png` | copied | 3600×3600 |  |

