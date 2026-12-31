import { expectCombatMightKeyword } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, play, settle } from "../testing/kill-attribution.ts";

describe("Phoenix", () => {
  it("gains Assault while attacking", () => expectCombatMightKeyword("ogn-037-298", "assault", 2));
  it("Phoenix pays its trigger before reactions and then plays from trash ignoring printed cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-229-298"], trash: ["ogn-037-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const phoenix = game.id("p1", "ogn-037-298", "trash");
    play(game, "ogn-229-298", [[game.id("p2", "ogn-219-298")]]);
    settle(game);
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
    game.energy("p1", 1);
    game.power("p1", runeIds.fury);
    game.playerOne.chooseTargets([]);
    expect(game.state.cards[phoenix].zone).toBe("trash");
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.fury).toBe(0);
    expect(game.state.chain).toHaveLength(1);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    game.playerOne.play(phoenix);
    expect(game.state.cards[phoenix]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
  });
  it("Phoenix observes its own death from a spell and can decline the payment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298"],
          board: [...resources(), { cardId: "ogn-037-298" }],
        },
      },
      fields,
    );
    const phoenix = game.id("p1", "ogn-037-298", "board");
    play(game, "ogn-229-298", [[phoenix]]);
    settle(game);
    expect(game.state.cards[phoenix].zone).toBe("trash");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.cards[phoenix].zone).toBe("trash");
  });
  it("Phoenix does not trigger when the opponent kills it with a spell", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-229-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-037-298" }] },
      },
      fields,
    );
    const phoenix = game.id("p2", "ogn-037-298");
    play(game, "ogn-229-298", [[phoenix]]);
    settle(game);
    expect(game.state.cards[phoenix].zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
  });
});
