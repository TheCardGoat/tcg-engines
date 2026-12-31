import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const gotcha = getCard("ac-ac1-044");
const hero: AcContenderCard = {
  id: "gotcha-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const action: AcActionCard = {
  id: "gotcha-action",
  name: "Action",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
const trap: Extract<AcAccessoryCard, { subtype: "trap" }> = {
  id: "gotcha-trap",
  name: "Trap",
  cardType: "accessory",
  subtype: "trap",
  colors: [],
  cost: { total: 0 },
  counterTags: ["counter-play"],
  effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
};
const observer: AcClashCard = {
  id: "gotcha-observer",
  name: "Observer",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
  abilities: [
    {
      kind: "triggered",
      text: "Sent: gain one",
      trigger: { event: "sentToOblivion" },
      observer: { cardTypes: ["accessory"] },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Defeat: gain five",
      trigger: { event: "defeated" },
      observer: { cardTypes: ["accessory"] },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
    },
    {
      kind: "triggered",
      text: "Trap resolved: gain four",
      trigger: { event: "trapResolved" },
      observer: { cardTypes: ["accessory"], nameIncludes: trap.name },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 4 }],
    },
  ],
};
const ordinaryNegate: AcActionCard = {
  ...action,
  id: "gotcha-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...ordinaryNegate,
  id: "gotcha-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["accessory"], chosen: true } }],
};
const cancel: AcActionCard = { ...ordinaryNegate, id: "gotcha-cancel", name: "Cancel" };
const leaveWatcher: Extract<AcAccessoryCard, { subtype: "relic" }> = {
  id: "gotcha-leave-watcher",
  name: "Leave Watcher",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
  abilities: [
    {
      kind: "triggered",
      text: "When a friendly Trap leaves play, gain three health",
      trigger: { event: "leavesPlay" },
      observer: { controller: "friendly", cardTypes: ["accessory"], nameIncludes: trap.name },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 3 }],
    },
  ],
};
function game(answered: AcAccessoryCard = trap, helper?: AcAccessoryCard) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      action,
      answered,
      observer,
      ordinaryNegate,
      bounce,
      cancel,
      leaveWatcher,
      ...(helper ? [helper] : []),
    ],
    playerOne: {
      contender: hero,
      health: 20,
      clash: [observer],
      hand: [action, ordinaryNegate],
      deck: [action, action],
      resource: [gotcha, gotcha],
      accessory: [{ card: gotcha, faceDown: true, setOnTurn: 1 }],
    },
    playerTwo: {
      contender: hero,
      health: 20,
      hand: [bounce, cancel],
      accessory: [
        leaveWatcher,
        ...(helper ? [helper] : []),
        { card: answered, faceDown: true, setOnTurn: 1 },
      ],
    },
  });
}
function begin(g: Spec, answered = trap) {
  const played = g.playerOne.play(action);
  g.playerTwo.respond(answered);
  return played;
}
function settle(g: Spec) {
  for (let i = 0; i < 32 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it("Gotcha explicitly sends its negated Trap and fires sent and leave observers, without defeat or resolution", () => {
  const g = game();
  const played = begin(g);
  g.playerOne.respond(gotcha);
  settle(g);
  expect(g.playerOne.health()).toBe(21);
  expect(g.playerTwo.health()).toBe(23);
  expect(g.playerTwo.at(trap, "oblivion").zone).toBe("oblivion");
  expect(g.zone(played)).toBe("oblivion");
  expect(g.state.sentToOblivionThisTurn["player-two"]).toBe(1);
  expect(g.state.discardedThisTurn["player-two"]).toBe(0);
  expect(
    g.state.moveLog.filter((e) => e.type === "effect.sendToOblivion" && e.message.includes("Trap")),
  ).toHaveLength(1);
});
it("ordinary negation puts the Trap into Oblivion without a send event", () => {
  const g = game();
  begin(g);
  g.playerOne.respond(ordinaryNegate);
  settle(g);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(23);
  expect(g.state.sentToOblivionThisTurn["player-two"]).toBe(0);
});
it("saved Gotcha preserves its explicit send instruction", () => {
  const g = game();
  begin(g);
  g.playerOne.respond(gotcha);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.playerOne.health()).toBe(21);
  expect(copy.playerTwo.health()).toBe(23);
  expect(copy.state.sentToOblivionThisTurn["player-two"]).toBe(1);
});
it("negating Gotcha permits the original Trap to resolve and produces no send event", () => {
  const g = game();
  begin(g);
  g.playerOne.respond(gotcha);
  g.playerTwo.respond(cancel);
  settle(g);
  expect(g.playerTwo.health()).toBe(25);
  expect(g.state.sentToOblivionThisTurn["player-two"]).toBe(0);
  // The fixture observer sees the original Trap's normal resolution once.
  expect(g.playerOne.health()).toBe(24);
});
it("a bounced Trap's new hand object is not sent by Gotcha", () => {
  const g = game();
  begin(g);
  const old = g.playerTwo.at(trap, "accessory");
  g.playerOne.respond(gotcha);
  g.playerTwo.respond(bounce, old);
  settle(g);
  expect(g.zone(old)).toBe("hand");
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(23);
  expect(g.state.sentToOblivionThisTurn["player-two"]).toBe(0);
});
it("banish-on-leave replaces the send and does not fire Sent to Oblivion", () => {
  const replacement: Extract<AcAccessoryCard, { subtype: "relic" }> = {
    ...leaveWatcher,
    id: "gotcha-replacement",
    abilities: [
      {
        kind: "static",
        text: "Banish friendly Trap on leave",
        banishOnLeave: {
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            nameIncludes: trap.name,
          },
        },
      },
    ],
  };
  const g = game(trap, replacement);
  begin(g);
  const old = g.playerTwo.at(trap, "accessory");
  g.playerOne.respond(gotcha);
  settle(g);
  expect(g.zone(old)).toBe("banished");
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(23);
  expect(g.state.sentToOblivionThisTurn["player-two"]).toBe(0);
});
it("move protection can stop the independent send without restoring the negated effects", () => {
  const guard: Extract<AcAccessoryCard, { subtype: "relic" }> = {
    ...leaveWatcher,
    id: "gotcha-guard",
    abilities: [
      {
        kind: "static",
        text: "Friendly Traps cannot be sent by opponents",
        moveGuard: {
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            nameIncludes: trap.name,
          },
          opponentsOnly: true,
        },
      },
    ],
  };
  const g = game(trap, guard);
  begin(g);
  g.playerOne.respond(gotcha);
  settle(g);
  expect(g.playerTwo.at(trap, "accessory").faceDown).toBe(false);
  expect(g.playerOne.health()).toBe(20);
  expect(g.playerTwo.health()).toBe(20);
  expect(g.state.moveLog.some((e) => e.type === "effect.moveGuarded")).toBe(true);
  expect(g.state.sentToOblivionThisTurn["player-two"]).toBe(0);
});

