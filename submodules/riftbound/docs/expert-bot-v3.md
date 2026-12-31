# Riftbound expert v3: Irelia loss analysis

Historical v3 results. The remaining Irelia–Yi loss and opening mistakes are
addressed in the [v4 follow-up](expert-bot-v4.md).

This follows [v2](expert-bot-v2.md), merged in PR #4516. The strategy keeps
oracle access to private state and the 2,048-reducer-call budget. The comparison
opponent is frozen v1 at 48 calls, depth 1, width 1. These are local native-engine
results, not hosted acceptance or evidence of expert human strength.

The final policy fixes all three original Irelia losses and the Yi opening,
and wins **40/40** fresh-seed cases versus frozen v2's **39/40** on the same
shallow opponent. All **80** archives pass independent replay verification.
The separate later Irelia/Yi case remains a **4–8 loss**. Final rematch scores,
source fingerprints, and that limit are recorded below.

## Three Irelia losses

The original v2 recordings were analyzed against their matching engine revision,
`243a5752f4`. The audit reconstructed resources, hands, units, and positions before
each command. Indices below are zero-based. Historical traces remain available
in that commit's `submodules/riftbound/reports/expert-oracle/v2` tree; generated
reports are now local-only, following the repository's report policy.

| Original case | Observed play | Diagnosis |
| --- | --- | --- |
| Irelia p1 vs Akali, seed 16381, 4–8 | Action 21 casts Discipline on enemy Akali. Stellacorn Herder stays in hand for several later turns. | Poor targeting and development planning. Herder costs four Energy; repeated rune recycling delays its deployment. |
| Irelia p2 vs Rengar, seed 32749, 1–8 | Action 16 casts Discipline on enemy Pit Rookie while holding two Tideturners. Turn two ends with one rune and no units. | The opening spends resources on a draw spell and unnecessary payments instead of deploying units. |
| Irelia p1 vs Yi, seed 32749, 4–8 | It plays and readies Tideturner at a battlefield, then recalls it at action 36, leaving Scuttle Crab alone. Later development stalls with Herder and interaction in hand. | The full resource and development plan needs improvement. The retreat alone is not a proven blunder: it can preserve Tideturner against First Mate after Discipline expires. Retreats remain available. |

The separate Yi mirror, seed 2027 with the candidate in p2, exposed a related
horizon problem. V2 spent Punch First on an exhausted Lonely Poro at base. The
play could delay an unfavorable opposing turn beyond the short search horizon,
even after temporary Might was excluded from that unit's material value.

## Strategy changes

Each intended action and its real resource-payment prefix now form one planning
edge. Each payment still uses the reducer. The bot returns only the first
command, then replans from the next authoritative state. Failed commands,
payments, combat projections, and end-turn probes all consume the same budget.
The planner follows actual insufficient-Energy/Power errors and searches native
payment prefixes in breadth-first order, considering exhausted runes first. Funding
uses at most 50 reducer calls per intended action, within the shared budget.
This finds a short successful payment without guessing additional or replacement
cost domains from the printed base cost. It stops when payment changes the
acting player or prompt type. Outside prompts, standalone rune spending is excluded.
Prompt resource choices remain available for effect payments.

A quiet-play expiry check compares real end-turn states before and after a play
when it has no immediate permanent deployment, movement, readiness, or usable Might
benefit. It rejects the play if its end-turn estimate is worse. This blocks the
recorded wasted Punch First. Combat and useful unit preparation remain
searchable. This is heuristic pruning, not a proof of dominance: long combinations
and setup effects absent from the evaluation can still be missed.

Wins found by combat projection now receive the same timing adjustment as
immediate wins. In the Rengar development rematch, the first 309 commands stayed
unchanged after this correction. At action 309, passing replaced an unnecessary
card play; the game ended 8–5 in 311 commands instead of 312.

V2 is frozen in `tools/reference/bot-v2.ts`, matching PR #4516's implementation
after import-path normalization. V1 stays frozen in `tools/reference/bot-v1.ts`.
Neither comparator aliases the current implementation.

## Regression tests and main integration

Exact replay prefixes require the bot to:

