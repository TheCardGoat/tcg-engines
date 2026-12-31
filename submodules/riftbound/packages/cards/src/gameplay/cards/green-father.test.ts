import { describe, expect, it } from "vitest";

import { green, brush, unit, setup, end, choice } from "../testing/green-father-brush.ts";

describe("also replaces on hold", () => {
  it("also replaces on hold and can swap back on a later hold", () => {
    const g = setup({ legend: green, board: [{ cardId: unit, location: "battlefield:0" }] });
    end(g);
    end(g);
    choice(g, green);
    expect(g.state.battlefields[0].cardId).toBe(brush);
    end(g);
    end(g);
    choice(g, green, false);
    choice(g, brush);
    expect(g.state.battlefields[0]).toMatchObject({
      cardId: "ogn-278-298",
      controller: "p1",
      id: "battlefield:0",
      owner: "p1",
    });
    expect(g.state.battlefields[0].replacedCards ?? []).toEqual([]);
  });
});
