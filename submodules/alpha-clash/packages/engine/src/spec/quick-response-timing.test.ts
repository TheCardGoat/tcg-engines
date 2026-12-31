import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const resource: AcActionCard = {
  id: "quick-timing-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const attacker: AcClashCard = {
  id: "quick-timing-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
  abilities: [
    {
      kind: "activated",
      text: "Draw one",
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const quickAttack: AcActionCard = {
  ...resource,
  id: "quick-timing-attack",
  name: "Attack Quick",
  subtype: "quick",
  counterTags: ["counter-attack"],
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
const quickPlay: AcActionCard = {
  ...quickAttack,
  id: "quick-timing-play",
  name: "Play Quick",
  counterTags: ["counter-play"],
};
const quickTrap: AcActionCard = {
  ...quickAttack,
  id: "quick-timing-trap",
  name: "Trap Quick",
  counterTags: ["counter-trap"],
};
const negate: AcActionCard = {
  ...quickPlay,
  id: "quick-timing-negate",
  effects: [{ type: "negate" }],
};
const basic: AcActionCard = {
  ...resource,
  id: "quick-timing-basic",
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
function fixture() {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [resource, attacker, quickAttack, quickPlay, quickTrap, negate, basic],
    playerOne: {
      clash: [attacker],
      hand: [quickAttack, quickPlay, quickTrap, basic, negate],
      deck: [resource, resource, resource],
    },
    playerTwo: {
      hand: [quickAttack, quickPlay, quickTrap, basic, negate],
      deck: [resource, resource, resource],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function beforeDamage(g: Spec) {
  g.playerOne.attack(attacker, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.passRound();
  g.playerTwo.passRound();
  expect(g.state.clash?.step).toBe("beforeDamage");
}
it.each([quickAttack, quickPlay, quickTrap])(
  "rejects direct %s in Primary Phase atomically",
  (card) => {
    const g = fixture();
    const before = structuredClone(g.state);
    expect(g.playerOne.playFail(card)).toContain("response");
    expect(g.state).toEqual(before);
  },
);
it.each([quickAttack, quickPlay, quickTrap])("C6 priority does not authorize direct %s", (card) => {
  const g = fixture();
  beforeDamage(g);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(card)).toContain("response");
  expect(g.state).toEqual(before);
});
it("saving C6 does not grant a direct Quick play permission", () => {
  const original = fixture();
  beforeDamage(original);
  const g = Spec.fromState(structuredClone(original.state));
  const before = structuredClone(g.state);
  g.playerOne.playFail(quickAttack);
  expect(g.state).toEqual(before);
  g.playerOne.passRound();
  g.playerTwo.passRound();
  expect(g.state.clash).toBeNull();
});
it("activated effects remain available to the attacker before damage", () => {
  const g = fixture();
  beforeDamage(g);
  const handBefore = Object.values(g.state.cards).filter(
    (c) => c.controller === "player-one" && c.zone === "hand",
  ).length;
  g.playerOne.activate(attacker, 0);
  settle(g);
  expect(
    Object.values(g.state.cards).filter((c) => c.controller === "player-one" && c.zone === "hand"),
  ).toHaveLength(handBefore + 1);
  expect(g.state.clash?.step).toBe("beforeDamage");
  g.playerOne.passRound();
  g.playerTwo.passRound();
  expect(g.state.clash).toBeNull();
});
it("only the proper Counter - Attack Quick may answer the attack", () => {
  const g = fixture();
  g.playerOne.attack(attacker, g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(quickPlay);
  g.playerTwo.respondFail(quickTrap);
  expect(g.state).toEqual(before);
  g.playerTwo.respond(quickAttack);
  settle(g);
  expect(g.playerTwo.at(quickAttack, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(resource, "hand")).toBeDefined();
});
it("a played Quick opens Counter - Play for the opponent", () => {
  const g = fixture();
  g.playerOne.attack(attacker, g.playerTwo.contender());
  g.playerTwo.respond(quickAttack);
  expect(g.state.responseWindow).toMatchObject({ openFor: "player-one", kind: "counter-play" });
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.instances(resource).filter((c) => c.zone === "hand")).toHaveLength(0);
  expect(g.playerTwo.at(quickAttack, "oblivion")).toBeDefined();
});
it("Counter - Play requires an opposing play rather than unopposed C6 priority", () => {
  const g = fixture();
  beforeDamage(g);
  const before = structuredClone(g.state);
  g.playerOne.respondFail(quickPlay);
  g.playerTwo.respondFail(quickPlay);
  expect(g.state).toEqual(before);
});
it("a Basic Action creates a real Counter - Play window", () => {
  const g = fixture();
  g.playerOne.play(basic);
  g.playerTwo.respond(quickPlay);
  settle(g);
  expect(g.playerOne.at(resource, "hand")).toBeDefined();
  expect(g.playerTwo.at(resource, "hand")).toBeDefined();
});
it("C6 cannot play a Basic Action directly", () => {
  const g = fixture();
  beforeDamage(g);
  const before = structuredClone(g.state);
  g.playerOne.playFail(basic);
  expect(g.state).toEqual(before);
});
it("printed From Death to Life cannot use C6 priority to initiate its Counter - Attack effect", () => {
  const life = getCard("ac-ac5-088");
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [attacker],
    playerOne: {
      clash: [attacker],
      hand: [life],
      oblivion: [attacker],
      resource: [life, life, life, life, life],
    },
  });
  beforeDamage(g);
  const before = structuredClone(g.state);
  g.fail({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(life, "hand").instanceId,
    targetId: g.playerOne.at(attacker, "oblivion").instanceId,
  });
  expect(g.state).toEqual(before);
});
