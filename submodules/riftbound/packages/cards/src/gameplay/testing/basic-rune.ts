import { expect } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

/** Exercise a rune through the public resource actions. */
export function expectBasicRuneToProvideResources(cardId: string, domain: string): void {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId }] } });
  const rune = game.id("p1", cardId, "board");
  game.playerOne.rune(rune, "energy");
  expect(game.state.players.p1.energy).toBe(1);
  expect(game.state.cards[rune].ready).toBe(false);
  game.playerOne.expectFailure({ type: "rune", card: rune, mode: "energy" });
  game.playerOne.rune(rune, "power");
  expect(game.state.players.p1.power).toEqual({ [domain]: 1 });
  expect(game.state.players.p1.runeDeck).toContain(rune);
  game.playerOne.expectFailure({ type: "rune", card: rune, mode: "power" });
}
