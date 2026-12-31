import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, suggestedActions } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
function fund(
  game: RiftboundTestEngine,
  id: string,
  player: PlayerId = "p1",
  energy = getGameplayCard(id).cost.energy,
) {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}

describe("continuous and turn-long restrictions", () => {
  it("Brynhir permits reactions before its trigger resolves, then blocks card plays but not abilities until turn end", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-026-298", "ogn-104-298"], board: runeBoard(12) },
        p2: {
          hand: ["ogn-095-298", "ogn-095-298"],
          board: [...runeBoard(12), { cardId: "ogn-081-298" }, { cardId: "ogn-049-298" }],
        },
      },
      fields,
    );
    const brynhir = game.id("p1", "ogn-026-298");
    play(game, "ogn-026-298");
    game.pass();
    play(game, "ogn-095-298", [[brynhir]], "p2");
    game.resolveChain();
    expect(game.playerTwo.state.cannotPlay).toBe(true);
    play(game, "ogn-104-298", [[brynhir]]);
    game.pass();
    const blocked = {
      type: "play" as const,
      card: game.id("p2", "ogn-095-298", "hand"),
      targets: [[brynhir]],
    };
    fund(game, "ogn-095-298", "p2");
    game.playerTwo.expectFailure(blocked);
    game.playerTwo.activate(game.id("p2", "ogn-081-298"), 0);
    game.resolveChain();
    expect(game.card(brynhir).zone).toBe("hand");
    expect(game.playerTwo.state.cannotPlay).toBe(true);
    game.playerOne.endTurn();
    expect(game.playerTwo.state.cannotPlay).toBe(false);
    play(game, "ogn-095-298", [[game.id("p2", "ogn-049-298")]], "p2");
  });

  it("Mageseeker Warden overrides battlefield play permissions and stops applying when it leaves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-176-298", "ogn-229-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-176-298"),
      warden = game.id("p2", "ogn-070-298");
    fund(game, "ogn-176-298");
    const action = { type: "play" as const, card: unit, location: "battlefield:0" as const };
    game.playerOne.expectFailure(action);
    expect(game.attempt("p1", { ...action, location: "p1:base" }).ok).toBe(true);
    play(game, "ogn-229-298", [[warden]]);
    game.resolveChain();
    game.act("p1", action);
    expect(game.card(unit).location).toBe("battlefield:0");
  });

  it("Warden prevents effect-driven readying but not Awakening, and permits movement", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-146-298", "ogn-173-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", ready: false }],
        },
        p2: { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-146-298", [[unit]]);
    game.resolveChain();
    expect(game.card(unit).ready).toBe(false);
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298"), {
      targets: [[unit]],
      destinations: ["battlefield:0"],
    });
    game.resolveChain();
    expect(game.card(unit)).toMatchObject({ ready: false, location: "battlefield:0" });
    game.pass();
    game.pass();
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    expect(game.card(unit).ready).toBe(true);
  });

  it("Warden stops token plays forced to a battlefield rather than relocating them to base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-222-298" }] },
        p2: { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
      },
      fields,
    );
    game.playerOne.move([game.id("p1", "ogn-222-298")], "battlefield:0");
    game.resolveChain();
    expect(game.ids("p1", "ogn-271-298", "board")).toEqual([]);
  });

  it("Noxus Saboteur forbids revealing Hidden cards only while it remains at their battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-135-298", "ogn-169-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-018-298" }] },
      },
      fields,
    );
    const hidden = game.id("p1", "ogn-135-298"),
      saboteur = game.id("p2", "ogn-018-298");
    game.playerOne.power(runeIds.body);
    game.playerOne.hide(hidden, "battlefield:0");
    game.playerOne.endTurn();
    game.playerTwo.move([saboteur], "battlefield:0");
    game.pass();
    game.playerOne.expectFailure({ type: "play", card: hidden });
    play(game, "ogn-169-298", [[saboteur]]);
    game.resolveChain();
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.play(hidden);
    expect(game.card(hidden).zone).toBe("board");
  });
});

