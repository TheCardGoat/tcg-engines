---
name: grand-archive-rules
description: Explain and implement Grand Archive rules using the local mirror of the official Comprehensive Rules. Use for mechanics, card interactions, turn flow, deckbuilding, timing, prompts, and rules-facing tests.
---

# Grand Archive Rules

Use the official rules mirror to answer rules questions and derive behavior for
cards, engines and simulator interactions. Paths below are relative to this skill.

## Retrieval and sources

1. Read [the topic index](indexes/master-index.md). Look up unfamiliar native terms
   in the linked official game-terms and keyword glossaries; load only the entries
   needed for the interaction.
2. Read the selected rule pages, including numbered subrules and relevant examples.
   The [official table of contents](references/grand-archive-comprehensive-rules/table-of-contents.md)
   and `references/grand-archive-comprehensive-rules/current-pages.json` cover topics
   outside the short index.
3. For current rulings or suspected source drift, check the
   [official changelog](https://rules.gatcg.com/changelog.md) and relevant live page.
   Official Markdown pages are available by appending `.md`; discover pages through
   [llms.txt](https://rules.gatcg.com/llms.txt).

Prefer current official comprehensive rules and applicable official card errata or
rulings. Keep printed card text distinct from reminder text and engine behavior.
For card identity, editions and Index data, use the existing
[card-catalog skill](../grand-archive-card-catalog/SKILL.md).

The mirror retains `official_source` URLs. If an applicable rule changed, run
`node .agents/skills/grand-archive-rules/scripts/sync-comprehensive-rules.mjs` from
the Grand Archive workspace and review the diff. The importer validates a complete
batch before it writes any files. For a withdrawal, check the page list, update
the old index and migrate the relevant audit keys before the next sync. Check
target wording against the publisher changelog if the pages disagree.
Review affected behavior before refreshing any evidence or fingerprints.
Do not refresh the entire mirror just to answer a question already covered by a
current reference.

## Output modes

For a player ruling, give the result, cite the official page, heading and numbered
rule, and distinguish explicit rules from interpretation. Grand Archive numbering
restarts within sections, so a bare rule number is insufficient. Name unresolved
ambiguities when the official sources do not settle the interaction.

For implementation work, record:

```json
{
  "citations": ["official page URL, heading, rule and subrule"],
  "behaviorConstraints": ["observable behavior required by those rules"],
  "testImplications": ["public actions and results that distinguish correct behavior"],
  "ambiguities": []
}
```

## Implementation and validation

- Keep Grand Archive concepts native: Opportunity, Effects Stack, Intent, reserve,
  memory, lineage and materialization are not interchangeable with another game's
  concepts. Preserve the printed chooser, timing, zone and information permissions.
- Put rule behavior in `packages/engine`; put authored card effects in
  `packages/cards`. Cross-game adapters translate that behavior rather than defining
  an alternative rule. Follow the owning `AGENTS.md` for scope and validation.
- Use `GrandArchiveTestEngine` from `@tcg/grand-archive-engine/testing` and the public
  player/command actions in nearby tests. Assert the resulting legal actions,
  decisions or game outcome. For usage limits or resumable choices, include the
  applicable repeated-use, turn-boundary or snapshot case.
- Run focused package tests first. `pnpm run audit:rules` reports reviewed rule
  coverage; `pnpm run audit:rules:complete` and the card package's
  `pnpm run coverage:cards:complete` enforce completeness. Audit labels and coverage
  markers do not prove gameplay correctness; do not promote them without runnable
  behavior evidence for the claimed rule or ability.
