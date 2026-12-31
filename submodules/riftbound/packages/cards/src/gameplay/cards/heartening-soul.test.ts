import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  activatedAbilities,
  applyAction,
} from "../../../../engine/src/index.ts";
const soul = "rad-040-167",
  legend = "ven-151-166",
  unit = "ogn-219-298",
  rune = "ogn-042-298";
function setup(copies = 1) {
  return new RiftboundTestEngine(
    {
      p1: {
        legend,
        hand: [soul, "ogn-104-298"],
        board: [
          ...Array.from({ length: copies }, () => ({ cardId: soul })),
          { cardId: unit },
          ...Array.from({ length: 10 }, () => ({ cardId: rune })),
        ],
      },
      p2: { legend, board: [{ cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function grants(g: RiftboundTestEngine, player: "p1" | "p2" = "p1") {
  return activatedAbilities(g.state, g.card(g.id(player, legend, "legend"))).filter((a) =>
    String(a.id).startsWith("legendGrant:"),
  );
}
describe("Heartening Soul", () => {
  it("grants only friendly legends an exhaust ability, targeting either player's unit", () => {
    const g = setup(),
      id = g.id("p1", legend, "legend"),
      target = g.id("p2", unit, "board");
    expect(grants(g, "p2")).toHaveLength(0);
    const ability = grants(g)[0].id,
      action = { type: "activate" as const, card: id, ability, targets: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(id).ready).toBe(false);
    expect(g.might(target)).toBe(7);
    g.playerOne.expectFailure(action);
    g.playerOne.endTurn();
    expect(g.might(target)).toBe(4);
  });
  it("readies an exhausted friendly legend on entry", () => {
    const g = setup(),
      id = g.id("p1", legend, "legend"),
      target = g.id("p1", unit, "board");
    g.playerOne.activate(id, grants(g)[0].id, { targets: [[target]] });
    g.settle();
    g.playerOne.energy(7);
    g.playerOne.power(rune);
    g.playerOne.play(g.id("p1", soul, "hand"));
    g.settle();
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", legend, "legend")]] });
    g.playerOne.chooseTargets([[id]]);
    g.settle();
    expect(g.card(id).ready).toBe(true);
    expect(grants(g)).toHaveLength(2);
  });
  it("keeps an already activated ability when the granting source leaves", () => {
    const g = setup(),
      target = g.id("p1", unit, "board"),
      source = g.id("p1", soul, "board"),
      id = g.id("p1", legend, "legend"),
      ability = grants(g)[0].id;
    g.playerOne.energy(1);
    g.playerOne.activate(id, ability, { targets: [[target]] });
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[source]] });
    g.settle();
    expect(g.card(source).zone).toBe("hand");
    expect(grants(g)).toHaveLength(0);
    expect(g.might(target)).toBe(7);
  });
  it("gives separate stable ability identities for multiple sources", () => {
    const g = setup(2),
      ids = grants(g).map((a) => a.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    const restored = JSON.parse(JSON.stringify(g.state));
    expect(
      activatedAbilities(restored, restored.cards[g.id("p1", legend, "legend")])
        .filter((a) => String(a.id).startsWith("legendGrant:"))
        .map((a) => a.id),
    ).toEqual(ids);
  });
});
