# Riftbound priority controls

First version: 1 November 2026. Applies to automated practice and the automated
server adapter. The manual tabletop does not execute these rules.

## Windows

The [9 October 2026 Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf)
separate **priority** (permission to act now) from **focus** (the player who
leads the open Showdown). See 312–313 and 335–348.

- In an open Showdown, the focus player can use Action and Reaction timing.
- With a chain pending, players need priority and Reaction timing. Focus alone
  does not grant permission to respond.
- Consecutive passes resolve one top chain item. Check priority again before
  the next item. A card drawn by that resolution can create a new response.
- A completed action-origin chain transfers focus. Initial trigger chains and
  immediate Add abilities do not transfer it in the same way. Automatic focus
  transfer is not a voluntary focus pass.
- Units, gear and Add abilities resolve immediately. Do not add an artificial
  response window before they resolve.
- Required targets, ordering, payments and combat damage choices remain player
  decisions. Passing priority is different from ending a turn.

## Existing engine patterns

| Engine | Pattern used as a reference |
| --- | --- |
| [Flesh and Blood](../../flesh-and-blood/packages/engine/src/rules/auto-pass.ts) | Pass-only proof, explicit manual stops, an own-action skip mode, one-shot holds and recorded engine actions. Its per-card and scoped yield rules are game-specific. |
| [Cyberpunk](../../cyberpunk/packages/engine/src/flow/combat-progression.ts) | Automatic combat progression stops for reactions and required choices. An owner-private `hold` setting keeps the defender's reaction step open. |
| Riftbound | Separate chain priority from Showdown focus. Recheck after each pass and resolution. Never use the bounded bot suggestion list to prove that a response is absent. |

## Player controls

| Control | Behavior |
| --- | --- |
| **Auto** (default) | Pass empty chain and Showdown windows. Keep possible responses and required choices open. Never end the main phase automatically. |
| **Full Control** | Keep every actual priority/focus window open, even with no response available. No countdown or per-card override. |
| **Hold next window** | Arm while acting or waiting. Keep the next window open until an explicit pass or release. Resource actions and mode changes do not consume it. |
| **Play and hold** | Submit the play/activation and hold together, including rune payment. An illegal sequence changes neither resources nor the hold. If the action is immediate, the hold waits for the next actual window. |
| **Skip basic resource-only windows** | Enabled by default in Auto. Waive the chance to float basic rune resources when there is no other possible response. It never spends runes. Disable it to retain these windows. Full Control ignores the shortcut. |

The board shows one hand token beside the turn action: its visible diameter is
32px beside a 48px-high button, with a 48px touch target. Hover or keyboard focus
explains the action. An armed hold has a gold ring and checkmark; tapping again
cancels it. On portrait phones the action row sits above the hand and deck trays.

Open **Settings → Game → Priority behavior** for Auto, Full Control, the
resource-only shortcut, and explanations. These are match preferences, not
account-wide defaults. Local practice exposes **Play and hold** in card inspection
and in the selected card's action panel, rather than as a persistent board toggle.
The hosted action draft carries the same choice with that specific play.

The native priority fixture can also run in the standalone bot preview with
`?fixture=interactions&scenario=priority`.

Auto is conservative: a potentially timed card or ability holds the window even
when its targets or payment might be unavailable. This first version can retain
extra clicks. It does not discard a possible response because a search stopped
early, the resource pool is empty, or the card is Hidden. Empty-window timing
can still signal a lack of responses; Full Control provides manual timing.

## Command and replay boundary

`applyPriorityActions` commits the complete player sequence, then drains only
eligible pass actions. It stops at choices, holds, manual windows, or its bounded
pass limit. Each automatic pass is returned as an ordinary `RecordedAction`.
The adapter and local session retain those actions and advance their versions
accordingly. Rejected or stale commands do not change the state.

`applyAction` remains the single-action reducer for exact replay, previews and
rule tests. Replay applies recorded passes directly; it does not run today's
Auto policy over old decisions. Preferences are stored with the game, survive
resumed effect checkpoints, and appear only in their owner's projection.

## Focused evidence

- [Engine tests](../packages/engine/src/priority.test.ts): passes and replay,
  both modes, one-shot holds, atomic payment, new responses after a draw,
  Hidden cards, per-item chain windows, trigger-chain focus, damage decisions,
  resumed replacement choices and projection privacy.
- Adapter tests cover waiting-seat controls, stale/foreign requests, restoration
  and Play and hold in a payment plan.
- Simulator tests cover funded submission, waiting-seat controls and hosted
  submission. The local native fixture is
  `/simulator-ui-fixtures/game-interactions/riftbound?scenario=priority`.

Local checks do not prove a hosted multiplayer deployment or physical touch-device
behavior. No account-wide preference persistence or card-specific yields are
part of this version.
