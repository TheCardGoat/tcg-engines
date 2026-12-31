import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might, effectiveMight } from "../../../../engine/src/index.ts";

import { unitId, fields, resources, settle, fund } from "../testing/spiritforged-spells.ts";

describe("Defiant Dance", () => {
  it("Defiant Dance requires different units and allows negative Might without killing an undamaged unit", () => {
    const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["sfd-196-221"],
            board: [...resources(), { cardId: unitId }, { cardId: "ogn-096-298" }],
          },
        },
        fields,
      ),
      first = game.id("p1", unitId),
      second = game.id("p1", "ogn-096-298");
    fund(game, "sfd-196-221");
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", "sfd-196-221"),
        targets: [[first], [first]],
      }),
    ).toMatchObject({ ok: false, state: game.state });
    game.playerOne.play(game.id("p1", "sfd-196-221"), { targets: [[first], [second]] });
    settle(game);
    expect(might(game.state, game.state.cards[first])).toBe(6);
    expect(effectiveMight(game.state, game.state.cards[second])).toBe(-1);
    expect(game.state.cards[second].zone).toBe("board");
  });
});