describe("damage prevention and bonus damage", () => {
  it("Unyielding Spirit prevents spell and ability damage including bonuses, but permits explicitly unit-sourced damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-009-298", "ogn-145-298", "ogn-260-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogs-001-024" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-017-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      ["ogn-296-298", "ogn-297-298"],
    );
    const enemy = game.id("p2", "ogn-088-298"),
      guard = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-009-298", [[enemy]]);
    play(game, "ogn-145-298");
    game.resolveChain();
    expect(game.card(enemy).damage).toBe(0);
    game.playerOne.activate(game.id("p1", "ogn-017-298"), 0, { targets: [[enemy]] });
    game.resolveChain();
    expect(game.card(enemy).damage).toBe(0);
    play(game, "ogn-260-298", [[guard], [enemy]]);
    game.resolveChain();
    expect(game.card(enemy).damage).toBe(4);
    game.playerOne.endTurn();
    expect(game.state.preventEffectDamage).toBe(false);
  });

  it("Unyielding Spirit does not prevent combat damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-145-298"], board: [...runeBoard(12), { cardId: "ogn-088-298" }] },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-088-298"),
      defender = game.id("p2", "ogn-219-298", "board");
    play(game, "ogn-145-298");
    game.resolveChain();
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([defender]);
    game.playerTwo.assignDamage([attacker]);
    expect(game.card(defender).zone).toBe("trash");
    expect(
      game.state.events.some(
        (event) => event.type === "combatDamage" && event.card === attacker && event.amount === 4,
      ),
    ).toBe(true);
  });

  it("Void Gate adds damage only to units there, and bonus damage cannot increase a zero-damage instruction", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-029-298", "ogn-008-298", "ogn-040-298"],
          board: [...runeBoard(12), { cardId: "ogs-001-024" }],
        },
        p2: {
          board: [
            { cardId: "ogn-088-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", location: "battlefield:1" },
          ],
        },
      },
      ["ogn-296-298", "ogn-297-298"],
    );
    const [first, second] = game.ids("p2", "ogn-088-298");
    play(game, "ogn-029-298", [[first], [second]]);
    game.resolveChain();
    expect(game.card(first).damage).toBe(5);
    expect(game.card(second).damage).toBe(4);
    play(game, "ogn-008-298", [[first]]);
    game.resolveChain();
    expect(getGameplayCard("ogn-040-298").cost.energy).toBe(0);
    game.playerOne.chooseCards([game.id("p1", "ogn-040-298", "hand")]);
    expect(game.card(first).damage).toBe(5);
  });

  it("Kayn becomes immune after his second move and may be omitted from damage assignment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-173-298", "ogn-043-298", "ogn-009-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-189-298" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
        p2: { hand: ["ogn-009-298"], board: [...runeBoard(12), { cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const kayn = game.id("p1", "ogn-189-298"),
      ally = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-088-298");
    game.playerOne.move([kayn], "battlefield:1");
    game.pass();
    game.pass();
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298"), {
      targets: [[kayn]],
      destinations: ["battlefield:0"],
    });
    game.resolveChain();
    play(game, "ogn-009-298", [[kayn]]);
    game.resolveChain();
    expect(game.card(kayn).damage).toBe(0);
    fund(game, "ogn-043-298");
    game.playerOne.play(game.id("p1", "ogn-043-298"), {
      targets: [[enemy]],
      destinations: ["battlefield:0"],
    });
    game.resolveChain();
    game.pass();
    game.pass();
    expect([...suggestedActions(game.state, "p2")]).toContainEqual({
      type: "assignDamage",
      order: [ally],
    });
    game.playerTwo.expectFailure({ type: "assignDamage", order: [] });
    game.playerTwo.assignDamage([ally]);
    expect(game.state.showdown?.assignments.p2).toEqual({ [ally]: 8 });
    game.playerOne.assignDamage([enemy]);
    expect(game.card(kayn).zone).toBe("board");
    expect(game.card(ally).zone).toBe("trash");
    expect(game.card(enemy).zone).toBe("trash");
    game.playerOne.endTurn();
    play(game, "ogn-009-298", [[kayn]], "p2");
    game.resolveChain();
    expect(game.card(kayn).damage).toBe(3);
  });
});

