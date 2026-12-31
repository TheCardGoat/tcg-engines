import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/linked-effects.ts";

describe("Yasuo", () => {
  it("Yasuo reads his current Might after a reaction lowers it", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-076-298" }] },
        p2: {
          hand: ["ogn-095-298"],
          board: [...resources(), { cardId: "ogn-088-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const yasuo = game.id("p1", "ogn-076-298"),
      enemy = game.id("p2", "ogn-088-298");
    game.playerOne.move([yasuo], "battlefield:0");
    game.playerOne.chooseTargets([[enemy]]);
    game.pass();
    fund(game, "ogn-095-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-095-298"), { targets: [[yasuo]] });
    game.resolveChain();
    expect(game.state.cards[enemy].damage).toBe(might(game.state, game.state.cards[yasuo]));
    expect(game.state.cards[enemy].damage).toBe(getGameplayCard("ogn-076-298").might! - 1);
  });
});
