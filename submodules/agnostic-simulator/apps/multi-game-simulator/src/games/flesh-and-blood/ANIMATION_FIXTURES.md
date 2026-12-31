# Flesh and Blood animation fixtures

Flesh and Blood uses two shared animation steps. `entityTransfer` moves a
physical card between visible locations. `phaseChange` announces the current
combat step or the next turn. The board updates life totals, priority and
other state independently of these steps.

## Card movement

[The transfer mapper](./transfers.ts) compares the previous and next board
for the current viewer. Each physical card moves to its displayed destination.
A rules-stack entry can refer to an existing card. Do not animate another copy.
Bind a pending attack to its displayed card in the combat workspace.

The [server adapter](../../../../../packages/flesh-and-blood/flesh-and-blood-server-adapter/src/state-transfers.ts)
supplies location hints when private-zone counts conceal simultaneous moves,
such as pitch returns and draws. Use the displayed locations for known cards.
Match anonymous slots only when their zones and counts are unambiguous. Never
expose a hidden card identifier.

When playback starts, the board shows the destination state. The shared layer
hides duplicate artwork while the card moves. A card returning to a private
zone must show the correct face for each viewer. A draw uses `card.draw`.
All other transfers use `card.move`.

## Timing and announcements

[Shared timing values](../../../../../packages/protocol/src/animations/timing.ts)
are in milliseconds. The [playback compiler](../../../../../packages/simulator-runtime/src/animation/compile-plan.ts)
applies the player's speed once. At Normal, it multiplies each authored value by
0.70 and rounds to the nearest millisecond.

| Motion                           | Shared value | Authored ms | Normal ms |
| -------------------------------- | ------------ | ----------: | --------: |
| Card transfer                    | `transfer`   |         560 |       392 |
| Delay between starts             | `stagger`    |         100 |        70 |
| Maximum start delay              | `staggerCap` |         500 |       350 |
| Layout adjustment after movement | `layout`     |         240 |       168 |
| Reduced-motion crossfade         | `control`    |         157 |       110 |

Cards leaving the stack or combat chain in one update start together. For
other transfers, the mapper uses the card's position in the batch to set a
bounded start delay. Layout adjustment follows the last transfer.

The adapter selects one announcement per update. A new turn takes precedence
over a combat-step change. Otherwise, only the final combat step is shown.
The browser starts the announcement when the last visible transfer ends,
including any start delay. If no cards move, it starts immediately.

At Normal, the turn announcement lasts 1,120 ms and uses `turn.change`.
The combat-step announcement lasts 2,800 ms and uses `phase.change`.
The announcement can remain visible after input resumes. It adds no time to
the input lock.

[The tabletop](./FleshAndBloodTabletop.tsx) passes the saved speed to the
[shared animation provider](../../../../../packages/simulator-ui/src/animation/provider/createSimulatorAnimationScope.tsx).
With system reduced motion, only transfers remain in the visual plan. They
crossfade together without travel or layout adjustment. Setting speed to Off
settles immediately. Sound remains available when enabled. Synchronization
also replaces the board directly.

## Inspect the fixtures

Open `/animation-fixtures?game=flesh-and-blood`. The inventory lists two
enabled step types and nine disabled types. It also lists nine transfer cases
and separate examples of board feedback. A ready case has a fixture link.
Its status does not certify browser coverage.

| Fixture under `/flesh-and-blood/simulator/tests/` | What to check                                                                                                                                                                |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dual-target-open`                                | Play Snatch. Check that the combat-step announcement remains visible when priority actions become available. Resolve the hit, draw and close the chain.                      |
| `phase-turn-announcement-lab`                     | End the turn. Complete any arsenal and pitch choices. Check that the next turn is announced after the last visible move.                                                     |
| `pitch-stack-four-cards`                          | Choose the return order and confirm. Check the individual returns and draws.                                                                                                 |
| `defender-zone-exit`                              | Play Into the Muck. Defense changes from two to zero as the cards leave. Confirm that Nimblism reaches banishment once and that controls unlock. Repeat with reduced motion. |
| `boltyn-sabers-combo`                             | Play Engulfing Light and charge Bolt of Courage. Check for one attack card in the workspace and one arrival at the soul anchor.                                              |

Check desktop and mobile layouts, rapid updates, hidden faces and the final
card aspect ratio. The [transfer tests](./transfers.test.ts),
[announcement tests](./testing/fab-nonblocking-announcement.integration.test.tsx)
and [defender exit browser tests](../../../e2e/specs/fab-defender-zone-exit-animation.spec.ts)
cover local behavior. Hosted matches require separate gateway and viewer checks.
