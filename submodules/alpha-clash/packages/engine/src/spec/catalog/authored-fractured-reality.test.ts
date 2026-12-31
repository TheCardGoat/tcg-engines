import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const trap = getCard("ac-ac4-022");
const hero: AcContenderCard = {
  id: "fractured-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "fractured-body",
  name: "Discarded",
  cardType: "clash",
  colors: [],
  affiliation: "discarded",
  cost: { total: 4 },
  attack: 2,
  defense: 20,
};
const resource: AcActionCard = {
  id: "fractured-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const negate: AcActionCard = {
  ...resource,
  id: "fractured-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const tokens: AcActionCard = {
  ...negate,
  id: "fractured-tokens",
  name: "Tokens",
  counterTags: ["counter-attack", "counter-trap"],
  effects: [
    {
      type: "createTokens",
      amount: 2,
      token: {
        name: "Entry",
        cardType: "clash",
        affiliation: "harbinger",
        colors: [],
        attack: 1,
        defense: 1,
      },
    },
  ],
};
const bounce: AcActionCard = {
  ...negate,
  id: "fractured-bounce",
  name: "Bounce",
  counterTags: ["counter-attack", "counter-trap"],
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash", "oblivion"], chosen: true } },
  ],
};
function game(target = body, resourceCount = 4, setOnTurn = 1, deckCount = 8, reply = tokens) {
  const g = Spec.fromFixture({
    activePlayer: "player-one",
    turnNumber: 3,
    definitions: [hero, body, target, resource, negate, tokens, bounce, reply],
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [negate, reply, bounce],
      resource: [resource],
    },
    playerTwo: {
      contender: hero,
      clash: [body],
      oblivion: [target],
      hand: [tokens, bounce],
      resource: Array.from({ length: resourceCount }, () => resource),
      deck: Array.from({ length: deckCount }, () => resource),
      accessory: [{ card: trap, faceDown: true, setOnTurn }],
    },
  });
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  return g;
}
function resolveStandby(g: Spec) {
  while (
    g.state.phase.name !== "complete" &&
    g.state.standby.length &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function revive(g: Spec, target = body) {
  const ref = g.playerTwo.at(target, "oblivion");
  g.playerTwo.respond(trap, ref);
  resolveStandby(g);
  return ref;
}
function obstruct(g: Spec, ref: ReturnType<Spec["playerTwo"]["at"]>) {
  if (g.state.clash?.step === "counter") g.playerTwo.pass();
  g.playerTwo.obstruct([ref]);
  resolveStandby(g);
}
it("revives the declared Discarded, then draws for that actual entry when it obstructs", () => {
  const g = game();
  const start = g.playerTwo.handCount();
  const ref = revive(g);
  expect(g.zone(ref)).toBe("clash");
  expect(ref.ready).toBe(true);
  expect(ref.faceDown).toBe(false);
  expect(g.state.clashEnteredThisTurn).toEqual({ "player-one": 0, "player-two": 1 });
  obstruct(g, ref);
  expect(g.playerTwo.handCount()).toBe(start + 1);
});
it.each([0, 4])("accepts initial resource cost %i", (cost) => {
  const target = { ...body, id: `fractured-cost-${cost}`, cost: { total: cost } };
  const g = game(target);
  expect(g.zone(revive(g, target))).toBe("clash");
});
it.each([
  { ...body, id: "fractured-expensive", cost: { total: 5 } },
  { ...body, id: "fractured-affiliation", affiliation: "harbinger" as const },
])("rejects invalid printed target $id before payment", (target) => {
  const g = game(target);
  expect(g.playerTwo.respondFail(trap, g.playerTwo.at(target, "oblivion"))).not.toBe("");
  expect(
    Object.values(g.state.cards).filter(
      (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
    ),
  ).toHaveLength(4);
  expect(g.playerTwo.at(trap, "accessory").faceDown).toBe(true);
});
it("requires a declared target", () => {
  const g = game();
  expect(g.playerTwo.respondFail(trap)).not.toBe("");
});
it("rejects a Clash already in play", () => {
  const g = game();
  expect(g.playerTwo.respondFail(trap, g.playerTwo.at(body, "clash"))).not.toBe("");
});
it("rejects an opposing target", () => {
  const g = game();
  expect(g.playerTwo.respondFail(trap, g.playerOne.at(body, "clash"))).not.toBe("");
});
it.each([
  [3, 1],
  [4, 3],
])("rejects unavailable resources or a Trap set this turn (%i, %i)", (count, turn) => {
  const g = game(body, count, turn);
  expect(g.playerTwo.respondFail(trap, g.playerTwo.at(body, "oblivion"))).not.toBe("");
});
it("negation prevents the entry and granted ability", () => {
  const g = game();
  const ref = g.playerTwo.at(body, "oblivion");
  g.playerTwo.respond(trap, ref);
  g.playerOne.respond(negate);
  resolveStandby(g);
  expect(g.zone(ref)).toBe("oblivion");
  expect(g.state.clashEnteredThisTurn["player-two"]).toBe(0);
});
it("a response that removes the declared target prevents its entry", () => {
  const g = game();
  const ref = g.playerTwo.at(body, "oblivion");
  g.playerTwo.respond(trap, ref);
  g.playerOne.respond(bounce, ref);
  resolveStandby(g);
  expect(g.zone(ref)).toBe("hand");
  expect(g.state.clashEnteredThisTurn["player-two"]).toBe(0);
});
it("counts friendly tokens created by the revived card's Enter before Obstruct", () => {
  const target: AcClashCard = {
    ...body,
    id: "fractured-enter-tokens",
    abilities: [
      {
        kind: "triggered",
        text: "Enter: create two tokens",
        trigger: { event: "enterPlay" },
        effects: tokens.effects,
      },
    ],
  };
  const g = game(target);
  const ref = revive(g, target);
  expect(g.state.clashEnteredThisTurn["player-two"]).toBe(3);
  const start = g.playerTwo.handCount();
  obstruct(g, ref);
  expect(g.playerTwo.handCount()).toBe(start + 3);
});
it("does not count opposing tokens", () => {
  const g = game();
  const ref = g.playerTwo.at(body, "oblivion");
  g.playerTwo.respond(trap, ref);
  g.playerOne.respond(tokens);
  resolveStandby(g);
  expect(g.state.clashEnteredThisTurn).toEqual({ "player-one": 2, "player-two": 1 });
  const start = g.playerTwo.handCount();
  obstruct(g, ref);
  expect(g.playerTwo.handCount()).toBe(start + 1);
});
it("retains earlier entry history after those cards leave play", () => {
  const reply: AcActionCard = {
    ...tokens,
    id: "fractured-gone-tokens",
    effects: [
      ...tokens.effects,
      {
        type: "returnToHand",
        target: { type: "card", controller: "friendly", zones: ["clash"], tokenOnly: true },
      },
    ],
  };
  const target: AcClashCard = {
    ...body,
    id: "fractured-earlier-entries",
    abilities: [
      {
        kind: "triggered",
        text: "Enter: create and remove tokens",
        trigger: { event: "enterPlay" },
        effects: reply.effects,
      },
    ],
  };
  const g = game(target);
  const ref = revive(g, target);
  const start = g.playerTwo.handCount();
  expect(Object.values(g.state.cards).filter((c) => c.isToken && c.zone === "clash")).toHaveLength(
    0,
  );
  expect(g.state.clashEnteredThisTurn["player-two"]).toBe(3);
  obstruct(g, ref);
  expect(g.playerTwo.handCount()).toBe(start + 3);
});
it("preserves the grant and history in a saved match", () => {
  const g = game();
  const ref = revive(g);
  const copy = Spec.fromState(structuredClone(g.state));
  const start = copy.playerTwo.handCount();
  obstruct(copy, copy.state.cards[ref.instanceId]!);
  expect(copy.playerTwo.handCount()).toBe(start + 1);
});
it("does not grant an ability or count an entry when putting the card into play is prohibited", () => {
  const target: AcClashCard = { ...body, id: "fractured-prohibited", cannotPutIntoPlay: true };
  const g = game(target);
  const ref = revive(g, target);
  expect(g.zone(ref)).toBe("oblivion");
  expect(ref.temporaryMods.filter((mod) => mod.grantedAbility)).toHaveLength(0);
  expect(g.state.clashEnteredThisTurn["player-two"]).toBe(0);
});
it("an empty deck causes the obstructing controller to lose when the draw fails", () => {
  const g = game(body, 4, 1, 0);
  const ref = revive(g);
  obstruct(g, ref);
  expect(g.state.phase).toMatchObject({ name: "complete", winner: "player-one" });
});
it("each token entry observer sees the complete simultaneous entry count", () => {
  const observer: AcClashCard = {
    ...body,
    id: "fractured-token-observer",
    abilities: [
      {
        kind: "triggered",
        text: "Observe friendly tokens",
        trigger: { event: "enterPlay" },
        observer: { controller: "friendly", cardTypes: ["clash"] },
        effects: [
          {
            type: "gainHealth",
            controller: "friendly",
            amount: { type: "clashEnteredThisTurn", controller: "friendly" },
          },
        ],
      },
    ],
  };
  const primaryTokens: AcActionCard = { ...tokens, subtype: "basic" };
  const g = Spec.fromFixture({
    definitions: [hero, observer, primaryTokens],
    playerOne: { contender: hero, health: 20, clash: [observer], hand: [primaryTokens] },
    playerTwo: { contender: hero },
  });
  const start = g.playerOne.health();
  g.playerOne.playAndResolve(primaryTokens);
  g.resolveTriggerOrder();
  expect(g.state.clashEnteredThisTurn["player-one"]).toBe(2);
  expect(g.playerOne.health()).toBe(start + 4);
});
it("normal plays count once, and the entry history resets on the next turn", () => {
  const cheap: AcClashCard = { ...body, id: "fractured-cheap", cost: { total: 0 } };
  const g = Spec.fromFixture({
    definitions: [hero, cheap, resource],
    playerOne: { contender: hero, hand: [cheap], deck: [resource, resource] },
    playerTwo: { contender: hero, deck: [resource, resource] },
  });
  g.playerOne.playAndResolve(cheap);
  g.resolveTriggerOrder();
  expect(g.state.clashEnteredThisTurn["player-one"]).toBe(1);
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  expect(g.state.clashEnteredThisTurn).toEqual({ "player-one": 0, "player-two": 0 });
});
it("replaying an Enter ability does not count a new physical entry", () => {
  const replay: AcActionCard = {
    ...resource,
    id: "fractured-replay-enter",
    effects: [
      {
        type: "replayEnter",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          zones: ["clash"],
          chosen: true,
        },
      },
    ],
  };
  const cheap: AcClashCard = {
    ...body,
    id: "fractured-replay-body",
    cost: { total: 0 },
    abilities: [
      {
        kind: "triggered",
        text: "Enter: gain one health",
        trigger: { event: "enterPlay" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, cheap, replay],
    playerOne: { contender: hero, health: 20, hand: [cheap, replay] },
    playerTwo: { contender: hero },
  });
  const ref = g.playerOne.playAndResolve(cheap);
  const start = g.playerOne.health();
  g.playerOne.playAndResolve(replay, ref);
  g.resolveTriggerOrder();
  expect(g.playerOne.health()).toBe(start + 1);
  expect(g.state.clashEnteredThisTurn["player-one"]).toBe(1);
});
it("counts two real entries of the same physical card", () => {
  const enter: AcActionCard = {
    ...resource,
    id: "fractured-repeat-enter",
    effects: [
      {
        type: "tutor",
        controller: "friendly",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["oblivion"],
          cardTypes: ["clash"],
          chosen: true,
        },
        destination: "clash",
      },
    ],
  };
  const leave: AcActionCard = {
    ...resource,
    id: "fractured-repeat-leave",
    effects: [
      {
        type: "sendToOblivion",
        target: { type: "card", controller: "friendly", zones: ["clash"], chosen: true },
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, body, enter, leave],
    playerOne: { contender: hero, oblivion: [body], hand: [enter, leave, enter] },
    playerTwo: { contender: hero },
  });
  const ref = g.playerOne.at(body, "oblivion");
  g.playerOne.playAndResolve(enter, ref);
  g.resolveTriggerOrder();
  g.playerOne.playAndResolve(leave, ref);
  g.resolveTriggerOrder();
  g.playerOne.playAndResolve(enter, ref);
  g.resolveTriggerOrder();
  expect(g.zone(ref)).toBe("clash");
  expect(g.state.clashEnteredThisTurn["player-one"]).toBe(2);
});
it("the granted Obstruct ability expires at the end of the turn", () => {
  const g = game();
  const ref = revive(g);
  obstruct(g, ref);
  for (let step = 0; step < 16 && g.state.clash; step++) {
    const actor =
      g.state.responseWindow?.openFor ??
      (g.state.clash.step === "attackerBuff" ||
      (g.state.clash.step === "beforeDamage" && !g.state.clash.attackerPassedBeforeDamage)
        ? "player-one"
        : "player-two");
    g.asPlayer(actor).passRound();
  }
  expect(g.state.clash).toBeNull();
  expect(ref.temporaryMods.filter((mod) => mod.grantedAbility)).toHaveLength(1);
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  expect(ref.temporaryMods.filter((mod) => mod.grantedAbility)).toHaveLength(0);
  expect(g.state.clashEnteredThisTurn["player-two"]).toBe(0);
});
