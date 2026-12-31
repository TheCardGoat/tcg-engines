# Cyberpunk bot-lab promotion round — 21 December 2026

Production bot review through the bot-lab pipeline (`train` -> paired
`evaluate` -> `promote`). Outcome: **no promotion, nothing deployed**. The
incumbent `tactical` keeps its seat: the only candidate that reached a
screen (the self-play-trained greedy candidate `greedy-trained-eae28cd6`,
arm G1) screened slightly below the incumbent with a confidence interval
spanning zero, and the three remaining planned training arms never
produced output because the session running the round was cut off
mid-round.

This document was written on 2026-12-23 from the round's local artifacts
after that interruption; every number below is taken from those artifacts,
not recomputed. The declared protocol is
`/private/tmp/tcg-botlab-round/PLAN-CYBERPUNK.md` (outside the repository),
written before any measured strength game. The same date's OpenSpiel
training campaign is documented separately in
[cyberpunk-ai-strategy-round-2026-12-21.md](cyberpunk-ai-strategy-round-2026-12-21.md);
nothing from either round is deployed.

## Search space

The bot-lab surface for Cyberpunk trains `GreedyWeights` (six bounded
scalars plus priority permutations over three maps) via seat-balanced hill
climbing and promotes a reconstructed greedy candidate; the incumbent is
the registered `tactical` bounded search (promotion-record config
`branchLimit` 12 / `maxDepth` 3 / `maxNodes` 48). The round's original
hypothesis — a larger tactical search budget — is not expressible as a
candidate: an unregistered candidate must carry `changes.greedyWeights`,
and a stronger tactical variant would need a new engine registry entry
(engine code change, out of promotion-round scope). The declared grid
therefore trained greedy weights against three opponents:

| Arm | Training opponent | Declared grid (iterations x matches/eval) | Seed |
| --- | --- | --- | --- |
| T1 | `tactical` | 80 x 16 | `cyberpunk-self-improve-t1` |
| T2 | `tactical` | 40 x 32 | `cyberpunk-self-improve-t2` |
| E1 | production default (`expert-oracle`) | 24 x 8 | `cyberpunk-self-improve-e1` |
| G1 | `greedy` (self-play curriculum) | 80 x 16 | `cyberpunk-self-improve-g1` |

G1 existed because probes recorded in the plan before training measured
default greedy at 0/8 wins vs `tactical` and 0/2 vs `expert-oracle`; since
the climb accepts only strict improvements, a self-play curriculum gives
the search a live gradient. A fifth arm, `greedy-default` (untrained
default weights, no training), was screened once as the control. E1 was
deliberately reduced from the naive 80 x 16 to 24 x 8 because the plan
measured `expert-oracle` seats at ~9.7 s/match; the reduction was declared
before running.

Gate spec (declared before results): screen every arm on the 27-pair
promotion suite (18 authored deck mirrors + 9 cross pairs) with 54 paired
blocks in a single pass, confidence 0.95, `minimumMeanImprovement` 0,
`maximumCellRegression` 0.05, parent `tactical`. Selection rule: the
candidate with the highest mean paired improvement whose screen 95% CI
lower bound is above 0 and with zero hard failures goes to a 1,026-block
confirm on the fresh `cyberpunk-botlab-confirm-2026-12-21` namespace; if
none qualifies, the incumbent stands and the round ends. Engine revision
`fnv1a32:d2445cee`, card catalog `fnv1a32:098bed7f`, adapter version 5,
automation revision `cyberpunk-automation-v16`.

## Decision-cost measurements (host curve)

Measured on the shared development host, sequential, seed namespace
`cyberpunk-latency-2026-12-21`, subject decisions timed per move
(`latency/tactical.json`, `latency/greedy-default.json`,
`latency/expert-oracle.json`):

