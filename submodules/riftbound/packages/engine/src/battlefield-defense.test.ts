import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, keyword } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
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

describe("Battlefield defense and combat duration", () => {
  const fortified = "ogn-279-298",
    reavers = "ogn-285-298";
  function fight(game: RiftboundTestEngine) {
    for (let i = 0; i < 50; i++) {
      const state = game.state;
      if (state.prompt?.type === "damage")
        game.asPlayer(state.prompt.player).assignDamage(state.prompt.targets);
      else if (state.prompt?.type === "orderTriggers")
        game.asPlayer(state.prompt.player).orderTriggers(state.prompt.ids);
      else if (state.prompt || (!state.showdown && !state.chain.length)) return;
      else game.pass();
    }
    throw new Error("Combat did not finish");
  }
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
    game.settle({ triggerOrder: "listed" });
    expect(keyword(game.state, game.card(defender), "shield")).toBe(2);
    expect(game.might(defender)).toBe(6);
    expect(game.might(attacker)).toBe(8);
  });
  it("Fortified Position can choose a unit outside combat and expires only its combat grant", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-057-298"], board: [...runeBoard(12), { cardId: "ogn-088-298" }] },
        p2: {
          board: [{ cardId: "ogn-219-298", location: "battlefield:0" }, { cardId: "ogn-049-298" }],
        },
      },
      [fortified, fields[1]],
    );
    const target = game.id("p2", "ogn-049-298"),
      attacker = game.id("p1", "ogn-088-298");
    const printed = keyword(game.state, game.card(target), "shield");
    play(game, "ogn-057-298", [[target]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.move([attacker], "battlefield:0");
    game.playerTwo.chooseTargets([[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(keyword(game.state, game.card(target), "shield")).toBe(printed + 5);
    expect(game.might(target)).toBe(5);
    fight(game);
    expect(game.state.showdown).toBeUndefined();
    expect(keyword(game.state, game.card(target), "shield")).toBe(printed + 3);
    expect(game.card(target).combatGranted).toEqual({});
  });
  it("combat-duration Shield survives through conquer triggers and expires afterward", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-039-298", buff: 1 }] },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      [fortified, fields[1]],
    );
    const attacker = game.id("p1", "ogn-039-298"),
      defender = game.id("p2", "ogn-219-298");
    game.playerOne.move([attacker], "battlefield:0");
    game.playerTwo.chooseTargets([[attacker]]);
    game.settle({ triggerOrder: "listed" });
    expect(keyword(game.state, game.card(attacker), "shield")).toBe(2);
    expect(game.might(attacker)).toBe(5);
    game.pass();
    game.pass();
    game.playerOne.assignDamage([defender]);
    game.playerTwo.assignDamage([attacker]);
    expect(game.card(defender).zone).toBe("trash");
    expect(game.state.chain[0].source.id).toBe(attacker);
    expect(game.state.showdown?.combat).toBe(true);
    expect(game.state.tasks[0]).toBe("combatEnd");
    expect(keyword(game.state, game.card(attacker), "shield")).toBe(2);
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), game.state.priority, {
      type: "pass",
    });
    game.pass();
    expect(result.state).toEqual(game.state);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.state.showdown).toBeUndefined();
    expect(keyword(game.state, game.card(attacker), "shield")).toBe(0);
  });
  it("units joining later do not retrigger the battlefield's defense ability", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-088-298" }] },
        p2: {
          hand: ["ogn-173-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-049-298" },
          ],
        },
      },
      [fortified, fields[1]],
    );
    const defender = game.id("p2", "ogn-219-298"),
      joining = game.id("p2", "ogn-049-298");
    game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
    game.playerTwo.chooseTargets([[defender]]);
    game.settle({ triggerOrder: "listed" });
    if (game.state.priority !== "p2") game.pass();
    fund(game, "ogn-173-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-173-298", "hand"), {
      targets: [[joining]],
      destinations: ["battlefield:0"],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(joining).location).toBe("battlefield:0");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.triggers).toHaveLength(0);
    expect(keyword(game.state, game.card(defender), "shield")).toBe(2);
  });
  it("a later combat gets a fresh battlefield defense trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-271-298" }, { cardId: "ogn-088-298" }] },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      [fortified, fields[1]],
    );
    const defender = game.id("p2", "ogn-219-298");
    game.playerOne.move([game.id("p1", "ogn-271-298")], "battlefield:0");
    game.playerTwo.chooseTargets([[defender]]);
    fight(game);
    expect(keyword(game.state, game.card(defender), "shield")).toBe(0);
    game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    expect(game.state.triggers).toHaveLength(1);
  });
  it("Fortified Position pays Deflect when choosing an enemy unit, including one at base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-088-298" }, { cardId: "ogn-041-298" }] },
        p2: { board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      [fortified, fields[1]],
    );
    const target = game.id("p1", "ogn-041-298");
    game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
    game.playerTwo.power(runeIds.order, 1);
    const before = game.state;
    game.playerTwo.expectFailure({ type: "chooseTargets", targets: [[target]] });
    expect(game.state).toEqual(before);
    game.playerTwo.power(runeIds.order, 1);
    game.playerTwo.chooseTargets([[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.power.order).toBe(0);
    expect(keyword(game.state, game.card(target), "shield")).toBe(2);
  });
  it("a unit returned in response is not granted Shield in hand", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-088-298" }] },
        p2: {
          hand: ["ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      [fortified, fields[1]],
    );
    const target = game.id("p2", "ogn-219-298");
    game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
    game.playerTwo.chooseTargets([[target]]);
    if (game.state.priority !== "p2") game.pass();
    play(game, "ogn-104-298", [[target]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).zone).toBe("hand");
    expect(keyword(game.state, game.card(target), "shield")).toBe(0);
  });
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
      game.settle({ triggerOrder: "listed" });
      expect(game.card(defender)).toMatchObject({
        location: accept ? "p2:base" : "battlefield:0",
        ready: true,
      });
      if (accept) {
        fight(game);
        expect(game.playerOne.state.points).toBe(1);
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
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      [reavers, fields[1]],
    );
    const target = game.id("p2", "ogn-219-298");
    game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
    game.playerTwo.chooseTargets([[target]]);
    if (game.state.priority !== "p2") game.pass();
    play(game, "ogs-011-024", [[target]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).location).toBe("p2:base");
    expect(game.state.events.filter((e) => e.type === "moved" && e.card === target)).toHaveLength(
      1,
    );
  });
  it.each([fortified, reavers])(
    "an empty %s battlefield does not trigger a defense ability",
    (field) => {
      const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-088-298" }] } }, [
        field,
        fields[1],
      ]);
      game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
      expect(game.state.showdown?.combat).toBe(false);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.chain).toHaveLength(0);
      fight(game);
      expect(game.playerOne.state.points).toBe(1);
    },
  );
});