it("sending a borrowed Trap uses its last controller for leave observers and its owner for Oblivion", () => {
  const take: AcActionCard = {
    ...action,
    id: "gotcha-take",
    name: "Take",
    effects: [
      { type: "takeControl", target: { type: "card", zones: ["accessory"], chosen: true } },
    ],
  };
  const reply: AcActionCard = {
    ...ordinaryNegate,
    id: "gotcha-reply",
    name: "Reply",
    counterTags: ["counter-play"],
    effects: [],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, action, trap, take, reply, leaveWatcher, observer],
    playerOne: {
      contender: hero,
      health: 20,
      hand: [take, action],
      deck: [action],
      accessory: [leaveWatcher],
    },
    playerTwo: {
      contender: hero,
      health: 20,
      clash: [observer],
      hand: [reply],
      resource: [gotcha, gotcha],
      accessory: [
        { card: trap, faceDown: true, setOnTurn: 1 },
        { card: gotcha, faceDown: true, setOnTurn: 1 },
      ],
    },
  });
  const old = g.playerTwo.at(trap, "accessory");
  g.playerOne.play(take, old);
  settle(g);
  expect(old.controller).toBe("player-one");
  g.playerOne.play(action);
  g.playerTwo.respond(reply);
  g.playerOne.respond(old);
  g.playerTwo.respond(gotcha);
  settle(g);
  expect(g.zone(old)).toBe("oblivion");
  expect(old.owner).toBe("player-two");
  expect(old.controller).toBe("player-two");
  expect(g.playerOne.health()).toBe(23);
  expect(g.playerTwo.health()).toBe(21);
  expect(g.state.sentToOblivionThisTurn["player-one"]).toBe(1);
  expect(g.state.sentToOblivionThisTurn["player-two"]).toBe(0);
});
