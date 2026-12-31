---
name: alpha-clash-rules
description: Explain and cite Alpha Clash rules, card interactions, keywords, timing, and rules-facing implementation constraints in submodules/alpha-clash.
---

# Alpha Clash TCG rules

Use the official Comprehensive Rulebook **v8.0**, effective **September 21,
2026**, verified on **December 16, 2026** at the
[publisher's rules page](https://www.alphaclashtcg.com/play/rules).
Use [the current ban and errata page](https://www.alphaclashtcg.com/play/ban-errata)
with Appendix B. For official events, check the announcement for the event's
first calendar day. [Season 1](https://www.alphaclashtcg.com/news/seasons-are-coming)
covers January 1 through March 31, 2027, including every day of an event that
starts in that range. Pass the event date to the validator and match options.
Check future lists before extending the date range. Undated practice keeps the
v8.0 baseline.

## Sources and workflow

1. Read [the mechanic map](references/rulebook-summary.md) for topic and rule
   numbers. It is a local summary, not publisher text.
2. Read the exact numbered rules, card errata in Appendix B, and card rulings
   in Appendix C of [the canonical extraction](references/comprehensive-rulebook-v8.0.txt).
   PDF page breaks and source wording are preserved. Check the PDF when a
   colored pip, symbol, table, or cross-reference is unclear.
3. Read [source conflicts and follow-up findings](references/source-review-v8.0.md)
   before deciding Clash Buff limits, Shroud costs, or Banished Zone behavior.
   Check the publisher's current rulebook link and dated announcements for
   newer changes. The live bans/errata page alone is not a complete v8.0 source.
4. Cite rule numbers and separate official wording, local interpretation, and
   observed engine behavior. Change engine code only when the task calls for it;
   see `submodules/alpha-clash/AGENTS.md` for ownership.
5. For a new printing, follow the [catalog review](../../../tools/import-card-data/README.md).
   Check the question list there before changing a rule to match one printing.
   When the publisher resolves a discrepancy, update the source override, the
   public-action test, and the question list together.

## Rules that prevent common mistakes

- Card text overrides rules for its situation (101.1). Rule 101.2 gives
  “can't” precedence over “can”, but “must” precedence over “can't”. Read
  forced-attack rules (611) with it; do not import another game's precedence.
- The single mulligan selects any number of hand cards, shuffles those into
  the deck, then draws that many (103.5). It is not a required full redraw.
- Portal activation toggles open/closed (410.3b-c); it is not open-only.
- Do not present either Clash Buff limit as settled: 306.5/306.5a and
  504.2d-e differ. Preserve both until an official clarification resolves them.
- Colorless objects and resources exist (105.2c, 106.1b). Colorless is not a
  sixth color and cannot pay colored specific costs.
- C6.1 has priority before damage (504.2f); C6.2 assigns damage (504.2g).
  Clash damage resets after the clash; non-clash damage after the phase
  (303.3-4). Defeat, sending to Oblivion, and banishing are different events.
- Traps and Ambush cannot activate on the turn they are set, put, or placed
  (304.7, 704.17g). Ambush is not restricted to Clash cards.
- Each unique Counter - Attack trigger activates once per Counter Step
  (504.2b). Trigger - Attach is once per turn per instance (603.1b, 603.2i).
- Empowerment (311) and Omen (312) remain in play after resolution. Do not
  apply the ordinary Action-to-Oblivion rule to them.
- Read each keyword's stacking rule. Magnitude stacks; Merge and Manifest
  offer a choice of alternative costs; Manifest is limited to one card per
  turn. Exclusive cannot be added, removed, or negated (704.7f).
