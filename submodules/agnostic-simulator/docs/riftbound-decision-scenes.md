# Riftbound decision scenes

See the [landscape phone layout and gesture map](./riftbound/mobile-board.md) for the controls, screenshots and both sides of an opponent-turn showdown.

Scope: the current two-player automated engine and local practice UI. A scene is a player decision or a visible game transition, not a separate page. Keep the board in place while the controls change. On landscape phones, check `deep-counter` for twelve spells with two full bases and a face-down card. Use `gear-targets` to target the second of two attached Long Swords. Manual tabletop controls remain a separate surface.

## Rules and setup

[Official Core Rules, updated 2026-10-09](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf) are the rules source checked for this audit:

- Rule 117: draw four, replace up to two, draw replacements, then recycle the set-aside cards.
- Rule 487: Duel randomly selects one battlefield from each registered set of three.
- Rule 488: Match lets players select a battlefield. Used fields retire between decided games. A single practice selection does not implement a best-of-three match lifecycle.
- Rules 466–467: showdown precedes combat damage. Combat uses ordered lethal allocation, including Tank and Backline restrictions. Effect damage split is a different choice.

The engine chooses battlefields in `GameConfig` before `createGame`. There is no battlefield-selection action. Do not alter this boundary by inventing a gameplay prompt.

## Complete scene inventory

This maps the current 25 `Prompt` variants and the non-prompt action states into reusable UI families. New prompt variants must update this inventory.

| Scene | Engine input | UI requirement |
| --- | --- | --- |
| Battlefield setup | `GameConfig.battlefields` | Landscape card choices; random Duel default; explicit practice selection |
| Mulligan | `mulligan` phase/action | Shared card selection, 0–2 cards, Keep/Replace, opponent waiting state |
| Main actions | `play`, `activate`, `endTurn` | Source-card actions, current player, persistent confirmation area |
| Rune resources | `rune` | Energy versus Power choice and readable payment preview |
| Movement | `move` | Select a unit group and a legal base/battlefield destination |
| Hidden cards | `hide`, facedown `play` | Own-card identity, legal field, opponent privacy |
| Play finalization | `finalizePlay`, `play`, `activate` | Targets, modes, Repeat, optional costs, discounts, destinations, Show Off |
| Chain response | `chain`, `pass` | Ordered sources, priority and response/pass controls |
| Showdown | `showdown` state | Battlefield, attacker/defender, focus, combat status, pass |
| Combat damage | `damage`, `assignDamage` | Ordered units, budget, lethal preview; engine validates order |
| Split effect damage | `splitDamage`, `assignSplitDamage` | Per-target amounts, remaining budget, validation |
| Card selection | `cards`, `selectCards`, `triggerSubject` | Shared selection and min/max; discard, sacrifice, predict, recycle, buff spend, hidden overflow, entry and token replacement reasons |
| Target selection | `targets`, `targetSubset` | Target groups and optional subsets |
| Effect choice | `choice` | Shared choice chips and source identity |
| Location choice | `showdown` prompt, `token` | Eligible battlefields/bases with board context |
| Ordering | `orderTriggers`, `playOrder`, `recycleOrder` | Shared order controls, source cards and explicit sequence direction |
| Inspection | `inspectDeck`, `inspectReplacement` | Card selection, remainder order, Keep/Banish/Play; preserve private identities |
| Replacement | `damageReplacement`, `deathReplacement`, `harmReplacement` | Affected object/effect and available alternatives |
| Payment | `effectPayment`, `equipPayment`, `replacementPayment`, `payPower`, `payEnergy` | Pay/Decline, bounded amount, resource allocation |
| Reconsider spell | `spellChoices` | Current targets, Keep/Change |
| Automatic transitions | scoring, channel, draw, result | Short feedback and persistent status; no modal decision |

## Shared components and boundaries

Use `@tcg/simulator-ui` for generic interactions: `InteractionResolutionPrompt` supports embedded selection, ordering and allocation; `ChoiceChips` supports discrete choices; `DeckRevealShelf` supports inline inspection; card rows/grids and bounded number controls provide common primitives. `@tcg/simulator-presentation/opening` owns shared opening visuals. Game-specific rules and labels stay in Riftbound.

`HumanActionControls.tsx` owns action drafts and confirmation. `AutomatedPractice.page.tsx` provides current state and applies commands. `human-decision.ts` covers the prompt union. `RiftboundDecisionLayout.tsx` reserves board and rail space. Scene components must never apply engine actions while rendering.

## Implemented control mapping

`RiftboundDecisionLayout` reserves the board and an independently scrolling rail. `HumanActionControls` reviews and confirms drafts inline, with no decision modal. `RiftboundActionSummary` resolves card images through the player projection, including authorized inspection cards. The dedicated opening and combat scenes reuse shared card components. `RiftboundBattlefieldSetup` supplies an explicit practice override when a new session starts.

Every current prompt has the following route. “Action list” means the engine-generated options remain available through **Cancel**, then **More actions** when needed. It is a functional fallback, not a dedicated editor for every card-specific parameter.

