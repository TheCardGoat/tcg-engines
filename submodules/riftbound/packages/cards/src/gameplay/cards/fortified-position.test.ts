import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, keyword, might } from "../../../../engine/src/index.ts";

import {
  fields,
  runeIds,
  resources,
  play,
  settle,
  fortified,
  fight,
} from "../testing/battlefield-defense.ts";

describe("Fortified Position", () => {
  it("Fortified Position triggers once for the defending player, even with multiple defenders", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-088-298" }] },
        p2: {
          board: [
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      [fortified, fields[1]],
    );
    const attacker = game.id("p1", "ogn-088-298"),
      defender = game.id("p2", "ogn-219-298");
    game.playerOne.move([attacker], "battlefield:0");
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p2",
      trigger: { source: { cardId: fortified } },
    });
    expect(game.state.triggers).toHaveLength(1);
    game.playerTwo.chooseTargets([[defender]]);
    settle(game);
    expect(keyword(game.state, game.state.cards[defender], "shield")).toBe(2);
    expect(might(game.state, game.state.cards[defender])).toBe(6);
    expect(might(game.state, game.state.cards[attacker])).toBe(8);
  });
  it("Fortified Position can choose a unit outside combat and expires only its combat grant", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-057-298"], board: [...resources(), { cardId: "ogn-088-298" }] },
        p2: {
          board: [{ cardId: "ogn-219-298", location: "battlefield:0" }, { cardId: "ogn-049-298" }],
        },
      },
      [fortified, fields[1]],
    );
    const target = game.id("p2", "ogn-049-298"),
      attacker = game.id("p1", "ogn-088-298");
    const printed = keyword(game.state, game.state.cards[target], "shield");
    play(game, "ogn-057-298", [[target]]);
    settle(game);
    game.playerOne.move([attacker], "battlefield:0");
    game.playerTwo.chooseTargets([[target]]);
    settle(game);
    expect(keyword(game.state, game.state.cards[target], "shield")).toBe(printed + 5);
    expect(might(game.state, game.state.cards[target])).toBe(5);
    fight(game);
    expect(game.state.showdown).toBeUndefined();
    expect(keyword(game.state, game.state.cards[target], "shield")).toBe(printed + 3);
    expect(game.state.cards[target].combatGranted).toEqual({});
  });
  it("Fortified Position pays Deflect when choosing an enemy unit, including one at base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-088-298" }, { cardId: "ogn-041-298" }] },
        p2: { board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      [fortified, fields[1]],
    );
    const target = game.id("p1", "ogn-041-298");
    game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
    game.power("p2", runeIds.order, 1);
    const before = game.state;
    game.playerTwo.expectFailure({ type: "chooseTargets", targets: [[target]] });
    expect(game.state).toEqual(before);
    game.power("p2", runeIds.order, 1);
    game.playerTwo.chooseTargets([[target]]);
    settle(game);
    expect(game.state.players.p2.power.order).toBe(0);
    expect(keyword(game.state, game.state.cards[target], "shield")).toBe(2);
  });
});
