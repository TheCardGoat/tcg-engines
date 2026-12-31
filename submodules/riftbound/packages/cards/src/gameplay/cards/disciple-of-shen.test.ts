import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
const disciple = "ven-117-166",
  ally = "ogn-219-298",
  enemy = "ogn-088-298",
  rune = "ogn-089-298",
  recall = "ogn-104-298";

function setup(count: number) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [recall],
        board: [
          { cardId: disciple, location: "battlefield:0" },
          ...Array.from({ length: count }, () => ({
            cardId: ally,
            location: "battlefield:0" as const,
          })),
          { cardId: ally, location: "battlefield:1" },
          { cardId: rune },
        ],
      },
      p2: { board: [{ cardId: enemy }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function defend(g: RiftboundTestEngine) {
  g.playerOne.endTurn();
  g.settle();
  g.playerTwo.move([g.id("p2", enemy, "board")], "battlefield:0");
}
describe("Disciple of Shen", () => {
  it.each([0, 1, 2])("has Shield three only with one companion (%i present)", (count) => {
    const g = setup(count),
      id = g.id("p1", disciple, "board");
    expect(keyword(g.state, g.card(id), "shield")).toBe(count === 1 ? 3 : 0);
    expect(g.might(id)).toBe(1);
    defend(g);
    expect(g.might(id)).toBe(count === 1 ? 4 : 1);
  });
  it.each([1, 2])(
    "updates Shield as a companion leaves while defending (%i initially)",
    (count) => {
      const g = setup(count),
        id = g.id("p1", disciple, "board");
      defend(g);
      if (g.state.priority !== "p1") g.pass();
      g.playerOne.energy(1);
      const companion = Object.values(g.state.cards).find(
        (c) => c.cardId === ally && c.location === "battlefield:0",
      )!;
      const action = {
        type: "play" as const,
        card: g.id("p1", recall, "hand"),
        targets: [[companion.id]],
      };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(keyword(g.state, g.card(id), "shield")).toBe(count === 2 ? 3 : 0);
      expect(g.might(id)).toBe(count === 2 ? 4 : 1);
    },
  );
  it("does not gain Shield with one companion in base", () => {
    const g = new RiftboundTestEngine({ p1: { board: [{ cardId: disciple }, { cardId: ally }] } });
    expect(keyword(g.state, g.card(g.id("p1", disciple, "board")), "shield")).toBe(0);
  });
  it("plays from Hidden for zero and gains Shield while defending with its companion", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [disciple],
          board: [{ cardId: ally, location: "battlefield:0" }, { cardId: rune }],
        },
        p2: { board: [{ cardId: enemy }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", disciple, "hand");
    g.playerOne.power(rune);
    g.playerOne.hide(id, "battlefield:0");
    defend(g);
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(id);
    g.settle();
    expect(g.card(id).location).toBe("battlefield:0");
    expect(g.might(id)).toBe(4);
    expect(g.playerOne.state.energy).toBe(0);
  });
});
