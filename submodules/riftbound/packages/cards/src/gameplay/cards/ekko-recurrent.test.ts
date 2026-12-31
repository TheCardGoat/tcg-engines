import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectAccelerate } from "../testing/keywords.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Ekko, Recurrent", () => {
  it("may pay Accelerate to enter ready", () =>
    expectAccelerate("ogn-110-298", 5, "ogn-089-298", 1));
  it.each([false, true])(
    "may recycle himself on death to ready his controller's runes: %s",
    (pay) => {
      const card = "ogn-110-298",
        rune = "ogn-042-298";
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-229-298"],
            board: [...resources(), { cardId: card }, { cardId: rune, ready: false }],
          },
          p2: { board: [{ cardId: rune, ready: false }] },
        },
        fields,
      );
      const ekko = game.id("p1", card),
        ownRune = game.ids("p1", rune, "board").find((id) => !game.state.cards[id].ready)!,
        enemyRune = game.id("p2", rune);
      play(game, "ogn-229-298", [[ekko]]);
      settle(game);
      game.act(
        "p1",
        pay
          ? { type: "chooseTargets", targets: [], costs: [[ekko]] }
          : { type: "chooseTargets", targets: [], payCost: false },
      );
      settle(game);
      expect(game.state.cards[ekko].zone).toBe(pay ? "deck" : "trash");
      expect(game.state.cards[ownRune].ready).toBe(pay);
      expect(game.state.cards[enemyRune].ready).toBe(false);
    },
  );
});
