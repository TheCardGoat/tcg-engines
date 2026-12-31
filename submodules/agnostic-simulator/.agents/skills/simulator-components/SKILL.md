---
name: simulator-components
description: Build or review reusable UI and interactions in the multi-game simulator. Use for board controls, card selection, player prompts, or behavior repeated across games or match modes.
---

# Simulator components

## Find the existing behavior

Start with what the player does. For example, search for selecting cards,
passing control, or answering a request. Games can use different names for
the same action. Check the [public UI exports](../../../packages/simulator-ui/src/index.ts),
the [shared app flows](../../../apps/multi-game-simulator/src/simulator), and
one game that already supports the action. The component inventory in
`/component-catalog` helps locate renderers and compare their states. Follow
an import into a playing board to see who owns the state and what the control does.
For card movement and playback, use the [simulator animations skill](../simulator-animations/SKILL.md).

## Choose what to share

- **Use an existing component** when its interaction fits. For example,
  Cyberpunk and Riftbound use `PointerDragDropSurface` for pointer, touch,
  and keyboard input. Each game supplies its card visuals, legal destinations,
  and drop action. [Cyberpunk board](../../../apps/multi-game-simulator/src/games/cyberpunk/components/GameBoard/DragDropContext.tsx) · [Riftbound board](../../../apps/multi-game-simulator/src/games/riftbound/RiftboundArena.tsx)
- **Share behavior across different presentations.** Alpha Clash and Riftbound
  both use `useGameStateCorrection` for hosted requests. The hook tracks the
  proposal and server approval. Each game presents its own response controls
  in its established board layout.
  Check for a shared hook before building a request lifecycle into a prompt.
  [Correction hook](../../../apps/multi-game-simulator/src/simulator/correction/useGameStateCorrection.ts)
- **Extract the common part** when existing callers repeat the same behavior.
  Put reusable rendering and input in `packages/simulator-ui`. Keep flows
  that depend on the multi-game app in `apps/multi-game-simulator/src/simulator`.
  Engines determine legal actions. Adapters project what the viewer can see
  and do. Pass those values and callbacks into the shared component. If its
  implementation needs a switch on the game name, look for a smaller common part.
- **Keep a game-specific composition in the game.** For repetition within
  one game, its practice, hosted, and fixture routes can all render the same
  control with different data and callbacks. Extract across games when their
  actual callers can use the same behavior. Migrate the callers in scope.

## Check the result

Exercise the action on the affected game's full board, including what the
player sees after acting. When a shared default affects another game, check
that game in the same state. Use a focused test for input or state changes
and a fixture for visual changes. A fixture should render the same component
as play. When exported components change, follow the
[catalog inventory instructions](../../../packages/simulator-ui/docs/tabletop-framework.md#live-catalog-and-source-inventory).
