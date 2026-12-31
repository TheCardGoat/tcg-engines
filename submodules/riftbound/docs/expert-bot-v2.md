# Riftbound expert v2: loss audit and validation

## Reproduced loss

The reported loss was the published Ekpilot Master Yi mirror, seed **991**,
expert in **p1**: **5–8**, 181 commands. The expert used 2,048 nodes and the
shallow opponent used 48 nodes, depth 1, beam width 1. Both could read private
state. The captured replay matches the original action hash:

`0d99321c4649434b5d93644eaf9c6444826e031992ecbeab67d87912d563197c`

The [typed replay fixture](../packages/engine/tools/reference/yi-991-loss.ts)
contains the original configuration and commands. Tests reconstruct positions
by replaying public actions. They do not alter scores, hands, or boards.

Two confirmed errors explain how the bot lost its lead:

- It ended its turns with **12 unspent Power in total**. At action 33 (zero-based),
  it recycled another Body rune with no Energy left for the relevant cards.
  At actions 61–63, it recycled all three remaining Calm runes, then ended the
  turn with three unused Power and no runes on board. The old demand check
  counted unaffordable printed costs and cards already in the trash.
- At action 64, it withdrew the Sand Soldier defending First Mate. At action 89,
  it sent that 3-Might soldier into Rengar, Trophy Hunter with 6 Might. The beam
  could rank unresolved combat before accounting for the unit's death.

## Changes

The Power filter checks available Energy as well as domain and outstanding Power.
It ignores ordinary discarded and resolving cards, while preserving engine-granted
plays from trash. Dynamic payments and prompt choices
retain conservative exceptions. This is a heuristic candidate filter; all actual
payments still require the engine's approval.

The search also projects up to eight pass/damage commands through the reducer
when evaluating a pending chain or showdown. It stops at other choices. This
no-response estimate prevents an unresolved losing attack from appearing to
preserve its attacker. The normal search still explores responses. Projection
calls consume the existing 2,048-node limit; the work budget did not increase.

Regression tests require the bot to keep its rune at action 33, retain the
First Mate defender at action 61, and reinforce its own battlefield at action
89. Existing tests still cover final-point timing, winning-hold prevention,
Power for removal, legal actions, deterministic decisions, and immutable input.

The final policy wins the original matchup **8–4** in 245 commands. Its replay
matches exactly. Unspent Power at turn ends falls from **12 to 1**. The final
trace hash is:

`2ddc27491c6ce1ecb54f082c4a74e0680a630b1fff250f81401eb3dff8de7d63`

The original and revised full traces can be generated locally under
`reports/expert-oracle/v2`. Isolated experiments and the interrupted
development run are separate from final validation.

## Tournament sources and fixed schedule