| Subject | Matches | Decisions | Median | Mean | p95 | p99 | Max |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tactical` (incumbent) | 72 | 3,652 | 10.30 ms | 23.12 ms | 77.81 ms | 134.24 ms | 450.74 ms |
| `greedy` (default weights) | 72 | 3,816 | 0.010 ms | 0.017 ms | 0.052 ms | 0.089 ms | 1.97 ms |
| `expert-oracle` (production bot default) | 36 | 1,790 | 279.41 ms | 330.61 ms | 927.20 ms | 1,396.06 ms | 1,796.93 ms |

Deviation worth recording: `expert-oracle` was sampled on 36 matches (one
per mirror), half the two-per-mirror protocol used for `tactical` and
`greedy`, so its percentiles carry half the sample. A greedy-weights
candidate is a fixed-priority heuristic, so its per-move cost does not
depend on the trained weights; the declared latency gate (candidate p99
at or below twice the incumbent's 134.24 ms, and far below the 13,000 ms
command budget) is trivially satisfiable by any greedy candidate. All
three subjects sit orders of magnitude below the command budget. The
`expert-oracle` row is for scale only — see Disposition.

## Screen result (development seeds, 54 paired blocks, 144 matches per arm)

Only two arms reached a screen. Both used the same paired schedule
(schedule hash `fnv1a32:4af25bf9`, seed namespace
`cyberpunk-botlab-screen-dev-2026-12-21`) and both ran clean: 144
`rules-win` terminations each, zero hard failures of any other class.

| Arm | Candidate | W/L | Mean paired improvement | 95% CI | Hard failures | Verdict |
| --- | --- | ---: | ---: | --- | ---: | --- |
| G1 | `greedy-trained-eae28cd6` | 69 / 75 | −0.0231 | [−0.1111, +0.0694] | 0 | reject |
| control | `greedy-default` | 52 / 92 | −0.1481 | [−0.2315, −0.0648] | 0 | reject |

(Reports: `reports/cp-screen-G1-report.json`,
`reports/cp-screen-control-report.json`.)

Reading: training did move the candidate far above the untrained control
(−0.0231 vs −0.1481 mean paired improvement), but it did not reach the
incumbent. G1's interval spans zero, so the screen cannot distinguish it
from `tactical` at this size — and it is not a pass either: the pipeline
rejected it on per-cell regressions, 11 cells beyond the 0.05 gate (worst
−0.50 on the `authored-cyberpsychosis-deadman-burst-insurance` and
`authored-ryb-low-cost-tempo` mirrors). The control was rejected on both
criteria (18 flagged cells, worst −0.50). Under the declared selection
rule no candidate qualifies: the round ends with the incumbent standing.
No confirm panel was run, the confirm namespace remains reserved and
unused, and no `promote` call (dry-run or real) was ever made;
`automation/promotions/current.json` is untouched (it still records
`tactical` over `default`, 207 blocks / 552 matches, mean +0.2923, 95% CI
[+0.2560, +0.3273], from an older engine revision `fnv1a32:9e363467`).

G1's training provenance is the surviving manifest
(`manifests/cp-G1.json`): seat-balanced hill climb, corpus
`cyberpunk-real-single-v1`, seed `cyberpunk-self-improve-g1`, 80 declared
iterations, `trainingBaselineWinRate` 0.5, `trainingBestWinRate` 0.96875.
That best rate is a self-play training-sample figure (one 32-game
seat-balanced evaluation against the greedy opponent, 31/32), not a
held-out score, and it says nothing about performance against `tactical`
— the screen is the only measured evidence on that question. The
training console log is empty (output lost), so the manifest is the only
surviving training record.

## What was not run

- **T1, T2, E1 — training never produced output.** The three training
  processes were launched around 00:12 local (`tmp/cp-train-T1.log`,
  `cp-train-T2.log`, `cp-train-E1.log`, all zero bytes); the session was
  cut off around 00:17 (the last artifact writes are the two screen
  reports), well inside the declared ~48 min (T1/T2) and ~1.2 h (E1)
  training estimates. No trained manifests (`cp-T1/T2/E1.json`), screen
  manifests, or reports exist — only the pre-declared plan manifests
  (`cp-T1-plan.json`, `cp-T2-plan.json`, `cp-E1-plan.json`). Their
  reserved seeds were never consumed. No results are claimed for them.
- **Confirm phase** — never reached (nothing qualified).
- **Promotion and deployment** — never attempted.
- **Confirm-time latency re-sample** on
  `cyberpunk-latency-confirm-2026-12-21` — never reached.

## Disposition

The incumbent `tactical` stands; nothing was promoted and nothing was
deployed. The production default `expert-oracle` is unchanged and is a
deliberate product choice, not a promotion candidate: the engine registry
keeps it separate from the promotion record by design —

> Bot games explicitly permit hidden information. Keep this choice
> separate from `currentPromotion`, which records the older
> public-information lab audit.

(`packages/engine/src/automation/strategy-registry.ts`,
`DEFAULT_AUTOMATED_ACTION_STRATEGY_ID`). Its cost was measured above for
scale only; this round's equal-information promotion gate never paired
anything against it, and nothing here argues for changing the default.

## Artifacts

Raw artifacts live outside the repository under
`/private/tmp/tcg-botlab-round/`: the declared plan
(`PLAN-CYBERPUNK.md`), candidate and screen manifests (`manifests/cp-*.json`),
the two screen reports (`reports/cp-screen-G1-report.json`,
`reports/cp-screen-control-report.json`), the latency JSONs
(`latency/*.json`), and the run logs (`tmp/cp-*.log`). Bulk per-match
records stay inside the report files and are not reproduced here.

## Validation

Documentation only; no code changed, no services started. The diff, links,
and every cited number were reviewed against the artifacts: screen means,
intervals, W/L, termination counts, cell regressions and verdicts from the
two screen reports; latency statistics from the three latency JSONs;
training provenance from `cp-G1.json`; grid and gate declarations from
`PLAN-CYBERPUNK.md`; the registry quote from the engine source in this
tree.

## What this does and does not show

- Shown: a greedy-weights hill climb with a self-play curriculum lands
  close to (point estimate slightly below) the `tactical` incumbent on
  development seeds, decisively above the untrained control, and rejected
  by the per-cell regression gate; and the per-decision cost ordering
  `greedy` << `tactical` << `expert-oracle` on this host.
- Not shown: parity or superiority of G1 — the 54-block screen has no
  power to establish it (interval spans zero) and the candidate failed
  the cell gate outright; any fresh-seed confirmation; any result at all
  for T1, T2, or E1; anything about the production default beyond its
  measured per-move cost. The 0.96875 training number is an in-training
  self-play sample, not a strength claim.
- Remaining work: rerun T1/T2/E1 to completion if the grid is still
  worth the compute; a future qualifying candidate would need the
  reserved 1,026-block confirm and the latency re-sample before any
  promotion. A later review of the OpenSpiel round's tooling is addressed
  by open PR #4963, which trains the opening choice at the mulligan
  temperature the bridge samples with.
