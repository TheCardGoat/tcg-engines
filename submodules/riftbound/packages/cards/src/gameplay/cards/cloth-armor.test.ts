import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, equip, strength, count } from "../testing/equipment-keywords.ts";

describe("Cloth Armor", () => {
  it("Cloth Armor's Quick-Draw trigger grants Shield while defending and the bonus ends with combat", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-064-221"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-044-298" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-044-298");
    game.playerOne.endTurn();
    game.resolveChain();
    game.playerTwo.move([enemy], "battlefield:0");
    game.pass();
    play(game, "sfd-064-221");
    expect(strength(game, unit)).toBe(4);
    game.playerOne.chooseTargets([[unit]]);
    game.resolveChain();
    expect(count(game, unit, "shield")).toBe(2);
    expect(strength(game, unit)).toBe(6);
    game.pass();
    game.pass();
    game.playerTwo.assignDamage([unit]);
    game.playerOne.assignDamage([enemy]);
    expect(game.state.cards[enemy].zone).toBe("trash");
    expect(strength(game, unit)).toBe(4);
    expect(count(game, unit, "shield")).toBe(2);
  });
  it("Cloth Armor does not increase an attacker's Might", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [...resources(), { cardId: "sfd-064-221" }, { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    equip(game, game.id("p1", "sfd-064-221"), unit);
    game.playerOne.move([unit], "battlefield:0");
    expect(count(game, unit, "shield")).toBe(2);
    expect(strength(game, unit)).toBe(4);
  });
});
