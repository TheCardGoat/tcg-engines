import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  keyword,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
const decree = "ven-061-166",
  unit = "ogn-161-298",
  rune = "ogn-089-298",
  discipline = "ogn-058-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [decree, discipline],
        board: [{ cardId: unit }, ...Array.from({ length: 6 }, () => ({ cardId: rune }))],
      },
      p2: { board: [{ cardId: unit }, { cardId: "ogn-049-298" }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function action(g: RiftboundTestEngine) {
  return {
    type: "play" as const,
    card: g.id("p1", decree, "hand"),
    targets: [[g.id("p2", unit, "board")]],
  };
}
describe("Decree of Insight", () => {
  it("ignores Deflect and gives -5 Might until turn end without removing the keyword", () => {
    const g = setup(),
      id = g.id("p2", unit, "board");
    g.playerOne.energy(1);
    const a = action(g);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    expect(
      Array.from(suggestedActions(g.state, "p1")).some(
        (x) => x.type === "play" && x.card === a.card,
      ),
    ).toBe(true);
    g.act("p1", a);
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(3);
    expect(keyword(g.state, g.card(id), "deflect")).toBe(1);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(8);
  });
  it("still requires its printed Energy", () => {
    const g = setup();
    g.playerOne.expectFailure(action(g));
  });
  it("does not waive Deflect for a subsequent spell", () => {
    const g = setup(),
      id = g.id("p2", unit, "board");
    g.playerOne.energy(3);
    g.act("p1", action(g));
    g.settle({ triggerOrder: "listed" });
    const a = { type: "play" as const, card: g.id("p1", discipline, "hand"), targets: [[id]] };
    g.playerOne.expectFailure(a);
    g.playerOne.power(rune);
    g.act("p1", a);
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(5);
  });
  it("rejects friendly Body units and enemy units lacking Body", () => {
    const g = setup();
    g.playerOne.energy(1);
    for (const id of [g.id("p1", unit, "board"), g.id("p2", "ogn-049-298", "board")])
      g.playerOne.expectFailure({ ...action(g), targets: [[id]] });
  });
});
