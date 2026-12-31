import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund, play } from "../testing/permissions.ts";

describe("Mageseeker Warden", () => {
  it.each([false, true])(
    "blocks ready effects on enemies only while at a battlefield: %s",
    (field) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-146-298"],
            board: [
              ...resources(),
              { cardId: "ogn-070-298", location: field ? "battlefield:0" : "p1:base" },
            ],
          },
          p2: { board: [{ cardId: "ogn-219-298", ready: false }] },
        },
        fields,
      );
      const target = game.id("p2", "ogn-219-298", "board");
      play(game, "ogn-146-298", [[target]]);
      game.resolveChain();
      expect(game.state.cards[target].ready).toBe(!field);
    },
  );
  it("Mageseeker Warden overrides battlefield play permissions and stops applying when it leaves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-176-298", "ogn-229-298"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-176-298"),
      warden = game.id("p2", "ogn-070-298");
    fund(game, "ogn-176-298");
    const action = { type: "play" as const, card: unit, location: "battlefield:0" as const };
    game.playerOne.expectFailure(action);
    expect(game.attempt("p1", { ...action, location: "p1:base" }).ok).toBe(true);
    play(game, "ogn-229-298", [[warden]]);
    game.resolveChain();
    game.act("p1", action);
    expect(game.state.cards[unit].location).toBe("battlefield:0");
  });
});
