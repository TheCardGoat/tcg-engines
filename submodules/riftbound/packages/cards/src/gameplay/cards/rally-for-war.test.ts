import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const rally = "rad-007-167",
  unit = "ogn-219-298",
  rune = "ogn-007-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [rally],
        board: [
          { cardId: unit, location: "battlefield:1" },
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        hand: ["ogn-104-298"],
        board: [{ cardId: unit, location: "battlefield:0" }, { cardId: rune }],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine) {
  g.playerOne.energy(3);
  g.playerOne.power(rune);
}
describe("Rally for War", () => {
  it("plays three exhausted one-Might Recruits at the selected enemy battlefield", () => {
    const g = setup();
    fund(g);
    const id = g.id("p1", rally, "hand");
    g.playerOne.play(id, { targets: [["battlefield:0"]] });
    expect(g.card(id).zone).toBe("chain");
    expect(
      applyAction(JSON.parse(JSON.stringify(g.state)), g.state.priority, { type: "pass" }).ok,
    ).toBe(true);
    g.settle();
    const tokens = g.ids("p1", "ven-t04", "board");
    expect(tokens).toHaveLength(3);
    for (const token of tokens) {
      expect(g.card(token).location).toBe("battlefield:0");
      expect(g.card(token).ready).toBe(false);
      expect(g.might(token)).toBe(1);
    }
    expect(g.card(id).zone).toBe("trash");
    expect(g.state.showdown?.location).toBe("battlefield:0");
  });
  it("rejects friendly fields and base", () => {
    const g = setup();
    fund(g);
    for (const target of ["battlefield:1", "p1:base"])
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", rally, "hand"),
        targets: [[target]],
      });
  });
  it("rejects an empty uncontrolled battlefield", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [rally], board: Array.from({ length: 6 }, () => ({ cardId: rune })) },
    });
    fund(g);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", rally, "hand"),
      targets: [["battlefield:0"]],
    });
  });
  it("plays no tokens if the battlefield loses its last enemy before resolution", () => {
    const g = setup();
    fund(g);
    g.playerOne.play(g.id("p1", rally, "hand"), { targets: [["battlefield:0"]] });
    g.pass();
    g.playerTwo.energy(1);
    g.playerTwo.play(g.id("p2", "ogn-104-298", "hand"), { targets: [[g.id("p2", unit, "board")]] });
    g.settle();
    expect(g.ids("p1", "ven-t04", "board")).toHaveLength(0);
  });
});
