import { describe, expect, it } from "vitest";
import { might, applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import { curtain, unit, runes, setup, settle } from "../testing/daisy-curtain-call.ts";

describe("Curtain Call", () => {
  function fixture() {
    return setup(
      { hand: [curtain] },
      { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: unit }] },
    );
  }
  it.each(Array.from({ length: 8 }, (_, mask) => mask))(
    "pays each independently selected Repeat cost (mask %i)",
    (mask) => {
      const game = fixture(),
        repeat = [0, 1, 2].filter((i) => mask & (1 << i)),
        modes = [0, ...repeat.map((i) => i + 1)];
      const cards = Object.values(game.state.cards).filter(
          (c) => c.controller === "p2" && c.cardId === unit,
        ),
        field = cards[0].id,
        base = cards[1].id;
      const energy = 4 + Number(repeat.includes(0)) + Number(repeat.includes(2)),
        power = Number(repeat.includes(1)) + Number(repeat.includes(2));
      game.energy("p1", energy);
      if (power) game.power("p1", runes.mind, power);
      const hand = game.state.players.p1.hand.length;
      game.playerOne.play(game.id("p1", curtain, "hand"), {
        repeat,
        modes,
        targets: repeat.map((i) => [i === 1 ? base : field]),
      });
      expect(game.state.chain).toHaveLength(1);
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.state.players.p1.power.mind ?? 0).toBe(0);
      settle(game);
      expect(game.state.players.p1.hand.length).toBe(hand);
      expect(game.state.cards[field].damage).toBe(repeat.includes(0) ? 2 : 0);
      expect(game.state.cards[base].damage).toBe(repeat.includes(1) ? 3 : 0);
      expect(might(game.state, game.state.cards[field])).toBe(repeat.includes(2) ? 4 : 8);
    },
  );
  it("rejects repeated modes without paying resources", () => {
    const game = fixture(),
      id = game.id("p1", curtain, "hand");
    game.energy("p1", 5);
    game.playerOne.expectFailure({ type: "play", card: id, repeat: [0], modes: [0, 0] });
    expect(game.state.players.p1.energy).toBe(5);
    expect(game.state.cards[id].zone).toBe("hand");
  });
  it("rejects targets in the wrong location", () => {
    const game = fixture(),
      id = game.id("p1", curtain, "hand"),
      target = game.id("p2", unit, "board");
    game.energy("p1", 4);
    game.playerOne.expectFailure({ type: "play", card: id, modes: [2], targets: [[target]] });
  });
  it("allows a different copy to use the same mode in the same turn", () => {
    const game = setup({ hand: [curtain, curtain] });
    for (let i = 0; i < 2; i++) {
      game.energy("p1", 4);
      game.playerOne.play(game.id("p1", curtain, "hand"), { modes: [0] });
      settle(game);
    }
    expect(game.state.players.p1.played).toBe(2);
  });
  it("suggests every ordering of all four distinct modes", () => {
    const game = fixture();
    game.energy("p1", 6);
    game.power("p1", runes.mind, 2);
    const actions = [...suggestedActions(game.state, "p1")]
      .filter((action) => action.type === "play")
      .filter((action) => action.card === game.id("p1", curtain, "hand"));
    expect(actions.length).toBeGreaterThan(0);
    expect(actions.every((action) => new Set(action.modes).size === action.modes?.length)).toBe(
      true,
    );
    expect(
      new Set(
        actions
          .filter((action) => action.repeat?.length === 3)
          .map((action) => action.modes?.join(",")),
      ).size,
    ).toBe(24);
  });
  it("preserves distinct-mode finalization through JSON", () => {
    const game = fixture();
    game.energy("p1", 4);
    expect(
      applyAction(JSON.parse(JSON.stringify(game.state)), "p1", {
        type: "play",
        card: game.id("p1", curtain, "hand"),
        modes: [0],
      }).ok,
    ).toBe(true);
  });
});
