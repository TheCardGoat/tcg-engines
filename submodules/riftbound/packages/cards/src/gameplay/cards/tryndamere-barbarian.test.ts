import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";

import { fields, settle, trynd, attack, damage } from "../testing/combat-outcomes.ts";

describe("uses current", () => {
  it.each([
    ["ogn-274-298", 0, 5, 2],
    ["ogn-219-298", 0, 4, 1],
    ["ogn-219-298", 1, 5, 2],
  ] as const)(
    "uses current lethal requirement for %s with %i marked damage",
    (cardId, marked, excess, points) => {
      const game = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: trynd }] },
          p2: { board: [{ cardId, damage: marked, location: "battlefield:0" }] },
        },
        fields,
      );
      const attacker = game.id("p1", trynd),
        defender = game.id("p2", cardId);
      attack(game, [attacker]);
      const snapshot = game.state;
      const action = { type: "assignDamage" as const, order: [defender] };
      game.playerOne.expectFailure({ type: "assignDamage", order: [] });
      game.act("p1", action);
      expect(
        JSON.parse(JSON.stringify(applyAction(JSON.parse(JSON.stringify(snapshot)), "p1", action))),
      ).toEqual(JSON.parse(JSON.stringify({ ok: true, state: game.state })));
      expect(game.state.showdown?.excessDamage?.p1).toBe(excess);
      damage(game);
      settle(game);
      expect(game.state.players.p1.points).toBe(points);
      expect(game.state.cards[defender].zone).toBe(cardId === "ogn-274-298" ? "removed" : "trash");
      expect(game.state.cards[attacker].damage).toBe(0);
      expect(game.state.showdown).toBeUndefined();
    },
  );
});
