import { describe, expect, it } from "vitest";

import { informant, setup, settle, empower } from "../testing/empower-triggers.ts";

describe("covert-informant", () => {
  it.each([false, true])("Informant draws on moving only while empowered: %s", (active) => {
    const g = setup({ board: [{ cardId: informant }] }),
      id = g.id("p1", informant, "board");
    if (active) empower(g, informant, 3);
    g.playerOne.move([id], "battlefield:0");
    settle(g, true);
    expect(g.state.players.p1.hand).toHaveLength(active ? 1 : 0);
  });
});
