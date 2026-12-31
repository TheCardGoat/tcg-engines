import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const challenge = getCard("ac-ac2-071");
const hero: AcContenderCard = {
  id: "challenge-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const ally: AcClashCard = {
  id: "challenge-ally",
  name: "Ally",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 4,
};
const other: AcClashCard = { ...ally, id: "challenge-other", name: "Other Clash" };
const ambush: AcClashCard = {
  ...ally,
  id: "challenge-ambush",
  name: "Set Ambush",
  keywords: ["ambush"],
  ambushCost: { default: { total: 0 } },
};
const resource: AcActionCard = {
  id: "challenge-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const bounce: AcActionCard = {
  ...resource,
  id: "challenge-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const control: AcActionCard = {
  ...bounce,
  id: "challenge-control",
  name: "Take Control",
  effects: [
    {
      type: "takeControl",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const create: AcActionCard = {
  ...bounce,
  id: "challenge-create",
  name: "Create Token",
  effects: [
    {
      type: "createTokens",
      amount: 1,
      token: {
        name: "War Minion",
        cardType: "clash",
        colors: ["red"],
        affiliation: "harbinger",
        attack: 1,
        defense: 1,
      },
    },
  ],
};
function setup(opposing = 2) {
  return Spec.fromFixture({
    definitions: [hero, ally, other, ambush, resource, bounce, control, create],
    playerOne: {
      contender: hero,
      clash: [ally],
      hand: [challenge, ally],
      resource: [resource, resource, resource],
    },
    playerTwo: {
      contender: hero,
      clash: opposing === 0 ? [] : opposing === 1 ? [ally] : [ally, { card: other, ready: false }],
      hand: [bounce, control, create],
      accessory: [{ card: ambush, faceDown: true, setOnTurn: 1 }],
      oblivion: [other],
      resource: [ally],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it.each(["Clash", "Contender"] as const)(
  "I Like a Good Challenge buffs only its friendly %s target",
  (kind) => {
    const g = setup();
    const target = kind === "Clash" ? g.playerOne.at(ally, "clash") : g.playerOne.contender();
    g.playerOne.playAndResolve(challenge, target);
    expect(g.atk(target)).toBe(kind === "Clash" ? 4 : 2);
    expect(g.dfn(target)).toBe(kind === "Clash" ? 5 : 1);
    expect(g.playerTwo.atk(g.playerTwo.at(ally, "clash"))).toBe(2);
    expect(g.playerOne.at(challenge, "oblivion")).toBeDefined();
    g.playerOne.endTurn();
    settle(g);
    expect(g.atk(target)).toBe(kind === "Clash" ? 2 : 0);
    expect(g.dfn(target)).toBe(kind === "Clash" ? 4 : 0);
  },
);
it.each([0, 1])(
  "I Like a Good Challenge does not buff when the opponent has %s Clash cards",
  (count) => {
    const g = setup(count);
    g.playerOne.playAndResolve(challenge, g.playerOne.at(ally, "clash"));
    expect(g.playerOne.atk(g.playerOne.at(ally, "clash"))).toBe(2);
    expect(g.playerOne.dfn(g.playerOne.at(ally, "clash"))).toBe(4);
  },
);
it.each(["missing", "opponent", "hand", "extra"] as const)(
  "I Like a Good Challenge rejects a %s target declaration before paying",
  (mode) => {
    const g = setup(1);
    const before = structuredClone(g.state);
    const target =
      mode === "missing"
        ? undefined
        : mode === "opponent"
          ? g.playerTwo.contender()
          : mode === "hand"
            ? g.playerOne.at(ally, "hand")
            : g.playerOne.contender();
    expect(
      g.playerOne.playFail(
        challenge,
        target,
        undefined,
        mode === "extra" ? [g.playerOne.at(ally, "clash")] : undefined,
      ),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("I Like a Good Challenge checks the live count after the opponent removes their own Clash", () => {
  const g = setup();
  g.playerOne.play(challenge, g.playerOne.contender());
  g.playerTwo.respond(bounce, g.playerTwo.at(other, "clash"));
  settle(g);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(0);
});
it("I Like a Good Challenge can become enabled when a response removes a friendly Clash", () => {
  const g = setup(1);
  g.playerOne.play(challenge, g.playerOne.contender());
  g.playerTwo.respond(bounce, g.playerOne.at(ally, "clash"));
  settle(g);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(2);
});
it("I Like a Good Challenge counts newly created Clash tokens", () => {
  const g = setup(1);
  g.playerOne.play(challenge, g.playerOne.contender());
  g.playerTwo.respond(create);
  settle(g);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(2);
});
it("I Like a Good Challenge counts current controllers instead of card owners", () => {
  const g = setup(1);
  g.playerOne.play(challenge, g.playerOne.contender());
  g.playerTwo.respond(control, g.playerOne.at(ally, "clash"));
  settle(g);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(2);
});
it("I Like a Good Challenge does not retarget when its chosen Clash changes controller", () => {
  const g = setup(1);
  const target = g.playerOne.at(ally, "clash");
  g.playerOne.play(challenge, target);
  g.playerTwo.respond(control, target);
  settle(g);
  expect(g.atk(target)).toBe(2);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(0);
});
it("I Like a Good Challenge's declared target and grant survive saved-state copies", () => {
  const g = setup();
  const target = g.playerOne.contender();
  g.playerOne.play(challenge, target);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.atk(target)).toBe(2);
  expect(g.atk(target)).toBe(0);
  const grantCopy = Spec.fromState(structuredClone(copy.state));
  expect(grantCopy.atk(target)).toBe(2);
});
