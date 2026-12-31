import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcAccessoryCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const plating = getCard("ac-ac7-033");
const resource: AcActionCard = {
  id: "plating-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "plating-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 4,
  defense: 3,
};
const rival: AcContenderCard = { ...hero, id: "plating-rival", name: "Rival", attack: 0 };
const victim: AcClashCard = {
  id: "plating-victim",
  name: "Victim",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 4,
};
const weapon: AcAccessoryCard = {
  id: "plating-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
  abilities: [],
};
function victory(
  held: AcAccessoryCard = weapon,
  attached = true,
  usePlating = true,
  card: AcClashCard = victim,
) {
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [hero, rival, resource, victim, held, card],
    playerOne: { contender: hero, accessory: [plating], resource: [resource, resource] },
    playerTwo: { contender: rival, clash: [card], accessory: [held] },
  });
  if (attached) game.playerTwo.attach(held, card);
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  if (usePlating) game.playerOne.attach(plating, game.playerOne.contender());
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  game.playerTwo.obstruct([card]);
  game.clashToDamage();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  return game;
}
it("Plating's holder sends the defeated Clash card's detached Weapon to Oblivion", () => {
  const game = victory();
  expect(game.playerTwo.zone(victim)).toBe("oblivion");
  expect(game.playerTwo.zone(weapon)).toBe("oblivion");
  expect(game.state.sentToOblivionThisTurn["player-two"]).toBe(1);
  expect(game.state.defeatedThisTurn).toHaveLength(1);
});
it("Victory does not send an unrelated unattached Weapon", () => {
  const game = victory(weapon, false);
  expect(game.playerTwo.zone(victim)).toBe("oblivion");
  expect(game.playerTwo.zone(weapon)).toBe("accessory");
});
it("An unattached Plating grants no Victory trigger", () => {
  const game = victory(weapon, true, false);
  expect(game.playerTwo.zone(victim)).toBe("oblivion");
  expect(game.playerTwo.zone(weapon)).toBe("accessory");
});
it("A surviving Clash card's Weapon is not sent", () => {
  const tough = { ...victim, id: "plating-tough", defense: 8 };
  const game = victory(weapon, true, true, tough);
  expect(game.playerTwo.zone(tough)).toBe("clash");
  expect(game.playerTwo.at(weapon, "clash").attachedTo).toBe(
    game.playerTwo.at(tough, "clash").instanceId,
  );
});
it("A protected Weapon stays in the Accessory Zone after defeat", () => {
  const guarded: AcAccessoryCard = {
    ...weapon,
    id: "plating-guarded",
    abilities: [
      {
        kind: "static",
        text: "This cannot be sent to Oblivion",
        moveGuard: { target: { type: "source" }, destinations: ["oblivion"] },
      },
    ],
  };
  const game = victory(guarded);
  expect(game.playerTwo.zone(victim)).toBe("oblivion");
  expect(game.playerTwo.zone(guarded)).toBe("accessory");
  expect(game.state.sentToOblivionThisTurn["player-two"]).toBe(0);
});
it("A Weapon removed by Defeat is not moved out of Banished by Victory", () => {
  const removed: AcClashCard = {
    ...victim,
    id: "plating-banish-weapon",
    abilities: [
      {
        kind: "triggered",
        text: "On Defeat, banish the friendly Weapon",
        trigger: { event: "defeated" },
        effects: [
          {
            type: "banish",
            target: { type: "card", controller: "friendly", cardTypes: ["accessory"] },
          },
        ],
      },
    ],
  };
  const game = victory(weapon, true, true, removed);
  expect(game.playerTwo.zone(removed)).toBe("oblivion");
  expect(game.playerTwo.zone(weapon)).toBe("banished");
});
it("Plating Enter sends its chosen non-token Clash and Tempers the Weapon", () => {
  const game = Spec.fromFixture({
    definitions: [resource, victim],
    playerOne: { hand: [plating], clash: [victim], resource: [resource, resource] },
  });
  const source = game.playerOne.play(plating, game.playerOne.at(victim, "clash"));
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.playerOne.zone(victim)).toBe("oblivion");
  expect(source.counters.temper ?? 0).toBe(0);
  const choice = game.state.pendingChoices[0]!;
  game.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: "yes",
  });
  expect(source.counters.temper).toBe(1);
  expect(game.state.sentToOblivionThisTurn["player-one"]).toBe(1);
  expect(game.state.defeatedThisTurn).toHaveLength(0);
});
it("A guarded send cannot pay Plating's Temper", () => {
  const guard: AcClashCard = {
    ...victim,
    id: "plating-send-guard",
    abilities: [
      {
        kind: "static",
        text: "This cannot be sent to Oblivion",
        moveGuard: { target: { type: "source" }, destinations: ["oblivion"] },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [resource, guard],
    playerOne: { hand: [plating], clash: [guard], resource: [resource, resource] },
  });
  const source = game.playerOne.play(plating, game.playerOne.at(guard, "clash"));
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.playerOne.zone(guard)).toBe("clash");
  expect(source.counters.temper ?? 0).toBe(0);
});
it("Plating cannot send an opposing Clash as its Enter payment", () => {
  const game = Spec.fromFixture({
    definitions: [resource, victim],
    playerOne: { hand: [plating], resource: [resource, resource] },
    playerTwo: { clash: [victim] },
  });
  const source = game.playerOne.play(plating);
  game.playerTwo.passRound();
  expect(game.playerOne.zone(plating)).toBe("accessory");
  expect(game.playerTwo.zone(victim)).toBe("clash");
  expect(source.counters.temper ?? 0).toBe(0);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Victory attachment snapshots persist through an earlier choice and a copied match", () => {
  const choosingVictim: AcClashCard = {
    ...victim,
    id: "plating-choice-victim",
    abilities: [
      {
        kind: "triggered",
        text: "On Defeat, choose a mode",
        trigger: { event: "defeated" },
        effects: [{ type: "chooseOne", options: [{ label: "Continue", effects: [] }] }],
      },
    ],
  };
  const game = victory(weapon, true, true, choosingVictim);
  expect(game.state.pendingChoices).toHaveLength(1);
  expect(game.playerTwo.zone(weapon)).toBe("clash");
  const copy = Spec.fromState(structuredClone(game.state));
  const choice = copy.state.pendingChoices[0];
  copy.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: "0",
  });
  expect(copy.playerTwo.zone(weapon)).toBe("oblivion");
  expect(game.playerTwo.zone(weapon)).toBe("clash");
});

