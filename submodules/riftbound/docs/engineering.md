# Headless engine engineering

The engine accepts explicit player decisions and returns serializable state.
Its tests must describe those decisions without duplicating engine rules.

## Module ownership

| Module | Responsibility |
| --- | --- |
| `reducer.ts` | Validate and dispatch public commands; commit or reject an atomic transition. |
| `turn-tasks.ts` | Turn start, queued phases, expiration, and turn advancement. |
| `combat.ts` | Showdown staging, damage assignment, combat outcome, and control changes. |
| `runtime.ts` | Effect execution, events, zone transitions, and derived-state refresh. |
| `resource-payment.ts` | Allocate and spend restricted and general resource pools. It has no runtime dependency. |
| `legality.ts` | Shared rejection error and assertion, independent of execution. |
| `execution.ts` | Suspend and resume explicit replacement decisions from a checkpoint. |
| `queries.ts` | Read card properties and legal candidates. |
| `view.ts` | Build isolated player and spectator projections through an explicit allowlist. |
| `test-engine.ts`, `test-player.ts` | Arrange fixtures and execute public commands with readable player verbs. |
| `test-fixtures.ts` | Pure reusable fixture data. It must not pay costs or choose actions. |

Keep internal modules out of the public export surface unless consumers need
them. Extract a subsystem when it has a clear responsibility; avoid moving code
into generic utility files or introducing new import cycles.

Event emission keeps the event identity and subject as leading arguments.
Additional context uses named `EmitOptions` fields, such as `cause`, `movement`,
and `drawBatch`. Do not add positional metadata slots. The queued task dispatcher
must check all `Task` variants at compile time and reject an empty task queue.

## Contracts to preserve

- `applyAction` must leave its input unchanged, including on rejection. Unexpected
  implementation errors must remain errors, rather than become legal rejections.
- Recorded commands and a seed must reproduce the same state. Replacement
  checkpoints and choices must survive JSON serialization.
- Projections must not expose another player's private information or share
  mutable objects with authoritative state.
- Card behavior belongs to canonical definitions. Imported text and provenance
  remain separate. Unknown or unsupported behavior must fail explicitly.
- Shared test helpers may arrange data and execute explicit commands. They must
  not silently select targets, pay optional costs, or resolve player choices.
- Existence searches over suggested actions must stop at the first match. Full
  enumeration is appropriate only when the complete result is under test.

See [test authoring](../TESTING.md) for fixture and player command examples and
[engine rules](engine.md) for source-backed behavior and known interpretation
limits.

## Verification scope

Run checks from the owning package. No platform services are needed for these
headless changes.

```sh
cd submodules/riftbound/packages/engine
vp test run src/view-isolation.test.ts src/test-fixtures.test.ts src/test-engine.test.ts
pnpm run check-types
```

For changes to shared lifecycle or payment code, run its public-action scenario
tests. If shared helpers or engine modules affect most card scenarios, run both
complete engine and cards suites, one package at a time. Retain normal test
timeouts. Then build both affected packages to verify their exported bundles.

These checks establish local behavior and package integrity. They do not verify
hosted matches, deployment, network authorization, or every official ruling.

## Engineering review, 2026-11-01

The review separated turn, combat, payment, and rejection responsibilities and
replaced positional event metadata with named fields. It also fixed a projection
alias: changing a pending-play cost in a player or spectator view could change
authoritative state. Three regression cases first reproduced that defect and
then passed with isolated cost objects.

Card tests now use player verbs for 2,671 former raw command calls. Another 640
rejection checks verify unchanged state. Shared helpers replace 181 generic
settle loops and 136 full-domain rune factories in the cards package, plus rune
setup in 52 engine test files. Twenty card action searches stop at their first
match. Scenario-specific decisions remain explicit; the Endless Riches death
replacement loop was restored after regression testing caught its removal.

Independent syntax-tree checks retained all 10,406 original test and suite
registrations and parameter tables. They also verified 3,182 card command
payloads and all 39 event calls, including actor, order, and metadata. The card
registry's existing guards reject missing, duplicate, and unknown printings;
this review did not change authored card behavior.

Final regression runs passed with two workers and unchanged case timeouts:
5,451 engine tests in 307 files and 4,457 card tests in 1,100 files. Both package
type checks and builds passed. Changed TypeScript files passed formatting and
the final diff passed whitespace checks. These results cover the local headless
scope only.
