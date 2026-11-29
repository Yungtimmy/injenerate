# Injective seam (not built in v1)

v1 is off-chain. There is no wallet, transaction, IPFS upload, or contract call. The studio already produces the two values a later mint flow needs.

## Metadata

`toMetadata(pick, backgroundId)` in `src/lib/metadata.ts` returns CW721-shaped JSON:

- `name` — `INJENERATE #<configHash>`
- `image` — the downloaded filename `injenerate-<configHash>.png`
- `attributes[]` — `{ trait_type: category label, value: asset name }` for every selected trait, plus Background when it is not transparent

`configHash` is the FNV-1a fingerprint of the sorted `category:assetId` list and the background id. The same character always hashes to the same 8 hex digits, which is what a later uniqueness check would store.

## Mint flow (later)

1. Export the PNG at 2048 (already implemented).
2. Upload the PNG and `toMetadata(...)` to IPFS or Arweave.
3. Mint a CW721 token on Injective with the wallet the founder chooses (Keplr, Leap, or MetaMask through `@injectivelabs/wallet-ts`).
4. Use `configHash` as the on-chain or indexer uniqueness key.

Do not add those dependencies until that work is in scope. Rarity weights already feed Randomize (`tier` → common 8, rare 4, epic 2, legendary 1, primordial 1). Trait locking is deliberately not in the state yet.
