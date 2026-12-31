# Comprehensive Rules: September to October 2026

Compared the repository's 2026-09-01 mirror with the official reader API version
2026-10-29T15:12:02.844Z. The publisher's
[October 28 patch notes](https://cyberpunktcg.com/blog/rules-patch-notes1)
say the official reader highlights its revisions. The updated, unannotated
rules are in `.agents/skills/cyberpunk-tcg-rules/references/comprehensive-rules.md`.
Numbers below refer to the new edition. Many terms and fight/steal rules were
moved or renumbered; a change of number alone is not a change in behavior.

## Gameplay changes and clarifications

- **Names (3.9.2–3.9.4):** a card naming itself refers to itself; an
  ampersand name has the two component names and the combined name. Subtitle
  remains separate.
- **Legend and Sell timing (5.7.6, 5.8.2.2–3, 8.11):** face-up Legend
  Spend effects are activated during the Main phase. Sell for Turn reveals the
  card and remains once per turn; effect-based selling is unlimited. The general
  Sell definition no longer requires revealing a card sold from another area.
- **Gig values (6.4–6.5):** setting and adjusting a Gig are distinct actions.
  Adjustment means increasing or decreasing; setting must use a value on the
  die. The old rules treated setting as adjustment.
- **Setup (7.6.2, 7.7.2):** the rival may shuffle as well as cut the deck and
  face-down Legends. Digital setup has no corresponding player action.
- **Fight (9.16–9.17, 11.4):** after power comparison, fight triggers become
  pending, losers are defeated, and the fight ends; only then do pending
  effects resolve. The previous rules resolved fight triggers before defeat.
  While-fighting effects end with the fight. A zero-power Unit cannot defeat
  the opposing Unit, and preventing defeat does not undo the loss.
- **Steal (11.5):** select all Gigs before moving them together; choose
  multiple Gigs one at a time; apply prevention after selection; each stolen
  Gig is separate for triggers. The basic steal sequence was moved from 6.7.
- **Effect interpretation and timing (10.1.1, 10.1.5, 10.3, 10.16.1.1,
  10.17.1):** use official card FAQs for unclear text; shared restrictions
  apply to all listed targets unless separated; non-trigger conditions are
  checked at resolution; multiple trigger keywords are alternatives.
- **Defeat and Gear (11.6, 11.9.1.3, 11.23.1, 11.23.3):** defeated cards
  are in trash during defeat triggers, with last-known field or Legends-area
  information for the defeated Unit or Legend. Gear is in its host's area,
  moves to trash with it, and is no longer equipped there. Defeated Gear can
  have its own trigger.
- **Payments (11.11.3, 11.11.4.2):** cost reductions cannot reduce the amount
  to play a card below 1 Eddie; a free play ignores cost increases and
  reductions. Review actual card play costs independently of ability costs.
- **Deck placement (11.15.3, 11.16):** Programs directed to bottom- or
  top-deck after play go there instead of trash. Top-decking several cards
  uses random order unless an effect specifies an order; cards go to their
  owners' decks, including attached Gear.
- **Blocker (11.28.3.1):** the current attack target cannot redirect that same
  attack to itself.

## Implementation and validation

The engine queues fight and defeat triggers until the fight has ended. It checks
trigger conditions at resolution, keeps a resolving Program out of the trash,
and applies its top- or bottom-deck replacement. It recognizes the parts of an
ampersand name, separates Gig setting from adjustment, enforces the minimum
play cost, and ignores cost modifiers on free plays. It also supports randomized
and player-ordered top-deck placement, including attached Gear and cards owned
by different players. The simulator displays the selected order.

Defeat triggers preserve the tested last-known power, spent and Lag state, and
equipped Gear count, including after a player choice; Gear stays detached in the trash. The tested
first-play discount counts a free Cyberware play from trash, and a play earlier
in the turn before the discount source entered play. Historical information is
used for those effect calculations while card movement uses current areas and
attachments.

The comprehensive-rules coverage index and `cover()` references were mapped to
the October numbering by rule meaning. Synthetic engine tests supplement real
card scenarios for rules without a current card example. Setting a Gig to its
current value is treated as a successful set with no value-change event; this
is an interpretation of the revised wording.

The full engine suite passed, along with focused adapter tests and local
simulator checks. These checks do not establish hosted behavior.

## Sell clarification, November 17

The [publisher update](https://cyberpunktcg.com/comprehensive-rules) to
11.12.2.2 confirms that a sale from an effect leaves the Main Phase sale
allowance unchanged. Rules 5.8.2.2, 5.8.2.3 and 8.11.1 allow one manual
sale and any number of effect sales. Only the manual move sets
`soldThisTurn`. A sale from the deck keeps the card identity hidden.

Run the Bootleg Black Sapphire Show card test and
`tests/comprehensive-rules/cr-golden-sell.test.ts` in the engine package.
They cover both orders and reject a second manual sale.
