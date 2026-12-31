import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcCardDefinition,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const magnate = getCard("ac-ac4-044"),
  dynamo = getCard("ac-ac4-049");
const hero: AcContenderCard = {
  id: "entry-discount-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "entry-discount-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const other: AcClashCard = { ...body, id: "entry-discount-other", name: "Other" };
const next: AcClashCard = {
  ...body,
  id: "entry-discount-next",
  name: "Next",
  cost: { total: 4, pips: { green: 3 } },
};
const resource: AcActionCard = {
  id: "entry-discount-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green", "white", "red"],
  cost: { total: 0 },
  effects: [],
};
const card: AcActionCard = { ...resource, id: "entry-discount-card", name: "Chosen Resource" };
const negate: AcActionCard = {
  ...resource,
  id: "entry-discount-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const remove: AcActionCard = {
  ...resource,
  id: "entry-discount-remove",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing modal");
  const option = c.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  answer(g, option.id);
}
function spent(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === "player-one" && c.zone === "resource" && !c.ready,
  ).length;
}
function observing(
  hand: readonly AcCardDefinition[] = [card, resource],
  opponentResources: readonly AcCardDefinition[] = [],
  ownResources: readonly AcCardDefinition[] = [resource, resource],
) {
  return Spec.fromFixture({
    definitions: [hero, resource, card, ...hand, ...opponentResources, ...ownResources],
    playerOne: { contender: hero, hand: [magnate, resource], resource: ownResources },
    playerTwo: { contender: hero, hand, resource: opponentResources },
  });
}
it("Magnate gives only its opponent the optional hand-to-resource selection", () => {
  const g = observing();
  g.playerOne.playAndResolve(magnate);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  const before = structuredClone(g.state);
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: c.id, optionId: "0" }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  choose(g, card.name);
  const moved = g.playerTwo.at(card, "resource");
  expect(moved.ready).toBe(true);
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Magnate permits its opponent to decline the extra resource", () => {
  const g = observing();
  g.playerOne.playAndResolve(magnate);
  choose(g, "Done");
  expect(g.playerTwo.handCount()).toBe(2);
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-two" && c.zone === "resource",
    ),
  ).toHaveLength(0);
});
it("Magnate offers no choice when its opponent's hand is empty", () => {
  const g = observing([]);
  g.playerOne.playAndResolve(magnate);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("Magnate's resource choice survives a saved-state copy", () => {
  const g = observing();
  g.playerOne.playAndResolve(magnate);
  const copy = Spec.fromState(structuredClone(g.state));
  choose(g, card.name);
  choose(copy, card.name);
  expect(copy.state).toEqual(g.state);
});
it("Magnate's Observant keyword prevents attacking on its entry turn", () => {
  const g = observing([]);
  g.playerOne.playAndResolve(magnate);
  expect(g.playerOne.attackFail(magnate, g.playerTwo.contender())).toBeTruthy();
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.attack(magnate, g.playerTwo.contender());
});
function rhythm(count = 9) {
  return Spec.fromFixture({
    definitions: [hero, body, other, next, resource, card, remove, negate],
    playerOne: {
      contender: hero,
      clash: [body, { card: other, ready: false }],
      hand: [dynamo, next, next, card, remove],
      resource: Array(count).fill(resource),
    },
    playerTwo: { contender: hero, clash: [body], hand: [negate] },
  });
}
it("Dynamo may engage itself and other ready friendly Clash cards", () => {
  const g = rhythm();
  g.playerOne.playAndResolve(dynamo);
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing choice");
  expect(c.options.map((o) => o.label)).toEqual(
    expect.arrayContaining([body.name, dynamo.name, "Done"]),
  );
  expect(c.options.some((o) => o.label === other.name)).toBe(false);
  choose(g, body.name);
  choose(g, dynamo.name);
  expect(g.playerOne.ready(body)).toBe(false);
  expect(g.playerOne.ready(dynamo)).toBe(false);
  expect(g.playerTwo.ready(body)).toBe(true);
  g.playerOne.playAndResolve(next);
  expect(spent(g)).toBe(7);
  expect(g.state.nextReduction["player-one"]).toEqual([]);
});
it("Choosing no engagements creates no payable reduction", () => {
  const g = rhythm();
  g.playerOne.playAndResolve(dynamo);
  choose(g, "Done");
  g.playerOne.playAndResolve(next);
  expect(spent(g)).toBe(9);
});
it("Dynamo's next-Clash discount survives an intervening Action play", () => {
  const g = rhythm();
  g.playerOne.playAndResolve(dynamo);
  choose(g, body.name);
  choose(g, "Done");
  g.playerOne.playAndResolve(card);
  g.playerOne.playAndResolve(next);
  expect(spent(g)).toBe(8);
});
it("Dynamo cannot reduce more green pips than the next Clash cost contains", () => {
  const cheap: AcClashCard = { ...next, id: "entry-cheap", cost: { total: 2, pips: { green: 1 } } };
  const g = Spec.fromFixture({
    definitions: [body, cheap, resource],
    playerOne: { clash: [body], hand: [dynamo, cheap], resource: Array(6).fill(resource) },
  });
  g.playerOne.playAndResolve(dynamo);
  choose(g, body.name);
  choose(g, dynamo.name);
  g.playerOne.playAndResolve(cheap);
  expect(spent(g)).toBe(6);
});
it("A negated next Clash consumes Dynamo's pending discount", () => {
  const g = rhythm(12);
  g.playerOne.playAndResolve(dynamo);
  choose(g, body.name);
  choose(g, "Done");
  g.playerOne.play(next);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.nextReduction["player-one"]).toEqual([]);
  g.playerOne.playAndResolve(next);
  expect(spent(g)).toBe(12);
});
it("Removing Dynamo preserves its already granted next-Clash discount", () => {
  const g = rhythm();
  g.playerOne.playAndResolve(dynamo);
  choose(g, body.name);
  choose(g, "Done");
  g.playerOne.playAndResolve(remove, g.playerOne.at(dynamo, "clash"));
  g.playerOne.playAndResolve(next);
  expect(spent(g)).toBe(8);
});
it("Dynamo's pending reduction expires when the turn ends", () => {
  const g = rhythm();
  g.playerOne.playAndResolve(dynamo);
  choose(g, body.name);
  choose(g, "Done");
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  expect(g.state.nextReduction["player-one"]).toEqual([]);
});
it("Dynamo's multi-card selection survives a saved-state copy", () => {
  const g = rhythm();
  g.playerOne.playAndResolve(dynamo);
  choose(g, body.name);
  const copy = Spec.fromState(structuredClone(g.state));
  for (const current of [g, copy]) {
    choose(current, dynamo.name);
    current.playerOne.playAndResolve(next);
  }
  expect(copy.state).toEqual(g.state);
});
const greenDiscount: AcActionCard = {
  ...resource,
  id: "entry-green-discount",
  effects: [
    {
      type: "nextCostReduction",
      controller: "friendly",
      amount: 1,
      color: "green",
      cardTypes: ["clash"],
      untilEndOfTurn: true,
    },
  ],
};
const whiteDiscount: AcActionCard = {
  ...resource,
  id: "entry-white-discount",
  effects: [
    {
      type: "nextCostReduction",
      controller: "friendly",
      amount: 1,
      color: "white",
      cardTypes: ["action"],
      untilEndOfTurn: true,
    },
  ],
};
it("Separate next-Clash reductions stack without overwriting each other", () => {
  const g = Spec.fromFixture({
    definitions: [body, next, resource, greenDiscount],
    playerOne: {
      clash: [body],
      hand: [greenDiscount, dynamo, next],
      resource: Array(7).fill(resource),
    },
  });
  g.playerOne.playAndResolve(dynamo);
  choose(g, body.name);
  choose(g, "Done");
  g.playerOne.playAndResolve(greenDiscount);
  expect(g.state.nextReduction["player-one"]).toHaveLength(2);
  g.playerOne.playAndResolve(next);
  expect(spent(g)).toBe(7);
});
it("Pending reductions for different card types survive and consume independently", () => {
  const white: AcActionCard = {
    ...resource,
    id: "entry-white",
    cost: { total: 1, pips: { white: 1 } },
  };
  const g = Spec.fromFixture({
    definitions: [body, next, resource, white, whiteDiscount],
    playerOne: {
      clash: [body],
      hand: [whiteDiscount, dynamo, next, white],
      resource: Array(8).fill(resource),
    },
  });
  g.playerOne.playAndResolve(whiteDiscount);
  g.playerOne.playAndResolve(dynamo);
  choose(g, body.name);
  choose(g, "Done");
  expect(g.state.nextReduction["player-one"]).toHaveLength(2);
  g.playerOne.playAndResolve(next);
  expect(g.state.nextReduction["player-one"]).toHaveLength(1);
  g.playerOne.playAndResolve(white);
  expect(spent(g)).toBe(8);
  expect(g.state.nextReduction["player-one"]).toEqual([]);
});
it("Next-play reductions apply to Quick Action responses", () => {
  const quick: AcActionCard = {
    ...resource,
    id: "entry-quick",
    subtype: "quick",
    counterTags: ["counter-play"],
    cost: { total: 1, pips: { white: 1 } },
  };
  const persistent: AcActionCard = {
    ...whiteDiscount,
    id: "entry-persistent",
    effects: [
      {
        type: "nextCostReduction",
        controller: "friendly",
        amount: 1,
        color: "white",
        cardTypes: ["action"],
      },
    ],
  };
  const ready = Spec.fromFixture({
    definitions: [resource, quick, persistent],
    playerOne: { hand: [persistent, quick] },
    playerTwo: { hand: [resource] },
  });
  ready.playerOne.playAndResolve(persistent);
  ready.playerOne.endTurn();
  ready.playerTwo.passRound();
  ready.playerTwo.play(resource);
  ready.playerOne.respond(quick);
  settle(ready);
  expect(ready.state.nextReduction["player-one"]).toEqual([]);
});

const resourceBound: AcClashCard = {
  ...body,
  id: "observing-bound",
  name: "Bound",
  keywords: ["bound"],
};
const resourceRivaled: AcClashCard = {
  ...body,
  id: "observing-rivaled",
  name: "Rivaled",
  keywords: ["rivaled"],
};
it("Magnate excludes Rivaled and Bound cards conflicting with its opponent's resources", () => {
  const g = observing([resourceBound, resourceRivaled, card], [resourceBound]);
  g.playerOne.playAndResolve(magnate);
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Expected hand choice");
  expect(choice.options.map((o) => o.label)).toEqual([card.name, "Done"]);
  choose(g, card.name);
  expect(g.playerTwo.at(card, "resource").ready).toBe(true);
  expect(g.playerTwo.at(resourceBound, "hand")).toBeDefined();
  expect(g.playerTwo.at(resourceRivaled, "hand")).toBeDefined();
});
it("Magnate does not use its own controller's Bound resource to reject its opponent's card", () => {
  const g = observing([resourceBound], [], [resource, resource, resourceBound]);
  g.playerOne.playAndResolve(magnate);
  choose(g, "Bound");
  expect(g.playerTwo.at(resourceBound, "resource").ready).toBe(true);
  expect(g.playerOne.at(resourceBound, "resource")).toBeDefined();
});
it("Magnate skips its optional choice when every hand card is an illegal resource", () => {
  const g = observing([resourceBound, resourceRivaled], [resourceBound]);
  g.playerOne.playAndResolve(magnate);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.handCount()).toBe(2);
});
it("Magnate's resource-entry filters survive saving the opponent's choice", () => {
  const g = observing([resourceBound, card], [resourceBound]);
  g.playerOne.playAndResolve(magnate);
  const loaded = Spec.fromState(structuredClone(g.state));
  choose(loaded, card.name);
  expect(loaded.playerTwo.at(card, "resource").ready).toBe(true);
  expect(loaded.playerTwo.at(resourceBound, "hand")).toBeDefined();
});
