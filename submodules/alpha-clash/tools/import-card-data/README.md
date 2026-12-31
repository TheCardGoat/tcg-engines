# Alpha Clash printed card refresh

Run from `tools/import-card-data`. Use the workspace Node version.

```sh
pnpm run check:printed-catalog
pnpm run import
pnpm run check-types
pnpm test
cd ../../packages/cards
pnpm run generate:card-manifest
pnpm run check-types
pnpm run report:implementation-status
pnpm test
```

The check compares live data and ignores the fetch time. A second import with
identical content must leave the catalog unchanged. A missing prior ID or
printing stops replacement even if the total increased. Review upstream
renumbering and migrate references before accepting a removal.

## Compare the two feeds

1. Load category 78 from [TCGCSV](https://tcgcsv.com/tcgplayer/78/groups).
   Retain the earliest printed identity when folding exact English names.
   Preserve unmapped source records in `unauthored`. This is separate from the
   count of printed cards that lack a behavior module.
2. Separate rarity labels such as `AC8-080 (C)` from art treatments such as
   `AC1-001 IA`. Match rarity-labelled products to the publisher-linked
   DeckPlanet gallery. Read both sides of double-faced cards. Match numbers
   before names. Inspect differences such as AC8-079 and AC8-086, where the
   product names are reversed. Retain the reviewed spelling and paragraph
   breaks if the only changes are curly apostrophes and repeated blank lines.
3. Review `packages/cards/src/generated/alpha-clash-card-data.json`.
   `cards` is the published printed database. `review.cards` contains typed
   candidates. `review.sources` gives the face key, gallery URL, related
   product IDs and any unresolved characteristics. `review.unmatched` keeps
   source products that have no matching gallery number. A face URL is a
   source reference. It does not confirm that we have an approved asset.
4. For missing Health or ambiguous source data, check the exact face and
   rulebook. Keep variable values, unsupported affiliations and unsupported
   subtypes in the review queue. Never guess a fixed cost or choose the
   first affiliation. Use `src/overrides/` for verified corrections.

## Add behavior and verify admission

Author one `defineCard` module per identity in `packages/cards/src/cards`.
The manifest generator checks the generated identity import and export name.
Review entries go into `@tcg/alpha-clash-cards/review`. Supply these definitions
to `Spec.fromFixture` explicitly. Run the affected public-action specs from
`packages/engine`, including `src/spec/staged-gallery.test.ts`. Verify payment,
timing, rejection and the resulting state. Test an official event with its
first calendar day as `eventStartDate`. Check both season boundaries.

For publication, obtain the approved exact face, verify it in the assets
repository and update the exported artwork mapping. Use the reviewed printed
record in `src/overrides/supplemental-printed.ts` when TCGCSV cannot supply it.
Keep its ID and source URL. Reconcile any unmapped product of the same ID.
Rerun the import and regenerate the manifest. The same English name now resolves
to the published record. Move the corresponding fixture to the regular card
specs. Confirm the artwork tests and the simulator adapter release checks.
Do not replace release audit snapshots to get a passing result.

## Questions for the next source review

On December 17, 2026 the linked gallery and earlier faces differed. Check the
[current errata](https://www.alphaclashtcg.com/play/ban-errata) and rulebook
Appendix B before changing these local interpretations.

- AC5-149 Clarity's Warhammer uses the gallery's zero-cost option for the next
  Action this turn. An earlier face limits the initial cost to three.
- AC5-028 Death Blades uses this Weapon for the white Contender's ability.
  The earlier face permits another attached Weapon.
- For AC7-168 the Discover choice can put the Goggles into play when no legal
  host remains. For TP1-031 the Armor can be the first Weapon itself (603.6).
  Its Grenade copy can select new targets and keeps the mode (708.3).
- Confirm the order for two opposing Toxic Transfusion effects on the same
  departure before extending the current tests.
- Product 620116 (CVP-004) still lacks a matching gallery entry. Keep the
  legacy Support wording separate from the banned AC1-039 entry.

Exercise the corresponding `gallery-*.test.ts` cases under `packages/engine/src/spec`.
Separate a change in wording from a reprint, an alternate face or a product for
a different format. Keep the reason for each mapping with its source ID.