it("Plating enters but cannot send a token Clash card for Temper", () => {
  const maker: AcActionCard = {
    ...resource,
    id: "plating-token-maker",
    effects: [
      {
        type: "createTokens",
        amount: 1,
        token: {
          name: "Plating token",
          affiliation: "harbinger",
          cardType: "clash",
          attack: 1,
          defense: 4,
        },
      },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [resource, maker],
    playerOne: { hand: [plating, maker], resource: [resource, resource] },
  });
  game.playerOne.play(maker);
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  const token = Object.values(game.state.cards).find((card) => card.isToken);
  if (!token) throw new Error("Missing token");
  const source = game.playerOne.play(plating);
  game.playerTwo.passRound();
  expect(game.playerOne.zone(plating)).toBe("accessory");
  expect(token.zone).toBe("clash");
  expect(source.counters.temper ?? 0).toBe(0);
  expect(game.state.pendingChoices).toHaveLength(0);
});
it("Each Victory retains only that defeated Clash card's Weapon", () => {
  const secondVictim = { ...victim, id: "plating-second-victim", name: "Second victim" };
  const secondWeapon: AcAccessoryCard = {
    ...weapon,
    id: "plating-second-weapon",
    name: "Second Weapon",
  };
  const spare: AcAccessoryCard = { ...weapon, id: "plating-spare-weapon", name: "Spare" };
  const game = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [hero, rival, resource, victim, secondVictim, weapon, secondWeapon, spare],
    playerOne: { contender: hero, accessory: [plating], resource: [resource, resource] },
    playerTwo: {
      contender: rival,
      clash: [victim, secondVictim],
      accessory: [weapon, secondWeapon, spare],
    },
  });
  game.playerTwo.attach(weapon, victim);
  game.playerTwo.attach(secondWeapon, secondVictim);
  game.playerTwo.endTurn();
  game.playerOne.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  game.playerOne.attach(plating, game.playerOne.contender());
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  game.playerTwo.passRound();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  game.playerTwo.obstruct([victim, secondVictim]);
  game.clashToDamage();
  game.resolveTriggerOrder();
  game.resolveTriggerTargets();
  expect(game.playerTwo.zone(victim)).toBe("oblivion");
  expect(game.playerTwo.zone(secondVictim)).toBe("oblivion");
  expect(game.playerTwo.zone(weapon)).toBe("oblivion");
  expect(game.playerTwo.zone(secondWeapon)).toBe("oblivion");
  expect(game.playerTwo.zone(spare)).toBe("accessory");
  expect(game.state.sentToOblivionThisTurn["player-two"]).toBe(2);
});
