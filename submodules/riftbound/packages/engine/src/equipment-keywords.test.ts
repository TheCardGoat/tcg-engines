import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain, Keyword } from "@tcg/riftbound-types";
import { RiftboundTestEngine, keyword, applyAction } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-278-298"];
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.resolveChain();
}
function equip(game: RiftboundTestEngine, gear: string, unit: string, player: PlayerId = "p1") {
  const card = getGameplayCard(game.card(gear).cardId);
  game.asPlayer(player).power(runes[card.behavior!.activated![0].cost!.domains[0]]);
  game.asPlayer(player).activate(gear, 0, { targets: [[unit]] });
  game.resolveChain();
}
function strength(game: RiftboundTestEngine, unit: string) {
  return game.might(unit);
}
function count(game: RiftboundTestEngine, unit: string, name: Keyword) {
  return keyword(game.state, game.card(unit), name);
}
const grants: [string, Keyword, number][] = [
  ["sfd-009-221", "assault", 2],
  ["sfd-033-221", "tank", 1],
  ["sfd-064-221", "shield", 2],
  ["sfd-102-221", "deflect", 1],
  ["sfd-133-221", "ganking", 1],
];

describe("keywords from attached equipment Effect Text", () => {
  it.each(grants)("%s grants %s only to its current top-most unit", (cardId, name, amount) => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-224-298"],
          board: [
            ...runeBoard(12),
            { cardId },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-044-298" },
          ],
        },
      },
      fields,
    );
    const gear = game.id("p1", cardId),
      unit = game.id("p1", "ogn-219-298", "board"),
      bystander = game.id("p1", "ogn-044-298");
    expect(count(game, unit, name)).toBe(0);
    expect(count(game, gear, name)).toBe(0);
    equip(game, gear, unit);
    expect(count(game, unit, name)).toBe(amount);
    expect(count(game, gear, name)).toBe(0);
    expect(count(game, bystander, name)).toBe(0);
    expect(game.card(unit).buff).toBe(0);
    play(game, "ogn-224-298", [[gear]]);
    expect(count(game, unit, name)).toBe(0);
    expect(strength(game, unit)).toBe(4);
  });

  it("two Serrated Dirks stack Assault, apply only in attack, and lose one grant when one is destroyed", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-224-298"],
          board: [
            ...runeBoard(12),
            { cardId: "sfd-009-221" },
            { cardId: "sfd-009-221" },
            { cardId: "ogn-219-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gears = game.ids("p1", "sfd-009-221");
    for (const gear of gears) equip(game, gear, unit);
    expect(count(game, unit, "assault")).toBe(4);
    expect(strength(game, unit)).toBe(4);
    game.playerOne.move([unit], "battlefield:0");
    expect(strength(game, unit)).toBe(8);
    play(game, "ogn-224-298", [[gears[0]]]);
    expect(count(game, unit, "assault")).toBe(2);
    expect(strength(game, unit)).toBe(6);
  });

  it("Cloth Armor's Quick-Draw trigger grants Shield while defending and the bonus ends with combat", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-064-221"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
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
    expect(game.card(enemy).zone).toBe("trash");
    expect(strength(game, unit)).toBe(4);
    expect(count(game, unit, "shield")).toBe(2);
  });

  it("Cloth Armor does not increase an attacker's Might", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [...runeBoard(12), { cardId: "sfd-064-221" }, { cardId: "ogn-219-298" }] },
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

  it("Doran's Shield requires lethal damage to its unit before a non-Tank defender", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-088-298" }] },
        p2: {
          board: [
            ...runeBoard(12),
            { cardId: "sfd-033-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-044-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-088-298"),
      tank = game.id("p2", "ogn-219-298", "board"),
      other = game.id("p2", "ogn-044-298");
    game.playerOne.endTurn();
    game.resolveChain();
    equip(game, game.id("p2", "sfd-033-221"), tank, "p2");
    game.playerTwo.endTurn();
    game.resolveChain();
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.attempt("p1", { type: "assignDamage", order: [other, tank] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.playerOne.assignDamage([tank, other]);
    game.playerTwo.assignDamage([attacker]);
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "combatDamage", card: tank, amount: 5 }),
    );
    expect(game.card(tank).zone).toBe("trash");
    expect(game.card(other).zone).toBe("trash");
  });

  it("Hexdrinker stacks with innate Deflect and charges for the unit, not its attached gear", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [...runeBoard(12), { cardId: "sfd-102-221" }, { cardId: "ogn-013-298" }] },
        p2: { hand: ["ogn-095-298", "ogn-224-298"], board: runeBoard(12) },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-013-298"),
      gear = game.id("p1", "sfd-102-221");
    equip(game, gear, unit);
    expect(count(game, unit, "deflect")).toBe(2);
    game.playerOne.endTurn();
    game.resolveChain();
    fund(game, "ogn-095-298", "p2");
    const action = { type: "play" as const, card: game.id("p2", "ogn-095-298"), targets: [[unit]] };
    game.playerTwo.expectFailure(action);
    game.playerTwo.power(runes.fury);
    game.playerTwo.expectFailure(action);
    game.playerTwo.power(runes.fury);
    game.act("p2", action);
    game.resolveChain();
    play(game, "ogn-224-298", [[gear]], "p2");
    expect(game.card(gear).zone).toBe("trash");
    expect(count(game, unit, "deflect")).toBe(1);
  });

  it("Boots of Swiftness enables battlefield movement and the permission is lost after removal", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-224-298", "ogn-146-298"],
          board: [
            ...runeBoard(12),
            { cardId: "sfd-133-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-133-221");
    equip(game, gear, unit);
    game.playerOne.move([unit], "battlefield:1");
    game.pass();
    game.pass();
    expect(game.card(gear).location).toBe("battlefield:1");
    play(game, "ogn-224-298", [[gear]]);
    play(game, "ogn-146-298", [[unit]]);
    expect(game.card(unit).ready).toBe(true);
    expect(count(game, unit, "ganking")).toBe(0);
    game.playerOne.expectFailure({ type: "move", cards: [unit], destination: "battlefield:0" });
  });

  it("a stolen unit keeps equipment keywords supplied by the other player's gear", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-203-298"], board: runeBoard(12) },
        p2: {
          board: [
            ...runeBoard(12),
            { cardId: "sfd-133-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-219-298", "board"),
      gear = game.id("p2", "sfd-133-221");
    game.playerOne.endTurn();
    game.resolveChain();
    equip(game, gear, unit, "p2");
    game.playerTwo.endTurn();
    game.resolveChain();
    play(game, "ogn-203-298", [[unit]]);
    expect(game.card(unit).controller).toBe("p1");
    expect(game.card(gear).controller).toBe("p2");
    expect(count(game, unit, "ganking")).toBe(1);
    expect(strength(game, unit)).toBe(6);
  });

  it("returning the unit removes the grant without assigning it permanently to the card", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...runeBoard(12), { cardId: "sfd-133-221" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-133-221");
    equip(game, gear, unit);
    play(game, "ogn-104-298", [[unit]]);
    expect(count(game, unit, "ganking")).toBe(0);
    play(game, "ogn-219-298");
    expect(count(game, unit, "ganking")).toBe(0);
    expect(game.card(gear).attachedTo).toBeUndefined();
  });

  it("Brutalizer's extra Might follows the unit through movement but expires when the turn ends", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...runeBoard(12), { cardId: "sfd-042-221" }, { cardId: "ogn-219-298" }] } },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-042-221");
    equip(game, gear, unit);
    expect(strength(game, unit)).toBe(7);
    game.playerOne.move([unit], "battlefield:0");
    expect(strength(game, unit)).toBe(7);
    game.pass();
    game.pass();
    game.playerOne.endTurn();
    game.resolveChain();
    expect(strength(game, unit)).toBe(5);
    expect(game.card(gear).attachedTo?.id).toBe(unit);
  });

  it("Brutalizer receives a fresh attachment turn after its old unit returns and it equips another", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [
            ...runeBoard(12),
            { cardId: "sfd-042-221" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-044-298" },
          ],
        },
      },
      fields,
    );
    const first = game.id("p1", "ogn-219-298", "board"),
      second = game.id("p1", "ogn-044-298"),
      gear = game.id("p1", "sfd-042-221");
    equip(game, gear, first);
    game.playerOne.endTurn();
    game.resolveChain();
    expect(strength(game, first)).toBe(5);
    game.playerTwo.endTurn();
    game.resolveChain();
    play(game, "ogn-104-298", [[first]]);
    equip(game, gear, second);
    expect(strength(game, first)).toBe(4);
    expect(strength(game, second)).toBe(5);
    expect(game.card(gear).attachedTo?.turn).toBe(game.state.turn);
  });

  it("recomputes grants from serialized attachment links during continuation", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-224-298"],
          board: [...runeBoard(12), { cardId: "sfd-133-221" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-133-221");
    equip(game, gear, unit);
    const state = JSON.parse(JSON.stringify(game.state));
    expect(keyword(state, state.cards[unit], "ganking")).toBe(1);
    const action = { type: "move" as const, cards: [unit], destination: "battlefield:0" as const };
    const resumed = applyAction(state, "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
  });
});