| Prompt types | Implemented route |
| --- | --- |
| `cards`, `selectCards`, `triggerSubject` | `RiftboundPromptEditor` shared card grid with count bounds |
| `inspectDeck` | Card grid and remainder-order arrows |
| `inspectReplacement` | Card grid and Keep/Banish/Play chips after choosing an action |
| `targets`, `targetSubset` | Grouped target chips; engine validates requirements |
| `choice` | Choice chips |
| `showdown`, `token` | Location chips |
| `splitDamage` | Numeric allocation editor and remaining total |
| `damage` | `RiftboundDamageOrderScene`, then order editor and engine validation |
| `payPower`, `payEnergy` | Bounded amount editor and resource-allocation disclosure |
| `playOrder`, `recycleOrder`, `orderTriggers` | Select action, then reorder in inline review |
| `damageReplacement`, `deathReplacement`, `harmReplacement` | Action list, source-card summary, inline confirmation |
| `effectPayment`, `equipPayment`, `replacementPayment` | Pay/Decline action list, applicable payment fields, inline confirmation |
| `spellChoices` | Keep/Change action variants, target summary, inline confirmation |
| `finalizePlay` | Play variants and Cancel play in action list, payment review |

The 25 prompt variants are covered by these rows. Mulligan is a phase rather than a prompt. `RiftboundMulliganScene` edits the opening selection; `RiftboundPriorityScene` shows chain order and a legal-checked Pass control. Rune actions remain in **Fund runes manually**. Group movement has a separate editable unit/destination control. Hidden plays and activations retain the action-list fallback.

### Current limits

- Card-specific modes, repeat choices, extra card costs, discount allocation, Show Off and destinations on a play are selected from generated action variants. Their draft summaries are readable, but these parameters do not all have independent editors. **More actions** expands the candidate list by 40; large combinations can require many pages.
- Optional target costs and modes remain properties of the selected action variant. Editing target chips does not change those properties. Cancel returns to other variants.
- Combat review shows the order, total damage, current Might and marked damage. It does not predict exact post-replacement damage per unit; engine validation remains authoritative.
- A payment draft may need manual rune funding. Cancel returns to the rune controls. Automatic payment planning applies to play/activation drafts.
- The dedicated scene fixtures cover representative families, not all 25 prompt variants or all card-specific combinations. Existing focused component tests add coverage; a browser pass on those fixtures is not exhaustive card validation.
- The automated page supports a single local practice game. Its battlefield override is not a multi-game Match controller. Manual practice and hosted match sidebars now include an opening guide using existing tabletop commands; full game decisions on that surface remain player-controlled.

## Deterministic review

On the existing bot-preview server, open `/?fixture=scenes`. The fixture selector covers opening hand, main actions/movement, showdown, response chain, combat damage, split damage, deck inspection, play ordering, automatic activation payment, resolution payment and game over. `DecisionScenesFixture.page.tsx` arranges cards with `RiftboundTestEngine`, then reaches each decision through public actions. It does not fabricate prompt objects. Reset restores the same state. The Human seat selector switches between player-one and player-two projections. Each seat uses the same editable controls and public engine actions. Controls wait when the other seat has the decision. Switching seats clears local drafts and changes private-card visibility. This is local QA seat switching, not two authenticated clients or a hosted automated mode.

`DecisionScenesFixture.page.test.tsx` verifies that each setup is deterministic, reaches its intended state, and exposes an executable action. This does not replace browser checks or establish coverage for every card-specific choice.

## Acceptance

- Every family above has explicit controls or a documented shared fallback; no valid action is silently removed.
- Confirm submits the edited draft. Cancel leaves game state unchanged. Invalid drafts show the engine error and cannot submit.
- The board rectangle stays fixed between choices, including waiting and finished states. Changing rail content must not change board scale.
- Selection, ordering and amount controls work with keyboard and pointer input. Focus remains visible. Card names remain available without hover.
- Selection transitions use short opacity/color feedback. Reduced-motion preference disables nonessential motion. Avoid camera movement, layout animation and repeated pulsing.
- Inspection and hidden-card scenes expose only identities available to the viewer.
- Review desktop and narrow portrait sizes in the in-app browser, including the actual confirmation interaction. Review tall private choices for internal scrolling and reachable controls.
- Local fixture and engine checks do not prove hosted auth, transport, persistence, Match lifecycle, or multiplayer formats.


## Manual opening guide

`RiftboundOpeningGuide` is shared by assisted practice and hosted match sidebars. It uses the existing observed-revision tabletop helper batches. It has no automated-engine dependency.

1. Choose the agreed battlefield. Keep that card face up at the top of the battlefield pile; retain the other fields face down in the same pile.
2. Inspect the main deck privately, select a Champion unit, move it to the Champion zone, close inspection, and shuffle the remaining deck.
3. Draw four when the hand is empty.
4. Select up to two cards with the shared CardGrid and apply the existing mulligan helper, or keep the hand.

Players still agree on first player, format, legal Champion/Legend pairing, and retired battlefields in a Match. The guide does not create a reserve zone or change hosted game rules. Stale reviewed batches cannot confirm. The sidebar remains a user-controlled surface; the guide does not open a modal or move the board.
