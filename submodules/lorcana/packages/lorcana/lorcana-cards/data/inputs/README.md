# Lorcana input snapshots

The four Ravensburger catalogs (English, German, French and Italian) and the Lorcast card list are tracked. Run the following commands from the cards package. A clean checkout can regenerate without network access.

```sh
bun run generate-cards:all --skip-fetch
bun run audit:stable-ids
bun test scripts/{__tests__,parsers,generators} scripts/fetch-inputs.test.ts
```

For a live refresh run `bun run fetch` before those checks. To inspect new data separately, run `bun scripts/fetch-inputs.ts --out /path/to/empty/staging`. Compare that directory with the tracked inputs. The downloader rejects missing groups, duplicate IDs, empty sets, wrong Lorcast set responses and lost printing IDs in the destination. Review removals against the publisher before changing the baseline. Do not mix locales from different downloads.

Use the [publisher feed](https://api.lorcana.ravensburger.com/v3/catalog/en) for identity and printed characteristics. [Lorcast](https://api.lorcast.com/v0/sets) supplements card text and sales metadata. Check gameplay, translation and ID diffs before accepting new files. Run the affected card tests and full cards package tests for bulk changes. Only use project-supplied or licensed images.

## Output Files (in `src/data/`)

After running the generation pipeline, the following files are produced:

- **`canonical-cards.json`**: Generated intermediate output for generation/debugging.
  Runtime builds do not import this file; `@tcg/lorcana-cards/data` derives canonical card
  records from generated TypeScript package cards.
- **`sets.json`**: Generated set metadata
- **`cards.aux.printing-metadata.json`**: Minimal printing metadata without image variants (replaces `printings.json`)
- **`cards.aux.kv.json`**: Auxiliary key-value lookups:
  - `canonicalIdByShortId`: shortId → canonicalId
  - `representativeShortIdByCanonicalId`: canonicalId → representative shortId
  - `printingIdToShortId`: printingId → shortId
  - `printingIdsByCanonicalId`: canonicalId → all printing IDs
  - `baseReprintIdsByCanonicalId`: canonicalId → base reprint IDs (excludes special rarities)
  - `localizationShortIdByCultureInvariantId`: culture_invariant_id → shortId for localization
- **`cards.aux.validation-report.json`**: Validation results for IDs, canonicalIds, reprints, and localization

**Note:** `printings.json` is no longer generated. Use `cards.aux.printing-metadata.json` + `cards.aux.kv.json` instead.
