import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const side = getCard("ac-ac2-091");
const hero: AcContenderCard = {
  id: "side-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "side-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 10,
};
const action: AcActionCard = {
  id: "side-action",
  name: "Action",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
const trap: AcAccessoryCard = {
  id: "side-trap",
  name: "Trap",
  cardType: "accessory",
  subtype: "trap",
  colors: [],
  cost: { total: 0 },
  counterTags: ["counter-play"],
  effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
};
const relic: AcAccessoryCard = {
  id: "side-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const cancel: AcActionCard = {
  ...action,
  id: "side-cancel",
  name: "Cancel",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...cancel,
  id: "side-bounce",
  name: "Bounce",
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash", "accessory"], chosen: true } },
  ],
};
const create: AcActionCard = {
  ...cancel,
  id: "side-create",
  name: "Create",
  effects: [
    {
      type: "createTokens",
      controller: "opponent",
      amount: 1,
      token: { name: "Token", cardType: "clash", affiliation: "alpha", attack: 1, defense: 1 },
    },
  ],
};
const steal: AcActionCard = {
  ...cancel,
  id: "side-steal",
  name: "Steal",
  effects: [{ type: "takeControl", target: { type: "card", zones: ["accessory"], chosen: true } }],
};
const ambush: AcClashCard = {
  ...body,
  id: "side-ambush",
  name: "Ambush",
  keywords: ["ambush"],
  counterTags: ["counter-play"],
  ambushCost: { default: { total: 0 } },
  abilities: [
    {
      kind: "triggered",
      text: "Enter: Gain two health",
      trigger: { event: "enterPlay" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
    },
  ],
};
function game(
  count = 2,
  resources = 2,
  answered: AcAccessoryCard | AcClashCard = trap,
  setOnTurn = 1,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, body, action, trap, answered, relic, cancel, bounce, create, steal, ambush],
    playerOne: {
      contender: hero,
      health: 20,
      clash: Array.from({ length: count }, () => body),
      hand: [action],
      deck: [action, action],
      resource: Array.from({ length: resources }, () => action),
      accessory: [{ card: side, faceDown: true, setOnTurn }],
    },
    playerTwo: {
      contender: hero,
      health: 20,
      hand: [cancel, bounce, create, steal],
      accessory: [relic, { card: answered, faceDown: true, setOnTurn: 1 }],
    },
  });
}
function begin(g: Spec, answered: AcAccessoryCard | AcClashCard = trap) {
  const played = g.playerOne.play(action);
  g.playerTwo.respond(answered);
  return played;
}
function settle(g: Spec) {
  for (let i = 0; i < 32 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, optionId = "yes") {
  const c = g.state.pendingChoices[0]!;
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(g);
}
it("negates the answered Trap, re-sets it for its owner, then optionally sends an Accessory", () => {
  const g = game();
  const played = begin(g);
  const old = g.playerTwo.at(trap, "accessory");
  const target = g.playerTwo.at(relic, "accessory");
  g.playerOne.respond(side, target);
  settle(g);
  expect(old.faceDown).toBe(true);
  expect(old.setOnTurn).toBe(3);
  expect(old.zone).toBe("accessory");
  expect(g.playerTwo.health()).toBe(20);
  answer(g);
  expect(g.zone(target)).toBe("oblivion");
  expect(g.zone(played)).toBe("oblivion");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.at(side, "oblivion").zone).toBe("oblivion");
  expect(
    g.state.moveLog.some((e) => e.type === "effect.negate" && e.message.includes("face down")),
  ).toBe(true);
});
it("can omit the optional target even with two Clash cards", () => {
  const g = game();
  begin(g);
  g.playerOne.respond(side);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(trap, "accessory").faceDown).toBe(true);
});
it("can decline the optional send", () => {
  const g = game();
  begin(g);
  const target = g.playerTwo.at(relic, "accessory");
  g.playerOne.respond(side, target);
  settle(g);
  answer(g, "no");
  expect(g.zone(target)).toBe("accessory");
});
it("one friendly Clash prevents the send but does not prevent negation", () => {
  const g = game(1);
  begin(g);
  g.playerOne.respond(side, g.playerTwo.at(relic, "accessory"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(trap, "accessory").faceDown).toBe(true);
});
it("losing a friendly Clash in response disables the send at resolution", () => {
  const g = game();
  begin(g);
  g.playerOne.respond(side, g.playerTwo.at(relic, "accessory"));
  g.playerTwo.respond(bounce, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("a second friendly Clash created in response enables the send", () => {
  const g = game(1);
  begin(g);
  g.playerOne.respond(side, g.playerTwo.at(relic, "accessory"));
  g.playerTwo.respond(create);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(1);
  answer(g);
  expect(g.playerTwo.at(relic, "oblivion").zone).toBe("oblivion");
});
it("a returned send target does not stop negating and re-setting the Trap", () => {
  const g = game();
  begin(g);
  const target = g.playerTwo.at(relic, "accessory");
  g.playerOne.respond(side, target);
  g.playerTwo.respond(bounce, target);
  settle(g);
  expect(g.zone(target)).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(trap, "accessory").faceDown).toBe(true);
});
it("negating Sideswipe lets the original Trap resolve", () => {
  const g = game();
  begin(g);
  g.playerOne.respond(side, g.playerTwo.at(relic, "accessory"));
  g.playerTwo.respond(cancel);
  settle(g);
  expect(g.playerTwo.health()).toBe(22);
  expect(g.playerTwo.at(trap, "oblivion").zone).toBe("oblivion");
  expect(g.playerTwo.at(relic, "accessory").zone).toBe("accessory");
});
it("does not re-set a new hand object, while its independent optional send can resolve", () => {
  const g = game();
  begin(g);
  const old = g.playerTwo.at(trap, "accessory");
  g.playerOne.respond(side, g.playerTwo.at(relic, "accessory"));
  g.playerTwo.respond(bounce, old);
  settle(g);
  answer(g);
  expect(g.zone(old)).toBe("hand");
  expect(g.playerTwo.health()).toBe(20);
});
it("can send the same Trap it just put face down", () => {
  const g = game();
  begin(g);
  const old = g.playerTwo.at(trap, "accessory");
  g.playerOne.respond(side, old);
  settle(g);
  answer(g);
  expect(g.zone(old)).toBe("oblivion");
});
it("saved Standby preserves the answered Trap and optional target", () => {
  const g = game();
  begin(g);
  g.playerOne.respond(side, g.playerTwo.at(relic, "accessory"));
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  answer(copy);
  expect(copy.playerTwo.at(trap, "accessory").faceDown).toBe(true);
  expect(copy.playerTwo.at(relic, "oblivion").zone).toBe("oblivion");
});
it("saved optional choice does not negate or re-set twice", () => {
  const g = game();
  begin(g);
  g.playerOne.respond(side, g.playerTwo.at(relic, "accessory"));
  settle(g);
  const copy = Spec.fromState(structuredClone(g.state));
  answer(copy);
  expect(
    copy.state.moveLog.filter((e) => e.type === "effect.negate" && e.message.includes("face down")),
  ).toHaveLength(1);
});
it("rejects a non-Accessory target before paying", () => {
  const g = game();
  begin(g);
  expect(g.playerOne.respondFail(side, g.playerOne.at(body, "clash"))).not.toBe("");
  expect(g.state.cards[g.playerOne.at(side, "accessory").instanceId].faceDown).toBe(true);
  expect(Object.values(g.state.cards).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    2,
  );
});
for (const [resources, setOnTurn] of [
  [1, 1],
  [2, 3],
])
  it(`rejects activation with resources=${resources} and setOnTurn=${setOnTurn}`, () => {
    const g = game(2, resources, trap, setOnTurn);
    begin(g);
    expect(g.playerOne.respondFail(side)).not.toBe("");
    expect(g.playerOne.at(side, "accessory").faceDown).toBe(true);
  });
it("supports an Ambush card functioning as the answered Trap", () => {
  const g = game(2, 2, ambush);
  begin(g, ambush);
  g.playerOne.respond(side);
  settle(g);
  const old = g.playerTwo.at(ambush, "accessory");
  expect(old.faceDown).toBe(true);
  expect(old.setOnTurn).toBe(3);
  expect(g.playerTwo.health()).toBe(20);
});
it("keeps the resolving effect's controller if Sideswipe changes control", () => {
  const g = game();
  begin(g);
  const source = g.playerOne.at(side, "accessory");
  const target = g.playerTwo.at(relic, "accessory");
  g.playerOne.respond(side, target);
  g.playerTwo.respond(steal, source);
  settle(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-one");
  answer(g);
  expect(g.zone(target)).toBe("oblivion");
});
it("the re-set Trap cannot activate again on the same turn", () => {
  const g = game();
  begin(g);
  g.playerOne.respond(side);
  settle(g);
  g.playerOne.play(g.playerOne.at(action, "hand"));
  expect(g.playerTwo.respondFail(trap)).toContain("turn it was set");
});

it("only the Sideswipe controller can answer its optional send", () => {
  const g = game();
  begin(g);
  g.playerOne.respond(side, g.playerTwo.at(relic, "accessory"));
  settle(g);
  const choice = g.state.pendingChoices[0]!;
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: choice.id, optionId: "yes" }),
  ).not.toBe("");
});
it("Sideswipe cannot answer an ordinary card-play window", () => {
  const g = game();
  g.playerOne.play(action);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-one",
      cardId: g.playerOne.at(side, "accessory").instanceId,
    }),
  ).not.toBe("");
  expect(g.playerOne.at(side, "accessory").faceDown).toBe(true);
});
it("the optional send can target a friendly Accessory, including Sideswipe itself", () => {
  const g = game();
  begin(g);
  const source = g.playerOne.at(side, "accessory");
  g.playerOne.respond(side, source);
  settle(g);
  answer(g);
  expect(g.zone(source)).toBe("oblivion");
  expect(g.playerTwo.at(trap, "accessory").faceDown).toBe(true);
});
it("a borrowed Trap goes face down to its owner rather than its current controller", () => {
  const take: AcActionCard = { ...steal, id: "side-take-basic", subtype: "basic", counterTags: [] };
  const reply: AcActionCard = {
    ...cancel,
    id: "side-reply",
    counterTags: ["counter-play"],
    effects: [],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, action, trap, take, reply],
    playerOne: { contender: hero, health: 20, hand: [take, action], deck: [action] },
    playerTwo: {
      contender: hero,
      health: 20,
      hand: [reply],
      resource: [action, action],
      accessory: [
        { card: trap, faceDown: true, setOnTurn: 1 },
        { card: side, faceDown: true, setOnTurn: 1 },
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
  g.playerTwo.respond(side);
  settle(g);
  expect(old.controller).toBe("player-two");
  expect(old.owner).toBe("player-two");
  expect(old.faceDown).toBe(true);
  expect(old.setOnTurn).toBe(3);
  expect(g.playerOne.health()).toBe(20);
});
it("Gotcha also recognizes an activated Ambush as a Trap", () => {
  const gotcha = getCard("ac-ac1-044");
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, action, ambush],
    playerOne: {
      contender: hero,
      hand: [action],
      deck: [action],
      resource: [gotcha, gotcha],
      accessory: [{ card: gotcha, faceDown: true, setOnTurn: 1 }],
    },
    playerTwo: {
      contender: hero,
      health: 20,
      accessory: [{ card: ambush, faceDown: true, setOnTurn: 1 }],
    },
  });
  g.playerOne.play(action);
  g.playerTwo.respond(ambush);
  g.playerOne.respond(gotcha);
  settle(g);
  expect(g.playerTwo.at(ambush, "oblivion").zone).toBe("oblivion");
  expect(g.playerTwo.health()).toBe(20);
});
