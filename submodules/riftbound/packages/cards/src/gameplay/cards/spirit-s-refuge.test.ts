import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might, keyword } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, play } from "../testing/origins-effects.ts";

describe("Spirit's Refuge", () => {
  it("buffs a friendly unit and requires opponents to pay Deflect", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-063-298"], board: [...resources(), { cardId: unit }] },
        p2: {
          hand: ["ogn-058-298"],
          board: [{ cardId: runeIds.calm }, { cardId: runeIds.calm }, { cardId: runeIds.calm }],
        },
      },
      fields,
    );
    const target = game.id("p1", unit, "board");
    play(game, "ogn-063-298");
    game.playerOne.chooseTargets([[target]]);
    game.resolveChain();
    expect(game.state.cards[target].buff).toBe(1);
    game.playerOne.endTurn();
    game.energy("p2", 2);
    const action = {
      type: "play" as const,
      card: game.id("p2", "ogn-058-298", "hand"),
      targets: [[target]],
    };
    game.playerTwo.expectFailure(action);
    game.power("p2", runeIds.calm);
    game.act("p2", action);
    game.resolveChain();
    expect(might(game.state, game.state.cards[target])).toBe(7);
  });
  it("Spirit's Refuge grants Deflect only where absent and stops applying when destroyed", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-022-298"], board: resources() },
        p2: {
          board: [
            { cardId: "ogn-063-298" },
            { cardId: "ogn-013-298", buff: 1 },
            { cardId: "ogn-219-298", buff: 1 },
          ],
        },
      },
      fields,
    );
    const printed = game.id("p2", "ogn-013-298"),
      vanilla = game.id("p2", "ogn-219-298", "board");
    expect(keyword(game.state, game.state.cards[printed], "deflect")).toBe(1);
    expect(keyword(game.state, game.state.cards[vanilla], "deflect")).toBe(1);
    play(game, "ogn-022-298");
    game.resolveChain();
    expect(keyword(game.state, game.state.cards[printed], "deflect")).toBe(1);
    expect(keyword(game.state, game.state.cards[vanilla], "deflect")).toBe(0);
  });
});
