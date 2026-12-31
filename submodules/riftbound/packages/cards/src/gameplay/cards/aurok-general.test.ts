import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
const general = "ven-130-166",
  poro = "ven-007-166",
  unit = "ogn-219-298",
  order = "ogn-214-298",
  calm = "ogn-042-298",
  sanction = "ven-035-166",
  retreat = "ogn-104-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        hand: p1.hand ?? [unit],
        board: [
          ...Array.from({ length: 12 }, () => ({ cardId: order })),
          ...Array.from({ length: 4 }, () => ({ cardId: calm })),
          ...(p1.board ?? [{ cardId: general }, { cardId: poro }]),
        ],
      },
      p2,
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empower(g: RiftboundTestEngine, id = g.id("p1", general, "board")) {
  g.playerOne.energy(3);
  g.playerOne.power(order);
  g.playerOne.activate(id, 0);
  g.settle({ triggerOrder: "listed" });
}
function empowerPoro(g: RiftboundTestEngine) {
  g.playerOne.activate(g.id("p1", poro, "board"), 0, { costs: [[g.id("p1", unit, "hand")]] });
  g.settle({ triggerOrder: "listed" });
}
function powerOf(g: RiftboundTestEngine, id: string) {
  return g.might(id);
}
function castSanction(g: RiftboundTestEngine, id: string, mode: number) {
  g.playerOne.energy(3);
  g.playerOne.power(calm);
  g.playerOne.play(g.id("p1", sanction, "hand"), { modes: [mode], targets: [[id]] });
  g.settle({ triggerOrder: "listed" });
}
describe("Aurok General", () => {
  it("requires both source and recipient to be Empowered", () => {
    const g = setup(),
      a = g.id("p1", general, "board"),
      p = g.id("p1", poro, "board");
    empowerPoro(g);
    expect(powerOf(g, p)).toBe(3);
    expect(powerOf(g, a)).toBe(5);
    empower(g);
    expect(powerOf(g, p)).toBe(5);
    expect(powerOf(g, a)).toBe(7);
  });
  it("does not enhance an unempowered ally", () => {
    const g = setup();
    empower(g);
    expect(powerOf(g, g.id("p1", poro, "board"))).toBe(2);
  });
  it("enhances Empowered allies at another battlefield", () => {
    const g = setup({ board: [{ cardId: general }, { cardId: poro, location: "battlefield:1" }] });
    empowerPoro(g);
    empower(g);
    expect(powerOf(g, g.id("p1", poro, "board"))).toBe(5);
  });
  it("combines independent Empowered generals", () => {
    const g = setup({ board: [{ cardId: general }, { cardId: general }] });
    const ids = g.ids("p1", general, "board");
    empower(g, ids[0]);
    expect(powerOf(g, ids[0])).toBe(7);
    expect(powerOf(g, ids[1])).toBe(5);
    empower(g, ids[1]);
    for (const id of ids) expect(powerOf(g, id)).toBe(9);
  });
  it("does not enhance an Empowered enemy", () => {
    const g = setup({ hand: [sanction] }, { board: [{ cardId: poro }] });
    empower(g);
    const p = g.id("p2", poro, "board");
    castSanction(g, p, 0);
    expect(g.card(p).empowered).toBe(true);
    expect(powerOf(g, p)).toBe(3);
  });
  it.each(["source", "recipient"] as const)(
    "updates immediately when %s is disempowered",
    (who) => {
      const g = setup({ hand: [unit, sanction] });
      empowerPoro(g);
      empower(g);
      const a = g.id("p1", general, "board"),
        p = g.id("p1", poro, "board");
      castSanction(g, who === "source" ? a : p, 1);
      expect(powerOf(g, p)).toBe(who === "source" ? 3 : 2);
      expect(powerOf(g, a)).toBe(who === "source" ? 5 : 7);
    },
  );
  it("removes its aura when the source returns to hand", () => {
    const g = setup({ hand: [unit, retreat] });
    empowerPoro(g);
    empower(g);
    g.playerOne.energy(1);
    const a = g.id("p1", general, "board"),
      p = g.id("p1", poro, "board"),
      action = { type: "play" as const, card: g.id("p1", retreat, "hand"), targets: [[a]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(a).zone).toBe("hand");
    expect(powerOf(g, p)).toBe(3);
  });
});
