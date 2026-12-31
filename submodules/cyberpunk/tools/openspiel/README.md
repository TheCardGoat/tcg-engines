# Cyberpunk × OpenSpiel bridge

Train and benchmark bots for the Cyberpunk TCG engine with
[OpenSpiel](https://github.com/deepmind/open_spiel). Mirrors the Riftbound
bridge (`submodules/riftbound/tools/openspiel`): a TypeScript JSON-line server
drives the real engine; Python OpenSpiel talks to it over stdin/stdout.

```
python/ (OpenSpiel game, benchmarks, training)
  cyberpunk_bots_game.py   pyspiel game "cyberpunk_bots" — one bridge session per state
  bridge_client.py         spawns src/serve.ts, newline-JSON protocol
  deck_pools.py            named deck pools and the per-chunk training deal
  selfplay_bench.py        first tests: round-robin of the three lists, expert-vs-random
  train_reinforce.py       linear-softmax REINFORCE self-play (numpy only)
  setup-venv.sh            recreate python/.venv (open_spiel==2.0.2)
src/
  cyberpunk-adapter.ts     sessions over LocalEngine: legal/apply/obs/suggest
  decks.ts                 the three tournament lists, plus the named-deck lookup
  server.ts, serve.ts      game-agnostic JSON-line loop (mirrors Riftbound)
packages/engine/src/automation/learned/
  canonical-action.ts      stable action-id hashing (fnv1a + linear probing)
  observation.ts           seat-relative observation tensor (from FilteredMatchView)
```

## Run

```sh
# TypeScript side
pnpm install --filter @tcg/cyberpunk-openspiel   # from submodules/cyberpunk
pnpm --filter @tcg/cyberpunk-openspiel check-types
pnpm --filter @tcg/cyberpunk-openspiel test      # adapter + protocol + first-test games

# Python side
python/setup-venv.sh
cd python
./.venv/bin/python bench_bridge.py --games 100            # compare pipe modes
./.venv/bin/python bulk_run.py --games 100000 --workers 8 # million-game campaigns
./.venv/bin/python train_reinforce.py --episodes 300 --matchup-cycle
```

Campaign learning and checkpoint handoff regression checks (no engine process):

```sh
cd python
./.venv/bin/python -m unittest -v test_campaign_learning test_campaign_handoff \
  test_campaign_selection test_evaluation test_self_improve \
  test_calibrate_policy test_policy_update test_action_encoding test_policy_temperature \
  test_temperature_preconditioning test_checkpoint_retention
```

Small end-to-end campaign check, with two workers and two training iterations:

```sh
./.venv/bin/python campaign.py --iterations 2 --games-per-iteration 24 \
  --workers 2 --batch 1 --self-fraction 0.5 --greedy-fraction 0 \
  --oracle-fraction 0 --eval-games 18 --audit-learning
```

Each worker records the checkpoint path and a SHA-256 hash of the weight array
it uploads in `campaign_log.jsonl`. Iteration N uses `iter-(N-1).npz`, even
when that checkpoint was not selected as the best model. `--audit-learning`
also writes `learning-audit-NNNNNN.jsonl`: each learner seat's game result,
shaped return, baseline, advantage, and actions. Opponent actions are excluded;
each learner action uses its own game's return minus the batch baseline.
The default update batches the full iteration. With the guard disabled,
`--update-steps` divides it into smaller updates while keeping complete game
trajectories together; guarded training uses fresh rollout batches instead.

## Stable gig action encoding

Legacy gig actions hash seed-generated die IDs. Equivalent choices therefore
use different output rows in different games. Checkpoint field
`action_encoding_version=2` uses public die type, value, location, and relative
owner for these choices. Card action encoding stays unchanged. Missing metadata
means version 1; old champions keep their original action semantics, including
when they play against a version-2 candidate.

Create a separate initializer before training:

```sh
./.venv/bin/python migrate_action_encoding.py --weights starting-model.npz \
  --output semantic-initializer.npz --version 2
```

Migration preserves numeric weights but changes behavior. Freeze and evaluate
the migrated initializer as a control when measuring learning. Policy identity
includes the encoding version; a weights hash alone is insufficient. Campaign
uploads, trajectories, checkpoint saves, and evaluation retain the version.
Do not compare version-1 and version-2 probability vectors by raw action slot.
Legacy per-action OpenSpiel clients and policy-guided search reject version 2
until they support its action mapping; use the version-aware bulk campaign and
evaluation paths.

## Ordinary action exploration

Check exploration separately for normal main-phase actions. An aggregate
entropy score can hide nearly deterministic card choices behind uncertain gig
choices. Ordinary actions here mean main phase, an action prompt, and no
pending choice. This includes legal responses from the rival seat and excludes
setup, mulligans, and effect choices.

Fit a separate initializer from fresh development trajectories:

```sh
./.venv/bin/python calibrate_policy.py --scope ordinary \
  --weights starting-model.npz --records development-records.json.gz \
  --output exploration-initializer.npz --target-entropy 0.30
```

This mode stores `ordinary_action_temperature` in the checkpoint and leaves
numeric weights unchanged. It selects ordinary states before sampling and fits
the smallest scale that reaches the requested mean normalized entropy. The
target is a declared experiment setting, not a known optimum. Other decision
probabilities stay unchanged on the same states; later game states can differ
because the model takes different ordinary actions.

Missing temperature metadata means 1, preserving old policies. Workers,
evaluation, diagnostics, and the learner use the same stored value. The learner
includes the `1/T` gradient factor, and the KL guard measures the tempered
policy. Temperature is part of policy identity and persists across checkpoints.
Evaluate the frozen exploration-only initializer as a control to separate
exploration effects from subsequent learning.

## Learning with a tempered policy

Temperature reduces the output gradient by `1/T` and the effect of a weight
change on effective logits by another `1/T`. Exploration can therefore be
active while ordinary card probabilities barely change during training.

Campaign training enables temperature preconditioning by default. It keeps the
exact policy gradient, then multiplies each complete output-row gradient by the
smallest `T²` seen for that row in the rollout batch. All legal occurrences,
including forced actions, participate in this check. A row seen in an
untempered state keeps scale 1. Hidden-layer gradients are not rescaled.
The proposal is clipped and checked by the existing sampled mean and maximum
KL limits. `--no-temperature-preconditioning` restores the prior optimizer for
controlled comparisons; temperature 1 has unchanged numerical behavior.

This is a training-only change. Checkpoint layout, inference, and the initial
policy are unchanged. Update logs report row scales and probability movement
separately for ordinary and other choices. Row-sharing protection covers the
observed batch, and KL limits cover sampled states; neither guarantees behavior
on all reachable states. Verify useful ordinary movement in a fresh pilot,
then compare the selected model and frozen untrained initializer on held-out
seeds. More movement alone does not prove stronger play.

## Checkpoint retention

Keep the active policy, at least five previous champions when available,
specialists, frozen opponents, and both `best.npz` and `candidate.npz`.
They can represent different policies. Keep their evaluation records, seeds,
audit scripts and promotion receipts. Store them outside temporary worktrees
before removing a checkout. Verify each copied file against its recorded hash.

On macOS, campaign and self-improvement checkpoint copies request
copy-on-write clones. On APFS, identical copies can share disk blocks.
Each path remains independent when a trainer writes or replaces a file.
File size reports can count shared blocks more than once. Other platforms
use regular copies. Neither method changes model selection.

After a successful campaign under this tool's `python/runs/`, the trainer
checks at most one eligible older campaign for compaction. Use
`--no-retention` for time-limited runs. A campaign must be idle for seven
days and have consistent selection records. A `.keep` file in the campaign
directory prevents compaction. An interrupted campaign stays intact unless
its owner marks it abandoned with a `.failed` file. That starts a new
seven-day grace period. Unknown or incomplete records stay in place.

Only logged, unevaluated updates are eligible. The initial weights, all
evaluated steps, the last three updates, named checkpoints, and paths used
by campaign configurations and promotion receipts stay available. Keep
`checkpoints/iter-000000.npz` together with `checkpoints/training-steps.zip`.
Each archived step stores its metadata and the byte differences from that
initial model. Before removing a full copy the tool reconstructs the NPZ
and checks its SHA-256 digest. Restore with the original NumPy and compression
environment before running a historical verifier that reads every step.
Restoration refuses to overwrite different files.

Run these commands from `tools/openspiel/python`:

```sh
./.venv/bin/python checkpoint_retention.py                   # preview
./.venv/bin/python checkpoint_retention.py --apply            # process all eligible campaigns
./.venv/bin/python checkpoint_retention.py --restore runs/<campaign>
```

For disposable bulk rollouts use `bulk_run.py --trajectories runs/scratch`.
Only `trajectories-<pid>.jsonl` directly in that directory expire after
seven days. Put regression fixtures and training datasets elsewhere or pin
the whole directory with `runs/scratch/.keep`. Campaign learning audits stay
with the run.

## Saturated checkpoint recovery

A checkpoint can retain strong action rankings while assigning almost zero
probability to alternatives. Such a policy gets little exploration or gradient
signal. Check choice-state entropy and actual probability changes, not only
the number of changed weights. Forced actions are excluded from these metrics.
Inspect entropy by decision type as well: random gig outputs can hide nearly
deterministic card choices in an aggregate entropy score.

The default global mode of `calibrate_policy.py` uses development trajectories
to find the smallest output scale that meets a mean normalized entropy target.
It scales only the MLP's
final layer (all weights for a linear model), checks float32 argmax preservation,
and writes a new ordinary NPZ plus an audit report. The scaling is encoded in
the weights, so the engine and learner use the same probabilities. Calibration
changes the stochastic policy; its initial strength must be measured separately
from subsequent learning. The original champion is never overwritten.

```sh
./.venv/bin/python calibrate_policy.py --weights champion.npz \
  --records development-records.json.gz --output calibrated.npz \
  --target-entropy 0.10
./.venv/bin/python campaign.py --init-weights calibrated.npz \
  --champion-weights champion.npz --hidden 146 --iterations 20 \
  --games-per-iteration 250 --eval-every 4 --max-update-kl 0.01
```

`--max-update-kl` fits one gradient proposal, then reduces its weight change
until mean KL is at most the limit and per-state KL is at most 20 times the
limit on up to 2,048 sampled learner choice states. This is a sampled-state
check, not a guarantee for every reachable state. Rejected proposals restore
the accepted weights in place. Logs record the accepted scale, sample size,
entropy and probability change. Use `--max-update-kl 0` only to disable this
guard explicitly.

More frequent updates use smaller **fresh** rollout batches. `--eval-every`
keeps evaluation frequency separate, and the last iteration is always evaluated.
Guarded campaigns reject `--update-steps`, which would reuse stale rollout data
after an update. Workers recycle after a bounded number of tasks and close
their owned bridge process to limit retained model memory.

When `--champion-weights` differs from initialization, campaign records both
the original incumbent and an untrained student control evaluation. Selection
starts from the original champion; final holdout compares against that frozen
champion even if selection promoted a candidate. A calibration
or learning change is not a reason to reuse an earlier final holdout.

## Evaluation and model selection

`evaluation.py` is the shared checkpoint evaluation contract used by campaigns,
the strength ladder, and the outer self-improvement loop. Every panel covers
every deck pair of its pool (`python/deck_pools.py`), including mirrors. The
default `tournament` pool is the three bridge decks' nine ordered pairs;
`extended` adds the fifteen authored bot-lab archetypes (18 decks, each mirror
and cross pair once, 171 pairings) and `authored` holds those fifteen alone.
Each engine seed is played twice with policies swapping seats and deck
positions unchanged. `--eval-games` / ladder `--games` is the **total per
opponent**, divisible by the pool's legs: 18 for `tournament`, 342 for
`extended`.

- Selection panels stay fixed across iterations. Training, selection, and
  final holdout use separate seed namespaces.
- Natural W/D/L, step limits, and forced concessions are reported separately.
  Any invalid game blocks promotion; a cap is not counted as a clean draw.
- Direct improvement over the incumbent must clear a conservative paired
  Hoeffding confidence bound. Campaigns also require reference nonregression
  on random/greedy and optional `oracle-fast`, with normalized score weights.
  Selection confidence accounts for the planned comparison count. Reused
  selection results are not final proof; that requires the reserved holdout.
- `best.npz` starts as the initial incumbent and changes only after the gate
  passes. `best.json` links its exact checkpoint hash to its evaluation.
  `candidate.npz` / `candidate.json` separately identify the strongest clean
  newly trained candidate by its paired score against the frozen starting
  champion, with reference score and earlier iteration as tiebreakers. A
  local incumbent change does not change the opponent used for this ranking.
- `manifest.json` records source hashes, model hashes, configuration and panel
  definitions. A changed model or source blocks promotion. Existing campaign
  directories are not overwritten; use a new directory for a warm start.
- `self_improve.py` reevaluates actual candidate files with this contract. It
  does not compare scores from distillation and campaign logs. Its durable
  resume state is `champion.json`.

After training, evaluate the selected candidate once on the reserved panel:

```sh
./.venv/bin/python eval_ladder.py \
  --weights runs/<run>/checkpoints/candidate.npz \
  --vs-weights frozen-original-champion.npz --opponents '' \
  --panel runs/<run>/holdout-panel.json --purpose holdout \
  --output runs/<run>/holdout.json
```

The report contains paired confidence bounds, per-deck and per-seat results,
terminal reasons, and the exact compared artifact hashes. A failed or
inconclusive final comparison leaves the current champion in place.

`--workers N` plays a panel's legs on N bridge processes at once. Each deck
pair and seat order is one bridge call whose games are fixed by its seed, so
the report is identical to `--workers 1`; every extra bridge loads its own
copy of a checkpoint. Panels against `oracle` are the ones that need it.

`--deck-pool` selects the decks of a new panel, and a campaign trains on the
same pool it evaluates. The bridge deals a request's pairings round-robin
from the first entry, so the campaign orders each training chunk's pairings
in a balanced deal from a seed-derived start; `--eval-workers N` spreads each
of a campaign's panels over N bridges.

## Performance (2026-11-10, M-series laptop, random-vs-random, 4Y2R vs 4B2G)

| Path | Pipe round trips / decision | games/s | ms/game |
| --- | --- | --- | --- |
| rl_environment loop (trainer) | ~2 (batched step op + obs cache) | 22 | 45 |
| direct loop via `step` op | 1 | 21 | 47 |
| `bulkSelfPlay` (full legal, trajectories) | 1 per batch | 33 | 30 |
| `bulkSelfPlay` random fast path | 1 per batch | 43 | 24 |
| `bulk_run.py --workers 11` | — | **266** | 3.8 |

The fast path probes enumerated candidates in random order and applies the
first engine-validated one, skipping full legal materialization (per-candidate
validation, canonical hashing, slot assignment, obs caching) — the remaining
~24 ms/game is genuine engine work (prompt building + command execution).

**Million-game math**: `bulk_run.py --games 1000000 --workers 11` ≈ 1 hour at
266 games/s; trajectories roughly halve it (payload + full legal enumeration).

## Using the whole machine for bot quality

| Tool | What it does | When |
| --- | --- | --- |
| `campaign.py` | full loop on every core: parallel self-play generation (server-side policy) → sparse REINFORCE update → evaluation vs random + previous best → keep-best checkpoint. Anti-stall shaping (draws = -0.3). | the default "millions of games" answer |
| `train_nfsp.py` | deep NFSP (torch) self-play through rl_environment | strongest single-process learner; slower per game |
| `eval_ladder.py` | shared fixed-panel checkpoint evaluation with paired uncertainty and result provenance | compare campaign candidates and run the final holdout |
| `evaluate.py` | OpenSpiel/NFSP policy comparison | research comparisons for the separate NFSP path |
| `bulk_run.py` | pure parallel game generation (outcomes or trajectories) | replay data, meta statistics |
| `bench_bridge.py` | measures pipe modes (rl-env / step / bulk) | before optimizing further |
| `selftest.py` | protocol sanity suite against the live server | after touching either side |

Campaign example (18-core machine, ~250 games/s of *training* games, one
keep-best checkpoint per iteration):

```sh
cd python
./.venv/bin/python campaign.py --iterations 50 --games-per-iteration 20000
# => 1M training games in ~1h; best.npz is the promoted policy
./.venv/bin/python eval_ladder.py --weights runs/<run>/checkpoints/candidate.npz --games 180
```

Scale facts measured on an 18-core M-series (6P+12E): random bulk saturates at
~260 games/s (workers 11-16 equivalent); with trajectories, campaign
iterations run at ~210-250 games/s and spend ~12s generating, ~2s learning,
~4s evaluating per 3,000-game iteration. The remaining per-game cost is
engine execution, not the pipe.

### Server-side policy self-play

`loadPolicy` uploads float32 weights (rows = action slots, base64) once; a
`bulkSelfPlay` batch can then run `{ linear: policyId }` seats entirely
server-side — the trained REINFORCE policy plays without leaving the engine
process. With `trajectories: true` the batch ships compact per-step records
(seat, chosen slot, legal slots, uint8-quantized observation) for offline
training.

### How the throughput ops work

- `step` — apply + next legal + returns + both observation tensors in one
  request; the Python OpenSpiel state caches legal/obs from the response, so
  rl_environment sees cache hits after every apply.
- Lazy strings — `legal` ships slots only; `actionDesc` builds a human
  description on demand.
- View cache — `filterMatchView` + tensor memoized per (stateID, seat);
  `terminal`/`actor` probes reuse it.
- `bulkSelfPlay` — the adapter's own create/legal/apply machinery loops whole
  games in-process; the pipe is crossed once per batch, not per decision.

## Design notes

- **Rules fidelity**: the Python game reimplements nothing. Legal actions come
  from the engine's prompt surface (`enumerateCandidateActions` +
  `enumerateChoiceActions` + bounded scry partitions), every candidate is
  probed with `validateCommand`, and application goes through
  `LocalEngine.processCommand` — the same boundary a human client uses.
