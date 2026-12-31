# Lorcana bot promotion round — 21 December 2026

Production bot review through the bot-lab pipeline (`train` -> paired
`evaluate` -> `promote`). Outcome: **no promotion**. The incumbent
`deck-aware-lore-race` remains the production default; the only pairable
candidate lost its development screen and the pipeline refused it.

## Search space

The promotion registry (`automation/promotions/current.json`) held the
bootstrap placeholder: `deck-aware-lore-race`, policy `oracle`, unevaluated.
`evaluate` compares candidates and baselines under equal information policy,
so with an oracle incumbent only oracle production strategies are promotable.
Exactly one exists besides the incumbent:

- `best-deck-aware-oracle-lore-race` — the same deck-aware family plus the
  candidate-tier `useBestAiRules` layer: per-card matchup `matchedRules` and
  card `targetPreference` entries from the typed best-AI strategy data
  (`automation/strategy-data/`). Per-card `baseAdjust` values are shared by
  both strategies today.

The three public strategies (`best-deck-aware-lore-race`,
`board-control-lore-race`, `aggressive-board-control-lore-race`) are
production-eligible but cannot be paired against an oracle incumbent under
the equal-information gate, so they were out of promotion scope. The Lorcana
adapter exposes no per-strategy config surface (search caps, budgets, and
weights are fixed in the suite; the manifest `changes` field is recorded but
never applied), so no config variants were expressible. `quest-only-test` and
`challenge-only-test` are test-only and never promotable.

## Method

- Engine revision `fnv1a32:0f664527`, card catalog `fnv1a32:02d62273`,
  adapter version 1. Promotion suite: the four fixed core mirrors
  (`amber-amethyst-aggressive`, `amber-amethyst-control`,
  `steel-sapphire-midrange`, `emerald-amethyst-ink`), two legs per block
  (seat swap), so 2 matches per block.
- Gate spec (both phases, declared before measuring):
  confidence 0.95, `minimumMeanImprovement` 0, `maximumCellRegression` 0.15.
- Seed namespaces: probe `lorcana-botlab-probe-2026-12-21` (throughput
  measurement only), screen `lorcana-botlab-screen-dev-2026-12-21`
  (development), confirm reserved as `lorcana-botlab-confirm-2026-12-21`
  (never used; no candidate qualified).
- Selection rule (declared before the screen): promote the candidate with
  the highest mean paired improvement whose screen 95% CI lower bound is
  above 0; otherwise the incumbent stands and no confirm run happens.
- Throughput: probe 4 blocks / 8 matches in 23 s single process; the screen
  ran 400 matches in 11.2 min with 6 workers. A 1,000-block confirm (~2,000
  matches, ~55 min) was sized and ready but never triggered.
- `bot-lab evaluate` runs matches sequentially; this round used a parallel
  driver that reproduces `evaluateCandidate` exactly (same
  `buildPairedSchedule` schedule and hash, matches stored in schedule order,
  summary/CI/verdict from the same bot-core functions and the same bootstrap
  seed). It was validated byte-identical against the real CLI on the probe
  manifest before any measured game, and the official `promote` recompute +
  `replay` commands re-verified the screen artifacts afterwards. Per-match
  artifact directories (~2 MB each) were deleted as each match completed;
  replay re-runs matches and does not read them.

## Screen result (development seeds, 200 paired blocks, 400 matches)

`best-deck-aware-oracle-lore-race` vs incumbent `deck-aware-lore-race`:

| Metric | Value |
| --- | --- |
| Candidate W/L/D | 191 / 209 / 0 |
| Mean paired improvement | −0.0425 (−4.25 percentage points) |
| 95% bootstrap CI | [−0.0925, +0.01] |
| Hard failures | 5 (all `automation-concession`) |
| Verdict | `reject` |

Per deck cell (mean block delta, candidate minus baseline):

| Deck mirror | Delta | Candidate W/L | Concessions |
| --- | ---: | ---: | ---: |
| amber-amethyst-aggressive | −0.04 | 50 / 50 | 3 |
| amber-amethyst-control | −0.11 | 43 / 57 | 2 |
| steel-sapphire-midrange | +0.03 | 53 / 47 | 0 |
| emerald-amethyst-ink | −0.05 | 45 / 55 | 0 |

