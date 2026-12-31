import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import {
  mel,
  small,
  unit,
  gear,
  spell,
  setup,
  settle,
  empowerMel,
} from "../testing/empower-targeted-triggers.ts";

describe("Mel, Defiant Soul", () => {
  it("discards a spell and banishes an eligible battlefield enemy", () => {
    const g = setup(
        { hand: [spell], board: [{ cardId: mel }] },
        { board: [{ cardId: small, location: "battlefield:0" }] },
      ),
      id = g.id("p1", spell, "hand"),
      target = g.id("p2", small, "board");
    empowerMel(g);
    expect(g.state.cards[id].zone).toBe("trash");
    g.playerOne.chooseTargets([[target]]);
    settle(g);
    expect(g.state.cards[target].zone).toBe("banished");
  });
  it("rejects unit and gear discard payments", () => {
    const g = setup({ hand: [unit, gear], board: [{ cardId: mel }] });
    for (const card of [unit, gear])
      g.playerOne.expectFailure({
        type: "activate",
        card: g.id("p1", mel, "board"),
        ability: 0,
        costs: [[g.id("p1", card, "hand")]],
      });
  });
  it("rejects base enemies, friendly units and enemies above three Might", () => {
    const g = setup(
      { hand: [spell], board: [{ cardId: mel }, { cardId: small, location: "battlefield:1" }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: small },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    empowerMel(g);
    const base = g
      .ids("p2", small, "board")
      .find((id) => g.state.cards[id].location === "p2:base")!;
    for (const id of [base, g.id("p1", small, "board"), g.id("p2", unit, "board")])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
  });
  it("rechecks target Might after a buff response", () => {
    const g = setup(
        { hand: [spell], board: [{ cardId: mel }] },
        { hand: [spell], board: [{ cardId: small, location: "battlefield:0" }] },
      ),
      target = g.id("p2", small, "board");
    empowerMel(g);
    g.playerOne.chooseTargets([[target]]);
    g.pass();
    g.energy("p2", 2);
    g.playerTwo.play(g.id("p2", spell, "hand"), { targets: [[target]] });
    settle(g);
    expect(g.state.cards[target].zone).toBe("board");
    expect(might(g.state, g.state.cards[target])).toBe(4);
  });
});
