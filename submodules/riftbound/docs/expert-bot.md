# Riftbound expert bot

## How this repository builds bots

Game engines own the legal moves, simulations, and game-specific evaluation.
Cyberpunk's `automation/strategy-registry.ts` currently maps its Recommended
option to Expert with `informationPolicy: oracle`. Its expert searches action
sequences, models opposing replies, tracks cycles, and reserves simulation work
for checking leading lines. Its older comparison document describes an earlier
promotion state; the current registry is the source for the default.

The agnostic simulator runs decisions in Web Workers. `agent-core` is a separate
LLM/tool runner, not the heuristic search implementation. `bot-core` supplies
strategy metadata, information policies, paired schedules, failure categories,
and promotion checks. `bot-lab` currently registers five games, not Riftbound.
Production promotion requires a much larger evaluation (at least 200 blocks).
A small local benchmark does not satisfy that requirement.

Before this change, Riftbound practice selected the first entry from the engine's
lazy `suggestedActions` stream. That stream is a useful legal fallback, but its
order is not a strategy. For example, it can commit all ready units to one field
and spend resources without considering the opposing hand.

## Implementation

`packages/engine/src/bot.ts` provides `decideRiftboundExpert(state, options)`.
The function returns an action plus the evaluation, simulation count, opponent
simulation count, planning depth, and budget status. Its strategy ID is
`expert-oracle-v11` and its information policy is `oracle`.

Version 11 lets Riven stage a spare attacker while ahead, Lillia reinforce a threatened permanent holder, and Vex account for opposing attack strength when judging a hold. Its opening exchanges can keep an early attacker and a response. The replay study includes the first changed moves, final scores and paired outcomes on fresh shuffles. [Study of the 19 opposing holds](nineteen-hold-losses.md)

Version 10 limits and extends the earlier deck plans. Lillia review compares a payable Sprite and combat spell before committing a lone permanent to one field. When an opposing hold would win, quick Lillia can protect its last ready Sprite with Twilight Shroud and Flow, then test combat and the next hold.

