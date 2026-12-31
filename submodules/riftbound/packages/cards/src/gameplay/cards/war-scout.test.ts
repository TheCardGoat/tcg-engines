import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";
import { scout, fury, setup, settle } from "../testing/radiance-entry.ts";

describe("War Scout", () => {
  it.each([false, true])(
    "War Scout uses optional Accelerate (%s) and grants temporary Might",
    (accelerate) => {
      const g = setup();
      g.energy("p1", accelerate ? 4 : 3);
      if (accelerate) g.power("p1", fury);
      const id = g.id("p1", scout, "hand");
      g.playerOne.play(id, { accelerate });
      settle(g);
      expect(g.state.cards[id].ready).toBe(accelerate);
      g.playerOne.chooseTargets([[id]]);
      settle(g);
      expect(might(g.state, g.state.cards[id])).toBe(4);
      g.playerOne.endTurn();
      settle(g);
      expect(might(g.state, g.state.cards[id])).toBe(2);
    },
  );
});
