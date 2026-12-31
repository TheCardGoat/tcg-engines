import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const anvil = "rad-012-167",
  akali = "rad-015-167",
  unit = "ogn-219-298",
  ride = "ogn-173-298",
  retreat = "ogn-104-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 16 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  g.asPlayer(player).energy(cost.energy);
  if (cost.power) g.asPlayer(player).power(runes[cost.domains[0] ?? "fury"], cost.power);
}
function cast(
  g: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  destinations: ("battlefield:0" | "battlefield:1" | "p1:base")[] = [],
  player: PlayerId = "p1",
) {
  const card = g.id(player, id, "hand");
  fund(g, id, player);
  g.asPlayer(player).play(card, { targets, destinations });
  g.settle({ triggerOrder: "listed" });
  return card;
}
function end(g: RiftboundTestEngine) {
  g.asPlayer(g.state.turnPlayer).endTurn();
  g.settle({ triggerOrder: "listed" });
}
describe("Runeblade Anvil and Akali, Brash", () => {
  it("Anvil banishes on play and grants an ordinary paid play from banishment", () => {
    const g = setup({ hand: [anvil], deck: [unit, ride, unit] }),
      top = g.id("p1", unit, "deck");
    cast(g, anvil);
    expect(getGameplayCard(anvil).domains).toEqual(["fury"]);
    expect(g.state.cards[top]).toMatchObject({
      zone: "banished",
      banishedPlayPermission: { player: "p1" },
    });
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card: top });
    expect(g.state).toEqual(before);
    fund(g, unit);
    const action = { type: "play" as const, card: top };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(top)).toMatchObject({ zone: "board", ready: false });
    expect(g.card(top).playedFrom).toBe("banished");
    expect(g.card(top).banishedPlayPermission).toBeUndefined();
  });
  it("has a printed Fury activation cost and banishes again when killed", () => {
    const g = setup({ board: [{ cardId: anvil }], deck: [unit, ride, unit] }),
      source = g.id("p1", anvil, "board"),
      top = g.id("p1", unit, "deck");
    g.playerOne.energy(2);
    g.playerOne.power(runes.chaos, 1);
    const before = g.state;
    g.playerOne.expectFailure({ type: "activate", card: source, ability: 0 });
    expect(g.state).toEqual(before);
    g.playerOne.power(runes.fury, 1);
    g.playerOne.activate(source, 0);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source).zone).toBe("trash");
    expect(g.card(top)).toMatchObject({
      zone: "banished",
      banishedPlayPermission: { player: "p1" },
    });
  });
  it("also triggers when returned to hand rather than killed", () => {
    const bounce = "sfd-147-221";
    // Recall all units and gear to hand using the printed spell, without internal state edits.
    const g = setup({ hand: [bounce], board: [{ cardId: anvil }], deck: [unit, ride, unit] });
    cast(g, bounce);
    expect(g.ids("p1", anvil, "hand")).toHaveLength(1);
    expect(g.card(g.id("p1", unit, "banished")).banishedPlayPermission).toEqual({
      player: "p1",
    });
  });
  it("own-turn permission expires before Ending triggers resolve", () => {
    const g = setup({
        hand: [anvil],
        deck: [unit, ride, unit],
        board: [{ cardId: "ogn-073-298", location: "battlefield:0" }],
      }),
      top = g.id("p1", unit, "deck");
    cast(g, anvil);
    end(g);
    expect(g.state.phase).toBe("end");
    expect(g.card(top).banishedPlayPermission).toBeUndefined();
    fund(g, unit);
    g.playerOne.expectFailure({ type: "play", card: top });
  });
  it("opponent-turn permission survives that turn and expires at the controller's next Ending", () => {
    const g = setup(
      { deck: [unit, unit, unit, unit, unit], board: [{ cardId: anvil }] },
      { hand: ["ogn-022-298"], board: [{ cardId: unit }] },
    );
    end(g);
    cast(g, "ogn-022-298", [], [], "p2");
    const top = g.id("p1", unit, "banished");
    expect(g.card(top).banishedPlayPermission).toEqual({ player: "p1" });
    end(g);
    expect(g.state.turnPlayer).toBe("p1");
    expect(g.card(top).banishedPlayPermission).toEqual({ player: "p1" });
    end(g);
    expect(g.card(top).banishedPlayPermission).toBeUndefined();
  });
  it("permission does not override spell timing, target legality, or the other player's access", () => {
    const g = setup({ hand: [anvil], deck: [ride, unit, unit] }),
      top = g.id("p1", ride, "deck");
    cast(g, anvil);
    fund(g, ride);
    g.playerOne.expectFailure({
      type: "play",
      card: top,
      targets: [[]],
      destinations: ["battlefield:0"],
    });
    g.playerTwo.expectFailure({ type: "play", card: top });
    expect(g.card(top).zone).toBe("banished");
  });
  it("permissions granted during Ending persist until the next Ending begins", () => {
    const rake = "sfd-032-221",
      g = setup({
        board: [{ cardId: anvil }, { cardId: "ogn-160-298" }],
        deck: [rake, unit, ride, unit, unit, unit],
      }),
      source = g.id("p1", anvil, "board"),
      top = g.id("p1", unit, "deck");
    end(g);
    const inspection = g.state.prompt;
    if (inspection?.type !== "finalizePlay") throw new Error("Expected end play");
    const chosen = inspection.pending.card;
    expect(g.state.prompt?.type).toBe("finalizePlay");
    g.playerOne.play(chosen);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([[source]], { payCost: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.turnPlayer).toBe("p2");
    expect(g.card(top)).toMatchObject({
      zone: "banished",
      banishedPlayPermission: { player: "p1" },
    });
    end(g);
    expect(g.state.turnPlayer).toBe("p1");
    expect(g.card(top).banishedPlayPermission).toEqual({ player: "p1" });
    g.playerOne.endTurn();
    expect(g.card(top).banishedPlayPermission).toBeUndefined();
  });
  it("Akali's Add trigger resolves immediately before reactions and survives a later return", () => {
    const g = setup({ hand: [retreat], board: [{ cardId: akali }], deck: [unit, unit, unit] }),
      source = g.id("p1", akali, "board");
    g.playerOne.move([source], "battlefield:0");
    expect(g.playerOne.state.energy).toBe(1);
    expect(g.playerOne.state.power.universal).toBe(1);
    expect(g.state.chain).toHaveLength(0);
    cast(g, retreat, [[source]]);
    expect(g.card(source).zone).toBe("hand");
    expect(g.playerOne.state.power.universal).toBe(1);
    expect(g.playerOne.state.energy).toBe(1);
  });
  it("Akali's move opportunities refresh each turn", () => {
    const g = setup({
        board: [{ cardId: akali }],
        deck: [unit, unit, unit, unit, unit],
      }),
      source = g.id("p1", akali, "board");
    g.playerOne.move([source], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    g.pass();
    g.pass();
    g.settle({ triggerOrder: "listed" });
    end(g);
    end(g);
    expect(g.card(source).movesThisTurn).toBe(0);
    // The ordinary return standard move is a real move; the printed trigger supplies resources again.
    g.playerOne.move([source], "p1:base");
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source).movesThisTurn).toBe(1);
    expect(g.playerOne.state.energy).toBe(1);
    expect(g.playerOne.state.power.universal).toBe(1);
    expect(g.ids("p1", unit, "banished")).toHaveLength(0);
  });
  it("plays a banished Reaction and clears its permission when it leaves banishment", () => {
    const g = setup({ hand: [anvil], deck: [retreat, unit, unit], board: [{ cardId: unit }] });
    cast(g, anvil);
    const spell = g.id("p1", retreat, "banished"),
      target = g.id("p1", unit, "board");
    fund(g, retreat);
    const action = { type: "play" as const, card: spell, targets: [[target]] };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("hand");
    expect(g.card(spell).zone).toBe("trash");
    expect(g.card(spell).banishedPlayPermission).toBeUndefined();
    g.playerOne.expectFailure(action);
  });
  it("uses the borrowed Anvil's controller and preserves permission after its departure", () => {
    const beam = "ogn-022-298",
      g = setup(
        { hand: [beam], deck: [unit, unit, unit] },
        { board: [{ cardId: anvil, owner: "p1" }], deck: [ride, unit, unit] },
      ),
      top = g.id("p2", ride, "deck");
    cast(g, beam);
    expect(g.ids("p1", anvil, "trash")).toHaveLength(1);
    expect(g.card(top)).toMatchObject({
      zone: "banished",
      banishedPlayPermission: { player: "p2" },
    });
    expect(g.ids("p1", unit, "banished")).toHaveLength(0);
    end(g);
    expect(g.card(top).banishedPlayPermission).toEqual({ player: "p2" });
    end(g);
    expect(g.card(top).banishedPlayPermission).toBeUndefined();
  });
  it("does not let a permitted ordinary unit respond to a spell", () => {
    const g = setup({
        hand: [anvil, retreat],
        deck: [unit, unit, unit],
        board: [{ cardId: unit }],
      }),
      top = g.id("p1", unit, "deck");
    cast(g, anvil);
    fund(g, unit);
    fund(g, retreat);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[g.id("p1", unit, "board")]] });
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card: top });
    expect(g.state).toEqual(before);
    expect([...suggestedActions(g.state, "p1")]).not.toContainEqual(
      expect.objectContaining({ type: "play", card: top }),
    );
    g.settle({ triggerOrder: "listed" });
    g.playerOne.play(top);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(top).zone).toBe("board");
  });
  it.each([akali, "rad-sp2-005"])(
    "%s grants resources only on first move and a paid banished card only on second move",
    (id) => {
      const g = setup({
          hand: [ride, ride],
          board: [{ cardId: id }],
          deck: [unit, unit, unit],
        }),
        source = g.id("p1", id, "board"),
        top = g.id("p1", unit, "deck");
      g.playerOne.move([source], "battlefield:0");
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.energy).toBe(1);
      expect(g.playerOne.state.power.universal).toBe(1);
      expect(g.card(top).zone).toBe("deck");
      g.pass();
      g.pass();
      g.settle({ triggerOrder: "listed" });
      cast(g, ride, [[source]], ["battlefield:1"]);
      expect(g.card(top)).toMatchObject({
        zone: "banished",
        banishedPlayPermission: { player: "p1" },
      });
      expect(g.card(source).movesThisTurn).toBe(2);
      g.pass();
      g.pass();
      g.settle({ triggerOrder: "listed" });
      cast(g, ride, [[source]], ["p1:base"]);
      expect(g.card(source).movesThisTurn).toBe(3);
      expect(g.ids("p1", unit, "banished")).toHaveLength(1);
      expect(g.state.events.filter((e) => e.type === "banished" && e.card === top)).toHaveLength(1);
    },
  );
});
