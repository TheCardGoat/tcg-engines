import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { hunker, unit, runes, settle, fund } from "../testing/radiance-calm-support.ts";

describe("Hunker Down", () => {
  it("Hunker Down readies, draws, and prevents movement for both players until turn end", () => {
    const g = new RiftboundTestEngine({
        p1: { hand: [hunker], board: [{ cardId: unit, ready: false }, { cardId: runes.calm }] },
      }),
      target = g.id("p1", unit, "board");
    fund(g, hunker);
    g.playerOne.play(g.id("p1", hunker, "hand"), { targets: [[target]] });
    settle(g);
    expect(g.state.cards[target]).toMatchObject({ ready: true, cannotMoveBy: ["p1", "p2"] });
    expect(g.state.players.p1.hand).toHaveLength(1);
    g.playerOne.expectFailure({ type: "move", cards: [target], destination: "battlefield:0" });
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    expect(g.state.cards[target].cannotMoveBy ?? []).toEqual([]);
    g.playerOne.move([target], "battlefield:0");
    expect(g.state.cards[target].location).toBe("battlefield:0");
  });
});
