import { describe, expect, it } from "vitest";

import { applyAction, keyword } from "../../../../engine/src/index.ts";

import {
  memorial,
  unit,
  big,
  setup,
  settle,
  close,
} from "../testing/radiance-vista-memorial-hideout.ts";

describe("Durand Memorial", () => {
  it("triggers once per defense, targets a friendly local unit, and enforces Tank damage order", () => {
    const g = setup(
      { board: [{ cardId: big }] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit },
        ],
      },
      [memorial, "ogn-278-298"],
    );
    const attacker = g.id("p1", big, "board"),
      [first, second, distant] = g.ids("p2", unit, "board");
    g.playerOne.move([attacker], "battlefield:0");
    settle(g);
    expect(g.state.prompt).toMatchObject({
      type: "targets",
      player: "p2",
      candidates: [[first, second]],
    });
    for (const bad of [attacker, distant])
      g.playerTwo.expectFailure({ type: "chooseTargets", targets: [[bad]] });
    const action = { type: "chooseTargets" as const, targets: [[second]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    g.act("p2", action);
    settle(g);
    expect(keyword(g.state, g.state.cards[second], "tank")).toBe(1);
    expect(keyword(g.state, g.state.cards[first], "tank")).toBe(0);
    g.pass();
    g.pass();
    expect(g.state.prompt).toMatchObject({ type: "damage", player: "p1" });
    const before = g.state;
    g.playerOne.expectFailure({ type: "assignDamage", order: [first, second] });
    expect(g.state).toEqual(before);
    g.playerOne.assignDamage([second, first]);
    g.playerTwo.assignDamage([attacker]);
    settle(g);
    expect(g.state.cards[second].zone).toBe("trash");
  });
  it("expires its Tank after combat", () => {
    const g = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
      [memorial, "ogn-278-298"],
    );
    const defender = g.id("p2", big, "board");
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    settle(g);
    g.playerTwo.chooseTargets([[defender]]);
    settle(g);
    expect(keyword(g.state, g.state.cards[defender], "tank")).toBe(1);
    close(g);
    expect(g.state.cards[defender].zone).toBe("board");
    expect(keyword(g.state, g.state.cards[defender], "tank")).toBe(0);
  });
  it("does not trigger for an empty-field move or a fight at another battlefield", () => {
    const g = setup(
      { board: [{ cardId: unit }, { cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
      [memorial, "ogn-278-298"],
    );
    const [first, second] = g.ids("p1", unit, "board");
    g.playerOne.move([first], "battlefield:0");
    close(g);
    g.playerOne.move([second], "battlefield:1");
    settle(g);
    expect(g.state.prompt?.type).not.toBe("targets");
  });
});
