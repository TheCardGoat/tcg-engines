import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Dangerous Duo", () => {
  it.each([false, true])("grants a unit two Might this turn only with Legion: %s", (prior) => {
    const card = "ogn-016-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card, ...(prior ? ["ogn-040-298"] : [])],
          board: [...resources(), { cardId: unit }],
        },
      },
      fields,
    );
    const target = game.id("p1", unit, "board"),
      before = might(game.state, game.state.cards[target]);
    if (prior) {
      play(game, "ogn-040-298");
      settle(game);
    }
    play(game, card);
    settle(game);
    if (prior) {
      game.playerOne.chooseTargets([[target]]);
      settle(game);
    }
    expect(might(game.state, game.state.cards[target])).toBe(before + (prior ? 2 : 0));
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[target])).toBe(before);
  });
});
