import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const dash = "ven-148-166",
  unit = "ogn-219-298",
  enemy = "ogn-044-298",
  rune = "ogn-214-298",
  flash = "ogs-011-024";
function setup(count: number, flow = false) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: flow ? [flash] : [dash, flash],
        trash: flow ? [dash] : [],
        board: [
          ...Array.from({ length: count }, () => ({
            cardId: unit,
            location: "battlefield:0" as const,
          })),
          ...Array.from({ length: 10 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: enemy }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function start(g: RiftboundTestEngine, flow = false) {
  g.playerOne.energy(flow ? 5 : 2);
  g.playerOne.power(rune, flow ? 2 : 1);
  const action = {
    type: "play" as const,
    card: g.id("p1", dash, flow ? "trash" : "hand"),
    targets: [[g.id("p2", enemy, "board")], ["battlefield:0"]],
  };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
}
describe("Shadow Dash", () => {
  it.each([1, 2, 3])(
    "moves an enemy and gives the bonus only with exactly two allies (%s)",
    (count) => {
      const g = setup(count);
      start(g);
      g.settle();
      expect(g.card(g.id("p2", enemy, "board")).location).toBe("battlefield:0");
      for (const id of g.ids("p1", unit, "board")) expect(g.might(id)).toBe(count === 2 ? 5 : 4);
      expect(g.might(g.id("p2", enemy, "board"))).toBe(2);
    },
  );
  it("rejects empty destinations and friendly movers", () => {
    const g = setup(2);
    g.playerOne.energy(2);
    g.playerOne.power(rune);
    for (const targets of [
      [[g.id("p2", enemy, "board")], ["battlefield:1"]],
      [[g.id("p1", unit, "board")], ["battlefield:0"]],
    ]) {
      const before = g.state;
      g.playerOne.expectFailure({ type: "play", card: g.id("p1", dash, "hand"), targets });
      expect(g.state).toEqual(before);
    }
  });
  it("counts allies at resolution after a responding Flash", () => {
    const g = setup(2),
      ids = g.ids("p1", unit, "board");
    start(g);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", flash, "hand"), { targets: [[ids[0]]] });
    g.settle();
    expect(g.card(ids[0]).location).toBe("p1:base");
    expect(g.card(g.id("p2", enemy, "board")).location).toBe("battlefield:0");
    for (const id of ids) expect(g.might(id)).toBe(4);
  });
  it("pays five Energy and two universal Power for Flow and banishes afterward", () => {
    const g = setup(2, true),
      spell = g.id("p1", dash, "trash");
    start(g, true);
    g.settle();
    expect(g.card(spell).zone).toBe("banished");
    expect(g.playerOne.state.energy).toBe(0);
    for (const id of g.ids("p1", unit, "board")) expect(g.might(id)).toBe(5);
    for (let i = 0; i < 60 && (g.state.showdown || g.state.chain.length); i++) {
      const p = g.state.prompt;
      if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
      else if (p) throw new Error(p.type);
      else g.pass();
    }
    g.playerOne.endTurn();
    g.settle();
    for (const id of g.ids("p1", unit, "board")) expect(g.might(id)).toBe(4);
  });
});
