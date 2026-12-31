import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  might,
  deckIssues,
  createGame,
} from "../../../../engine/src/index.ts";
import type { DeckList } from "../../../../engine/src/index.ts";
const spider = "ven-097-166",
  rune = "ogn-166-298",
  unit = "ogn-219-298";

function deck(): DeckList {
  return {
    legend: "ogn-251-298",
    champion: "ogn-030-298",
    main: Array(39).fill(spider),
    runes: Array(12).fill(rune),
    battlefields: ["ogn-278-298", "ogn-280-298", "ogn-297-298"],
  };
}
describe("Spiderling", () => {
  it("allows unlimited Spiderlings in a constructed deck", () => {
    const list = deck();
    expect(deckIssues(list)).toEqual([]);
    expect(createGame({ players: [list, list], seed: 7 }).phase).toBe("mulligan");
  });
  it("keeps normal copy limits and domain identity restrictions", () => {
    expect(
      deckIssues({
        ...deck(),
        main: [...Array(35).fill(spider), ...Array(4).fill("ogn-030a-298")],
      }),
    ).toContain(
      "At most three copies of each full card name, including chosen champion and sideboard",
    );
    expect(
      deckIssues({ ...deck(), legend: "ogn-247-298" }).some((e) =>
        e.includes(`Outside legend domain identity: ${spider}`),
      ),
    ).toBe(true);
  });
  it.each([1, 2, 3, 5])("each of %s friendly Spiderlings at base has that much Might", (count) => {
    const g = new RiftboundTestEngine({
      p1: { board: Array.from({ length: count }, () => ({ cardId: spider })) },
    });
    for (const id of g.ids("p1", spider, "board")) expect(g.might(id)).toBe(count);
  });
  it("counts only friendly same-name units here and updates on movement", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: spider },
            { cardId: spider },
            { cardId: spider, location: "battlefield:0" },
            { cardId: unit },
          ],
        },
        p2: { board: [{ cardId: spider }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const ids = g.ids("p1", spider, "board"),
      atBase = ids.filter((id) => g.card(id).location === "p1:base"),
      field = ids.find((id) => g.card(id).location === "battlefield:0")!;
    expect(g.might(atBase[0])).toBe(2);
    expect(g.might(field)).toBe(1);
    const action = {
      type: "move" as const,
      cards: [atBase[0]],
      destination: "battlefield:0" as const,
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.might(atBase[1])).toBe(1);
    expect(g.might(field)).toBe(2);
  });
  it("plays from Hidden for zero Energy and joins the same-name bonus", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [spider],
          board: [{ cardId: spider, location: "battlefield:0" }, { cardId: rune }],
        },
        p2: { board: [{ cardId: unit }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", spider, "hand"),
      other = g.id("p1", spider, "board");
    g.playerOne.power(rune);
    g.playerOne.hide(id, "battlefield:0");
    expect(g.might(other)).toBe(1);
    g.playerOne.endTurn();
    g.settle();
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
    if (g.state.priority !== "p1") g.pass();
    expect(g.playerOne.state.energy).toBe(0);
    g.playerOne.play(id);
    g.settle();
    expect(g.card(id).zone).toBe("board");
    expect(g.might(id)).toBe(2);
    expect(g.might(other)).toBe(2);
  });
});
