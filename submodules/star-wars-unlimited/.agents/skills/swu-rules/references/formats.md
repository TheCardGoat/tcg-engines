---
official_source:
  publisher: "Fantasy Flight Games"
  url: "https://cdn.svc.asmodee.net/production-payload-swu/media/SWH_Comp_Rules_v9_0.pdf"
  relation: "exact_document"
  copy_version: "9.0"
  retrieved_at: "2026-12-16"
---

# Formats

Use for deckbuilding, constructed legality, sealed, and draft.

## Citations

- `9.1`: Two-player constructed general rules.
- `9.2.2` covers Premier and Eternal. Each requires one base, one leader
  and at least 50 other cards. Count up to three copies by title plus
  subtitle across the deck and the optional sideboard of up to ten.
- `9.3` covers Trilogy.
- `10.1`: Limited general rules.
- `10.2`: Sealed format.
- `10.3`: Draft format.

## Implementation Notes

As of 2026-12-16 use the [live format lists](https://www.starwarsunlimited.com/set-rotation-and-card-legality)
and [published changes](https://www.starwarsunlimited.com/game-and-rules-updates).
The November 20 Event Guide v1.6 lists the legal products in §§9.1.1–2 and
dates Icons legality to November 27. Its empty suspension lists disagree
with the announcements and live site. Premier suspends ASH 011, 052, 079,
248 and SEC 179. Eternal suspends [JTL 024](https://www.starwarsunlimited.com/articles/eternal-format-update-november-2026).
Check both tabs next month. `packages/cards/src/legality.ts` resolves
individual cards and reprints. It does not enforce full deck registration.


- Leaders and bases count for deckbuilding but are not considered part of the
  deck during gameplay.
- Aspect mismatch is generally allowed in deck construction; playing the card
  may incur aspect penalty.
- Keep format legality separate from runtime command legality.
