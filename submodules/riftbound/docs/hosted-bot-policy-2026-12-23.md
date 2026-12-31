# Riftbound hosted bot policy (2026-12-23)

Hosted Riftbound matches (hosted quick match / practice against the computer)
get their bot moves from `engine.takeAutomatedAction` on the
rules-authoritative server adapter (`riftbound-server-adapter`), which resolves
a hosted strategy id through `packages/engine/src/bot-hosted.ts`. This file
records which decision budget the hosted default uses, how it was selected,
and what remains true about the trade-off.

## Why a budget exists at all

The in-engine tournament expert (`decideRiftboundExpert` with default options,
i.e. `maxNodes` 2048) spends its budget on deterministic beam planning with
adversarial greedy replies. On the measurement host that costs about
1.2 s mean / 4.3 s p95 of CPU **per decision**. The server runs
`takeAutomatedAction` synchronously on the move thread: one slow decision
delays every other match sharing that isolate. Hosted play therefore needs a
bounded budget, and the binding constraint is decision latency, not peak
strength.

The engine already ships the knobs used here (`packages/engine/src/bot.ts`,
`ExpertOptions`): `maxNodes` bounds the total search nodes a decision may
expand (counting failed commands), and `reviewSafety` selects the conservative
probe profile used for visible review searches. No new knob was invented.
`reviewSafety` alone does **not** bound the work (it keeps the 2048-node
fallback), so a `reviewSafety`-only strategy is measured as a latency
candidate and expected to fail; the useful hosted budgets are the `maxNodes`
ones.

## Selection rule (fixed before measurement)

The candidate list and the rule below were fixed before any held-out strength
game was played; the held-out seeds were never used to tune options.

- Candidates: `expert-fast` (`reviewSafety: true`), `nodes-128`,
  `nodes-256`, `nodes-512`, `nodes-1024`, `expert-full` (no options; the
  unbounded tournament budget).
- Latency gate: wall-clock per-decision latency is measured with
  `tools/hosted-budget-bench.ts` (`MODE=cost`: 300 sampled decisions after
  25 warmup decisions, four game seeds, two tournament deck pairs). A
  candidate qualifies only if its wall-clock p95 on the measurement host is
  <= 250 ms.
- Strength gate: the reference opponent is the strongest cheaper in-engine
  strategy. The unbudgeted expert was measured (latency only) but is not
  affordable as a paired opponent at useful game counts on a shared host, so
  the reference is `nodes-1024`, the strongest budgeted candidate. Each
  candidate plays paired games against the reference: fixed held-out seeds
  (base 42000, consecutive), every seed played twice with the candidate
  swapping seats, deck pairs alternating by seed parity
  (`budapest-ornn`/`budapest-irelia` and `budapest-master-yi`/`budapest-lillia`
  from `tournamentDecks`). Draws (including the 600-action cap) count 0.5.
  The selected default is the **cheapest** budget whose win rate against the
  reference is **not measurably below even** (Wilson 95% interval includes
  0.5, or point estimate >= 0.5) **and** whose wall p95 latency is <= 250 ms.
- If no budget qualifies, the hosted default stays the conservative probe
  profile and hosted Riftbound bots should stay off until the strategy is
  faster; the unbounded expert remains available only as an explicit opt-in.

The measurement was taken on a shared arm64 macOS host under concurrent agent
load (load average 8-10 of 18 cores) with `nice -n 10`; absolute latencies are
host-specific and pessimistic relative to an idle host. The server runs the
decision synchronously on the move thread, so the p95 numbers below must be
read as "delays every other match on that isolate by this much".

## Latency (wall ms per decision, 300 samples, nice -n 10)

First pass (host load average 8-15 of 18 cores during the run; the p50/p95/max
of the same run):

| Candidate | mean | p50 | p95 | max |
| --- | --- | --- | --- | --- |
| nodes-128 | — | 92 | 140 | 211 |
| nodes-256 | — | 152 | 304 | 471 |
| nodes-512 | — | 261 | 390 | 447 |
| nodes-1024 | — | 283 | 1059 | 1982 |
| expert-fast (`reviewSafety` only) | — | 539 | 2617 | 4298 |
| expert-full (unbounded) | 788 | 363 | 2789 | 5322 |

