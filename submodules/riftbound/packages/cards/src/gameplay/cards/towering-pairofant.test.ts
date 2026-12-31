import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectCombatMightKeyword } from "../testing/keywords.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Towering Pairofant", () => {
  it("has Assault while attacking", () => expectCombatMightKeyword("unl-008-219", "assault", 1));
  it.each([false, true])("enters ready only after a unit dies this turn: %s", (died) => {
    const card = "unl-008-219",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card, ...(died ? ["ogn-229-298"] : [])],
          board: [...resources(), { cardId: unit }],
        },
      },
      fields,
    );
    if (died) {
      play(game, "ogn-229-298", [[game.id("p1", unit, "board")]]);
      settle(game);
    }
    play(game, card);
    settle(game);
    expect(game.state.cards[game.id("p1", card)].ready).toBe(died);
  });
});
