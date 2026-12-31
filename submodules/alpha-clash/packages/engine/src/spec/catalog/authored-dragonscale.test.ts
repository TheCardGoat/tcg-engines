import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const armor = getCard("ac-ac4-053");
const hero: AcContenderCard = {
  id: "armor-hero",
  name: "Khagan, Armor Fixture",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const other: AcContenderCard = { ...hero, id: "armor-other", name: "Other Contender" };
const ally: AcClashCard = {
  id: "armor-ally",
  name: "Ally",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 5,
  defense: 5,
};
const late: AcClashCard = { ...ally, id: "armor-late", name: "Late Ally" };
const resource: AcActionCard = {
  id: "armor-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const loss: AcActionCard = {
  ...resource,
  id: "armor-loss",
  name: "Lose Health",
  effects: [{ type: "loseHealth", controller: "opponent", amount: 2 }],
};
const zero: AcActionCard = {
  ...loss,
  id: "armor-zero",
  name: "Lose Zero",
  effects: [{ type: "loseHealth", controller: "opponent", amount: 0 }],
};
const damage: AcActionCard = {
  ...resource,
  id: "armor-damage",
  name: "Damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "opponent" },
      amount: 2,
      damageType: "non-clash",
    },
  ],
};
const pay: AcActionCard = {
  ...resource,
  id: "armor-pay",
  name: "Pay Health",
  subtype: "quick",
  counterTags: ["counter-play"],
  cost: { total: 1, pips: { black: 1 } },
  healthCostReduction: { max: 1, color: "black" },
};
const selfLoss: AcActionCard = {
  ...loss,
  id: "armor-self-loss",
  name: "Self Loss",
  effects: [{ type: "loseHealth", controller: "friendly", amount: 2 }],
};
const remove: AcActionCard = {
  ...resource,
  id: "armor-remove",
  name: "Remove Armor",
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        controller: "opponent",
        zones: ["accessory"],
      },
    },
  ],
};
const lossAndRemove: AcActionCard = {
  ...resource,
  id: "armor-loss-and-remove",
  name: "Lose Health Then Remove Armor",
  effects: [...loss.effects, ...remove.effects],
};
function setup(attached = true, defense = 0) {
  const g = Spec.fromFixture({
    definitions: [
      { ...hero, defense },
      other,
      ally,
      late,
      resource,
      loss,
      zero,
      damage,
      pay,
      selfLoss,
      remove,
      lossAndRemove,
    ],
    playerOne: {
      contender: { ...hero, defense },
      accessory: [armor],
      clash: [ally],
      hand: [late, selfLoss, pay],
      resource: Array.from({ length: 6 }, () => resource),
    },
    playerTwo: {
      contender: other,
      clash: [ally],
      hand: [loss, loss, zero, damage, damage, resource, selfLoss, remove, lossAndRemove],
    },
  });
  if (attached) g.playerOne.attach(armor, g.playerOne.contender());
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function opponentTurn(g: Spec) {
  g.playerOne.endTurn();
  settle(g);
  expect(g.state.activePlayer).toBe("player-two");
  g.playerTwo.turn("skip");
}
function play(g: Spec, action: AcActionCard) {
  g.playerTwo.play(action);
  settle(g);
}
function assertBuff(g: Spec, bonus: number) {
  expect(g.playerOne.dfn(g.playerOne.contender())).toBe(bonus);
  expect(g.playerOne.dfn(g.playerOne.at(ally, "clash"))).toBe(5 + bonus);
  expect(g.playerOne.atk(g.playerOne.at(ally, "clash"))).toBe(5);
  expect(g.playerTwo.dfn(g.playerTwo.at(ally, "clash"))).toBe(5);
}

it("Dragonscale Armor attaches only to a Khagan Contender", () => {
  const g = setup(false);
  expect(g.playerOne.attachFail(armor, g.playerOne.at(ally, "clash"))).toBeTruthy();
  const wrong = Spec.fromFixture({
    definitions: [other, resource],
    playerOne: {
      contender: other,
      accessory: [armor],
      resource: Array.from({ length: 2 }, () => resource),
    },
  });
  expect(wrong.playerOne.attachFail(armor, wrong.playerOne.contender())).toBeTruthy();
  g.playerOne.attach(armor, g.playerOne.contender());
  expect(g.playerOne.at(armor, "accessory").attachedTo).toBe(g.playerOne.contender().instanceId);
});
it.each([loss, damage])(
  "Dragonscale Armor grants defense after $name on the opponent's turn",
  (action) => {
    const g = setup();
    opponentTurn(g);
    play(g, action);
    expect(g.playerOne.health()).toBe(28);
    assertBuff(g, 1);
  },
);
it("Dragonscale Armor responds to health paid for a Quick Action", () => {
  const g = setup();
  opponentTurn(g);
  g.playerTwo.play(resource);
  g.run({
    type: "respond",
    playerId: "player-one",
    cardId: g.playerOne.at(pay, "hand").instanceId,
    healthReduction: 1,
  });
  settle(g);
  expect(g.playerOne.health()).toBe(29);
  assertBuff(g, 1);
});
it("Dragonscale Armor ignores losses on its controller's turn", () => {
  const g = setup();
  g.playerOne.play(selfLoss);
  settle(g);
  expect(g.playerOne.health()).toBe(28);
  assertBuff(g, 0);
});
it("Dragonscale Armor ignores zero health loss", () => {
  const g = setup();
  opponentTurn(g);
  play(g, zero);
  expect(g.playerOne.health()).toBe(30);
  assertBuff(g, 0);
});
it("Dragonscale Armor ignores damage fully absorbed by Contender defense", () => {
  const g = setup(true, 2);
  opponentTurn(g);
  play(g, damage);
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerOne.dfn(g.playerOne.at(ally, "clash"))).toBe(5);
});
it("Unattached Dragonscale Armor ignores health loss", () => {
  const g = setup(false);
  opponentTurn(g);
  play(g, loss);
  assertBuff(g, 0);
});
it("Dragonscale Armor ignores the other Contender's health loss", () => {
  const g = setup();
  opponentTurn(g);
  play(g, selfLoss);
  expect(g.playerTwo.health()).toBe(28);
  assertBuff(g, 0);
});
it("Dragonscale Armor's separate health-loss events stack and expire at turn end", () => {
  const g = setup();
  opponentTurn(g);
  play(g, loss);
  play(g, loss);
  assertBuff(g, 2);
  g.playerTwo.endTurn();
  settle(g);
  assertBuff(g, 0);
});
it("Dragonscale Armor grants defense after actual clash damage", () => {
  const g = setup();
  opponentTurn(g);
  g.playerTwo.attack(g.playerTwo.at(ally, "clash"), g.playerOne.contender());
  g.clashToDamage();
  settle(g);
  expect(g.playerOne.health()).toBe(25);
  assertBuff(g, 1);
});
it("Dragonscale Armor's grants survive source removal but later loss does not grant again", () => {
  const g = setup();
  opponentTurn(g);
  play(g, loss);
  assertBuff(g, 1);
  play(g, remove);
  assertBuff(g, 1);
  expect(g.zone(g.playerOne.at(armor, "oblivion"))).toBe("oblivion");
  play(g, loss);
  assertBuff(g, 1);
});
it("Dragonscale Armor and its granted defense survive saved-state copies", () => {
  const g = setup();
  opponentTurn(g);
  const copy = Spec.fromState(structuredClone(g.state));
  play(copy, loss);
  assertBuff(copy, 1);
  const copiedGrant = Spec.fromState(structuredClone(copy.state));
  assertBuff(copiedGrant, 1);
  expect(g.playerOne.health()).toBe(30);
  assertBuff(g, 0);
});

it("Dragonscale Armor remembers the health-losing Contender when removed before its trigger resolves", () => {
  const g = setup();
  opponentTurn(g);
  play(g, lossAndRemove);
  expect(g.playerOne.health()).toBe(28);
  expect(g.playerOne.at(armor, "oblivion").attachedTo).toBeUndefined();
  assertBuff(g, 1);
});
