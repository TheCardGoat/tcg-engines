import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

import {
  RiftboundTestEngine,
  applyAction,
  triggeredAbilities,
} from "../../../../engine/src/index.ts";

import {
  pursuit,
  blade,
  unitId,
  fields,
  runes,
  resources,
  settle,
  play,
  choose,
  pursuitFixture,
  pursue,
  conquer,
} from "../testing/movement-equipment.ts";

describe("Relentless Pursuit", () => {
  it("moves, optionally attaches, and grants a conquer trigger whose source is the moved unit", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board"),
      gear = game.id("p1", blade);
    pursue(game, unit, gear);
    expect(game.state.cards[unit].location).toBe("battlefield:0");
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
    choose(game);
    expect(game.state.cards[gear].attachedTo?.id).toBe(unit);
    expect(
      triggeredAbilities(game.state, game.state.cards[unit]).some(
        (a) => a.trigger.event === "conquer",
      ),
    ).toBe(true);
    conquer(game);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: unit, cardId: unitId } },
    });
    game.playerOne.chooseTargets([]);
    settle(game);
    expect(game.state.cards[unit]).toMatchObject({ location: "p1:base", ready: true });
    expect(game.state.cards[gear].location).toBe("p1:base");
    expect(game.state.players.p1.points).toBe(1);
  });
  it("works without Equipment and may decline returning after conquest", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board");
    pursue(game, unit);
    choose(game, 1);
    conquer(game);
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.state.cards[unit].location).toBe("battlefield:0");
  });
  it("rejects enemy Equipment, ordinary gear and an enemy unit before paying", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board");
    game.energy("p1", 2);
    game.power("p1", runes.fury);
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
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
    expect(game.state.cards[unit].grantedTriggers).toHaveLength(1);
    conquer(game);
    game.playerOne.chooseTargets([]);
    settle(game);
    expect(game.state.cards[unit].location).toBe("p1:base");
  });
  it("expires the granted ability at end of turn", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board");
    pursue(game, unit);
    choose(game, 1);
    conquer(game);
    game.playerOne.chooseTargets([]);
    settle(game);
    game.playerOne.endTurn();
    settle(game);
    expect(game.state.cards[unit].grantedTriggers).toEqual([]);
    expect(
      triggeredAbilities(game.state, game.state.cards[unit]).some(
        (a) => a.trigger.event === "conquer",
      ),
    ).toBe(false);
  });
  it("a granted ability disappears when the unit leaves the board and does not return with it", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board");
    pursue(game, unit);
    choose(game, 1);
    play(game, "ogn-104-298", [[unit]]);
    expect(game.state.cards[unit].grantedTriggers).toEqual([]);
    // Close the empty showdown before replaying this same card incarnation.
    if (game.state.showdown) {
      game.pass();
      game.pass();
      settle(game);
    }
    game.energy("p1", getGameplayCard(unitId).cost.energy);
    game.playerOne.play(unit);
    settle(game);
    expect(game.state.cards[unit].grantedTriggers).toEqual([]);
  });
  it("cannot attach or grant to a unit returned before the spell resolves", () => {
    const game = pursuitFixture(),
      unit = game.id("p1", unitId, "board"),
      gear = game.id("p1", blade);
    game.energy("p1", 2);
    game.power("p1", runes.fury);
    game.playerOne.play(game.id("p1", pursuit), {
      targets: [[unit], [gear]],
      destinations: ["battlefield:0"],
    });
    play(game, "ogn-104-298", [[unit]]);
    choose(game);
    expect(game.state.cards[unit].zone).toBe("hand");
    expect(game.state.cards[unit].grantedTriggers).toEqual([]);
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
  });
  it("Repeat gives the unit separate conquer triggers and keeps each grant scoped to that unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [pursuit],
          board: [...resources(), { cardId: unitId }, { cardId: "sfd-078-221" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", unitId);
    game.power("p1", runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    settle(game);
    game.energy("p1", 4);
    game.power("p1", runes.fury, 2);
    game.playerOne.play(game.id("p1", pursuit), {
      repeat: [0],
      targets: [[unit], [], [unit], []],
      destinations: ["battlefield:0", "battlefield:1"],
    });
    settle(game);
    choose(game, 1);
    choose(game, 1);
    expect(game.state.cards[unit].location).toBe("battlefield:1");
    expect(game.state.cards[unit].grantedTriggers).toHaveLength(2);
    // The first empty staged showdown can finish before the occupied second one.
    for (let i = 0; i < 8 && game.state.prompt?.type !== "targets"; i++) {
      game.pass();
      settle(game);
    }
    expect(game.state.prompt).toMatchObject({ type: "targets", trigger: { source: { id: unit } } });
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.prompt).toMatchObject({ type: "targets", trigger: { source: { id: unit } } });
    game.playerOne.chooseTargets([]);
    settle(game);
    expect(game.state.cards[unit].location).toBe("p1:base");
  });
  it("the granted conquer ability follows the unit's controller when control changes", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [pursuit], board: [...resources(), { cardId: unitId }] },
        p2: { hand: ["ogn-203-298", "ogn-173-298"], board: resources() },
      },
      fields,
    );
    const unit = game.id("p1", unitId);
    pursue(game, unit);
    choose(game, 1);
    game.pass();
    const possession = getGameplayCard("ogn-203-298").cost;
    game.energy("p2", possession.energy);
    game.power("p2", runes.chaos, possession.power);
    game.playerTwo.play(game.id("p2", "ogn-203-298"), { targets: [[unit]] });
    settle(game);
    expect(game.state.cards[unit]).toMatchObject({ controller: "p2", location: "p2:base" });
    expect(game.state.cards[unit].grantedTriggers).toHaveLength(1);
    game.pass();
    const ride = getGameplayCard("ogn-173-298").cost;
    game.energy("p2", ride.energy);
    if (ride.power) game.power("p2", runes[ride.domains[0]], ride.power);
    game.playerTwo.play(game.id("p2", "ogn-173-298"), {
      targets: [[unit]],
      destinations: ["battlefield:1"],
    });
    settle(game);
    for (let i = 0; i < 8 && game.state.prompt?.type !== "targets"; i++) {
      game.pass();
      settle(game);
    }
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p2",
      trigger: { controller: "p2", source: { id: unit } },
    });
    game.playerTwo.chooseTargets([]);
    settle(game);
    expect(game.state.cards[unit]).toMatchObject({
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
