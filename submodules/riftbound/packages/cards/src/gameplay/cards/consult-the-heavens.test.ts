import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword, might } from "../../../../engine/src/index.ts";
import { consult, unit, rune, setup, settle } from "../testing/radiance-calm-spells.ts";

describe("Consult the Heavens", () => {
  it("grants Shield that increases Might during defense", () => {
    const spell = "rad-025-167",
      attacker = "ogn-088-298",
      defender = "ogn-219-298",
      rune = "ogn-042-298";
    const g = new RiftboundTestEngine({
      p1: { hand: [spell], board: [{ cardId: rune }, { cardId: attacker }] },
      p2: { board: [{ cardId: defender, location: "battlefield:0" }] },
    });
    const target = g.id("p2", defender),
      before = might(g.state, g.state.cards[target]);
    g.energy("p1", 1);
    g.playerOne.play(g.id("p1", spell), { targets: [[target]] });
    settle(g);
    g.playerOne.chooseCards([]);
    settle(g);
    g.playerOne.move([g.id("p1", attacker)], "battlefield:0");
    expect(might(g.state, g.state.cards[target])).toBe(before + 2);
  });
  it.each([false, true])("grants temporary Shield then predicts, recycling=%s", (recycle) => {
    const g = setup(),
      target = g.id("p2", unit, "board"),
      top = g.state.players.p1.deck[0];
    g.energy("p1", 1);
    g.playerOne.play(g.id("p1", consult, "hand"), { targets: [[target]] });
    settle(g);
    expect(keyword(g.state, g.state.cards[target], "shield")).toBe(2);
    expect(g.state.prompt).toMatchObject({ type: "cards", reason: "predict", options: [top] });
    const action = { type: "chooseCards" as const, cards: recycle ? [top] : [] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.players.p1.deck[0] === top).toBe(!recycle);
    g.playerOne.endTurn();
    expect(keyword(g.state, g.state.cards[target], "shield")).toBe(0);
  });
});
