---
official_source:
  publisher: "Fantasy Flight Games"
  url: "https://cdn.svc.asmodee.net/production-payload-swu/media/SWH_Comp_Rules_v9_0.pdf"
  relation: "exact_document"
  copy_version: "9.0"
  retrieved_at: "2026-12-16"
---

# Additional Rules

Use for special terms and interactions that often drive card behavior edge
cases.

## Citations

- `8.1`: Aspect penalty.
- `8.2`: Attribute.
- `8.3`: "Can" and "can't".
- `8.4`: Choose.
- `8.5`: Copy.
- `8.6`: Empty deck.
- `8.7`: Enter play.
- `8.8`: First.
- `8.9`: "If you do".
- `8.10`: Ignore.
- `8.11`: Last known information.
- `8.12`: Leave play.
- `8.13`: Look at.
- `8.14`: Lose / loses.
- `8.15`: Modifiers.
- `8.16`: "Must".
- `8.17`: Name a card.
- `8.18`: Other / another.
- `8.19`: Play restrictions.
- `8.20`: Prevent damage.
- `8.21`: Printed.
- `8.22`: Random.
- `8.23`: Referential abilities.
- `8.24`: Return.
- `8.25`: Reveal.
- `8.26`: Search.
- `8.27`: Take control.
- `8.28`: "Then".
- `8.29`: Unique / unique icon.
- `8.30`: Up to X.
- `8.31`: You.
- `8.32`: "You may".
- `8.33`: Capture.
- `8.34`: "For each".

- `8.35` covers indirect damage.
- `8.36` covers movement.
- `8.37` covers the Force.
- `8.38` covers disclosure.

## Implementation Notes

- Aspect penalty belongs in play-cost calculation, not card definition metadata.
- `Then` and `If you do` need explicit sequencing and dependency modeling.
- Search/reveal/look-at effects must preserve hidden-information visibility.
- Control-change effects do not reset damage, upgrades, or ready/exhausted state
  unless the effect says so.
- Unique checks should use the official unique-name/subtitle identity rules.
