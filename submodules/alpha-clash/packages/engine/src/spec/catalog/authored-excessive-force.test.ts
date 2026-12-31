import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcContenderCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const force = getCard("ac-ac7-068");
const resource: AcActionCard = {
  id: "force-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const other = { ...resource, id: "force-other", name: "Other" };
const third = { ...resource, id: "force-third", name: "Third" };
const fourth = { ...resource, id: "force-fourth", name: "Fourth" };
const hero: AcContenderCard = {
  id: "force-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 2,
  defense: 2,
};
const rival: AcContenderCard = { ...hero, id: "force-rival", name: "Rival", attack: 3, defense: 1 };
const helper: AcClashCard = {
  id: "force-helper",
  name: "Helper",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 5,
};
function damage(amount: number): AcActionCard {
  return {
    ...resource,
    id: `force-damage-${amount}`,
    name: "Damage",
    effects: [
      {
        type: "dealDamage",
        target: { type: "contender", controller: "any", chosen: true },
        damageType: "non-clash",
        amount,
      },
    ],
  };
}
function attached(cards: readonly AcActionCard[] = [], resources = 2) {
  const game = Spec.fromFixture({
    definitions: [resource, other, third, fourth, hero, rival, helper, ...cards],
    playerOne: {
      contender: hero,
      accessory: [force],
      resource: Array.from({ length: resources }, () => resource),
      hand: cards,
      deck: [resource, other, third, fourth],
      clash: [helper],
    },
    playerTwo: { contender: rival, deck: [other, third, fourth] },
  });
  game.playerOne.attach(force, game.playerOne.contender());
  return game;
}
it("Excessive Force uses the printed GG attach cost", () => {
  if (force.cardType !== "accessory" || force.subtype !== "contender-weapon")
    throw new Error("Wrong type");
  expect(force.attachCost).toEqual({ green: 2 });
  const game = attached();
  expect(
    Object.values(game.state.cards).filter((card) => card.zone === "resource" && !card.ready),
  ).toHaveLength(2);
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(4);
});
it.each([0, 1])("Attaching cannot pay GG with only %s green resources", (count) => {
  const game = Spec.fromFixture({
    definitions: [resource],
    playerOne: { accessory: [force], resource: Array.from({ length: count }, () => resource) },
  });
  const before = structuredClone(game.state);
  expect(game.playerOne.attachFail(force, game.playerOne.contender())).toBeTruthy();
  expect(game.state).toEqual(before);
});
it.each([0, 2, 3, 5])(
  "Excessive Force diminishes only non-clash health lost for %s assigned damage",
  (amount) => {
    const spell = damage(amount);
    const game = attached([spell]);
    game.playerOne.play(spell, game.playerOne.contender());
    game.playerTwo.passRound();
    const lost = Math.max(0, amount - 2);
    expect(game.playerOne.health()).toBe(30 - lost);
    const milled = Object.values(game.state.cards).filter(
      (card) =>
        card.owner === "player-one" &&
        card.zone === "oblivion" &&
        [resource.id, other.id, third.id, fourth.id].includes(card.definitionId),
    );
    expect(milled).toHaveLength(lost);
    expect(game.state.deckOrder["player-one"]).toHaveLength(4 - lost);
    expect(game.state.deckOrder["player-two"]).toHaveLength(3);
  },
);
it("Brutal adds one clash damage; incoming counterstrike diminishes its holder's deck", () => {
  const game = attached();
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  game.playerTwo.passRound();
  game.clashToDamage();
  expect(game.playerTwo.health()).toBe(26);
  expect(game.playerOne.health()).toBe(29);
  expect(game.state.deckOrder["player-one"]).toHaveLength(3);
  expect(game.playerOne.at(resource, "oblivion").zone).toBe("oblivion");
  expect(game.state.deckOrder["player-two"]).toHaveLength(3);
});
it("Damage to the other Contender does not diminish the weapon holder's deck", () => {
  const spell = damage(4);
  const game = attached([spell]);
  game.playerOne.play(spell, game.playerTwo.contender());
  game.playerTwo.passRound();
  expect(game.playerTwo.health()).toBe(27);
  expect(game.state.deckOrder["player-one"]).toHaveLength(4);
});
it("Unattached Excessive Force grants no stats, Brutal, or damage trigger", () => {
  const spell = damage(4);
  const game = Spec.fromFixture({
    definitions: [spell, resource, hero, rival],
    playerOne: { contender: hero, accessory: [force], hand: [spell], deck: [resource, resource] },
    playerTwo: { contender: rival },
  });
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(2);
  game.playerOne.play(spell, game.playerOne.contender());
  game.playerTwo.passRound();
  expect(game.playerOne.health()).toBe(28);
  expect(game.state.deckOrder["player-one"]).toHaveLength(2);
});
it("End of its controller's turn detaches Excessive Force and ends its grants", () => {
  const game = attached();
  game.playerOne.endTurn();
  expect(game.playerOne.at(force, "accessory").attachedTo).toBeUndefined();
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(2);
});
it("Manual detach ends the damage-trigger grant", () => {
  const spell = damage(4);
  const game = attached([spell], 4);
  game.playerOne.detach(force);
  game.playerOne.play(spell, game.playerOne.contender());
  game.playerTwo.passRound();
  expect(game.playerOne.health()).toBe(28);
  expect(game.state.deckOrder["player-one"]).toHaveLength(4);
});
it("Copied attached weapons retain damage grants", () => {
  const spell = damage(4);
  const game = attached([spell]);
  const copy = Spec.fromState(structuredClone(game.state));
  copy.playerOne.play(spell, copy.playerOne.contender());
  copy.playerTwo.passRound();
  expect(copy.state.deckOrder["player-one"]).toHaveLength(2);
  expect(game.state.deckOrder["player-one"]).toHaveLength(4);
});