describe("spell modifiers and discount floors", () => {
  it("Eager Apprentice can discount before Sky Splitter so its floor does not stop a free Energy cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-014-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-084-298", location: "battlefield:0" },
            { cardId: "ogn-059-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:1" }] },
      },
      fields,
    );
    game.playerOne.power(runeIds.fury);
    game.playerOne.play(game.id("p1", "ogn-014-298"), {
      targets: [[game.id("p2", "ogn-088-298")]],
    });
    game.resolveChain();
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.card(game.id("p2", "ogn-088-298")).damage).toBe(5);
  });

  it("multiple Eager Apprentices cannot reduce an ordinary spell below one Energy", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-084-298", location: "battlefield:0" },
            { cardId: "ogn-084-298", location: "battlefield:0" },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    const action = {
      type: "play" as const,
      card: game.id("p1", "ogn-095-298"),
      targets: [[game.id("p1", "ogn-219-298", "board")]],
    };
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.act("p1", action);
  });

  it("Herald of Scales stacks its Dragon discount without reducing the cost below one", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-031-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-140-298" },
            { cardId: "ogn-140-298" },
            { cardId: "ogn-140-298" },
          ],
        },
      },
      fields,
    );
    game.playerOne.power(runeIds.fury);
    const action = { type: "play" as const, card: game.id("p1", "ogn-031-298") };
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.act("p1", action);
    game.resolveChain();
    expect(game.playerOne.state.nextSpellDiscount).toBe(5);
  });

  it("Raging Firebrand's discount survives its source and is consumed by the next finalized spell even when countered", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-031-298", "ogn-029-298", "ogn-009-298", "ogn-104-298"],
          board: runeBoard(12),
        },
        p2: {
          hand: ["ogn-064-298"],
          board: [...runeBoard(12), { cardId: "ogn-088-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const enemy = game.id("p2", "ogn-088-298"),
      spell = game.id("p1", "ogn-029-298");
    play(game, "ogn-031-298");
    play(game, "ogn-104-298", [[game.id("p1", "ogn-031-298", "board")]]);
    game.resolveChain();
    expect(game.card(game.id("p1", "ogn-031-298")).zone).toBe("hand");
    fund(game, "ogn-029-298", "p1", Math.max(0, getGameplayCard("ogn-029-298").cost.energy - 5));
    game.playerOne.play(spell, { targets: [[enemy], [enemy]] });
    expect(game.playerOne.state.nextSpellDiscount).toBe(0);
    game.pass();
    play(game, "ogn-064-298", [[spell]], "p2");
    game.resolveChain();
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", "ogn-009-298"),
      targets: [[enemy]],
    });
  });

  it("Ravenborn Tome binds its bonus to the next finalized spell, not a later reaction resolving first", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-029-298", "ogn-133-298"],
          board: [...runeBoard(12), { cardId: "ogn-032-298" }],
        },
        p2: {
          board: [
            { cardId: "ogn-088-298", location: "battlefield:0" },
            { cardId: "ogn-088-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const [first, second] = game.ids("p2", "ogn-088-298");
    game.playerOne.activate(game.id("p1", "ogn-032-298"), 0);
    game.resolveChain();
    play(game, "ogn-029-298", [[first], [second]]);
    play(game, "ogn-133-298");
    game.pass();
    game.pass();
    expect(game.card(first).damage).toBe(1);
    game.resolveChain();
    expect(game.card(first).damage).toBe(5);
    expect(game.card(second).damage).toBe(5);
  });

  it("unused next-spell bonuses and discounts expire at turn end", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-031-298"], board: [...runeBoard(12), { cardId: "ogn-032-298" }] } },
      fields,
    );
    play(game, "ogn-031-298");
    game.resolveChain();
    game.playerOne.activate(game.id("p1", "ogn-032-298"), 0);
    game.resolveChain();
    game.playerOne.endTurn();
    expect(game.playerOne.state).toMatchObject({ nextSpellDiscount: 0, nextSpellDamage: 0 });
  });
  it("Ravenborn Tome's unused bonus does not increase damage of a spell on a later turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-133-298"], board: [...runeBoard(12), { cardId: "ogn-032-298" }] },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    game.act("p1", { type: "activate", card: game.id("p1", "ogn-032-298"), ability: 0 });
    game.resolveChain();
    expect(game.state.players.p1.nextSpellDamage).toBe(1);
    game.act("p1", { type: "endTurn" });
    game.resolveChain();
    game.act("p2", { type: "endTurn" });
    play(game, "ogn-133-298");
    game.resolveChain();
    expect(game.state.cards[game.id("p2", "ogn-088-298")].damage).toBe(1);
    expect(game.state.players.p1.nextSpellDamage).toBe(0);
  });
});
