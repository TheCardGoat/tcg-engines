import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";

describe("Teemo, Strategist", () => {
  it("reveals five cards on defense, damages the attacker for Hidden cards, and recycles them", () => {
    const card = "ogn-121-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: enemy }] },
        p2: {
          board: [{ cardId: card, location: "battlefield:0" }],
          deck: [
            "ogn-135-298",
            "ogn-220-298",
            "ogn-219-298",
            "ogn-095-298",
            "ogn-049-298",
            "ogn-088-298",
          ],
        },
      },
      fields,
    );
    const target = game.id("p1", enemy),
      original = [...game.state.players.p2.deck];
    game.playerOne.move([target], "battlefield:0");
    game.playerTwo.chooseTargets([[target]]);
    settle(game);
    expect(game.state.cards[target].damage).toBe(2);
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual(
      original.slice(0, 5),
    );
    expect(game.state.players.p2.deck[0]).toBe(original[5]);
    expect(new Set(game.state.players.p2.deck.slice(1))).toEqual(new Set(original.slice(0, 5)));
  });
  it("can be hidden and played for no Energy", () => {
    const card = "ogn-121-298",
      rune = "ogn-126-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card],
          board: [{ cardId: rune }, { cardId: unit, location: "battlefield:0" }],
        },
      },
      fields,
    );
    const teemo = game.id("p1", card);
    game.power("p1", rune);
    game.playerOne.hide(teemo, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.playerOne.play(teemo);
    settle(game);
    expect(game.state.cards[teemo]).toMatchObject({ zone: "board", location: "battlefield:0" });
    expect(game.state.players.p1.energy).toBe(0);
  });
});
