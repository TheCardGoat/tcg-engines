import { describe, expect, it } from "vitest";

import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";

import { fields, resources, play, settle, reavers, fight } from "../testing/battlefield-defense.ts";

describe("Reaver's Row", () => {
  it.each([false, true])(
    "Reaver's Row optionally moves one defender without exhausting it (accept: %s)",
    (accept) => {
      const game = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: "ogn-088-298" }] },
          p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
        },
        [reavers, fields[1]],
      );
      const defender = game.id("p2", "ogn-219-298");
      game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
      const action = {
        type: "chooseTargets" as const,
        targets: accept ? [[defender]] : [],
        payCost: accept,
      };
      expect([...suggestedActions(game.state, "p2")]).toContainEqual(
        expect.objectContaining({ type: "chooseTargets", targets: [[defender]] }),
      );
      const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p2", action);
      game.act("p2", action);
      expect(result.state).toEqual(game.state);
      settle(game);
      expect(game.state.cards[defender]).toMatchObject({
        location: accept ? "p2:base" : "battlefield:0",
        ready: true,
      });
      if (accept) {
        fight(game);
        expect(game.state.players.p1.points).toBe(1);
        expect(game.state.events.filter((e) => e.type === "combatDamage")).toEqual([]);
        expect(game.state.events.filter((e) => e.type === "moved" && e.card === defender)).toEqual([
          expect.objectContaining({ origin: "battlefield:0", location: "p2:base" }),
        ]);
      }
    },
  );
  it("Reaver's Row rejects enemies and friendly units elsewhere", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-088-298" }] },
        p2: {
          board: [{ cardId: "ogn-219-298", location: "battlefield:0" }, { cardId: "ogn-049-298" }],
        },
      },
      [reavers, fields[1]],
    );
    const attacker = game.id("p1", "ogn-088-298");
    game.playerOne.move([attacker], "battlefield:0");
    const before = game.state;
    for (const target of [attacker, game.id("p2", "ogn-049-298")]) {
      game.playerTwo.expectFailure({ type: "chooseTargets", targets: [[target]] });
      expect(game.state).toEqual(before);
    }
  });
  it("Reaver's Row rechecks the unit's location after a Flash reaction", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-088-298" }] },
        p2: {
          hand: ["ogs-011-024"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      [reavers, fields[1]],
    );
    const target = game.id("p2", "ogn-219-298");
    game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
    game.playerTwo.chooseTargets([[target]]);
    if (game.state.priority !== "p2") game.pass();
    play(game, "ogs-011-024", [[target]], "p2");
    settle(game);
    expect(game.state.cards[target].location).toBe("p2:base");
    expect(game.state.events.filter((e) => e.type === "moved" && e.card === target)).toHaveLength(
      1,
    );
  });
});
