import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { expectDeflectPayment } from "../testing/keywords.ts";
import { fields, resources, fund } from "../testing/movement.ts";

describe("Deadbloom Predator", () => {
  it("requires an opponent to pay for Deflect", () => expectDeflectPayment("ogn-161-298"));
  it("Deadbloom Predator can enter an occupied enemy battlefield and initiates combat", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-161-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    fund(game, "ogn-161-298");
    const card = game.id("p1", "ogn-161-298");
    game.playerOne.expectFailure({ type: "play", card, location: "battlefield:1" });
    game.playerOne.play(card, { location: "battlefield:0" });
    expect(game.state.cards[card]).toMatchObject({ ready: false, location: "battlefield:0" });
    expect(game.state.showdown).toMatchObject({ combat: true, attacker: "p1" });
  });
});
