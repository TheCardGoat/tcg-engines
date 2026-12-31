import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const akali = "ven-021-166",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  ride = "ogn-173-298",
  retreat = "ogn-104-298",
  sanction = "ven-035-166";
const fury = "ogn-007-298",
  chaos = "ogn-166-298",
  calm = "ogn-042-298";
function setup(atField = false) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [ride, retreat, sanction],
        board: [
          { cardId: akali, location: atField ? "battlefield:0" : "p1:base" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit },
          ...Array.from({ length: 10 }, () => ({ cardId: fury })),
          { cardId: chaos },
          { cardId: calm },
          { cardId: calm },
        ],
      },
      p2: { board: [{ cardId: big, location: "battlefield:1" }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empower(g: RiftboundTestEngine) {
  g.playerOne.energy(2);
  g.playerOne.power(fury);
  g.playerOne.activate(g.id("p1", akali, "board"), 0);
  g.settle({ triggerOrder: "listed" });
}
function move(g: RiftboundTestEngine, across = false) {
  const id = g.id("p1", akali, "board");
  if (across) {
    g.playerOne.energy(2);
    g.playerOne.power(chaos);
    g.playerOne.play(g.id("p1", ride, "hand"), {
      targets: [[id]],
      destinations: ["battlefield:1"],
    });
    g.settle({ triggerOrder: "listed" });
  } else g.playerOne.move([id], "battlefield:0");
}
function choose(g: RiftboundTestEngine, id: string) {
  g.playerOne.chooseTargets([[id]], { payCost: true });
}
describe("Akali, Deadly Weapon", () => {
  it.each([
    [false, "origin"],
    [false, "destination"],
    [true, "origin"],
    [true, "destination"],
  ] as const)("deals the correct damage when empowered=%s at %s", (active, where) => {
    const g = setup(true),
      id = g.id("p1", akali, "board"),
      target = where === "origin" ? g.id("p1", unit, "board") : g.id("p2", big, "board");
    if (active) empower(g);
    move(g, true);
    expect(g.state.prompt?.type).toBe("targets");
    choose(g, target);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).damage).toBe(active ? 2 : 1);
    expect(g.might(id)).toBe(active ? 4 : 3);
  });
  it("may damage itself at the destination", () => {
    const g = setup(),
      id = g.id("p1", akali, "board");
    move(g);
    choose(g, id);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).damage).toBe(1);
  });
  it("rejects base units and units at an unrelated battlefield", () => {
    const g = setup();
    move(g);
    const base = g.ids("p1", unit, "board").find((id) => g.card(id).location === "p1:base")!;
    for (const target of [base, g.id("p2", big, "board")])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]], payCost: true });
  });
  it("may decline the movement trigger", () => {
    const g = setup();
    move(g);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ triggerOrder: "listed" });
    expect(Object.values(g.state.cards).some((c) => c.damage > 0)).toBe(false);
  });
  it.each([false, true])("checks Empowered after a Sanction response, initially %s", (active) => {
    const g = setup(),
      id = g.id("p1", akali, "board"),
      target = g.id("p1", unit, "board");
    if (active) empower(g);
    g.playerOne.energy(3);
    g.playerOne.power(calm);
    move(g);
    choose(g, target);
    g.playerOne.play(g.id("p1", sanction, "hand"), { modes: [active ? 1 : 0], targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).damage).toBe(active ? 1 : 2);
  });
  it("retains the trigger's endpoints after the source returns", () => {
    const g = setup(),
      id = g.id("p1", akali, "board"),
      target = g.id("p1", unit, "board");
    empower(g);
    g.playerOne.energy(1);
    move(g);
    choose(g, target);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("hand");
    expect(g.card(target).damage).toBe(1);
  });
  it("preserves endpoint targeting in serialized prompts", () => {
    const g = setup(true);
    move(g, true);
    const target = g.id("p1", unit, "board");
    expect(
      applyAction(JSON.parse(JSON.stringify(g.state)), "p1", {
        type: "chooseTargets",
        targets: [[target]],
        payCost: true,
      }).ok,
    ).toBe(true);
  });
});
