import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund, play, settle } from "../testing/target-groups.ts";

describe("Fox-Fire", () => {
  it("Fox-Fire requires the combined Might and shared battlefield at finalization", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-256-298"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-271-298", location: "battlefield:0" },
            { cardId: "ogn-271-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const big = game.id("p1", "ogn-219-298", "board");
    const [first, second] = game.ids("p1", "ogn-271-298");
    fund(game, "ogn-256-298");
    const before = game.state;
    const action = { type: "play" as const, card: game.id("p1", "ogn-256-298") };
    game.playerOne.expectFailure({ ...action, targets: [[big, first]] });
    game.playerOne.expectFailure({ ...action, targets: [[first, second]] });
    game.playerOne.expectFailure({ ...action, targets: [[first, first]] });
    expect(game.state).toEqual(before);
    game.act("p1", { ...action, targets: [[big]] });
    settle(game);
    expect(game.state.cards[big].zone).toBe("trash");
    expect(game.state.cards[first].zone).toBe("board");
  });
  it("Fox-Fire allows zero targets", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-256-298"], board: resources() } },
      fields,
    );
    play(game, "ogn-256-298", [[]]);
    settle(game);
    expect(game.state.players.p1.played).toBe(1);
    expect(game.state.prompt).toBeUndefined();
  });
  it("Fox-Fire kills all four legal one-Might targets together", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-256-298"],
          board: [
            ...resources(),
            ...Array.from({ length: 4 }, () => ({
              cardId: "ogn-271-298",
              location: "battlefield:0" as const,
            })),
          ],
        },
      },
      fields,
    );
    const victims = game.ids("p1", "ogn-271-298");
    play(game, "ogn-256-298", [victims]);
    settle(game);
    expect(victims.every((id) => game.state.cards[id].zone === "removed")).toBe(true);
    expect(game.state.events.filter((event) => event.type === "killed")).toHaveLength(4);
  });
});
