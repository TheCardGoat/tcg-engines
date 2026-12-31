# Riftbound test authoring and fluency review

Reviewed on 2026-10-30. This review compares test APIs and authoring patterns.
It does not measure rules coverage or run the other games' suites.

## Comparison

| Game | Current test API | Useful pattern |
| --- | --- | --- |
| Alpha Clash | [`Spec` and player drivers](../alpha-clash/packages/engine/src/testing/test-engine.ts) | Named card references, player actions, explicit resolution policies. |
| Flesh and Blood | [Engine](../flesh-and-blood/packages/engine/src/testing/test-engine.ts) and [player handles](../flesh-and-blood/packages/engine/src/testing/player-handle.ts) | Hero-scoped actions, typed decisions, card references, rejection helpers. Automatic assists are configurable. |
| Grand Archive | [Engine and player handles](../grand-archive/packages/engine/src/testing/test-engine.ts) | Production-runtime commands, strict references, a stack drain that reports why it stopped. |
| Gundam | [Engine and player actions](../gundam/packages/engine/src/gundam/testing/test-engine.ts) | Player-scoped actions, card definitions in fixtures, fluent success assertions. |
| Lorcana | [Multiplayer test engine](../lorcana/packages/lorcana/lorcana-engine/src/testing/lorcana-multiplayer-test-engine.ts) | Player-specific drivers and views. Setup and synchronization add more ceremony. |
| One Piece | [Engine](../one-piece/packages/engine/src/testing/test-engine.ts) and [player driver](../one-piece/packages/engine/src/testing/test-player.ts) | Seat-scoped verbs, named references, choice helpers. Some helpers accept leading optional prompts automatically. |
| Cyberpunk | [Test engine](../cyberpunk/packages/engine/src/testing/test-engine.ts) | Domain verbs such as play, attach, and attack, with typed command failures. Many actions use engine methods with player options. |
| Star Wars Unlimited | [Test engine](../star-wars-unlimited/packages/engine/src/testing/test-engine.ts) | Card references and fluent observations such as zone, exhaustion, and effective power. |
| Riftbound, before this change | [`RiftboundTestEngine`](packages/engine/src/test-engine.ts) | Sound public-reducer boundary, but most scenarios construct command payloads and repeat flow loops. |

Riftbound's baseline passed **5,295 engine cases in 402 files**. It had 5,331
`.act(...)` calls, 375 local `settle` functions, and no skipped/todo cases or
`as any` casts in those files. This is evidence of an authoring gap, not evidence
that its rules coverage is worse than the other games.

The change adopts player verbs across those 402 scenario files, replaces 365
generic flow loops with one shared implementation, and strengthens 1,272 direct
rejection checks to verify unchanged input and returned state. The original
suite/test registrations and parameter tables are retained. Ten local `settle`
functions remain because they test serialization, operate on raw states, or make
scenario-specific decisions such as token placement or damage order.
Raw `.act(...)` calls fall from 5,331 to 636; the remainder includes command-boundary
tests and scenario-specific command drivers.

Two helper defects were also corrected: negative/fractional resource counts could
consume unintended runes, and a rejected probe returned a reference to internal
state. Resource counts are now validated before use; probe results are isolated
snapshots. New regression tests cover these boundaries.

The final checks also exposed eager searches over the lazy action-suggestion
stream. These could time out under concurrent test load. Fifty-two `.some`/`.find`
searches now stop at the first match, and the expensive existence checks in
split-damage, Elder Dragon, and Isolate scenarios use the same lazy path. The
test time limits are unchanged.

For module ownership and production boundaries, see [headless engine engineering](docs/engineering.md).

## Arrange, act, assert

Use named catalog definitions in fixtures and actions. Use exact instance IDs
when a scenario has multiple copies. Fixture setup is the only place that
directly arranges state; actions use the production `applyAction` reducer.

```ts
const lecturingYordle = getGameplayCard("ogn-087-298");
const calmRune = getGameplayCard("ogn-042-298");
const game = new RiftboundTestEngine({
  p1: {
    hand: [lecturingYordle],
    board: Array.from({ length: 3 }, () => ({ cardId: calmRune })),
  },
});
const p1 = game.playerOne;

p1.energy(3).play(lecturingYordle);

expect(p1.card(lecturingYordle, "board")).toMatchObject({
  location: "p1:base",
  ready: false,
});
expect(p1.state.hand).toHaveLength(0); // The draw trigger has not resolved.
expect(game.settle()).toEqual({ reason: "idle" });
expect(p1.state.hand).toHaveLength(1);
```

