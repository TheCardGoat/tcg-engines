import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  market,
  unit,
  hidden,
  runes,
  setup,
  settle,
  fund,
  end,
} from "../testing/radiance-academy-market-sanctum.ts";

describe("Black Market", () => {
  it.each(["uncontrolled", "friendly", "enemy"] as const)(
    "allows use while %s, spends any two Power, and locks at finalization",
    (control) => {
      const g = setup(
        control === "friendly" ? { board: [{ cardId: unit, location: "battlefield:0" }] } : {},
        control === "enemy" ? { board: [{ cardId: unit, location: "battlefield:0" }] } : {},
        [market, "ogn-278-298"],
      );
      g.power("p1", runes.fury, 1);
      g.power("p1", runes.mind, 1);
      const action = { type: "activate" as const, card: "battlefield:0", ability: 0 };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      const before = g.state.players.p1.hand.length;
      g.act("p1", action);
      expect(g.state.players.p1.hand).toHaveLength(before);
      expect(g.state.players.p1.battlefieldAbilitiesUsed).toEqual(["battlefield:0:0"]);
      expect(g.state.players.p1.power).toMatchObject({ fury: 0, mind: 0 });
      g.playerOne.expectFailure(action);
      settle(g);
      expect(g.state.players.p1.hand).toHaveLength(before + 1);
      g.power("p1", runes.fury, 2);
      g.playerOne.expectFailure(action);
      expect([...suggestedActions(g.state, "p1")]).not.toContainEqual(
        expect.objectContaining(action),
      );
    },
  );
  it("does not consume usage on failed payment and permits explicit mixed payment", () => {
    const g = setup({}, {}, [market, "ogn-278-298"]);
    g.power("p1", runes.calm, 1);
    const action = { type: "activate" as const, card: "battlefield:0", ability: 0 };
    const before = g.state;
    g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    g.power("p1", runes.order, 1);
    g.act("p1", { ...action, power: ["calm", "order"] });
    settle(g);
    expect(g.state.players.p1.hand).toHaveLength(1);
  });
  it("keeps each player's limit separate, rejects off-turn use, and resets for the next own turn", () => {
    const g = setup({}, {}, [market, "ogn-278-298"]);
    const action = { type: "activate" as const, card: "battlefield:0", ability: 0 };
    g.power("p1", runes.fury, 2);
    g.act("p1", action);
    g.pass();
    g.power("p2", runes.mind, 2);
    const before = g.state;
    g.playerTwo.expectFailure(action);
    expect(g.state).toEqual(before);
    settle(g);
    end(g);
    g.power("p2", runes.mind, 2);
    g.act("p2", action);
    settle(g);
    expect(g.state.players.p2.battlefieldAbilitiesUsed).toEqual(["battlefield:0:0"]);
    end(g);
    g.power("p1", runes.fury, 2);
    g.act("p1", action);
    settle(g);
    expect(g.state.players.p1.battlefieldAbilitiesUsed).toEqual(["battlefield:0:0"]);
  });
  it("counts separate physical battlefields independently", () => {
    const g = setup({}, {}, [market, market]);
    g.power("p1", runes.fury, 4);
    for (const card of ["battlefield:0", "battlefield:1"]) {
      g.playerOne.activate(card, 0);
      settle(g);
    }
    expect(g.state.players.p1.hand).toHaveLength(2);
    expect(g.state.players.p1.battlefieldAbilitiesUsed).toEqual([
      "battlefield:0:0",
      "battlefield:1:0",
    ]);
  });
  it("retains ordinary activation timing rather than allowing a response", () => {
    const g = setup({ hand: [hidden] }, {}, [market, "ogn-278-298"]);
    g.power("p1", runes.fury, 2);
    fund(g, hidden);
    g.playerOne.play(g.id("p1", hidden, "hand"));
    const action = { type: "activate" as const, card: "battlefield:0", ability: 0 };
    const before = g.state;
    g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    settle(g);
    g.act("p1", action);
    settle(g);
    expect(g.state.players.p1.hand).toHaveLength(3);
  });
});
