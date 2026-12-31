import { describe, expect, it } from "vitest";
import { might, applyAction } from "../../../../engine/src/index.ts";

import {
  ambessa,
  small,
  unit,
  sanction,
  calm,
  setup,
  settle,
  attack,
} from "../testing/empower-targeted-triggers.ts";

describe("Ambessa, Respected and Feared", () => {
  it("uses Assault Might for its empowered attack target", () => {
    const g = setup(
        { board: [{ cardId: ambessa }] },
        { board: [{ cardId: unit, buff: 2, location: "battlefield:0" }] },
      ),
      target = g.id("p2", unit, "board");
    attack(g);
    expect(might(g.state, g.state.cards[g.id("p1", ambessa, "board")])).toBe(7);
    const action = { type: "chooseTargets" as const, targets: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[target].zone).toBe("trash");
  });
  it("has no attack trigger before Empowered", () => {
    const g = setup(
      { board: [{ cardId: ambessa }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    attack(g, false);
    expect(g.state.prompt).toBeUndefined();
  });
  it("cannot kill an equal-Might enemy and rechecks after Disempower", () => {
    const g = setup(
        { hand: [sanction], board: [{ cardId: ambessa }] },
        {
          board: [
            { cardId: unit, buff: 2, location: "battlefield:0" },
            { cardId: unit, buff: 3, location: "battlefield:0" },
          ],
        },
      ),
      targets = g.ids("p2", unit, "board");
    g.energy("p1", 3);
    g.power("p1", calm);
    attack(g);
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[targets[1]]] });
    g.playerOne.chooseTargets([[targets[0]]]);
    g.playerOne.play(g.id("p1", sanction, "hand"), {
      modes: [1],
      targets: [[g.id("p1", ambessa, "board")]],
    });
    settle(g);
    expect(g.state.cards[targets[0]].zone).toBe("board");
  });
});
