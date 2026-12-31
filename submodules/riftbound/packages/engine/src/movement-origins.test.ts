import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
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

describe("Movement origins and following", () => {
  const bar = "ogn-277-298",
    pursuerId = "ogn-177-298";
  it.each(["p1", "p2"] as const)(
    "Back-Alley Bar belongs to its controller's trigger group when %s leaves",
    (player) => {
      const game = new RiftboundTestEngine(
        { [player]: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] } },
        [bar, fields[1]],
      );
      if (player === "p2") {
        game.playerOne.endTurn();
        game.settle({ triggerOrder: "listed" });
      }
      const unit = game.id(player, "ogn-219-298", "board");
      const before = game.might(unit);
      game.asPlayer(player).move([unit], `${player}:base`);
      expect(game.state.chain).toEqual([
        expect.objectContaining({
          controller: player,
          source: { id: "battlefield:0", cardId: bar, location: "battlefield:0", version: 0 },
          subject: { id: unit, version: game.card(unit).version },
        }),
      ]);
      expect(game.state.events.filter((e) => e.type === "moved")).toEqual([
        expect.objectContaining({
          card: unit,
          origin: "battlefield:0",
          location: `${player}:base`,
        }),
      ]);
      game.settle({ triggerOrder: "listed" });
      expect(game.might(unit)).toBe(before + 1);
      game.asPlayer(player).endTurn();
      game.settle({ triggerOrder: "listed" });
      expect(game.might(unit)).toBe(before);
    },
  );
  it("Back-Alley Bar gives each departing unit its own increase without affecting other origins", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:1" },
          ],
        },
      },
      [bar, fields[1]],
    );
    const units = game.ids("p1", "ogn-219-298", "board");
    game.playerOne.move(units, "p1:base");
    expect(game.state.prompt).toMatchObject({ type: "orderTriggers" });
    expect(game.state.triggers).toHaveLength(2);
    game.settle({ triggerOrder: "listed" });
    expect(units.map((id) => game.might(id))).toEqual([5, 5, 4]);
  });
  it("arriving at Back-Alley Bar does not trigger its departure ability", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-219-298" }] } }, [
      bar,
      fields[1],
    ]);
    const unit = game.id("p1", "ogn-219-298");
    game.playerOne.move([unit], "battlefield:0");
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.triggers).toHaveLength(0);
    expect(game.might(unit)).toBe(4);
  });
  it("Flash creates departure triggers but a corrective recall does not", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogs-011-024", "ogs-020-024", "ogn-229-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:0" },
          ],
        },
      },
      [bar, fields[1]],
    );
    const flashed = game.id("p1", "ogn-219-298"),
      recalled = game.id("p1", "ogn-049-298");
    play(game, "ogs-011-024", [[flashed]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.might(flashed)).toBe(5);
    play(game, "ogs-020-024", [[recalled]]);
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-229-298", [[recalled]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(recalled).location).toBe("p1:base");
    expect(game.might(recalled)).toBe(5);
    expect(game.state.events.filter((e) => e.type === "moved").map((e) => e.card)).toEqual([
      flashed,
    ]);
  });
  it("Back-Alley Bar loses its reference when the departing unit returns to hand in response", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      [bar, fields[1]],
    );
    const unit = game.id("p1", "ogn-219-298");
    game.playerOne.move([unit], "p1:base");
    if (game.state.priority !== "p1") game.pass();
    play(game, "ogn-104-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(unit).zone).toBe("hand");
    expect(game.card(unit).modifiers).toEqual([]);
  });
  function following(ready = false, location: "p1:base" | "battlefield:0" = "p1:base") {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogs-011-024", "ogn-104-298"],
          board: [
            ...runeBoard(12),
            { cardId: pursuerId, ready, location },
            { cardId: "ogn-205-298", location },
          ],
        },
      },
      fields,
    );
    return { game, pursuer: game.id("p1", pursuerId), mover: game.id("p1", "ogn-205-298") };
  }
  it.each([false, true])(
    "Stealthy Pursuer follows without changing its readiness (ready: %s)",
    (ready) => {
      const { game, pursuer, mover } = following(ready);
      game.playerOne.move([mover], "battlefield:0");
      expect(game.state.prompt).toMatchObject({
        type: "targets",
        trigger: {
          source: { id: pursuer },
          movement: { origin: "p1:base", destination: "battlefield:0" },
        },
      });
      const action = { type: "chooseTargets" as const, targets: [] };
      expect([...suggestedActions(game.state, "p1")]).toContainEqual(
        expect.objectContaining(action),
      );
      const saved = JSON.parse(JSON.stringify(game.state));
      const result = applyAction(saved, "p1", action);
      game.act("p1", action);
      expect(result.state).toEqual(game.state);
      game.settle({ triggerOrder: "listed" });
      expect(game.card(pursuer)).toMatchObject({
        location: "battlefield:0",
        ready,
        movesThisTurn: 1,
      });
      expect(game.card(mover).ready).toBe(false);
    },
  );
  it("Stealthy Pursuer may decline, and needs no Ganking to follow between battlefields", () => {
    const { game, pursuer, mover } = following(false, "battlefield:0");
    game.playerOne.move([mover], "battlefield:1");
    game.playerOne.chooseTargets([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(pursuer).location).toBe("battlefield:1");
    while (game.state.showdown) game.pass();
    play(game, "ogs-011-024", [[mover]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: pursuer } },
    });
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(pursuer).location).toBe("battlefield:1");
  });
  it("following remembers the original destination if the first mover moves again in response", () => {
    const { game, pursuer, mover } = following();
    game.playerOne.move([mover], "battlefield:0");
    game.playerOne.chooseTargets([]);
    if (game.state.priority !== "p1") game.pass();
    play(game, "ogs-011-024", [[mover]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(mover).location).toBe("p1:base");
    expect(game.card(pursuer).location).toBe("battlefield:0");
  });
  it("a Pursuer returned in response cannot move its new hand incarnation", () => {
    const { game, pursuer, mover } = following();
    game.playerOne.move([mover], "battlefield:0");
    game.playerOne.chooseTargets([]);
    if (game.state.priority !== "p1") game.pass();
    play(game, "ogn-104-298", [[pursuer]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(pursuer).zone).toBe("hand");
    expect(game.state.events.filter((e) => e.type === "moved" && e.card === pursuer)).toHaveLength(
      0,
    );
  });
  it.each(["standard", "Flash"])(
    "a Pursuer included in a %s group does not follow itself or another member",
    (method) => {
      const { game, pursuer, mover } = following(true, "battlefield:0");
      if (method === "standard") game.playerOne.move([mover, pursuer], "p1:base");
      else {
        play(game, "ogs-011-024", [[mover, pursuer]]);
        game.settle({ triggerOrder: "listed" });
      }
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.triggers).toHaveLength(0);
      expect(game.state.chain).toHaveLength(0);
      expect(game.card(pursuer)).toMatchObject({ location: "p1:base", movesThisTurn: 1 });
    },
  );
  it("two friendly movers trigger Pursuer twice, with each decision finalized separately", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: pursuerId, ready: false },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    const pursuer = game.id("p1", pursuerId);
    game.playerOne.move(game.ids("p1", "ogn-219-298", "board"), "battlefield:0");
    expect(game.state.triggers).toHaveLength(2);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseTargets([]);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(pursuer).location).toBe("battlefield:0");
    expect(game.state.events.filter((e) => e.type === "moved" && e.card === pursuer)).toHaveLength(
      1,
    );
  });
  it("Pursuer ignores enemy movement from its location", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: pursuerId, location: "battlefield:0" }] },
        p2: { hand: ["ogs-011-024"], board: [...runeBoard(12), { cardId: "ogn-049-298" }] },
      },
      fields,
    );
    const pursuer = game.id("p1", pursuerId),
      enemy = game.id("p2", "ogn-049-298");
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.move([enemy], "battlefield:0");
    expect(game.state.showdown?.combat).toBe(true);
    play(game, "ogs-011-024", [[enemy]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(pursuer).location).toBe("battlefield:0");
    expect(game.card(enemy).location).toBe("p2:base");
    expect(game.state.chain).toHaveLength(0);
  });
  it("blocked movements and returns to hand produce no following trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298"],
          board: [
            ...runeBoard(12),
            { cardId: pursuerId, location: "battlefield:0" },
            { cardId: "ogn-049-298", location: "battlefield:0" },
          ],
        },
      },
      ["ogn-295-298", fields[1]],
    );
    const mover = game.id("p1", "ogn-049-298");
    const before = game.state;
    game.playerOne.expectFailure({ type: "move", cards: [mover], destination: "p1:base" });
    expect(game.state).toEqual(before);
    play(game, "ogn-104-298", [[mover]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(mover).zone).toBe("hand");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.filter((event) => event.type === "moved")).toEqual([]);
  });
});
