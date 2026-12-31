import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { projectState } from "../../index.ts";
const trap = getCard("ac-ac4-081");
const resource: AcActionCard = {
  id: "scourge-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const buff: AcActionCard = {
  ...resource,
  id: "scourge-buff",
  name: "Buff",
  subtype: "clash-buff",
  effects: [],
};
const secondBuff: AcActionCard = { ...buff, id: "scourge-other-buff", name: "Other Buff" };
const body: AcClashCard = {
  id: "scourge-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 5,
  defense: 10,
};
const other: AcClashCard = { ...body, id: "scourge-other", name: "Other" };
const negate: AcActionCard = {
  ...resource,
  id: "scourge-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...negate,
  id: "scourge-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
function fixture(
  open = true,
  deck = [resource, buff, secondBuff, resource],
  resources = [resource, resource, resource],
  setOnTurn = 1,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    portalOpen: open,
    definitions: [resource, buff, secondBuff, body, other, negate, bounce, ...resources],
    playerOne: { clash: [body, other], hand: [buff, negate, bounce], deck: [resource, resource] },
    playerTwo: {
      clash: [other],
      hand: [buff],
      resource: resources,
      accessory: [{ card: trap, faceDown: true, setOnTurn }],
      deck,
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function activate(g: Spec) {
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.respond(trap, g.playerOne.at(body, "clash"));
  settle(g);
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing search");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
  settle(g);
}
function buffStep(g: Spec) {
  if (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
  expect(g.state.clash?.step).toBe("obstruct");
  g.playerTwo.passRound();
  expect(g.state.clash?.step).toBe("attackerBuff");
}
it("reduces the attacker and searches for a chosen Clash Buff", () => {
  const g = fixture();
  const order = g.state.deckOrder["player-two"].slice();
  activate(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(3);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(8);
  choose(g, "Other Buff");
  expect(g.playerTwo.at(secondBuff, "hand")).toBeDefined();
  expect(g.state.deckOrder["player-two"]).toEqual(
    order.filter((id) => g.state.cards[id].definitionId !== secondBuff.id),
  );
  expect(g.state.moveLog.some((l) => l.type === "effect.reveal")).toBe(false);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
});
it("may fail to find despite an eligible Buff", () => {
  const g = fixture();
  const order = g.state.deckOrder["player-two"].slice();
  activate(g);
  choose(g, "Done");
  expect(g.state.deckOrder["player-two"]).toEqual(order);
  expect(g.playerTwo.handCount()).toBe(1);
});
it.each([{ deck: [] }, { deck: [resource] }])(
  "a deck without Buffs finishes without a choice",
  ({ deck }) => {
    const g = fixture(true, deck);
    activate(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerTwo.handCount()).toBe(1);
  },
);
it("the closed Portal skips search but still prevents its caster's Buff", () => {
  const g = fixture(false);
  activate(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  buffStep(g);
  g.playerOne.pass();
  const before = structuredClone(g.state);
  g.playerTwo.playFail(buff, g.playerTwo.at(other, "clash"));
  expect(g.state).toEqual(before);
});
it("the attacker can still play a Clash Buff", () => {
  const g = fixture();
  activate(g);
  choose(g, "Done");
  buffStep(g);
  g.playerOne.play(buff, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.at(buff, "oblivion")).toBeDefined();
});
it("the caster's restriction expires at Clash end while the stats persist", () => {
  const g = fixture(false);
  activate(g);
  g.clashToDamage();
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(3);
  g.playerOne.attack(other, g.playerTwo.contender());
  buffStep(g);
  g.playerOne.pass();
  g.playerTwo.play(buff, g.playerTwo.at(other, "clash"));
  settle(g);
  expect(g.playerTwo.at(buff, "oblivion")).toBeDefined();
  g.clashToDamage();
  g.playerOne.endTurn();
  g.playerTwo.pass();
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(5);
});
it("saved search retains the current-Clash restriction", () => {
  const g = fixture();
  activate(g);
  const copy = Spec.fromState(structuredClone(g.state));
  choose(copy, "Buff");
  buffStep(copy);
  copy.playerOne.pass();
  copy.playerTwo.playFail(buff, copy.playerTwo.at(other, "clash"));
  expect(g.state.pendingChoices).toHaveLength(1);
});
it("only the caster sees hidden search labels", () => {
  const g = fixture();
  activate(g);
  expect(projectState(g.state, "player-two").pendingChoices).toHaveLength(1);
  expect(projectState(g.state, "player-one").pendingChoices).toHaveLength(0);
  expect(projectState(g.state, "spectator").pendingChoices).toHaveLength(0);
});
it.each(["other", "contender", "missing"])("rejects %s target before payment", (kind) => {
  const g = fixture();
  g.playerOne.attack(body, g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(
    trap,
    kind === "other"
      ? g.playerOne.at(other, "clash")
      : kind === "contender"
        ? g.playerOne.contender()
        : undefined,
  );
  expect(g.state).toEqual(before);
});
it("negation cancels stats, search and restriction", () => {
  const g = fixture();
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.respond(trap, g.playerOne.at(body, "clash"));
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(5);
  expect(g.state.pendingChoices).toHaveLength(0);
  buffStep(g);
  g.playerOne.pass();
  g.playerTwo.play(buff, g.playerTwo.at(other, "clash"));
  settle(g);
});
it("a lost target prevents all follow-up effects", () => {
  const g = fixture();
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.respond(trap, g.playerOne.at(body, "clash"));
  g.playerOne.respond(bounce, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.contender().temporaryMods.some((m) => m.preventClashBuffs)).toBe(false);
});
it.each([
  [2, 1],
  [3, 3],
])("rejects resources %s or current set turn %s", (count, turn) => {
  const g = fixture(
    true,
    undefined,
    Array.from({ length: count }, () => resource),
    turn,
  );
  g.playerOne.attack(body, g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(trap, g.playerOne.at(body, "clash"));
  expect(g.state).toEqual(before);
});
it("requires at least one white resource", () => {
  const red: AcActionCard = { ...resource, id: "scourge-red", colors: ["red"] };
  const g = fixture(true, undefined, [red, red, red]);
  g.playerOne.attack(body, g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(trap, g.playerOne.at(body, "clash"));
  expect(g.state).toEqual(before);
});
it("the first player restricts only their own defending Buff step", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 4,
    definitions: [resource, buff, body, other],
    playerOne: {
      hand: [buff],
      clash: [other],
      resource: [resource, resource, resource],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 3 }],
    },
    playerTwo: { clash: [body], hand: [buff] },
  });
  g.playerTwo.attack(body, g.playerOne.contender());
  g.playerOne.respond(trap, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(3);
  g.playerOne.passRound();
  expect(g.state.clash?.step).toBe("attackerBuff");
  g.playerTwo.play(buff, g.playerTwo.at(body, "clash"));
  settle(g);
  g.playerOne.playFail(buff, g.playerOne.at(other, "clash"));
  expect(
    g.state.moveLog.some(
      (l) => l.type === "effect.preventClashBuffs" && l.message.endsWith("this Clash."),
    ),
  ).toBe(true);
});
it("Portal state at resolution controls the search", () => {
  const toggle: AcActionCard = {
    ...negate,
    id: "scourge-toggle",
    name: "Toggle",
    effects: [{ type: "activatePortal" }],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [resource, buff, body, toggle],
    playerOne: { clash: [body], hand: [toggle] },
    playerTwo: {
      resource: [resource, resource, resource],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
      deck: [buff],
    },
  });
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.respond(trap, g.playerOne.at(body, "clash"));
  g.playerOne.respond(toggle);
  settle(g);
  expect(g.state.portalOpen).toBe(false);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.handCount()).toBe(0);
  expect(g.playerTwo.contender().temporaryMods.some((m) => m.preventClashBuffs)).toBe(true);
});
it("a lethal reduction finishes the search and leaves no restriction after the Clash ends", () => {
  const fragile: AcClashCard = { ...body, id: "scourge-fragile", defense: 2 };
  const g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions: [resource, buff, fragile],
    playerOne: { clash: [fragile] },
    playerTwo: {
      resource: [resource, resource, resource],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
      deck: [buff],
    },
  });
  g.playerOne.attack(fragile, g.playerTwo.contender());
  g.playerTwo.respond(trap, g.playerOne.at(fragile, "clash"));
  settle(g);
  choose(g, "Buff");
  expect(g.playerOne.at(fragile, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(buff, "hand")).toBeDefined();
  expect(g.state.clash).toBeNull();
  expect(g.playerTwo.contender().temporaryMods.some((m) => m.preventClashBuffs)).toBe(false);
});
