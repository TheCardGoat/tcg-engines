# Hubworld: Aidalon rulebook specification

Run `bun run test:rulebook` from this package. The suite needs Bun and the engine source. It uses public player moves, legal choices, projected views and the starter deck catalog. A fixture sets the initial position. Each action after that goes through the match reducer.

The page numbers in test names refer to the printed rulebook. When the rulebook delegates a detail, such as a simultaneous loss, the test uses the Rules Hub ruling. [Rulebook](https://earthbornegames.com/wp-content/uploads/HWA001_Rulebook_web.pdf) · [Rules Hub](https://rules.hubworldaidalon.com/docs/glossary/) · [Quickstart](https://earthbornegames.com/wp-content/uploads/HWA001_Quickstart-Guide_web.pdf)

| Pages | Subject | What the specification checks |
| --- | --- | --- |
| 7–13 | [Victory, game areas, card states and setup](src/rulebook/setup-and-areas.test.ts) | Starting hands and resources, mulligan sizes and set-aside cards, private and public zones, staging over cards, scoring a third agent. |
| 14–18 | [Actions, priority and refresh](src/rulebook/main-and-refresh.test.ts) | Alternation, action costs, top-card draw, moments, orthogonal shifts, first-action restrictions, consecutive passes, the last instant window, limits, discards, readiness, token rotation and refresh losses. |
| 18–21 | [Delves, encounters and breaches](src/rulebook/delving.test.ts) | Each approach window, all four occupied-slot states, empty slots, retreat, barrier and scrap decisions, heat, all three districts, set-aside cards and multiple agents in one delve. |
| 7, 17–18, 22–23 | [Abilities and procedures](src/rulebook/abilities-and-procedures.test.ts) | Card text taking precedence, action and instant abilities, reactions, optional Cache, Rush, unique cards, redirect, private looks and repeated collection. Confront, discover and cipher examples are in the delve suite. |
| 24 | [Starter deck composition](src/rulebook/deck-formats.test.ts) | Each published starter has 37 cards including the seeker. Six agents have distinct title/subtitle pairs. The other thirty cards respect the two-copy title limit. |
| 14, 17–23 | [Additional Prime Collective cases](src/cards/prime-collective.test.ts) | Two-action cost, extra actions, collection with two icons, ending a delve, optional refund, stealing and transferring. |
| 24–25 | [Registration and draft](src/rulebook/registration.test.ts) | List validation, affiliation pips, private packs, seeker picks, owner pool checks, printing coverage, rejection of unknown cards and deterministic replay. |
| 30–31 | FAQ and common terms | The relevant scenarios above check adjacency, zero and absent barriers, forging an exhausted card, empty Networks, Archives ciphers, moments and cached shards. Page 31 links terms back to these procedures. |

## Pending rules

The [pending acceptance tests](src/rulebook/pending.test.ts) appear as `todo` in the same run. They cover multiplayer games and a card-initiated delve as a first action. Run `bun run test` for all rulebook and card-specific scenarios.

## November 2026 review

Reviewed the [November 18 changes](https://rules.hubworldaidalon.com/updates/2026/11/18/) on December 16. The November 26 entry concerns formatting.
[Collection](https://rules.hubworldaidalon.com/docs/glossary/C/collecting/) requires a possible effect apart from exhaustion. PRC-116 tests a shard gain with an empty Network. An [As reaction](https://rules.hubworldaidalon.com/docs/glossary/A/as/) needs the relevant event to remain active. Recheck the district and remaining shards after each breach reaction. An After reaction can still refer to the earlier event. The existing nested window restores its previous decision owner. A [redirect](https://rules.hubworldaidalon.com/docs/glossary/R/redirecting/) starts a new approach. A required shuffle of fewer than two cards consumes no randomness. The tiebreaker order agrees with the current glossary. The [shuffle](https://rules.hubworldaidalon.com/docs/glossary/S/shuffling/) rule applies even when a filtered search finds no matching card.

## Registered cards reviewed on December 17

- [Engagement tests](src/cards/registered/engagement.test.ts) follow the [reaction queue](https://rules.hubworldaidalon.com/docs/glossary/R/reaction-window/) example with Emperor Drejj and Double Trouble. Each repeated ability must be legal again. [Cancellation](https://rules.hubworldaidalon.com/docs/glossary/C/canceling/) prevents the target ability and its costs. A moment already played to repeat it stays paid. PRC-037, PRC-071 and PRC-075 call a confront ability from a discovery. The engine allows a separate cancel before that inner ability.
- [Discovery tests](src/cards/registered/discovery.test.ts) separate a [discovery](https://rules.hubworldaidalon.com/docs/glossary/D/discovery/) from a new delve. A nested discovery preserves the current defender’s reaction priority. A discovery outside a delve uses first-player priority. [Timing tests](src/cards/registered/timing.test.ts) apply the [additional cost](https://rules.hubworldaidalon.com/docs/glossary/A/additional-cost/) on PRC-079 separately from the free Archives scrap cost.
- [Grid tests](src/cards/registered/grid.test.ts) count the controller’s active shard costs on [unforged cards](https://rules.hubworldaidalon.com/docs/glossary/U/unforged/) when comparing costs for PRC-106. Only a forged card can be turned facedown. [Payment tests](src/cards/registered/payments.test.ts) verify that ciphers cannot be paid in part.
- [Reaction tests](src/cards/registered/reactions.test.ts) and [zone tests](src/cards/registered/zones.test.ts) check both players’ views. The [FAQ](https://rules.hubworldaidalon.com/docs/faq/) distinguishes a missing barrier from one with a value of zero. PRC-092 cannot change a missing barrier.

Pages 1–6, 15, 26–29 and 32 provide introductions, components, strategy, fiction and credits. The procedures illustrated on those pages are indexed under their rules chapters above.
