# Refresh the Flesh and Blood catalog

Run these commands from `submodules/flesh-and-blood`. Use the same reviewed
assets checkout for preview and release. Set `ASSETS` to its absolute path.

```sh
manifest="${ASSETS:?Set ASSETS to the assets checkout}/public/fab/cards/index.json"
vp env exec --node 24 pnpm run refresh:source --preview --check-calendar --asset-manifest "$manifest"
vp env exec --node 24 pnpm run rules:check
vp env exec --node 24 pnpm run rules:check --tournament
```

The [Cube repository](https://github.com/the-fab-cube/flesh-and-blood-cards)
supplies printed metadata. The importer resolves `outbreak` to one commit and
uses that revision for the schemas, English data and all available locales.
Check new set branches with `--ref <branch>`. Inspect every added, removed and
changed ID in the preview. Check any image changes separately. To repeat a
preview from cache, set `sha` to its `sourceVersion` and run the following.

```sh
vp env exec --node 24 pnpm run refresh:source --preview --offline --version "$sha" --asset-manifest "$manifest"
```

The December 20 baseline uses `f30ed316a87721f16cdbf6c4dda539290d362f2d`.
After review, use the same offline command without `--preview`. The removal
guard requires an explicit `--allow-removals` for verified removals. Check for
missing localizations, ID migrations and changed art before using that flag.
Each locale is rebuilt from its own input. English must cover every card and
set. Other languages can omit cards without corresponding printings.

## Check identities and gameplay

Cube card `unique_id` maps to `canonicalId`. Printing `unique_id` maps to
`printing.id`. `set_printing_unique_id` identifies the art. Upstream image URLs
stay in the raw snapshots. The asset manifest supplies the public face and
crop for an exact printing, locale and card. Missing mappings produce empty
image URLs. Resolve collisions before removing any printing.

Use the split files in `packages/cards/src/generated` for printed values and
translations. Review authored behavior in `packages/cards/src/cards`. The
importer never writes those modules. Test every pitch independently. Include
the amount and multiplier for variable costs, the target, timing, duration,
and an ineligible case. Use the [authoring guide](../../.agents/skills/fab-test-generation/SKILL.md).

```sh
vp env exec --node 24 pnpm --dir tools/catalog run audit:catalog --input packages/cards/src/generated/flesh-and-blood-card-data.json
vp env exec --node 24 pnpm --dir packages/types run build
vp env exec --node 24 pnpm --dir packages/cards run check:card-catalog-sync
vp env exec --node 24 pnpm --dir packages/cards run check:card-identities
vp env exec --node 24 pnpm --dir packages/cards run check:presentation
vp env exec --node 24 pnpm --dir packages/cards run check:card-release-audit-consistency
```

Review each gap and invalidate obsolete evidence. Never grant a human review
on the strength of a generator or a passing test. Check the catalog, server,
practice mode and card browser during the monthly review. The private
repository has the full checklist in `.agents/skills/card-refresh/SKILL.md`.

## Check release dates

The live preview compares the [Card Vault product groups](https://api.cardvault.fabtcg.com/carddb/api/v1/product-groups-products/)
with [the reviewed English products](src/release-eligibility.ts) and the
proposed set dates. Inspect `calendar.pending` even if the command passes.
Check each `release-calendar/` item against the product page and sales sheet.
For a new product, record its slug, retail date and set code. A shared
promo pool can have several release dates. Map a promo to a specific
product only if its debut is confirmed. Compare older printings first.

```sh
vp env exec --node 24 node --experimental-transform-types tools/catalog/src/cli.ts releases --input packages/cards/src/generated/flesh-and-blood-card-data.json
```

Eligibility uses the source snapshot date. A new picture or later reprint
does not remove an earlier eligible printing. An unknown legacy date stays
open for review. The monthly report distinguishes `release-date/`, future
`release-pending/` and `release-due/`. For due cards, get a current source
and check registration again. An elapsed date cannot approve a card.

The December comparison covered 123 product groups and 37 reviewed products.
It filled six 2026 dates and corrected [Mastery Pack Warrior](https://cdn.fabtcg.com/uploads/2026/04/EN_MPW_sales-sheet.pdf#page=9)
to August 7 and [Malice](https://www.phdgames.com/2026/07/16/flesh-and-blood-tcg-usurp-the-shadow-throne-legend-story-studios/)
to September 18. Keep the May 29 date on the [Zyggy sheet](https://cdn.fabtcg.com/uploads/2026/03/EN_OMN_Sales_Sheet.pdf#page=10)
until the June 5 Card Vault discrepancy is resolved. Recheck
[the February 2027 decks and Outbreak](https://cdn.fabtcg.com/uploads/2026/10/EN_OBK_sales-sheet-2.pdf)
and [Mastery Pack Brute](https://fabtcg.gg/worlds-paris-keynote-wrap-up/)
on release. The snapshot holds 11 cards until February 5, 55 until
February 12 and eight until April 2. Twelve set dates remain unknown.

## Reconcile tournament formats

Check [constructed formats](https://rules.fabtcg.com/en/trp/07-constructed-formats/),
[Card Vault](https://cardvault.fabtcg.com/) and the
[legality policy](https://fabtcg.com/resources/rules-and-policy-center/card-legality-policy/).
Check announcement and effective dates independently. The stored December
snapshot includes changes that took effect on December 7. It is a current
catalog and cannot reconstruct every historical format by date.

- After the [January Blitz reset](https://fab.cardsrealm.com/en-us/articles/fab-review-the-death-and-rebirth-of-blitz-new-lists-for-the-new-blitz),
  remove the 45 old bans and 21 previous retirements only on the three reviewed
  Cube revisions. Keep the young hero, eligibility and singleton checks.
- Review the [Silver Age bench](https://fabtcg.gg/silver-age-vote-obk-season/)
  at set 21. Briar, Oldhim and Oscilio have a one-season exclusion through
  February 4, 2027. Chane has a second season. Recheck the return date with
  set 22. Track benches separately from bans.
- The [October 26 report](https://tapdrawroll.com/2026/10/26/flesh-and-blood-traverse-ban/)
  and [independent analysis](https://fab.cardsrealm.com/en-us/articles/fab-october-27-ban-analysis-and-the-new-living-legends)
  account for nine corrections. Check Traverse the Universe, Entwine Lightning,
  Orb-Weaver Spinneret and Absorb in Aether by color and format. The three
  reviewed snapshots missed these changes. Confirm new revisions before extending
  any override. Keep the prior bans and retirement flags for Winter’s Wail and
  Volzar until the publisher confirms a change in status.
- Check [December changes](https://tapdrawroll.com/2026/11/30/flesh-blood-bans-unbans-december/)
  against [the December 7 lists](https://fabtcg.gg/rules/banned-cards/).
  The publisher policy and October and November announcements returned HTTP
  403 here. The monthly report retains all three direct links for confirmation.
- The [publisher restriction on Bonds of Ancestry](https://legacy.fabtcg.com/en/articles/banned-and-restricted-announcement-sep02/)
  applies by name. Apply one shared copy limit to the restricted Living Legend
  pitches, including inventory. Check the [other restricted names](https://note.com/lilium761/n/n5fb16f2c0a37?hl=en)
  against the publisher when access resumes. Ordinary pitches remain distinct.
- Review the exact list of supported preconstructed decks after each format
  change. Preserve historical tournament lists for manual practice. Random
  practice requires a current legal list. Unknown cards or invalid deck
  structure must fail the audit.

### Compare a release with Card Vault

Retain the previous `flesh-and-blood-card-data.json` as `PREVIOUS` and use
a new local directory for `EVIDENCE`. Use absolute paths. For a preview,
add `--input` with the proposed card data. Keep its matching
`flesh-and-blood-printings.json` in the same directory.

```sh
vp env exec --node 24 pnpm --dir tools/catalog --silent run audit:formats \
  --previous "$PREVIOUS" --flagged --legacy-rarities \
  --slug orb-weaver-spinneret-red --slug oscilio --evidence "$EVIDENCE" --live
```

This compares new IDs, name, pitch and legality changes, flagged cards,
ambiguous legacy rarities and any explicit slugs. The monthly preview
checks the calendar. Run this separate comparison after a release or a
policy change. The live check reuses verified observations from the same
UTC day. Omit `--live` to replay saved metadata offline. Exit 1 indicates
a failure. Exit 2 requires review of eligibility, status reasons or names.
An exact printing fallback must match the collector number, name, pitch
and face. Inspect each discrepancy before changing policy.

Use [TRP 4.2 and 4.5](https://rules.fabtcg.com/en/trp/04-tournament-materials/)
and [TRP 7.4](https://rules.fabtcg.com/en/trp/07-constructed-formats/).
A legacy T printing qualifies as Basic for Silver Age. S alone is Super
Rare. Check all printings for a qualifying B, C, R or T. The December
check confirmed the 70 corrected Silver Age records. It also checked the
15 cards that qualify only through T printings.

The December replay checked 526 IDs in five formats, including 225 new IDs.
It found no lookup failures. For the 139 eligibility differences on 41 IDs,
review these groups before changing the local decision.

- Twenty-two Smash Palace cards and two unreleased game objects account for
  120 differences. Keep event cards and unreleased objects out of registration.
- Eleven rare weapons or equipment qualify under the
  [Commoner policy](https://legacy.fabtcg.com/en/resources/gameplay-formats/commoner/).
- Two [Mentors](https://rules.fabtcg.com/en/cr/08-keywords/#cr8.1.10)
  require a young hero. Check Classic Constructed and Living Legend.
- Confirm [Cindra and her weapon](https://tapdrawroll.com/2026/10/28/flesh-blood-cindra-living-legend/),
  [Volzar in Silver Age](https://fabtcg.gg/may-2026-banned-announcement/)
  and [the December change to blue Somersault](https://fab.cardsrealm.com/en-au/articles/fab-breaking-down-the-november-30-bans)
  against the publisher. Keep the dated decisions while Card Vault disagrees.

Also check 12 differences in status reasons and the title on Surgical
Gloves. The English printing `AMO005-RF` matched despite the extra word
in the core title. A reason difference can leave registration unchanged.
