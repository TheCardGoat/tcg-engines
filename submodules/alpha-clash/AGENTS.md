# Alpha Clash

Owns the engine, authored cards, types, and printed-data import tools.
For rules-facing work, use `.agents/skills/alpha-clash-rules/SKILL.md`.

## Sources and ownership

- `packages/engine/src`: commands, state, effects, and combat.
- `packages/cards/src/cards`: hand-authored behavior, one module per card.
- `packages/cards/src/authoring`: `defineCard` joins printed data and behavior.
- `packages/cards/src/generated`: printed catalog, identities, and registry.
  Regenerate with `pnpm run generate:card-manifest` in `packages/cards`.
- `packages/types`: printed and executable card types.
- `tools/import-card-data`: printed-data ingestion; it does not generate behavior.

Keep printed metadata out of authored behavior. Reprints share one record per
unique English name and appear in its `printings` list. The `preview-set.ts`
fixture is original test data, not official card data.

`kind: "unparsed"` marks missing behavior that the engine skips. Replace it
with executable effects when authoring a card; extend types and interpreter
together as needed. See `docs/card-definition-analysis.md` for design context.

Use focused package tests and the relevant manifest or authoring checks when
changing card sources.
