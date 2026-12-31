import { testRunes as runes, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, triggeredAbilities } from "./index.ts";
import type { Location } from "./index.ts";
const ascendant = "sfd-050-221",
  pursuit = "sfd-184-221",
  blade = "sfd-095-221",
  unitId = "ogn-219-298";
const fields = ["ogn-278-298", "ogn-280-298"];

function equip(game: RiftboundTestEngine, gear: string, unit: string) {
  game.playerOne.power(runes.body);
  game.playerOne.activate(gear, 0, { targets: [[unit]] });
  game.settle({ triggerOrder: "listed" });
}
function play(game: RiftboundTestEngine, id: string, targets: string[][]) {
  const cost = getGameplayCard(id).cost;
  game.playerOne.energy(cost.energy);
  if (cost.power) game.playerOne.power(runes[cost.domains[0]], cost.power);
  game.playerOne.play(game.id("p1", id, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function choose(game: RiftboundTestEngine, option = 0) {
  expect(game.state.prompt?.type).toBe("choice");
  game.playerOne.chooseOption(option);
  game.settle({ triggerOrder: "listed" });
}
function swapFixture() {
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogn-104-298", "sfd-011-221"],
        board: [
          ...runeBoard(8),
          { cardId: ascendant, ready: false },
          { cardId: unitId, location: "battlefield:0" },
          { cardId: "ogn-044-298" },
          { cardId: blade },
          { cardId: blade },
        ],
      },
      p2: { board: [{ cardId: unitId }] },
    },
    fields,
  );
  const unit = game.id("p1", unitId),
    azir = game.id("p1", ascendant),
    [gear, otherGear] = game.ids("p1", blade);
  equip(game, gear, unit);
  return { game, unit, azir, gear, otherGear };
}
function swap(game: RiftboundTestEngine, azir: string, unit: string, gear: string) {
  game.playerOne.power(runes.calm);
  game.playerOne.activate(azir, 0, { targets: [[unit], [gear]] });
}
function pursuitFixture() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [pursuit, "ogn-104-298", unitId],
        board: [...runeBoard(8), { cardId: unitId }, { cardId: blade }, { cardId: "ogn-044-298" }],
      },
      p2: { board: [{ cardId: blade }, { cardId: unitId }] },
    },
    fields,
  );
}
function pursue(
  game: RiftboundTestEngine,
  unit: string,
  gear?: string,
  destination: Location = "battlefield:0",
) {
  game.playerOne.energy(2);
  game.playerOne.power(runes.fury);
  game.playerOne.play(game.id("p1", pursuit, "hand"), {
    targets: [[unit], gear ? [gear] : []],
    destinations: [destination],
  });
  game.settle({ triggerOrder: "listed" });
}
function conquer(game: RiftboundTestEngine) {
  expect(game.state.showdown?.combat).toBe(false);
  game.pass();
  game.pass();
  game.settle({ triggerOrder: "listed" });
}

