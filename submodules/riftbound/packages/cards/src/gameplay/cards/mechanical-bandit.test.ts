import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import { bandit, unit, small, settle } from "../testing/mechanical-bandit-ziggs.ts";

describe("Mechanical Bandit", () => {
  it.each([
    [small, unit, true],
    [unit, unit, true],
    [unit, small, false],
  ] as const)("draws its own lowest-Energy reveal including ties: %s vs %s", (own, enemy, wins) => {
    const g = new RiftboundTestEngine({
      p1: { deck: [own, unit], board: [{ cardId: bandit }] },
      p2: { deck: [unit, enemy, unit] },
    });
    const ownTop = g.state.players.p1.deck[0],
      ownNext = g.state.players.p1.deck[1],
      enemyTop = g.state.players.p2.deck[1];
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.cards[ownTop].zone).toBe("deck");
    g.playerTwo.endTurn();
    expect(g.state.chain.length).toBeGreaterThan(0);
    expect(
      applyAction(JSON.parse(JSON.stringify(g.state)), g.state.priority, { type: "pass" }).ok,
    ).toBe(true);
    settle(g);
    expect(g.state.players.p1.hand).toEqual(wins ? [ownTop, ownNext] : [ownNext]);
    expect(g.state.cards[ownTop].zone).toBe(wins ? "hand" : "deck");
    expect(g.state.players.p2.deck.at(-1)).toBe(enemyTop);
    expect(g.state.players.p2.hand).not.toContain(enemyTop);
    for (const card of [ownTop, enemyTop])
      expect(g.state.events.some((e) => e.type === "revealed" && e.card === card)).toBe(true);
  });
  it("draws its own reveal when the opponent has no card to reveal", () => {
    const g = new RiftboundTestEngine({
      p1: { deck: [small, unit], board: [{ cardId: bandit }] },
      p2: { deck: [unit] },
    });
    const own = g.state.players.p1.deck[0];
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    settle(g);
    expect(g.state.players.p1.hand).toContain(own);
    expect(g.state.players.p2.points).toBe(0);
  });
  it("does not draw a missing reveal or burn out from revealing an empty deck", () => {
    const g = new RiftboundTestEngine({
      p1: { deck: [], trash: [unit], board: [{ cardId: bandit }] },
      p2: { deck: [unit, small, unit] },
    });
    const enemy = g.state.players.p2.deck[1];
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    settle(g);
    expect(g.state.players.p1.hand).toHaveLength(1);
    expect(g.state.players.p2.deck.at(-1)).toBe(enemy);
    expect(g.state.players.p2.points).toBe(1); // Only the normal draw step burns out.
  });
});
