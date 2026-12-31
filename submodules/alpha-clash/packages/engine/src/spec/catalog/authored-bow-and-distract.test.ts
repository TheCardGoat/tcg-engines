import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const bow = getCard("ac-ac5-054");
const bean = getCard("ac-ac5-036");
const victim: AcClashCard = {
  id: "bow-victim",
  name: "Victim",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 8,
  defense: 8,
};
const hero: AcContenderCard = {
  id: "bow-hero",
  name: "Avenging Guy, Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 1,
  defense: 9,
};
const rival: AcContenderCard = { ...hero, id: "bow-rival", name: "Rival" };
const resource: AcActionCard = {
  id: "bow-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const arrow = { ...resource, id: "bow-arrow", name: "Arrow Test" };
const distract: AcActionCard = {
  ...resource,
  id: "bow-distract",
  name: "Distract",
  effects: [
    {
      type: "distract",
      target: { type: "card", controller: "any", zones: ["clash"], chosen: true },
    },
  ],
};
const ready: AcActionCard = {
  ...resource,
  id: "bow-ready",
  name: "Ready",
  effects: [{ type: "ready", target: { type: "contender", controller: "friendly" } }],
};
function answer(game: Spec, id: string) {
  const choice = game.state.pendingChoices[0];
  if (!choice) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId: id });
}
function setup(attached = true, weapon = bow) {
  const game = Spec.fromFixture({
    definitions: [victim, hero, rival, resource, arrow, distract, ready],
    playerOne: {
      contender: hero,
      accessory: [weapon],
      resource: [resource, resource],
      hand: [distract, distract, ready, arrow, resource],
      deck: [resource, resource],
    },
    playerTwo: { contender: rival, clash: [victim] },
  });
  if (attached) game.playerOne.attach(weapon, game.playerOne.contender());
  return game;
}
it("Bow restricts attachment to an Avenging Guy Contender before charging", () => {
  const game = Spec.fromFixture({
    definitions: [resource, rival],
    playerOne: { contender: rival, accessory: [bow], resource: [resource] },
  });
  const before = structuredClone(game.state);
  expect(game.playerOne.attachFail(bow, game.playerOne.contender())).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("Bow chooses a Clash card when its host engages and applies -2 until turn end", () => {
  const game = setup();
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  answer(game, game.playerTwo.at(victim, "clash").instanceId);
  expect(game.playerTwo.atk(victim)).toBe(6);
  game.clashToDamage();
  game.playerOne.endTurn();
  expect(game.playerTwo.atk(victim)).toBe(8);
});
it("A distracted target gets -3 and cannot obstruct the next Obstruct Step", () => {
  const game = setup();
  game.playerOne.play(distract, game.playerTwo.at(victim, "clash"));
  game.playerTwo.passRound();
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  answer(game, game.playerTwo.at(victim, "clash").instanceId);
  expect(game.playerTwo.atk(victim)).toBe(5);
  game.playerTwo.passRound();
  const before = structuredClone(game.state);
  expect(game.playerTwo.obstructFail([victim])).toContain("Distracted");
  expect(game.state).toEqual(before);
  game.playerTwo.passRound();
  expect(game.playerTwo.at(victim, "clash").distracted).toBe(false);
  expect(game.playerTwo.at(victim, "clash").distractedThisTurn).toBe(true);
});
it("Distract history still gives -3 after its obstruction restriction expires", () => {
  const game = setup();
  game.playerOne.play(distract, game.playerTwo.at(victim, "clash"));
  game.playerTwo.passRound();
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  answer(game, game.playerTwo.at(victim, "clash").instanceId);
  game.clashToDamage();
  game.playerOne.play(ready);
  game.playerTwo.passRound();
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  answer(game, game.playerTwo.at(victim, "clash").instanceId);
  expect(game.playerTwo.atk(victim)).toBe(2);
  game.playerTwo.passRound();
  game.playerTwo.obstruct([victim]);
});
it("Repeated Distract is redundant and records only one application", () => {
  const game = setup(false);
  for (let n = 0; n < 2; n++) {
    game.playerOne.play(distract, game.playerTwo.at(victim, "clash"));
    game.playerTwo.passRound();
  }
  expect(game.state.moveLog.filter((log) => log.type === "effect.distract")).toHaveLength(1);
});
it("Distract and its history reset at the next turn", () => {
  const game = setup(false);
  game.playerOne.play(distract, game.playerTwo.at(victim, "clash"));
  game.playerTwo.passRound();
  game.playerOne.endTurn();
  expect(game.playerTwo.at(victim, "clash").distracted).toBe(false);
  expect(game.playerTwo.at(victim, "clash").distractedThisTurn).toBe(false);
});
it("The Bean's Enter distracts a chosen opposing ready Clash", () => {
  const game = Spec.fromFixture({
    definitions: [resource, victim],
    playerOne: { hand: [bean], resource: [resource, resource] },
    playerTwo: { clash: [victim] },
  });
  game.playerOne.play(bean, game.playerTwo.at(victim, "clash"));
  game.playerTwo.passRound();
  game.resolveTriggerTargets();
  expect(game.playerTwo.at(victim, "clash").distracted).toBe(true);
});
it("The Bean enters when only a friendly Clash exists and removes its illegal Enter effect", () => {
  const game = Spec.fromFixture({
    definitions: [resource, victim],
    playerOne: { hand: [bean], resource: [resource, resource], clash: [victim] },
  });
  game.playerOne.play(bean);
  game.playerTwo.passRound();
  expect(game.playerOne.zone(bean)).toBe("clashground");
  expect(game.playerOne.at(victim, "clash").distracted).not.toBe(true);
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.state.moveLog.some((entry) => entry.type === "trigger.illegal")).toBe(true);
});
it("Unattached Bow does not grant its engagement trigger", () => {
  const game = setup(false);
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("The Arrow observer draws on declaration and ignores unrelated names", () => {
  const game = setup(false);
  game.playerOne.play(resource);
  game.playerTwo.passRound();
  expect(game.state.deckOrder["player-one"]).toHaveLength(2);
  game.playerOne.play(arrow);
  expect(game.state.deckOrder["player-one"]).toHaveLength(1);
  game.playerTwo.passRound();
});
it("Bow's target choice and Distract history survive copying", () => {
  const game = setup();
  game.playerOne.play(distract, game.playerTwo.at(victim, "clash"));
  game.playerTwo.passRound();
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  const copy = Spec.fromState(structuredClone(game.state));
  answer(copy, copy.playerTwo.at(victim, "clash").instanceId);
  expect(copy.playerTwo.atk(victim)).toBe(5);
  expect(game.playerTwo.atk(victim)).toBe(8);
});

it("The verified Iconic Rare Bow has the same cost and executable engagement effect", () => {
  const iconic = getCard("ac-ac5-152");
  if (iconic.cardType !== "accessory" || iconic.subtype !== "contender-weapon")
    throw new Error("Wrong type");
  expect(iconic.cost).toEqual({ total: 2, pips: { green: 1 } });
  expect(iconic.attachCost).toEqual({ green: 1 });
  const game = setup(true, iconic);
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  answer(game, game.playerTwo.at(victim, "clash").instanceId);
  expect(game.playerTwo.atk(victim)).toBe(6);
});

it("Leaving play clears Distract and its object history", () => {
  const bounce: AcActionCard = {
    ...resource,
    id: "bow-bounce",
    effects: [
      {
        type: "returnToHand",
        target: { type: "card", controller: "opponent", zones: ["clash"], chosen: true },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [resource, victim, distract, bounce],
    playerOne: { hand: [distract, bounce] },
    playerTwo: { clash: [victim] },
  });
  const card = game.playerTwo.at(victim, "clash");
  game.playerOne.play(distract, card);
  game.playerTwo.passRound();
  game.playerOne.play(bounce, card);
  game.playerTwo.passRound();
  expect(game.zone(card)).toBe("hand");
  expect(card.distracted).toBe(false);
  expect(card.distractedThisTurn).toBe(false);
});
it("The Bean enters but cannot target an engaged opposing Clash", () => {
  const game = Spec.fromFixture({
    definitions: [resource, victim],
    playerOne: { hand: [bean], resource: [resource, resource] },
    playerTwo: { clash: [{ card: victim, ready: false }] },
  });
  game.playerOne.play(bean);
  game.playerTwo.passRound();
  expect(game.playerOne.zone(bean)).toBe("clashground");
  expect(game.playerTwo.at(victim, "clash").distracted).not.toBe(true);
  expect(game.state.pendingChoices).toHaveLength(0);
});
