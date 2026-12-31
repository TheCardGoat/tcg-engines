import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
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

describe("effects at a chosen battlefield", () => {
  function storm(
    options: { ready?: boolean; empty?: boolean; bonus?: boolean; reaction?: string } = {},
  ) {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-250-298", "ogn-207-298", "ogn-104-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-219-298", ready: options.ready ?? true },
            { cardId: "ogn-049-298", location: "battlefield:1" },
            ...(options.bonus ? [{ cardId: "ogs-001-024" }] : []),
          ],
        },
        p2: {
          hand: options.reaction ? [options.reaction] : [],
          board: [
            ...runeBoard(12),
            ...(!options.empty
              ? [
                  { cardId: "ogn-088-298", location: "battlefield:0" as const },
                  { cardId: "ogn-041-298", location: "battlefield:0" as const },
                ]
              : []),
            { cardId: "ogn-049-298" },
          ],
        },
      },
      fields,
    );
    const source = game.id("p1", "ogn-219-298", "board");
    const targets = Object.values(game.state.cards)
      .filter((c) => c.controller === "p2" && c.location === "battlefield:0")
      .map((c) => c.id);
    return { game, source, targets };
  }
  function castStorm(game: RiftboundTestEngine, source: string) {
    play(game, "ogn-250-298", [[source], ["battlefield:0"]]);
  }
  it.each([true, false])(
    "Stormbringer deals spell damage then moves without changing readiness (%s)",
    (ready) => {
      const { game, source, targets } = storm({ ready });
      castStorm(game, source);
      game.settle({ triggerOrder: "listed" });
      expect(targets.map((id) => game.card(id).damage)).toEqual([4, 4]);
      expect(game.card(source)).toMatchObject({
        location: "battlefield:0",
        ready,
        movesThisTurn: 1,
      });
      expect(game.card(game.id("p2", "ogn-049-298")).damage).toBe(0);
      expect(game.card(game.id("p1", "ogn-049-298")).damage).toBe(0);
      const damage = game.state.events.filter((e) => e.type === "damage");
      const movement = game.state.events.find((e) => e.type === "moved" && e.card === source)!;
      expect(damage).toHaveLength(2);
      expect(damage.every((e) => e.sequence < movement.sequence)).toBe(true);
      expect(game.playerOne.state.power.fury).toBe(0); // No Deflect from affected enemies.
    },
  );
  it("requires a friendly unit in base and a real battlefield at finalization", () => {
    const { game, source, targets } = storm();
    fund(game, "ogn-250-298");
    const before = game.state;
    for (const choices of [
      [[game.id("p1", "ogn-049-298")], ["battlefield:0"]],
      [[targets[0]], ["battlefield:0"]],
      [[source], ["p1:base"]],
    ]) {
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", "ogn-250-298", "hand"),
        targets: choices,
      });
      expect(game.state).toEqual(before);
    }
  });
  it("reads the unit's current Might after reactions", () => {
    const { game, source, targets } = storm();
    castStorm(game, source);
    play(game, "ogn-207-298", [[source]]);
    game.settle({ triggerOrder: "listed" });
    expect(targets.map((id) => game.card(id).damage)).toEqual([7, 7]);
    expect(game.card(source).location).toBe("battlefield:0");
  });
  it("ignores damage and movement when the chosen unit leaves the board", () => {
    const { game, source, targets } = storm();
    castStorm(game, source);
    play(game, "ogn-104-298", [[source]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(source).zone).toBe("hand");
    expect(targets.map((id) => game.card(id).damage)).toEqual([0, 0]);
    expect(game.state.events.filter((e) => e.type === "moved")).toEqual([]);
  });
  it("applies a spell damage bonus to each enemy, rather than making the unit deal it", () => {
    const { game, source, targets } = storm({ bonus: true });
    castStorm(game, source);
    game.settle({ triggerOrder: "listed" });
    expect(targets.map((id) => game.card(id).damage)).toEqual([5, 5]);
  });
  it("moves the unit even when damage is prevented", () => {
    const { game, source, targets } = storm({ reaction: "ogn-145-298" });
    castStorm(game, source);
    game.pass();
    play(game, "ogn-145-298", [], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(targets.map((id) => game.card(id).damage)).toEqual([0, 0]);
    expect(game.card(source).location).toBe("battlefield:0");
  });
  it("finds affected enemies on resolution and still moves after all enemies depart", () => {
    const { game, source, targets } = storm({ reaction: "ogs-011-024" });
    castStorm(game, source);
    game.pass();
    play(game, "ogs-011-024", [targets], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(targets.map((id) => game.card(id).location)).toEqual(["p2:base", "p2:base"]);
    expect(targets.map((id) => game.card(id).damage)).toEqual([0, 0]);
    expect(game.card(source).location).toBe("battlefield:0");
  });
  it("moves before cleaning up enemies killed by its damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-250-298"], board: [...runeBoard(12), { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: "ogn-010-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const source = game.id("p1", "ogn-219-298", "board");
    const victim = game.id("p2", "ogn-010-298");
    castStorm(game, source);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("trash");
    const death = game.state.events.find((e) => e.type === "killed" && e.card === victim)!;
    const movement = game.state.events.find((e) => e.type === "moved" && e.card === source)!;
    expect(movement.sequence).toBeLessThan(death.sequence);
    expect(death).toMatchObject({ player: "p2", actor: "p1", spell: true });
    expect(game.state.showdown).toMatchObject({
      location: "battlefield:0",
      attacker: "p1",
      combat: false,
    });
    expect(game.state.players.p1.points).toBe(0);
    game.pass();
    game.pass();
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.state.players.p1.points).toBe(1);
  });
  it("can select an empty battlefield and retains its destination through serialization", () => {
    const { game, source } = storm({ empty: true });
    castStorm(game, source);
    const saved = JSON.parse(JSON.stringify(game.state));
    const first = applyAction(saved, saved.priority, { type: "pass" });
    expect(first.ok).toBe(true);
    const second = applyAction(first.state, first.state.priority, { type: "pass" });
    expect(second.ok).toBe(true);
    game.settle({ triggerOrder: "listed" });
    expect(second.state).toEqual(game.state);
    expect(game.card(source).location).toBe("battlefield:0");
  });
  function siphon() {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-266-298"], board: [...runeBoard(12), { cardId: "ogn-219-298" }] },
        p2: {
          hand: ["ogs-011-024", "ogn-207-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-041-298", location: "battlefield:0" },
            { cardId: "ogn-271-298", location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const ally = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-041-298"),
      recruit = game.id("p2", "ogn-271-298");
    game.playerOne.move([ally], "battlefield:0");
    return { game, ally, enemy, recruit };
  }
  const strength = (game: RiftboundTestEngine, id: string) => game.might(id);
  it("Siphon Power modifies both sides at the chosen field without targeting individual units", () => {
    const { game, ally, enemy, recruit } = siphon();
    play(game, "ogn-266-298", [["battlefield:0"]]);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, ally)).toBe(5);
    expect(strength(game, enemy)).toBe(8);
    expect(strength(game, recruit)).toBe(1);
    expect(strength(game, game.id("p2", "ogn-049-298"))).toBe(5);
    expect(game.playerOne.state.power.mind).toBe(0);
  });
  it("does not modify units that leave before Siphon resolves", () => {
    const { game, ally, enemy, recruit } = siphon();
    play(game, "ogn-266-298", [["battlefield:0"]]);
    game.pass();
    play(game, "ogs-011-024", [[enemy, recruit]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, ally)).toBe(5);
    expect(strength(game, enemy)).toBe(9);
    expect(strength(game, recruit)).toBe(1);
  });
  it("snapshots its minimum-one reduction before a later Might increase", () => {
    const { game, recruit } = siphon();
    play(game, "ogn-266-298", [["battlefield:0"]]);
    game.settle({ triggerOrder: "listed" });
    if (game.state.priority !== "p2") game.pass();
    play(game, "ogn-207-298", [[recruit]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, recruit)).toBe(4);
  });
  it("expires the battlefield's modifications at turn end", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-266-298"], board: [...runeBoard(12)] },
        p2: { board: [{ cardId: "ogn-041-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const enemy = game.id("p2", "ogn-041-298");
    play(game, "ogn-266-298", [["battlefield:0"]]);
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, enemy)).toBe(8);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(strength(game, enemy)).toBe(9);
  });
});
