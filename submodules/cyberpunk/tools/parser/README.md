# Cyberpunk card authoring

Refresh the [source catalog](../scraper/README.md) before preparing cards.
From this directory, supply one or more exact catalog slugs. The output
must be a new directory. This example uses a previously reviewed promo.

```sh
work=$(mktemp -d)
pnpm run prepare:cards --out "$work/cards" david-martinez-built-different
pnpm exec vp test run
```

Inspect the TypeScript, locale file and `registry.json`. Compare the
requirements, targets, timing and costs to each physical printing and
the current [comprehensive rules](https://cyberpunktcg.com/comprehensive-rules).
Use the [implementation guide](../../.agents/skills/implement-card/SKILL.md)
for public-action tests and registration. Never overwrite an existing
authored module with parser output. Keep unreleased previews in the catalog
only until their mechanics and release status are verified.

Run the parser and scraper tests, the affected definitions, and the engine
tests from their own packages. Check the API when changing preview filters or
set metadata. Save a small regression case for new wording or mechanics.