describe("Azir, Ascendant", () => {
  it("can exchange with an unequipped unit without choosing Equipment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            ...runeBoard(8),
            { cardId: ascendant },
            { cardId: unitId, location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const azir = game.id("p1", ascendant, "board"),
      unit = game.id("p1", unitId, "board");
    game.power("p1", runes.calm);
    const action = { type: "activate" as const, card: azir, ability: 0, targets: [[unit], []] };
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.cards[azir].location).toBe("battlefield:0");
    expect(game.state.cards[unit].location).toBe("p1:base");
    expect(game.state.prompt).toBeUndefined();
    game.power("p1", runes.calm);
    expect(game.attempt("p1", action).ok).toBe(false);
  });
  it.each([0, 1])(
    "exchanges locations before deciding whether to attach the preselected Equipment (option %s)",
    (option) => {
      const { game, unit, azir, gear } = swapFixture();
      swap(game, azir, unit, gear);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(azir)).toMatchObject({
        location: "battlefield:0",
        ready: false,
        movesThisTurn: 1,
      });
      expect(game.card(unit)).toMatchObject({
        location: "p1:base",
        ready: true,
        movesThisTurn: 1,
      });
      expect(game.card(gear)).toMatchObject({
        location: "p1:base",
        attachedTo: { id: unit },
      });
      choose(game, option);
      expect(game.card(gear)).toMatchObject({
        location: option === 0 ? "battlefield:0" : "p1:base",
        attachedTo: { id: option === 0 ? azir : unit },
      });
      expect(game.state.events.filter((e) => e.type === "equipped")).toHaveLength(1);
      game.playerOne.power(runes.calm);
      expect(
        game.attempt("p1", {
          type: "activate",
          card: azir,
          ability: 0,
          targets: [[option === 0 ? azir : unit], [gear]],
        }),
      ).toMatchObject({ ok: false, state: game.state });
    },
  );
  it("requires a friendly unit and a target among that unit's attached Equipment before paying", () => {
    const { game, unit, azir, gear, otherGear } = swapFixture();
    game.playerOne.power(runes.calm);
    for (const targets of [
      [[unit], []],
      [[unit], [otherGear]],
      [[game.id("p1", "ogn-044-298")], [gear]],
      [[game.id("p2", unitId)], [gear]],
    ])
      expect(
        game.attempt("p1", { type: "activate", card: azir, ability: 0, targets }),
      ).toMatchObject({ ok: false, state: game.state });
    const action = { type: "activate" as const, card: azir, ability: 0, targets: [[unit], [gear]] };
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    choose(game, 1);
    expect(game.playerOne.state.power.calm).toBe(0);
  });
  it("detaching its targeted Equipment in response prevents transfer but not the exchange", () => {
    const { game, unit, azir, gear } = swapFixture();
    swap(game, azir, unit, gear);
    play(game, "sfd-011-221", [[unit], [gear]]);
    choose(game, 1);
    expect(game.card(azir).location).toBe("battlefield:0");
    expect(game.card(unit).location).toBe("p1:base");
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.state.prompt).toBeUndefined();
  });
  it("returning the chosen unit breaks the exchange and the linked Equipment target", () => {
    const { game, unit, azir, gear } = swapFixture();
    swap(game, azir, unit, gear);
    play(game, "ogn-104-298", [[unit]]);
    expect(game.card(unit).zone).toBe("hand");
    expect(game.card(azir).location).toBe("p1:base");
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.state.prompt).toBeUndefined();
  });
  it("the once-per-turn limit resets after the turn changes", () => {
    const { game, unit, azir, gear } = swapFixture();
    swap(game, azir, unit, gear);
    game.settle({ triggerOrder: "listed" });
    choose(game, 1);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    swap(game, azir, unit, gear);
    game.settle({ triggerOrder: "listed" });
    choose(game, 1);
    expect(game.card(azir).location).toBe("p1:base");
    expect(game.card(unit).location).toBe("battlefield:0");
  });
});