The candidate is worse or even on three of four mirrors and loses overall.
All five concessions were conceded on the candidate's seat (3 in
`amber-amethyst-aggressive`, 2 in `amber-amethyst-control`;
deadlock-concede fallback in long amber mirrors, turns 10–15) and each
scores −1 for the candidate in the paired block deltas; the recorded
winners of those five matches split 2 candidate / 3 baseline. The pipeline
gate rejects on any hard failure, so the screen is a reject on both the
win-rate and the failure criteria. Taxonomy across all 400 matches: 395
`rules-win`, 5 `automation-concession`, and zero
`repeated-state`/`unsupported-prompt`/`illegal-command`/`max-actions`
terminations.

Because the screen CI lower bound (−0.0925) is below 0, the declared
selection rule keeps the incumbent. No confirm panel was run on the fresh
namespace — an inconclusive screen is not extended or retried. `promote
--dry-run` on the report recomputes the full schedule/summary/CI and then
refuses with `Cannot promote report with verdict reject`, and `promotions/current.json`
was left untouched (still the bootstrap placeholder).

Correction (2026-12-23): the first version of this document mis-typed the
per-mirror W/L rows for `amber-amethyst-aggressive` (48 / 52) and
`emerald-amethyst-ink` (47 / 53); the official screen report records
50 / 50 and 45 / 55, and it attributes all five concessions to the
candidate's seat. The deltas, totals, mean, CI, and disposition are
unchanged — all four per-cell deltas reproduce exactly from the report's
match records under the pipeline's block scoring (mean of leg scores minus
0.5, hard-failure legs scoring −1).

## Reproducibility

Eight screen matches were replayed through `bot-lab replay` (both seats of
each mirror on block 0, both concession matches, and two late blocks); every
one returned `replay verified` with identical canonical match records,
including the exact `finalStateHash` of the concession games. Raw artifacts:
`/tmp/tcg-bot-lab/lorcana` (regenerated per match) and the reports under
`/private/tmp/tcg-botlab-round/reports/` (`screen-report.json`,
`screen-attribution.json`, `probe-report.json`), outside the repository.

## Validation

- `bot-lab doctor --game lorcana`: ok (4 core decks, default
  `deck-aware-lore-race`).
- Official CLI `evaluate` and the parallel driver produced byte-identical
  reports on the probe manifest (canonical JSON diff empty).
- `bot-lab replay`: 8/8 screen matches verified.
- `bot-lab promote --dry-run` on the screen report: refused as designed.
- bot-lab package: `pnpm run check-types` pass (21 files, 0 findings);
  `pnpm test` 2 test files pass (`evaluate.test.ts`, `revisions.test.ts`,
  20 tests, 19 passed / 1 failed) — the 7 failing files are the cyberpunk,
  gundam, and alpha-clash adapter tests failing on unresolved cross-package
  dependencies of this isolated worktree (`Cannot find package 'mutative'`
  and peers); re-running the suite on the stashed unmodified tree produced
  the identical 7-file/1-test failure set, proving it pre-existing and
  unrelated to this round.
- lorcana-engine: focused automation suite `bun test src/automation`
  179 pass / 0 fail (7 files); `tsc --noEmit` exits 0. The
  `bun run check-types` wrapper itself fails inside its `i18n:compile`
  pre-step (paraglide plugin binary unresolved in this worktree) before
  tsc runs — the same gap exists in the main checkout and involves no
  round change.
- No code change was needed for this outcome; `strategy-registry.test.ts`
  still pins the default to `deck-aware-lore-race` and passes unchanged.

## Limits and remaining work

1. This round could only test one candidate: the registry holds no other
   oracle production strategy, and no config surface exists to vary search
   budgets or scoring weights. Widening the search space requires new
   registered strategies (engine work, out of scope for a promotion round).
2. The public strategies (`board-control-lore-race`,
   `aggressive-board-control-lore-race`, `best-deck-aware-lore-race`) have
   never been compared to the incumbent under equal information. A future
   round could pair them against a public baseline to decide whether an
   oracle policy is even necessary, or the registry could grow public-tier
   oracle variants.
3. The concession fallback fires on both sides in long amber mirrors
   (5/400 games here); reducing those deadlocks is an engine automation
   improvement, not a strategy promotion.
4. The screen (200 blocks) is below the 1,000-block target reserved for the
   confirm phase. Had it passed, a fresh-namespace confirm would have been
   required before any promotion; it did not, so the incumbent's bootstrap
   record also remains statistically unevaluated. The next round should
   screen the incumbent itself against a fresh baseline namespace to give
   the production default its own measured record.