Version 9 introduced the initial hold changes. Riven’s quick pilot keeps early attackers and Blade carriers. Its review pilot
can spend Gold on The Good Stuff. Both can use a field discount to play the
chosen champion. Lillia can keep a permanent holder while a Sprite fights
twice and use its last attacker against the stronger of two fields. Vex can
give a second holder Boots to reach an empty field. In review, it checks what
a known Switcheroo could do before choosing a destination for Charm. The
[study of the 37 remaining hold losses](#archived-studies) includes
the revised openings, both search profiles and the native replays.

Version 8 lets Riven equip Blade of the Exile to contest the other field and
direct Discipline to its own attacker. Lillia can fund a ready Sprite, preserve
its last attacker and send two Sprites together after Invigorating Bloom.
The review pilot waits longer to spend on Sprites when it has permanent units.
Vex can take an empty field with Sneaky Deckhand, return a holder with Rebuke
and reach the other field with Boots of Swiftness or a unit kept at base. Both
search profiles use these plays. [Opposing hold study](#archived-studies)

Version 7 uses the native price for Riven’s Baron play and takes Gold when
Reckless Innovator’s draw cannot be funded. Lillia can develop Frigid Jewel
before combat and exchange a temporary defender for a permanent one. Vex can
empower Steel Paws or play Sneaky Deckhand directly to the last open field.
All three pilots check for a winning move before spending resources.
[Three-deck replay study](#archived-studies)

Version 6 compares the timing of winning holds, stages attackers for the
opposing field and tests removal before committing units to combat. It also
plans equipment, concealment and ready Sprites for the November Standard
decks. The [loss review and paired results](#archived-studies) include
the original losses, revised winning lines and remaining losses for every deck.

Version 5 repairs complete Alpha Strike funding and resolution, unopposed pump
cycling, and unequal turn horizons that could skip development. See the
[v5 repair and validation report](expert-bot-v5.md).

Version 4 values unit development beyond the short search horizon, projects legal
declines of optional triggers, preserves completed plans and root-action diversity,
and checks quiet unfinished plans through turn cleanup. See the
[remaining Irelia–Yi loss analysis](expert-bot-v4.md).

The [integrated validation](expert-bot-integrated-v4.md) verifies fresh paired
tournament traces and browser play after the main merge. It also records an
unfixed review-mode missed win and two remaining opening concerns. Tournament
wins alone do not clear those findings.

Version 3 groups each intended action with its real resource-payment prefix,
and checks whether a quiet play loses value when its temporary benefit expires.
Projected wins also receive the same timing adjustment as immediate wins.
See the [Irelia analysis and paired validation](expert-bot-v3.md).

Version 2 added a bounded no-response projection of pending chains and combat.
The evaluator prices the resulting deaths and points after passing and assigning
damage through the real reducer. It stops at other choices instead of inventing
a choice. These projection calls share the same node budget. They only guide
search ordering; the normal search still considers opposing responses.

The default limits are 2,048 reducer calls, beam width 4, a planning horizon of
10 planning edges, and 48 candidate attempts per position. Thirty percent of the node
budget is reserved for up to six continuation edges per finalist. Opponent
nodes select their best immediate reply; own nodes retain promising lines.
These are selective beam search and greedy opposing replies, not exhaustive
minimax. Invalid candidate commands also consume the node budget. The limits
bound reducer calls, not wall time or all work inside a command/generator.

All simulations use `applyAction`. The bot cannot change legality, pay costs
for free, bypass prompts, or invent points. It reads authoritative state,
including both hands, hidden cards, deck order, and seeded future draws. It does
not modify the input. Player and spectator projections are unchanged.

Terminal scores prefer winning on the current turn over a later hold. This
uses turn distance before action count because an immediate conquest can need
more priority passes than ending the turn.

The evaluator values points and final-point threats, occupied battlefields,
unit Might and readiness, cards in hand, and rune capacity. Recycled runes have
a future cost. Floating Energy has no bonus over a ready rune. Pending cards on
the chain retain estimated value while waiting for resolution. Hand evaluation
favours affordable units and an opening curve. These are authored weights;
there is no claim that they are trained or optimal.

Candidates include the engine's prompt/target/cost choices, funded actions,
partial movement groups, recalls, and alternative combat casualty orders.
Outside prompts, each resource payment must fund an intended action. During
prompts, rune recycling needs an outstanding compatible Power cost in a known
card, ability, or battlefield, with enough available Energy for a static cost.
Discarded cards contribute only when the engine permits playing them from trash;
already-resolving cards do not create speculative printed-cost demand.
Prompt costs, dynamic Power effects, Hidden,
and Deflect keep conservative exceptions. This prevents spending permanent
resources merely to push bad outcomes beyond the planning horizon.
The engine checks every candidate. Repeated positions within a line are rejected;
the append-only event log is excluded from cycle keys, but rule history is kept.
Enumeration is bounded and incomplete: large target products, arbitrary army
subsets, trigger permutations, and resource allocations can be omitted.

The local **You versus bot** page uses the expert in a dedicated worker, with a
visible full-information disclosure. The **Bot versus bot** inspection page uses the separate review planner.
The headless runner compares the ordinary expert against a first-suggested
baseline or a frozen shallow oracle. Hosted routing, transport, and production promotion are outside this
change.

## Archived studies

The public mirror contains snapshots. The original reports require the
integration repository at `f478456ef11e084329befc5b207f4426e7eb2976`.
For example, read the version 9 study from a checkout with that history.

```sh
git show f478456ef11e084329befc5b207f4426e7eb2976:submodules/riftbound/docs/remaining-hold-losses.md
```

| Expert version | Study file |
| --- | --- |
| 6 | `november-loss-review.md` |
| 7 | `riven-lillia-vex-losses.md` |
| 8 | `opposing-hold-losses.md` |
| 9 | `remaining-hold-losses.md` |
| 11 | `nineteen-hold-losses.md` under “Replay and verification” |

The [version 11 findings](nineteen-hold-losses.md) are also in this checkout.

## Rules and published decks

Sources checked on 31 October 2026:

- [Riot Rules Hub](https://playriftbound.com/en-us/rules-hub/), with the current
  Core Rules and constructed ban list.
- [Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf),
  rules 468–474: control, combat completion, scoring once per battlefield per
  turn, and the final-point restriction on conquest. The bot uses the engine's
  actual result, not a prediction that every conquest is a point.
- [Riot's Singapore decks](https://playriftbound.com/en-us/news/organizedplay/singapores-top-decks/),
  published 9 September 2026: Gorica's Akali and Ekpilot's Master Yi.
  These are historical tournament lists, not a claim about the current best deck.

`packages/engine/tools/bot-decks.ts` records the two game-one lists: 39 main
cards plus the chosen champion, 12 runes, and three battlefields each. Alternate
art normalizes to the existing official executable definition. Sideboards are
not used; this benchmark does not simulate a match with sideboarding. The local
engine validates both lists and rejects unsupported definitions. No new card
behavior was imported from a community site.

Akali tests protection, equipment, and moving units out of showdowns. Master Yi
tests unit development, combat tricks, and efficient attacks. The benchmark
covers all ordered deck pairs, including mirrors, with the expert in each seat.
Both legs use the same deck order and seed. A second control uses the same oracle
and evaluator with a much smaller budget (`maxNodes: 48`, `depth: 1`, `beamWidth: 1`).
This separates some of the planning benefit from private-information access.

## Reproduce

Run commands in `submodules/riftbound/packages/engine`. Build the cards package
first when its source changed: `vp pack` in `../cards`. The runner imports engine
source and the built cards package.

```sh
vp test run src/bot.test.ts src/bot-regressions.test.ts src/engine.test.ts src/choices.test.ts src/combat-outcomes.test.ts
vp exec tsc -p tsconfig.json --noEmit
node tools/bot-validation.ts
node tools/bot-validation-summary.ts
```

`tools/bot-tournament.ts` supports `BOT_NODES`, `BOT_ACTION_LIMIT`, and
`BOT_REPORT` for run limits and output. `BOT_FIRST_DECK`, `BOT_SECOND_DECK`, and
`BOT_SEAT` isolate a smaller run. `BOT_REFERENCE=v1` preserves the old candidate;
the shallow comparison policy is frozen at v1. Reports include deck pair, seat, seed, scores, outcome, action
count, decision latency, exact replay equality, trace hash, and a hash of the
strategy and deck fixtures. Each game is replayed through the real engine.
Illegal moves, repeated positions, unfinished games, and replay mismatches are
failures, never wins. Failure traces contain full private state and stay local.

Tactical tests cover the final point, preventing a winning enemy hold, avoiding
a losing attack, resource sequencing, combat casualties, deterministic choices,
input immutability, private projections, and published deck validity. Engine
tests also retain the published Master Yi second-seat resource regression.
The same position previously recycled Body runes when only Calm Power was
needed. The corrected policy plays the unit and preserves its rune capacity.
Local UI tests cover human/bot turn ownership, confirmations, cancellation,
reset, and a complete game. The full UI loop substitutes the fast legal policy
at the expert decision boundary; search strength and full-strength replay
checks run in the engine benchmark. The opening interaction tests and browser
checks use the real expert. Browser checks exercise its worker and disclosure.

## Results and limits

Initial v1 local run, 31 October 2026, default 2,048-node budget:

| Comparison | Seed | Wins | Normal endings | Exact replays | Failures |
| --- | --- | --- | --- | --- | --- |
| First-suggested policy | 119 | 8/8 | 8/8 | 8/8 | 0 |
| Shallow full-information oracle | 991 | 7/8 | 8/8 | 8/8 | 0 |

Each row contains all four ordered pairs of the two published decks, in both
strategy seats. The control loss was Master Yi versus Master Yi with the expert
in the first seat, ending 5–8. Reported per-game 95th-percentile decision times
span approximately 0.8–4.3 seconds on this machine while comparison jobs ran
concurrently. This is a local observation, not a latency guarantee.

Validation passed: 68 focused engine tests, 10 simulator/practice tests, engine
and Riftbound simulator type checks, the engine package build, and the isolated
Riftbound browser build. The browser build reports existing large-chunk and
mixed static/dynamic import warnings. The real browser worker completed the
opening choice and developed a unit while preserving the human response window
and hiding the opponent's hand.

See the [baseline report](../reports/expert-oracle/holdout.json) and
[oracle control report](../reports/expert-oracle/control.json). These small local
runs are regression and development evidence. They do not establish tournament
strength, cover the whole card pool, or qualify this strategy for production
promotion. The opponent policy is selective, card synergy weights remain
coarse, and future validation should include more archetypes and expert human
review of losing lines.


## Version 2 loss audit and broader validation

See [the v2 analysis](expert-bot-v2.md) for the exact losing replay, the two
confirmed decision defects, the fixed-seed schedule, and the expanded results.
The v1 tables above remain historical evidence, not results for the new policy.

The ordinary expert uses v4 funded-action search. The optional `reviewSafety`
planner keeps its separate native payment-path and tactical checks from main.
The tournament comparisons in [the v4 report](expert-bot-v4.md) use the ordinary
expert; they are not measurements of review mode or hosted matches.
