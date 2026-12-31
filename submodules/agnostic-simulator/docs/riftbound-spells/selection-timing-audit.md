# Automated spell selection and response timing

Reviewed 5 November 2026. This audit concerns the automated local simulator;
manual tabletop interactions and hosted transport are outside this validation.

## Rules baseline

The [Core Rules, updated 9 October 2026](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf)
separate finalization, payment, and resolution. Rules 355.5 and 355.10 define
targets, 355.18 defers other choices to resolution, and 357 requires payment
before responses. The [Origins FAQ targeting appendix](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-faq/)
explicitly distinguishes hand choices from public targets and additional costs.
The FAQ carries an outdated-document notice; the current Core Rules govern.

Get Excited follows this sequence:

1. Stage the spell locally and select the damage target at a battlefield.
2. Commit the play and pay its play cost. Players can respond.
3. When it resolves, choose and discard a hand card.
4. Deal damage using that card's Energy cost, without another response window
   between the discard and damage.

Its discard is an effect, not an additional cost. Countering it prevents both
the discard and damage. In contrast, a paid additional cost remains spent when
its spell is countered. Staging alone never commits a payment or opens responses.

## Interaction repairs and regression coverage

| Selection family | Examples exercised | Required behavior |
| --- | --- | --- |
| Hand choice during resolution | Get Excited, Lunar Boon | Clicking a hand card submits the choice; it cannot start another spell or drag that card into play. |
| Optional additional discard | Ruthless Strike | Choose or decline the cost before committing the play and opening responses. |
| Board-card additional costs | Meditation, Sacrifice | Select the card to exhaust or kill before responses; use an explicit cost action. |
| Repeated target roles | Falling Star | Preserve separate roles, including selecting the same legal unit twice. |
| Variable target sets | Singularity | Select the set and confirm, including legal optional empty selections. |
| Modes and destinations | Lost in the Sands, Charm | Present legal choices in steps and preserve their relationships. |
| Linked targets | Bedeviling Stranger | Later candidates depend on earlier choices; an empty optional step remains finishable. |
| Nested spell play | Blind Fury into Falling Star or Ruthless Strike | Finalize the nested spell's choices and costs before its responses. Impossible pending plays can continue through the engine's legal cancellation. |
| Remaking choices | Mystic Reversal | Change the existing spell's choices without paying for or casting it again. |
| Responses targeting spells | Wind Wall | Show public spell cards as targets and stage a response above the existing chain presentation. |
| Another player's choice | Shakedown | Only the deciding player can act. |
| Large candidate lists | Additional-cost paging fixture | Choices beyond the first page remain reachable. |

The board now distinguishes response controls from resolution-choice controls.
Target groups, costs, and destinations retain their own selection state;
changing an earlier step clears dependent choices. Engine validation remains
authoritative. These repairs do not move Get Excited's discard before responses.

## Validation and limits

- Focused board-interaction, action-query, and decision-fixture suites: 104 tests
  passed.
- Get Excited, Ruthless Strike, Meditation, and Sacrifice engine tests: 18 tests
  passed.
- Local browser exercises covered hand discard, additional-cost selection,
  multi-target and linked choices, nested play, remaking targets, response
  staging, and counterspell card selection.
- The animation matrix inventories 271 canonical spells. Representative
  interaction-family tests are not a browser certification of every card.
- Ordinary spell plays from hidden, trash, or banishment may still use the
  existing complete-action menu instead of the staged hand-play wizard. This
  is a presentation follow-up, not evidence of a different rules sequence.
- Hosted multiplayer, reconnect, and remote-player visibility require separate
  hosted validation; local fixture results do not establish those guarantees.
