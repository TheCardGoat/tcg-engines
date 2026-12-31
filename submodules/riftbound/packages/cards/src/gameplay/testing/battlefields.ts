import { applyAction } from "../../../../engine/src/index.ts";
import type { Action, GameState, PlayerId } from "../../../../engine/src/index.ts";
export const rune = "ogn-126-298";
export const runes = (n: number) => Array.from({ length: n }, () => ({ cardId: rune }));
export const fields = ["ogn-280-298", "ogn-297-298"];
export function act(state: GameState, player: PlayerId, action: Action): GameState {
  const result = applyAction(state, player, action);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}
export function settle(state: GameState): GameState {
  for (let i = 0; i < 100; i++) {
    if (state.prompt?.type === "orderTriggers")
      state = act(state, state.prompt.player, { type: "orderTriggers", ids: state.prompt.ids });
    else if (state.prompt || !state.chain.length) return state;
    else state = act(state, state.priority, { type: "pass" });
  }
  throw new Error("Chain did not settle");
}
