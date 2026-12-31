# Grand Archive Index refresh

Work in `submodules/grand-archive` with the locked pnpm dependencies. Use the
[preview steps](#inspect-an-update) to compare a capture with the checkout.
For the monthly review, run this comparison in isolation. The private
repository has the full procedure in `.agents/skills/card-refresh/SKILL.md`.

| Directory under `tools/catalog` | Purpose |
| --- | --- |
| `incoming` | The scraper writes here by default. These local downloads do not change game data. |
| `candidates` | The last reviewed Index and its generated review file. The newest dated snapshot supplies corrections for released IDs. |
| `snapshots` | The newest dated file pins all released IDs, printings and art. |

## Inspect an update

```sh
vp env exec --node 24 pnpm run scrape
```

Set `SNAPSHOT` to the absolute path this command printed. Use a fresh
directory to inspect the proposed definitions without changing the checkout.

```sh
PREVIEW=$(mktemp -d)
vp env exec --node 24 pnpm run preview --input "$SNAPSHOT" --out "$PREVIEW"
cat "$PREVIEW/.cache/inputs/rulings.json"
diff -u tools/catalog/candidates/review.json "$PREVIEW/tools/catalog/candidates/review.json"
```

Review each change. A successful fetch checks page sizes, totals, and
unique UUIDs. The reader checks the payload hash. If only the time changed,
keep the reviewed snapshot. For a changed payload, compare the released
and staged identities, costs, text, legality, printings, faces and asset
references. Check the [official release notes](https://www.gatcg.com/)
and [rules](https://rules.gatcg.com/) separately. Index text can predate an
erratum. For example, the [Paradise errata](https://www.gatcg.com/article/asphodel-paradise-release-notes)
change Camil and Blightheart Penitent. Preserve the printed text and test
the corrected behavior through public actions.

### Rule changes in the Index

The isolated preview compares the proposed capture against the last reviewed
one. `rulings.json` binds both checksums to the IDs of added, edited or
withdrawn rulings and printing overrides. Check `rule` at the card UUID and
`effect_raw` and `effect` at the edition UUID in the source files. Match by
UUID, as the order can change. Read the Index notes and the rules before
accepting the capture. A repeated comparison must return an empty `changed`
array. Normalizing the canonical paragraph alone misses these changes.

On December 18, 2026 the Index clarified [Spellbreaking Clash](https://index.gatcg.com/card/spellbreaking-clash)
and corrected [Heated Ravager](https://index.gatcg.com/edition/heated-ravager-cbl).
Check [the Spell and non-Spell cases](../../packages/cards/src/candidate-negation.test.ts)
and [defender changes during resolution](../../packages/cards/src/candidate-combat-bonuses.test.ts).
The latter uses [combat rules 4 and 4.1](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-attacking-and-the-combat-phase).
A player's defending role continues when their unit changes control or leaves the field.

### Check payment and targeting changes

Use the [rules skill](../../.agents/skills/grand-archive-rules/SKILL.md) for
the ruling and the [catalog skill](../../.agents/skills/grand-archive-card-catalog/SKILL.md)
for release status. Check the [native choices](../../../agnostic-simulator/apps/multi-game-simulator/src/games/grand-archive/GrandArchiveNativeChoices.test.tsx)
when payment, player order or privacy changes. A constructed payment
fixture can exercise a decision without admitting a candidate card.

```json
{
  "citations": [
    "https://rules.gatcg.com/glossary/keywords-and-abilities — Active Memory 1–2, Floating Memory 1–2, Starcalling",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation — Card Activation 1.8.3",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-objects-and-targeting — Target 1.1",
    "https://index.gatcg.com/card/arisanna-astral-zenith — payment replacement"
  ],
  "behaviorConstraints": [
    "Declare Active Memory and Floating Memory payments before determining the random remainder.",
    "Shared reserve payment starts with the next player in turn order and ends with the controller.",
    "Check the declared target and payment option when resolving the action."
  ],
  "testImplications": [
    "Sacrifice the selected field object and banish the selected graveyard card. Verify the remaining memory and both views.",
    "Exercise a declined share, a partial contribution and full payment. Reject a choice after its prompt has closed.",
    "Starcall a free card with and without Arisanna's replacement. Consume the once-per-turn option only when selected."
  ],
  "ambiguities": [
    "Recheck the draft interpretations for Contrapasso and Raziel's Storm when the Index adds a specific ruling."
  ]
}
```

## Admit a reviewed candidate

Keep one reviewed gzip file in `candidates`. Keep its original dated name.
The release reader rejects an older candidate, a missing released ID or
a change to a released image. Review an identity or art correction with
the asset owner before changing a pin. When a subtype is new, check the
official glossary and Index before updating the typed vocabulary. The
compiler rejects a subtype that is absent from both sources.

```sh
vp env exec --node 24 pnpm run generate
vp env exec --node 24 pnpm run preview:write
vp env exec --node 24 pnpm run preview:check
vp env exec --node 24 pnpm run verify:generated
vp env exec --node 24 pnpm --dir packages/cards run coverage:cards:write
vp env exec --node 24 pnpm --dir packages/cards run coverage:cards:check
vp env exec --node 24 pnpm run audit:rules
vp env exec --node 24 pnpm run check-types
vp env exec --node 24 pnpm run test
```

`generate` uses the reviewed source pair. It updates printed data and rules
for released cards while retaining the released printings. Review the
generated diff. The generator rejects unparsed abilities on released cards.
`preview:write` regenerates the pending list and the draft module under
`packages/cards/src/testing/generated`. Each unparsed paragraph has a stable
ability ID. Use `testing/review-set.ts` for named test imports. A promoted
card then uses its production module. This test entry point stays outside
the public package. Parser completion measures structure. It gives no
credit in the released card coverage report.

The preview also lists `testFiles` for each new card. A reference means
that a `candidate-*.test.ts` suite uses the named import from
`./testing/review-set.ts` as a value. It can be a setup card. Check the
assertions and run the suite before accepting behavior. Use a named import
and cover both the permitted action and a condition that prevents it.
Rerun `preview:write` after moving or adding tests. The monthly report lists
missing test references and tracks staged printings separately from cards.


## Promote a set

Confirm the cards are legal for the format and the full art manifest
matches the same Index snapshot. Check the assets repository guide in
`scripts/grand-archive/README.md`. Publish approved project files there,
audit the result and regenerate the consumer pin. A download URL alone
does not satisfy the manifest. The asset report also counts related faces
and alternate printings separately.

Resolve every unparsed paragraph. Move the reviewed gzip file into
`snapshots` together with its matching consumer pin. Retire a superseded
candidate. Repeat the commands above. Keep the explicit release counts in
the manifest and card tests in sync with the approved inventory. Add
sibling behavior tests with the appropriate `@covers` markers. Keep the
rule and coverage checks strict.

```sh
vp env exec --node 24 pnpm run preview:complete
vp env exec --node 24 pnpm run audit:rules:complete
vp env exec --node 24 pnpm --dir packages/cards run coverage:cards:complete
```

The first command reports unpromoted cards and printings even when their
text compiles. The other two check the full rules and behavior ledgers.
Keep every open item in the next monthly report.

Before importing the next main set, check the [publisher's news](https://www.gatcg.com/articles)
for the effective Standard list. Compare both additions and removals to the
Index. The [December list](https://www.gatcg.com/article/ban-and-restricted-december-11th-2026)
includes the [Cantabile season](https://www.gatcg.com/article/asphodel-cantabile-seasonal-banlist).
A watchlist change alone does not ban a card. Check all printings, as well as a
deck and sideboard, in the [Standard admission tests](../../../agnostic-simulator/packages/grand-archive/grand-archive-server-adapter/src/standard-legality.test.ts).
Update those examples when the next list takes effect.
