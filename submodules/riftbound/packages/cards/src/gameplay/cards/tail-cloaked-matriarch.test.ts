import { describe, expect, it } from "vitest";

import {
  matriarch,
  small,
  caitlyn,
  expensive,
  unit,
  spell,
  setup,
  settle,
  empowerMatriarch,
} from "../testing/empower-targeted-triggers.ts";

describe("Tail-Cloaked Matriarch", () => {
  it.each([small, caitlyn])(
    "replays %s from its owner's trash to base without resources",
    (card) => {
      const g = setup({ board: [{ cardId: matriarch }], trash: [card] }),
        id = g.id("p1", card, "trash");
      empowerMatriarch(g);
      g.playerOne.chooseTargets([[id]], { payCost: true });
      settle(g);
      expect(g.state.prompt?.type).toBe("finalizePlay");
      g.playerOne.expectFailure({ type: "play", card: id, location: "battlefield:0" });
      g.playerOne.play(id);
      settle(g);
      expect(g.state.cards[id]).toMatchObject({ zone: "board", location: "p1:base" });
      expect(g.state.players.p1.energy).toBe(0);
    },
  );
  it("rejects excessive Power, excessive Energy, spells, and another player's trash", () => {
    const g = setup(
      { board: [{ cardId: matriarch }], trash: [small, expensive, unit, spell] },
      { trash: [small] },
    );
    empowerMatriarch(g);
    for (const id of [
      g.id("p1", expensive, "trash"),
      g.id("p1", unit, "trash"),
      g.id("p1", spell, "trash"),
      g.id("p2", small, "trash"),
    ])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]], payCost: true });
  });
  it("may decline replaying a unit", () => {
    const g = setup({ board: [{ cardId: matriarch }], trash: [small] });
    empowerMatriarch(g);
    g.playerOne.chooseTargets([], { payCost: false });
    settle(g);
    expect(g.state.cards[g.id("p1", small, "trash")].zone).toBe("trash");
  });
});
