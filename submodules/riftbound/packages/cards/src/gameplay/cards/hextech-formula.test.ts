import { describe, expect, it } from "vitest";
import { applyAction } from "../../../../engine/src/index.ts";

import { formula, unit, gear, setup, settle } from "../testing/empower-triggers.ts";

describe("Formula enters", () => {
  it("Formula enters exhausted and cannot choose itself or a unit", () => {
    const g = setup({ hand: [formula], board: [{ cardId: unit }] }),
      id = g.id("p1", formula, "hand");
    g.energy("p1", 2);
    g.playerOne.play(id);
    settle(g);
    expect(g.state.cards[id].ready).toBe(false);
    const ready = setup({ board: [{ cardId: formula }, { cardId: unit }] });
    for (const target of [ready.id("p1", formula), ready.id("p1", unit)])
      ready.playerOne.expectFailure({
        type: "activate",
        card: ready.id("p1", formula),
        ability: 0,
        targets: [[target]],
      });
  });
  it.each(["p1", "p2"] as const)("Formula can empower another gear controlled by %s", (owner) => {
    const g = setup(
        { board: [{ cardId: formula }, { cardId: gear }] },
        { board: [{ cardId: gear }] },
      ),
      id = g.id("p1", formula, "board"),
      target = g.id(owner, gear, "board");
    const action = { type: "activate" as const, card: id, ability: 0, targets: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[id].ready).toBe(false);
    expect(g.state.cards[target].empowered).toBe(true);
  });
});
