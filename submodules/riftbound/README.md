# Riftbound

This workspace owns official catalog ingestion, authored card definitions, and a
headless automated engine. See [engine usage and coverage](docs/engine.md).
See [expert bot design and deck validation](docs/expert-bot.md) for local
full-information strategy search, simulator use, and reproducible comparisons.

The reference catalog remains separate from executable definitions. The engine
uses the `@tcg/riftbound-cards/gameplay` entry point; reference consumers keep the
existing default export. No UI or hosted-game integration is included.

## Executable cards

Each official card has one definition in `packages/cards/src/gameplay/cards/`,
named for its canonical card name. Its `printings` list links all known
official IDs to that behavior. The official gallery reference retains the
printing-specific display data and provenance. Card behavior tests belong next
to the definition; shared rules tests remain in the engine package. Run card
tests with `pnpm --filter @tcg/riftbound-cards test`.

When adding a printing, add its ID to the existing definition. When adding a
new card, create its definition and add it to `gameplay/definitions.ts`.
Review full names and printed rules before grouping printings. The catalog test
checks that each official printing has exactly one definition and that grouped
printings have the same full name. Missing or duplicate links fail at startup.
Importing a reference does not implement unknown behavior.

## Localization coverage

`node scripts/localization-coverage.mjs pt-BR [translation-catalog.json]`
reports canonical cards that need localized names and rules text. It exits with
an error when coverage is incomplete. The default bundled catalog is English;
it is not a Portuguese translation. The audit checks field presence, not the
quality or accuracy of a translation. Review translations against the English
rules and preserve symbols and game terminology. Keep **Ganking** in English;
use the same Portuguese terms for the same game concepts across all cards.
Review cards without printed text but with authored behavior as well.

The authored Brazilian Portuguese catalog is in
`packages/cards/src/locales/pt-BR.json`. Audit it by passing that path as the
second argument. Do not treat absent entries as translated. For the current
translations, use “ação” for Action, “assalto” for Assault, “acelerar” for
Accelerate, “confronto” for showdown, and “campo de batalha” for battlefield.
Use “Força” for Might and “Poder” for Power so the two game concepts remain
distinct; use “Legião” for Legion and keep “Ganking” in English.
Use “Oculto” for Hidden, “Escudo” for Shield, “Tanque” for Tank,
“Desviar” for Deflect, “Visão” for Vision, “Último Suspiro” for Deathknell,
and “fortalecimento” for a buff.
Use “Equipar” for Equip, “Mestre de Armas” for Weaponmaster, “Repetir”
for Repeat, and “Saque Rápido” for Quick-Draw.
Use “Empoderar” for Empower, “Fluxo” for Flow, “Queimar” for Burn,
“Caça” for Hunt, “Prever” for Predict, and “Retaguarda” for Backline.
Use “Implantar” for Deploy, “Exibir” for Show Off, and “Desarmar” for Disarm.

## Delivering localized card text

`resolveRiftboundCardText(id, locale, sourceText)` from `@tcg/riftbound-cards`
resolves canonical IDs and reprint IDs against the same JSON catalog. It accepts
`pt`, `pt-br`, and `pt-BR`; unsupported locales use the supplied English text.
The result includes the resolved `locale`, `isFallback`, and `fallbackFields`.
Missing translated fields retain their English value. Translated plain text
clears source HTML so consumers cannot display stale English HTML instead.
Source variant names remain visible if a translation only contains the same
champion base name. This is reported as a name fallback.

Use this resolver only for display. Do not change engine definitions, match
state, replay records, keyword identifiers, printing IDs, or artwork language.
The catalog API accepts `lang` on card list, search, detail, random, UI catalog,
and set-card requests. It returns `original_name`, `text_locale`, and
`translation_fallback`. Search includes English and translated text. Web pages
include their locale in request URLs; the deck builder retains English names
for deck interchange. The tabletop reads the viewer preference and provides a
local card-language override that also applies to replays and inspection.

`@tcg/riftbound-cards/display-text` provides `formatRiftboundText` for readable
symbol labels in both UI frameworks. Stored translations retain the original
symbol tokens and preserved keywords such as Ganking.

After changing canonical printing membership, run
`node scripts/generate-localization-aliases.mjs`. The resolver's test checks
that the generated display-only alias map matches the card definitions, without
requiring products to load executable behaviors for translation lookup.

For local browser review, use the existing web mock API with
`RIFTBOUND_LOCALIZATION_FIXTURE=1`. Its Riftbound card endpoints then call the
real catalog service and bundled translations; unrelated platform endpoints
remain fixtures. Review `/pt-br/riftbound/cards` and
`/pt-br/riftbound/deck-builder`. The simulator's manual-action fixture has the
same card-language selector as the tabletop. These checks do not prove a hosted
match or deployment.

## Official gallery data

