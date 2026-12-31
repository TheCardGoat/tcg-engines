import { createTestGame } from "../../../../engine/src/index.ts";
import type { DeckList } from "../../../../engine/src/index.ts";
import { act, settle, rune } from "./battlefields.ts";
export function startWithBattlefield(field: string) {
  const deck: DeckList = {
    legend: "ogs-023-024",
    champion: "ogs-007-024",
    main: Array<string>(12).fill("ogn-219-298"),
    runes: Array<string>(12).fill(rune),
    battlefields: [field],
  };
  let state = createTestGame({
    players: [deck, { ...deck, battlefields: ["ogn-278-298"] }],
    seed: 9,
    firstPlayer: "p1",
  });
  state = act(state, "p1", { type: "mulligan", cards: [] });
  state = act(state, "p2", { type: "mulligan", cards: [] });
  return settle(state);
}
