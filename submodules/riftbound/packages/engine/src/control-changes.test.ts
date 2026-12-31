import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, projectGame, applyAction } from "./index.ts";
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

describe("unit control changes", () => {
  it.each([true, false])(
    "Possession preserves the board incarnation and statuses, including readiness %s",
    (ready) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-203-298", "ogn-050-298", "ogn-207-298"], board: runeBoard(12) },
          p2: {
            board: [
              { cardId: "ogn-049-298", location: "battlefield:0", ready, buff: 1, damage: 1 },
            ],
          },
        },
        fields,
      );
      const unit = game.id("p2", "ogn-049-298");
      const version = game.card(unit).version;
      play(game, "ogn-050-298", [[unit]]);
      game.settle({ triggerOrder: "listed" });
      play(game, "ogn-207-298", [[unit]]);
      game.settle({ triggerOrder: "listed" });
      play(game, "ogn-203-298", [[unit]]);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(unit)).toMatchObject({
        owner: "p2",
        controller: "p1",
        location: "p1:base",
        zone: "board",
        version,
        ready,
        buff: 1,
        damage: 1,
        stunned: true,
      });
      expect(game.might(unit)).toBe(9);
      expect(game.card(unit).movesThisTurn ?? 0).toBe(0);
      expect(game.state.events.filter((e) => e.type === "moved")).toEqual([]);
      expect(game.state.battlefields[0].controller).toBeUndefined();
      expect(game.playerOne.state.points).toBe(0);
      for (const viewer of ["p1", "p2", undefined] as const)
        expect(projectGame(game.state, viewer).cards.find((c) => c.id === unit)).toMatchObject({
          owner: "p2",
          controller: "p1",
          location: "p1:base",
        });
    },
  );
  it("requires an enemy unit at a battlefield and pays Deflect before control changes", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-203-298"],
          board: [...runeBoard(12), { cardId: "ogn-049-298", location: "battlefield:1" }],
        },
        p2: {
          board: [{ cardId: "ogn-013-298", location: "battlefield:0" }, { cardId: "ogn-049-298" }],
        },
      },
      fields,
    );
    const target = game.id("p2", "ogn-013-298");
    fund(game, "ogn-203-298");
    const before = game.state;
    for (const id of [game.id("p1", "ogn-049-298"), game.id("p2", "ogn-049-298"), target]) {
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", "ogn-203-298", "hand"),
        targets: [[id]],
      });
      expect(game.state).toEqual(before);
    }
    game.playerOne.power(runeIds.fury, 1);
    game.playerOne.play(game.id("p1", "ogn-203-298", "hand"), { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).controller).toBe("p1");
    expect(game.playerOne.state.power).toMatchObject({ chaos: 0, fury: 0 });
  });
  it.each(["ogn-104-298", "ogs-011-024"])(
    "rechecks its enemy battlefield target after %s",
    (response) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-203-298"], board: runeBoard(12) },
          p2: {
            hand: [response],
            board: [...runeBoard(12), { cardId: "ogn-049-298", location: "battlefield:0" }],
          },
        },
        fields,
      );
      const target = game.id("p2", "ogn-049-298");
      play(game, "ogn-203-298", [[target]]);
      game.pass();
      play(game, response, [[target]], "p2");
      game.settle({ triggerOrder: "listed" });
      expect(game.card(target).controller).toBe("p2");
      expect(game.state.events.filter((e) => e.type === "controlChanged")).toEqual([]);
    },
  );
  it.each([false, true])(
    "Possession recalls through Vilemaw's Lair while Flash movement is negated (response: %s)",
    (respond) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-203-298"], board: runeBoard(12) },
          p2: {
            hand: respond ? ["ogs-011-024"] : [],
            board: [...runeBoard(12), { cardId: "ogn-185-298", location: "battlefield:0" }],
          },
        },
        ["ogn-295-298", "ogn-297-298"],
      );
      const target = game.id("p2", "ogn-185-298");
      play(game, "ogn-203-298", [[target]]);
      if (respond) {
        game.pass();
        play(game, "ogs-011-024", [[target]], "p2");
        game.pass();
        game.pass();
        expect(game.card(target)).toMatchObject({
          controller: "p2",
          location: "battlefield:0",
        });
      }
      game.settle({ triggerOrder: "listed" });
      const controller = "p1";
      expect(game.card(target)).toMatchObject({
        controller,
        location: `${controller}:base`,
      });
      expect(game.playerOne.state.hand).toHaveLength(0);
      expect(game.playerTwo.state.hand).toHaveLength(0);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.events.filter((e) => e.type === "moved")).toEqual([]);
      expect(game.state.events.filter((e) => e.type === "recalled")).toHaveLength(1);
      expect(game.state.events.filter((e) => e.type === "controlChanged")).toHaveLength(1);
    },
  );
  it("returns a stolen unit to its owner's hand", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-203-298", "ogn-104-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const target = game.id("p2", "ogn-049-298");
    play(game, "ogn-203-298", [[target]]);
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-104-298", [[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({ owner: "p2", controller: "p2", zone: "hand" });
    expect(game.playerTwo.state.hand).toContain(target);
    expect(game.playerOne.state.hand).not.toContain(target);
  });
  it("sends a stolen unit to its owner's trash but gives its Deathknell to its last controller", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-203-298", "ogn-229-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-096-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const target = game.id("p2", "ogn-096-298");
    play(game, "ogn-203-298", [[target]]);
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-229-298", [[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target)).toMatchObject({
      owner: "p2",
      controller: "p2",
      zone: "trash",
    });
    expect(game.playerTwo.state.trash).toContain(target);
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.playerTwo.state.hand).toHaveLength(0);
  });
  it("moves a Might aura to the new controller's base and removes its old contribution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-203-298"], board: [...runeBoard(12), { cardId: "ogn-049-298" }] },
        p2: {
          board: [
            { cardId: "ogs-013-024", location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const target = game.id("p2", "ogs-013-024"),
      oldAlly = game.id("p2", "ogn-049-298"),
      newAlly = game.id("p1", "ogn-049-298");
    expect(game.might(oldAlly)).toBe(6);
    play(game, "ogn-203-298", [[target]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(oldAlly)).toBe(5);
    expect(game.might(newAlly)).toBe(6);
  });
  it("gives activated abilities to the new controller and preserves control across turns", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-203-298"], board: runeBoard(12), trash: ["ogn-219-298"] },
        p2: {
          board: [{ cardId: "ogn-036-298", location: "battlefield:0" }],
          trash: ["ogn-219-298"],
        },
      },
      fields,
    );
    const vi = game.id("p2", "ogn-036-298"),
      fuel = game.id("p1", "ogn-219-298", "trash");
    play(game, "ogn-203-298", [[vi]]);
    game.settle({ triggerOrder: "listed" });
    const before = game.might(vi);
    game.playerOne.activate(vi, 0, { costs: [[fuel]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.might(vi)).toBe(before + 1);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.card(vi).controller).toBe("p1");
    game.playerTwo.expectFailure({
      type: "activate",
      card: vi,
      ability: 0,
      costs: [[game.id("p2", "ogn-219-298", "trash")]],
    });
  });
  it("removes the stolen defender from combat and allows the attacker to conquer", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-203-298"], board: [...runeBoard(12), { cardId: "ogn-049-298" }] },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-049-298"),
      defender = game.id("p2", "ogn-049-298");
    game.playerOne.move([attacker], "battlefield:0");
    play(game, "ogn-203-298", [[defender]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(defender)).toMatchObject({ controller: "p1", location: "p1:base" });
    game.pass();
    game.pass();
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.showdown).toBeUndefined();
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.playerOne.state.points).toBe(1);
    expect(game.state.events.filter((e) => e.type === "damage")).toEqual([]);
  });
  it("resumes control changes identically from a serialized chain", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-203-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    play(game, "ogn-203-298", [[game.id("p2", "ogn-049-298")]]);
    const saved = JSON.parse(JSON.stringify(game.state));
    const first = applyAction(saved, saved.priority, { type: "pass" });
    const second = applyAction(first.state, first.state.priority, { type: "pass" });
    expect(second.ok).toBe(true);
    game.settle({ triggerOrder: "listed" });
    expect(second.state).toEqual(game.state);
  });
});
