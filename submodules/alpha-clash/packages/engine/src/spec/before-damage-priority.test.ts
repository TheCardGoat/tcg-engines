import { expect, it } from "vite-plus/test";
import { clashCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const fighter = clashCard({
  id: "priority-fixture",
  name: "Priority fixture",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
  abilities: [
    {
      kind: "activated",
      text: "Gain one health",
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
  ],
});
function fixture() {
  const g = Spec.fromFixture({
    definitions: [fighter],
    playerOne: { health: 20, clash: [fighter] },
    playerTwo: { health: 20, clash: [{ card: fighter, ready: false }] },
  });
  g.playerOne.attack(fighter, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.passRound();
  g.playerTwo.passRound();
  expect(g.state.clash?.step).toBe("beforeDamage");
  return g;
}
it("The attacker can activate before passing C6.1, but cannot reclaim priority by activating after the pass", () => {
  const g = fixture();
  g.run({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.at(fighter, "clash").instanceId,
    abilityIndex: 0,
  });
  expect(g.playerOne.health()).toBe(21);
  g.playerOne.passRound();
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state))),
    before = structuredClone(saved.state);
  expect(
    saved.fail({
      type: "activateAbility",
      playerId: "player-one",
      cardId: saved.playerOne.at(fighter, "clash").instanceId,
      abilityIndex: 0,
    }),
  ).toBeTruthy();
  expect(saved.state).toEqual(before);
  saved.playerTwo.passRound();
  expect(saved.state.clash).toBeNull();
});
it("The defender cannot use the attacker's initial C6.1 priority", () => {
  const g = fixture(),
    before = structuredClone(g.state);
  expect(
    g.fail({
      type: "activateAbility",
      playerId: "player-two",
      cardId: g.playerTwo.at(fighter, "clash").instanceId,
      abilityIndex: 0,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
