# Lorcana card refresh

Use the cards package as the working directory. Start with a clean snapshot or a separate worktree. Check local changes in the generated and authored files first.

```sh
bun run generate-cards:all
bun run audit:stable-ids
bun test scripts/{__tests__,parsers,generators} scripts/fetch-inputs.test.ts
bun run test
```

[Input snapshots](../data/inputs/README.md) are tracked. For a repeat run on the same inputs, add `--skip-fetch`. Compare the changed file list and hashes after both runs. Check for any lost legacy IDs, translations or gameplay in existing cards. A change to a previously known printing number needs source review. Verify artwork separately in the assets repository.

| Order | Script | Skip flag |
| --- | --- | --- |
| 1 | `fetch-inputs.ts` downloads and validates all sources before replacing files | `--skip-fetch` |
| 2 | `generate-cards.ts` assigns printing IDs and writes the card definitions and set metadata | Always runs |
| 3 | `generate-card-aux.ts` builds lookup tables and a validation report | `--skip-aux` |
| 4 | `generate-localization.ts` pairs physical printings with translated catalogs | `--skip-localization` |
| 5 | `embed-card-i18n.ts` writes localized card modules | `--skip-i18n` |
| 6 | `generate-spanish-translation-inventory.ts` counts available and missing translations | `--skip-i18n` |
| 7 | `bun run format` formats the generated source tree | `--skip-format` |

The runner stops at the first error. Completed steps remain on disk. Check earlier outputs before retrying. When reusing older localization outputs, skip both localization steps together. Run the full sequence before publishing a new catalog.

The generated TypeScript modules in `src/cards` supply runtime card data. The files under `src/data` include registry and historical alias information. Preserve these files across refreshes. The asset path helper in `src/utils/printing-image.ts` keeps lettered collector numbers distinct.
