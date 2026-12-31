import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const nano = getCard("ac-ac3-103");
const hero: AcContenderCard = {
  id: "nano-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "nano-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 10,
};
const resource: AcActionCard = {
  id: "nano-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const buff: AcActionCard = {
  ...resource,
  id: "nano-buff",
  name: "Buff",
  subtype: "clash-buff",
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        zones: ["clash"],
        chosen: true,
      },
      attack: 5,
      defense: 0,
      duration: "endOfTurn",
    },
    { type: "draw", controller: "friendly", amount: 1 },
  ],
};
const negate: AcActionCard = {
  ...resource,
  id: "nano-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...negate,
  id: "nano-bounce",
  name: "Bounce",
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash", "standby"], chosen: true } },
  ],
};
function game(
  target: AcClashCard = body,
  resources = 2,
  setOnTurn = 1,
  active: "player-one" | "player-two" = "player-one",
  reply: AcActionCard = bounce,
) {
  return Spec.fromFixture({
    activePlayer: active,
    turnNumber: 3,
    definitions: [hero, body, target, resource, buff, negate, bounce, reply],
    playerOne: {
      contender: hero,
      clash: [target],
      hand: [buff, negate, bounce, resource, ...(reply.id !== bounce.id ? [reply] : [])],
      deck: [resource, resource],
      resource: [resource],
    },
    playerTwo: {
      contender: hero,
      clash: [body],
      hand: [buff, negate, bounce, resource, ...(reply.id !== bounce.id ? [reply] : [])],
      deck: [resource, resource],
      resource: Array.from({ length: resources }, () => resource),
      accessory: [{ card: nano, faceDown: true, setOnTurn }],
    },
  });
}
function begin(g: Spec, target = body) {
  g.playerOne.attack(g.playerOne.at(target, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  return g.playerOne.play(buff, g.playerOne.at(target, "clash"));
}
function settle(g: Spec) {
  while (
    g.state.phase.name !== "complete" &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId = "yes") {
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("Expected optional Bounty choice");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
  settle(g);
}
it("returns the answered Buff to the top of its owner's deck without resolving its effects", () => {
  const g = game();
  const hand = g.playerOne.handCount();
  const before = [...g.state.deckOrder["player-one"]];
  const card = begin(g);
  const start = g.state.moveLog.length;
  g.playerTwo.respond(nano);
  settle(g);
  expect(g.zone(card)).toBe("deck");
  expect(g.state.deckOrder["player-one"]).toEqual([card.instanceId, ...before]);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(2);
  expect(g.playerOne.handCount()).toBe(hand - 1);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.moveLog.slice(start).some((e) => e.type === "effect.negate")).toBe(false);
  expect(g.state.moveLog.slice(start).some((e) => e.type === "effect.deckTop" && e.public)).toBe(
    true,
  );
});
it.each(["yes", "no"])(
  "uses the declared opposing Clash for optional Bounty answer %s",
  (option) => {
    const g = game();
    const card = begin(g);
    const target = g.playerOne.at(body, "clash");
    g.playerTwo.respond(nano, target);
    settle(g);
    expect(g.zone(card)).toBe("deck");
    expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
    answer(g, option);
    expect(target.counters.bounty ?? 0).toBe(option === "yes" ? 1 : 0);
    expect(g.playerTwo.at(nano, "oblivion").zone).toBe("oblivion");
  },
);
it("declaring no target remains legal with no opposing Clash card eligible", () => {
  const contender: AcContenderCard = { ...hero, id: "nano-attacking-hero", attack: 2 };
  const untargeted: AcActionCard = {
    ...buff,
    id: "nano-untargeted-buff",
    effects: [{ type: "draw", controller: "friendly", amount: 1 }],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, contender, resource, untargeted],
    playerOne: { contender, hand: [untargeted], deck: [resource] },
    playerTwo: {
      contender: hero,
      resource: [resource, resource],
      accessory: [{ card: nano, faceDown: true, setOnTurn: 1 }],
    },
  });
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  const original = g.playerOne.play(untargeted);
  g.playerTwo.respond(nano);
  settle(g);
  expect(g.zone(original)).toBe("deck");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("cannot answer a Basic Action", () => {
  const g = game();
  g.playerOne.play(resource);
  expect(g.playerTwo.respondFail(nano)).not.toBe("");
  expect(g.playerTwo.at(resource, "resource").ready).toBe(true);
});
it("cannot answer the controller's own Buff", () => {
  const g = game();
  begin(g);
  settle(g);
  expect(g.state.clash?.step).toBe("defenderBuff");
  g.playerTwo.play(buff, g.playerTwo.at(body, "clash"));
  expect(g.playerTwo.respondFail(nano)).not.toBe("");
});
it.each([
  [1, 1],
  [2, 3],
])("rejects unavailable resources or a Trap set this turn (%i,%i)", (count, turn) => {
  const g = game(body, count, turn);
  begin(g);
  expect(g.playerTwo.respondFail(nano)).not.toBe("");
  expect(g.playerTwo.at(nano, "accessory").faceDown).toBe(true);
});
it("rejects a friendly Bounty target before resource payment", () => {
  const g = game();
  begin(g);
  expect(g.playerTwo.respondFail(nano, g.playerTwo.at(body, "clash"))).not.toBe("");
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(2);
});
it("rejects a Contender Bounty target", () => {
  const g = game();
  begin(g);
  expect(g.playerTwo.respondFail(nano, g.playerOne.contender())).not.toBe("");
});
it("rejects extra Bounty declarations", () => {
  const g = game();
  begin(g);
  expect(
    g.playerTwo.respondFail(nano, g.playerOne.at(body, "clash"), [g.playerTwo.at(body, "clash")]),
  ).not.toBe("");
});
it("Safeguard blocks declaring the optional target, but not target-free activation", () => {
  const protectedBody: AcClashCard = { ...body, id: "nano-protected", keywords: ["safeguard"] };
  const g = game(protectedBody);
  begin(g, protectedBody);
  expect(g.playerTwo.respondFail(nano, g.playerOne.at(protectedBody, "clash"))).not.toBe("");
  g.playerTwo.respond(nano);
  settle(g);
  expect(g.playerOne.at(buff, "deck").zone).toBe("deck");
});
it("negation allows the original Buff to resolve and prevents Bounty placement", () => {
  const g = game();
  begin(g);
  g.playerTwo.respond(nano, g.playerOne.at(body, "clash"));
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(7);
  expect(g.playerOne.at(body, "clash").counters.bounty ?? 0).toBe(0);
  expect(g.playerOne.at(buff, "oblivion").zone).toBe("oblivion");
});
it("a response removing the Bounty target does not stop returning the answered Buff", () => {
  const g = game();
  const original = begin(g);
  const target = g.playerOne.at(body, "clash");
  g.playerTwo.respond(nano, target);
  g.playerOne.respond(bounce, target);
  settle(g);
  expect(g.zone(original)).toBe("deck");
  expect(g.zone(target)).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(target.counters.bounty ?? 0).toBe(0);
});
it("an original Buff that leaves Standby in response cannot resolve later", () => {
  const g = game();
  const original = begin(g);
  g.playerTwo.respond(nano, g.playerOne.at(body, "clash"));
  g.playerOne.respond(bounce, original);
  settle(g);
  expect(g.zone(original)).toBe("hand");
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  answer(g);
  expect(g.zone(original)).toBe("hand");
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(2);
  expect(g.playerOne.at(body, "clash").counters.bounty).toBe(1);
});
it("saved Standby retains the exact Buff being answered", () => {
  const g = game();
  const original = begin(g);
  g.playerTwo.respond(nano);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.state.deckOrder["player-one"][0]).toBe(original.instanceId);
  expect(copy.playerOne.atk(copy.playerOne.at(body, "clash"))).toBe(2);
});
it("saved Bounty choice does not return the Buff or place counters twice", () => {
  const g = game();
  const original = begin(g);
  g.playerTwo.respond(nano, g.playerOne.at(body, "clash"));
  settle(g);
  const copy = Spec.fromState(structuredClone(g.state));
  answer(copy);
  expect(
    copy.state.deckOrder["player-one"].filter((id) => id === original.instanceId),
  ).toHaveLength(1);
  expect(copy.playerOne.at(body, "clash").counters.bounty).toBe(1);
});
it("only the Trap controller may answer the Bounty choice", () => {
  const g = game();
  begin(g);
  g.playerTwo.respond(nano, g.playerOne.at(body, "clash"));
  settle(g);
  const c = g.state.pendingChoices[0]!;
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: c.id, optionId: "yes" }),
  ).not.toBe("");
});
it("the attacking player can activate Nano-Disruptor against the defending player's Buff", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, body, resource, buff],
    playerOne: {
      contender: hero,
      clash: [body],
      resource: [resource, resource],
      accessory: [{ card: nano, faceDown: true, setOnTurn: 1 }],
    },
    playerTwo: { contender: hero, clash: [body], hand: [buff], deck: [resource] },
  });
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.pass();
  const original = g.playerTwo.play(buff, g.playerTwo.at(body, "clash"));
  g.playerOne.respond(nano, g.playerTwo.at(body, "clash"));
  settle(g);
  answer(g);
  expect(g.state.deckOrder["player-two"][0]).toBe(original.instanceId);
  expect(g.playerTwo.at(body, "clash").counters.bounty).toBe(1);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(2);
});
function nestedGame(optional = false, removeFromStack = false) {
  const original: AcActionCard = {
    ...resource,
    id: "nano-original",
    name: "Original",
    effects: [{ type: "draw", controller: "friendly", amount: 1 }],
  };
  const first: AcActionCard = {
    ...negate,
    id: "nano-first",
    name: "First Response",
    counterTags: ["counter-play"],
    effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
  };
  const cancel: AcActionCard = {
    ...negate,
    id: "nano-cancel",
    name: "Cancel Response",
    counterTags: ["counter-play"],
    effects: removeFromStack
      ? [{ type: "returnAnsweredToDeckTop" }, { type: "negate" }]
      : optional
        ? [
            {
              type: "optional",
              prompt: "Negate the original response?",
              effects: [{ type: "negate" }],
            },
          ]
        : [{ type: "negate" }],
  };
  const remove: AcActionCard = {
    ...negate,
    id: "nano-remove",
    name: "Remove Response",
    counterTags: ["counter-play"],
    effects: [
      { type: "returnToDeckTop", target: { type: "card", zones: ["standby"], chosen: true } },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, original, first, cancel, remove, resource],
    playerOne: { contender: hero, hand: [original, cancel], deck: [resource, resource] },
    playerTwo: { contender: hero, health: 20, hand: [first, remove], deck: [resource] },
  });
  const source = g.playerOne.play(original);
  g.playerTwo.respond(first);
  const response = g.playerTwo.at(first, "standby");
  g.playerOne.respond(cancel);
  if (!removeFromStack) g.playerTwo.respond(remove, response);
  return { g, source, response };
}
it("a negate response cannot move its answered card after that card has already left Standby", () => {
  const { g, source, response } = nestedGame();
  settle(g);
  expect(g.zone(response)).toBe("deck");
  expect(g.state.deckOrder["player-two"][0]).toBe(response.instanceId);
  expect(g.playerTwo.health()).toBe(20);
  expect(g.zone(source)).toBe("oblivion");
  expect(g.playerOne.handCount()).toBe(1);
});
it("a saved optional negate preserves its original answered object rather than negating another play", () => {
  const { g, source, response } = nestedGame(true);
  settle(g);
  const copy = Spec.fromState(structuredClone(g.state));
  answer(copy);
  expect(copy.state.cards[response.instanceId].zone).toBe("deck");
  expect(copy.state.cards[source.instanceId].zone).toBe("oblivion");
  expect(copy.playerOne.handCount()).toBe(1);
  expect(copy.playerTwo.health()).toBe(20);
});
it("removing an answered object completely does not make a later instruction answer the object below it", () => {
  const { g, source, response } = nestedGame(false, true);
  settle(g);
  expect(g.zone(response)).toBe("deck");
  expect(g.zone(source)).toBe("oblivion");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerTwo.health()).toBe(20);
});

