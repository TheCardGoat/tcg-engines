# @tcg/gundam-bot-bench

Self-play harness, benchmark CLI, and diff tools for iterating on the Gundam bot's candidate-strategy heuristics.

See `.agents/skills/gundam-bot-bench/SKILL.md` for the agent workflow. This
package supplies the deterministic executables that workflow drives.

## Release matches

Run this optional check here with the product codes, review date and seed
base recorded for the release. The monthly run includes the short regression
tests in `src/command-modes.test.ts`.

```sh
vp env exec --node 24 node --experimental-transform-types --no-warnings scripts/release-matches.ts \
  --sets GD06,ST11,ST12,ST13,ST14 --as-of 2026-12-20 --seed-base dec20-starters --from 0 --rounds 8
```

Use released products with enough main deck cards in each color pair.
The script checks deck legality against the dated English constructed
policy. It rotates the cards and opponents and plays both deck orders.
Player one uses `greedy-legal` and player two uses `value-ranked`. A rejected
attempt fails the check even if a fallback later wins. The limit is 1,500
actions per match. The `unused` list records cards missing from the decks.
Inclusion in a deck does not prove that the effect executed.

For `dec20-starters-4-2` keep the same catalog, arguments and policies,
then use `--from 2 --rounds 1`. The last two numbers are the color pair
index and round. Capture the rejected move and the player's legal choices.
Add a test for the exact decision, then compare both deck orders.

## CLIs

```sh
vp run bench -- \
  --p1 greedy-legal --p2 value-ranked \
  --p1-deck ef-starter --p2-deck seed-aggro \
  --matches 100 \
  --out reports/baseline.json
```

```sh
vp run diff -- \
  --baseline reports/baseline.json \
  --candidate reports/candidate.json \
  --for p1 \
  --out reports/diff.json
```

`bench` runs N self-play matches between two registered strategies + decks and emits a JSON report. The report carries summary stats, per-family attempt/success counts, error-code distributions, and a per-match log keyed by deterministic seed.

`diff` compares two reports and emits a JSON delta plus a one-line verdict. Same seed in both reports = same shuffle, so flipped winners are genuine strategy-driven changes (not variance).

`replay` verifies a saved deterministic replay artifact:

```sh
vp run replay -- --path reports/replay.json
```

`ui-bench` drives the simulator UI with a bot strategy while mirroring the same commands through a headless runtime. It is intended to cover every engine bot candidate family through real UI controls; adding a new engine move should be paired with a ui-bench handler.

```sh
vp run ui-bench -- \
  --base-url http://127.0.0.1:5193/gundam/simulator \
  --p1 greedy-legal --p2 greedy-legal \
  --seed bot-bench-ui --max-actions 300
```

The example uses the simulator started with `pnpm run dev:multi-game-sim`
from the repository root. Supply the mounted simulator URL for other hosts.
Use Node 24 for the driver. The example runs until the match ends and fails
if it reaches the action limit first. The driver checks the active player,
state number, phase, step and end status against a second engine instance.

In the private checkout, `vp run ui-bench:docker` builds the standalone
simulator image with its benchmark page enabled, binds it to loopback and
stops the container after the run. Set `BOT_BENCH_UI_PORT` to change the
default port of 3000. The regular image leaves the benchmark page disabled.
The public checkout supports the local `ui-bench` command above.

## Why `--experimental-transform-types`?

The bench scripts run via `node --experimental-transform-types --no-warnings` (see `package.json#scripts`). Some repo tooling uses `--experimental-strip-types`, which only erases type annotations. The engine's `MatchRuntime` and `GundamPlayerActions` use TypeScript parameter properties (`constructor(protected readonly runtime: MatchRuntime, …)`), and Node's strip-only mode rejects those at parse time. `--experimental-transform-types` actually transforms the syntax, so it accepts parameter properties.

Prefer `vp run bench` / `vp run diff` over invoking node directly — the wrapper passes the right flag.

## Adding a strategy

Add the strategy module to `packages/engine/src/automation/`, re-export from the engine, then register it in `src/strategies.ts`. The skill walks through every step.

## Adding a deck

Add the decklist to `tools/bot-bench/src/decks/`, then add the id to `BenchDeckId` + `REGISTERED_DECKS` in `src/runtime.ts`.

## Reports

`reports/` is gitignored. Commit only the small `diff-*.json` outputs when needed for a PR — full match reports are reproducible from the strategy + deck + seed base.
