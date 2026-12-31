# Cyberpunk AI strategy round — 2026-12-21

Round `c680be0a5bea4b1ca8e4afb8568f4e80`, run with the `ai-strategy-improve`
skill from `main` `a1ebbb72a1`. One bounded OpenSpiel training round from the
canonical champion, with a single fresh holdout and pre-declared secondary
panels. **Nothing here is deployed**: the hosted bot path still only runs
engine heuristics, and the runtime cannot execute a learned policy.

Receipts (panel reports, seeds, plan, promotion and Step-0 verification) live
in the git-ignored archive
`tools/openspiel/python/runs/strategy-round-c680be0a5bea4b1ca8e4afb8568f4e80/`.
This document and `test_champion_fixture.py` are the committed record.

## Headline

The policy trained in this round is the first learned Cyberpunk policy whose
measured score against a shipped-expert-family heuristic has a 95% interval
entirely above 50%:

| Match-up (candidate = iteration 60, `bfbb0e28…`) | Games | Score | 95% interval |
| --- | ---: | ---: | --- |
| Candidate vs `oracle-fast` | 3,600 | **56.25%** | 53.05–59.45% |
| Previous champion vs `oracle-fast` | 3,600 | 48.53% | 45.33–51.73% |
| Candidate vs greedy | 3,600 | **83.11%** | 79.91–86.31% |
| Previous champion vs greedy | 3,600 | 76.97% | 73.77–80.17% |
| Candidate vs previous champion (holdout) | 14,400 | **58.22%** | 56.62–59.82% |

`oracle-fast` is the bridge's budgeted variant of the shipped expert, not the
production default (`expert-oracle`). No trained policy has been measured
against `expert-oracle` itself; until it is, this is evidence of progress,
not evidence that the trained policy should replace the shipped bot.

## Setup

- **Starting point.** The actual canonical champion was frozen first:
  `enriched-mlp-v2.npz`, file `680d5111…`, policy `db10dbc3…` (round
  `07f29a4d…`, iteration 16). The reference's older hashes (`e7b3407f…`) are
  two gated promotions stale — always re-hash the file.
- **Step 0.** The previously verified broad round-13 checkpoint had no direct
  evidence against this newer incumbent, so its promotion was blocked and a
  secondary S3 panel was pre-declared instead (`step0-verification.json`).
