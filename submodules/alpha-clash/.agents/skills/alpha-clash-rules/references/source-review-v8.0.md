---
official_source:
  publisher: "Rising Empire Studios"
  url: "https://alphaclashtcg.com/how-to-play"
  relation: "current_index"
  copy_version: "8.0"
  retrieved_at: "2026-10-08"
---

# Alpha Clash v8.0 source review and open questions

Reviewed October 8, 2026. This is a local audit, not an official ruling.

## Canonical source and reproducibility

The publisher's [How to Play page](https://alphaclashtcg.com/how-to-play)
links [Comprehensive Rulebook v8.0](https://alphaclashtcg.com/s/Alpha_Clash_TCG_Comprehensive-Rulebook-80.pdf).
The PDF cover gives an effective date of September 21, 2026. It has 170 pages.

- PDF SHA-256: `a3632de79af874065733fffdf999edb0b40adf4e25e83ceacf6f95ad31336590`.
- Local canonical text: [comprehensive-rulebook-v8.0.txt](comprehensive-rulebook-v8.0.txt).
- Extraction: `pdftotext -layout`, UTF-8, with form-feed page breaks retained.
  Apart from the provenance frontmatter, the extracted publisher text is
  unchanged. Do not repair source wording or numbers inside this copy.
- Page numbers below mean one-based PDF pages, including cover and contents.
  Pages 44 and 56 were rendered and visually inspected, not only searched.
- Colored pips and custom symbols can lose meaning in plain text. Check the
  PDF or official card face for exact colored costs and symbol identity.
- Publication rights remain `legacy-corpus-review-pending` in the knowledge
  manifest. This source refresh records no new publication permission. It
  refreshes the existing rules section; no separate errata corpus is added.

## Official updates checked

1. [Bans/Errata](https://alphaclashtcg.com/banerrata): the five listed bans
   match Appendix B: Energy Explosion, Incoming Support, Morale Boost, Power
   Overflowing, and Streaks Inbound. The page labels them banned in Tiered
   1-4 constructed play. It also lists older card errata, but does not include
   all of the later Appendix B entries below.
2. [March 31 rules update](https://alphaclashtcg.com/news/yzxae4oxmzzsl83se4jays1a8sdvy3):
   Trigger - Attach is limited to once per turn; each Counter - Attack ability
   is limited to once per trigger window; Ambush Site receives errata.
   V8.0 carries these in 603.1b/603.2i, 504.2b, and Appendix B.
3. [June 22 / August 1 updates](https://alphaclashtcg.com/news/vault-and-rules-updates):
   Hooves of Havoc, Haven, Bountiful Collector, and Morac, the Devourer have
   updated text. The deck range becomes 50-60 with 0-15 sideboard cards.
   These appear in v8.0. Shroud's scope differs; see the question below.
4. [September 21 release update](https://alphaclashtcg.com/news/nexus-of-power-release-week):
   Accumulate, Conquer, and Resonance are introduced; LINN, the Nanite
   Assassin has revised Enter and end-of-turn effects. Appendix B contains
   that LINN erratum, including the non-Exclusive retrieval restriction.
5. Appendix D says the Augmented Capabilities erratum was removed on
   September 21 because the card now functions within the rules. The live
   Bans/Errata page still lists that erratum. Do not use the website entry
   alone as the effective text after the dated removal.

The rulebook's Appendices B and C remain inside the searchable rules file.
There is no claim that the website errata list is a complete current corpus.
No official resolution of the Clash Buff conflict was found in the above
sources or targeted searches of the publisher's site. The review did not
access private judge discussions or Discord rulings.

## Unresolved questions for the publisher

| Topic | Conflicting evidence | Question and handling |
| --- | --- | --- |
| Clash Buff quantity | PDF p.44, 306.5 limits one per specific Clash card, Contender, or player per turn; 306.5a allows more on other eligible targets. PDF p.56, 504.2d-e permits one in each player's buff step. | Can a player play more than one buff in the same C4/C5 step on different eligible targets, or do additional buffs require later clashes? Both passages might coexist under the latter reading, but the PDF does not say this explicitly. Keep both constraints visible; do not claim an official resolution or change the engine based on an assumption. The subrule is **306.5a**, not 306.5b. |
| Shroud payer scope | PDF p.96, 704.38c-d requires an additional cost from the controller of any targeting card/effect. The June 22 announcement describes an additional cost for opposing players. | Does the controller pay to target their own Shrouded card? Record the PDF's broader wording and the announcement's narrower wording. Request a publisher ruling before marking either interpretation verified. |
| Banished Zone classification | PDF p.48, 400.1 lists Banished among game zones. 400.7 says outside the game is not a zone. 411.1 (p.53) calls the Banished Zone outside the game. | Is Banished an in-game zone whose cards are merely out of play, or outside the game for effects that refer to that boundary? Keep the named zone and its visibility/order rules; do not infer outside-game interactions. |

These are source questions, not permission to contact the publisher. Use the
support address in the PDF or an official judge clarification when such contact
is requested. Record the exact response and date before closing a question.

## Editorial issues and resolved source differences

- 100.1b still says multiplayer is in development, although chapter 800
  defines Gambit and the publisher links additional format rulebooks. Use the
  explicit rules for the requested format; do not treat that sentence as a
  prohibition of all multiplayer.
- The v8.0 changelog says Activate moved from 704.27 and Action from 704.28,
  but the September 2025 entry assigns the former numbers in the reverse
  order. Current definitions are unambiguous: Activate 703.21, Action 703.22.
- 704.7f prohibits adding, removing, or negating Exclusive. Graft and Resonance
  broadly grant keyword abilities. Apply that explicit prohibition when
  interpreting the general grant; do not count this as permission to grant
  Exclusive or invent a new exception.
- The How to Play overview still describes a 50-card deck, a 10-card
  sideboard, and an unqualified first-turn draw skip. For current constructed
  details use 100.2/100.4/401.1 and the first-player exception in 502.1.
- Old local guidance incorrectly required a full-hand mulligan and excluded
  colorless objects/resources. The current map follows 103.5, 105.2c, and
  106.1b. This audit does not claim every corrected summary was a v8.0 change.

## Engine and presentation follow-ups (read-only inspection)

Observed in the shared checkout on October 8, 2026; concurrent edits can
change these findings. No engine or simulator implementation was changed.

- **Selective mulligan gap:** `packages/engine/src/types.ts` defines the
  `mulligan` command with only `playerId`. The `mulligan` branch in
  `packages/engine/src/commands.ts` selects all hand cards and redraws up to
  the normal starting-hand size. It cannot express the subset allowed by
  103.5, and modified starting-hand sizes need review too. Follow-up should
  cover declarations, selection, one-mulligan enforcement, and privacy.
- **Clash Buff interpretation:** `playClashBuff` in `commands.ts` and its
  Standby completion path permit one per C4/C5 step and track targets across
  the turn. This matches the narrower combined reading above; it is not
  proof that the publisher intended that reading. Keep rule clarification
  separate from any eventual engine change.
- **Portal verified by inspection:** `activatePortal` in `commands.ts` uses
  `state.portalOpen = !state.portalOpen`. The paid command already toggles
  as 410.3b-c requires. This is code inspection, not a fresh gameplay test.
- **Opening fixture sequence:** the presentation guide previously described
  revealing Contenders before choosing turn order. Rule 103.1 precedes
  103.2a. The guide now distinguishes the fixture sequence from the official
  sequence. Fixture changes and live selective-mulligan integration remain
  separate work; prior fixture screenshots are not engine proof.

This is a source refresh and focused discrepancy check, not an exhaustive
certification of all 170 pages or all implemented cards.

## Updated publishing paths and checks

- The rules skill, mechanic map, canonical extraction, and this audit now use
  v8.0. Related validation, provenance, opening-fixture, motion-fixture, bot-lab,
  and implementation-status guidance no longer points to the old extraction.
- The knowledge manifest registers the canonical file, local summary, and
  audit for both the MCP server and the Alpha Clash rules section. The errata
  placeholder directs readers to Appendices B/C and the source review.
- Regenerated Alpha Clash web rules, errata pointer, index, full bundle, and
  its manifest entry using the existing generator/formatters in an isolated
  output directory. The existing published card snapshot was retained; other
  games' outputs and manifest entries were unchanged. No generator behavior
  was changed, and no deployment was run.
- Skill frontmatter validation passed. Nine existing formatter, provenance,
  and packaging tests passed (330 assertions). The root test configuration has
  a missing `./packages/api-core/src/test-setup.ts` preload; these pure checks
  ran from a temporary directory with an empty preload list.
- MCP packaging succeeded into a temporary directory (281 files). Local MCP
  document listing and searches for mulligan, Empowerment, Graft, and Clash
  Buff quantity returned v8.0 sources, including the unresolved-question audit.
- Verified extraction equality with `pdftotext -layout`, all 170 page breaks,
  PDF SHA-256, generated file hashes/bytes/line counts, and unchanged card
  snapshot and non-Alpha-Clash manifest entries. Scoped whitespace and stale
  reference checks passed.
- These checks establish local source and packaging consistency. The hosted
  TCG Knowledge service will retain its deployed copy until the normal
  reviewed CI/CD release. No live service refresh or gameplay proof is claimed.