The original [Singapore lists](https://playriftbound.com/en-us/news/organizedplay/singapores-top-decks/)
are Gorica Akali and Ekpilot Master Yi. Added three lists from Riot's
[Los Angeles top decks](https://playriftbound.com/en-us/news/organizedplay/los-angeles-top-decks/),
published 30 September 2026: DSG Prismaticism's winning Rengar, MICE Squirtle's
third-place Azir, and Xeno's runner-up Irelia. These add aggressive units,
equipment/token play, and movement/interaction. This is historical deck coverage,
not a claim that these lists are today's best decks.

Every list has 39 main cards plus the chosen champion, 12 runes, and three
battlefields. Cosmetic printings normalize to existing official definitions.
All five lists pass `deckIssues`; no community-authored card behavior was added.
Sideboards are not simulated.

After development, the final manifest fixes fresh seeds **16381, 32749, 65521** before the run. Each seed has five
mirrors and five cross-deck pairings, in both strategy seats: **60 v2 games**.
Rotating the cross-deck opponent covers all ten unordered deck pairs. Each deck
has 12 games, six per strategy seat. A separate **20-game v1 control** repeats
seed 16381's exact schedule at the same 2,048-node budget. All opponents use the
frozen v1 shallow policy at 48 nodes, depth 1, beam width 1. The opponent does
not change when the candidate changes.

Every result records source/runtime hashes and saves its complete replay, even
on a loss. Repeated positions, missing/illegal actions, unfinished games, and
replay mismatches are failures, not wins. Concurrent timing measurements are
not estimates of browser latency.

## Final results — 31 October 2026

The final candidate won **57/60 (95%)** against the frozen shallow oracle.
All **80** scheduled games, including the 20 v1 controls, ended normally and
replayed exactly. There were **zero** illegal/missing actions, repeated-position
failures, action-limit failures, or replay mismatches. All 80 compressed trace
archives were checked against their action hashes. Strategy, rules/catalog, and
baseline hashes stayed consistent; the runner confirmed the strategy file did
not change during the run.

| Candidate deck | Wins | Games |
| --- | ---: | ---: |
| Gorica Akali | 12 | 12 |
| Ekpilot Master Yi | 12 | 12 |
| DSG Prismaticism Rengar | 12 | 12 |
| MICE Squirtle Azir | 12 | 12 |
| Xeno Irelia | 9 | 12 |

By seed: **19/20** on 16381, **18/20** on 32749, **20/20** on 65521.
By seat: **28/30** in p1 and **29/30** in p2.

On the matched 20-game schedule, v2 scored **19/20**, versus **18/20** for v1:
one improved outcome, zero regressions. Rengar in p2 against Master Yi on seed
16381 changed from a **6–8 loss** to an **8–3 win**. This is a small paired sample,
not proof of a general strength gain or expert human performance.

The final candidate's losses were retained without further tuning:

| Seed | Candidate | Opponent | Candidate seat | Score (candidate–opponent) |
| --- | --- | --- | --- | --- |
| 16381 | Irelia | Akali | p1 | 4–8 |
| 32749 | Irelia | Rengar | p2 | 1–8 |
| 32749 | Irelia | Master Yi | p1 | 4–8 |

Irelia remains the weakest tested archetype. In the reviewed Akali loss,
Stellacorn Herder stayed in hand across several turns while the bot lost board
presence. Broader development, resource preservation, and movement sequencing
need more work; the results do not establish expert-level Irelia play.

Validation: **76 focused tests passed**, engine TypeScript checking passed,
and `vp pack` passed. The final regression test file was checked again after
review. This revision changed engine strategy and local evaluation tools;
no hosted-flow or browser acceptance claim is made.

The local validation output includes a summary, fixed schedule, and completion
status. Each matchup report has two accompanying full `.json.gz` replay archives.
The final strategy/deck source hash is
`eebe4a90e764533ce2077dd326a4facd040f979310b05cfd9784c9c5fa62d876`.

## Reproduce

The commands below describe the v2 snapshot at commit `243a5752f4`.
The current validation runner targets [v3](expert-bot-v3.md). To run a single
frozen v2 matchup on current code, set `BOT_REFERENCE=v2` in
`tools/bot-tournament.ts`; the archived v2 results remain unchanged.

From `submodules/riftbound/packages/engine`:

```sh
vp test run src/bot.test.ts src/bot-regressions.test.ts src/engine.test.ts src/choices.test.ts src/combat-outcomes.test.ts
vp exec tsc -p tsconfig.json --noEmit
vp pack
BOT_CURRENT=1 BOT_AUDIT=../../reports/expert-oracle/v2/loss-v2-final node tools/bot-audit.ts
node tools/bot-validation.ts
node tools/bot-validation-summary.ts
```

The validation runner uses twelve concurrent local processes. Set
`BOT_VALIDATION_DIR` to preserve an earlier run. For a single matchup:

```sh
BOT_SEEDS=2027 BOT_FIRST_DECK=squirtle-azir BOT_SECOND_DECK=xeno-irelia BOT_BASELINE_NODES=48 BOT_REPORT=/tmp/azir-irelia.json node tools/bot-tournament.ts
```

`BOT_SEAT=p1` or `p2` isolates a seat; `BOT_REFERENCE=v1` uses the frozen full
v1 candidate. The default candidate remains v2. Replay files contain all private
simulation state and belong in local test artifacts.

## Development loss reviewed

The new seed-2027 Yi mirror, expert in p2, ends **0–8**. In this replay the bot
opens with Sabotage instead of developing Pit Rookie, then spends Punch First
on an exhausted Lonely Poro at base. Its temporary Might expires before the
unit can make a standard move. The paired v1 candidate also loses this case. This development evidence led to
a further fix: an exhausted unit at base receives no material-value bonus for
its positive temporary Might modifiers. Combat still uses real Might and reducer
results. A paired test requires Punch First in a fight it can win. The final
policy still loses this seed 0–8. A direct recheck of the full opening position
also still selects Punch First: correcting material value alone does not eliminate
the horizon error. The search can delay an unfavorable opposing turn with a bad
play. The isolated test passes, but the full-position decision remains a known
weakness. Its [replay prefix](../packages/engine/tools/reference/yi-2027-opening.ts)
is retained for future search work. This case remains development evidence,
separate from the fresh-seed validation.

An additional audit found that the intermediate policy still wasted ten Power
in the seed-991 game, mainly while free play triggers awaited target choices.
The old `if (state.prompt) return true` exemption caused this. Free target prompts now need payment demand before the bot recycles runes;
pending-play and variable-Power prompts retain conservative exceptions.
Hidden payments stop requesting Power once one is available. Trash cards only
create demand when the engine grants permission to play them.

The interrupted first development run retains 35 completed games (16 candidate,
19 v1 controls) and all their replays. It is explicitly incomplete and is excluded
from the final win rate. The final schedule uses fresh seeds after these fixes.

## Limits

This remains selective beam search with greedy opposing replies. A no-response
projection is an ordering estimate, not proof that the opponent will pass.
Large target products, dynamic costs, synergies, and long plans remain incomplete.
The tests do not prove competitive human strength, hosted behavior, sideboarding,
or the repository's production promotion standard.
