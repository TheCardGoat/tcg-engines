import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { effectiveKeywords } from "../index.ts";
import { Spec } from "../testing/index.ts";
const war = getCard("ac-ac2-098");
const red = getCard("ac-ac2-112");
const body = clashCard({
  id: "legion-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
});
const lose = action({
  id: "legion-lose",
  name: "Lose one",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "loseHealth", controller: "friendly", amount: 1 }],
});
const heal = action({
  id: "legion-heal",
  name: "Heal one",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
});
const maker = action({
  id: "legion-maker",
  name: "Tokens",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "createTokens",
      controller: "any",
      amount: 1,
      token: { name: "War Minion", cardType: "clash", attack: 1, defense: 1 },
    },
  ],
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it("War counts earlier Clash attacks while its thirty-health grant was inactive", () => {
  const g = Spec.fromFixture({
    definitions: [body, lose],
    playerOne: { contender: war, health: 31, clash: [body, body], hand: [lose], deck: [red, red] },
  });
  const [first, second] = g.playerOne.instances(body);
  g.playerOne.attack(first, g.playerTwo.contender());
  g.clashToDamage();
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  g.playerOne.play(lose);
  settle(g);
  expect(g.playerOne.health()).toBe(30);
  g.playerOne.attack(second, g.playerTwo.contender());
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
});
it("War's third Clash attack does not grant another draw", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { contender: war, clash: [body, body, body], deck: [red, red] },
  });
  for (const [index, card] of g.playerOne.instances(body).entries()) {
    g.playerOne.attack(card, g.playerTwo.contender());
    g.clashToDamage();
    settle(g);
    expect(g.playerOne.handCount()).toBe(index === 0 ? 0 : 1);
  }
});
it("War buffs only friendly Clash tokens and removes the ten-health bonus immediately after healing", () => {
  const g = Spec.fromFixture({
    definitions: [body, maker, heal],
    playerOne: { contender: war, health: 10, clash: [body], hand: [maker, heal] },
  });
  g.playerOne.play(maker);
  settle(g);
  const tokens = Object.values(g.state.cards).filter((c) => c.isToken && c.zone === "clash");
  for (const token of tokens) {
    const friendly = token.controller === "player-one";
    expect(g.atk(token)).toBe(friendly ? 2 : 1);
    expect(effectiveKeywords(g.state, token.instanceId).includes("breakthrough")).toBe(friendly);
  }
  expect(g.playerOne.atk(body)).toBe(1);
  g.playerOne.play(heal);
  settle(g);
  expect(g.playerOne.health()).toBe(11);
  for (const token of tokens) {
    expect(g.atk(token)).toBe(1);
    expect(effectiveKeywords(g.state, token.instanceId)).not.toContain("breakthrough");
  }
});
