import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const trap = getCard("ac-ac4-140");
const resource: AcActionCard = {
  id: "erupt-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "erupt-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 1,
  defense: 0,
};
const body: AcClashCard = {
  id: "erupt-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 6,
};
const negate: AcActionCard = {
  ...resource,
  id: "erupt-negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
function fixture(
  own: AcClashCard[] = [body, body],
  opposing: AcClashCard[] = [body, body],
  resources = [resource, resource, resource],
  turn = 1,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [body, hero, resource, negate, ...own, ...opposing, ...resources],
    playerOne: { contender: hero, clash: opposing, hand: [negate, resource], resource: [resource] },
    playerTwo: {
      contender: hero,
      clash: own,
      resource: resources,
      accessory: [{ card: trap, faceDown: true, setOnTurn: turn }],
    },
  });
}
function begin(g: Spec) {
  const attacker = Object.values(g.state.cards).find(
    (c) => c.controller === "player-one" && c.zone === "clash",
  );
  g.playerOne.attack(attacker ?? g.playerOne.contender(), g.playerTwo.contender());
}
function activate(g: Spec) {
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(trap, "accessory").instanceId,
    targetId: "player-one",
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function damage(g: Spec, player: "player-one" | "player-two") {
  return Object.values(g.state.cards)
    .filter((c) => c.controller === player && c.zone === "clash")
    .map((c) => c.phaseDamage);
}
it("deals one non-clash damage to each friendly Clash and two to each opposing Clash", () => {
  const g = fixture();
  begin(g);
  activate(g);
  settle(g);
  expect(damage(g, "player-two")).toEqual([1, 1]);
  expect(damage(g, "player-one")).toEqual([2, 2]);
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerTwo.health()).toBe(30);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
});
it("an empty friendly Clash Zone still permits the opposing damage", () => {
  const g = fixture([]);
  begin(g);
  activate(g);
  settle(g);
  expect(damage(g, "player-one")).toEqual([2, 2]);
  expect(damage(g, "player-two")).toEqual([]);
});
it("an opponent with no Clash cards still permits friendly damage", () => {
  const g = fixture(undefined, []);
  begin(g);
  activate(g);
  settle(g);
  expect(damage(g, "player-two")).toEqual([1, 1]);
  expect(damage(g, "player-one")).toEqual([]);
});
it("Clash Safeguard does not prevent damage because the target is the opponent", () => {
  const safe: AcClashCard = { ...body, id: "erupt-safe", keywords: ["safeguard"] };
  const g = fixture([safe], [safe]);
  begin(g);
  activate(g);
  settle(g);
  expect(damage(g, "player-two")).toEqual([1]);
  expect(damage(g, "player-one")).toEqual([2]);
});
it("damage prevention on one side does not prevent damage on the other", () => {
  const immune: AcClashCard = {
    ...body,
    id: "erupt-immune",
    abilities: [
      {
        kind: "static",
        text: "Prevent non-clash damage",
        preventDamage: { target: { type: "self" }, damageType: "non-clash" },
      },
    ],
  };
  const g = fixture([immune, body], [body, immune]);
  begin(g);
  activate(g);
  settle(g);
  expect(damage(g, "player-two")).toEqual([0, 1]);
  expect(damage(g, "player-one")).toEqual([2, 0]);
});
it("lethal damage defeats weak Clashes on both sides and ends an attack whose attacker is defeated", () => {
  const weak: AcClashCard = { ...body, id: "erupt-weak", defense: 1 };
  const g = fixture([weak, body], [weak, body]);
  begin(g);
  activate(g);
  settle(g);
  expect(g.playerOne.at(weak, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(weak, "oblivion")).toBeDefined();
  expect(g.state.clash).toBeNull();
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
});
it("the first damaged Clash's static remains active until both instructions finish", () => {
  const shield: AcClashCard = {
    ...body,
    id: "erupt-shield",
    defense: 1,
    abilities: [
      {
        kind: "static",
        text: "Protect opposing Clashes",
        preventDamage: {
          target: { type: "card", controller: "opponent", cardTypes: ["clash"], zones: ["clash"] },
          damageType: "non-clash",
        },
      },
    ],
  };
  const g = fixture([shield], [body]);
  begin(g);
  activate(g);
  settle(g);
  expect(g.playerTwo.at(shield, "oblivion")).toBeDefined();
  expect(damage(g, "player-one")).toEqual([0]);
});
it("a prevention choice during the second instruction does not defeat the first damaged source early", () => {
  const shield: AcClashCard = {
    ...body,
    id: "erupt-paid-shield",
    defense: 1,
    abilities: [
      {
        kind: "static",
        text: "Pay to protect opponents",
        paidDamagePrevention: {
          target: { type: "card", controller: "opponent", cardTypes: ["clash"], zones: ["clash"] },
          damageType: "non-clash",
          cost: { total: 0 },
          effects: [],
        },
      },
    ],
  };
  const g = fixture([shield], [body]);
  begin(g);
  activate(g);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(1);
  expect(g.playerTwo.at(shield, "clash")).toBeDefined();
  const c = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: "yes" });
  settle(g);
  expect(g.playerTwo.at(shield, "oblivion")).toBeDefined();
  expect(damage(g, "player-one")).toEqual([0]);
});
it("negation deals no damage on either side", () => {
  const g = fixture();
  begin(g);
  activate(g);
  g.playerOne.respond(negate);
  settle(g);
  expect(damage(g, "player-two")).toEqual([0, 0]);
  expect(damage(g, "player-one")).toEqual([0, 0]);
});
it("a saved response retains the opponent and both damage instructions", () => {
  const g = fixture();
  begin(g);
  activate(g);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(damage(copy, "player-two")).toEqual([1, 1]);
  expect(damage(copy, "player-one")).toEqual([2, 2]);
  expect(damage(g, "player-two")).toEqual([0, 0]);
});
it.each(["missing", "self", "Clash"])("rejects a %s player target before payment", (kind) => {
  const g = fixture();
  begin(g);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(trap, "accessory").instanceId,
      targetId:
        kind === "missing"
          ? undefined
          : kind === "self"
            ? "player-two"
            : g.playerOne.at(body, "clash").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each([
  [2, 1],
  [3, 3],
])("rejects %s resources or set turn %s", (count, turn) => {
  const g = fixture(
    undefined,
    undefined,
    Array.from({ length: count }, () => resource),
    turn,
  );
  begin(g);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(trap, "accessory").instanceId,
      targetId: "player-one",
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("requires two red resources", () => {
  const blue: AcActionCard = { ...resource, id: "erupt-blue", colors: ["blue"] };
  const g = fixture(undefined, undefined, [resource, blue, blue]);
  begin(g);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(trap, "accessory").instanceId,
      targetId: "player-one",
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("cannot answer a Counter-Play window", () => {
  const g = fixture();
  g.playerOne.play(resource);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(trap, "accessory").instanceId,
      targetId: "player-one",
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("the first player can activate it against the second player's attack", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 4,
    definitions: [body, hero, resource],
    playerOne: {
      contender: hero,
      clash: [body],
      resource: [resource, resource, resource],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 3 }],
    },
    playerTwo: { contender: hero, clash: [body, body] },
  });
  g.playerTwo.attack(g.playerTwo.at(body, "clash"), g.playerOne.contender());
  g.run({
    type: "respond",
    playerId: "player-one",
    cardId: g.playerOne.at(trap, "accessory").instanceId,
    targetId: "player-two",
  });
  settle(g);
  expect(damage(g, "player-one")).toEqual([1]);
  expect(damage(g, "player-two")).toEqual([2, 2]);
});
