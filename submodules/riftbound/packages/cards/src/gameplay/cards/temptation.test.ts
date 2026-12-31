import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund } from "../testing/repeat-interactions.ts";

describe("requires a unit", () => {
  it("requires a unit with the moved unit's controller at the destination", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-129-221"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:1" }],
        },
        p2: {
          board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const [unit] = game.ids("p2", "ogn-219-298", "board");
    fund(game, "sfd-129-221");
    const action = {
      type: "play" as const,
      card: game.id("p1", "sfd-129-221"),
      targets: [[unit]],
      destinations: ["battlefield:0" as const],
    };
    expect(game.attempt("p1", { ...action, destinations: ["battlefield:1"] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[unit]).toMatchObject({ location: "battlefield:0", ready: true });
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "moved", actor: "p1", player: "p2", card: unit }),
    );
  });
});
