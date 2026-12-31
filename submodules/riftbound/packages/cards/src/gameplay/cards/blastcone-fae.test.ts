import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Blastcone Fae", () => {
  it("reduces a chosen unit's Might to a minimum of one when played", () => {
    const card = "ogn-097-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [card], board: resources() }, p2: { board: [{ cardId: unit }] } },
      fields,
    );
    const target = game.id("p2", unit),
      before = might(game.state, game.state.cards[target]);
    play(game, card);
    game.playerOne.chooseTargets([[target]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(Math.max(1, before - 2));
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[target])).toBe(before);
  });
  it("can be played from Hidden during the opponent's turn", () => {
    const card = "ogn-097-298",
      rune = "ogn-089-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card],
          board: [{ cardId: rune }, { cardId: unit, location: "battlefield:0" }],
        },
        p2: { hand: ["ogn-058-298"], board: [{ cardId: rune }, { cardId: rune }] },
      },
      fields,
    );
    const fae = game.id("p1", card, "hand"),
      target = game.id("p1", unit, "board");
    game.power("p1", rune);
    game.playerOne.hide(fae, "battlefield:0");
    game.playerOne.endTurn();
    game.energy("p2", 2);
    game.playerTwo.play(game.id("p2", "ogn-058-298", "hand"), { targets: [[target]] });
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.play(fae);
    game.playerOne.chooseTargets([[target]]);
    settle(game);
    expect(game.state.cards[fae]).toMatchObject({ zone: "board", location: "battlefield:0" });
  });
});