Before release, check the [Riot Digital Tools Policy](https://developer.riotgames.com/docs/riftbound)
and product approval. The policy lists automatic enforcement of game rules as prohibited.
Keep refreshes local during review. See the [rules skill](.agents/skills/riftbound-rules/SKILL.md).

Use Node 24 for the TypeScript tools. Set ASSETS_REPO to the project asset checkout.
Review the raw IDs, changed rules, set membership and face manifest before you
replace a bundled snapshot. The following commands use an English snapshot.

```sh
vp env exec --node 24 pnpm run scrape:gallery -- --locale en-US --baseline packages/cards/src/generated/riftbound-catalog.json
# Set SNAPSHOT to the absolute path printed by the scraper.
vp env exec --node 24 pnpm run generate -- --input "$SNAPSHOT" \
  --out packages/cards/src/generated --production \
  --asset-manifest "$ASSETS_REPO/scripts/riftbound/card-face-v1.json"
vp env exec --node 24 pnpm run verify:catalog -- --input packages/cards/src/generated/riftbound-catalog.json --production
(cd tools/parser && vp env exec --node 24 pnpm run generate:gameplay -- "$SNAPSHOT")
node scripts/verify-card-face-mirror.mjs --check-files "$ASSETS_REPO/public/riftbound/cards/v1"
node scripts/behavior-test-inventory.mjs --unreviewed
node scripts/check-official-rulings.mjs
```

Compare the review queue with the previous run. A pending review returns a nonzero
exit and requires human verification. Keep the prior ledger. When the publisher
renames a printing, update its module, test, translations and references by ID.
Reject duplicate or dropped IDs. When only a face changes, retain the exact
printing's supplied image, record the proposed replacement in `pendingFace` and
regenerate after an approved mirror update. Validate hashes in the asset repository.
A new printing with no mirror must stay in a separate review directory.

The baseline check also covers alternate printings. A duplicate or missing
printing triggers at most four full-page retries after 20, 60, 90 and 120
seconds. Retry logs go to stderr. Only a single complete response can be
saved. If a printing is withdrawn, review it against the publisher first.

The scraper reads the gallery page's single `__NEXT_DATA__` JSON script and
fails if the page does not embed a complete catalog. The gallery smart list's
`totalItems` counts records the site never publishes (it has exceeded the
embedded payload by the same handful across every locale), so completeness is
proven structurally: every released set must embed its full base collector
number range `1..collectorNumberMax`, and the scraper fails naming any missing
numbers. It never executes the script, crawls individual card pages, or calls
the gallery's undocumented publishing backend. Raw artifacts remain under
`.cache/`; generated catalog files may be written to `packages/cards/src/generated`
for the application build.

The base range uses exact public codes. For example, a rune numbered
`R01` and a token numbered `T01` cannot fill the `001` slot.
Generation emits deterministic `riftbound-catalog` files plus a separate
locale-owned `riftbound-translations` companion. Card and set IDs bind the two
artifacts; translated names are never used as identities.

### Legacy preview review

On December 21, 2026 the English gallery listed Legacy with no cards.
[Riot's announcement](https://playriftbound.com/en-us/news/announcements/products-and-sets-into-2027/)
and [Convergence Fest previews](https://x.com/playriftbound/status/2132230710819983479)
show ten of 239 base cards, an alternate Mad Chemist, two Scrap tokens
and six alternate runes. The Limited Minion is RFB-001, outside LGC.
The [review definitions](packages/cards/src/gameplay/legacy-printings.ts) use printed numbers
and comparison fields. Never assign gallery IDs from promotional material.

The monthly live run passes `--stage-previews`. To inspect one snapshot locally,
add that flag to the baseline scrape above, set SNAPSHOT to the resulting
path and run the following command from this workspace.

```sh
vp env exec --node 24 node --experimental-transform-types tools/parser/review/check-legacy.ts "$SNAPSHOT"
```

Only the exact LGC heading can be staged before Pre-Rift on January 22, 2027,
with a complete baseline. The scraper keeps `announcedSets` and `previewCards`
inside the snapshot checksum and outside the released sets and cards. Without
the flag, only an empty heading is allowed. At Pre-Rift the full range check
applies. Release is January 29. Check the [preview schedule](https://playriftbound.com/en-us/news/announcements/legacy-preview-season/)
for more reveals from January 4. Compare the original printing and the
gallery record, including the text and illustration, even on a metadata match.

The [preview implementation](packages/cards/src/gameplay/legacy.ts) uses
`previewCardsById` for duel tests. Keys such as `preview:lgc:041` are internal.
Keep them out of the released catalog and registered decks. Use
`RiftboundTestEngine` to exercise a preview. Run the scenarios from this workspace.

```sh
vp env exec --node 24 pnpm --dir packages/engine exec vp test run src/legacy-preview.test.ts
```

Recheck these assumptions when Riot publishes the Legacy rules.

- Provide Journey's outside cards explicitly in `deck.collection`. The engine
  keeps this list private and does not infer it from the deck or sideboard.
- Each Might counter adds one independently of a buff. Conscript creates a
  1 Might Ionian with no known collector number.
- In a duel, check United at showdown start for two or more friendly units
  at that battlefield. The tests do not cover multiplayer allies.

Before release, verify gallery IDs, images, text and rules. Move the reviewed
behavior and tests to the official printings and remove the preview mapping.

## Authenticated Riot API data

The alternative Riot content API importer uses the regional content endpoint
and requires a server-side key:

```sh
RIOT_API_KEY=... vp run scrape:riot -- --locale en --region europe
vp run generate -- --input .cache/raw/riot-content-api/en/<snapshot>.json \
  --out packages/cards/src/generated --production
```

The authenticated response schema remains provisional until a real response can
be captured and redacted. Generation requires official provenance, a source
version, HTTPS source URL, timestamp, locale, and payload checksum.

Community card databases are not fallback sources. Gallery artifacts are
accepted when their official provenance validates. Platform catalog routes read
the generated card-package import; no runtime catalog path is supported.

The bundled English catalog was synced on December 16, 2026 from the official
gallery: 1,408 printings across Origins, Proving Grounds, Spiritforged, Unleashed,
Vendetta, and Radiance. All declared base collector numbers are covered. Riot
currently omits artist credits on 40 printings and structured types on 13
Radiance cards. Missing types use the official image accessibility text; missing
credits and domains remain empty. The gallery reports 1,416 records but embeds
1,408; completeness checks cover base numbers, not unpublished alternate arts.
The generated provenance records the source URL, fetch time, and payload SHA-256.