- Deploy Tideturner before recycling more runes in the Rengar opening.
- Target friendly Tideturner with Discipline in the Akali opening.
- End the recorded Yi turn instead of wasting Punch First.
- Keep First Mate and its Sand Soldier defender through the remaining turn in
  the seed-991 case, while allowing unrelated moves.

The original seed-991 action hash is checked. A bounded final-point fixture also
checks the timing adjustment for a projected win. Existing tests retain combat
pumps, resource conservation, winning-hold prevention, legal decisions,
determinism, and input immutability.

Main advanced during this work. The branch was rebased onto **9a5c797562**, keeping
its rule fixes and the historical replay-token binding from PR #4520. New
ability timestamps changed generated token and trigger IDs. The tests preserve
the original recording and bind IDs to the same native objects: the unique Sand
Soldier and, in the Rengar opening, the legend trigger followed by Pit Rookie's
play trigger. They do not edit game state or invent pending choices.

## Earlier-engine results

Before that integration, all four reviewed cases changed from losses to wins:

| Candidate case | V2 score | V3 score |
| --- | --- | --- |
| Irelia p1 vs Akali, 16381 | 4–8 | **8–2** |
| Irelia p2 vs Rengar, 32749 | 1–8 | **8–5** |
| Irelia p1 vs Yi, 32749 | 4–8 | **8–2** |
| Yi mirror p2, 2027 | 0–8 | **8–2** |

Scores put the candidate first. In the Yi matchup, Irelia deployed Herder on turn
five. Against Rengar it opened with Tideturner on turn two and Irelia on turn
four. Yi still opened with Sabotage. The Akali rematch still ended turns with four
unused Power in total; these results do not establish optimal openings or payments.

The complete earlier-engine holdout used seeds **196613, 262147, 327673**:
**60/60 v3 wins versus 58/60 frozen v2 wins**, with two improved outcomes and no
regressions. Irelia's p2 mirror on 196613 changed from 2–8 to 8–2. Its p1 Akali
matchup on 327673 also changed from a loss to a win. Each candidate deck won
12/12. All **120** games finished legally; every compressed archive was checked
against its action hash and exact serialized replay state. There were no missing
or illegal actions, cycles, action-limit failures, or replay mismatches.

The strategy remained unchanged throughout that run:
`15af91d279281ccb97d8a5ff8c1f661edb8c876e10b0b6f6d4c04eaad44f7ea4`.
Its runtime/catalog fingerprint was
`378992f7ca08ec4637924c0fa47c232e71dbb691eb7f020326d2e5965dbfb267`.
Local outputs are in `reports/expert-oracle/v3/pre-main-validation` and
`pre-main-development`. These results are separate from the updated-engine run.

An earlier batch on 104729, 130363, and 155921 was interrupted for the projection
timing correction. Its 15 completed, verified games are retained locally under
`interrupted-validation` and excluded from both completed comparisons.

## Updated-engine validation

Fresh seeds **393241 and 458789** were fixed before the run. Each covers five
mirrors and five cross-deck matchups in both candidate seats. Rotating the
opponent covers all ten unordered deck pairs. Both v3 and frozen v2 play the same
40 cases: **80 games total**. The four reviewed cases also run with both policies
on this engine, so rule changes are not attributed to the strategy.

