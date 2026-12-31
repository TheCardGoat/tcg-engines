import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runes, resources, fund, chooseGear, payEquip } from "../testing/weaponmaster.ts";

describe("Armed Assailant", () => {
  it("Armed Assailant can pay Accelerate independently of Weaponmaster", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-002-221"], board: [...resources(), { cardId: "sfd-095-221" }] } },
      fields,
    );
    fund(game, "sfd-002-221");
    game.energy("p1", 1);
    game.power("p1", runes.fury);
    game.playerOne.play(game.id("p1", "sfd-002-221"), { accelerate: true });
    chooseGear(game, game.id("p1", "sfd-095-221"));
    payEquip(game);
    expect(game.state.cards[game.id("p1", "sfd-002-221")].ready).toBe(true);
    expect(game.state.cards[game.id("p1", "sfd-095-221")].attachedTo?.id).toBe(
      game.id("p1", "sfd-002-221"),
    );
  });
});
