import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { previewResourceCost } from "../../index.ts";
const breath = getCard("ac-ac5-084");
const blue: AcActionCard = {
  id: "breath-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const white: AcActionCard = { ...blue, id: "breath-white", name: "White", colors: ["white"] };
const body: AcClashCard = {
  id: "breath-body",
  name: "Body",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 2, pips: { blue: 2 } },
  attack: 2,
  defense: 4,
  abilities: [
    {
      kind: "triggered",
      text: "Draw on Enter",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const other: AcClashCard = { ...body, id: "breath-other", name: "Other", abilities: [] };
const bounce: AcActionCard = {
  ...blue,
  id: "breath-bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const send: AcActionCard = {
  ...bounce,
  id: "breath-send",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const lethal: AcActionCard = {
  ...bounce,
  id: "breath-lethal",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      amount: 5,
      damageType: "non-clash",
    },
  ],
};
const negate: AcActionCard = {
  ...blue,
  id: "breath-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const rescue: AcActionCard = {
  ...blue,
  id: "breath-rescue",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["banished"],
        controller: "friendly",
        chosen: true,
      },
      destination: "clash",
    },
  ],
};
function fixture(target = body, resources = [blue, blue, white], empty = false) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [blue, white, target, other, bounce, send, lethal, negate, rescue],
    playerOne: {
      hand: [breath, bounce, send, lethal, rescue],
      oblivion: empty ? [blue] : [target, other, blue],
      resource: resources,
      deck: [blue, blue],
    },
    playerTwo: { hand: [negate], oblivion: [other], deck: [blue, blue] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function start(g: Spec) {
  g.playerOne.play(breath);
  settle(g);
}
function choose(g: Spec, id = g.playerOne.at(body, "oblivion").instanceId) {
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
it("uses the printed zero-cost Basic Action", () => {
  expect(breath).toMatchObject({
    cardType: "action",
    subtype: "basic",
    cost: { total: 0 },
    name: "Final Breath",
  });
});
it("plays during resolution, pays blue-blue-white, and opens a Counter - Play window", () => {
  const g = fixture();
  start(g);
  expect(g.state.pendingChoices[0]).toMatchObject({ kind: "option", playerId: "player-one" });
  choose(g);
  expect(g.playerOne.at(body, "standby")).toBeDefined();
  expect(g.state.responseWindow).toMatchObject({ kind: "counter-play", openFor: "player-two" });
  expect(Object.values(g.state.cards).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    0,
  );
  expect(g.state.playPermissions).toHaveLength(0);
  settle(g);
  expect(g.playerOne.at(body, "clash").ready).toBe(true);
  expect(g.playerOne.at(blue, "hand")).toBeDefined();
  expect(g.playerOne.at(breath, "oblivion")).toBeDefined();
});
it("declines without paying or granting a later permission", () => {
  const g = fixture();
  start(g);
  choose(g, "decline");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(body, "oblivion")).toBeDefined();
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(body, "oblivion").instanceId,
    }),
  ).toContain("hand");
  expect(Object.values(g.state.cards).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    3,
  );
});
it("only offers Clash cards in the controller's Oblivion", () => {
  const g = fixture();
  start(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "option") throw new Error("Expected choice");
  expect(c.options.map((o) => o.id)).toEqual([
    g.playerOne.at(body, "oblivion").instanceId,
    g.playerOne.at(other, "oblivion").instanceId,
    "decline",
  ]);
});
it("does nothing with no eligible Clash card", () => {
  const g = fixture(body, undefined, true);
  start(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.playPermissions).toHaveLength(0);
});
it("rejects wrong actors and unknown objects without changing the pending resolution", () => {
  const g = fixture();
  start(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: c.id,
    optionId: g.playerOne.at(body, "oblivion").instanceId,
  });
  g.fail({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: c.id,
    optionId: g.playerTwo.at(other, "oblivion").instanceId,
  });
  expect(g.state).toEqual(before);
});
it.each([
  { resources: [blue, blue, blue] },
  { resources: [white, white, white] },
  { resources: [blue, white] },
])("keeps an unaffordable play choice intact", ({ resources }) => {
  const g = fixture(body, resources);
  start(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: c.id,
    optionId: g.playerOne.at(body, "oblivion").instanceId,
  });
  expect(g.state).toEqual(before);
  choose(g, "decline");
});
it("banishes the entered object at the end of the controller's turn", () => {
  const g = fixture();
  start(g);
  choose(g);
  settle(g);
  g.playerOne.endTurn();
  settle(g);
  expect(g.playerOne.at(body, "banished")).toBeDefined();
  expect(g.state.endOfTurnBanishes).toHaveLength(0);
});
it.each([bounce, send, lethal])("replaces %s leaving play with banishment", (effect) => {
  const g = fixture();
  start(g);
  choose(g);
  settle(g);
  g.playerOne.play(effect, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.at(body, "banished")).toBeDefined();
  g.playerOne.endTurn();
  settle(g);
  expect(g.playerOne.at(body, "banished")).toBeDefined();
});
it("a negated selected play stays in Oblivion and does not enter", () => {
  const g = fixture();
  start(g);
  choose(g);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.at(body, "oblivion")).toBeDefined();
  g.playerOne.endTurn();
  settle(g);
  expect(g.playerOne.at(body, "oblivion")).toBeDefined();
});
it("negating Final Breath creates no resolution-time play choice", () => {
  const g = fixture();
  g.playerOne.play(breath);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(body, "oblivion")).toBeDefined();
});
it("saves the play choice and the played card's Standby response window", () => {
  const original = fixture();
  start(original);
  const g = Spec.fromState(structuredClone(original.state));
  choose(g);
  const loaded = Spec.fromState(structuredClone(g.state));
  settle(loaded);
  loaded.playerOne.endTurn();
  settle(loaded);
  expect(loaded.playerOne.at(body, "banished")).toBeDefined();
  expect(original.state.pendingChoices).toHaveLength(1);
  expect(g.playerOne.at(body, "standby")).toBeDefined();
});
it("a zero-cost Clash still pays the additional white resource", () => {
  const zero: AcClashCard = { ...body, cost: { total: 0 } };
  const g = fixture(zero, [white]);
  start(g);
  choose(g);
  settle(g);
  expect(g.playerOne.at(body, "clash")).toBeDefined();
  expect(g.playerOne.at(white, "resource").ready).toBe(false);
});
it("normal colored discounts apply to the played card's cost", () => {
  const discounted: AcClashCard = { ...body, selfCostReduction: { pips: { blue: 1 } } };
  const g = fixture(discounted, [blue, white]);
  start(g);
  choose(g);
  settle(g);
  expect(g.playerOne.at(body, "clash")).toBeDefined();
  expect(Object.values(g.state.cards).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    0,
  );
});
it("enforces the selected Clash's own play condition before payment", () => {
  const restricted: AcClashCard = {
    ...body,
    playCondition: { text: "Portal must be open", condition: { type: "portal", open: true } },
  };
  const g = fixture(restricted);
  start(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: c.id,
    optionId: g.playerOne.at(body, "oblivion").instanceId,
  });
  expect(g.state).toEqual(before);
  choose(g, "decline");
});
it("declares the played Clash's Enter target after the play choice resolves", () => {
  const targeted: AcClashCard = {
    ...body,
    abilities: [
      {
        kind: "triggered",
        text: "Enter: opponent loses health",
        trigger: { event: "enterPlay" },
        effects: [
          {
            type: "loseHealth",
            controller: "opponent",
            target: { type: "contender", controller: "opponent", chosen: true },
            amount: 2,
          },
        ],
      },
    ],
  };
  const g = fixture(targeted);
  start(g);
  const c = g.state.pendingChoices[0];
  g.run({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: c.id,
    optionId: g.playerOne.at(body, "oblivion").instanceId,
  });
  settle(g);
  expect(g.playerTwo.health()).toBe(25);
  g.resolveTriggerTargets();
  expect(g.playerTwo.health()).toBe(23);
});
it("cannot substitute the Clash's alternate sacrifice cost for the required resource payment", () => {
  const alternate: AcClashCard = {
    ...body,
    alternateCost: {
      text: "Send another Clash instead",
      payments: [
        {
          target: { type: "card", zones: ["clash"], controller: "friendly" },
          amount: 1,
          destination: "oblivion",
        },
      ],
    },
  };
  const g = fixture(alternate);
  start(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: "player-one",
    choiceId: c.id,
    optionId: g.playerOne.at(body, "oblivion").instanceId,
    play: { alternateCostCardIds: ["not-a-payment"] },
  });
  expect(g.state).toEqual(before);
});

