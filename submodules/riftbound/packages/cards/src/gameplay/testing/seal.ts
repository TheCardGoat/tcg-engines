import { expect } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

export function expectSealAddsPower(cardId: string, domain: string): void {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId }] } });
  const seal = game.id("p1", cardId, "board");
  game.playerOne.activate(seal, 0);
  game.resolveChain();
  expect(game.state.players.p1.power).toEqual({ [domain]: 1 });
  expect(game.state.cards[seal].ready).toBe(false);
  game.playerOne.expectFailure({ type: "activate", card: seal, ability: 0 });
}
