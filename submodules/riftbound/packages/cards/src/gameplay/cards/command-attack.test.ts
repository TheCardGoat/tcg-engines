import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
  definition,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId, Location } from "../../../../engine/src/index.ts";
const command = "rad-033-167",
  banner = "rad-002-167",
  gear = "rad-150-167",
  unit = "ogn-219-298",
  spell = "ogn-083-298";
const runes = testRunes;
const resources = () => runeBoard(10);
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine, id = command, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(runes[c.domains[0] ?? "fury"], c.power);
}
describe("Command: Attack movement", () => {
  it.each([false, true])(
    "moves exhausted or ready Deploy gear without contesting an enemy battlefield: ready %s",
    (ready) => {
      const g = setup(
        { hand: [command], board: [{ cardId: banner, location: "battlefield:0", ready }] },
        { board: [{ cardId: unit, location: "battlefield:1" }] },
      );
      const source = g.id("p1", banner, "board"),
        card = g.id("p1", command, "hand");
      fund(g);
      const action = {
        type: "play" as const,
        card,
        modes: [0],
        targets: [[source]],
        destinations: ["battlefield:1" as const],
      };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.card(source).location).toBe("battlefield:0");
      expect(g.card(card).zone).toBe("chain");
      g.settle({ triggerOrder: "listed" });
      expect(g.card(source)).toMatchObject({
        location: "battlefield:1",
        ready,
        controller: "p1",
      });
      expect(g.state.battlefields[1]).toMatchObject({ controller: "p2", contested: undefined });
      expect(g.state.showdown).toBeUndefined();
      expect(g.card(card).zone).toBe("trash");
      expect(g.playerOne.state.points).toBe(0);
    },
  );
  it.each(["battlefield:0", "battlefield:1"] as const)(
    "can move Deploy gear from base to %s without granting control",
    (destination) => {
      const g = setup({ hand: [command], board: [{ cardId: banner }] });
      const source = g.id("p1", banner, "board");
      fund(g);
      g.playerOne.play(g.id("p1", command, "hand"), {
        modes: [0],
        targets: [[source]],
        destinations: [destination],
      });
      g.settle({ triggerOrder: "listed" });
      expect(g.card(source).location).toBe(destination);
      expect(g.state.battlefields.find((f) => f.id === destination)?.controller).toBeUndefined();
      expect(g.state.showdown).toBeUndefined();
    },
  );
  it("rejects non-Deploy gear, units, enemies, same-location and base destinations without spending costs", () => {
    const g = setup(
      {
        hand: [command],
        board: [{ cardId: banner, location: "battlefield:0" }, { cardId: gear }, { cardId: unit }],
      },
      { board: [{ cardId: banner, location: "battlefield:0" }] },
    );
    fund(g);
    const card = g.id("p1", command, "hand"),
      source = g.id("p1", banner, "board"),
      before = g.state;
    for (const target of [
      g.id("p1", gear, "board"),
      g.id("p1", unit, "board"),
      g.id("p2", banner, "board"),
    ])
      g.playerOne.expectFailure({
        type: "play",
        card,
        modes: [0],
        targets: [[target]],
        destinations: ["battlefield:1"],
      });
    for (const destination of ["p1:base", "p2:base", "battlefield:0"] as Location[])
      g.playerOne.expectFailure({
        type: "play",
        card,
        modes: [0],
        targets: [[source]],
        destinations: [destination],
      });
    g.playerOne.expectFailure({ type: "play", card, modes: [0], targets: [[source]] });
    expect(g.state).toEqual(before);
  });
  it("requires exactly one mode and still offers inspection when there is no legal movement target", () => {
    const g = setup({ hand: [command] });
    fund(g);
    const card = g.id("p1", command, "hand"),
      before = g.state;
    for (const modes of [[], [0, 1], [2]]) g.playerOne.expectFailure({ type: "play", card, modes });
    expect(g.state).toEqual(before);
    const actions = [...suggestedActions(g.state, "p1")].filter(
      (a) => a.type === "play" && a.card === card,
    );
    expect(actions.some((a) => a.type === "play" && a.modes?.[0] === 0)).toBe(false);
    expect(actions).toContainEqual(expect.objectContaining({ modes: [1] }));
  });
  it("still contests the destination when the moving Deploy gear is also a unit", () => {
    const g = setup(
      {
        legend: "rad-145-167",
        hand: [command],
        board: [
          { cardId: banner, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const source = g.id("p1", banner, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt?.type).toBe("targets");
    g.playerOne.energy(1);
    g.playerOne.chooseTargets([[source]]);
    g.settle({ triggerOrder: "listed" });
    expect(definition(g.card(source)).kind).toBe("unit");
    fund(g);
    g.playerOne.play(g.id("p1", command, "hand"), {
      modes: [0],
      targets: [[source]],
      destinations: ["battlefield:1"],
    });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.showdown).toMatchObject({
      location: "battlefield:1",
      attacker: "p1",
      defender: "p2",
      combat: true,
    });
  });
});
describe("Command: Attack inspection", () => {
  it.each([0, 3, "decline"] as const)(
    "privately inspects five, revealing only the chosen gear: %s",
    (selection) => {
      const g = setup({ hand: [command], deck: [gear, command, unit, banner, unit, gear, spell] });
      const top = g.playerOne.state.deck.slice(0, 5),
        untouched = g.playerOne.state.deck.slice(5);
      fund(g);
      g.playerOne.play(g.id("p1", command, "hand"), { modes: [1] });
      g.settle({ triggerOrder: "listed" });
      expect(g.state.prompt).toMatchObject({
        type: "inspectDeck",
        cards: top,
        options: [top[0], top[3]],
        optional: true,
        max: 1,
      });
      expect(projectGame(g.state, "p1").choiceCards).toHaveLength(5);
      expect(projectGame(g.state, "p2").choiceCards).toBeUndefined();
      const before = g.state;
      for (const id of [top[1], top[2], untouched[0]])
        g.playerOne.expectFailure({ type: "chooseCards", cards: [id] });
      g.playerOne.expectFailure({ type: "chooseCards", cards: [top[0], top[3]] });
      expect(g.state).toEqual(before);
      const picked = selection === "decline" ? [] : [top[selection]],
        action = { type: "chooseCards" as const, cards: picked };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.hand).toEqual(picked);
      expect(g.playerOne.state.deck.slice(0, 2)).toEqual(untouched);
      expect(new Set(g.playerOne.state.deck.slice(2))).toEqual(
        new Set(top.filter((id) => !picked.includes(id))),
      );
      for (const id of top)
        expect(g.state.events.some((e) => e.type === "revealed" && e.card === id)).toBe(
          picked.includes(id),
        );
    },
  );
  it("recycles all inspected cards when no gear is available", () => {
    const g = setup({ hand: [command], deck: [unit, command, spell, unit, spell, gear] });
    const top = g.playerOne.state.deck.slice(0, 5),
      sixth = g.playerOne.state.deck[5];
    fund(g);
    g.playerOne.play(g.id("p1", command, "hand"), { modes: [1] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toBeUndefined();
    expect(g.playerOne.state.hand).toHaveLength(0);
    expect(g.playerOne.state.deck[0]).toBe(sixth);
    expect(new Set(g.playerOne.state.deck.slice(1))).toEqual(new Set(top));
  });
  it.each(["empty", "short"] as const)("handles an %s deck without burning out", (size) => {
    const g = setup({ hand: [command], deck: size === "empty" ? [] : [gear, unit] });
    const initial = g.playerOne.state.deck.slice();
    fund(g);
    g.playerOne.play(g.id("p1", command, "hand"), { modes: [1] });
    g.settle({ triggerOrder: "listed" });
    if (size === "short") {
      expect(g.state.prompt).toMatchObject({ type: "inspectDeck", cards: initial });
      g.playerOne.chooseCards([initial[0]]);
      g.settle({ triggerOrder: "listed" });
      expect(g.playerOne.state.hand).toEqual([initial[0]]);
      expect(g.playerOne.state.deck).toEqual([initial[1]]);
    }
    expect(g.playerTwo.state.points).toBe(0);
  });
});
