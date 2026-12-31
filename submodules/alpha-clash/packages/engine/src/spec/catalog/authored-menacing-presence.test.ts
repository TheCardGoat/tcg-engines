import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcClashgroundCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const trap = getCard("ac-ac3-019");
const hero: AcContenderCard = {
  id: "menacing-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "menacing-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 20,
};
const resource: AcActionCard = {
  id: "menacing-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const ground: AcClashgroundCard = {
  id: "menacing-ground",
  name: "Ground",
  cardType: "clashground",
  colors: [],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "Friendly Clash cards get +2/+0",
      statMod: {
        target: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
        attack: 2,
        defense: 0,
      },
    },
    {
      kind: "triggered",
      text: "Whenever you play an Action, gain one health",
      trigger: { event: "cardPlayed" },
      observer: { controller: "friendly", cardTypes: ["action"] },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
    {
      kind: "activated",
      text: "Gain two health",
      effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
    },
  ],
};
const bounce: AcActionCard = {
  ...resource,
  id: "menacing-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clashground"], zones: ["clashground"], chosen: true },
    },
  ],
};
const control: AcActionCard = {
  ...bounce,
  id: "menacing-control",
  name: "Control",
  effects: [
    {
      type: "takeControl",
      target: { type: "card", cardTypes: ["clashground"], zones: ["clashground"], chosen: true },
    },
  ],
};
const negate: AcActionCard = {
  ...bounce,
  id: "menacing-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
function game(owner: "attacker" | "defender" | "none" = "attacker", resources = 2, setOnTurn = 1) {
  return Spec.fromFixture({
    turnNumber: 2,
    definitions: [hero, body, resource, ground, bounce, control, negate],
    playerOne: {
      contender: hero,
      health: 20,
      clash: [body],
      clashground: owner === "attacker" ? [ground] : [],
      hand: [resource, resource, bounce, control, negate],
    },
    playerTwo: {
      contender: hero,
      health: 20,
      clash: [body],
      clashground: owner === "defender" ? [ground] : [],
      accessory: [{ card: trap, faceDown: true, setOnTurn }],
      resource: Array.from({ length: resources }, () => resource),
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function attack(g: Spec) {
  g.playerOne.attack(body, g.playerTwo.contender());
}
function finish(g: Spec) {
  for (let n = 0; g.state.clash && n < 20; n++) {
    if (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
    else {
      const step = g.state.clash.step;
      g.asPlayer(
        step === "attackerBuff" ||
          (step === "beforeDamage" && !g.state.clash.attackerPassedBeforeDamage)
          ? "player-one"
          : "player-two",
      ).passRound();
    }
  }
  expect(g.state.clash).toBeNull();
}
it("Menacing Presence suppresses opposing statics, activations, and later triggers until turn end", () => {
  const g = game();
  expect(g.playerOne.atk(body)).toBe(5);
  attack(g);
  g.playerTwo.respond(trap);
  settle(g);
  expect(g.playerOne.atk(body)).toBe(3);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.moveLog.some((e) => e.public && e.message.includes("Ground loses all"))).toBe(
    true,
  );
  finish(g);
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(ground, 2)).toContain("suppressed");
  expect(g.state).toEqual(before);
  g.playerOne.playAndResolve(resource);
  expect(g.playerOne.health()).toBe(20);
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  expect(g.playerOne.atk(body)).toBe(5);
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.activate(ground, 2);
  settle(g);
  expect(g.playerOne.health()).toBe(22);
  g.playerOne.playAndResolve(resource);
  expect(g.playerOne.health()).toBe(23);
});
it.each(["defender", "none"] as const)(
  "Menacing Presence resolves without suppressing when the ground is %s",
  (owner) => {
    const g = game(owner);
    attack(g);
    g.playerTwo.respond(trap);
    settle(g);
    if (owner === "defender") expect(g.playerTwo.atk(body)).toBe(5);
    expect(
      Object.values(g.state.cards).some((c) => c.temporaryMods.some((m) => m.suppressAbilities)),
    ).toBe(false);
    expect(g.playerTwo.at(trap, "oblivion").faceDown).toBe(false);
  },
);
it("A removed opposing Clashground is not suppressed in hand", () => {
  const g = game();
  const target = g.playerOne.at(ground, "clashground");
  attack(g);
  g.playerTwo.respond(trap);
  g.playerOne.respond(bounce, target);
  settle(g);
  expect(g.zone(target)).toBe("hand");
  expect(target.temporaryMods).toHaveLength(0);
  expect(g.playerOne.atk(body)).toBe(3);
});
it("Menacing Presence uses current control when it resolves", () => {
  const g = game("defender");
  const target = g.playerTwo.at(ground, "clashground");
  attack(g);
  g.playerTwo.respond(trap);
  g.playerOne.respond(control, target);
  settle(g);
  expect(target.controller).toBe("player-one");
  expect(g.playerOne.atk(body)).toBe(3);
  expect(target.temporaryMods.some((m) => m.suppressAbilities)).toBe(true);
});
it("Negating Menacing Presence preserves the ground's effects", () => {
  const g = game();
  attack(g);
  g.playerTwo.respond(trap);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerOne.atk(body)).toBe(5);
});
it("Saved Standby and resolved suppression survive copies", () => {
  const g = game();
  attack(g);
  g.playerTwo.respond(trap);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.playerOne.atk(body)).toBe(3);
  expect(g.playerOne.atk(body)).toBe(5);
  const resolved = Spec.fromState(structuredClone(copy.state));
  expect(resolved.playerOne.atk(body)).toBe(3);
  finish(resolved);
  resolved.playerOne.endTurn();
  resolved.playerTwo.passRound();
  expect(resolved.playerOne.atk(body)).toBe(5);
});
it.each(["same turn", "cost", "window"])(
  "Menacing Presence rejects an invalid %s without mutation",
  (invalid) => {
    const g = game("attacker", invalid === "cost" ? 1 : 2, invalid === "same turn" ? 2 : 1);
    if (invalid === "window") g.playerOne.play(resource);
    else attack(g);
    const before = structuredClone(g.state);
    g.playerTwo.respondFail(trap);
    expect(g.state).toEqual(before);
  },
);
