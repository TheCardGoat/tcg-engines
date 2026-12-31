# Riftbound mobile · Open Edge

**Implementation plan · Landscape 1v1 · 21 December 2026**

Use the **grouped counters** on both bases. Keep the two battlefields side by side, the right edge open and the action button fixed at bottom right. Players should be able to read both bases, respond on the opponent’s turn and finish a play without changing views.

![Selected ImageGen board with aligned counter groups, a seven-item chain and a fixed Pass button](images/01-grouped.png)

**Reference 01 governs the layout.** The three studies at the end supply specific details only. These are original ImageGen concepts. Use live game data, localized labels, existing card art and controls in the simulator. The sample numbers illustrate placement. Never derive values from the drawing.

## 1. Build the two counter groups first

Give each base one dark, lightly outlined group. Use the same four fixed columns in the same order on both sides. Center a white icon above each value. Use tabular digits, one thin divider between columns two and three, and a consistent gap from the last card. Keep the menu separate.

| Column | Icon | Opponent | You | Behavior |
| --- | --- | --- | --- | --- |
| Base Might | Crossed swords | 18 | 33 | Show the current base total. Keep the existing breakdown available. |
| Base units | Person | 4 | 6 | Count units in the base. Exclude attachments and other non-unit cards. |
| Main deck | Stacked cards | 25 | 23 | Show remaining cards. Preserve permitted deck actions and drop targets. |
| Trash | Bin | 3 | 4 | Show the pile size. Open or select from the pile when allowed. |

- Anchor both groups to one grid. A change in the hand, base, deck or chain must leave their column centers aligned within **1 CSS pixel**.
- Keep the cells present for an empty base. Show zero for a known empty value and an accessible unknown marker for a concealed value. Preserve existing visibility rules.
- Keep deck and Trash as separate touch targets. Give each control an accessible name with the seat, purpose and value. Keep the rune deck, banishment and opponent hand counts outside this group.
- Anchor the three-dot menu at the far upper right. Center it vertically on the upper group. Put settings, log and secondary controls there. Keep time-sensitive actions on the board.

**Starting dimensions to test.** On an 844 × 390 viewport, try an 80 px left column and two 192 × 40 px groups with 48 px cells. At 568 × 320, try 56 px and 132 × 34 px groups with 33 px cells. Reserve at least 44 × 48 px for the primary action. Respect device insets. Adjust spacing and card overlap before reducing touch areas. These dimensions are proposed targets.

## 2. Place the other zones

| Area | Layout and behavior |
| --- | --- |
| Left column | Opponent at top, local player at bottom. Keep the round Legend and square Chosen Champion separate. Retain the empty slot when the Champion leaves it. Attach the turn marker to the active seat, clear of the hand count. |
| Score | Put large gold and mint point totals above and below a shared trophy and victory goal. Read the goal from the match. Keep points visually distinct from Might. |
| Runes | For each domain, show the icon and **ready / total in play**. For example, 2/3 means two ready and one spent. Use a violet card fan with its own remaining rune-deck count. Keep zero visible. Allow a third domain. |
| Bases | Keep the card order and expose a draggable part of each card. Compress gaps first, then overlap evenly. Keep the opponent hand count and any banishment control clear of the units and counters. |
| Battlefields | Retain the existing split, combat totals, hidden cards and rules icon. Keep names available on inspection. Preserve any extra field the match supplies. Let field art reach the right edge. |
| Local hand | Fan from the bottom. Expose costs and selectable edges, including the last card. End the hand before the action button. Reserve that space even when waiting. |
| Staged cards | Float a short overlapping stack over the right field only while a chain exists. Keep the next item on top and place Priority below. A seven-item chain shows **+6** behind the top item. Keep the menu, counters and action button clear. |

## 3. Keep the next action predictable

The turn marker answers “Whose turn is it?” The field or chain shows who has Focus or Priority. The bottom-right control answers “What can I do now?” Use the current legal decision for that control. A required choice takes precedence over passing.

| State | Board interaction | Fixed bottom-right position |
| --- | --- | --- |
| Opening hand | Select the actual cards and retain selected marks. | Confirm the legal selection. |
| Main phase | Drag to play, hide, activate or move. Highlight legal destinations. | End turn when legal. |
| Opponent’s turn, local Focus | Mark the active showdown. Keep legal hidden cards and hand responses usable. | Pass Focus with the applicable outcome. |
| Chain, local Priority | Show source and targets. Expand the stack on tap or drag hover. Keep order, ownership, paging and direct drops onto older entries. | Show the legal pass or resolution action. |
| Required choice or payment | Highlight legal cards or runes in place. Show selection progress and undo beside the action. | Confirm only when necessary. Never offer Pass during a mandatory choice. |
| Combat | Keep damage, buffs and target order on the affected cards. | Confirm the current step if required. |
| Other player deciding or effect resolving | Keep inspection available. Identify the acting seat. | Show a passive waiting state. |
| Game over | Stop board input and retain the result flow. | Use the existing result actions. |

Keep the action rectangle stable across every transition. Preserve timer, +30s and undo when available. Releasing a dragged card over the button cancels the drag and must never pass. Leave a clear tap or keyboard alternative to drag. Keep the portrait rotation prompt and resume the same pending decision on return to landscape.

## 4. Select cards in context

