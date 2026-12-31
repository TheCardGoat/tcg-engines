# Star Wars Unlimited monthly refresh

The former Strapi hostname no longer resolves. The [SWU-DB public API](https://www.swu-db.com/api)
provides the same ten-digit IDs for all 2,302 primary records from the earlier
catalog. It is a secondary source. Fetch English base sets and tokens, check
the official releases and verify effects in the engine. Promotional sets are a
separate pool. This tool downloads JSON only.

Run at the Star Wars Unlimited workspace root. Use absolute snapshot and report paths.

```sh
snapshot="$(mktemp -d)"
vp env exec --node 24 pnpm run import:card-data -- --snapshot "$snapshot" --report "$snapshot/check.json" --check
# A nonzero exit with "Catalog changes pending" means inspect the report first.
vp env exec --node 24 pnpm run import:card-data -- --input "$snapshot" --report "$snapshot/applied.json"
vp env exec --node 24 pnpm run import:card-data -- --input "$snapshot" --report "$snapshot/checked.json" --check
vp env exec --node 24 pnpm run import:card-data -- --input "$snapshot" --report "$snapshot/repeated.json" --check
cmp "$snapshot/checked.json" "$snapshot/repeated.json"
bun tools/import-card-data/src/ability-review.mjs > "$snapshot/ability-review.json"
vp env exec --node 24 pnpm --dir tools/import-card-data run test
vp env exec --node 24 pnpm --dir packages/types run check-types
vp env exec --node 24 pnpm --dir packages/cards run check-types
vp env exec --node 24 pnpm --dir packages/cards run test
vp env exec --node 24 pnpm --dir packages/engine run check-types
vp env exec --node 24 pnpm --dir packages/engine run test
```

The second check must find zero writes. Compare the SHA-256 values in
`sources.json` and inspect field differences by ID. The digests exclude prices
and card order. Keep the snapshot outside the repository. The plan fails
before writes on incomplete sets, conflicting IDs, missing primary cards,
unknown releases and ambiguous parentage. Check for local edits before applying.

1. For a new released product, add its code to `releases` and its order and
   directory prefix to the importer. Add release metadata in
   `packages/cards/src/data/sets.ts` and update the set type. Review new types,
   double-sided cards, title corrections, token pairs and keyword activations.
2. Keep authored code. A signature identifies untouched generated definitions.
   A manual edit removes the file from automatic regeneration. Remove its
   signature line to make this intent clear. Older definitions retain their
   code and their metadata. Only the printing list can change automatically
   on these files. Investigate changed fields before replacing an older
   publisher value. Keep prior printings missing from the secondary API.
3. Match variants to their own set, title, subtitle and type. Each printing
   must have one owner. A provider ID with `swu-db:` identifies a source record,
   without claiming artwork equivalence. Image links are provenance only.
   Check the [publisher terms](https://www.starwarsunlimited.com/terms-of-use)
   and asset permissions separately.
4. Use the [rules skill](../../.agents/skills/swu-rules/SKILL.md) to check
   the rulebook, event guide, set rotation and suspension tabs. Update
   `packages/cards/src/legality.ts` and its tests when eligibility changes.
5. The per-card suite includes load checks for records without effects.
   Record keyword coverage, typed behavior, and unparsed text separately.
   Turn each parser or engine failure into a fixture using legal public actions.
   Confirm that changes leave authored behavior and the set-code lookup stable.

## Decide what can enter play

- Compare `metadataDifferences` with the publisher's printed card and FAQ.
  Check both faces, type, arena, cost, stats, uniqueness and traits. A base
  location is a trait. For a known source discrepancy, add the printing URL
  and exact pair of values to `src/metadata-review.mjs`. A change to either
  side must reopen the review. `equivalentNotation` records formatting and
  symbols separately. `retainedVariants` must stay addressable by ID.
- Match complete lines with `src/printed-*.mjs`. Use the existing typed effects
  and targets. Extend the engine and add a real action test before enabling a
  new effect. The earlier prefix parser can miss restrictions and second
  clauses. Its `abilityDrafts` remain in the report only. Never copy a draft
  to a definition on the strength of the first matching words.
- `ability-review.json` also examines older authored cards. Each entry gives
  the ID and one-based source lines. A matching line checks representation
  only. Test costs, choices, controller changes, invalid attempts and the
  actual outcome. Verify reprints against their original card, including
  stat differences and both names. Share validated behavior with
  `ability.reprint` only after checking each text difference.
- For the HMW and IC27 release, run `packages/cards/src/release.test.ts` and
  the engine cases under `packages/engine/src/cards`. The release suite
  compares reprints, text coverage, keyword eligibility, printing lookup and
  reviewed publisher corrections. Keep the same gates on the next release.

See [engine validation](../../TESTING.md) for action and privacy checks.
