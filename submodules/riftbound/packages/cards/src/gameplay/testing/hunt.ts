import { expect } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
export function expectHunt(card: string, amount: number) {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: card }] } }, [
    "ogn-278-298",
    "ogn-278-298",
  ]);
  game.playerOne.move([game.id("p1", card)], "battlefield:0");
  game.pass();
  game.pass();
  game.resolveChain();
  expect(game.state.players.p1.xp).toBe(amount);
  game.playerOne.endTurn();
  game.playerTwo.endTurn();
  game.resolveChain();
  expect(game.state.players.p1.xp).toBe(amount * 2);
}
