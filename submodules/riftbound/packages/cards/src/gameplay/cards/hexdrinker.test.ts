import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import {
  fields,
  runes,
  resources,
  fund,
  play,
  equip,
  count,
} from "../testing/equipment-keywords.ts";

describe("Hexdrinker", () => {
  it("Hexdrinker stacks with innate Deflect and charges for the unit, not its attached gear", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [...resources(), { cardId: "sfd-102-221" }, { cardId: "ogn-013-298" }] },
        p2: { hand: ["ogn-095-298", "ogn-224-298"], board: resources() },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-013-298"),
      gear = game.id("p1", "sfd-102-221");
    equip(game, gear, unit);
    expect(count(game, unit, "deflect")).toBe(2);
    game.playerOne.endTurn();
    game.resolveChain();
    fund(game, "ogn-095-298", "p2");
    const action = { type: "play" as const, card: game.id("p2", "ogn-095-298"), targets: [[unit]] };
    game.playerTwo.expectFailure(action);
    game.power("p2", runes.fury);
    game.playerTwo.expectFailure(action);
    game.power("p2", runes.fury);
    game.act("p2", action);
    game.resolveChain();
    play(game, "ogn-224-298", [[gear]], "p2");
    expect(game.state.cards[gear].zone).toBe("trash");
    expect(count(game, unit, "deflect")).toBe(1);
  });
});