- **Tooling** (`campaign.py`, `evaluation.py`, `eval_ladder.py`): the learner
  now loads, saves and generates with each checkpoint's calibrated mulligan
  temperature (closing the documented "training resume requires separate
  validation" gap), and evaluation gained an execution-only
  `execution_temperature_multiplier`. Focused tests cover both; no measured
  game had been played when the source fingerprint was taken.
- **Pilot.** Two generations × 24 games; the declared movement gate passed
  (mean total variation 0.0236 and 0.0055).
- **Campaign.** 60 updates × 500 games (60% self-play, 20% greedy, 10% frozen
  champion league), learning rate 0.03, KL cap 0.01, seed `724970377`.
  All 60 updates were accepted (ordinary mean total variation 0.012–0.034).
  Checkpoints were evaluated every 4 updates on a fixed 1,800-game panel
  against the frozen champion; the pre-declared selection rule picked
  iteration 60 (file `b356f6d0…`).

## Pre-declared panels

All intervals are two-sided 95% paired Hoeffding bounds on seed-pair means;
every panel had zero invalid games.

| Panel | What | Games | Score | 95% interval | Gate |
| --- | --- | ---: | ---: | --- | --- |
| Primary holdout | Candidate vs frozen champion, once only, reserved seed namespace, all nine ordered deck pairs with same-seed seat swaps | 14,400 | 58.22% | 56.62–59.82% | **pass** |
| S3 | Round-13 checkpoint (`90dc198e…`) vs the same frozen champion | 14,400 | 54.28% | 52.68–55.88% | **pass** |
| S1 | Each of candidate and champion vs `greedy` and vs `oracle-fast` | 3,600 each | see headline | | informational |
| S2 | Execution temperature ×0.5 vs the frozen champion at ×1.0 | 7,200 each | champion 52.61%, candidate 52.03% | 50.35–54.87%, 49.76–54.29% | champion: established (barely); candidate: not established |

Seed namespaces (training, selection, holdout, pilot, probes) are disjoint and
recorded in `round-plan.json`. The total game cap for all phases was 364,400.

**Timing truth.** S3 and the both-pass disposition were declared after the
64-game probe and the completed pilot, and before the main campaign's first
training game; no campaign, selection, holdout or panel game had run.

**Conditions.** Shared development machine; one-minute load average ranged
from about 7 to 50 during the phases (recorded per phase in `phase-log.txt`).
Game counts, not wall-clock, were the budget.

## Disposition

Pre-declared rule: both the primary holdout and S3 pass → promote round 13;
only one passes → promote that one. Both passed, so round 13
(`iter-000030.npz`, file `90dc198e…`, policy `52302f35…`, mulligan temperature
310.2264) replaced the canonical `runs/champions/enriched-mlp-v2.npz`
locally, with the previous champion archived beside the receipts
(`promotion.json`). The trained candidate is archived there as the next
round's most promising initializer: it beat the same frozen champion by more
than round 13 did, but the two were never played against each other, so the
pre-declared rule was followed as written.

`test_champion_fixture.py` pins the promoted champion's identity hashes,
dimensions and temperatures and a set of seeded fixture decisions; it skips
when the local artifact is absent.

## What this does and does not show

- Shown: self-play training from the canonical champion produced a policy
  that beats it 58% head-to-head on held-out seeds, beats greedy more often
  than it did, and crosses 50% against `oracle-fast`.
- Not shown: any advantage over the production `expert-oracle`; any
  behaviour under the hosted bot loop (decision latency, determinism, and
  play under the hosted information policy — the panel reports do not record
  one).
- Not shipped: the engine has no learned-policy inference, so no `.npz` can
  reach players.

## Follow-up (2026-12-22)

Review of the tooling change found that the learner's half of the resume gap
was still open: the bridge sampled the opening choice from logits divided by
`mulligan_temperature`, while the learner's probabilities, REINFORCE gradients
and update KL used T=1 there. That is fixed — the policies derive each
decision's temperature from its legal set, and parity with the bridge's
sampler is pinned by `tests/fixtures/mulligan-temperature-fixture.json` and
`test_policy_temperature.py`. **This round is unaffected**: the campaign's
initializer (`680d5111…`) carries no mulligan temperature, so sampler and
learner both ran the opening at T=1, and the selected candidate's opening
rows did not move. A round that warm-starts from round 13 (`90dc198e…`,
T≈310) or from any calibrated candidate needs the fix.

## Follow-up (2026-12-23): measured against the production default

Next step 2 is done, and this supersedes two statements above as of this
date: a trained policy *has* now been measured against `expert-oracle`
("Not shown"), and the engine *does* now carry learned-policy inference
("Not shipped" — added in #4968, see
[cyberpunk-learned-policy-inference.md](cyberpunk-learned-policy-inference.md);
no checkpoint is mounted in the hosted bot path, so no `.npz` reaches players).

| Match-up (candidate = iteration 60, `bfbb0e28…`) | Games | W/L | Score | 95% interval |
| --- | ---: | ---: | ---: | --- |
| Candidate vs `expert-oracle` (production default) | 1,080 | 481 / 599 | 44.54% | 38.69–50.38% |

**Reading.** The interval contains 50%, so 1,080 games cannot separate the
candidate from an even match at 95%, and the point estimate sits 5.5 points
below it. The same policy measured 56.25% [53.05, 59.45] against `oracle-fast`;
against the production default itself it has not been shown to be ahead.
Nothing here argues for replacing the shipped bot, and nothing here is a
promotion input.

**Protocol** — the round's own `evaluation.make_panel` / `evaluate_panel`,
unchanged:

- **Opponent and decision budget.** The bridge's `oracle` seat resolves to
  `expertOracleStrategy` — the same object the engine registry serves as
  `expert-oracle`, the `DEFAULT_AUTOMATED_ACTION_STRATEGY_ID` — at its default
  budget: beam width 5, depth limit 12, 4 reply lines, 768 nodes (planning
  limited to 70% of them).
- **Candidate execution.** Sampled at ×1.0: ordinary-action temperature
  151.34, mulligan temperature 1, action encoding v2, 260 observations, 146
  hidden units. Checkpoint `b356f6d0…` (file), policy `bfbb0e28…`, weights
  `d720cd4f…`.
- **Seed schedule.** Panel `acc85c01…` of `cyberpunk-paired-evaluation-v1`,
  purpose `selection`, namespace
  `cyberpunk-paired-evaluation-v1/selection/expert-oracle-eval-2026-12-23`:
  the nine ordered pairs of the three tournament lists, 120 games each, every
  seed played twice with the policies swapping seats while the decks stay in
  place — 540 seed pairs, `max_steps` 500. Interval: two-sided 95% Hoeffding
  bound on seed-pair means.
- **Validity.** 1,080 of 1,080 valid, every termination natural, zero forced
  concessions, no game near the step cap (per game: median 96 steps, p95 135,
  longest 171). No seat effect: 240 wins of 540 games in seat 0, 241 of 540
  in seat 1. Seed pairs: both won 91, split 299, both lost 150.

Per deck pair (seat 0's deck vs seat 1's; the candidate plays each side once
per seed). Descriptive only — 120 games per cell, no interval computed:

| Deck pair | W/L | Score |
| --- | ---: | ---: |
| smasher-tempo vs smasher-tempo | 78 / 42 | 65.0% |
| smasher-tempo vs towerfall-control | 51 / 69 | 42.5% |
| smasher-tempo vs smasher-steel-dragon | 63 / 57 | 52.5% |
| towerfall-control vs smasher-tempo | 48 / 72 | 40.0% |
| towerfall-control vs towerfall-control | 30 / 90 | 25.0% |
| towerfall-control vs smasher-steel-dragon | 46 / 74 | 38.3% |
| smasher-steel-dragon vs smasher-tempo | 60 / 60 | 50.0% |
| smasher-steel-dragon vs towerfall-control | 47 / 73 | 39.2% |
| smasher-steel-dragon vs smasher-steel-dragon | 58 / 62 | 48.3% |

**Source.** Bridge `cyberpunk-bridge@1/rules-2026-11-10` (action space 65,536),
source fingerprint `88c41c63…` over 732 files at `b0bd8c1336` — the #4963
branch tip before its rebase. Against merged `main` (`ec243cfe40`) the rules,
search and opponent sources are unchanged, and #4968 has since moved the
action-id, observation and temperature modules into the engine, a move
verified bit-identical over 590 bulk games when it was made (see the
learned-policy document). The panel was then re-played on merged `main`
(`ec243cfe40`) with its legs spread over 18 bridge processes: all 540 seed
pairs identical in scores, steps and termination reasons (second receipt
`full-1080-workers18/receipt.json` in the same archive).

**Cost, for scale only.** 14,232.6 s wall on the shared development host,
13.2 s per game, oracle decisions dominating — the ordering of the latency
table in [the bot-lab round](cyberpunk-bot-lab-round-2026-12-21.md). Game
count, not wall-clock, was the budget. An 18-game probe on the same namespace
sized the panel (6/18; 13.9 s per game).

**Artifact.** The receipt in the git-ignored archive
`tools/openspiel/python/runs/expert-oracle-eval-2026-12-23/full-1080/`
(`receipt.json`, sha256 `0f636c58…`) carries the engine identity, the
checkpoint hashes, the panel, all 540 seed-pair records and the source file
list. This section is the committed record; every number above was copied
from that receipt.

**What this does and does not show.** Shown: at this size the archived
candidate is not measurably better than the production default, and its three
lowest cells all involve towerfall-control (descriptive, 120 games each). Not
shown: that it is *worse* (the interval reaches 50%), any behaviour under the
hosted bot loop, or any result for another checkpoint. Establishing parity
would take a larger panel than this ±5.8-point one; establishing superiority
would take a stronger candidate.

### The same day, engine against engine

One alternative to the default already sits in the engine:
`choombattlerTunedOracleStrategy` (bridge seat `oracle-choombattler`), which
differs from `expertOracleStrategy` only in its board evaluation weights, not
in its search budget. The engine marks it "opt-in/testOnly until it passes the
paired bot-lab gate". The same panel contract as above settled it:

| Match-up | Games | W/L | Score | 95% interval |
| --- | ---: | ---: | ---: | --- |
| Choombattler-weighted oracle vs `expert-oracle` | 1,080 | 463 / 617 | 42.87% | 37.03–48.71% |

**Reading.** The whole interval lies below 50%, so at equal cost the shipped
weights are the better of the two. The variant lost in eight of the nine
deck-pair cells; the exception is smasher-steel-dragon vs smasher-tempo
(67 / 53). No seat effect: 241 wins of 540 in seat 0, 222 of 540 in seat 1.
All 1,080 games ended naturally with no forced concession and none near the
step cap (median 91 steps, p95 125, longest 186). Seed pairs: both won 51,
split 361, both lost 128. Nothing here changes a default; it records that this
variant should not replace it.

**Protocol.** Panel `e705c67c…` of the same panel version, namespace
`cyberpunk-paired-evaluation-v1/selection/choombattler-tuned-vs-default-2026-12-23`:
the nine ordered deck pairs, 120 games each, every seed played twice with the
strategies swapping seats, `max_steps` 500, two-sided 95% Hoeffding bound on
seed-pair means. Played on 18 bridge processes (#4977) in 3,292.3 s. Source
fingerprint `025fd4ad…` over 736 files at `f6f2aa55e` (`main` `ec243cfe40`
plus #4977's evaluation change; the engine sources are those of `main`).
Bridge `cyberpunk-bridge@1/rules-2026-11-10`.

**Artifact.** `runs/strategy-vs-default-2026-12-23/choombattler-tuned-vs-default/receipt.json`
in the same archive (sha256 `8045b033…`); every number above was recomputed
from it.

**What this does and does not show.** Shown: at this budget, on these decks,
the default's weights beat the Choombattler-informed ones. Not shown: that the
informed weights are worse under a different budget (the engine's fast and
deep variants combine them with other budgets and were not measured), or
anything about the hosted bot loop.

### The same evening, through bot-lab

Next step 1 is the sanctioned path to players: export the checkpoint and
evaluate the chooser through `@tcg/bot-lab`. That path exists now (see
[cyberpunk-learned-policy-inference.md](cyberpunk-learned-policy-inference.md)),
and the same candidate has been measured with it against `expert-oracle`. It
is a different measurement from the panels above. The harness is the one the
hosted bot uses; the baseline plays each deck with that deck's authored plan
while the learned seat has none, as in training; and the pool is bot-lab's
eighteen decks, not three tournament lists.

| Match-up | Games | W/L | Score | 95% interval |
| --- | ---: | ---: | ---: | ---: |
| Candidate vs `expert-oracle`, bot-lab pool | 864 | 215 / 649 | 24.88% | 21.68–28.16% |
| — cells among the three tournament decks | 144 | 64 / 80 | 44.44% | not computed |
| — cells among the fifteen authored archetypes | 720 | 151 / 569 | 20.97% | not computed |

**Reading.** By the rule written down before any game was played, the whole
interval lies below 50%: worse. The split by deck family explains the
distance to the 44.54% above. On the decks it trained on the policy scores
44.4% here, against 44.5% on the bridge: two harnesses agreeing. On the
fifteen authored archetypes it never saw it scores 21.0%, and loses one
mirror (cyberpsychosis-deadman-burst-insurance) 0 / 24. It is ahead in three
cells only: the smasher-tempo mirror (15 / 9), the smasher-steel-dragon
mirror (13 / 11) and smasher-steel-dragon against towerfall-control
(13 / 11). No seat effect: 25.00% of 432 in seat 1, 24.77% of 432 in seat 2.
All 864 games ended on a rules win, with no hard failure and no automation
concession, so the learned seat produced a legal command at every decision.
Games ran 93 actions at the median, 136 at p95 and 169 at most.

**Protocol.** `bot-lab evaluate --cross-policy` on twelve processes, each one
paired round of the twenty-seven deck pairs (eighteen mirrors and nine
adjacent cross pairs: 72 matches, 27 blocks), on disjoint seed namespaces
`cyberpunk-botlab-learned-vs-expert-oracle-2026-12-23/shard-01` to
`shard-12`: 864 matches in 324 blocks, 20 min 21 s wall. Shard scores ran
from 19.4% to 30.6%. Every report is forced to `inconclusive` ("diagnostic
only; this report is not a promotion input"). Interval: bot-core's paired
bootstrap over the 324 block deltas; a Wilson interval over the 864 games
gives 22.12–27.87%. The deck-family split is descriptive, 24 matches per
cell. Baseline `expert-oracle` at its registered settings, bound to each
deck's authored plan. Candidate `learned-b356f6d0`: weights `d720cd4f…`, the
value the panels above record, executed at ×1.0, information policy public.
Engine revision `fnv1a32:d2445cee`, catalog `fnv1a32:098bed7f`, adapter 5;
source `ec243cfe40` plus the lab wiring.

**Artifact.** `runs/botlab-learned-vs-expert-oracle-2026-12-23/receipt.json`
in the same archive (sha256 `bb6fb8e0…`): the plan as declared before the
run, all 864 match records and the twelve report hashes. Every number above
was recomputed from it.

**What this does and does not show.** Shown: through the hosted harness, on
this pool, the candidate is far below the production default, and its
weakness is concentrated in decks it was not trained on. Not shown: decision
latency (the evaluation reports do not record it), behaviour under the
hosted bot loop's time limits and concurrency, or any other checkpoint. The
agreement on the tournament decks supports the wiring being faithful; it
does not prove it.

## Next steps

1. Wire learned-policy inference into the Cyberpunk engine as an opt-in
   strategy (observation/action encoding parity tests against the Python
   bridge, lazy weight loading, latency budget), then evaluate it through
   `@tcg/bot-lab` against the promoted strategy — the only path to players.
   *(2026-12-23: inference is in the engine, #4968; the lab wiring and the
   first bot-lab evaluation landed the same evening — see above. Nothing is
   mounted in production; weights delivery is still an open decision.)*
2. Measure a trained policy against `expert-oracle` directly. *(Done
   2026-12-23: 44.54%, interval spanning 50% — see the follow-up above.)*
3. Start the next round from the archived candidate (`b356f6d0…`) with a
   direct candidate-vs-round-13 panel.
