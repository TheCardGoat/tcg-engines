# Card definitions and rule-processing-as-data — cross-game analysis

How the other game workspaces in this repository represent card definitions,
how (and whether) they turn printed rules text into executable data, and what
Alpha Clash adopts. Survey date: 2026-09-14, at main `0ea6ab9fc6`.

## Survey

| Game                | Definition shape                                                                                                              | Rule processing                                                                                                                                            | Text → data                                                                                                                           | Unparseable story                                                                                    |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Flesh and Blood     | Hand-authored TS, one file per card; ~4.6k lines of pure discriminated-union ability types (`packages/types/src/abilities/*`) | Pure data; AST → proposed events → kernel transaction; typed decisions with continuations                                                                  | **None — forbidden by policy** ("There is no card-text parser; do not invent or restore one")                                         | Placeholder `meta` static abilities; behavior-audit scripts inventory coverage                       |
| Lorcana             | Per-printing TS modules + generated catalog; abilities hand-authored                                                          | Pure data DSL; ~50 per-effect resolver modules; trigger bag                                                                                                | **Deliberately withheld** ("parser not yet ready")                                                                                    | Missing abilities = vanilla card; runtime fallback definition                                        |
| Naruto              | Single snapshot catalog; display text inert                                                                                   | Hybrid: small `as const` data registries + code-handler registries keyed by card id                                                                        | None (scraped text can never execute)                                                                                                 | `EFFECT_COVERAGE` ledger: implemented / partial / unsupported, machine-checked                       |
| Grand Archive       | Generated per-card TS from official API                                                                                       | Pure-data ability IR (~50 opcodes + data control flow: sequence, for-each, reflexive, bind-and-continue, replacements, rule-modifications, amount algebra) | **Full text→IR compiler** at generation time, with hand override file and sha256 generation manifest                                  | `kind:"unparsed"` ability; engine **refuses the card at executable-admission**; currently 0 unparsed |
| Star Wars Unlimited | Generated per-card TS                                                                                                         | Compact data IR (~40 opcodes + conditional/optional/sequential/lasting/delayed)                                                                            | Regex importer inside the import script                                                                                               | Silent skips; `hasAuthoredBehavior` heuristic; some runtime text re-parsing (anti-pattern)           |
| Riftbound           | Display-only catalog                                                                                                          | **None — executable keys are rejected as data errors** (`FORBIDDEN_EXECUTABLE_KEYS`)                                                                       | None (policy before engine exists)                                                                                                    | Explicit boundary guard                                                                              |
| Gundam              | Hand-curated per-card TS                                                                                                      | Pure-data effects (WHEN / WHAT / TO WHOM + costs); 162-case executor                                                                                       | No trusted full parser                                                                                                                | Audit doc buckets gaps by mechanic; `sourceText` provenance per effect                               |
| One Piece           | Generated per-card TS (`EffectBlock` data)                                                                                    | Pure data: triggers, event filters, conditions, costs, replacement effects                                                                                 | **Full multi-stage parser** with a regeneration equality gate (`stable(card.effects) === stable(buildCardEffects(text))`; 100% match) | Parser drift is a closed regression class, not a runtime fallback                                    |

## Patterns adopted for Alpha Clash

> 2026-09-15 update: the authorship model flipped from "compile at
> ingestion" to the Flesh and Blood pattern. Hand-authored per-card modules
> under `packages/cards/src/cards` are the executable specifications; the
> import tool owns printed metadata only and the rules compiler is retired.
> The notes below record what the compiled era adopted; items 2 and the
> compiler references are historical.

1. **Rules text is data's provenance, never its source of truth at runtime**
   (Naruto, FAB, Riftbound). The definition carries the printed text for
   audit/display; behavior is authored data.
2. **Compile at ingestion, not at runtime** (Grand Archive, One Piece — vs the
   SWU anti-pattern of regex-at-runtime). _Historical:_ through 2026-09-15
   `tools/import-card-data` compiled rules text into typed IR at import
   time. The catalog now follows FAB instead: printed data is generated, and
   every card's behavior is hand-authored in `packages/cards/src/cards`,
   with the scaffold-era compiled abilities as the starting content and
   `kind: "unparsed"` segments marking what still needs a human pass.
3. **Typed debt, never silent gaps** (Grand Archive's `kind:"unparsed"` vs
   SWU's silent skips). Ability segments that don't compile become
   `{ kind: "unparsed", text }` — visible in the data, skipped explicitly by
   the engine, counted in the generated coverage meta. Uncompilable Actions
   (whose `effects` must be fully executable) remain typed gap records.
4. **Value algebra as data** (GA amount algebra, Gundam `SourceStatRef`):
   printed numbers like "equal to that Accessory's resource cost plus one" or
   "the number of Clash cards you control" compile to `AcEffectAmount` nodes
   (`boundProperty` with bindings, `count` over a target selector), evaluated
   at execution time.
5. **Bindings as dataflow** (GA bind-and-continue, FAB outputBinding): an
   effect may `bind` its result (e.g. the card sent to Oblivion) and later
   steps read `boundProperty` from it — "Send target Accessory to Oblivion.
   Then deal damage equal to that Accessory's cost plus one."
6. **Costs are paid, conditions are read** (Gundam): activated abilities carry
   an `AcAbilityCost` (v1: engage, rule 602) that mutates state, separate from
   read-only `AcCondition`s.
7. **Dynamic affected sets** (GA): static stat mods are recomputed on every
   read ("your Clash cards get +1/+0" tracks cards entering/leaving), which
   the engine's `activeStaticAbilities` already implements; the new
   `affiliations` target filter (e.g. "(Alpha Hunter symbol) Clash cards get
   +1/+0") plugs into both the static scanner and effect targeting.
8. **Coverage accounting** (Naruto ledger, Gundam audit, GA manifest):
   definition debt is a build artifact, not folklore. The manifest gate
   reports authored cards vs printed records awaiting authoring, and
   `catalog.test.ts` asserts the accounting.

## Authoring model (2026-09-15)

Alpha Clash follows the Flesh and Blood ownership split:

- `packages/cards/src/cards/<type>/<slug>.ts` — hand-authored behavior via
  `defineCard(printedRecord, rules)`; the executable specification.
- `packages/cards/src/generated/**` — printed records verbatim from TCGCSV
  (names, text, costs, stats, printings), emitted by the import tool and the
  card-manifest generator; never hand-edited.
- Authoring debt is explicit: printed records without authored modules stay
  out of the playable catalog, and unparsed segments inside authored modules
  stay skipped by the engine until replaced by executable effects.

## Deliberate scope cuts (with re-entry points)

- **Contender Health** is still not published by TCGplayer; contenders stay
  behind the curated `overrides/contender-health.ts` file in the import
  tool. Authoring an official contender starts by adding its health there,
  re-running `pnpm run import`, then hand-writing its card module.
- **Replacement effects** ("deals double instead"), forced-choice ordering,
  and deck-look effects are `unparsed` segments on scaffolded cards; the IR
  grows only with printed-text evidence, one closed variant at a time.
- **Single chosen target per play/activation**: the command model
  (`playCard`/`respond`/`activateAbility`) carries one `targetId`, so
  resolutions needing two or more player-chosen targets remain unauthored —
  the natural next step is positional multi-target support.
- **Activated-ability phases**: `activateAbility` executes in the Primary
  Phase (matching the observed printed wording "During your Primary Phase");
  clash-time activations are future work.
- Static stat mods keep constant values; dynamic static values are a natural
  next step (the engine reads statics dynamically already).
