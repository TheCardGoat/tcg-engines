import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Viktor Innovator", () => {
  it("Viktor Innovator triggers on the opponent's turn without recursively counting his Recruit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-219-298" }] },
        p2: { hand: ["ogn-095-298"], board: [...resources(), { cardId: "ogn-117-298" }] },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-219-298", "board");
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    play(game, "ogn-095-298", [[attacker]], "p2");
    settle(game);
    expect(game.ids("p2", "ogn-271-298", "board")).toHaveLength(1);
  });
});
