import { expect } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

/** Empower through its public ability and exercise its granted combat or targeting rule. */
export function expectEmpoweredKeyword(
  card: string,
  energy: number,
  power: string[],
  kind: "assault" | "shield" | "deflect",
  amount: number,
) {
  const enemy = "ogn-088-298",
    spell = "ogn-058-298",
    rune = "ogn-007-298";
  const runes = () => Array.from({ length: 16 }, () => ({ cardId: rune }));
  const game = new RiftboundTestEngine(
    {
      p1: { board: [...runes(), { cardId: card }] },
      p2: {
        hand: [spell],
        board: [
          ...runes(),
          ...(kind === "assault"
            ? [{ cardId: enemy, location: "battlefield:0" as const }]
            : kind === "shield"
              ? [{ cardId: enemy }]
              : []),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const id = game.id("p1", card, "board");
  if (energy) game.energy("p1", energy);
  for (const domain of power) game.power("p1", domain);
  game.playerOne.activate(id, 0);
  game.resolveChain();
  const before = might(game.state, game.state.cards[id]);
  if (kind === "assault") {
    game.playerOne.move([id], "battlefield:0");
    expect(might(game.state, game.state.cards[id])).toBe(before + amount);
  } else if (kind === "shield") {
    game.playerOne.move([id], "battlefield:0");
    game.pass();
    game.pass();
    game.resolveChain();
    game.playerOne.endTurn();
    game.resolveChain();
    game.playerTwo.move([game.id("p2", enemy, "board")], "battlefield:0");
    expect(might(game.state, game.state.cards[id])).toBe(before + amount);
  } else {
    game.playerOne.endTurn();
    game.resolveChain();
    game.energy("p2", 2);
    const action = { type: "play" as const, card: game.id("p2", spell, "hand"), targets: [[id]] };
    game.playerTwo.expectFailure(action);
    game.power("p2", rune, amount);
    game.act("p2", action);
    game.resolveChain();
    expect(might(game.state, game.state.cards[id])).toBe(before + 2);
  }
}
