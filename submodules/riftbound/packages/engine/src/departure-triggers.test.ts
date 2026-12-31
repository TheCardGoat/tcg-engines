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

describe("departure triggers", () => {
  function discardChompers() {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-002-298", "ogn-006-298"], board: runeBoard(12) } },
      fields,
    );
    const chompers = game.id("p1", "ogn-006-298", "hand");
    fund(game, "ogn-002-298");
    game.playerOne.play(game.id("p1", "ogn-002-298", "hand"), { costs: [[chompers]] });
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    expect(game.card(chompers).zone).toBe("trash");
    return { game, chompers };
  }
  it("Flame Chompers pays at trigger finalization, then plays its discarded incarnation", () => {
    const { game, chompers } = discardChompers();
    game.playerOne.power(runeIds.fury, 1);
    game.playerOne.chooseTargets([]);
    expect(game.playerOne.state.power.fury).toBe(0);
    expect(game.card(chompers).zone).toBe("trash");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "finalizePlay",
      pending: { card: chompers, ignoreCost: "base" },
    });
    game.playerOne.play(chompers);
    expect(game.card(chompers)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.playerOne.state.played).toBe(2);
  });
  it("allows declining the discard trigger and rejects wrong-domain payment atomically", () => {
    const { game, chompers } = discardChompers();
    game.playerOne.power(runeIds.calm, 1);
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
    expect(game.state).toEqual(before);
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.card(chompers).zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
  });
  it("fires when discarded during a resolving effect, after that effect finishes", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-003-298", "ogn-006-298"], board: runeBoard(12) } },
      fields,
    );
    const chompers = game.id("p1", "ogn-006-298", "hand");
    play(game, "ogn-003-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
    game.playerOne.chooseCards([chompers]);
    expect(game.state.resolution).toBeUndefined();
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: chompers } },
    });
  });
  it("does not treat a death as discarding Flame Chompers", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-229-298"], board: [...runeBoard(12), { cardId: "ogn-006-298" }] } },
      fields,
    );
    play(game, "ogn-229-298", [[game.id("p1", "ogn-006-298")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("preserves a paid Chompers trigger through serialization", () => {
    const { game } = discardChompers();
    game.playerOne.power(runeIds.fury, 1);
    const action = { type: "chooseTargets" as const, targets: [] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const saved = JSON.parse(JSON.stringify(game.state));
    const result = applyAction(saved, "p1", action);
    game.act("p1", action);
    expect(result.state).toEqual(game.state);
  });
  function killEkko(owner: PlayerId = "p1", karthus = false) {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-110-298", owner },
            { cardId: "ogn-098-298", ready: false },
            ...(karthus ? [{ cardId: "ogn-236-298" }] : []),
          ],
        },
        p2: { board: [{ cardId: runeIds.fury, ready: false }] },
      },
      fields,
    );
    const ekko = game.id("p1", "ogn-110-298");
    play(game, "ogn-229-298", [[ekko]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "targets", trigger: { source: { id: ekko } } });
    return { game, ekko };
  }
  it.each(["p1", "p2"] as const)(
    "Ekko recycles its own trash entry before readying its controller's runes (owner %s)",
    (owner) => {
      const { game, ekko } = killEkko(owner);
      const exhausted = Object.values(game.state.cards)
        .filter(
          (c) =>
            c.controller === "p1" &&
            c.zone === "board" &&
            getGameplayCard(c.cardId).kind === "rune" &&
            !c.ready,
        )
        .map((c) => c.id);
      expect(exhausted.length).toBeGreaterThan(0);
      game.playerOne.chooseTargets([], { costs: [[ekko]] });
      expect(game.card(ekko)).toMatchObject({ zone: "deck", owner });
      expect(game.asPlayer(owner).state.deck).toContain(ekko);
      expect(exhausted.every((id) => !game.card(id).ready)).toBe(true);
      game.settle({ triggerOrder: "listed" });
      expect(exhausted.every((id) => game.card(id).ready)).toBe(true);
      expect(game.card(game.id("p1", "ogn-098-298")).ready).toBe(false);
      expect(game.card(game.id("p2", runeIds.fury)).ready).toBe(false);
    },
  );
  it("Ekko may decline, but cannot substitute another card for its recycle cost", () => {
    const { game, ekko } = killEkko();
    const before = game.state;
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [],
      costs: [[game.id("p1", "ogn-229-298", "trash")]],
    });
    expect(game.state).toEqual(before);
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.card(ekko).zone).toBe("trash");
  });
  it("Ekko enters ready when Accelerate is paid", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-110-298"], board: runeBoard(12) } },
      fields,
    );
    const cost = getGameplayCard("ogn-110-298").cost;
    game.playerOne.energy(cost.energy + 1);
    game.playerOne.power(runeIds.mind, cost.power + 1);
    game.playerOne.play(game.id("p1", "ogn-110-298", "hand"), { accelerate: true });
    expect(game.card(game.id("p1", "ogn-110-298")).ready).toBe(true);
  });
  it("replaced deaths create neither Ekko nor Karthus Deathknell triggers", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298", "ogs-020-024"],
          board: [...runeBoard(12), { cardId: "ogn-110-298" }, { cardId: "ogn-236-298" }],
        },
      },
      fields,
    );
    const ekko = game.id("p1", "ogn-110-298");
    play(game, "ogn-229-298", [[ekko]]);
    play(game, "ogs-020-024", [[ekko]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(ekko)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.events.some((e) => e.type === "killed" && e.card === ekko)).toBe(false);
  });
  it.each([0, 1, 2])("Karthus adds one separate Deathknell per friendly copy (%s)", (copies) => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-096-298" },
            ...Array.from({ length: copies }, () => ({ cardId: "ogn-236-298" })),
          ],
        },
        p2: { board: [{ cardId: "ogn-236-298" }] },
      },
      fields,
    );
    play(game, "ogn-229-298", [[game.id("p1", "ogn-096-298")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1 + copies);
    expect(game.playerTwo.state.hand).toHaveLength(0);
  });
  it("Karthus applies to a simultaneous Deathknell even when Karthus also dies", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogs-002-024"], board: runeBoard(12) },
        p2: {
          board: [
            { cardId: "ogn-236-298", location: "battlefield:0" },
            { cardId: "ogn-096-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    play(game, "ogs-002-024", [["battlefield:0"]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", "ogn-236-298")).zone).toBe("trash");
    expect(game.card(game.id("p2", "ogn-096-298")).zone).toBe("trash");
    expect(game.playerTwo.state.hand).toHaveLength(2);
  });
  it("does not multiply Scrapheap's non-Deathknell death ability", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-022-298"],
          board: [...runeBoard(12), { cardId: "ogn-182-298" }, { cardId: "ogn-236-298" }],
        },
      },
      fields,
    );
    play(game, "ogn-022-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
  it("each of Karthus's Ekko triggers requires its own payment, so only one can recycle that incarnation", () => {
    const { game, ekko } = killEkko("p1", true);
    game.playerOne.chooseTargets([], { costs: [[ekko]] });
    expect(game.state.prompt).toMatchObject({ type: "targets", trigger: { source: { id: ekko } } });
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], costs: [[ekko]] });
    expect(game.state).toEqual(before);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.deck.filter((id) => id === ekko)).toHaveLength(1);
  });
});
