import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Viktor Leader", () => {
  it.each([false, true])(
    "Viktor Leader must survive simultaneous deaths to observe them (dies=%s)",
    (dies) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-123-298"],
            board: [
              ...resources(),
              { cardId: "ogn-246-298", location: dies ? "battlefield:0" : "p1:base" },
              { cardId: "ogn-219-298", location: "battlefield:0" },
            ],
          },
        },
        fields,
      );
      play(game, "ogn-123-298");
      settle(game);
      expect(game.ids("p1", "ogn-271-298", "board")).toHaveLength(dies ? 0 : 1);
    },
  );
  it("Viktor Leader ignores Recruit deaths and Vanguard Helm sees pre-death buffs", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298", "ogn-229-298"],
          board: [
            ...resources(),
            { cardId: "ogn-246-298" },
            { cardId: "ogn-228-298" },
            { cardId: "ogn-219-298", buff: 1 },
            { cardId: "ogn-271-298" },
          ],
        },
      },
      fields,
    );
    const victim = game.id("p1", "ogn-219-298", "board"),
      viktor = game.id("p1", "ogn-246-298"),
      recruit = game.id("p1", "ogn-271-298");
    play(game, "ogn-229-298", [[recruit]]);
    settle(game);
    expect(game.ids("p1", "ogn-271-298", "board")).toHaveLength(0);
    play(game, "ogn-229-298", [[victim]]);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    game.playerOne.chooseTargets([[viktor]]);
    settle(game);
    expect(game.state.cards[viktor].buff).toBe(1);
    expect(game.ids("p1", "ogn-271-298", "board")).toHaveLength(1);
  });
});
