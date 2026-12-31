import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const strike = "ven-034-166",
  unit = "ogn-219-298",
  anchor = "ogn-049-298",
  rune = "ogn-042-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [strike],
        board: [
          { cardId: unit },
          { cardId: anchor, location: "battlefield:0" },
          ...Array.from({ length: 5 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit, location: "battlefield:1" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function action(g: RiftboundTestEngine) {
  return {
    type: "play" as const,
    card: g.id("p1", strike, "hand"),
    targets: [["battlefield:0"], [g.id("p1", unit, "board")]],
  };
}
describe("Resonating Strike", () => {
  it("moves a unit to a controlled battlefield and still applies +2 after movement", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    g.playerOne.energy(2);
    g.playerOne.power(rune);
    const a = action(g);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    g.settle({ showdown: true });
    expect(g.card(id).location).toBe("battlefield:0");
    expect(g.might(id)).toBe(6);
    g.playerOne.endTurn();
    g.settle({ showdown: true });
    expect(g.might(id)).toBe(4);
  });
  it("rejects a unit already at the chosen battlefield, an enemy unit, and an uncontrolled field", () => {
    const g = setup();
    g.playerOne.energy(2);
    g.playerOne.power(rune);
    const a = action(g);
    for (const targets of [
      [["battlefield:0"], [g.id("p1", anchor, "board")]],
      [["battlefield:0"], [g.id("p2", unit, "board")]],
      [["battlefield:1"], [g.id("p1", unit, "board")]],
    ]) {
      const before = g.state;
      g.playerOne.expectFailure({ ...a, targets });
      expect(g.state).toEqual(before);
    }
  });
  it("allows another battlefield when the chosen unit is at the Hidden origin", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [strike],
          board: [
            { cardId: anchor, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
            { cardId: rune },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const card = g.id("p1", strike, "hand"),
      id = g.id("p1", unit, "board");
    g.power("p1", rune);
    g.playerOne.hide(card, "battlefield:0");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(
      g.attempt("p1", {
        type: "play",
        card,
        targets: [["battlefield:1"], [g.id("p1", anchor, "board")]],
      }).ok,
    ).toBe(true);
    g.playerOne.play(card, { targets: [["battlefield:0"], [id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.cards[id].location).toBe("battlefield:0");
    expect(g.might(id)).toBe(6);
  });
  it("can react from face down, choosing the controlled field and a unit elsewhere", () => {
    const g = setup(),
      card = g.id("p1", strike, "hand"),
      id = g.id("p1", unit, "board");
    g.playerOne.power(rune);
    g.playerOne.hide(card, "battlefield:0");
    g.playerOne.endTurn();
    g.settle({ showdown: true });
    g.playerTwo.endTurn();
    g.settle({ showdown: true });
    g.playerOne.play(card, { targets: [["battlefield:0"], [id]] });
    g.settle({ showdown: true });
    expect(g.card(id).location).toBe("battlefield:0");
    expect(g.might(id)).toBe(6);
    expect(g.playerOne.state.energy).toBe(0);
  });
});
