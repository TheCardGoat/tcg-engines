# Tabletop UI framework

Start with the player action. Check the [component library](../src/components),
the [presentation package](../../simulator-presentation/README.md) and
[another game](../../../apps/multi-game-simulator/src/games) before adding a component.
Share a behavior when the games agree on its inputs and result. Keep the table
layout, labels and card rules with the game.

## Ownership

| Owner                         | Responsibility                                                                                                                                  |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Game engine                   | Accepted state, legal commands, random outcomes, timers and visibility                                                                          |
| Game adapter                  | Project a view for one seat. Supply public card faces, counts, legal candidates and stable IDs. Convert a confirmed choice to a native command. |
| Game board                    | Place zones, select artwork, name markers, arrange the HUD and decide which objects a player may inspect.                                       |
| `@tcg/simulator-ui`           | HTML controls, input, card zones, focus, panels, selection and animation anchors                                                                |
| `@tcg/simulator-presentation` | Card geometry, camera helpers, textures, 3D surfaces, poses, token artwork, motion and sound                                                    |

Use `SimulatorEntity`, `SimulatorZone` and `SimulatorCounter` from
`@tcg/simulator-contract`. The interaction protocol carries the available choices.
A preview, drag or animation cannot change the match state. Only the engine can
accept a command. Keep draft state and visual state separate from accepted state.

## Shared controls

| Player action                  | Reuse                                                                                                         | Supply from the game                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Read or select a card          | `CardFace`, `SimulatorEntityVisualProvider`, `CardInteractionFrame`                                           | Public face, skin, inspection and legal action                  |
| Arrange a hand or row          | `CardFan`, `HandZone`, `CompactHandZone`, `CardGrid`, `CardRow`                                               | Order, density and available space                              |
| Use a fixed position           | `SingleCardZone`, `FixedSlotCardZone`, `CardSlot`, `EmptyZone`                                                | Slot order, capacity and empty label                            |
| Read or open a pile            | `DeckStackZone`, `DiscardPileZone`, `CardStack`, `DeckRevealShelf`                                            | Count, visible top card and permitted action                    |
| Show a concealed count         | `FaceDownCards`                                                                                               | Public count, display limit and anonymous back artwork          |
| Show an attachment or resource | `TabletopAttachmentStack`, `ResourceCardZone`, `TokenRow`                                                     | Legal relationships, orientation and payment semantics          |
| Read counters                  | `TabletopCounterBadge`, `CardCounterRow`, `CounterBadge`, `CounterToken`                                      | Values, names, visibility and which counter must remain visible |
| Select a die or show a coin    | `TabletopDie`, `TabletopDieButton`, `TabletopCoin`, `TurnOrderCoin`                                           | Value, symbol, result and legal input                           |
| Choose targets or pay costs    | `InteractionWorkspace`, `useInteractionBoard`, `InteractionDraftPrompt`                                       | Current viewer, request, visible IDs and submit callback        |
| Inspect or move                | `CardContextMenuController`, `CardInspector`, `CardDetailSheet`, `PointerDragDropSurface`, `TargetingOverlay` | Input policy, permitted destinations and details                |
| Read the match                 | `SimulatorViewportShell`, `SimulatorMatchSidebar`, `MobilePlayerRail`, `TurnIndicator`, `ClockReadout`        | Seat arrangement, turn state, clocks and actions                |
| Review or reconnect            | `EventLogPanel`, `ChatPanel`, `MatchHistoryPanel`, `ConnectionPanel`, `PostGameModal`                         | Viewer-safe records, status and available recovery actions      |

### Card controls and privacy

- Use `CardZone` for standard dispatch by layout. Use a specific zone when the
  host supplies extra layout constraints. Set `fill` only inside a sized slot.
  The zone owns its animation anchor, including when empty. A wrapper for spacing
  must not register the same anchor a second time.
- Give a card one active input owner. Passive faces do not need a button.
  A custom control owns keyboard access and its accessible name. A custom face
  renderer receives a projected face. Keep the original target in a callback
  when a game allows a face-down choice.
