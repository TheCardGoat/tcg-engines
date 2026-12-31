# Lorcana match runtime

This runtime belongs to [`@tcg/lorcana-engine`](../../../package.json).
The engine uses [`#core`](../index.ts) for internal imports. Applications
use [the engine entry point](../../index.ts) or a named export from the
package manifest. For test harnesses, see [testing](../../testing/index.ts).

## Follow a move

1. [`MatchRuntime`](match-runtime.ts) owns the current state, configuration
   and static resources. Match state includes game data in `G` and runtime
   data in `ctx`. Pass the player's identity, actor role and previous state
   ID through the command boundary.
2. [Validation](match-runtime.validation.ts) checks a command against the
   current state. Enumeration provides possible moves. A client selection
   still needs validation when it reaches the runtime.
3. `processCommand` uses the caller's timestamp to settle enabled clocks
   before [command execution](match-runtime.commands.ts). Trace changes in
   [flow](match-runtime.flow.ts), [priority](match-runtime.priority.ts),
   [zones](match-runtime.zone-apis.ts) and [time](match-runtime.time-apis.ts).
4. Use `getFilteredView` or `getProjectedBoardView` for the relevant viewer.
   Check the [view filter](view-filter.ts) when adding hidden information.
   Use [log projections](match-runtime.logs.ts) for the corresponding history.

## Restoring a match

Keep the match state together with the value from `createRuntimeSnapshot()`.
The snapshot records history lengths, the next event sequence number and
the end of the game. `restoreState` takes the state and the snapshot as
separate arguments. Test both seats after a restore, including hidden zones.

## Focused tests

From the engine package, run the tests for [viewer visibility](view-filter.test.ts)
and [patch capture](match-runtime.patches.test.ts).

```sh
bun test src/core/runtime/view-filter.test.ts src/core/runtime/match-runtime.patches.test.ts
```

Keep these tests independent of the card package. Real cards and the
multiplayer test engine can run together in the [simulator fixtures](../../../../../../../agnostic-simulator/packages/lorcana/fixture-tools/src/testing/).
