# Naruto Preview card refresh

Use Node 24, pnpm and Vite+ from `submodules/naruto`. The simulator collection and
ExBurst are community sources. Review both sites' robots files. Use the public
[collection](https://narutocardgamesimulator.com/en/collection), same-origin
static chunks, [full index](https://exburst.dev/naruto/cardlist) and linked HTML
details only. Do not fetch images, blocked queries or API routes.

1. Check the [Bandai welcome page](https://www.naruto-cardgame.com/en/welcome/).
   Pipe it to `node packages/cards/tools/hash-official-rules-source.mjs`. If the
   digest changes, review the exact claims in `card-source-manifest.json` and
   the profile in `packages/engine/src/rules.ts` before updating the dates.
2. Stage both feeds and inspect the new counts, conflicts, inferences and URL
   changes. The first check reports drift with a nonzero exit.

```sh
vp env exec --node 24 pnpm run scrape:cards
candidate=.cache/raw/naruto-community-card-sources.json
vp env exec --node 24 pnpm run refresh:cards -- --input "$candidate" --check
```

3. Check number variants by ID. Keep secondary-only records in the snapshot.
   Confirm changed text and stats against the project face. Retain the reason
   and prior snapshot digest in manifest history when retiring an override.
   A changed ability needs an explicit coverage entry and public-action tests.
4. After review, regenerate the snapshot, card definitions, lookup index
   and manifest together. The lookup index uses the reviewed fields. It omits
   image locations and unmatched community cards.

```sh
vp env exec --node 24 pnpm run refresh:cards -- --input "$candidate" --update
vp env exec --node 24 pnpm run refresh:cards -- --input "$candidate" --check
vp env exec --node 24 pnpm run ci-check-full
```

5. Verify the asset inventory and the Naruto server adapter. Use
   `packages/cards/src/art.ts` only for equivalent utility cards missing their
   alternate art. Check the supplied file and its CDN path before removing a
   mapping. The simulator and adapter share that lookup. A corrected stat
   changes the runtime fingerprint. Existing saves with a different hash are
   outside this verification.

## Preview edition review on 2026-12-20

The simulator has 41 cards. The secondary index has 56 printings. Twenty
of those printings have no simulator match. Keep them in the source snapshot.
Both feeds are provisional. The revised numbers can identify a different
character in the earlier Preview edition. For example, the supplied face for
N-010 shows Karin. The secondary feed now uses N-010 for Hinata and N-018
for Karin. Keep stable IDs, printed values and skills for the existing edition.
The manifest records 20 field overrides across 11 cards and the prior digest.

Check printed identity again if either source changes. The scrape keeps
the linked number and the displayed index label for the two CP-001 promos.
Only the reviewed promotion aliases, Premium Card Collection labels and
no-effect demo rows can omit their usual details. Check the [official demo
deck page](https://www.naruto-cardgame.com/en/demodeck/) separately before
admitting a new edition. Do not assign new numbers by position in a list.
