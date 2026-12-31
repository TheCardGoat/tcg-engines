import { fieldBoard } from "../testing/hidden-options.ts";
import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, settle } from "../testing/hidden-options.ts";

describe("Swift Scout", () => {
  it.each(["energy", "power"] as const)(
    "Swift Scout allows choosing the %s hide payment",
    (payment) => {
      const game = new RiftboundTestEngine(
        { p1: { legend: "ogn-263-298", hand: ["ogn-083-298"], board: fieldBoard() } },
        fields,
      );
      const card = game.id("p1", "ogn-083-298", "hand");
      game.energy("p1", 1);
      game.power("p1", runeIds.chaos, 1);
      expect([...suggestedActions(game.state, "p1")]).toContainEqual(
        expect.objectContaining({ type: "hide", card }),
      );
      game.playerOne.hide(card, "battlefield:0", { payment });
      expect(game.state.players.p1.energy).toBe(payment === "energy" ? 0 : 1);
      expect(game.state.players.p1.power.chaos).toBe(payment === "power" ? 0 : 1);
      expect(game.state.cards[game.id("p1", "ogn-263-298")].ready).toBe(true);
      game.playerOne.expectFailure({ type: "play", card });
    },
  );
  it.each(["champion", "friendly", "stolen"] as const)(
    "Swift Scout retrieves an owned Teemo from %s",
    (where) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            legend: "ogn-263-298",
            board: [...resources(), ...(where === "friendly" ? [{ cardId: "ogn-197-298" }] : [])],
            champion: where === "champion" ? "ogn-197-298" : undefined,
          },
          p2: { board: where === "stolen" ? [{ cardId: "ogn-197-298", owner: "p1" }] : [] },
        },
        fields,
      );
      const teemo = game.id(where === "stolen" ? "p2" : "p1", "ogn-197-298");
      const scout = game.id("p1", "ogn-263-298");
      game.energy("p1", 1);
      game.playerOne.activate(scout, 0, { targets: [[teemo]] });
      expect(game.state.cards[scout].ready).toBe(false);
      settle(game);
      expect(game.state.cards[teemo]).toMatchObject({
        zone: "hand",
        owner: "p1",
        controller: "p1",
      });
      expect(game.state.players.p1.hand).toContain(teemo);
    },
  );
});
