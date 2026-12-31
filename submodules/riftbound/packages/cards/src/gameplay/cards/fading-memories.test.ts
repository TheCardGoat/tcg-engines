import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { keyword } from "../../../../engine/src/queries.ts";

import { fields, runeIds, resources, fund, play, settle } from "../testing/target-alternatives.ts";
const packId = "ogn-181-298";
const fadingId = "ogn-180-298";

describe("Fading Memories", () => {
  it.each(["friendly unit", "enemy unit", "friendly gear", "enemy gear"])(
    "Fading Memories grants permanent Temporary to a %s",
    (kind) => {
      const controller = kind.startsWith("friendly") ? "p1" : "p2";
      const cardId = kind.endsWith("gear") ? packId : "ogn-219-298";
      const targetBoard = {
        cardId,
        location: cardId === packId ? (`${controller}:base` as const) : ("battlefield:0" as const),
      };
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [fadingId],
            board: [...resources(), ...(controller === "p1" ? [targetBoard] : [])],
          },
          p2: { board: controller === "p2" ? [targetBoard] : [] },
        },
        fields,
      );
      const target = game.id(controller, cardId);
      play(game, fadingId, [[target]]);
      settle(game);
      expect(keyword(game.state, game.state.cards[target], "temporary")).toBe(1);
      game.playerOne.endTurn();
      settle(game);
      if (controller === "p1") {
        expect(game.state.cards[target].zone).toBe("board");
        expect(keyword(game.state, game.state.cards[target], "temporary")).toBe(1);
        game.playerTwo.endTurn();
        settle(game);
      }
      expect(game.state.cards[target].zone).toBe("trash");
      expect(game.state.players[controller].points).toBe(0);
    },
  );
  it("Fading Memories rejects base units, runes, legends, and facedown cards", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogn-263-298",
          hand: [fadingId, "ogn-197-298"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-049-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const hidden = game.id("p1", "ogn-197-298", "hand");
    game.power("p1", runeIds.mind, 1);
    game.playerOne.hide(hidden, "battlefield:0");
    fund(game, fadingId);
    const before = game.state;
    for (const target of [
      hidden,
      game.id("p1", "ogn-219-298"),
      game.id("p1", runeIds.mind),
      game.id("p1", "ogn-263-298"),
    ]) {
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", fadingId),
        targets: [[target]],
      });
      expect(game.state).toEqual(before);
    }
  });
  it.each([true, false])(
    "Fading Memories revalidates battlefield status before resolution (move first: %s)",
    (moveFirst) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [fadingId, "ogs-011-024"],
            board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
          },
        },
        fields,
      );
      const target = game.id("p1", "ogn-219-298");
      play(game, fadingId, [[target]]);
      if (!moveFirst) settle(game);
      if (game.state.priority !== "p1") game.pass();
      fund(game, "ogs-011-024");
      game.playerOne.play(game.id("p1", "ogs-011-024", "hand"), { targets: [[target]] });
      settle(game);
      expect(game.state.cards[target].location).toBe("p1:base");
      expect(keyword(game.state, game.state.cards[target], "temporary")).toBe(moveFirst ? 0 : 1);
    },
  );
});
