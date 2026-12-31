import { expect } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

/** Kill the source through a spell, then target the generated Bird as an opponent. */
export function expectBirdDeathknell(cardId: string): void {
  const vengeance = "ogn-229-298";
  const discipline = "ogn-058-298";
  const order = "ogn-214-298";
  const calm = "ogn-042-298";
  const bird = "unl-t02";
  const game = new RiftboundTestEngine({
    p1: {
      hand: [vengeance],
      board: [{ cardId }, ...Array.from({ length: 6 }, () => ({ cardId: order }))],
    },
    p2: { hand: [discipline], board: Array.from({ length: 3 }, () => ({ cardId: calm })) },
  });
  const source = game.id("p1", cardId, "board");
  game.energy("p1", 4);
  game.power("p1", order, 2);
  game.playerOne.play(game.id("p1", vengeance, "hand"), { targets: [[source]] });
  game.resolveChain();
  expect(game.state.cards[source].zone).toBe("trash");
  const tokens = game.ids("p1", bird, "board");
  expect(tokens).toHaveLength(1);
  const target = tokens[0];
  expect(game.state.cards[target].location).toBe("p1:base");
  const before = might(game.state, game.state.cards[target]);
  game.playerOne.endTurn();
  game.resolveChain();
  game.energy("p2", 2);
  const cast = {
    type: "play" as const,
    card: game.id("p2", discipline, "hand"),
    targets: [[target]],
  };
  game.playerTwo.expectFailure(cast);
  game.power("p2", calm);
  game.act("p2", cast);
  game.resolveChain();
  expect(might(game.state, game.state.cards[target])).toBe(before + 2);
}
