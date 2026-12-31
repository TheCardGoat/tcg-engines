import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might, keyword } from "./index.ts";
const clone = "token:shadow-clone",
  zed = "ven-023-166",
  deathMark = "ven-144-166",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  fury = "ogn-007-298",
  order = "ogn-214-298";

describe("Shadow Clone creators", () => {
  it.each([false, true])("Zed creates a Clone only when its discard was paid: %s", (paid) => {
    const g = new RiftboundTestEngine({
      p1: { hand: [zed, unit], board: Array.from({ length: 6 }, () => ({ cardId: fury })) },
    });
    g.playerOne.energy(4);
    g.playerOne.power(fury);
    const discard = g.id("p1", unit, "hand"),
      action = {
        type: "play" as const,
        card: g.id("p1", zed, "hand"),
        costs: [paid ? [discard] : []],
      };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.ids("p1", clone, "board")).toHaveLength(paid ? 1 : 0);
    expect(g.card(discard).zone).toBe(paid ? "trash" : "hand");
    if (paid) {
      const token = g.card(g.id("p1", clone, "board"));
      expect(token).toMatchObject({ ready: false, location: "p1:base" });
      expect(might(g.state, token)).toBe(0);
    }
  });
  it("Death Mark burns three before creating a Clone and supports universal-Power Flow", () => {
    const g = new RiftboundTestEngine({
      p1: {
        deck: Array(8).fill(unit),
        hand: [deathMark],
        board: [
          ...Array.from({ length: 5 }, () => ({ cardId: fury })),
          ...Array.from({ length: 3 }, () => ({ cardId: order })),
        ],
      },
    });
    const spell = g.id("p1", deathMark, "hand"),
      top = g.playerOne.state.deck.slice(0, 3);
    g.playerOne.energy(2);
    g.playerOne.power(fury);
    g.playerOne.play(spell);
    g.settle();
    expect(top.every((id) => g.card(id).zone === "trash")).toBe(true);
    expect(g.ids("p1", clone, "board")).toHaveLength(1);
    g.playerOne.energy(1);
    g.playerOne.power(order, 2);
    g.playerOne.play(spell);
    g.settle();
    expect(g.card(spell).zone).toBe("banished");
    expect(g.ids("p1", unit, "trash")).toHaveLength(6);
    expect(g.ids("p1", clone, "board")).toHaveLength(2);
  });
});
function attack() {
  const g = new RiftboundTestEngine(
    {
      p1: { trash: [unit, gear], board: [{ cardId: clone }, { cardId: "ogn-088-298" }] },
      p2: { trash: [unit], board: [{ cardId: "ogn-044-298", location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  g.playerOne.move(
    [g.id("p1", clone, "board"), g.id("p1", "ogn-088-298", "board")],
    "battlefield:0",
  );
  g.settle();
  return g;
}
describe("Shadow Clone attack", () => {
  it("banishes only a friendly trash unit as payment before gaining Assault 4", () => {
    const g = attack(),
      id = g.id("p1", clone, "board"),
      payment = g.id("p1", unit, "trash");
    expect(g.state.prompt?.type).toBe("targets");
    for (const bad of [g.id("p2", unit, "trash"), g.id("p1", gear, "trash"), id]) {
      const before = g.state;
      g.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [],
        costs: [[bad]],
        payCost: true,
      });
      expect(g.state).toEqual(before);
    }
    const action = {
      type: "chooseTargets" as const,
      targets: [],
      costs: [[payment]],
      payCost: true,
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(payment).zone).toBe("banished");
    expect(keyword(g.state, g.card(id), "assault")).toBe(0);
    g.settle();
    expect(keyword(g.state, g.card(id), "assault")).toBe(4);
    expect(g.might(id)).toBe(4);
    for (let i = 0; i < 60 && (g.state.showdown || g.state.chain.length); i++) {
      const p = g.state.prompt;
      if (p?.type === "damage")
        g.asPlayer(p.player).assignDamage(
          [...p.targets].sort((a, b) => Number(a === id) - Number(b === id)),
        );
      else if (p) throw new Error(p.type);
      else g.pass();
    }
    expect(g.might(id)).toBe(0);
    expect(keyword(g.state, g.card(id), "assault")).toBe(4);
    g.playerOne.endTurn();
    g.settle();
    expect(keyword(g.state, g.card(id), "assault")).toBe(0);
  });
  it("can decline without banishing or gaining Assault", () => {
    const g = attack();
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle();
    expect(g.ids("p1", unit, "trash")).toHaveLength(1);
    expect(keyword(g.state, g.card(g.id("p1", clone, "board")), "assault")).toBe(0);
  });
});
