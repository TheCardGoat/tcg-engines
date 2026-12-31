import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import { conservator, seven, breach, settle, runes, fund } from "../testing/radiance-observers.ts";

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
    settle(g);
    expect(g.state.cards[id].ready).toBe(ready);
  });
  it("readies when a seven-cost unit is replayed without paying its base cost", () => {
    const g = setup(seven, true),
      id = g.id("p1", seven, "board");
    fund(g, breach);
    g.playerOne.play(g.id("p1", breach, "hand"), { targets: [[id]] });
    settle(g);
    expect(g.state.cards[g.id("p1", conservator, "board")].ready).toBe(false);
    const action = { type: "play" as const, card: id, location: "p1:base" as const };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[g.id("p1", conservator, "board")].ready).toBe(true);
  });
});
