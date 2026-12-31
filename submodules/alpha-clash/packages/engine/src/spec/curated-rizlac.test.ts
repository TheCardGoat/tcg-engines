import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const rizlac = getCard("ac-ac3-013");
const body = clashCard({
  id: "rizlac-attacker",
  name: "Attacker",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
});
const bounce = action({
  id: "rizlac-bounce",
  name: "Return",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it.each([0, 1])("Rizlac ability %i cannot activate during the before-damage window", (ability) => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: {
      clash: [body],
      hand: ability === 0 ? [rizlac] : [],
      oblivion: ability === 1 ? [rizlac] : [],
      resource: [rizlac, rizlac],
    },
  });
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.passRound();
  g.playerTwo.passRound();
  expect(g.state.clash?.step).toBe("beforeDamage");
  const card = g.playerOne.at(rizlac, ability === 0 ? "hand" : "oblivion");
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(card, ability)).toContain("Primary Phase");
  expect(g.state).toEqual(before);
});
it.each([false, true])("Rizlac's discard toggles the Portal from %s during Primary", (open) => {
  const g = Spec.fromFixture({ portalOpen: open, playerOne: { hand: [rizlac] } });
  g.playerOne.activate(g.playerOne.hand(rizlac), 0);
  settle(g);
  expect(g.playerOne.zone(rizlac)).toBe("oblivion");
  expect(g.state.portalOpen).toBe(!open);
});
it.each([true, false])(
  "Rizlac's own return alone grants banishment on leaving (returned: %s)",
  (returned) => {
    const g = Spec.fromFixture({
      definitions: [bounce],
      playerOne: {
        hand: [bounce],
        resource: [rizlac, rizlac],
        ...(returned ? { oblivion: [rizlac] } : { clash: [rizlac] }),
      },
    });
    const card = g.playerOne.at(rizlac, returned ? "oblivion" : "clash");
    if (returned) {
      g.playerOne.activate(card, 1);
      settle(g);
      expect(g.playerOne.at(rizlac, "clash").ready).toBe(true);
    }
    const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
    saved.playerOne.play(bounce, saved.state.cards[card.instanceId]);
    settle(saved);
    expect(saved.state.cards[card.instanceId].zone).toBe(returned ? "banished" : "hand");
  },
);
it("Rizlac rejects an underfunded return without moving the card", () => {
  const g = Spec.fromFixture({ playerOne: { oblivion: [rizlac], resource: [rizlac] } });
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(g.playerOne.at(rizlac, "oblivion"), 1)).toBeTruthy();
  expect(g.state).toEqual(before);
});
