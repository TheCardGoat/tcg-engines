import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const contender: AcContenderCard = {
  id: "health-contender",
  name: "Health contender",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const defended: AcContenderCard = {
  ...contender,
  id: "health-defended",
  defense: 2,
  abilities: [
    {
      kind: "triggered",
      text: "Draw when damaged",
      trigger: { event: "contenderDamaged" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
function action(id: string, effects: AcActionCard["effects"]): AcActionCard {
  return {
    id,
    name: id,
    cardType: "action",
    subtype: "basic",
    colors: [],
    cost: { total: 0 },
    effects,
  };
}
const white = { ...action("health-white", []), colors: ["white"] as const };
const heal = action("health-heal", [{ type: "gainHealth", controller: "friendly", amount: 1 }]);
const healOther = action("health-heal-other", [
  {
    type: "gainHealth",
    controller: "friendly",
    target: { type: "contender", controller: "opponent" },
    amount: 2,
  },
]);
const lose = action("health-lose", [{ type: "loseHealth", controller: "friendly", amount: 3 }]);
const valen = getCard("ac-ac7-084");
function spent(game: Spec): number {
  return Object.values(game.state.cards).filter(
    (c) => c.controller === "player-one" && c.zone === "resource" && !c.ready,
  ).length;
}

it("Valen costs five resources with three white after two separate health gains, despite later health loss", () => {
  const game = Spec.fromFixture({
    definitions: [contender, heal, lose, white],
    playerOne: {
      contender,
      health: 27,
      hand: [heal, heal, lose, valen],
      resource: [white, white, white, heal, heal],
    },
  });
  game.playerOne.play(heal);
  game.playerTwo.passRound();
  expect(game.playerOne.playFail(valen)).toBeTruthy();
  game.playerOne.play(heal);
  game.playerTwo.passRound();
  game.playerOne.play(lose);
  game.playerTwo.passRound();
  expect(game.playerOne.health()).toBe(26);
  const played = game.playerOne.play(valen);
  game.playerTwo.passRound();
  expect(game.zone(played)).toBe("clash");
  expect(spent(game)).toBe(5);
});

it.each([30, 29])("Valen does not count health above maximum: starting health %i", (health) => {
  const game = Spec.fromFixture({
    definitions: [contender, heal, white],
    playerOne: {
      contender,
      health,
      hand: [heal, heal, valen],
      resource: [white, white, white, heal, heal],
    },
  });
  game.playerOne.play(heal);
  game.playerTwo.passRound();
  game.playerOne.play(heal);
  game.playerTwo.passRound();
  expect(game.playerOne.playFail(valen)).toBeTruthy();
  expect(spent(game)).toBe(0);
});

it("Valen requires three white resources even when total resources suffice", () => {
  const game = Spec.fromFixture({
    definitions: [contender, heal, white],
    playerOne: {
      contender,
      health: 20,
      hand: [heal, heal, valen],
      resource: [white, white, heal, heal, heal],
    },
  });
  game.playerOne.play(heal);
  game.playerTwo.passRound();
  game.playerOne.play(heal);
  game.playerTwo.passRound();
  expect(game.playerOne.playFail(valen)).toBeTruthy();
  expect(spent(game)).toBe(0);
});

it("Targeted health gain credits its recipient, not the effect's controller", () => {
  const game = Spec.fromFixture({
    definitions: [contender, healOther, white],
    playerOne: {
      contender,
      health: 20,
      hand: [healOther, valen],
      resource: [white, white, white, healOther, healOther],
    },
    playerTwo: {
      contender,
      health: 20,
      hand: [valen],
      resource: [white, white, white, healOther, healOther],
    },
  });
  game.playerOne.play(healOther);
  game.playerTwo.passRound();
  expect(game.playerTwo.health()).toBe(22);
  expect(game.playerOne.playFail(valen)).toBeTruthy();
  expect(game.state.healthGainedThisTurn).toEqual({ "player-one": 0, "player-two": 2 });
});

it("Valen's health threshold resets each turn and survives a copied state within the turn", () => {
  const game = Spec.fromFixture({
    definitions: [contender, heal, white],
    playerOne: {
      contender,
      health: 20,
      hand: [heal, heal, valen],
      resource: [white, white, white, heal, heal],
    },
  });
  game.playerOne.play(heal);
  game.playerTwo.passRound();
  game.playerOne.play(heal);
  game.playerTwo.passRound();
  const copy = Spec.fromState(structuredClone(game.state));
  copy.playerOne.play(valen);
  copy.playerTwo.passRound();
  expect(spent(copy)).toBe(5);
  game.playerOne.endTurn();
  game.playerTwo.turn("skip");
  game.playerTwo.endTurn();
  game.playerOne.turn("skip");
  expect(game.playerOne.playFail(valen)).toBeTruthy();
});

it.each([1, 2, 3])(
  "Only damage beyond Contender defense causes damage triggers and dealer totals: assigned %i",
  (amount) => {
    const hit = action(`health-hit-${amount}`, [
      {
        type: "dealDamage",
        target: { type: "contender", controller: "opponent" },
        amount,
        damageType: "non-clash",
      },
    ]);
    const game = Spec.fromFixture({
      definitions: [hit, defended],
      playerOne: { hand: [hit] },
      playerTwo: { contender: defended },
    });
    const before = game.playerTwo.handCount();
    game.playerOne.play(hit);
    game.playerTwo.passRound();
    const dealt = Math.max(0, amount - 2);
    expect(game.playerTwo.health()).toBe(30 - dealt);
    expect(game.playerTwo.handCount()).toBe(before + (dealt > 0 ? 1 : 0));
    expect(game.state.nonClashDamageDealtByPlayer["player-one"]).toBe(dealt);
  },
);

it.each([1, 3])(
  "Recover gains health and enables Valen only when clash damage was dealt: assigned %i",
  (attack) => {
    const fighter: AcClashCard = {
      id: "health-recover",
      name: "Recover fighter",
      cardType: "clash",
      colors: [],
      cost: { total: 0 },
      attack,
      defense: 5,
      keywordValues: { recover: 2 },
    };
    const game = Spec.fromFixture({
      definitions: [contender, defended, fighter, white, heal],
      playerOne: {
        contender,
        health: 20,
        hand: [valen],
        clash: [fighter],
        resource: [white, white, white, heal, heal],
      },
      playerTwo: { contender: defended },
    });
    game.playerOne.attack(fighter, game.playerTwo.contender());
    game.clashToDamage();
    expect(game.playerOne.health()).toBe(attack > 2 ? 22 : 20);
    if (attack > 2) {
      game.playerOne.play(valen);
      game.playerTwo.passRound();
      expect(spent(game)).toBe(5);
    } else expect(game.playerOne.playFail(valen)).toBeTruthy();
  },
);

it.each([2, 5])(
  "Breakthrough damage runs Recover only for damage beyond defense: attacker %i",
  (attack) => {
    const fighter: AcClashCard = {
      id: "health-breakthrough",
      name: "Breakthrough fighter",
      cardType: "clash",
      colors: [],
      cost: { total: 0 },
      attack,
      defense: 5,
      keywords: ["breakthrough"],
      keywordValues: { recover: 2 },
    };
    const blocker: AcClashCard = {
      ...fighter,
      id: "health-blocker",
      name: "Blocker",
      attack: 0,
      defense: 1,
      keywords: [],
      keywordValues: {},
    };
    const game = Spec.fromFixture({
      definitions: [contender, defended, fighter, blocker],
      playerOne: { contender, health: 20, clash: [fighter] },
      playerTwo: { contender: defended, clash: [blocker] },
    });
    game.playerOne.attack(fighter, game.playerTwo.contender());
    game.playerTwo.passRound();
    game.playerTwo.obstruct([blocker]);
    game.clashToDamage();
    expect(game.playerOne.health()).toBe(attack > 3 ? 24 : 22);
    expect(game.playerTwo.health()).toBe(30 - Math.max(0, attack - 3));
    expect(game.state.healthGainedThisTurn["player-one"]).toBe(attack > 3 ? 4 : 2);
  },
);
