import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const root = "rad-024-167",
  conservator = "rad-030-167",
  big = "ogn-088-298",
  small = "ogn-044-298",
  seven = "ogn-034-298",
  breach = "ven-066-166";

const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function fund(g: RiftboundTestEngine, card: string) {
  const c = getGameplayCard(card).cost;
  g.playerOne.energy(c.energy);
  if (c.power) g.playerOne.power(runes[c.domains[0]], c.power);
}
describe("Blossoming Dreamroot", () => {
  it.each([
    ["battlefield:0", true, 1],
    ["battlefield:1", true, 0],
    ["battlefield:0", false, 0],
  ] as const)("draws only for a friendly win here (%s, %s)", (location, win, draws) => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: root, location }, { cardId: win ? big : small }] },
        p2: { board: [{ cardId: win ? small : big, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.playerOne.move([g.id("p1", win ? big : small, "board")], "battlefield:0");
    g.settle({ triggerOrder: "listed" });
    g.pass();
    g.pass();
    for (let i = 0; i < 2; i++) {
      const p = g.state.prompt;
      if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    }
    if (g.state.chain.length)
      expect(
        applyAction(JSON.parse(JSON.stringify(g.state)), g.state.priority, { type: "pass" }).ok,
      ).toBe(true);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toHaveLength(draws);
    expect(g.card(g.id("p1", root, "board")).location).toBe(location);
  });
});
describe("Sanctum Conservator", () => {
  function setup(card: string, boardCard = false) {
    return new RiftboundTestEngine(
      {
        p1: {
          hand: boardCard ? [breach] : [card],
          board: [
            { cardId: conservator, ready: false },
            ...(boardCard ? [{ cardId: card }] : []),
            ...Object.values(runes).flatMap((cardId) =>
              Array.from({ length: 12 }, () => ({ cardId })),
            ),
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
  }
  it.each([
    [seven, true],
    ["ogn-219-298", false],
  ] as const)("checks printed Energy cost of %s", (card, ready) => {
    const g = setup(card),
      id = g.id("p1", conservator, "board");
    fund(g, card);
    g.playerOne.play(g.id("p1", card, "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).ready).toBe(ready);
  });
  it("readies when a seven-cost unit is replayed without paying its base cost", () => {
    const g = setup(seven, true),
      id = g.id("p1", seven, "board");
    fund(g, breach);
    g.playerOne.play(g.id("p1", breach, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(g.id("p1", conservator, "board")).ready).toBe(false);
    const action = { type: "play" as const, card: id, location: "p1:base" as const };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(g.id("p1", conservator, "board")).ready).toBe(true);
  });
});
