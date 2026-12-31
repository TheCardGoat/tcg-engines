import { red } from "./nexus-helpers.ts";
import { expect, it } from "vite-plus/test";
import { action, clashground, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const city = getCard("ac-ac2-100");
const areson = getCard("ac-ac7-148");
const resource = getCard("ac-ac1-019");
const replacement = clashground({
  id: "utility-replacement",
  name: "New ground",
  colors: [],
  cost: { total: 0 },
  abilities: [],
});
const bounce = action({
  id: "utility-bounce",
  name: "Return ground",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clashground"], chosen: true } },
  ],
});
const destroy = action({
  id: "utility-destroy",
  name: "Defeat ally",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [{ type: "defeat", target: { type: "card", zones: ["clash"], chosen: true } }],
});
const send = action({
  ...destroy,
  id: "utility-send",
  name: "Send ally",
  effects: [{ type: "sendToOblivion", target: { type: "card", zones: ["clash"], chosen: true } }],
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function tokens(g: Spec) {
  return Object.values(g.state.cards).filter((c) => c.isToken && c.zone === "clash");
}
it.each(["replacement", "return"])(
  "San Francisco buffs both Contenders, then draws for its controller on %s",
  (method) => {
    const g = Spec.fromFixture({
      definitions: [replacement, bounce],
      playerOne: {
        hand: [city, replacement, bounce],
        resource: [red],
        deck: [resource, resource],
      },
      playerTwo: { deck: [resource] },
    });
    const before = [
      g.playerOne.atk(g.playerOne.contender()),
      g.playerTwo.atk(g.playerTwo.contender()),
    ];
    g.playerOne.play(city);
    settle(g);
    expect(g.playerOne.handCount()).toBe(2);
    expect(g.playerOne.atk(g.playerOne.contender())).toBe(before[0] + 1);
    expect(g.playerTwo.atk(g.playerTwo.contender())).toBe(before[1] + 1);
    if (method === "replacement") g.playerOne.play(replacement);
    else g.playerOne.play(bounce, g.playerOne.at(city, "clashground"));
    settle(g);
    expect(g.state.deckOrder["player-one"]).toHaveLength(1);
    expect(g.state.deckOrder["player-two"]).toHaveLength(1);
    expect(g.playerOne.atk(g.playerOne.contender())).toBe(before[0]);
    expect(g.playerTwo.atk(g.playerTwo.contender())).toBe(before[1]);
  },
);
it("San Francisco draws for its controller when replaced by an opponent's Clashground", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [replacement],
    playerOne: { clashground: [city], deck: [resource, resource] },
    playerTwo: { hand: [replacement], deck: [resource] },
  });
  g.playerTwo.play(replacement);
  settle(g);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerTwo.handCount()).toBe(0);
});
it.each([true, false])(
  "Areson pays engagement but creates a token only with an open Portal (%s)",
  (open) => {
    const g = Spec.fromFixture({ portalOpen: open, playerOne: { clash: [areson] } });
    g.playerOne.activate(areson);
    settle(g);
    expect(g.playerOne.at(areson, "clash").ready).toBe(false);
    expect(tokens(g)).toHaveLength(open ? 1 : 0);
    if (open) {
      const token = tokens(g)[0];
      expect(token.controller).toBe("player-one");
      expect(g.state.definitions[token.definitionId]).toMatchObject({
        name: "War Minion",
        cardType: "clash",
        colors: ["red"],
        affiliation: "harbinger",
        attack: 1,
        defense: 1,
      });
    }
    const before = structuredClone(g.state);
    expect(g.playerOne.activateFail(areson)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it.each([destroy, send])(
  "Areson creates a Defeat token only for Defeat, testing $name",
  (effect) => {
    const g = Spec.fromFixture({
      definitions: [effect],
      playerOne: { clash: [areson], hand: [effect] },
    });
    g.playerOne.play(effect, areson);
    settle(g);
    expect(g.playerOne.zone(areson)).toBe("oblivion");
    expect(tokens(g)).toHaveLength(effect === destroy ? 1 : 0);
  },
);
