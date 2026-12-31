import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
  AcEffect,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const cherry = getCard("ac-tp1-027"),
  caretaker = getCard("ac-ac7-122");
const hero: AcContenderCard = {
  id: "cherry-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const red: AcActionCard = {
  id: "cherry-red",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const white: AcActionCard = { ...red, id: "cherry-white", name: "White", colors: ["white"] };
const blue: AcActionCard = { ...red, id: "cherry-blue", name: "Blue", colors: ["blue"] };
const body: AcClashCard = {
  id: "cherry-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 0,
  defense: 10,
};
const fake: AcAccessoryCard = {
  id: "cherry-fake",
  name: "Nova",
  cardType: "accessory",
  subtype: "relic",
  colors: ["red"],
  cost: { total: 0 },
};
function action(id: string, effects: readonly AcEffect[]): AcActionCard {
  return { ...red, id, name: id, effects };
}
const bounce = action("cherry-bounce", [
  { type: "returnToHand", target: { type: "card", chosen: true, zones: ["clash"] } },
]);
const cancel: AcActionCard = {
  ...action("cherry-cancel", [{ type: "negate" }]),
  subtype: "quick",
  counterTags: ["counter-play"],
};
function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function setup(
  n: number,
  redCount = 5 - Math.min(n, 5),
  tokenName = "Nova",
  controller: "friendly" | "opponent" = "friendly",
) {
  const factory = action("cherry-factory", [
    {
      type: "createTokens",
      controller,
      amount: n,
      token: { name: tokenName, cardType: "accessory", colors: ["red"] },
    },
  ]);
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, red, white, blue, body, fake, bounce, cancel, factory],
    playerOne: {
      contender: hero,
      hand: [factory, cherry, cherry, bounce, body],
      accessory: [fake],
      resource: [...Array.from({ length: redCount }, () => red), white],
      deck: [red, red],
    },
    playerTwo: {
      contender: hero,
      hand: [cancel, cherry],
      resource: [red, red, red, red, red],
      deck: [red, red],
    },
  });
  if (n) g.playerOne.playAndResolve(factory);
  return g;
}
function ready(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
  ).length;
}
it.each([0, 1, 2, 4, 5, 7])(
  "Cherry Bomb reduces the red and total cost for %i Nova tokens",
  (n) => {
    const g = setup(n);
    g.playerOne.playAndResolve(cherry);
    expect(ready(g)).toBe(1);
    expect(g.playerOne.at(cherry, "clash").zone).toBe("clash");
    expect(
      Object.values(g.state.cards).filter(
        (c) => c.isToken && c.controller === "player-one" && c.zone === "accessory",
      ),
    ).toHaveLength(n);
  },
);
it("Cherry Bomb still needs each undiscounted red requirement", () => {
  const g = setup(2, 2);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(cherry)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each(["opposing tokens", "other named tokens"])(
  "Cherry Bomb ignores %s and nontoken Novas",
  (scope) => {
    const g = setup(
      3,
      5,
      scope === "other named tokens" ? "Other" : "Nova",
      scope === "opposing tokens" ? "opponent" : "friendly",
    );
    g.playerOne.playAndResolve(cherry);
    expect(ready(g)).toBe(1);
  },
);
it("Cherry Bomb's mandatory discount cannot be declined", () => {
  const g = setup(2, 5);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(cherry, "hand").instanceId,
      declineSelfCostReduction: true,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Cherry Bomb's named limit ignores unrelated plays and persists after removal and saving", () => {
  const g = setup(5);
  g.playerOne.playAndResolve(body);
  const first = g.playerOne.playAndResolve(cherry);
  g.playerOne.playAndResolve(bounce, first);
  const saved = Spec.fromState(structuredClone(g.state));
  const before = structuredClone(saved.state);
  expect(saved.playerOne.playFail(cherry)).toContain("named play limit");
  expect(saved.state).toEqual(before);
});
it("a negated Cherry Bomb still consumes its play limit", () => {
  const g = setup(5);
  g.playerOne.play(cherry);
  g.playerTwo.respond(cancel);
  settle(g);
  expect(g.playerOne.playFail(cherry)).toContain("named play limit");
});
it.each([0, 1, 2, 3, 5])("Caretaker counts %i Streak Counters on one friendly Clash card", (n) => {
  const mark = action("caretaker-mark", [
    {
      type: "addCounters",
      counter: "Streak",
      amount: n,
      target: { type: "card", zones: ["clash"], chosen: true },
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [hero, body, blue, white, mark],
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [mark, caretaker],
      resource: n >= 3 ? [blue, blue, white] : [blue, blue, blue, white],
    },
    playerTwo: { contender: hero },
  });
  if (n) g.playerOne.playAndResolve(mark, g.playerOne.at(body, "clash"));
  g.playerOne.playAndResolve(caretaker);
  expect(ready(g)).toBe(0);
  expect(g.playerOne.at(caretaker, "clash").zone).toBe("clash");
});
it("Caretaker sums counters across friendly Clash cards", () => {
  const mark = action("caretaker-split", [
    {
      type: "addCounters",
      counter: "Streak",
      amount: 1,
      target: { type: "card", zones: ["clash"], controller: "friendly" },
    },
  ]);
  const g = Spec.fromFixture({
    definitions: [hero, body, blue, white, mark],
    playerOne: {
      contender: hero,
      clash: [body, body, body],
      hand: [mark, caretaker],
      resource: [blue, blue, white],
    },
    playerTwo: { contender: hero },
  });
  g.playerOne.playAndResolve(mark);
  g.playerOne.playAndResolve(caretaker);
  expect(ready(g)).toBe(0);
});
it.each(["opposing Clash", "friendly Accessory", "friendly resource"])(
  "Caretaker ignores counters on %s",
  (scope) => {
    const mark = action("caretaker-excluded", [
      {
        type: "addCounters",
        counter: "Streak",
        amount: 3,
        target: { type: "card", zones: ["clash", "accessory", "resource"], chosen: true },
      },
    ]);
    const g = Spec.fromFixture({
      definitions: [hero, body, blue, white, fake, mark],
      playerOne: {
        contender: hero,
        accessory: [fake],
        hand: [mark, caretaker],
        resource: [blue, blue, blue, white],
      },
      playerTwo: { contender: hero, clash: [body] },
    });
    const selected =
      scope === "opposing Clash"
        ? g.playerTwo.at(body, "clash")
        : scope === "friendly Accessory"
          ? g.playerOne.at(fake, "accessory")
          : g.playerOne.at(white, "resource");
    g.playerOne.playAndResolve(mark, selected);
    g.playerOne.playAndResolve(caretaker);
    expect(ready(g)).toBe(0);
  },
);
