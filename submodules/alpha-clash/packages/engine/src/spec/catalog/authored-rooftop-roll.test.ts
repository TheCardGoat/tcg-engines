import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcClashgroundCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const roll = getCard("ac-ac5-060");
const resource: AcActionCard = {
  id: "roll-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "roll-body",
  name: "Body",
  cardType: "clash",
  colors: ["green"],
  cost: { total: 0 },
  attack: 4,
  defense: 10,
};
const ground: AcClashgroundCard = {
  id: "roll-ground",
  name: "Ground",
  cardType: "clashground",
  colors: ["green"],
  cost: { total: 0 },
  abilities: [],
};
const hero: AcContenderCard = {
  id: "roll-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["green"],
  health: 30,
  attack: 0,
  defense: 0,
};
const target = { type: "contenderOrClash", controller: "any", chosen: true } as const;
const hit: AcActionCard = {
  ...resource,
  id: "roll-hit",
  effects: [{ type: "dealDamage", target, amount: 1, damageType: "non-clash" }],
};
const big: AcActionCard = {
  ...hit,
  id: "roll-big",
  effects: [{ type: "dealDamage", target, amount: 4, damageType: "non-clash" }],
};
const bounce: AcActionCard = {
  ...resource,
  id: "roll-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = { ...bounce, id: "roll-negate", effects: [{ type: "negate" }] };
const replace: AcActionCard = {
  ...bounce,
  id: "roll-replace",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: {
        type: "card",
        cardTypes: ["clashground"],
        zones: ["hand"],
        controller: "friendly",
        chosen: true,
      },
      destination: "clashground",
    },
  ],
};
function fixture(location: "none" | "friendly" | "enemy" = "none", resources = 3, deck = 3) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, resource, body, ground, hit, big, bounce, negate, replace],
    playerOne: {
      clash: [body],
      hand: [hit, big, resource, bounce, negate, replace, ground],
      clashground: location === "enemy" ? [ground] : [],
    },
    playerTwo: {
      contender: hero,
      clash: [{ card: body, ready: false }],
      hand: [roll],
      resource: Array.from({ length: resources }, () => resource),
      clashground: location === "friendly" ? [ground] : [],
      deck: Array.from({ length: deck }, () => resource),
    },
  });
}
function settle(g: Spec) {
  while (
    g.state.phase.name !== "complete" &&
    g.state.responseWindow &&
    !g.state.pendingChoices.length
  )
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function answer(g: Spec, contender = false) {
  const victim = contender ? g.playerTwo.contender() : g.playerTwo.at(body, "clash");
  g.playerOne.play(hit, victim);
  g.playerTwo.respond(roll, victim);
  settle(g);
  return victim;
}
function choose(g: Spec, id: string) {
  const c = g.state.pendingChoices[0]!;
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
  settle(g);
}
it("prevents three total non-clash damage across events", () => {
  const g = fixture();
  const victim = answer(g);
  expect(g.playerTwo.dfn(victim)).toBe(10);
  g.playerOne.play(big, victim);
  settle(g);
  expect(g.playerTwo.dfn(victim)).toBe(8);
  expect(g.playerTwo.at(roll, "oblivion")).toBeDefined();
});
it("the same finite barrier consumes non-clash and clash damage", () => {
  const g = fixture();
  const victim = answer(g);
  g.playerOne.attack(g.playerOne.at(body, "clash"), victim);
  g.clashToDamage();
  expect(g.zone(victim)).toBe("clash");
  expect(g.playerTwo.dfn(victim)).toBe(10);
  expect(victim.temporaryMods.find((m) => m.damageBarrier)?.damageBarrier?.remaining).toBe(0);
});
it("protects the declared friendly Contender", () => {
  const g = fixture();
  const victim = answer(g, true);
  const health = g.playerTwo.health();
  g.playerOne.play(big, victim);
  settle(g);
  expect(g.playerTwo.health()).toBe(health - 2);
});
for (const id of ["yes", "no"])
  it(`offers an optional friendly-Clashground draw: ${id}`, () => {
    const g = fixture("friendly");
    answer(g);
    const before = g.playerTwo.handCount();
    expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
    choose(g, id);
    expect(g.playerTwo.handCount()).toBe(before + (id === "yes" ? 1 : 0));
    expect(g.state.pendingChoices).toHaveLength(0);
  });
it("an opposing Clashground does not enable the draw", () => {
  const g = fixture("enemy");
  answer(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("checks Clashground control at resolution after a response replaces it", () => {
  const g = fixture("friendly");
  const victim = g.playerTwo.at(body, "clash");
  g.playerOne.play(hit, victim);
  g.playerTwo.respond(roll, victim);
  g.playerOne.respond(replace, g.playerOne.at(ground, "hand"));
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.dfn(victim)).toBe(10);
});
it("target loss stops the barrier and the dependent optional draw", () => {
  const g = fixture("friendly");
  const victim = g.playerTwo.at(body, "clash");
  g.playerOne.play(hit, victim);
  g.playerTwo.respond(roll, victim);
  g.playerOne.respond(bounce, victim);
  settle(g);
  expect(g.zone(victim)).toBe("hand");
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(victim.temporaryMods).toHaveLength(0);
});
it("negation prevents both instructions", () => {
  const g = fixture("friendly");
  const victim = g.playerTwo.at(body, "clash");
  g.playerOne.play(hit, victim);
  g.playerTwo.respond(roll, victim);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.dfn(victim)).toBe(9);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("rejects an enemy target and failed resource payment before mutation", () => {
  const g = fixture();
  g.playerOne.play(resource);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(roll, g.playerOne.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
  const h = fixture("none", 2);
  h.playerOne.play(resource);
  const snapshot = structuredClone(h.state);
  expect(h.playerTwo.respondFail(roll, h.playerTwo.contender())).toBeTruthy();
  expect(h.state).toEqual(snapshot);
});
it("unused prevention expires at end of turn", () => {
  const g = fixture();
  const victim = answer(g);
  g.playerOne.endTurn();
  settle(g);
  expect(victim.temporaryMods.some((m) => m.damageBarrier)).toBe(false);
});
it("preserves the optional draw and prevention through a saved state", () => {
  const g = fixture("friendly");
  const victim = answer(g);
  const resumed = Spec.fromState(structuredClone(g.state));
  choose(resumed, "yes");
  expect(
    resumed.state.cards[victim.instanceId]?.temporaryMods.some(
      (m) => m.damageBarrier?.remaining === 2,
    ),
  ).toBe(true);
  expect(resumed.state.pendingChoices).toHaveLength(0);
});
it("declining a draw with an empty deck does not lose", () => {
  const g = fixture("friendly", 3, 0);
  answer(g);
  choose(g, "no");
  expect(g.state.phase.name).not.toBe("complete");
});
it("accepting an empty-deck draw loses", () => {
  const g = fixture("friendly", 3, 0);
  answer(g);
  choose(g, "yes");
  expect(g.state.phase.name).toBe("complete");
});
