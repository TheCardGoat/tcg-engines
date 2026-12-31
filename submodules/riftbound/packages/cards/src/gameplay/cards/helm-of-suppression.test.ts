import { describe, expect, it } from "vitest";
import { applyAction } from "../../../../engine/src/index.ts";

import {
  researchers,
  helm,
  formula,
  dredge,
  fury,
  calm,
  setup,
  settle,
  empower,
  empowerEnemyHelms,
} from "../testing/empowered-spell-costs.ts";

describe("Helm of Suppression", () => {
  it.each([false, true])("adds Energy and, while Empowered, any-domain Power (%s)", (active) => {
    const g = setup(
      { hand: [dredge], board: [{ cardId: formula }] },
      { board: [{ cardId: helm }] },
    );
    if (active) empowerEnemyHelms(g);
    g.energy("p1", 2);
    const action = { type: "play" as const, card: g.id("p1", dredge, "hand") };
    g.playerOne.expectFailure(action);
    g.energy("p1", 1);
    if (active) {
      g.playerOne.expectFailure(action);
      g.power("p1", fury);
    }
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("does not tax its controller's spells", () => {
    const g = setup({ hand: [dredge], board: [{ cardId: helm }] });
    g.energy("p1", 4);
    g.power("p1", calm);
    g.playerOne.activate(g.id("p1", helm, "board"), 0);
    settle(g);
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", dredge, "hand"));
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("stacks independent empowered copies", () => {
    const g = setup(
      { hand: [dredge], board: [{ cardId: formula }, { cardId: formula }] },
      { board: [{ cardId: helm }, { cardId: helm }] },
    );
    empowerEnemyHelms(g);
    g.energy("p1", 4);
    g.power("p1", fury, 2);
    g.playerOne.play(g.id("p1", dredge, "hand"));
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("applies increases before Researchers discounts", () => {
    const g = setup(
      { hand: [dredge], board: [{ cardId: researchers }, { cardId: formula }] },
      { board: [{ cardId: helm }] },
    );
    empower(g, g.id("p1", researchers, "board"));
    empowerEnemyHelms(g);
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", dredge, "hand"));
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
  });
});
