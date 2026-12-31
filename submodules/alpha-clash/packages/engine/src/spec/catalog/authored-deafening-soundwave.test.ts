import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const trap = getCard("ac-ac4-051");
const hero: AcContenderCard = {
  id: "sound-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 1,
  defense: 0,
};
const resource: AcActionCard = {
  id: "sound-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const other: AcActionCard = { ...resource, id: "sound-other", name: "Other" };
const body: AcClashCard = {
  id: "sound-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 4,
  defense: 20,
};
const second: AcClashCard = { ...body, id: "sound-second", name: "Second" };
const third: AcClashCard = { ...body, id: "sound-third", name: "Third" };
const negate: AcActionCard = {
  ...resource,
  id: "sound-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const cancel: AcActionCard = {
  ...negate,
  id: "sound-cancel",
  name: "Cancel",
  counterTags: ["counter-attack"],
  effects: [{ type: "negateAttack" }],
};
const damage: AcActionCard = {
  ...cancel,
  id: "sound-damage",
  name: "Damage",
  counterTags: ["counter-trap"],
  effects: [
    {
      type: "dealDamage",
      damageType: "non-clash",
      target: { type: "contender", controller: "opponent", chosen: true },
      amount: 2,
    },
  ],
};
function fixture(
  setOnTurn = 1,
  resources = [resource, resource, resource],
  hand = [resource, other, negate, damage],
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [resource, other, body, second, third, negate, cancel, damage, ...resources],
    playerOne: { hand, clash: [body, second, third], deck: [resource, resource] },
    playerTwo: {
      contender: hero,
      health: 25,
      hand: [resource, other, cancel],
      clash: [body],
      resource: resources,
      accessory: [{ card: trap, faceDown: true, setOnTurn }],
      deck: [resource, resource],
    },
  });
}
function attack(g: Spec, target = g.playerTwo.contender()) {
  g.playerOne.attack(g.playerOne.at(body, "clash"), target);
}
function activate(g: Spec, modeIndex = 1, targetId = "player-one") {
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(trap, "accessory").instanceId,
    modeIndex,
    targetId,
  });
}
function fail(g: Spec, modeIndex?: number, targetId?: string) {
  return g.fail({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(trap, "accessory").instanceId,
    modeIndex,
    targetId,
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function discard(g: Spec, playerId: "player-one" | "player-two", card = other) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "target") throw new Error("Missing discard");
  expect(c.playerId).toBe(playerId);
  g.run({
    type: "resolveChoice",
    playerId,
    choiceId: c.id,
    optionId: g.asPlayer(playerId).at(card, "hand").instanceId,
  });
  settle(g);
}
function restrict() {
  const g = fixture();
  attack(g);
  activate(g);
  settle(g);
  g.clashToDamage();
  return g;
}
it("prevents contender clash damage and allows exactly one further attack", () => {
  const g = restrict();
  expect(g.playerTwo.health()).toBe(25);
  g.playerOne.attack(second, g.playerTwo.contender());
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(21);
  const before = structuredClone(g.state);
  expect(g.playerOne.attackFail(third, g.playerTwo.contender())).toContain("further attacks");
  expect(g.state).toEqual(before);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
});
it("prevents clash damage to both attacker and obstructing Clash", () => {
  const fragile = { ...body, id: "sound-fragile", defense: 3 };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [fragile, resource],
    playerOne: { clash: [fragile] },
    playerTwo: {
      clash: [fragile],
      resource: [resource, resource, resource],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
    },
  });
  g.playerOne.attack(fragile, g.playerTwo.contender());
  activate(g);
  settle(g);
  g.playerTwo.obstruct([fragile]);
  g.clashToDamage();
  for (const p of [g.playerOne, g.playerTwo]) {
    expect(p.at(fragile, "clash").zone).toBe("clash");
    expect(p.at(fragile, "clash").clashDamage).toBe(0);
    expect(p.at(fragile, "clash").phaseDamage).toBe(0);
  }
  expect(g.playerTwo.health()).toBe(25);
});
it("the targeted opponent chooses their discard", () => {
  const g = fixture();
  attack(g);
  activate(g, 0);
  settle(g);
  discard(g, "player-one");
  expect(g.playerOne.at(other, "oblivion")).toBeDefined();
  expect(g.playerOne.at(resource, "hand")).toBeDefined();
  expect(g.state.attackDeclarationLimitByPlayer).toEqual({});
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(25);
});
it("the discard mode can target its own player", () => {
  const g = fixture();
  attack(g);
  activate(g, 0, "player-two");
  settle(g);
  discard(g, "player-two");
  expect(g.playerTwo.at(other, "oblivion")).toBeDefined();
  expect(g.playerOne.at(other, "hand")).toBeDefined();
});
it("a target with an empty hand remains legal and prevention still resolves", () => {
  const g = fixture(1, undefined, []);
  attack(g);
  activate(g, 0);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(25);
});
it.each([
  [undefined, "player-one"],
  [2, "player-one"],
  [1, undefined],
  [1, "player-two"],
  [0, undefined],
])("rejects invalid mode %s or target %s before payment", (mode, target) => {
  const g = fixture();
  attack(g);
  const before = structuredClone(g.state);
  expect(fail(g, mode, target)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects a Contender object where a player target is required", () => {
  const g = fixture();
  attack(g);
  const before = structuredClone(g.state);
  expect(fail(g, 1, g.playerOne.contender().instanceId)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("cannot activate on the turn it was set", () => {
  const g = fixture(3);
  attack(g);
  const before = structuredClone(g.state);
  expect(fail(g, 1, "player-one")).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("requires three resources including two green", () => {
  const red = { ...resource, id: "sound-red", colors: ["red"] as const };
  const g = fixture(1, [resource, red, red]);
  attack(g);
  const before = structuredClone(g.state);
  expect(fail(g, 1, "player-one")).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("cannot activate against a played card", () => {
  const g = fixture();
  g.playerOne.play(resource);
  const before = structuredClone(g.state);
  expect(fail(g, 1, "player-one")).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a negated Trap installs neither damage prevention nor attack restriction", () => {
  const g = fixture();
  attack(g);
  activate(g);
  g.playerOne.respond(negate);
  settle(g);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(21);
  g.playerOne.attack(second, g.playerTwo.contender());
  g.clashToDamage();
  g.playerOne.attack(third, g.playerTwo.contender());
  expect(g.state.attackDeclarationLimitByPlayer).toEqual({});
});
it("non-clash damage still applies during the counter window", () => {
  const g = fixture();
  attack(g);
  activate(g);
  g.playerOne.respond(damage, g.playerTwo.contender());
  settle(g);
  expect(g.playerTwo.health()).toBe(23);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(23);
});
it("a further attack consumes the allowance even if negated", () => {
  const g = restrict();
  g.playerOne.attack(second, g.playerTwo.contender());
  g.playerTwo.respond(cancel);
  settle(g);
  expect(g.state.clash).toBeNull();
  expect(g.playerOne.attackFail(third, g.playerTwo.contender())).toContain("further attacks");
});
it("saved Standby and resolved restriction survive copies", () => {
  const g = fixture();
  attack(g);
  activate(g);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  copy.clashToDamage();
  const restored = Spec.fromState(structuredClone(copy.state));
  restored.playerOne.attack(second, restored.playerTwo.contender());
  restored.clashToDamage();
  expect(restored.playerOne.attackFail(third, restored.playerTwo.contender())).toContain(
    "further attacks",
  );
  expect(g.state.standby).toHaveLength(1);
});
it("saved discard belongs to the targeted player", () => {
  const g = fixture();
  attack(g);
  activate(g, 0);
  settle(g);
  const copy = Spec.fromState(structuredClone(g.state));
  discard(copy, "player-one");
  copy.clashToDamage();
  expect(copy.playerTwo.health()).toBe(25);
  expect(g.playerOne.at(other, "hand")).toBeDefined();
});
it("attack restriction expires at turn end", () => {
  const g = restrict();
  g.playerOne.attack(second, g.playerTwo.contender());
  g.clashToDamage();
  g.playerOne.endTurn();
  g.playerTwo.pass();
  expect(g.state.attackDeclarationLimitByPlayer).toEqual({});
  g.playerTwo.endTurn();
  g.playerOne.pass();
  g.playerOne.attack(third, g.playerTwo.contender());
  expect(g.state.clash).toBeTruthy();
});
it("the first player can restrict the attacking second player", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 4,
    definitions: [body, second, third, hero, resource],
    playerOne: {
      contender: hero,
      resource: [resource, resource, resource],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 3 }],
    },
    playerTwo: { contender: hero, clash: [body, second, third] },
  });
  g.playerTwo.attack(body, g.playerOne.contender());
  g.run({
    type: "respond",
    playerId: "player-one",
    cardId: g.playerOne.at(trap, "accessory").instanceId,
    modeIndex: 1,
    targetId: "player-two",
  });
  settle(g);
  g.clashToDamage();
  expect(g.playerOne.health()).toBe(30);
  g.playerTwo.attack(second, g.playerOne.contender());
  g.clashToDamage();
  expect(g.playerOne.health()).toBe(26);
  expect(g.playerTwo.attackFail(third, g.playerOne.contender())).toContain("further attacks");
});
it("mode is fixed when the Trap enters Standby", () => {
  const g = fixture();
  attack(g);
  activate(g, 0);
  expect(g.state.standby.at(-1)).toMatchObject({ modeIndex: 0, targetId: "player-one" });
  settle(g);
  discard(g, "player-one");
  expect(g.state.attackDeclarationLimitByPlayer).toEqual({});
});
it("failed declarations do not consume the remaining attack", () => {
  const g = restrict();
  const before = structuredClone(g.state);
  expect(g.playerOne.attackFail(second, g.playerOne.contender())).toBeTruthy();
  expect(g.state).toEqual(before);
  g.playerOne.attack(second, g.playerTwo.contender());
  g.clashToDamage();
  expect(g.playerOne.attackFail(third, g.playerTwo.contender())).toContain("further attacks");
});
