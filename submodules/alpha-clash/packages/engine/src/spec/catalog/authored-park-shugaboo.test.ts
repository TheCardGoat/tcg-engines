import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../state.ts";
import { Spec } from "../../testing/index.ts";
const park = getCard("ac-ac3-084"),
  shugaboo = getCard("ac-ac3-p02");
const hero: AcContenderCard = {
  id: "park-hero",
  name: "Mean-Streak, Test",
  cardType: "contender",
  colors: ["blue"],
  health: 30,
  attack: 1,
  defense: 0,
};
const body: AcClashCard = {
  id: "park-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 5,
};
const other: AcClashCard = { ...body, id: "park-other", name: "Other" };
const resource: AcActionCard = {
  id: "park-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const mill: AcActionCard = {
  ...resource,
  id: "park-mill",
  name: "Mill",
  effects: [{ type: "diminish", controller: "opponent", amount: 2 }],
};
const discard: AcActionCard = {
  ...resource,
  id: "park-discard",
  name: "Discard",
  effects: [{ type: "discard", controller: "friendly", amount: 2 }],
};
const send: AcActionCard = {
  ...resource,
  id: "park-send",
  name: "Send",
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        controller: "any",
        zones: ["resource", "clash", "accessory"],
        chosen: true,
      },
    },
  ],
};
const kill: AcActionCard = {
  ...resource,
  id: "park-kill",
  name: "Kill",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", controller: "any", cardTypes: ["clash"], chosen: true },
      amount: 20,
      damageType: "non-clash",
    },
  ],
};
const seed: AcActionCard = {
  ...resource,
  id: "park-seed",
  name: "Seed",
  effects: [
    {
      type: "addCounters",
      counter: "streak",
      amount: 1,
      target: { type: "card", controller: "any", cardTypes: ["clash"], chosen: true },
    },
  ],
};
const ward: AcAccessoryCard = {
  id: "shugaboo-ward",
  name: "Ward",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "Weapons cannot leave",
      moveGuard: {
        target: { type: "card", cardTypes: ["accessory"], subtypes: ["weapon"] },
        destinations: ["oblivion"],
      },
    },
  ],
};
function answer(game: Spec, optionId: string) {
  game.resolveTriggerOrder();
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  game.resolveTriggerOrder();
}
function parkGame(activePlayer: "player-one" | "player-two" = "player-one") {
  return Spec.fromFixture({
    activePlayer,
    definitions: [hero, body, other, resource, mill, discard, send, kill],
    playerOne: {
      contender: hero,
      clashground: [park],
      hand: [mill, discard, send, kill, resource, resource],
      clash: [body],
      resource: [resource],
      deck: [resource, other],
    },
    playerTwo: { contender: hero, hand: [mill], clash: [body], deck: [resource, other] },
  });
}
it.each(["player-one", "player-two"] as const)(
  "Central Park charges the receiving Oblivion for diminish by %s",
  (seat) => {
    const game = parkGame(seat);
    const player = game.asPlayer(seat);
    player.playAndResolve(mill);
    game.resolveTriggerOrder();
    expect(game.asPlayer(seat).health()).toBe(29);
    expect(game.asPlayer(seat === "player-one" ? "player-two" : "player-one").health()).toBe(28);
  },
);
it("Central Park charges for each discard and the resolving Action", () => {
  const game = parkGame();
  game.playerOne.playAndResolve(discard);
  game.resolveTriggerOrder();
  while (game.state.pendingChoices.length) {
    const c = game.state.pendingChoices[0];
    if (c.kind !== "target") throw new Error("Expected discard choice");
    answer(game, c.candidates[0]);
  }
  expect(game.playerOne.health()).toBe(27);
  expect(game.playerTwo.health()).toBe(30);
});
it.each(["resource", "clash"] as const)(
  "Central Park ignores cards leaving the %s Zone",
  (zone) => {
    const game = parkGame();
    const card =
      zone === "resource"
        ? game.playerOne.at(resource, "resource")
        : game.playerTwo.at(body, "clash");
    game.playerOne.playAndResolve(send, card);
    game.resolveTriggerOrder();
    expect(game.playerOne.health()).toBe(29);
    expect(game.playerTwo.health()).toBe(30);
  },
);
it("Central Park ignores defeats from play", () => {
  const game = parkGame();
  game.playerOne.playAndResolve(kill, game.playerTwo.at(body, "clash"));
  game.resolveTriggerOrder();
  expect(game.playerOne.health()).toBe(29);
  expect(game.playerTwo.health()).toBe(30);
});
it("Central Park loses health rather than dealing defended damage", () => {
  const defended: AcContenderCard = { ...hero, id: "park-defended", defense: 20 };
  const game = Spec.fromFixture({
    definitions: [defended, resource],
    playerOne: { contender: defended, clashground: [park], hand: [resource] },
  });
  game.playerOne.playAndResolve(resource);
  game.resolveTriggerOrder();
  expect(game.playerOne.health()).toBe(29);
});
function companionGame(attached = true, guard = false) {
  const game = Spec.fromFixture({
    definitions: [hero, body, other, resource, seed, ward],
    playerOne: {
      contender: hero,
      clash: [body, other],
      accessory: guard ? [shugaboo, ward] : [shugaboo],
      resource: [resource],
      hand: [seed, seed],
      deck: [resource],
    },
    playerTwo: { contender: hero, clash: [body] },
  });
  if (attached) game.playerOne.attach(shugaboo, game.playerOne.contender());
  return game;
}
it("Shugaboo requires Mean-Streak and grants attached attack and Superspeed", () => {
  const wrong: AcContenderCard = { ...hero, id: "shugaboo-wrong", name: "Wrong" };
  const game = Spec.fromFixture({
    definitions: [wrong, resource],
    playerOne: { contender: wrong, accessory: [shugaboo], resource: [resource] },
  });
  expect(game.playerOne.attachFail(shugaboo, game.playerOne.contender())).toContain("printed host");
  const attached = companionGame();
  expect(attached.playerOne.atk(attached.playerOne.contender())).toBe(2);
  expect(effectiveKeywords(attached.state, attached.playerOne.contender().instanceId)).toContain(
    "superspeed",
  );
});
it.each([true, false])(
  "Shugaboo Enter can accept=%s readying and two Streak Counters",
  (accept) => {
    const game = Spec.fromFixture({
      definitions: [hero, body, resource],
      playerOne: {
        contender: hero,
        hand: [shugaboo],
        clash: [{ card: body, ready: false }],
        resource: [resource, resource, resource, resource],
      },
    });
    game.playerOne.playAndResolve(shugaboo);
    game.resolveTriggerOrder();
    answer(game, accept ? "yes" : "no");
    if (accept) answer(game, game.playerOne.at(body, "clash").instanceId);
    expect(game.playerOne.at(body, "clash").ready).toBe(accept);
    expect(game.playerOne.at(body, "clash").counters.streak ?? 0).toBe(accept ? 2 : 0);
  },
);
it("Shugaboo sends itself and increments only friendly Clash cards already carrying Streak", () => {
  const game = companionGame();
  const own = game.playerOne.at(body, "clash"),
    foe = game.playerTwo.at(body, "clash");
  game.playerOne.playAndResolve(seed, own);
  game.resolveTriggerOrder();
  game.playerOne.playAndResolve(seed, foe);
  game.resolveTriggerOrder();
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  game.clashToDamage();
  game.resolveTriggerOrder();
  answer(game, "yes");
  expect(game.playerOne.zone(shugaboo)).toBe("oblivion");
  expect(own.counters.streak).toBe(2);
  expect(foe.counters.streak).toBe(1);
  expect(game.playerOne.at(other, "clash").counters.streak ?? 0).toBe(0);
  expect(effectiveKeywords(game.state, game.playerOne.contender().instanceId)).not.toContain(
    "superspeed",
  );
});
it.each(["decline", "prevent"])("Shugaboo does not increment counters after %s", (mode) => {
  const game = companionGame(true, mode === "prevent");
  const own = game.playerOne.at(body, "clash");
  game.playerOne.playAndResolve(seed, own);
  game.resolveTriggerOrder();
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  game.clashToDamage();
  game.resolveTriggerOrder();
  answer(game, mode === "decline" ? "no" : "yes");
  expect(own.counters.streak).toBe(1);
  expect(game.playerOne.zone(shugaboo)).toBe("accessory");
});
it("Unattached Shugaboo does not watch Contender attacks", () => {
  const game = companionGame(false);
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  game.clashToDamage();
  game.resolveTriggerOrder();
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(1);
});
it("Shugaboo ignores a friendly Clash attack", () => {
  const game = companionGame();
  game.playerOne.attack(body, game.playerTwo.contender());
  game.clashToDamage();
  game.resolveTriggerOrder();
  expect(game.state.pendingChoices).toHaveLength(0);
});

it("Central Park ignores a facedown card leaving the Accessory Zone", () => {
  const game = Spec.fromFixture({
    definitions: [hero, resource, send, ward],
    playerOne: {
      contender: hero,
      clashground: [park],
      hand: [send],
      accessory: [{ card: ward, faceDown: true }],
    },
  });
  game.playerOne.playAndResolve(send, game.playerOne.at(ward, "accessory"));
  game.resolveTriggerOrder();
  expect(game.playerOne.health()).toBe(29);
});
it("Copied Shugaboo Attack choice preserves counter recipients", () => {
  const game = companionGame();
  game.playerOne.playAndResolve(seed, game.playerOne.at(body, "clash"));
  game.resolveTriggerOrder();
  game.playerOne.attack(game.playerOne.contender(), game.playerTwo.contender());
  game.clashToDamage();
  game.resolveTriggerOrder();
  const copy = Spec.fromState(structuredClone(game.state));
  answer(game, "yes");
  answer(copy, "yes");
  expect(copy.state).toEqual(game.state);
});