- **Action space**: 2^16 slots. Each legal command serializes to a canonical
  string (printed identity + zone, instance bookkeeping stripped) hashed with
  fnv1a and linear probing, so the same semantic move keeps the same slot
  across states, decks, and games.
- **Observations**: a versioned, seat-relative tensor encoded only from the
  viewer's `FilteredMatchView`; hidden information never reaches the encoder.
- **Outcomes**: win = ±1, engine-wedge concession = deterministic loss for the
  wedged seat (same semantics as the automation harness), max-steps cap = 0
  draw.
- **Suggestions**: `suggest` exposes `first`, `random`, `greedy`
  (greedyStrategy), and `expert` (tacticalStrategy) for benchmark baselines.
- The three named lists live in `src/decks.ts`; each validates against the
  real catalog (3 legends, 40-card main deck, ≤3 copies, RAM budget) and the
  budgets match the list titles (4Y/2R, 4B/2G, 4R/2G). A request may also name
  any deck of the shared authored bot-lab pool by id.

## tcg_cyberpunk OpenSpiel package (parallel entry stack)

A second, package-shaped entry stack lives alongside the scripts above; both
drive the same TS server and engine, registered separately (`tcg_cyberpunk`
vs `cyberpunk_bots`) so they never collide in one process.

```
python/tcg_cyberpunk_openspiel/   pyspiel game "tcg_cyberpunk" + bridge client + policies
python/selftest.py                end-to-end checks: 3-list round-robin, clone/privacy/pyspiel
python/train_nfsp.py              PyTorch NFSP self-play (fresh engine seed per episode)
python/evaluate.py                seat-swapped paired evaluation (first/random/greedy/expert/nfsp)
python/setup-env.sh               venv + open-spiel + torch
```

```sh
cd python && ./setup-env.sh
.venv/bin/python selftest.py
.venv/bin/python train_nfsp.py --episodes 300 --save checkpoints/nfsp-4y2r
.venv/bin/python evaluate.py --candidate greedy --opponent first \
  --decks openspiel-4y2r-smasher-tempo,openspiel-4b2g-towerfall-control
```

First-test results on the three lists: all pairings complete zero-sum
(58–103 steps); greedy-vs-first 40–60%, expert-vs-greedy 75% over paired
legs; NFSP 300 episodes trains (best-response net 70% vs uniform).
