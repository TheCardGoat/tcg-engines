/** DYN244 Ponder — controller end-phase destroys it and draws one card. */
import { describe, expect, it } from "vitest";

import { ponder } from "../../../../cards/src/cards/tokens/ponder.ts";
import { FabTestEngine } from "../../testing/test-engine.ts";
import { bravo, dash } from "../../rules/fixtures.ts";

describe("Ponder token (DYN244)", () => {
  it("AAA: destroys and draws at its controller's end phase, not the opponent's", () => {
    const game = FabTestEngine.start(
      { hero: bravo, arena: [ponder], deck: 8 },
      { hero: dash, deck: 6 },
      { autoPassPriority: false },
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    const handBefore = Bravo.handCount();

    expect(Bravo.zone("arena")).toContain(ponder.canonicalId);
    Bravo.endTurn();
    expect(game.getState().rulesStack).toHaveLength(0);
    expect(game.turn()).toBe(2);

    expect(Bravo.zone("arena")).not.toContain(ponder.canonicalId);
    expect(Bravo.handCount()).toBe(handBefore + 1);
    expect(Dash.zone("arena")).not.toContain(ponder.canonicalId);
  });

  it("waits in the opposing arena until its controller's end phase", () => {
    const game = FabTestEngine.start(
      { hero: bravo, deck: 8 },
      { hero: dash, arena: [ponder], deck: 8 },
      { autoPassPriority: false },
    );
    const owner = game.as(dash);
    const before = owner.handCount();
    game.as(bravo).endTurn();
    expect(owner.zone("arena")).toContain(ponder.canonicalId);
    expect(owner.handCount()).toBe(before);
    owner.endTurn();
    expect(owner.zone("arena")).not.toContain(ponder.canonicalId);
    expect(owner.handCount()).toBe(before + 1);
    expect(game.turn()).toBe(3);
  });
});
