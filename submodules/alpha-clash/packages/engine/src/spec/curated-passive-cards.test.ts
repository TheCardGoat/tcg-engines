import { expect, it } from "vite-plus/test";
import { action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";

const boundCards = ["ac-ac4-152", "ac-ac4-149", "ac-ac4-155", "ac-ac4-154", "ac-ac4-146"].map(
  getCard,
);
const weapon = getCard("ac-ac1-053");
const marcus = getCard("ac-pg-003");
const body = clashCard({
  id: "curated-passive-body",
  name: "Ground attacker",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
});
const flier = clashCard({
  ...body,
  affiliation: "alpha",
  id: "curated-passive-flier",
  name: "Flight attacker",
  keywords: ["flight"],
});
const resource = action({
  id: "curated-passive-colors",
  name: "Resource fixture",
  colors: ["black", "white", "blue", "red", "green"],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const resourceMove = action({
  id: "curated-passive-resource",
  name: "Move into resource",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "putIntoOwnerResource",
      target: {
        type: "card",
        controller: "friendly",
        zones: ["clash"],
        chosen: true,
        canEnterOwnerResource: true,
      },
    },
  ],
});
const targetAction = action({
  id: "curated-passive-target",
  name: "Targeted damage",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", zones: ["clash"], chosen: true },
      amount: 1,
      damageType: "non-clash",
    },
  ],
});
function settle(g: Spec) {
  for (let i = 0; i < 40 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}

for (const [index, card] of boundCards.entries()) {
  it(`${card.name}: Bound prohibits a same-name resource but allows a different Bound name (704.19)`, () => {
    const other = boundCards[(index + 1) % boundCards.length]!;
    const g = Spec.fromFixture({
      phase: { name: "expansion", step: "resource" },
      playerOne: { resource: [card], hand: [card, other] },
    });
    const before = structuredClone(g.state);
    expect(g.playerOne.deployFail(card)).toContain("Bound");
    expect(g.state).toEqual(before);
    const deployed = g.playerOne.deploy(other);
    expect(g.zone(deployed)).toBe("resource");
  });

  it(`${card.name}: Bound does not prohibit multiple copies in the Clash Zone`, () => {
    const g = Spec.fromFixture({
      definitions: [resource],
      playerOne: {
        clash: [card],
        hand: [card],
        resource: Array.from({ length: 4 }, () => resource),
      },
    });
    const played = g.playerOne.play(card);
    settle(g);
    expect(g.zone(played)).toBe("clash");
    expect(g.playerOne.instances(card).filter((c) => c.zone === "clash")).toHaveLength(2);
  });

  it(`${card.name}: effects cannot target an illegal Bound resource arrival (704.19d)`, () => {
    const g = Spec.fromFixture({
      definitions: [resourceMove],
      playerOne: { resource: [card], clash: [card], hand: [resourceMove] },
    });
    const before = structuredClone(g.state);
    expect(g.playerOne.playFail(resourceMove, g.playerOne.at(card, "clash"))).toContain(
      "legal target",
    );
    expect(g.state).toEqual(before);
  });
}

for (const interceptor of [getCard("ac-ac6-114"), marcus]) {
  it.each([body, flier])(`${interceptor.name} may obstruct $name (704.9)`, (attacker) => {
    const g = Spec.fromFixture({
      definitions: [body, flier],
      playerOne: { clash: [attacker] },
      playerTwo: { clash: [interceptor, body] },
    });
    g.playerOne.attack(attacker, g.playerTwo.contender());
    g.playerTwo.passRound();
    if (attacker === flier)
      expect(g.playerTwo.obstructFail([body])).toContain("Flight or Interception");
    g.playerTwo.obstruct([interceptor]);
    expect(g.state.clash?.obstructors).toEqual([g.playerTwo.at(interceptor, "clash").instanceId]);
  });
}

it("Clarity's 1911 costs one white to attach, buffs only the host, and removes its bonus on detach", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { clash: [body, body], accessory: [weapon], resource: [weapon, weapon] },
  });
  const [host, other] = g.playerOne.instances(body);
  const held = g.playerOne.at(weapon, "accessory");
  expect(g.atk(host)).toBe(1);
  expect(g.dfn(host)).toBe(8);
  g.playerOne.attach(held, host);
  expect(held.attachedTo).toBe(host.instanceId);
  expect(g.atk(host)).toBe(2);
  expect(g.dfn(host)).toBe(9);
  expect(g.atk(other)).toBe(1);
  expect(
    g.playerOne.instances(weapon).filter((card) => card.zone === "resource" && card.ready),
  ).toHaveLength(1);
  g.playerOne.detach(held);
  expect(
    g.playerOne.instances(weapon).filter((card) => card.zone === "resource" && card.ready),
  ).toHaveLength(0);
  expect(g.atk(host)).toBe(1);
  expect(g.dfn(host)).toBe(8);
});

it("Clarity's 1911 cannot pay its attachment with a black-only resource", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { clash: [body], accessory: [weapon], resource: [getCard("ac-ac1-019")] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.attachFail(weapon, body)).toBeTruthy();
  expect(g.state).toEqual(before);
});

it("Marcus's Exclusive rejects a second same-name play without spending resources", () => {
  const g = Spec.fromFixture({
    playerOne: { clash: [marcus], hand: [marcus], resource: [weapon] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(marcus)).toContain("Exclusive");
  expect(g.state).toEqual(before);
});

it("Marcus's Safeguard rejects an opponent's targeted Action before payment", () => {
  const g = Spec.fromFixture({
    definitions: [targetAction],
    playerOne: { hand: [targetAction] },
    playerTwo: { clash: [marcus] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(targetAction, g.playerTwo.at(marcus, "clash"))).toContain(
    "legal target",
  );
  expect(g.state).toEqual(before);
});

it.each(["blue", "green", "both"] as const)(
  "Apex requires both printed colored resources (%s)",
  (color) => {
    const apex = getCard("ac-ac4-146");
    const blue = getCard("ac-ac4-113"),
      green = getCard("ac-ac2-025");
    const g = Spec.fromFixture({
      playerOne: {
        hand: [apex],
        resource:
          color === "blue" ? [blue, blue] : color === "green" ? [green, green] : [blue, green],
      },
    });
    if (color === "both") {
      g.playerOne.play(apex);
      settle(g);
      expect(g.playerOne.zone(apex)).toBe("clash");
      expect(g.playerOne.ready(apex)).toBe(true);
      expect(g.playerOne.atk(apex)).toBe(3);
      expect(g.playerOne.dfn(apex)).toBe(1);
    } else {
      const before = structuredClone(g.state);
      expect(g.playerOne.playFail(apex)).toBeTruthy();
      expect(g.state).toEqual(before);
    }
  },
);