it("Bounty does not follow a Clash card that leaves and returns before Nano resolves", () => {
  const reset: AcActionCard = {
    ...bounce,
    id: "nano-reset",
    name: "Reset Body",
    effects: [
      ...bounce.effects,
      {
        type: "tutor",
        controller: "friendly",
        destination: "clash",
        target: { type: "card", controller: "friendly", zones: ["hand"], names: [body.name] },
      },
    ],
  };
  const g = game(body, 2, 1, "player-one", reset);
  const original = begin(g);
  const target = g.playerOne.at(body, "clash");
  g.playerTwo.respond(nano, target);
  g.playerOne.respond(reset, target);
  settle(g);
  expect(g.zone(target)).toBe("clash");
  expect(g.zone(original)).toBe("deck");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.cards[target.instanceId].counters.bounty ?? 0).toBe(0);
});
it("saved pending Nano retains the pre-entry target identity", () => {
  const reset: AcActionCard = {
    ...bounce,
    id: "nano-reset-saved",
    name: "Reset Body",
    effects: [
      ...bounce.effects,
      {
        type: "tutor",
        controller: "friendly",
        destination: "clash",
        target: { type: "card", controller: "friendly", zones: ["hand"], names: [body.name] },
      },
    ],
  };
  const g = game(body, 2, 1, "player-one", reset);
  begin(g);
  const target = g.playerOne.at(body, "clash");
  g.playerTwo.respond(nano, target);
  g.playerOne.respond(reset, target);
  // Resolve the top reset only, then checkpoint the remaining Nano activation.
  g.asPlayer(g.state.responseWindow!.openFor).passRound();
  g.asPlayer(g.state.responseWindow!.openFor).passRound();
  expect(g.zone(target)).toBe("clash");
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.state.pendingChoices).toHaveLength(0);
  expect(copy.state.cards[target.instanceId].counters.bounty ?? 0).toBe(0);
});
