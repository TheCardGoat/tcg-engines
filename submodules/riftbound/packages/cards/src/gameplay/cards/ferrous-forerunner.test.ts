import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, mech, resources, play, expectTokens } from "../testing/rule-tokens.ts";

describe("Ferrous Forerunner", () => {
  it.each([false, true])(
    "Ferrous Forerunner produces Mechs on death, with Karthus = %s",
    (extra) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend: extra ? "ogn-236-298" : undefined,
            hand: ["ogn-229-298"],
            board: [...resources(), { cardId: "sfd-021-221", location: "battlefield:0" }],
          },
        },
        fields,
      );
      const unit = game.id("p1", "sfd-021-221");
      play(game, "ogn-229-298", [[unit]]);
      expect(game.state.cards[unit].zone).toBe("trash");
      expectTokens(game, mech, extra ? 4 : 2);
    },
  );
});
