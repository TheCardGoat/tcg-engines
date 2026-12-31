# Game-Agnostic Simulator

This workspace owns TCG Online's shared simulator contracts, runtime helpers,
UI primitives, game adapters, agents, and multi-game browser application.

Game rules do not live here. Each game owns its native engine and cards; this
workspace connects those engines to shared platform and browser contracts.

## Start Here

- [Architecture and mental model](docs/architecture.md) explains ownership,
  package boundaries, data flow, and where changes belong.
- [Gundam integration](docs/gundam-integration.md) traces one game through
  local play, server-authoritative live play, replay, projection, and UI.
- [Testing](TESTING.md) explains the package, jsdom, and Playwright layers.
- [Contributor constraints](AGENTS.md) is the source of truth for ownership
  and validation requirements.

## Common Commands

From the repository root:

```sh
pnpm run dev:multi-game-sim
pnpm run ci:agnostic:check
```

To run the platform and simulator together, start Docker from the repository root.
Include your usual feature flags.

```sh
vp run docker
```

Open `/gundam/simulator` at the platform URL printed by the launcher.
The main checkout uses `http://localhost:8080/gundam/simulator` by default.

The first full launch removes the old `multi-game-sim` container and rebuilds
the proxy. It restarts this checkout's stack and keeps named data volumes.
For later frontend-only restarts, use `vp run docker -- --no-deps -d web`.

The `web` service runs both Vite servers. It keeps the simulator ports for
development modules and hot reload. Set `TCG_FRONTEND_MEMORY_LIMIT` to change
the shared container limit (default `8g`). If you set only the old
`MULTI_GAME_SIM_MEMORY_LIMIT`, it now applies to both servers together.
When several checkouts share a Docker VM, reduce the Vite heap limits for
this checkout, for example with
`TCG_WEB_MAX_OLD_SPACE_SIZE_MB=1536 MULTI_GAME_SIM_NODE_HEAP_MB=3072 vp run docker -- --lorcana -d`.

Run commands from this workspace when working on shared packages:

```sh
vp install
pnpm run check
pnpm run test
```

Each submodule has its own workspace and lockfile. Install the owning game
workspace before this one when cross-workspace `link:` dependencies are
missing.
