# Simulator E2E Harness

## TL;DR

Playwright + POM-based end-to-end tests for the Cyberpunk simulator. Every
action is driven through rendered UI controls, and assertions read visible DOM
state. Direct Cyberpunk engine state belongs in engine or jsdom integration
tests, not Playwright.

## Quickstart

```sh
pnpm run check-types # app, Playwright config, specs and card tests
pnpm e2e:install     # install Chromium, Firefox, WebKit and their dependencies
pnpm e2e             # headless run
pnpm e2e:ui          # Playwright UI mode
```

The Playwright dev server boots `vp dev --port 5193` automatically (see
[../playwright.config.ts](../playwright.config.ts)). On macOS, browser
binaries are cached at `~/Library/Caches/ms-playwright`.

Use `vp dev` for the Cyberpunk harness. It uses the development-only
`window.__cyberpunkSimulator` bridge to wait for the fixture, switch seats
and inspect the dispatch log.

## Architecture

```
e2e/
  poms/
    CyberpunkPlaywrightHarnessClient.ts  # Playwright factory + harness client
  specs/
    root-fixtures/                        # interaction and layout tests for selected fixtures
    root-fixtures-pom.spec.ts             # structural smoke tests for every fixture
    two-turns.spec.ts                     # full SETUP → MULLIGAN → 4 half-turns flow
    retail-card-catalog.spec.ts           # verify the catalog and load every assigned scenario
    main-routes.spec.ts                   # route / navigation smoke tests
    ...
  tsconfig.json                           # also checks Playwright config and card-tests
```

Use Playwright for routing, complete interactions and layout checks that
need a browser. Use unit tests or jsdom for animation plans and resolvers.

Start a classic Cyberpunk board with `createPlaywrightCyberpunkSimulatorPom`.

```ts
import { test, expect } from "@playwright/test";
import { createPlaywrightCyberpunkSimulatorPom } from "@e2e/poms/CyberpunkPlaywrightHarnessClient";

test("my flow", async ({ page }) => {
  const pom = await createPlaywrightCyberpunkSimulatorPom(page, {
    fixture: { scenarioId: "openingMain" },
  });

  await pom.expectHandSize("p1", 3);
});
```

The factory:

1. Navigates to `/cyberpunk/simulator/tests/${scenarioId}?ui=v1&ai=off&auto-advance-attack=off`.
2. Builds a `CyberpunkSimulatorPom` backed by `PlaywrightDomDriver` and `PlaywrightCyberpunkHarnessClient`.
3. Waits for the board to accept input and checks the rendered structure.

For a V2 interaction, open the fixture with `?ui=v2` and wait for
`cyberpunk-board-v2`. V2 uses a single board. The classic page object
expects a separate board for each seat.

## Actions

Drive actions through the controls that a player uses. These include the
card menu, choice prompts, the board and the shared `InteractionPanel`.
The Playwright driver waits after clicks until input is ready and the
animation phase is idle. After a raw Playwright action that commits a
move, call `waitForCyberpunkInput(page)` before issuing the next one.

The interaction panel exposes these selectors.

- `data-move-command` selectors for the interaction card,
- `data-testid="interaction-candidate:${interactionId}:${entityId}"` for candidates,
- `data-testid="choice-chip:${optionId}"` for option chips,
- `data-testid="interaction-submit:${interactionId}"` for the submit button.

Keep engine operations and hidden card identities out of browser tests.
Use an engine or jsdom test when you need access to them.

## Visible Assertions

Use Playwright locators for changing elements. Use the POM to check stable
board state. If an assertion requires hidden cards, private prompts,
or raw engine fields, move it to `submodules/cyberpunk` engine tests or a jsdom
integration test.

## POM reference

All helpers live on `CyberpunkSimulatorPom`
([src/games/cyberpunk/testing/cyberpunk-simulator-pom.ts](../src/games/cyberpunk/testing/cyberpunk-simulator-pom.ts)).

### Navigation / factory

| Helper                                                                     | What it does                                            |
| -------------------------------------------------------------------------- | ------------------------------------------------------- |
| `createPlaywrightCyberpunkSimulatorPom(page, { fixture: { scenarioId } })` | Navigates to the fixture and returns a ready POM.       |
| `pom.waitForReady()`                                                       | Waits for the simulator bridge and the rendered board.  |
| `pom.takeControl(player)`                                                  | Flips the human seat to the side that maps to `player`. |

### UI-driven moves

