# Riftbound on a landscape phone

[Open Edge design references](open-edge/README.md) · [Gesture map](#gesture-map) · [Local review](#local-review)

## Current board

![Nine cards in the local base with legal targets highlighted](screenshots/crowded-base.png)

The local playtest used Chromium with touch emulation. These captures show the controls at their original viewport sizes.

| Position | What to check |
| --- | --- |
| [Ornn vs Irelia at 844 × 390](screenshots/crowded-base.png) | All nine base cards stay in order. At 480 × 270 the cards were 22 CSS pixels wide. Check touch accuracy on a phone. |
| [Sett vs Kennen at 667 × 270](screenshots/recall.png) | Tap Body Rune to pay and recall Pit Rookie. The player can also skip the effect. |
| [Rek’Sai vs Sett at 568 × 320](screenshots/sanctum.png) | The Candlelit Sanctum shows the cards on the left and draw order on the right. Confirm stays above the hand. |
| [Six domains at 667 × 270](screenshots/resources.png) | The `deep-counter` fixture shows ready and total runes, exhausted runes and Power from recycling. |
| [Six payment options at 480 × 270](screenshots/payment.png) | The `prompt-replacementPayment` fixture keeps all six runes and Skip above the hand. |

## One view for play

Keep the opponent above the local player. The two battlefields sit side by side, with room for a third. Landscape gives each field enough width for both armies and leaves the bottom edge free for a thumb to drag from hand. Portrait pauses board input and shows the rotate instruction. Rotation does not pass, choose a card or restart the game. A running match clock can still advance.

Keep each player’s Legend, Champion, score and runes on the left. Group base Might, unit count, deck size and Trash at the right of each base. Put the **next decision** at bottom right. The player can have Focus or Priority during the opponent's turn. A change of actor must leave the bases, hand, field edges and action position in place.

## Interaction checks

| Player goal | Interaction | Test case |
| --- | --- | --- |
| Read a field | Tap its info icon. The button keeps the field name for screen readers. | Field rules |
| Use a full base | Drag a unit by its face. Hold it to inspect the numbered gear. If gear is a legal target, drop the spell onto the corresponding host and item pair over the hand. | Nine per base · Target the second Sword |
| Respond to a spell | Read left to right. Entry 1 resolves next. A top red line marks the opponent. A bottom teal line marks you. Tap to inspect. Drag a counter to an eligible entry. | Five public spells · Pass to resolve |
| Reach an older copy | Tap an arrow to browse five entries at a time. During a drag, hold over the arrow for 460 ms to turn the page. Release over the chosen spell. | Twelve spells · Aim at 9 · After release |
| Act on the opponent's turn | Check the turn at the top and the active decision at bottom right. Drag a legal hidden card, or hold to inspect it. | Your Focus · Other seat · Owner view |
| Spend runes | Drag from a matching basic rune group to Energy or Power. Each segment retains its instance ID. The fraction shows ready runes over total runes in play. | Dense bank |
| Pick from a large hand | Use the hand arrows when the remaining card edges would be too narrow. The mat stays in place. | Large hand · Local practice |

### Validation

An earlier layout check covered 70 local cases in each of Chromium and WebKit across five landscape sizes. The document stayed within the viewport. No measured decision panel required vertical scrolling beyond one pixel of rounding. These measurements exclude optional card inspection and match history. The tests use browser touch emulation. They do not measure thumb accuracy on physical devices or cover hosted matches.

The 568 × 320 test checks all 18 base units, two field units and a concealed card across three chain pages. It checks the same hit positions and action bounds before and after paging. A separate touch test reaches entry 9 without lifting. Cancelling over Pass submits no action.

## Who acts next

Use the engine's turn owner for the turn label. Use the outstanding decision for the action button. A required choice takes precedence over passing. Never auto-pass because of a change in orientation.

| Visible state | What I can do | What follows |
| --- | --- | --- |
| My turn, open Main Phase | Play, activate, move, hide, use runes or end the turn | End turn starts the turn transition |
| Opponent's turn without a local decision | Inspect public information and my cards, adjust my response settings | A passive status stays in the action position |
| One or more pending showdowns | Select a highlighted field if asked, finish any triggers | Open the selected showdown |
| Opponent's turn, my Focus in an open showdown | Play a legal Action or Reaction, use a legal ability or pass Focus | The first pass hands off Focus. Consecutive passes close the showdown |
| My turn, opponent's Focus | Wait for their decision | Keep my hand and both sides of the combat visible |
| Either turn, chain open for responses | Only the Priority holder may respond. Show the top source and its targets even if the other player holds Focus | Passing gives Priority to the other player or resolves the top item after consecutive passes |
| Required choice, including during resolution | Only the named player answers the choice | Resume the suspended effect |
| Resolution or animation | Wait for the result. Keep the board in place | Follow the engine's next decision. The chain can reopen or Focus can change |
| Combat closes | Attacker assigns first, then defender. Show the damage preview on units | Deal damage together, handle replacements and determine control |
| Noncombat showdown closes | Observe the control and scoring result | No damage choice |
| Match finished | Review the result or start the next game where available | Stop game inputs |

## Gesture map

This map groups all 31 commands and 25 prompts from the [native inventory](../../apps/multi-game-simulator/src/games/riftbound/interaction-inventory.ts). A direct drop can submit one complete legal action. The final finger position determines the drop, even if the last highlight still shows an earlier target. Invalid drops return the card. The automated engine checks costs and timing. A variable set, group, allocation, order or irreversible decision can require a finish control. Tap and keyboard controls remain available.

| Player goal | Input and feedback | Commands | Prompts |
| --- | --- | --- | --- |
| Setup and mulligan | Select a deck and battlefields in preparation. Tap zero to two opening cards, then keep or replace once | `mulligan` | — |
| Play a unit, Champion or gear | Drag to base, controlled field or attachment. Pick a remaining cost or mode if necessary. Only cancel a pending play when offered | `play`, `cancelPlay` | `finalizePlay` |
| Cast, counter or activate | Drag to the target, including a numbered spell on the chain. For multiple abilities, select the ability and any remaining targets | `play`, `activate`, `chooseTargets` | `targets` |
| Move | Drag a ready unit. A sole legal mover commits on release. If others can join, drag more units, drag back to remove and confirm once or cancel | `move` | — |
| Hide | Drag from hand or Champion to a controlled field with a free slot. With both intents available, drop on **Hide here** or **Play here**. Hiding pays the Hide cost and does not open a chain | `hide` | — |
| Play from face down | Starting next turn, drag the card to a legal target or destination in a response window. Skip the base cost. Apply extra costs and printed target restrictions. Play opens a chain | `play` | `finalizePlay` if needed |
| Inspect a hidden card | Hold my face-down card to read it. Focus or Priority stays visible. Use **Play from Hidden** when available. The other seat receives a concealed identifier | — | — |
| Inspect equipment | Hold the unit. Select a piece of gear and use the unit name to return. Manual marker edits are available only in assisted play | — | — |
| Use runes | Prefer automatic payment. To pay manually, drag a basic rune to **Exhaust for Energy** or **Recycle for Power**. Check the rune name before releasing | `rune` | — |
| Respond or finish | Tap the relevant pass or end-turn action. Choose Auto, Full Control or Hold when needed. Use **+30** once when offered | `setPriority`, `pass`, `endTurn` | — |
| Select cards or trigger subjects | Tap highlighted objects or use the private picker. Confirm optional sets once. Include discard, sacrifice and equipment costs | `chooseCards` | `cards`, `selectCards`, `triggerSubject` |
| Choose an effect or location | Tap a mode, highlighted field, token location or base | `chooseOption`, `chooseLocation` | `choice`, `showdown`, `token` |
| Revise spell choices | Keep or remake the targets and modes. Select the subset to retain if asked | `keepChoices`, `remakeChoices`, `chooseTargetSubset` | `spellChoices`, `targetSubset` |
| Order plays, triggers or runes | Drag a row to its new position or use the arrows. Release outside the list to cancel. Confirm once. For two items use the first choice or swap control | `chooseCards`, `orderTriggers` | `playOrder`, `orderTriggers`, `recycleOrder` |
| Inspect a deck or replacement | Choose privately. Order the remainder or choose Keep, Banish or Play | `chooseCards`, `inspectReplacement` | `inspectDeck`, `inspectReplacement` |
| Pay for an effect, equip or replacement | Tap a payment or decline. Select an amount for variable Energy or Power | `payEffect`, `payEquip`, `payDeathReplacement`, `payEnergy`, `payPower` | `effectPayment`, `equipPayment`, `replacementPayment`, `payEnergy`, `payPower` |
| Replace harm, damage or death | Tap the permitted source and check the affected unit | `chooseHarmReplacement`, `chooseDamageReplacement`, `chooseDeathReplacement` | `harmReplacement`, `damageReplacement`, `deathReplacement` |
| Assign combat damage | Review the suggested result. Tap or reorder eligible recipients to change it. Respect Tank, Backline and lethal order, then confirm | `assignDamage` | `damage` |
| Split effect damage | For two targets, drag the slider or tap a unit to move one point. Check the numbers on the units and confirm once | `assignSplitDamage` | `splitDamage` |
| Correct or concede | Use the match menu. Keep correction consent, undo and concession separate from turn and pass controls | `manualCorrection`, `concede` | — |

## Assisted tabletop

[Human games](../riftbound-assisted-mode.md) use the tabletop reducer. Players judge timing, control, legality and cost. When the entry setting is at its default, a printed Hidden card can enter a battlefield face down in one drag. This applies to one placement. Drag a spell from hand or face down to the chain to declare it. Use the Energy or Power drop area for basic runes. Pass Focus directly or approve the current chain entry. Only the author can resolve an entry after all approvals. The arrow still opens the turn action. Corrections, turn helpers and consent retain their existing reviews.

## Earlier screenshot findings

The first Chromium check found vertical overflow in 15 of 30 decision panels or lists. After the changes, all 30 cases and 28 additional cases fit in both Chromium and WebKit. The check compared document dimensions with viewport dimensions and each scrollable panel with its content. It allowed one pixel of rounding inside a panel. The five landscape sizes were 568 × 320, 667 × 270, 667 × 320, 844 × 390 and 932 × 430. The cases included English and Brazilian Portuguese controls. Card language is a separate preference.

| What the player sees | Finding | Check after the change |
| --- | --- | --- |
| Hidden card | At 667 × 320 the inspection needed 153 pixels of scrolling. | The owner can read the card and play it during the opponent's turn. Inspection alone keeps Focus. |
| Damage | Arrows covered the units and the slider was partly cut off. | Dragging changed 3 and 2 to 4 and 1. Tapping the second unit transferred one point back. |
| Gear | The first attached card started below the screen. | Two gear buttons fit. Selecting gear and returning leaves the match unchanged. |
| Triggers | The third row was clipped. It took two presses to move it to the top. | One drag produces the order 3, 1, 2. Only confirmation submits it. |
| Runes | In the 23-rune test, the center of the last Fury rune selected the first Calm rune. | All 23 centers reached the intended rune. Releasing on Power spent the selected Fury rune. |
| Deck inspection | The Portuguese panel needed 70 pixels of scrolling at 667 × 320. | All four cards and the recycle action fit. Tapping an eligible card submits the choice. |
| Chain | The count crossed the left edge. | The count and expanded entries stay inside the screen at 568 × 320. |

### Remaining touch checks

1. Check consecutive payments on a physical phone. In the 23-rune stress case at 568 × 320 and 667 × 320 the six groups measure about 27 × 25 CSS pixels each. The same domain received all nine test points at the center and at offsets of 6 pixels in either direction.
2. Check recognition in crowded combat. Damage numbers cover part of the art.
3. Check how often players change pages in a large hand. Long rules and optional lists can still scroll inside their own controls.

## Local review

Run `vp run dev:riftbound-bots` from `submodules/agnostic-simulator/apps/multi-game-simulator`. Open [the Focus scene](http://127.0.0.1:5195/?fixture=scenes&scene=opponent-turn-focus&bot=manual) or [the other seat](http://127.0.0.1:5195/?fixture=scenes&scene=opponent-turn-focus&seat=p2&bot=manual). The small gray arrow at the left of fixture captures opens test controls. It is absent from practice.

Open [the twelve-spell scene](http://127.0.0.1:5195/?fixture=scenes&scene=deep-counter&bot=manual) or [the two-Sword scene](http://127.0.0.1:5195/?fixture=scenes&scene=gear-targets&bot=manual). Use `equipped-base-overflow`, `hidden`, `hidden-waiting`, `hidden-reaction`, `counter-targets`, `discipline-chain`, `damage`, `timer-response` and `cost-paging` in the same scene selector. For the other comparisons use `split`, `equipped-board`, `equipped-trigger-order&seat=p2`, `crowded-spell`, `captain-inspect&seat=p1` and `long-spell-stack`. See [decision scenes](../riftbound-decision-scenes.md) for more cases and [phone browser tests](../../apps/multi-game-simulator/e2e/specs/riftbound-phone.spec.ts) for the touch checks.

The shared simulator owns pointer, touch, keyboard and card pickers. Riftbound owns legal destinations and timing. References include [Riot Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf), sections 117, 337–348, 421–422, 466–468 and 811, the [rules hub](https://playriftbound.com/en-us/rules-hub/) and the [Radiance FAQ](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/).

## Follow-up playtest

Check [optional payment](http://127.0.0.1:5195/?fixture=scenes&scene=optional-cost&bot=manual) and [both players’ runes](http://127.0.0.1:5195/?fixture=scenes&scene=rune-owners&bot=manual) at 568 × 320. Cancel a staged Charm with motion enabled, then drag it again immediately. The hand and turn action must respond without resizing. Trigger groups use the horizontal row when they fit and the scrollable tray for larger groups.

## Compact controls

In [equip-targets](http://127.0.0.1:5195/?fixture=scenes&scene=equip-targets&bot=manual) check that both units remain visible and the source thumbnail and expand button occupy the action corner. In optional-cost compare the two total prices. In rune-owners choose one from each player, undo and confirm. Check the visible Pass or Resolve action and its full accessible name from both seats.

## Keep both hands clear

The two scenes below have 17 local cards and 16 opposing cards.

- In [payment-full-hand](http://127.0.0.1:5195/?fixture=scenes&scene=payment-full-hand&bot=manual), drop Clockwork Keeper on the first battlefield. Change hand pages while the prices are visible. Pay the additional cost. The original card and destination must stay selected.
- In [runes-full-hand](http://127.0.0.1:5195/?fixture=scenes&scene=runes-full-hand&bot=manual), select one rune from each player. Change hand pages, undo the last selection and confirm. The hands, arrows and action corner must stay in place.