- `playerOne` / `playerTwo` bind the actor. Use `asPlayer(player)` for a dynamic actor.
- Actions do not generate resources, pass priority, accept optional effects, or
  resolve chains automatically. A successful action returns its player handle
  for chaining; a rejected action throws with the command and game context.
- `play`, `activate`, `move`, `hide`, and choice helpers use options derived from
  the production action types. Targets and cost selections remain explicit
  instance IDs. The harness does not duplicate legality rules.
- Definition lookup fails if there are multiple matching instances. Use
  `game.ids(player, definitionId, zone)` to obtain the copies, then select an
  exact ID. Existing `game.id` retains its legacy first-match behavior; prefer
  the strict player helper for new tests.
- `game.card(instanceId)`, `player.card(ref, zone)`, and `player.state` return
  isolated snapshots. `game.might(instanceId)` and `player.might(ref)` read the
  production derived value. Keep full `game.state` reads for serialization,
  projections, pending execution, and other state-boundary assertions.

## Shared resource fixtures

The 2026-11-01 cleanup replaces 52 duplicate engine rune maps and their matching
resource factories with shared fixtures. Nine fixture boundary cases cover
counts, domain selection, independent objects, and explicit public payments.

Use `runeBoard(count, domains?)` instead of a local rune map and resource factory.
The count is the number of runes per domain. The default includes all six domains
in the established fury, calm, mind, body, chaos, order sequence. Pass a domain
list when the scenario needs fewer domains:

```ts
const game = new RiftboundTestEngine({
  p1: { board: runeBoard(3, ["body", "mind"]) },
});
game.playerOne.energy(2).power(testRunes.body, 1);
```

`testRunes` contains stable catalog IDs for explicit payments. `runeBoard` only
arranges fresh fixture objects. It does not generate energy, recycle runes,
select a cost domain, play cards, or change priority. Invalid counts and duplicate
domains fail before fixture construction. Keep cost choices and special payment
policies visible in the scenario; do not infer them from printed card costs.

## Keep decisions visible

`game.settle()` passes priority to resolve chains and returns one of:

- `{ reason: "idle" }`: no work remains in the selected flow scope.
- `{ reason: "prompt", prompt }`: a player must choose.
- `{ reason: "winner", winner }`: the game has finished.

By default it stops at every prompt, including simultaneous trigger order, and
does not advance an otherwise empty showdown. Use an explicit scenario policy:

```ts
game.settle({ triggerOrder: "listed" });
game.settle({ showdown: true }); // Stops before assigning combat damage.
```

Only `triggerOrder: "listed"` chooses an order automatically. Tests about order
must instead call `player.orderTriggers(ids)` with their intended sequence.
Targets, optional payments, modes, token locations, and damage assignments always
remain player decisions. A bounded action limit fails with context if work does
not settle. `resolveChain()` remains the chain-only convenience method.

For rejected commands, prefer:

```ts
const before = game.state;
game.playerTwo.expectFailure({ type: "endTurn" }, /expected rule error/);
expect(game.state).toEqual(before);
```

Use an actual expected error for the scenario. The helper checks rejection and
unchanged serialized state, including resource pools, RNG, history, and prompts.
It can match an exact error string or a regular expression. `attempt` is a
non-committing probe for tests of the reducer boundary, including valid commands.
Raw commands remain appropriate for malformed payloads, replay/serialization,
and command enumeration tests.

For an existence check, use `player.hasSuggestedAction(predicate)`. Use
`player.findSuggestedAction(predicate)` when the test needs the matching command.
The standalone `hasSuggestedAction(state, player, predicate)` and
`findSuggestedAction(state, player, predicate)` also support serialized snapshots.
Materialize the full suggestion stream only when the test checks the full set;
`[...suggestedActions(...)].some(...)` or `.find(...)` enumerates all candidates
before it searches.

## Checks

After installing this workspace's dependencies, run checks from the owner:

```sh
cd submodules/riftbound/packages/engine
vp test run src/test-engine.test.ts
pnpm run check-types
pnpm run test

cd ../cards
pnpm run check-types
pnpm run test
```

The cards package now contains the moved card-local scenarios; shared rules
scenarios remain in the engine package. Both test configurations resolve card
and runtime type definitions from source, so a stale bundle cannot hide an edit.
No application server is needed. These checks do not prove simulator or hosted
match behavior, and this change does not close the rules audit in
[`docs/engine.md`](docs/engine.md).

Validation for this change: **3,390 engine tests** (202 files) and **1,944 card
tests** (203 files) passed, including 21 new harness cases. Both package type
checks and formatting checks passed. The full suites ran one package at a time;
their existing five-second case limits were retained. An AST comparison also
confirmed that all 4,899 original suite/test registrations and their parameter
tables remain unchanged across the 402 original scenario files.