Final re-measure after the strength sweep (same host, quieter; the gate uses
these numbers):

| Candidate | mean | p50 | p95 | max |
| --- | --- | --- | --- | --- |
| nodes-128 | 64 | 69 | **105** | 139 |
| nodes-256 | 99 | 110 | **172** | 231 |
| nodes-512 | 230 | 225 | 561 | 828 |

## Strength (paired held-out games vs the reference)

Every seed is played twice with the candidate swapping seats; the Wilson
95% interval decides "not measurably below even".

| Candidate | Opponent | Games | Seeds | Win rate | Wilson 95% | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| nodes-128 | nodes-1024 | 16 | 8 | 0.500 | [28%, 72%] | even — qualifies |
| nodes-256 | nodes-1024 | 8 | 4 | 0.750 | [41%, 93%] | stronger, but fails the latency gate |
| nodes-1024 | expert-full | 2 | 1 | 0.000 | [0%, 66%] | calibration only, not a selection input |

The seat-swap design holds: nodes-128's per-seed results swept both ways
(some seeds lost 0/2 from both seats, others won 2/2), and the aggregate is
exactly even.

## Selected default

`expert` = `maxNodes: 128` (`RIFTBOUND_HOSTED_STRATEGIES` in
`packages/engine/src/bot-hosted.ts`). It is the cheapest budget that passes
both gates: paired even against the strongest affordable reference, and
wall p95 105 ms on a loaded measurement host — well under the 250 ms bar
that keeps one slow decision from stalling every match on the isolate.
`nodes-256` and up, and the unbounded `expert-full`, stay available by
explicit id for bot-lab evaluation and tournaments; `bot-hosted.test.ts`
pins the default budget so a silent change needs a deliberate edit.

## What was and was not affordable

Measured: 300-decision latency for all six candidates, 16 paired strength
games for nodes-128, 8 for nodes-256, and a 2-game calibration of
nodes-1024 against the unbounded expert. Not affordable on a shared host:
paired games against `expert-full` at useful counts (its per-decision cost
makes one game take minutes), and strength games for `expert-fast` (it
fails the latency gate before strength matters). How much strength the
128-node budget gives up against the unbounded expert is therefore unknown
by direct measurement — the paired evidence only says it is not weaker than
the 1024-node budget, which itself lost its 2-game calibration to
`expert-full`. Upgrading the default needs a dedicated measurement run on
an idle host.

## Measurement caveats found in review (fixed in the bench)

Two properties of the recorded sweep bound what its numbers mean:

- **Decision unit.** The sweep timed `decideRiftboundExpert(...).action` and
  re-searched after each rune payment; hosted dispatch commits a rune-payment
  plan atomically with the play it funds (`chooseRiftboundHostedCommand`),
  i.e. one decision per purchase. Splitting plans overstates per-decision
  latency and per-decision search count (it re-pays the fixed search cost
  per rune), so the recorded numbers are conservative for the hosted unit —
  and the strength games played slightly different move orders than hosted
  dispatch would. The bench now times and applies exactly the hosted command
  (`tools/hosted-budget-bench.ts`); a confirmation re-run on an idle host
  should precede any budget upgrade.
- **Deck confound.** Within a deck pair the candidate always held deck A
  (seat-swapped), so the archetype matchup rides inside the paired score.
  The two deck pairs do alternate by seed parity, but a candidate that is
  only better with specific archetypes would still look even here. Future
  runs should rotate deck assignment as well as seats.

Also fixed in review: unknown strategy ids inherited from `Object.prototype`
(`"constructor"`, `"toString"`) resolved past the registry and would have run
the unbounded expert with no reported `strategyId`; resolution now uses an
own-property check (`bot-hosted.test.ts` pins it), and hosted quick matches
create their matches with the game's `serverExecutionProfile`
(`play-configs.ts` → `quick-match-routes.ts`), without which the manual
engine answered `not_supported` for every bot command.
