import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const action = getCard("ac-ac5-031");
const black: AcActionCard = {
  id: "discarded-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "discarded-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["black"],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "discarded-body",
  name: "Discarded",
  cardType: "clash",
  affiliation: "discarded",
  colors: ["black"],
  cost: { total: 0 },
  attack: 2,
  defense: 6,
};
const rogue: AcClashCard = { ...body, id: "discarded-rogue", name: "Rogue", affiliation: "rogue" };
const safeguarded: AcClashCard = {
  ...body,
  id: "discarded-safe",
  name: "Safe",
  keywords: ["safeguard"],
};
const flip: AcActionCard = {
  ...black,
  id: "discarded-flip",
  effects: [{ type: "activatePortal" }],
};
const responseFlip: AcActionCard = {
  ...flip,
  id: "discarded-response-flip",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const negate: AcActionCard = {
  ...responseFlip,
  id: "discarded-negate",
  effects: [{ type: "negate" }],
};
const token: AcActionCard = {
  ...black,
  id: "discarded-token",
  effects: [
    {
      type: "createTokens",
      amount: 1,
      token: {
        name: "Discarded Token",
        cardType: "clash",
        affiliation: "discarded",
        colors: ["black"],
        attack: 2,
        defense: 6,
      },
    },
  ],
};
function fixture(open = false, resources = 4) {
  return Spec.fromFixture({
    turnNumber: 3,
    portalOpen: open,
    definitions: [black, hero, body, rogue, safeguarded, flip, responseFlip, negate, token],
    playerOne: {
      contender: hero,
      clash: [body, rogue],
      hand: [action, action, body, flip, token],
      resource: Array.from({ length: resources }, () => black),
      deck: [black, black],
    },
    playerTwo: {
      contender: hero,
      clash: [body, safeguarded, rogue],
      hand: [responseFlip, negate],
      deck: [black, black],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(g: Spec) {
  g.playerOne.play(action);
  settle(g);
}
function finish(g: Spec) {
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.turn("skip");
}
it.each([false, true])("Portal open=%s buffs both players' Discarded cards", (open) => {
  const g = fixture(open);
  play(g);
  for (const p of [g.playerOne, g.playerTwo]) {
    expect(p.atk(p.at(body, "clash"))).toBe(open ? 3 : 2);
    expect(p.dfn(p.at(body, "clash"))).toBe(7);
    expect(p.atk(p.at(rogue, "clash"))).toBe(2);
    expect(p.dfn(p.at(rogue, "clash"))).toBe(6);
    expect(p.dfn(p.contender())).toBe(0);
  }
  expect(g.playerTwo.atk(g.playerTwo.at(safeguarded, "clash"))).toBe(open ? 3 : 2);
  expect(g.playerTwo.dfn(g.playerTwo.at(safeguarded, "clash"))).toBe(7);
  expect(g.playerOne.at(action, "oblivion")).toBeDefined();
});
it.each([false, true])("Portal open=%s changes are snapshots and expire at turn end", (open) => {
  const g = fixture(open);
  play(g);
  g.playerOne.play(flip);
  settle(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(open ? 3 : 2);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(7);
  finish(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(2);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(6);
  expect(g.playerTwo.dfn(g.playerTwo.at(body, "clash"))).toBe(6);
});
it("later entries do not inherit the resolved buff", () => {
  const g = fixture(true);
  play(g);
  g.playerOne.play(body);
  settle(g);
  expect(
    g.playerOne
      .instances(body)
      .filter((c) => c.zone === "clash")
      .map((c) => g.playerOne.dfn(c))
      .sort(),
  ).toEqual([6, 7]);
});
it.each([false, true])("Portal open=%s is checked when the Action resolves", (open) => {
  const g = fixture(open);
  g.playerOne.play(action);
  g.playerTwo.respond(responseFlip);
  settle(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(open ? 2 : 3);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(7);
});
it("Discarded tokens are included", () => {
  const g = fixture(true);
  g.playerOne.play(token);
  settle(g);
  play(g);
  const t = Object.values(g.state.cards).find((c) => c.isToken && c.zone === "clash");
  if (!t) throw new Error("Missing token");
  expect(g.playerOne.atk(t)).toBe(3);
  expect(g.playerOne.dfn(t)).toBe(7);
});
it("negation applies no modifiers", () => {
  const g = fixture(true);
  g.playerOne.play(action);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(6);
  expect(g.playerTwo.dfn(g.playerTwo.at(body, "clash"))).toBe(6);
});
it("a failed black payment rejects before mutation", () => {
  const g = fixture(true, 1);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(action)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("multiple copies stack through separate resolved modifiers", () => {
  const g = fixture(true);
  play(g);
  play(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(4);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(8);
});
it("saved Standby retains the untargeted Action", () => {
  const g = fixture(true);
  g.playerOne.play(action);
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerTwo.atk(saved.playerTwo.at(body, "clash"))).toBe(3);
});
