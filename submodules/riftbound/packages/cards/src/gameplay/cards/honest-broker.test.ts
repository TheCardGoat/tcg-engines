import { describe, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, gold } from "../testing/gold-tokens.ts";

describe("Honest Broker", () => {
  it("Honest Broker's Deathknell produces Gold rather than a token in its former battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298"],
          board: [...resources(), { cardId: "sfd-155-221", location: "battlefield:0" }],
        },
      },
      fields,
    );
    play(game, "ogn-229-298", [[game.id("p1", "sfd-155-221")]]);
    gold(game, 1);
  });
});
