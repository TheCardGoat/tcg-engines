# Riftbound

Owns official catalog ingestion, card definitions, and automated rules execution.
The shared manual tabletop and UI remain outside this workspace.

- Keep imported display text separate from authored executable definitions.
  Unknown card behavior must fail explicitly, never silently act as vanilla.
- Ground gameplay changes in the official Core Rules and errata linked in
  `docs/engine.md`. Verify behavior through public engine actions.
- Use the official Card Gallery or authenticated Riot API and preserve source
  provenance. Community databases are not fallback sources.
- Keep Riot credentials server-side and out of logs, snapshots, and bundles.

Use focused package checks. Live-source checks are opt-in; authenticated API
checks need an explicitly supplied key.

For test authoring and resolution policies, see [TESTING.md](TESTING.md).
