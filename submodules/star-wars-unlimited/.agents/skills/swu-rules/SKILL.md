---
name: swu-rules
description: Official Star Wars Unlimited comprehensive rules, glossary, keyword, and implementation guidance for this repository. Use whenever work touches SWU gameplay logic, card behavior, keywords, turn flow, combat, targeting, deckbuilding, parser/import work, rules text, UI copy, tests, or design docs and the output must stay aligned with the published Comprehensive Rules.
---

# SWU Rules

Use the Fantasy Flight Games Comprehensive Rules v9.0, dated October 9, 2026.
Check the [publisher's rules page](https://www.starwarsunlimited.com/game-tournament-rules)
for a newer English edition before each release.

## Workflow

- Read `references/glossary.md` first for project lingo and common citations.
- Start at `indexes/master-index.md` to choose the smallest relevant rule file.
- For exact wording, use the linked current PDF. The local v2.0 extraction
  is an archive. Its section numbers and card pool have changed.
- For imports, follow `../../../tools/import-card-data/README.md`. Check
  generated behavior separately from coverage of printed metadata.
  Use the [action and projection cases](../../../TESTING.md) to check
  full card text, private choices, effect order and reprints. Keep prefix
  parser suggestions in the report until a complete effect has a test.
- Cite official section numbers such as `1.3.2`, `6.3`, or `7.5.5` in rules
  answers and implementation handoffs.
- Distinguish confirmed official rules from repo inference or engine design
  decisions.
- Let printed card text override base rules when directly conflicting.
- Treat restrictions as stronger than permissions.
- Resolve as much of an ability as possible when part of it cannot resolve.

## Reference Map

- `references/glossary.md` - always-read SWU terms, zones, counters, keywords,
  and project wording.
- `indexes/master-index.md` - topic router with official section numbers.
- `references/game-concepts.md` - players, cards, ownership, resources, cost,
  damage, counters, actions, and information.
- `references/card-anatomy-and-types.md` - card attributes and base/event/
  leader/unit/upgrade/token rules.
- `references/zones.md` - base zone, arenas, resource zone, deck, hand, discard,
  in-play, play area, and set-aside objects.
- `references/game-structure.md` - setup, rounds, action phase, regroup phase,
  and losing the game.
- `references/action-timing.md` - playing cards, attacks, and action abilities.
- `references/abilities-and-effects.md` - action, constant, event, keyword,
  triggered abilities, and effect resolution.
- `references/additional-rules.md` - aspect penalty, if-you-do, modifiers,
  prevent, search, take control, unique, capture, and other special terms.
- `references/formats.md` - constructed and limited deckbuilding.
- `references/multiplayer.md` - multiplayer and Twin Suns rules.
- `references/comprehensive-rules.md` - historical v2.0 extraction, for comparisons only.

## Output Modes

For player/rules answers, return a concise ruling, citations, and caveats.

For implementation handoffs, return:

```json
{
  "citations": ["7.5.5"],
  "behaviorConstraints": ["constraint statement"],
  "testImplications": ["what must be asserted"],
  "ambiguities": ["open interpretation risk"]
}
```

## Source

- Official PDF: `https://cdn.svc.asmodee.net/production-payload-swu/media/SWH_Comp_Rules_v9_0.pdf`
- Edition 9.0 dated October 9, 2026. SHA-256 `12dee36d42f6d313c3ea1aca3d2c32a8bcd00afd4b9d2a276234ecaa5a225b6f`.
- [Event Guide v1.6](https://cdn.svc.asmodee.net/production-payload-swu/media/IC27%20Comprehensive%20Event%20Guide%20v1.6_FINAL.pdf) dated November 20, 2026.
- [Live format suspensions](https://www.starwarsunlimited.com/set-rotation-and-card-legality) checked December 16, 2026. Select each format and
  compare the suspended card links with current notices. See `references/formats.md`.
