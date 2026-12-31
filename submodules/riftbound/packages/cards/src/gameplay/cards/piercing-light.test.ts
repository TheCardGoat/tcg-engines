import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund } from "../testing/repeat.ts";

describe("Piercing Light", () => {
  it("Piercing Light preserves each execution's other-unit restriction", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["sfd-023-221"], board: resources() },
        p2: {
          board: [
            { cardId: "ogn-088-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const [a, b] = game.ids("p2", "ogn-088-298");
    fund(game, "sfd-023-221", true);
    const action = {
      type: "play" as const,
      card: game.id("p1", "sfd-023-221"),
      repeat: [0],
      targets: [[a], [b], [b], [a]],
    };
    expect(game.attempt("p1", { ...action, targets: [[a], [b], [b], [b]] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[a].damage).toBe(4);
    expect(game.state.cards[b].damage).toBe(4);
  });
});
