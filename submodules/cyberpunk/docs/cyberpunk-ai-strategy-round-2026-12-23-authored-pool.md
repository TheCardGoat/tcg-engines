# Cyberpunk AI strategy round — 2026-12-23, authored deck pool

Round `418685a0c6414ff3a626f3d5cc58c13a`, run with the `ai-strategy-improve`
skill. One bounded OpenSpiel training round whose training, development and
holdout panels cover the eighteen bot-lab decks, warm-started from the
2026-12-21 candidate, with a single fresh holdout and a pre-declared
initializer control. **Nothing is promoted or deployed**: promotion was not
authorized, so the canonical champion is unchanged.

Receipts (plan, campaign verification, holdout reports, probes) live in the
git-ignored archive
`tools/openspiel/python/runs/strategy-round-418685a0c6414ff3a626f3d5cc58c13a/`.
This document is the committed record.

## Headline

Trained with the fifteen authored archetypes in its pool, the lineage moved
from behind the canonical champion on those decks to well ahead of it, and
from losing three games in four against the production default to a
statistical draw with it. The first opponent is the frozen canonical champion
(round 13, policy `52302f35…`).

| Match-up, all 171 deck pairings of the eighteen-deck pool | Games | Score | 95% interval |
| --- | ---: | ---: | --- |
| Candidate (iteration 96, `b85881ff…`) vs champion — holdout | 14,364 | **75.28%** | 73.68–76.88% |
| Its untrained initializer (`bfbb0e28…`) vs champion — same panel | 14,364 | 45.80% | 44.19–47.40% |
| Matched difference over 7,182 seed pairs | | **+29.48 points** | +26.28 to +32.69 |

Every game was natural (no step-cap games, no forced concessions). Through
bot-lab the same candidate scored **49.07% against `expert-oracle`** over
1,728 matches (95% interval 46.49–51.31%): not separated from even, where its
predecessor scored 24.88%.

## Why this round

- **Measured cause.** Through bot-lab on 2026-12-23 the 2026-12-21 candidate
  scored 24.88% against `expert-oracle`: 44.4% on the three decks it trained
  on and 21.0% on the fifteen archetypes it had never seen.
- **Development evidence.** A 684-game sweep of all 171 pairings (all natural)
  put that candidate at 70.6% against greedy with the tournament decks and
  49.7% with the authored ones (34–72% per deck). On the widened development
  panel it started at 45.2% against the same champion it had beaten 58.22% on
  three decks.

## Setup

- **Frozen inputs.** Champion: the canonical `enriched-mlp-v2.npz`, file
  `90dc198e…`, policy `52302f35…`, mulligan temperature 310.2264. Initializer:
  the archived 2026-12-21 candidate, file `b356f6d0…`, policy `bfbb0e28…`,
  mulligan temperature 1.0, also the frozen league opponent.
- **No calibration.** Development probes (64 tournament and 256 pool games,
  all natural) sampled non-argmax actions as often as expected (0.148 against
  0.151; 0.323 against 0.321), so the tempered initializer stayed unchanged.
- **Tooling** (committed before any measured game): the bridge names the
  eighteen decks by id; `deck_pools.py` defines the pools and a balanced
  per-chunk deal; `campaign.py`, `eval_ladder.py` and the skill's probe take a
  deck pool; campaign panels can spread over several bridges. 140 Python and
  77 bridge tests pass.
- **Pilot.** Two generations × 24 games; the declared movement gate passed
  (ordinary mean total variation 0.0099 and 0.0195).
- **Campaign.** 100 updates × 1,000 games (60% self-play, 20% greedy, 10%
  frozen initializer league per seat), learning rate 0.03, KL cap 0.01, seed
  `556289303`. All 100 updates were accepted (ordinary mean total variation
  0.0104–0.0440). Every 4 updates the checkpoint played a fixed 5,472-game
  panel against the frozen champion (16 seeds per pairing, ±2.6 points at
  95%); the pre-declared rule picked iteration 96 at 74.80% (71.25–78.35% at
  the Bonferroni confidence 0.998). Against greedy the score rose from 56.4%
  (initializer) to 79.7%. Wall time 77.3 minutes on an idle 18-core host:
  812 s generating, 132 s learning, 3,512 s evaluating.
- **Found by review after the merge.** The greedy games all had the learner in
  seat 0, so it met greedy mostly with the pool's early decks (the first deck
  in 18 of 171 pairs, the last in 1); one game in five was affected. Every
  panel plays both seats over all pairs, so no measurement in this record
  moved. The campaign now splits the greedy games by seat.

## Pre-declared panels

Intervals are two-sided 95% paired Hoeffding bounds on seed-pair means.