describe("Relentless Pursuit", () => {
  // Unleashed errata: "up to one" permits zero, but never two Equipment targets.
  it("rejects two distinct Equipment choices and allows choosing none despite available Equipment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [pursuit],
          board: [...runeBoard(8), { cardId: unitId }, { cardId: blade }, { cardId: blade }],
        },
      },
      fields,
    );
    const unit = game.id("p1", unitId),
      equipment = game.ids("p1", blade);
    game.energy("p1", 2);
    game.power("p1", runes.fury);
    const action = {
      type: "play" as const,
      card: game.id("p1", pursuit),
      targets: [[unit], equipment],
      destinations: ["battlefield:0" as const],
    };
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    game.act("p1", { ...action, targets: [[unit], []] });
    game.settle({ triggerOrder: "listed" });
    choose(game, 1);
    expect(game.state.cards[unit].location).toBe("battlefield:0");
    expect(game.state.cards[unit].grantedTriggers).toHaveLength(1);
    for (const id of equipment) expect(game.state.cards[id].attachedTo).toBeUndefined();
  });
  it("moves, optionally attaches, and grants a conquer trigger whose source is the moved unit", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board"),
      gear = game.id("p1", blade);
    pursue(game, unit, gear);
    expect(game.card(unit).location).toBe("battlefield:0");
    expect(game.card(gear).attachedTo).toBeUndefined();
    choose(game);
    expect(game.card(gear).attachedTo?.id).toBe(unit);
    expect(
      triggeredAbilities(game.state, game.card(unit)).some((a) => a.trigger.event === "conquer"),
    ).toBe(true);
    conquer(game);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: unit, cardId: unitId } },
    });
    game.playerOne.chooseTargets([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({ location: "p1:base", ready: true });
    expect(game.card(gear).location).toBe("p1:base");
    expect(game.playerOne.state.points).toBe(1);
  });
  it("works without Equipment and may decline returning after conquest", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board");
    pursue(game, unit);
    choose(game, 1);
    conquer(game);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).location).toBe("battlefield:0");
  });
  it("rejects enemy Equipment, ordinary gear and an enemy unit before paying", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board");
    game.playerOne.energy(2);
    game.playerOne.power(runes.fury);
    for (const targets of [
      [[unit], [game.id("p2", blade)]],
      [[unit], [game.id("p1", "ogn-044-298")]],
      [[game.id("p2", unitId)], []],
    ])
      expect(
        game.attempt("p1", {
          type: "play",
          card: game.id("p1", pursuit),
          targets,
          destinations: ["battlefield:0"],
        }),
      ).toMatchObject({ ok: false, state: game.state });
  });
  it("grants the ability even if the optional attachment is declined", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board"),
      gear = game.id("p1", blade);
    pursue(game, unit, gear);
    choose(game, 1);
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(game.card(unit).grantedTriggers).toHaveLength(1);
    conquer(game);
    game.playerOne.chooseTargets([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).location).toBe("p1:base");
  });
  it("expires the granted ability at end of turn", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board");
    pursue(game, unit);
    choose(game, 1);
    conquer(game);
    game.playerOne.chooseTargets([]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).grantedTriggers).toEqual([]);
    expect(
      triggeredAbilities(game.state, game.card(unit)).some((a) => a.trigger.event === "conquer"),
    ).toBe(false);
  });
  it("a granted ability disappears when the unit leaves the board and does not return with it", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board");
    pursue(game, unit);
    choose(game, 1);
    play(game, "ogn-104-298", [[unit]]);
    expect(game.card(unit).grantedTriggers).toEqual([]);
    // Close the empty showdown before replaying this same card incarnation.
    if (game.state.showdown) {
      game.pass();
      game.pass();
      game.settle({ triggerOrder: "listed" });
    }
    game.playerOne.energy(getGameplayCard(unitId).cost.energy);
    game.playerOne.play(unit);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).grantedTriggers).toEqual([]);
  });
  it("cannot attach or grant to a unit returned before the spell resolves", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board"),
      gear = game.id("p1", blade);
    game.playerOne.energy(2);
    game.playerOne.power(runes.fury);
    game.playerOne.play(game.id("p1", pursuit), {
      targets: [[unit], [gear]],
      destinations: ["battlefield:0"],
    });
    play(game, "ogn-104-298", [[unit]]);
    choose(game);
    expect(game.card(unit).zone).toBe("hand");
    expect(game.card(unit).grantedTriggers).toEqual([]);
    expect(game.card(gear).attachedTo).toBeUndefined();
  });
  it("Repeat gives the unit separate conquer triggers and keeps each grant scoped to that unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [pursuit],
          board: [...runeBoard(8), { cardId: unitId }, { cardId: "sfd-078-221" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", unitId);
    game.playerOne.power(runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(4);
    game.playerOne.power(runes.fury, 2);
    game.playerOne.play(game.id("p1", pursuit), {
      repeat: [0],
      targets: [[unit], [], [unit], []],
      destinations: ["battlefield:0", "battlefield:1"],
    });
    game.settle({ triggerOrder: "listed" });
    choose(game, 1);
    choose(game, 1);
    expect(game.card(unit).location).toBe("battlefield:1");
    expect(game.card(unit).grantedTriggers).toHaveLength(2);
    // The first empty staged showdown can finish before the occupied second one.
    for (let i = 0; i < 8 && game.state.prompt?.type !== "targets"; i++) {
      game.pass();
      game.settle({ triggerOrder: "listed" });
    }
    expect(game.state.prompt).toMatchObject({ type: "targets", trigger: { source: { id: unit } } });
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.prompt).toMatchObject({ type: "targets", trigger: { source: { id: unit } } });
    game.playerOne.chooseTargets([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).location).toBe("p1:base");
  });
  it("the granted conquer ability follows the unit's controller when control changes", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [pursuit], board: [...runeBoard(8), { cardId: unitId }] },
        p2: { hand: ["ogn-203-298", "ogn-173-298"], board: runeBoard(8) },
      },
      fields,
    );
    const unit = game.id("p1", unitId);
    pursue(game, unit);
    choose(game, 1);
    game.pass();
    const possession = getGameplayCard("ogn-203-298").cost;
    game.playerTwo.energy(possession.energy);
    game.playerTwo.power(runes.chaos, possession.power);
    game.playerTwo.play(game.id("p2", "ogn-203-298"), { targets: [[unit]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({ controller: "p2", location: "p2:base" });
    expect(game.card(unit).grantedTriggers).toHaveLength(1);
    game.pass();
    const ride = getGameplayCard("ogn-173-298").cost;
    game.playerTwo.energy(ride.energy);
    if (ride.power) game.playerTwo.power(runes[ride.domains[0]], ride.power);
    game.playerTwo.play(game.id("p2", "ogn-173-298"), {
      targets: [[unit]],
      destinations: ["battlefield:1"],
    });
    game.settle({ triggerOrder: "listed" });
    for (let i = 0; i < 8 && game.state.prompt?.type !== "targets"; i++) {
      game.pass();
      game.settle({ triggerOrder: "listed" });
    }
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p2",
      trigger: { controller: "p2", source: { id: unit } },
    });
    game.playerTwo.chooseTargets([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit)).toMatchObject({
      controller: "p2",
      owner: "p1",
      location: "p2:base",
    });
  });
  it("serializes the unresolved attachment choice and the resulting grant", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board");
    pursue(game, unit, game.id("p1", blade));
    const action = { type: "chooseOption" as const, option: 0 };
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(restored.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(restored.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    conquer(game);
    expect(game.state.prompt?.type).toBe("targets");
  });
});
