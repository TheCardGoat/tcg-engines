import { expect } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "./triggers.ts";

/** Play a spell and verify its temporary modifier and draw through game actions. */
export function expectTemporaryMight(
  card: string,
  targetCard: string,
  result: number,
  draws: number,
): void {
  const game = new RiftboundTestEngine(
    { p1: { hand: [card], board: resources() }, p2: { board: [{ cardId: targetCard }] } },
    fields,
  );
  const target = game.id("p2", targetCard, "board");
  const original = might(game.state, game.state.cards[target]);
  play(game, card, [[target]]);
  settle(game);
  expect(might(game.state, game.state.cards[target])).toBe(result);
  expect(game.state.players.p1.hand).toHaveLength(draws);
  game.playerOne.endTurn();
  settle(game);
  expect(might(game.state, game.state.cards[target])).toBe(original);
}