| Helper                                             | Move command                 |
| -------------------------------------------------- | ---------------------------- |
| `pom.mulligan(as)`                                 | `cyberpunk.mulligan`         |
| `pom.keepHand(as)`                                 | `cyberpunk.keepHand`         |
| `pom.passPhase(as)`                                | `cyberpunk.passPhase`        |
| `pom.gainGig(dieId, as)`                           | `cyberpunk.gainGig`          |
| `pom.playCardFromHand(cardOrRef, as)`              | `cyberpunk.playCard`         |
| `pom.attachGearFromHand(gearId, attachToId, as)`   | `cyberpunk.playCard`         |
| `pom.goSolo(cardOrRef, as)`                        | `cyberpunk.goSolo`           |
| `pom.callLegend(legendId, as)`                     | `cyberpunk.callLegend`       |
| `pom.attackRival(attackerId, as)`                  | `cyberpunk.attackRival`      |
| `pom.attackUnit(attackerId, defenderId, as)`       | `cyberpunk.attackUnit`       |
| `pom.useBlocker(blockerId, as)`                    | `cyberpunk.useBlocker`       |
| `pom.resolveAttack(as, { pass?, gigIdsToSteal? })` | `cyberpunk.resolveAttack`    |
| `pom.resolveStealGigs(dieIds, as)`                 | `cyberpunk.resolveStealGigs` |

### State and dispatch checks

Read the rendered board with methods such as `getPhase()`,
`getCardsInZone(zone, player)` and `getPendingChoiceType(player)`.
Use `expectHandSize`, `expectFieldSize` and `expectEddies` to verify the result.
A face-down Legend has a slot and no visible card identity. Use its index
until the player reveals it.

Use `clearDispatchLog()` to start a new sequence. `expectLastDispatch`
compares the specified fields of the latest action. Inspect
`getDispatchLog()` for sequences and list-valued arguments.

## `data-testid` conventions

The shared `InteractionPanel` exposes:

| Testid                                    | Meaning                           |
| ----------------------------------------- | --------------------------------- |
| `interaction-card:${id}`                  | A single move/interaction card    |
| `interaction-candidate:${id}:${entityId}` | Selectable candidate button       |
| `interaction-payment:${id}:${entityId}`   | Payment selection button          |
| `interaction-order:${id}:${entityId}`     | Ordering selection button         |
| `interaction-submit:${id}`                | Submit button for the interaction |
| `choice-chip:${optionId}`                 | Boolean / option chip             |

Board zones are selected via `data-zone-id` inside the active shell:

| Zone id                           | Purpose         |
| --------------------------------- | --------------- |
| `p-hand` / `opp-hand`             | Hand zone       |
| `p-field` / `opp-field`           | Field zone      |
| `p-legendArea` / `opp-legendArea` | Legends zone    |
| `p-fixer` / `opp-fixer`           | Fixer dice zone |
| `p-gigArea` / `opp-gigArea`       | Gig dice row    |
| `p-eddieArea` / `opp-eddieArea`   | Eddies zone     |
| `p-trash` / `opp-trash`           | Trash zone      |

Cards and dice inside zones carry `data-testid="card"` and `data-card-kind`.

## Determinism

Every scenario in [the Cyberpunk fixtures](../src/games/cyberpunk/engine/fixtures/scenarios/index.ts)
pins its own seed via the [`SCENARIO_SEEDS` map](../src/games/cyberpunk/engine/fixtures/scenarios/shared.ts). `createMatchState` defaults
to a stable `"default"` seed (no `Date.now()`), so reloading the same fixture
produces identical state.

The fixture factory disables AI and automatic attack advancement. This
lets the test choose when to respond to a prompt.

## Adding a new spec — checklist

1. Branch off `main`.
2. If the flow needs a new starting state, add a fixture entry to
   [the Cyberpunk fixtures](../src/games/cyberpunk/engine/fixtures/scenarios/index.ts)
   and pin a seed in `SCENARIO_SEEDS`.
3. Create `e2e/specs/your-flow.spec.ts` and import from `@playwright/test`:
   ```ts
   import { test, expect } from "@playwright/test";
   import { createPlaywrightCyberpunkSimulatorPom } from "@e2e/poms/CyberpunkPlaywrightHarnessClient";
   ```
4. Use the factory inside your test:
   ```ts
   test("my flow", async ({ page }) => {
     const pom = await createPlaywrightCyberpunkSimulatorPom(page, {
       fixture: { scenarioId: "openingMain" },
     });
     // …
   });
   ```
5. Exercise the interaction through the page object and check the visible result.
6. Verify the move with `expectLastDispatch` or `getDispatchLog`.
7. Run `pnpm exec playwright test --project=chromium e2e/specs/your-flow.spec.ts`.

## Debugging a failing spec

- **UI mode** — `pnpm e2e:ui` for a time-travel debugger with snapshots.
- **Headed run** — `pnpm exec playwright test --headed` to watch the browser.
- **Trace viewer** — `pnpm exec playwright show-trace test-results/.../trace.zip`.
  Traces are auto-captured `on-first-retry` per
  [../playwright.config.ts](../playwright.config.ts).
- **HTML report** — open `playwright-report/index.html` after a run.

### Determinism debugging

- Check that the fixture uses its pinned seed and the intended board version.
- Watch for AI or automatic attack advancement if you navigate directly.
- Verify that input is ready before the next action. Use a retrying
  Playwright matcher when a control changes during an animation.