- **Board and hand.** Highlight the original legal cards. Preserve their order, damage, buffs and attached gear. Let the player tap a target or drop directly on it. Use a visible selection mark in addition to color. For identical cards, keep the exact instance selected. Avoid name lists and duplicate card pickers.
- **Stack.** Collapse or move the floating stack clear of a legal board target. Expand it for a chain target without shifting either base. Keep inspection and actual drop positions in sync.
- **Opponent hand.** Show only a count by default. For an authorized blind choice, open identical backs from the count. Keep their order stable for that decision. Show checks and progress, then collapse on completion or cancellation. Use only anonymous options supplied for that viewer. Expose no private identity through images, labels, previews or drag data. If the adapter lacks anonymous options, record that dependency. Never turn a random or opponent-owned choice into a local pick.
- **Deck and Trash.** When a choice requires unseen cards, open a card view from the relevant pile. Animate from the top, bottom or Trash only when that origin is known and public to the viewer. Respect reduced motion. Show only permitted faces.
- **Payment.** Keep domain totals readable. Expand the relevant runes beside their source when individual selection is needed. Leave the entire hand and legal targets reachable. Retain existing energy, recycle, cancellation and confirmation behavior.

## 5. Implementation order and owners

Work in `submodules/agnostic-simulator/apps/multi-game-simulator`. Source paths below are relative to `src/games/riftbound/`. Keep game rules and shared simulator contracts unchanged. Reuse shared pointer handling and card inspection. Limit the layout change to landscape phones in two-player games.

| Step | Files to inspect or change | Exit check |
| --- | --- | --- |
| 1 · Record baseline | `interaction-inventory.ts`, `RiftboundDecisionScenes.tsx`, `e2e/specs/riftbound-phone.spec.ts` at app root | Capture both seats, a busy board and a pending choice before edits. Check which blind-choice data exists. |
| 2 · Set geometry | `RiftboundArena.tsx`, `board-layout.ts`, `arena-layout.ts`, `riftbound-phone.css`, `riftbound-landscape.css`, `BattlefieldSummary.tsx` | Use one grid for both groups. Reuse the totals calculation. Handle the empty-zone early return in `RiftboundZoneTotals` without changing field behavior. Verify both phone widths before styling. |
| 3 · Fit cards and resources | `RiftboundCardZone.tsx`, `RiftboundHand.tsx`, `RiftboundScore.tsx`, `RiftboundResourceWidget.tsx`, `RiftboundRuneArea.tsx`, `RiftboundRuneChoice.tsx` | Keep cards, rune choices and pile controls reachable on a full board. |
| 4 · Bind timing and chain | `RiftboundPhoneChain.tsx`, `RiftboundTimingIndicator.tsx`, `RiftboundShowdownHud.tsx`, `RiftboundPriorityControls.tsx`, `RiftboundPassTimer.tsx` | Keep the existing chain navigation and timing semantics. Verify on the opponent’s turn with and without a local response. |
| 5 · Connect choices | `use-automated-board.tsx`, `RiftboundBoardDecisionAnchors.tsx`, `RiftboundDecisionTray.tsx`, `RiftboundFieldDamageControls.tsx`, `RiftboundPileReveal.tsx`, `RiftboundDeckPeek.tsx` | Select duplicate cards, gear, blind backs when supported, and individual runes. Confirm no target or hand card is blocked. |
| 6 · Validate | Extend the phone spec and focused layout, totals and interaction tests. | Save comparable screenshots and record the results below. |

## 6. Acceptance checks for implementation

Run the phone suite from the app root with `pnpm run e2e e2e/specs/riftbound-phone.spec.ts --project=chromium`. Check for an existing simulator on port 5193 first. The local Playwright configuration can reuse it. Test normal motion as well as the suite’s reduced-motion mode.

| Case | Evidence required |
| --- | --- |
| Geometry | At 568 × 320, 667 × 375 and 844 × 390, compare both groups with 0, 1 and 9 units per base. Include single- and double-digit values, zero decks and hidden totals. Measure column centers and the action rectangle. No page scroll, clipped labels or overlapping hit areas. |
| Crowding | Test 8 and 12 cards in hand, a third domain, a played Champion and 0, 1, 5 and 12 staged items. Drag the last hand card and target item 9. Verify both bases and a face-down field card stay fixed. |
| Decisions | Capture both seats during Focus on the opponent’s turn, Priority, a hidden response, damage, undo and a mandatory choice. Check timer extension and expiry. Test long Portuguese labels and 667 × 270. |
| Privacy and payment | Test a blind multi-pick when supported and check both viewer projections. Target the second copy of a card. Pay and cancel with Targon’s Peak rune selection during actual play. Check top, bottom and Trash reveals. |
| Regression | Rotate away and back during a choice. Inspect desktop and multiplayer for unintended changes. Play three complete mobile bot games, including Targon’s Peak. Capture before/after screenshots, match seeds when available and any missed states. Use fixtures to cover gaps and label them separately. |

Record the viewport, seat, turn, decision and result for each capture. Distinguish emulation from physical-device checks. These are planned checks. The concept images provide no gameplay test evidence.

## ImageGen detail references

**02 · Rune deck, option A only.** Use the left example for the violet fan, remaining count and ready/total rows.

![Rune counter study. Use A on the left.](images/02-runes-A.png)

**03 · Staged cards, option B only.** Use the overlapping cards in the center. Reference 01 governs the button, Priority label, piles and open edge.

![Stack study. Use only the angled cards in B.](images/03-stack-B.png)

**04 · Opponent hand, expanded state only.** Use the five identical backs and the selected mark. Keep the grouped counters and fixed action position from reference 01.

![Blind hand selection with one of two required choices marked](images/04-blind-fan.png)