| Panel | Games | Score | 95% interval | Gate |
| --- | ---: | ---: | --- | --- |
| Primary holdout: candidate vs frozen champion, once, reserved namespace | 14,364 | 75.28% | 73.68–76.88% | **pass** |
| Initializer control: initializer vs the same champion, same panel | 14,364 | 45.80% | 44.19–47.40% | report only |

- **By seat.** Candidate 78.33% as first player, 72.22% as second (control
  50.85% and 40.74%): first-player advantage is common to both arms.
- **By deck family.** Candidate 66.37% on the three tournament decks (4,788
  games) and 77.06% on the fifteen authored ones (23,940 games); lowest deck
  63.1%, highest 82.7%.
- **Behaviour.** On 4,096 sampled states the candidate differs from its
  initializer with mean total variation 0.236 and changes 1,039 top actions.
  It is sharper (ordinary normalized entropy 0.385 → 0.255) and still explores
  (non-argmax sampled 0.197 against 0.192 expected).
- **Budget.** 475,798 bridge games against a cap of 500,000: 100,048 training,
  345,762 selection and evaluation (cap 360,000), 28,728 final, 1,260 probes
  and sweep. The plan's two "planned" counts were estimates with slips in
  opposite directions (pilot evaluation 2,052 against 3,762 played; campaign
  evaluation 351,576 against 342,000); the caps were the binding figures and
  held. Found while writing this record.

Seed namespaces (training, selection, holdout, pilot, probes) are disjoint and
recorded in `round-plan.json`. All 25 evaluations and both final reports had
zero invalid games; `campaign-verification.json` records every worker's
uploaded hash (168 worker processes) and one baseline per update.

## Against the production default, through bot-lab

The selected checkpoint was exported with `export_spec.py` and played as an
unregistered strategy through `bot-lab evaluate --cross-policy`: 24 parallel
shards of one paired round (27 deck pairs, 72 matches each), twelve on the
seed bases of the 2026-12-23 measurement and twelve fresh.

| Match-up against `expert-oracle` (the production default) | Matches | Score | 95% interval |
| --- | ---: | ---: | --- |
| Candidate, all 24 shards | 1,728 | **49.07%** | 46.49–51.31% paired bootstrap; 46.72–51.43% Wilson |
| The twelve shards that repeat the 2026-12-23 fixtures | 864 | 48.84% | 45.29–52.24% |
| The twelve fresh shards | 864 | 49.31% | 45.76–52.24% |
| 2026-12-21 candidate, same 864 fixtures (measured 2026-12-23) | 864 | 24.88% | 21.68–28.16% |

- **Reading.** By the rule declared before the first match (lower bound at or
  above 50%: not worse; upper bound below 50%: worse; otherwise not
  separated), the candidate is **not separated from even** with the shipped
  bot. The interval is about ±2.4 points, so a true advantage or deficit of
  that size is not excluded either way.
- **Matched before/after.** On the 864 identical fixtures the earlier
  candidate won 215 games and this one 422 (178 won by both, 37 lost by this
  one, 244 newly won, 405 lost by both): **+23.9 points, 95% interval
  20.2–27.5**.
- **Even across decks.** Tournament decks 49.1% (336 matches), authored
  archetypes 49.1% (1,392). Per deck pair the results still range from 5/48 to
  40/48, so the matchup matters.
- **Games.** 1,725 rules wins and 3 `repeated-state` endings, all three won by
  the candidate because the default's seat repeated. Under the stricter
  convention that counts any hard failure against the candidate, the pooled
  score is 48.73%. Median 98 actions (p95 140, max 180).
- **Not recorded.** Decision latency, and anything about a hosted match:
  `bot-lab` runs the same `runAutoMatch` harness as the hosted worker, but it
  is not the hosted loop.

The first launch of this panel was ended by a host restart before any shard
had written a report; no result was observed, and the identical declaration
was re-run.

## What this does and does not show

- Shown: with the authored archetypes in the training pool, one bounded round
  gained 29.5 matched points against the canonical champion on held-out seeds
  across eighteen decks, 23 points against greedy, and brought the lineage
  from losing three games in four against the production default to a
  statistical draw with it in the lab harness.
- Not shown: that the candidate is better than `expert-oracle`; its decision
  latency; hosted play; human opponents; decks outside the eighteen.
- Not shipped: the engine can run a learned policy, but nothing in production
  can deliver weights to one, and the canonical champion is unchanged.

## Disposition

No promotion: the evidence gate passed, but promotion needs authorization that
this round did not have. Archived under the round directory:
`campaign/checkpoints/candidate.npz` (iteration 96, file `e4b599ae…`, policy
`b85881ff…`) and the gated incumbent `best.npz` (iteration 76, file
`0f0ed74b…`, policy `7e781ecd…`; the gate passed at iterations 8, 16, 28, 44
and 76). Both are candidates for the next round's initializer.
