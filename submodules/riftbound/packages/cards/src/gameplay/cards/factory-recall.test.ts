import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import {
  recall,
  blade,
  unitId,
  fields,
  resources,
  settle,
  fund,
  cast,
  equip,
  setup,
} from "../testing/spiritforged-spells.ts";

describe("Factory Recall", () => {
  it("Factory Recall detaches a stolen Equipment and returns it to its owner", () => {
    const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [recall],
            board: [
              ...resources(),
              { cardId: blade, owner: "p2" },
              { cardId: unitId, location: "battlefield:0" },
            ],
          },
        },
        fields,
      ),
      gear = game.id("p1", blade),
      unit = game.id("p1", unitId);
    equip(game, gear, unit);
    cast(game, recall, [[gear]]);
    expect(game.state.players.p2.hand).toContain(gear);
    expect(game.state.cards[gear]).toMatchObject({
      zone: "hand",
      controller: "p2",
      attachedTo: undefined,
    });
    expect(might(game.state, game.state.cards[unit])).toBe(4);
  });
  it("Factory Recall removes a gear token and rejects a unit target", () => {
    const game = setup([recall]),
      gold = game.id("p2", "sfd-t03"),
      hand = game.state.players.p2.hand.length;
    fund(game, recall);
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", recall),
        targets: [[game.id("p1", unitId)]],
      }),
    ).toMatchObject({ ok: false, state: game.state });
    game.playerOne.play(game.id("p1", recall), { targets: [[gold]] });
    settle(game);
    expect(game.state.cards[gold].zone).toBe("removed");
    expect(game.state.players.p2.hand).toHaveLength(hand);
  });
});
