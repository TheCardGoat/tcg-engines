import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund } from "../testing/repeat.ts";

describe("Rocket Barrage", () => {
  it("Rocket Barrage chooses separate modes before payment and resolves in that order", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-077-221"], board: resources() },
        p2: { board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-040-298" }] },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-219-298", "board"),
      gear = game.id("p2", "ogn-040-298");
    fund(game, "sfd-077-221", true);
    const action = {
      type: "play" as const,
      card: game.id("p1", "sfd-077-221"),
      repeat: [0],
      modes: [1, 0],
      targets: [[gear], [unit]],
    };
    expect(game.attempt("p1", { ...action, modes: [1] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.playerOne.expectFailure({ ...action, modes: [2, 0] });
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(game.state.prompt).toBeUndefined();
    settle(game);
    expect(game.state.players.p2.trash).toEqual([gear, unit]);
  });
});