- For a count alone, use `FaceDownCards`. Its callback receives a slot index
  and visible count. Use registered entities instead when individual cards must
  move, receive focus or be selected. Project hidden faces before building image
  URLs, titles, data attributes, prompts, logs and motion snapshots.
- Scope `ZoneCardTargetsContext` to active board zones. Supply the result of
  `useInteractionBoard`. An eligible public card can then answer the current
  draft. Inspectors and duplicate previews stay outside this scope. Provide a
  prompt picker for candidates that the board cannot display.
- Use `createSimulatorAnimationScope` for accepted transitions. The command gate
  controls when input resumes. When the viewer changes, avoid a transfer that
  combines the previous viewer’s private source with the next viewer’s destination.

### 2D and 3D

The game owns its camera, coordinates, hit areas and board geometry. Use
`TabletopCanvas` for the renderer and `useSceneTextures` for the visible artwork.
Pass only URLs that the current viewer may see. The cache deduplicates loads,
cancels obsolete requests and disposes textures. The `ready` set describes
the current view. Keep the HTML face until all visible layers of a stack are
ready. Recompute the fallback positions after a resize.

Use `SceneCard` for a standard 3D face or `SleevedSceneCard` for a raised rim.
The two use the same outline and texture coordinates. Keep the DOM control
aligned with the visible mesh. A renderer failure must leave the match and its
input state available. Use `onUnavailable` for a board-specific recovery action,
or `fallback` for an inline alternative. Retry by remounting only the canvas.
See [shared counters](../../../docs/simulator-counters.md) for overlay placement.

## Game examples

| Game             | Shared behavior                                           | Game-owned composition                                        |
| ---------------- | --------------------------------------------------------- | ------------------------------------------------------------- |
| Alpha Clash      | 3D cards, counter tokens and canvas recovery              | Arena placements, combat and zone overflow                    |
| Cyberpunk        | Sleeved 3D cards, piles, dice and projected HTML fallback | Gear layers, Gig strip, Fixer actions and camera              |
| Flesh and Blood  | Single slots, piles and counter summaries                 | Equipment, combat chain and item activations                  |
| Grand Archive    | 3D card poses, counter summaries and renderer retry       | Lineage, damage placement and the counter inspector           |
| Gundam           | Deck, discard, damage markers and concealed backs         | Shield positions, unit pairings and resource row              |
| Hubworld Aidalon | 3D cards, fan, opening grid and concealed backs           | Council, location lanes and portrait layout                   |
| Lorcana          | 3D cards, fan, hand concealment, piles and damage         | Ink, lore, exertion and per-area fallback                     |
| Naruto           | Concealed backs and inline markers                        | Leader, support and character slots                           |
| One Piece        | Card zones, markers, input drafts and decision prompts    | Mirrored player mats, Life stacks, DON!! and practice handoff |
| Riftbound        | 3D cards, choice grids, die face and opening coin         | Battlefield layout, priority and the decision after the toss  |

## Live catalog and source inventory

Open `/component-catalog` in the local multi-game simulator.

- **Inventory** lists runtime exports from both shared packages and each game.
  It includes compositions and providers. The direct-use filter counts named
  imports rendered in game JSX, including aliases. It excludes tests, examples
  and indirect use through wrappers. A source reference alone cannot establish
  runtime behavior. The owner distinguishes same-named exports.
- **Shared library** opens isolated examples with a selected game renderer and
  public fixture data. The card-set selector lists the games that supply this
  adapter. A shared example does not count as a production game fixture.
- **Production board** loads a game’s own fixture or local practice route on
  request. Use the phone control to test the narrow layout. Unload the board
  before moving to the next game. **All games** compares the available views.
- **Counters** compares the HTML and 3D faces at different values and rotations.
  Storybook also includes **Simulator UI / Tabletop Library**.

After changing a public export or direct use, run these commands from
`apps/multi-game-simulator`.

```sh
node scripts/catalog-inventory.mjs
node scripts/catalog-inventory.mjs --check
```

Add preview mappings in
[fixture-registry.ts](../../../apps/multi-game-simulator/src/components/component-catalog/fixture-registry.ts)
only for components that the example renders. Keep missing previews visible.

## Design system

Use Mantine for dialogs, menus and standard controls. Follow `DESIGN.md` for
density and hierarchy. Extend `styles/theme.css` for shared tokens.

