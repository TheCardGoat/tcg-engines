import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, keyword, applyAction } from "./index.ts";
const guardian = "ven-064-166",
  specialist = "ven-076-166",
  gear = "unl-138-219",
  cutlass = "ven-073-166",
  rune = "ogn-126-298";
function setup(count = 2) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [guardian],
        board: [
          { cardId: specialist },
          ...Array.from({ length: count }, () => ({ cardId: gear })),
          ...Array.from({ length: 12 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: gear }, { cardId: "ogn-088-298", location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

describe("Vendetta controlled gear counts", () => {
  it.each([0, 2, 11])(
    "discounts Plaza Guardian with %i controlled gear and floors Energy at zero",
    (count) => {
      const g = setup(count),
        cost = Math.max(0, 10 - count),
        id = g.id("p1", guardian, "hand");
      if (cost) {
        g.playerOne.energy(cost - 1);
        g.playerOne.expectFailure({ type: "play", card: id });
        g.playerOne.energy(1);
      }
      const action = { type: "play" as const, card: id };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.playerOne.state.energy).toBe(0);
      expect(keyword(g.state, g.card(id), "deflect")).toBe(1);
    },
  );
  it("grants Assault equal to friendly gear without adding Might outside combat", () => {
    const g = setup(),
      id = g.id("p1", specialist, "board");
    expect(keyword(g.state, g.card(id), "assault")).toBe(2);
    expect(g.might(id)).toBe(3);
    g.playerOne.move([id], "battlefield:0");
    expect(g.might(id)).toBe(5);
  });
  it("counts attached Equipment for both the discount and Assault", () => {
    const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [guardian],
            board: [
              { cardId: specialist },
              { cardId: cutlass },
              ...Array.from({ length: 12 }, () => ({ cardId: rune })),
            ],
          },
        },
        ["ogn-278-298", "ogn-297-298"],
      ),
      id = g.id("p1", specialist, "board");
    g.playerOne.power(rune);
    g.playerOne.activate(g.id("p1", cutlass, "board"), 0, { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(keyword(g.state, g.card(id), "assault")).toBe(1);
    g.playerOne.energy(9);
    g.playerOne.play(g.id("p1", guardian, "hand"));
    expect(g.playerOne.state.energy).toBe(0);
  });
});
