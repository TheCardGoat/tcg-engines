# Gundam bot promotion round — 21 December 2026

Production bot review through the bot-lab pipeline (`train` -> paired
`evaluate` -> `promote`). Outcome: **no promotion**. The incumbent
`combat-aware` remains the production default; all four registered
challengers lost their development screens decisively, and the committed
promotion record (`combat-aware` over `strategic`) was left untouched.

## Search space

The promotion record on this engine revision selects `combat-aware`
(oracle). Every other canonical production challenger is also oracle and
production-eligible, so all four were screened under the equal-information
gate: `strategic`, `value-ranked`, `tempo`, `greedy-legal`. There is no
per-strategy config surface beyond the strategy id (the train manifest
records `changes: {strategyId}`), and no non-canonical candidate can be
promoted (`planPromotion` requires the canonical engine registry).

## Method

- Engine revision `fnv1a32:ff49bd89` (drifted from the revision recorded in
  the existing promotion record, `fnv1a32:7a8aea2f` — the engine moved since
  that round; this screen re-measured against the current engine), catalog
  `fnv1a32:ae1d0f7a`, adapter version 2. Promotion suite: 13 pairs (12 deck
  mirrors with 2 seat-swapped legs each plus the `mixed-cross` pair with 4
  legs) = 280 matches per 130-block screen; blocks = blocksPerPair x 13.
- Gate spec: confidence 0.95, `minimumMeanImprovement` 0,
  `maximumCellRegression` 0.05 (the game's recorded convention).
- Seed namespaces: probe `gundam-botlab-probe-2026-12-21` (52 matches /
  7.9 s single process, ~6.6 matches/s — excluded from evidence), screen
  `gundam-botlab-screen-dev-2026-12-21` (development), confirm reserved as
  `gundam-botlab-confirm-2026-12-21` (never used; no candidate qualified).
  All runs used the official bot-lab CLI directly; at this throughput no
  parallel driver was needed.
- Selection rule (declared before the screen): the challenger with the
  highest mean paired improvement whose screen 95% CI lower bound is above
  0 goes to a 1,001-block confirm on fresh seeds; if none qualifies,
  `combat-aware` stands.

## Screen result (development seeds, 130 paired blocks, 280 matches each)

| Challenger | W/L | Mean paired improvement | 95% CI | Hard failures | Verdict |
| --- | ---: | ---: | ---: | ---: | --- |
| strategic | 95 / 185 | −0.1788 | [−0.2327, −0.1250] | 0 | reject |
| value-ranked | 84 / 196 | −0.2038 | [−0.2596, −0.1481] | 0 | reject |
| greedy-legal | 69 / 211 | −0.2615 | [−0.3115, −0.2115] | 0 | reject |
| tempo | 32 / 248 | −0.3942 | [−0.4308, −0.3538] | 0 | reject |

Every challenger's entire confidence interval sits below zero; the best
(strategic) is still 17.9 percentage points worse on average. The worst
cells are concentrated in the `topdecks` mirrors (up to −0.50 for
value-ranked on `topdecks-08-mirror`). Taxonomy across all 1,120 screen
matches: 1,120 `rules-win`, zero `automation-concession`,
`repeated-state`, `illegal-command`, `max-actions`, or other hard
failures — a clean loss, not a robustness problem.

Because no challenger's screen CI lower bound is above 0, the declared
selection rule keeps `combat-aware`. No confirm panel was run; `promote
--dry-run` on the best challenger's report recomputes the full
schedule/summary/CI and refuses with `Cannot promote report with verdict
reject`. `promotions/current.json` was not modified.

## Reproducibility

Five matches were replayed through `bot-lab replay` (one per challenger,
including a `mixed-cross` block leg and late blocks); every one returned
`replay verified` with identical canonical match records. Reports live in
`/private/tmp/tcg-botlab-round/reports/` (`gundam-screen-*-report.json`),
outside the repository.

## Environment notes and validation

This isolated worktree was missing the Gundam workspace's installed
dependencies (`mutative` unresolved from the engine package), so the
adapter could not load initially. The workspace `node_modules` trees were
cloned into the worktree from the main checkout (read-only APFS clone; no
dependency versions changed, no source files touched). The same command on
the unmodified tree reproduced identical bot-lab test failures
(`Cannot find package 'mutative'` and peers in cyberpunk, gundam,
alpha-clash adapter tests), proving those failures are environmental.

Validation for this round:

- `bot-lab doctor --game gundam`: ok (13 decks, default `combat-aware`,
  deterministic match and exact replay check pass).
- gundam engine `vp test run src/automation`: 121 pass / 0 fail (14 files).
- gundam engine `vp check --no-fmt src`: pass (292 files, 0 findings).

## Limits and remaining work

1. The screen confirms `combat-aware` dominates the current registry by a
   wide margin. Improving the production bot requires new candidate
   strategies (engine work), not re-runs of the existing registry.
2. The committed promotion record still references the older engine
   revision `fnv1a32:7a8aea2f`; production behavior keys off
   `promotedStrategyId` only, but a future round should re-confirm
   `combat-aware` against a fresh baseline namespace on the current engine
   so the record's hashes and statistics describe the engine that actually
   runs.
3. The screen used development seeds only; the confirm namespace remains
   reserved for a future qualifying candidate.
