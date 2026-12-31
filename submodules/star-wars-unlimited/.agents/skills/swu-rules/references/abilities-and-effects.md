---
official_source:
  publisher: "Fantasy Flight Games"
  url: "https://cdn.svc.asmodee.net/production-payload-swu/media/SWH_Comp_Rules_v9_0.pdf"
  relation: "exact_document"
  copy_version: "9.0"
  retrieved_at: "2026-12-16"
---

# Abilities And Effects

Use for ability kinds, keyword abilities, triggered abilities, and effect
resolution.

## Citations

- `7.1`: General ability and effect rules.
- `7.2`: Action abilities.
- `7.3`: Constant abilities.
- `7.4`: Event abilities.
- `7.5`: Keyword abilities.
- `7.5.1`: Keywords in general.
- `3.7.5` and `3.7.6` cover Experience and Shield upgrades.
- `3.7.15` through `3.7.17` cover Advantage, Weakness and Beast tokens.
- `7.5.2` through `7.5.4` cover automatic and duplicate keywords.
- `7.5.5`: Ambush.
- `7.5.6`: Grit.
- `7.5.7`: Overwhelm.
- `7.5.8`: Raid.
- `7.5.9`: Restore.
- `7.5.10`: Saboteur.
- `7.5.11`: Sentinel.
- `7.5.12`: Shielded.
- `7.5.13`: Bounty.
- `7.5.14`: Smuggle.
- `7.5.15` through `7.5.17` cover Coordinate, Exploit and Piloting.
- `7.5.18` through `7.5.21` cover Hidden, Plot, Support and Fortify.
- `7.6`: Triggered abilities.
- `7.7`: Effects.

## Implementation Notes

- Represent keyword abilities as executable behavior, not only metadata.
- Multiple keyword instances may stack or not stack depending on the specific
  keyword rule; check the exact keyword section.
- Trigger resolution needs source, controller, timing, optionality, and target
  selection tracked explicitly.
- Event abilities resolve while the event is being played, then the event moves
  according to event card rules.