it("the delayed banish does not affect a new object returned from banishment", () => {
  const g = fixture();
  start(g);
  choose(g);
  settle(g);
  const original = g.playerOne.at(body, "clash");
  const version = original.objectVersion;
  g.playerOne.play(bounce, original);
  settle(g);
  g.playerOne.play(rescue, g.playerOne.at(body, "banished"));
  settle(g);
  expect(g.playerOne.at(body, "clash").objectVersion).not.toBe(version);
  g.playerOne.endTurn();
  settle(g);
  expect(g.playerOne.at(body, "clash")).toBeDefined();
});
it("saves the entered object's leave replacement and delayed banishment", () => {
  const original = fixture();
  start(original);
  choose(original);
  settle(original);
  const g = Spec.fromState(structuredClone(original.state));
  g.playerOne.play(bounce, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.at(body, "banished")).toBeDefined();
  original.playerOne.endTurn();
  settle(original);
  expect(original.playerOne.at(body, "banished")).toBeDefined();
});

it("quotes the nested recovery play including its added white cost without consuming the choice", () => {
  const g = fixture();
  start(g);
  const choice = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  expect(
    previewResourceCost(g.state, {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.id,
      optionId: g.playerOne.at(body, "oblivion").instanceId,
      play: {},
    }),
  ).toEqual({ total: 3, pips: { blue: 2, white: 1 } });
  expect(g.state).toEqual(before);
});