The five exact lists are Gorica Akali, Ekpilot Master Yi, Prismaticism Rengar,
Squirtle Azir, and Xeno Irelia, from Riot's
[Singapore lists](https://playriftbound.com/en-us/news/organizedplay/singapores-top-decks/)
and [Los Angeles lists](https://playriftbound.com/en-us/news/organizedplay/los-angeles-top-decks/).
All five pass the native deck validator. These are historical tournament lists;
sideboards are excluded, and no inferred substitutions were added.

The manifest fixes jobs, budgets, and candidate/control/opponent hashes. Each
game saves a full compressed replay. Failures are reported separately from
losses. The verifier checks unique match identities, configurations, source
hashes, archived action hashes, and reconstructed serialized states. Concurrent
run times are not browser latency measurements.

The reviewed cases also improve on the updated engine, with both policies
using the same rules and catalog:

| Candidate case | Frozen v2 | V3 |
| --- | --- | --- |
| Irelia p1 vs Akali, 16381 | 4–8 | **8–2** |
| Irelia p2 vs Rengar, 32749 | 1–8 | **8–5** |
| Irelia p1 vs Yi, 32749 | 4–8 | **8–3** |
| Yi mirror p2, 2027 | 0–8 | **8–2** |

All eight rematch archives passed independent action-hash and exact serialized
replay checks. The runtime/catalog fingerprint is
`17e5ea2777ebafc8cc5991a19857cc519615d4a7df0b30036109c2fe6e46b6a6`.
Local rematch evidence is under `reports/expert-oracle/v3/development`.

On this engine snapshot, v3 wins **39/40 (97.5%)**, compared with frozen v2's
**38/40 (95%)**. There is one improved outcome and no regressions. Akali p1 vs
Yi on 393241 changes from a loss to a win. Master Yi, Akali, Rengar, and Azir each
win 8/8 candidate games; Irelia wins 7/8. All 80 games finish with no execution
failures and exact replay states. Independent archive verification checks each
action hash, configuration, and final state. The source hash stays unchanged.
Evidence is local under `reports/expert-oracle/v3/final-validation`.

The 80 focused engine tests, TypeScript check, package build, and scoped
formatting/lint checks pass on this snapshot.

The held-out Irelia p1/Yi case on 458789 remains a loss for both policies:
3–8 for v2 and 4–8 for v3. Its native replay shows a remaining timing weakness.
After moving Tideturner to battlefield zero on turn three, v3 casts Discipline
(action 15) and En Garde (action 24), then ends the turn without another move or
combat. The temporary Might expires. En Garde also enables the Irelia ready
trigger, so this is not simply a spell with no other effect; the searched plan
fails to use the resulting ready unit before ending the turn.

The same game does deploy Herder on turn five and Irelia on turn seven. By turn
nine it has no units in play and a hand of interaction spells. This points to
remaining problems in temporary-effect timing and sustained unit presence. It
does not support another blanket ban on rune recycling or retreats. The policy
was not tuned on this held-out result.

## Final integration with the review planner

Main later added a separate review planner in PR #4523. This branch also merges
**3ce892110c**, retaining that planner, its state-checked payment continuations,
interleaved proposals, tactical defenses, and query-cache changes. It retains
main's removal of generated declaration files.

The funded-action edges and quiet-play expiry check apply to the ordinary
expert used by the practice adapter and this tournament harness. The existing
`reviewSafety` option keeps its own payment-path and end-turn checks. Both modes
apply the projected-win timing correction. The reviewed modes retain their
respective loss timing preferences; applying the review preference to the
ordinary search failed the existing correct-domain removal regression.

All **94 tests in eleven focused files** pass after integration, including the
review guards, hold defense, projection, payment continuation, action search,
and mutable-query scope checks. Engine TypeScript checking and package build
also pass. The merge-only commit hook could not check unchanged simulator files
because this isolated worktree has no simulator dependencies. The merge commit
used the hook's one-command opt-out after the focused owner checks; later
strategy/tool commits use the normal hook. No simulator behavior was edited.

The first integration sample fixed new seed **524309** before execution: five mirrors and
five cross-deck pairs, each in both candidate seats, for **40 games**. Both
policies use the same final runtime and catalog. This is a separate integration
sample, not an extension of the earlier samples. It finished at **19/20 wins
for each policy**, with one improved result and one regression. All 40 archived
action hashes and exact serialized states passed independent verification.
Source: `cdbfac33392cbdb40fcaf82a9ea7ce175bd430c9fab4b37b05d6ea34c800a8f7`.
Runtime/catalog: `fd67466404e055315c00096bc9de6b7a7d97e8b2a4704f2945454a102fad7e38`.

Irelia p1 vs Akali improved from v2's 7–8 loss to a v3 win. Azir p2 vs Rengar
regressed to 0–8: the new quiet-play check discarded equipment setup. Azir's
legend can create a Sand Soldier after playing Equipment, but the immediate
end-turn estimate missed that continuation. This sample is now development
evidence because it led to a change; it is not held-out evidence for the final
policy.

The correction counts any newly deployed permanent as development, including
gear. A native-action regression starts with an empty army, real Equipment,
Azir's legend, and three runes. It must play Equipment and create a Sand Soldier
before ending the turn. The isolated correction's Azir rematch improved from
0–8 to **8–5**. Its local evidence is under `v3/equipment-probe`; the complete
final policy is validated separately below.

PR review also exposed taxed moves and Power-cost assumptions. Funding now
includes native movement and resource-payment choices, and tries native rune
prefixes instead of inferring effective domains from printed costs. Tests
require payment of Gravity Field's movement tax to prevent a winning hold and
Chaos payment for Syndra's Repeat on Discipline without recycling Calm first.
Terminal timing now uses the projected turn as well as the projected winner.

The final policy uses fresh seeds **655373 and 786433**, fixed before execution:
**80 paired games**, covering all five mirrors and all ten unordered cross-deck
pairs in both candidate seats. V3 wins **40/40**, while frozen v2 wins **39/40**.
There is **one improved outcome and no regressions**: Irelia's p2 mirror on
655373 changes from 2–8 to 8–5. Each v3 deck wins 8/8, and each seed and each
candidate seat contributes 20/20 wins. Both policies face the same frozen shallow
v1 opponent; they do not play each other.

All **80 games** complete without execution failures, illegal actions, cycles,
action-limit failures, or replay mismatches. Independent verification checks
every archived action hash, match configuration, and exact serialized final
state. The candidate, control, and opponent source hashes remain fixed throughout
the run. Outputs are local under `reports/expert-oracle/v3/equipment-validation`.

All **97 focused tests** pass, as do the engine TypeScript check, build, and
scoped formatting/lint checks.

Six final-policy rematches passed independent action-hash, configuration, and
exact serialized replay verification. Scores put the candidate first:

| Candidate case | Final v3 score |
| --- | --- |
| Irelia p1 vs Akali, 16381 | **8–2** |
| Irelia p2 vs Rengar, 32749 | **8–3** |
| Irelia p1 vs Yi, 32749 | **8–3** |
| Yi mirror p2, 2027 | **8–2** |
| Azir p2 vs Rengar, 524309 | **8–5** |
| Later Irelia p1 vs Yi, 458789 | **4–8** |

The later Irelia loss remains a limit of the final policy. It still plays En
Garde at action 24 and ends turn three at action 31 without using the resulting
Might in further combat. It deploys Herder and Irelia, then reaches turn nine
with no friendly units. This sample is retained, not hidden by the fresh-seed
win rate. The new seed sample was not used for further tuning.

Final policy source: `8332d3563f6bfc78fefb462509986bb77235d6c74809ac571dca9150183ae0ca`.
Runtime/catalog: `059d3fad5c7b1e01bb2d923a3fd674c4d9eff36069c1341db022f84fb39d611a`.
The six rematches and their verification are local under
`reports/expert-oracle/v3/equipment-development`.

## Reproduce

From `submodules/riftbound/packages/engine`:

```sh
vp test run src/bot*.test.ts src/engine.test.ts src/choices.test.ts src/combat-outcomes.test.ts src/actions-search.test.ts src/query-scope.test.ts
vp exec tsc -p tsconfig.json --noEmit
vp pack
node tools/bot-validation.ts
node tools/bot-validation-summary.ts
node tools/bot-validation-verify.ts
```

The runner uses twelve local processes and defaults to the final integration
sample. Set `BOT_VALIDATION_SEEDS` to a comma-separated list and
`BOT_VALIDATION_DIR` to preserve an earlier output directory. Reports and
full-information replays are local-only.
A single game can be selected using `BOT_SEEDS`, `BOT_FIRST_DECK`,
`BOT_SECOND_DECK`, and `BOT_SEAT` in `tools/bot-tournament.ts`. Use
`BOT_REFERENCE=v2` for the frozen control and `BOT_BASELINE_NODES=48` for the
comparison opponent. With no reference override, the current strategy is used.

To audit a completed local replay on its matching engine/catalog revision, set
`BOT_REPLAY` to its `.json.gz` path and `BOT_SEAT` to the candidate seat, then run
`node tools/bot-loss-audit.ts`. It checks the final replay state before producing
per-decision rows. Historical recordings must use their original runtime.
