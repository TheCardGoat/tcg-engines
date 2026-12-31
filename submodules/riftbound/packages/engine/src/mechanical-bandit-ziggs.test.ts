import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const bandit = "rad-111-167",
  ziggs = "rad-112-167",
  unit = "ogn-219-298",
  small = "rad-097-167",
  gear = "sfd-095-221",
  rune = "ogn-166-298",
  bomb = "token:bomb";
const resources = () => Array.from({ length: 8 }, () => ({ cardId: rune }));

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
    const ownTop = g.playerOne.state.deck[0],
      ownNext = g.playerOne.state.deck[1],
      enemyTop = g.playerTwo.state.deck[1];
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(ownTop).zone).toBe("deck");
    g.playerTwo.endTurn();
    expect(g.state.chain.length).toBeGreaterThan(0);
    expect(
      applyAction(JSON.parse(JSON.stringify(g.state)), g.state.priority, { type: "pass" }).ok,
    ).toBe(true);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toEqual(wins ? [ownTop, ownNext] : [ownNext]);
    expect(g.card(ownTop).zone).toBe(wins ? "hand" : "deck");
    expect(g.playerTwo.state.deck.at(-1)).toBe(enemyTop);
    expect(g.playerTwo.state.hand).not.toContain(enemyTop);
    for (const card of [ownTop, enemyTop])
      expect(g.state.events.some((e) => e.type === "revealed" && e.card === card)).toBe(true);
  });
  it("draws its own reveal when the opponent has no card to reveal", () => {
    const g = new RiftboundTestEngine({
      p1: { deck: [small, unit], board: [{ cardId: bandit }] },
      p2: { deck: [unit] },
    });
    const own = g.playerOne.state.deck[0];
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toContain(own);
    expect(g.playerTwo.state.points).toBe(0);
  });
  it("does not draw a missing reveal or burn out from revealing an empty deck", () => {
    const g = new RiftboundTestEngine({
      p1: { deck: [], trash: [unit], board: [{ cardId: bandit }] },
      p2: { deck: [unit, small, unit] },
    });
    const enemy = g.playerTwo.state.deck[1];
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toHaveLength(1);
    expect(g.playerTwo.state.deck.at(-1)).toBe(enemy);
    expect(g.playerTwo.state.points).toBe(1); // Only the normal draw step burns out.
  });
});
describe("Ziggs, Explosive", () => {
  it.each([ziggs, "rad-112a-167"])("pays one Energy and exhausts to play a Bomb: %s", (cardId) => {
    const g = new RiftboundTestEngine({ p1: { board: [...resources(), { cardId }] } });
    const card = g.id("p1", cardId, "board"),
      action = { type: "activate" as const, card, ability: 0 };
    g.playerOne.expectFailure(action);
    g.playerOne.energy(1);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(card).ready).toBe(false);
    g.playerOne.expectFailure({ type: "chooseLocation", location: "p1:base" });
    const choice = { type: "chooseLocation" as const, location: "battlefield:1" as const };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", choice).ok).toBe(true);
    g.act("p1", choice);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(g.id("p1", bomb, "board"))).toMatchObject({
      location: "battlefield:1",
      ready: true,
    });
    g.playerOne.expectFailure(action);
  });
  it.each([false, true])(
    "can decline or sacrifice any friendly gear for +2 on defense: %s",
    (pay) => {
      const g = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: unit }, { cardId: gear }] },
          p2: { board: [{ cardId: ziggs, location: "battlefield:0" }, { cardId: gear }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const card = g.id("p2", ziggs, "board"),
        payment = g.id("p2", gear, "board");
      g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
      g.settle({ triggerOrder: "listed" });
      if (pay) {
        g.playerTwo.expectFailure({
          type: "chooseTargets",
          targets: [],
          costs: [[g.id("p1", gear, "board")]],
        });
        g.playerTwo.chooseTargets([], { costs: [[payment]] });
        expect(g.card(payment).zone).toBe("trash");
      } else g.playerTwo.chooseTargets([], { payCost: false });
      g.settle({ triggerOrder: "listed" });
      expect(g.might(card)).toBe(pay ? 6 : 4);
      expect(g.card(payment).zone).toBe(pay ? "trash" : "board");
    },
  );
});
