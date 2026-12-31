import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Unchecked Power", () => {
  it("exhausts friendly units and deals 12 damage to all units at battlefields", () => {
    const card = "ogn-123-298",
      unit = "ogn-219-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card],
          board: [...resources(), { cardId: unit }, { cardId: unit, location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: enemy, location: "battlefield:1" }, { cardId: enemy }] },
      },
      fields,
    );
    const ownBase = game.ids("p1", unit).find((id) => game.state.cards[id].location === "p1:base")!,
      ownField = game
        .ids("p1", unit)
        .find((id) => game.state.cards[id].location === "battlefield:0")!,
      enemyField = game
        .ids("p2", enemy)
        .find((id) => game.state.cards[id].location === "battlefield:1")!,
      enemyBase = game.ids("p2", enemy).find((id) => game.state.cards[id].location === "p2:base")!;
    play(game, card);
    settle(game);
    expect(game.state.cards[ownBase]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.cards[ownField].zone).toBe("trash");
    expect(game.state.cards[enemyField].zone).toBe("trash");
    expect(game.state.cards[enemyBase]).toMatchObject({ zone: "board", ready: true, damage: 0 });
  });
});
