import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const morgana = "ven-017-166",
  unit = "ogn-088-298",
  rune = "ogn-007-298",
  flurry = "ogn-133-298";
function setup(damage = 2) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [morgana, flurry],
        board: [
          { cardId: unit, damage, location: "battlefield:1" },
          ...Array.from({ length: 9 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit, damage, location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function play(g: RiftboundTestEngine, field = false) {
  g.playerOne.energy(5);
  g.playerOne.power(rune);
  g.act("p1", {
    type: "play",
    card: g.id("p1", morgana, "hand"),
    ...(field ? { location: "battlefield:1" as const } : {}),
  });
}
describe("Morgana", () => {
  it.each([0, 2, 4])("deals damage equal to marked damage %i", (damage) => {
    const g = setup(damage),
      id = g.id("p2", unit, "board");
    play(g);
    const a = { type: "chooseTargets" as const, targets: [[id]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    g.settle({ triggerOrder: "listed" });
    if (damage === 4) expect(g.card(id).zone).toBe("trash");
    else expect(g.card(id).damage).toBe(damage * 2);
  });
  it("can choose a friendly unit", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    play(g);
    g.playerOne.chooseTargets([[id]]);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).damage).toBe(4);
  });
  it("reads the damage after a response resolves", () => {
    const g = setup(),
      id = g.id("p2", unit, "board");
    g.playerOne.energy(1);
    play(g);
    g.playerOne.chooseTargets([[id]]);
    g.playerOne.play(g.id("p1", flurry, "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).damage).toBe(6);
  });
  it("uses Ambush to enter a battlefield occupied by a friendly unit", () => {
    const g = setup();
    play(g, true);
    expect(g.card(g.id("p1", morgana, "board")).location).toBe("battlefield:1");
    expect(g.state.prompt?.type).toBe("targets");
  });
});
