import { describe, expect, it } from "vitest";

import {
  activatedAbilities,
  applyAction,
  keyword,
  might,
  suggestedActions,
} from "../../../../engine/src/index.ts";

import { blade, unit, alt, runes, setup, settle, fund } from "../testing/exile-blade.ts";

describe("Blade of the Exile", () => {
  it("lets its equipped unit move between battlefields", () => {
    const g = setup({
      board: [
        { cardId: blade, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    const source = g.id("p1", blade, "board");
    const target = g.id("p1", unit, "board");
    const move = { type: "move" as const, cards: [target], destination: "battlefield:1" as const };
    g.playerOne.expectFailure(move);
    g.power("p1", runes.order);
    g.playerOne.activate(source, 0, { targets: [[target]] });
    settle(g);
    g.act("p1", move);
    expect(g.state.cards[target].location).toBe("battlefield:1");
  });
  it("pays universal Power, attaches after responses, and grants +3 Might and Ganking", () => {
    const g = setup(
      { board: [{ cardId: blade }, { cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    const source = g.id("p1", blade, "board"),
      target = g.id("p1", unit, "board");
    g.power("p1", runes.order);
    g.playerOne.expectFailure({
      type: "activate",
      card: source,
      ability: 0,
      targets: [[g.id("p2", unit, "board")]],
    });
    const action = { type: "activate" as const, card: source, ability: 0, targets: [[target]] };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    g.act("p1", action);
    expect(g.state.cards[source].attachedTo).toBeUndefined();
    expect(g.state.players.p1.power.order).toBe(0);
    settle(g);
    expect(g.state.cards[source].attachedTo?.id).toBe(target);
    expect(might(g.state, g.state.cards[target])).toBe(7);
    expect(keyword(g.state, g.state.cards[target], "ganking")).toBe(1);
    expect(activatedAbilities(g.state, g.state.cards[source])).toHaveLength(0);
  });
  it.each([false, true])(
    "can exhaust the receiving unit or another friendly unit; other=%s",
    (other) => {
      const g = setup({ board: [{ cardId: blade }, { cardId: unit }, { cardId: unit }] });
      const source = g.id("p1", blade, "board"),
        [target, second] = g.ids("p1", unit, "board"),
        paid = other ? second : target;
      const action = {
        type: "activate" as const,
        card: source,
        ability: alt,
        targets: [[target]],
        costs: [[paid]],
      };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.state.cards[paid].ready).toBe(false);
      expect(g.state.cards[source].attachedTo).toBeUndefined();
      settle(g);
      expect(g.state.cards[source].attachedTo?.id).toBe(target);
      expect(g.state.cards[target].ready).toBe(other);
      expect(might(g.state, g.state.cards[target])).toBe(7);
    },
  );
  it("cannot pay the exhaust alternative with an enemy, an exhausted unit, or gear", () => {
    const g = setup(
      { board: [{ cardId: blade }, { cardId: unit, ready: false }] },
      { board: [{ cardId: unit }] },
    );
    const source = g.id("p1", blade, "board"),
      target = g.id("p1", unit, "board");
    for (const paid of [target, source, g.id("p2", unit, "board")])
      g.playerOne.expectFailure({
        type: "activate",
        card: source,
        ability: alt,
        targets: [[target]],
        costs: [[paid]],
      });
    expect(g.state.cards[source].attachedTo).toBeUndefined();
  });
  it("fires a unit's exhaustion trigger before attaching", () => {
    const sera = "rad-138-167",
      g = setup({ board: [{ cardId: blade }, { cardId: sera }] });
    const source = g.id("p1", blade, "board"),
      target = g.id("p1", sera, "board");
    g.playerOne.activate(source, alt, { targets: [[target]], costs: [[target]] });
    settle(g);
    expect(g.ids("p1", "ven-t04", "board")).toHaveLength(1);
    expect(g.state.cards[source].attachedTo?.id).toBe(target);
    expect(might(g.state, g.state.cards[target])).toBe(5);
  });
  it.each([0, alt])(
    "Weaponmaster can choose either payment on attached inactive Equipment: %s",
    (choice) => {
      const master = "sfd-002-221",
        g = setup({ hand: [master], board: [{ cardId: blade }, { cardId: unit }] });
      const source = g.id("p1", blade, "board"),
        old = g.id("p1", unit, "board");
      g.power("p1", runes.order);
      g.playerOne.activate(source, 0, { targets: [[old]] });
      settle(g);
      fund(g, master);
      const receiver = g.id("p1", master, "hand");
      g.playerOne.play(receiver);
      settle(g);
      g.playerOne.chooseTargets([[source]]);
      settle(g);
      expect(g.state.prompt).toMatchObject({
        type: "equipPayment",
        options: [
          { ability: 0, cost: { power: 0 } },
          { ability: alt, cost: { power: 0 } },
        ],
      });
      const action = {
        type: "payEquip" as const,
        pay: true as const,
        ability: choice,
        ...(choice === alt ? { costs: [[old]] } : {}),
      };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.cards[source].attachedTo?.id).toBe(receiver);
      expect(g.state.cards[old].ready).toBe(choice !== alt);
      expect(might(g.state, g.state.cards[old])).toBe(4);
      expect(keyword(g.state, g.state.cards[receiver], "ganking")).toBe(1);
    },
  );
});
