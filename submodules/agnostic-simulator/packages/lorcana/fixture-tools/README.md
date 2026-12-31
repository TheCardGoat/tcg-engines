# Lorcana fixture tools

The shared simulator serves these browser-only Svelte fixtures under
`/lorcana/simulator/tests/` and `/lorcana/simulator/sandbox/simulator`.
The Lorcana engine supplies the board state and test transport. The shared
simulator owns hosted matches, replay playback, bot matches, and the fixture directory.

Run `vp run build` here to produce the fixture HTML and assets. The shared
simulator image includes them. During local development the shared simulator
builds them on first use. Rebuild here after editing a fixture, or run `vp dev`
here for hot reload during fixture development.

Run `vp run test:regressions` for engine regressions. The default `pnpm run test`
also checks browser test discovery without starting a server. Use
[`pnpm run test:e2e`](./e2e/README.md) to run the browser tests. If you reuse
a shared development server, run `pnpm run build:dev` here after any fixture change.
