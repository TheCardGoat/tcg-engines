# TCG Engines

This repository contains the game engines, card definitions, shared contracts,
adapters, browser simulator and development tools for TCG Online. Production
services, deployment configuration and player reports stay private.

## Find the owner

The directories under [submodules](submodules/AGENTS.md) are tracked source.
A normal clone includes them. The [workspace list](scripts/workspaces.mjs)
sets the installation and check order.

- [Agnostic simulator](submodules/agnostic-simulator/AGENTS.md) owns the browser
  app, protocol, shared UI and adapters. It also hosts the Lorcana fixtures.
- Game owners cover [Alpha Clash](submodules/alpha-clash/AGENTS.md),
  [Cyberpunk](submodules/cyberpunk/AGENTS.md),
  [Flesh and Blood](submodules/flesh-and-blood/AGENTS.md),
  [Grand Archive](submodules/grand-archive/AGENTS.md),
  [Gundam](submodules/gundam/AGENTS.md),
  [Hubworld Aidalon](submodules/hubworld-aidalon/AGENTS.md),
  [Lorcana](submodules/lorcana/AGENTS.md),
  [Naruto](submodules/naruto/AGENTS.md),
  [One Piece](submodules/one-piece/AGENTS.md),
  [Riftbound](submodules/riftbound/AGENTS.md) and
  [Star Wars Unlimited](submodules/star-wars-unlimited/AGENTS.md).
  See each guide for the scope of its rules and tools.

## Start the simulator

Use Node.js 24, Bun from [.bun-version](.bun-version), pnpm and Vite+.
Respect the package manager version in each workspace. Run from the repository root.

```sh
pnpm run install:public
pnpm run build:linked
pnpm run dev:multi-game-sim
```

Open <http://127.0.0.1:5193> for local practice and fixtures. The build step
prepares the game packages that export compiled entry points.

## Check a change

Run the checks for the affected package first. These examples use the root
commands after setup.

```sh
pnpm run ci:alpha-clash:check
pnpm run ci:hubworld-aidalon:check
pnpm run ci:agnostic:check
```

Use `pnpm run ci:public` to check all public workspaces.
See [Contributing](CONTRIBUTING.md) for the review process.