| Token or rule                                 | Use                                                                                    |
| --------------------------------------------- | -------------------------------------------------------------------------------------- |
| `--board-surface`, `--board-surface-soft`     | Readable panels and passive zones                                                      |
| `--board-text`, `--board-muted`               | Primary and secondary text                                                             |
| `--board-border`, `--board-border-strong`     | Quiet boundaries and emphasis                                                          |
| `--game-accent`                               | Selection and primary action. Add text, shape or icon cues.                            |
| `--tabletop-die-size`, `--tabletop-coin-size` | Size the face independently from its hit area. Keep interactive targets at least 44px. |
| Card aspect ratio                             | Preserve source artwork when the slot changes size.                                    |
| Spacing                                       | Use a 4/8/12/16px rhythm for operational surfaces.                                     |
| Focus                                         | Keep a visible outline clear of face masks and scrolling clips.                        |
| Layers                                        | Table → objects → interaction cues → transient effects → dialogs                       |

Keep tools in the existing drawer or sidebar. Give drag actions a keyboard
or tap path to the same decision. Use the game’s verb for the primary action.
Test empty, dense, hidden, selected, disabled, failed and reduced-motion views
where applicable. Exercise a second game after changing a shared default.

## Motion and 60 FPS contract

The target is a 16.67ms frame budget on a 60Hz display during active motion.
Idle demand rendering should not draw continuously. To verify this target,
measure the shipping composition on named devices and record failures.

Use the following budgets for performance tests.

- Reserve roughly 8ms for main-thread work and 8ms for rendering/compositing per
  active frame. These are diagnostic allocations. CPU and GPU work can overlap.
- Give immediate local press/selection feedback within 100ms. Network completion
  is separate. Keep a pending indicator until the accepted result arrives.
- Use 100–160ms for control feedback, 160–240ms for menu transitions, and
  220–400ms for ordinary card transfers. Major effects must remain skippable.
- Animate DOM `transform` and `opacity`. Avoid per-frame width, position, layout
  reads, blur, large shadow changes, and React state updates.
- Measure anchors once at transition start. Refresh on resize/layout change.
  Batch reads before writes. Use the shared drag-motion store for pointer motion.
- In R3F, mutate mesh refs in `useFrame`, reuse geometry/materials, and invalidate
  only while motion is active. Stop invalidation after convergence.
- Cap DPR by quality tier. Reduce shadows and effects before reducing card
  readability. Avoid decoding a large texture in the middle of a drag.
- Reduced motion removes travel, shake and spin. Preserve destination state,
  readable result and focus. Use the existing animation speed controls too.
- Finish or cancel transitions safely on reconnect, replay seek, route change,
  object removal and unmount. Decorative effects must not intercept input.

### Performance acceptance run

Record browser version, device, power mode, viewport, DPR, build SHA and cold/warm
asset state. Use a production build for frame-rate acceptance. A development
fixture is useful for diagnosis only.

1. Use `retailCombatGigBench`, `retailGearLegendBench`, and `handFanOverflow` with
   `ui=v2&ai=off`. Include a draw/transfer, sustained card drag, hover across the
   crowded field, dice selection, prompt opening, and viewport resize.
2. Warm assets, then capture three 10-second active-motion browser performance
   traces per case. Record frame intervals, dropped frames, main-thread long tasks,
   React commits, texture uploads, draw calls and memory. Inspect cold load separately.
3. At 60Hz, require at least 95% of frame intervals within 18ms, no sustained
   missed-frame run over 100ms, and no input-path long task over 50ms. Inspect
   p95 and p99, not just average FPS. A high-refresh display needs its own budget.
4. Run at 1440 × 900, 844 × 390 and 390 × 844. Test on a real touch device as
   well as viewport emulation. Check hit areas, focus and scroll behavior.
5. Repeat with reduced motion and an interrupted/rejected action. Confirm final
   state and accessible result match the normal path. Leave the table idle and
   confirm rendering settles. Compare memory after repeated load/unload cycles.

Do not use a screenshot, jsdom test, average requestAnimationFrame rate, or an
idle FPS counter as proof of WebGL animation performance.
