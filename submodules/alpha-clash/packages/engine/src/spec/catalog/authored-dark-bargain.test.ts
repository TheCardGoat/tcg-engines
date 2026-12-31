import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const bargain = getCard("ac-ac4-021");
const hero: AcContenderCard = {
  id: "bargain-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "bargain-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 10,
};
const other: AcClashCard = { ...body, id: "bargain-other", name: "Other" };
const resource: AcActionCard = {
  id: "bargain-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const negate: AcActionCard = {
  ...resource,
  id: "bargain-negate",
  name: "Negate Trap",
  subtype: "quick",
  counterTags: ["counter-trap", "counter-play"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...negate,
  id: "bargain-bounce",
  name: "Bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const weapon: AcAccessoryCard = {
  id: "bargain-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
};
function game(
  one: readonly AcClashCard[] = [body, other],
  two: readonly AcClashCard[] = [body, other],
  active: "player-one" | "player-two" = "player-one",
  oneHero = hero,
  twoHero = hero,
  options: {
    p1Deck?: number;
    p2Deck?: number;
    p1Health?: number;
    p2Health?: number;
    resourceCount?: number;
    setOnTurn?: number;
    reply?: AcActionCard;
  } = {},
) {
  return Spec.fromFixture({
    activePlayer: active,
    turnNumber: 3,
    definitions: [
      hero,
      oneHero,
      twoHero,
      body,
      other,
      resource,
      negate,
      bounce,
      ...(options.reply ? [options.reply] : []),
      weapon,
      ...one,
      ...two,
    ],
    playerOne: {
      contender: oneHero,
      health: options.p1Health ?? 20,
      clash: one,
      hand: [resource, negate, options.reply ?? bounce],
      resource: [resource, resource, resource],
      deck: Array.from({ length: options.p1Deck ?? 2 }, () => resource),
    },
    playerTwo: {
      contender: twoHero,
      health: options.p2Health ?? 20,
      clash: two,
      hand: [resource, negate, bounce],
      resource: Array.from({ length: options.resourceCount ?? 3 }, () => resource),
      deck: Array.from({ length: options.p2Deck ?? 2 }, () => resource),
      accessory: [{ card: bargain, faceDown: true, setOnTurn: options.setOnTurn ?? 1 }, weapon],
    },
  });
}
function settle(g: Spec) {
  g.resolveTriggerOrder();
  while (
    g.state.phase.name !== "complete" &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length
  ) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveTriggerOrder();
  }
  g.resolveTriggerOrder();
}
function begin(g: Spec) {
  const active = g.state.activePlayer === "player-one" ? g.playerOne : g.playerTwo;
  const responder = g.state.activePlayer === "player-one" ? g.playerTwo : g.playerOne;
  if (responder === g.playerOne) {
    // An active player may also activate a Counter in an opponent's reply window.
    g.playerTwo.play(resource);
    g.playerOne.respond(bounce, g.playerTwo.at(body, "clash"));
    g.playerTwo.respond(bargain);
  } else {
    active.play(resource);
    responder.respond(bargain);
  }
  settle(g);
}
function choose(g: Spec, name: string) {
  const choice = g.state.pendingChoices[0];
  if (choice?.kind !== "modal") throw new Error("Missing send choice");
  const option = choice.options.find((o) => o.label === name);
  if (!option) throw new Error(`Missing ${name}`);
  g.run({
    type: "resolveChoice",
    playerId: choice.playerId,
    choiceId: choice.id,
    optionId: option.id,
  });
}
it("Dark Bargain collects each player's choice in APNAP order before either sends", () => {
  const g = game();
  begin(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
  choose(g, other.name);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  expect(g.playerOne.at(other, "clash")).toBeDefined();
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(20);
  choose(g, body.name);
  settle(g);
  expect(g.playerOne.at(other, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(body, "oblivion")).toBeDefined();
  expect(g.playerOne.at(body, "clash")).toBeDefined();
  expect(g.playerTwo.at(other, "clash")).toBeDefined();
  expect(g.playerOne.health()).toBe(19);
  expect(g.playerTwo.health()).toBe(19);
  expect(g.playerOne.handCount()).toBe(3);
  expect(g.playerTwo.handCount()).toBe(4);
  expect(g.state.sentToOblivionThisTurn).toEqual({ "player-one": 1, "player-two": 1 });
  expect(g.state.discardedThisTurn).toEqual({ "player-one": 0, "player-two": 0 });
  expect(g.state.moveLog.filter((e) => e.type === "clash.defeat")).toHaveLength(0);
});
it.each([0, 1])(
  "Dark Bargain continues its health and draw instructions with %s Clash cards per player",
  (count) => {
    const g = game(count ? [body] : [], count ? [body] : []);
    begin(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.health()).toBe(19);
    expect(g.playerTwo.health()).toBe(19);
    expect(g.playerOne.handCount()).toBe(3);
    expect(g.playerTwo.handCount()).toBe(4);
    expect(g.state.sentToOblivionThisTurn).toEqual({ "player-one": count, "player-two": count });
  },
);
it("Dark Bargain lets the player with eligible Clash cards choose even if the other has none", () => {
  const g = game([], [body, other]);
  begin(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  choose(g, other.name);
  settle(g);
  expect(g.playerTwo.at(other, "oblivion")).toBeDefined();
  expect(g.playerOne.health()).toBe(19);
});
it("Dark Bargain's leave and send observers on both selected cards see both simultaneous sends", () => {
  const observer: AcClashCard = {
    ...body,
    id: "bargain-observer",
    name: "Observer",
    abilities: [
      {
        kind: "triggered",
        text: "Each send gains one health",
        trigger: { event: "sentToOblivion" },
        observer: { cardTypes: ["clash"] },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = game([observer], [observer]);
  begin(g);
  expect(g.playerOne.health()).toBe(21);
  expect(g.playerTwo.health()).toBe(21);
  expect(g.playerOne.at(observer, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(observer, "oblivion")).toBeDefined();
});
it("Dark Bargain does not let removed ordinary Oblivion-entry observers watch the post-event board", () => {
  const observer: AcClashCard = {
    ...body,
    id: "bargain-entry-observer",
    name: "Entry Observer",
    abilities: [
      {
        kind: "triggered",
        text: "Gain on a card entering Oblivion",
        trigger: { event: "putIntoOblivion" },
        observer: { cardTypes: ["clash"] },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = game([observer], [observer]);
  begin(g);
  expect(g.playerOne.health()).toBe(19);
  expect(g.playerTwo.health()).toBe(19);
});
it("Dark Bargain's own leave trigger resolves after both sends and both draws", () => {
  const leaving: AcClashCard = {
    ...body,
    id: "bargain-leaving",
    name: "Leaving",
    abilities: [
      {
        kind: "triggered",
        text: "Gain health equal to all friendly hand cards",
        trigger: { event: "leavesPlay" },
        effects: [
          {
            type: "gainHealth",
            controller: "friendly",
            amount: {
              type: "count",
              target: { type: "card", controller: "friendly", zones: ["hand"] },
            },
          },
        ],
      },
    ],
  };
  const g = game([leaving], [body]);
  begin(g);
  expect(g.playerOne.health()).toBe(22);
  expect(g.playerTwo.health()).toBe(19);
});
it("Dark Bargain preserves both controller-owned choices through saved intermediate state", () => {
  const g = game();
  begin(g);
  choose(g, other.name);
  const copy = Spec.fromState(structuredClone(g.state));
  choose(copy, body.name);
  settle(copy);
  expect(copy.playerOne.at(other, "oblivion")).toBeDefined();
  expect(copy.playerTwo.at(body, "oblivion")).toBeDefined();
  expect(copy.playerOne.health()).toBe(19);
  expect(copy.playerTwo.health()).toBe(19);
  expect(g.playerOne.at(other, "clash")).toBeDefined();
});
it("Dark Bargain rejects wrong-player and invalid send choices without mutation", () => {
  const g = game();
  begin(g);
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Missing modal");
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: "player-two",
      choiceId: choice.id,
      optionId: choice.options[0].id,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-one", choiceId: choice.id, optionId: "no" }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Negated Dark Bargain does not send, lose health, or draw", () => {
  const g = game([body], [body]);
  g.playerOne.play(resource);
  g.playerTwo.respond(bargain);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.state.sentToOblivionThisTurn).toEqual({ "player-one": 0, "player-two": 0 });
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(20);
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerTwo.handCount()).toBe(3);
});
it("Dark Bargain uses active-player order when its controller is the active player", () => {
  const g = game([body, other], [body, other], "player-two");
  begin(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  choose(g, other.name);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
  expect(g.playerTwo.at(other, "clash")).toBeDefined();
  choose(g, body.name);
  settle(g);
  expect(g.playerTwo.at(other, "oblivion")).toBeDefined();
  expect(g.playerOne.at(body, "oblivion")).toBeDefined();
  expect(g.playerOne.health()).toBe(19);
  expect(g.playerTwo.health()).toBe(19);
});
it("Dark Bargain captures static-granted leave abilities before the granting card is also sent", () => {
  const granter: AcClashCard = {
    ...body,
    id: "bargain-granter",
    name: "Granter",
    abilities: [
      {
        kind: "static",
        text: "All Clash cards gain a leave trigger",
        grantAbility: {
          target: { type: "card", controller: "any", cardTypes: ["clash"], zones: ["clash"] },
          ability: {
            kind: "triggered",
            text: "Gain one when leaving",
            trigger: { event: "leavesPlay" },
            effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
          },
        },
      },
    ],
  };
  const g = game([granter], [body]);
  begin(g);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(20);
});
it("Dark Bargain prepares both banish replacements before either selected card leaves", () => {
  const banisher: AcClashCard = {
    ...body,
    id: "bargain-banisher",
    name: "Banisher",
    abilities: [
      {
        kind: "static",
        text: "Banish all Clash cards when they leave",
        banishOnLeave: {
          target: { type: "card", controller: "any", cardTypes: ["clash"], zones: ["clash"] },
        },
      },
    ],
  };
  const g = game([banisher], [body]);
  begin(g);
  expect(g.playerOne.at(banisher, "banished")).toBeDefined();
  expect(g.playerTwo.at(body, "banished")).toBeDefined();
  expect(g.state.sentToOblivionThisTurn).toEqual({ "player-one": 0, "player-two": 0 });
  expect(g.playerOne.health()).toBe(19);
  expect(g.playerTwo.health()).toBe(19);
  expect(
    g.state.moveLog
      .filter((e) => e.type === "effect.sendToOblivion")
      .every((e) => e.public && e.message.includes("banished instead of sent to Oblivion")),
  ).toBe(true);
});
it("Dark Bargain ignores targeting protection but excludes cards that cannot be moved", () => {
  const guarded: AcClashCard = {
    ...body,
    id: "bargain-guarded",
    name: "Guarded",
    abilities: [
      {
        kind: "static",
        text: "This card cannot move to Oblivion",
        moveGuard: { target: { type: "source" }, destinations: ["oblivion"] },
      },
    ],
  };
  const safe: AcClashCard = {
    ...other,
    id: "bargain-safe",
    name: "Safeguard",
    keywords: ["safeguard"],
  };
  const g = game([guarded, safe], [body]);
  begin(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(guarded, "clash")).toBeDefined();
  expect(g.playerOne.at(safe, "oblivion")).toBeDefined();
});
it("Dark Bargain's simultaneous health-loss observers see both Contenders' updated health", () => {
  const watching: AcContenderCard = {
    ...hero,
    id: "bargain-health-watch",
    name: "Health Watch",
    abilities: [
      {
        kind: "triggered",
        text: "Gain one if the opponent is at 19",
        trigger: { event: "contenderLostHealth" },
        condition: {
          type: "contenderHealth",
          controller: "opponent",
          comparison: { operator: "lte", value: 19 },
        },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
      },
    ],
  };
  const g = game([], [], "player-one", watching, hero);
  begin(g);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(19);
  expect(g.state.nonClashDamageDealtByPlayer).toEqual({ "player-one": 0, "player-two": 0 });
});
it.each(["active", "nonactive", "both"] as const)(
  "Dark Bargain applies the draw-loss rule when the %s deck is empty",
  (which) => {
    const g = game([], [], "player-one", hero, hero, {
      p1Deck: which === "nonactive" ? 2 : 0,
      p2Deck: which === "active" ? 2 : 0,
    });
    begin(g);
    expect(g.state.phase).toEqual({
      name: "complete",
      winner: which === "nonactive" ? "player-one" : "player-two",
      reason: "decked",
    });
  },
);
it("Dark Bargain does not let a deck-loss result award the game to a Contender already at zero health", () => {
  const g = game([], [], "player-one", hero, hero, { p1Health: 1, p2Deck: 0 });
  begin(g);
  expect(g.playerOne.health()).toBe(0);
  expect(g.playerTwo.health()).toBe(19);
  expect(g.state.phase).toEqual({
    name: "complete",
    winner: "player-two",
    reason: "contenderDefeated",
  });
});
it.each(["set-this-turn", "unpaid"] as const)(
  "Dark Bargain rejects %s activation before changing state",
  (kind) => {
    const g = game([body], [body], "player-one", hero, hero, {
      setOnTurn: kind === "set-this-turn" ? 3 : 1,
      resourceCount: kind === "unpaid" ? 2 : 3,
    });
    g.playerOne.play(resource);
    const before = structuredClone(g.state);
    expect(g.playerTwo.respondFail(bargain)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("Dark Bargain rechecks the available choices after a response removes a Clash card", () => {
  const g = game();
  g.playerOne.play(resource);
  g.playerTwo.respond(bargain);
  g.playerOne.respond(bounce, g.playerOne.at(other, "clash"));
  settle(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  expect(g.playerOne.at(body, "clash")).toBeDefined();
  choose(g, body.name);
  settle(g);
  expect(g.playerOne.at(other, "hand")).toBeDefined();
  expect(g.playerOne.at(body, "oblivion")).toBeDefined();
});
it("Dark Bargain can send a chosen Clash token created by a response", () => {
  const tokens: AcActionCard = {
    ...bounce,
    id: "bargain-tokens",
    name: "Create Token",
    effects: [
      {
        type: "createTokens",
        amount: 1,
        token: {
          name: "Bargain Token",
          cardType: "clash",
          colors: ["red"],
          affiliation: "harbinger",
          attack: 1,
          defense: 1,
        },
      },
    ],
  };
  const g = game([body], [body], "player-one", hero, hero, { reply: tokens });
  g.playerOne.play(resource);
  g.playerTwo.respond(bargain);
  g.playerOne.respond(tokens);
  settle(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
  choose(g, "Bargain Token");
  settle(g);
  expect(g.playerOne.at(body, "clash")).toBeDefined();
  expect(g.state.sentToOblivionThisTurn).toEqual({ "player-one": 1, "player-two": 1 });
  expect(Object.values(g.state.cards).filter((c) => c.isToken && c.zone === "clash")).toHaveLength(
    0,
  );
});
it("Dark Bargain detaches the selected host's Weapon without sending that Weapon", () => {
  const g = game([body, other], [body, other], "player-two");
  const w = g.playerTwo.at(weapon, "accessory");
  g.playerTwo.attach(w, g.playerTwo.at(other, "clash"));
  begin(g);
  choose(g, other.name);
  choose(g, body.name);
  settle(g);
  expect(w.attachedTo).toBeUndefined();
  expect(w.zone).toBe("accessory");
  expect(g.state.sentToOblivionThisTurn).toEqual({ "player-one": 1, "player-two": 1 });
});
it("Dark Bargain records both actual health losses without counting them as damage", () => {
  const g = game([], [], "player-one", hero, hero, { p1Health: 1, p2Health: 1 });
  begin(g);
  expect(g.playerOne.health()).toBe(0);
  expect(g.playerTwo.health()).toBe(0);
  expect(g.state.nonClashDamageDealtByPlayer).toEqual({ "player-one": 0, "player-two": 0 });
  expect(g.state.moveLog.filter((e) => e.type === "effect.health")).toHaveLength(2);
  // The non-damage simultaneous-health-loss winner is an explicit card gap;
  // do not certify the engine's active-player fallback as an official ruling.
});
