# Simulator HTTP Inventory

This file is the canonical ownership map for HTTP/network callsites in `fixture-tools`.

## Allowed transport files

- `src/lib/data/transport/http-client.ts`
- `src/lib/server/fetch-with-cf.ts`

## Domain callsites using the shared data layer

- `src/lib/features/simulator/post-game/notes-api.ts`
- `src/lib/features/simulator/support/feedback-api.ts`
- `src/lib/features/replay/fetch-replay.ts`

## Route-level server fetch ownership

- `src/hooks.server.ts`
- `src/routes/matches/[matchId]/+page.server.ts`
- `src/routes/matches/[matchId]/games/[gameId]/+page.server.ts`

Realtime traffic is owned by the shared Socket.IO client through
`src/lib/features/gateway/gateway-client.svelte.ts`; it is not an HTTP callsite.
