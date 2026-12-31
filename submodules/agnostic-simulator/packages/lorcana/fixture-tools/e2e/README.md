# Lorcana Simulator E2E

Run from [the fixture package](../). The [Playwright configuration](../playwright.config.ts)
selects Chromium tests with names that end in `.e2e.ts` under [`e2e/`](./).

```sh
pnpm run test:e2e --list
pnpm run test:e2e e2e/pre-game/pre-game.e2e.ts
pnpm run test:e2e --headed
```

Check which checkout owns `http://127.0.0.1:5174` before a run.
If the server is absent, Playwright builds the development fixtures and
starts the multi-game simulator there. If the server is running, Playwright
reuses it. Run `pnpm run build:dev` in the serving checkout after fixture edits.

To use another server, set `LORCANA_E2E_BASE_URL` to its origin, for example
`http://localhost:8080`. A full URL ending in `/lorcana/simulator` also works.
This setting disables automatic build and startup.

The [support directory](./support/) contains the test helpers.

- [`lorcana-test.ts`](./support/lorcana-test.ts) exports `test`, `expect`,
  `PLAYER_ONE`, `PLAYER_TWO` and the page objects.
- [`lorcana-simulator-pom.ts`](./support/lorcana-simulator-pom.ts) wraps the simulator harness.

Pass a fixture ID or a fixture object to `pom.goto(...)`. Set `aiPlayMode` to
`"step"` if the test controls both seats or checks a pending opponent choice.

```ts
await pom.goto({ fixtureId: "pre-game", view: "playerOne" });
```

```ts
await pom.goto({ fixture: preGameFixture, view: "playerOne" });
```

```ts
await pom.goto({
  fixture: {
    playerOne: {
      play: [moanaDeterminedExplorer],
    },
    playerTwo: {
      play: [
        hiddenCoveTranquilHaven,
        {
          card: agustinMadrigalClumsyDad,
          atLocation: hiddenCoveTranquilHaven,
          exerted: true,
        },
      ],
    },
    skipPreGame: true,
  },
  view: "playerOne",
});
```

If Playwright reports `No tests found`, check the directory and filename
with `pnpm run test:e2e --list`. The `test:e2e:dev` alias uses the same
Playwright TypeScript loader. Use `pnpm run test:e2e:ui` for interactive runs.
