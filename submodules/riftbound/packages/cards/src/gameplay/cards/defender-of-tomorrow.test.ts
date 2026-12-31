import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const legend = "ven-149-166",
  gear = "unl-138-219",
  unit = "ogn-219-298",
  calm = "ogn-042-298",
  chaos = "ogn-166-298",
  double = "native:empowered:0";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        legend,
        board: [
          ...Array.from({ length: 8 }, () => ({ cardId: calm })),
          { cardId: chaos },
          { cardId: gear, ready: false },
          { cardId: gear, ready: false },
          { cardId: unit },
        ],
      },
      p2: { board: [{ cardId: gear, ready: false }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empower(g: RiftboundTestEngine) {
  g.playerOne.energy(2);
  g.playerOne.power(calm);
  g.playerOne.power(chaos);
  g.playerOne.activate(g.id("p1", legend, "legend"), 0);
  g.settle({ triggerOrder: "listed" });
}
function action(g: RiftboundTestEngine, targets: string[], ability: number | string = double) {
  return {
    type: "activate" as const,
    card: g.id("p1", legend, "legend"),
    ability,
    targets: [targets],
  };
}
describe("Defender of Tomorrow", () => {
  it("adds the two-gear ability only after Empower resolves", () => {
    const g = setup(),
      targets = g.ids("p1", gear, "board");
    g.playerOne.energy(3);
    g.playerOne.power(calm);
    g.playerOne.power(chaos);
    g.playerOne.expectFailure(action(g, targets));
    g.playerOne.activate(g.id("p1", legend, "legend"), 0);
    expect(
      g.playerOne.hasSuggestedAction((a) => a.type === "activate" && a.ability === double),
    ).toBe(false);
    g.settle({ triggerOrder: "listed" });
    expect(
      g.playerOne.hasSuggestedAction((a) => a.type === "activate" && a.ability === double),
    ).toBe(true);
  });
  it.each([false, true])("keeps the single-gear ability available, Empowered=%s", (active) => {
    const g = setup();
    if (active) empower(g);
    g.playerOne.energy(1);
    const targets = g.ids("p1", gear, "board");
    g.act("p1", action(g, [targets[0]], 1));
    g.settle({ triggerOrder: "listed" });
    expect(g.card(targets[0]).ready).toBe(true);
    expect(g.card(targets[1]).ready).toBe(false);
  });
  it.each(["friendly", "mixed"])("readies two distinct %s gear", (relation) => {
    const g = setup();
    empower(g);
    g.playerOne.energy(1);
    const targets =
      relation === "friendly"
        ? g.ids("p1", gear, "board")
        : [g.id("p1", gear, "board"), g.id("p2", gear, "board")];
    const a = action(g, targets);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    expect(g.card(g.id("p1", legend, "legend")).ready).toBe(false);
    g.settle({ triggerOrder: "listed" });
    for (const id of targets) expect(g.card(id).ready).toBe(true);
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("rejects too few targets, duplicate gear, and units without paying", () => {
    const g = setup();
    empower(g);
    g.playerOne.energy(1);
    const id = g.id("p1", gear, "board"),
      before = g.state;
    for (const targets of [[id], [id, id], [id, g.id("p1", unit, "board")]])
      g.playerOne.expectFailure(action(g, targets));
    expect(g.state).toEqual(before);
  });
  it("requires Energy and cannot be used again while exhausted", () => {
    const g = setup();
    empower(g);
    const targets = g.ids("p1", gear, "board");
    g.playerOne.expectFailure(action(g, targets));
    g.playerOne.energy(1);
    g.act("p1", action(g, targets));
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(1);
    g.playerOne.expectFailure(action(g, targets));
  });
});
