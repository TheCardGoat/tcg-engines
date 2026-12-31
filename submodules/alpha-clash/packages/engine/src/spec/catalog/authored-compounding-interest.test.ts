import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcAccessoryCard,
  AcClashgroundCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const interest = getCard("ac-ac5-114");
const blue: AcActionCard = {
  id: "interest-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...blue, id: "interest-red", colors: ["red"] };
const body: AcClashCard = {
  id: "interest-body",
  name: "Body",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 0 },
  attack: 2,
  defense: 20,
  abilities: [
    {
      kind: "static",
      text: "This card gets +1/+0 for each Streak Counter on it.",
      statMod: {
        target: { type: "self" },
        attack: { perCounter: "streak" },
        defense: 0,
      },
    },
  ],
};
const safe: AcClashCard = { ...body, id: "interest-safe", keywords: ["safeguard"] };
const weapon: AcAccessoryCard = {
  id: "interest-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["blue"],
  cost: { total: 0 },
  attachCost: {},
  abilities: [],
};
const relic: AcAccessoryCard = {
  id: "interest-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: ["blue"],
  cost: { total: 0 },
  abilities: [],
};
const trap: AcAccessoryCard = {
  id: "interest-trap",
  name: "Trap",
  cardType: "accessory",
  subtype: "trap",
  colors: ["blue"],
  cost: { total: 0 },
  counterTags: ["counter-play"],
  effects: [],
};
const ground: AcClashgroundCard = {
  id: "interest-ground",
  name: "Ground",
  cardType: "clashground",
  colors: ["blue"],
  cost: { total: 0 },
  abilities: [],
};
const target = {
  type: "card",
  zones: ["clash", "contender", "clashground", "accessory"],
  chosen: true,
} as const;
// Use unrestricted fixture counters here. Temper is Weapon-only and capped;
// its interaction with general doubling remains an explicit rules-review item.
const seed: AcActionCard = {
  ...blue,
  id: "interest-seed",
  effects: [
    { type: "addCounters", target, counter: "streak", amount: 2 },
    { type: "addCounters", target, counter: "bounty", amount: 1 },
    { type: "addCounters", target, counter: "test-charge", amount: 3 },
    { type: "addCounters", target, counter: "custom-marker", amount: 1 },
  ],
};
const bounce: AcActionCard = {
  ...blue,
  id: "interest-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target }],
};
const remove: AcActionCard = {
  ...bounce,
  id: "interest-remove",
  effects: [{ type: "addCounters", target, counter: "streak", amount: -1 }],
};
const add: AcActionCard = {
  ...bounce,
  id: "interest-add",
  effects: [{ type: "addCounters", target, counter: "streak", amount: 1 }],
};
const negate: AcActionCard = { ...bounce, id: "interest-negate", effects: [{ type: "negate" }] };
const suppress: AcActionCard = {
  ...bounce,
  id: "interest-suppress",
  effects: [{ type: "suppressAbilities", target }],
};
function fixture(resources: readonly AcActionCard[] = [blue, blue, blue]) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      blue,
      red,
      body,
      safe,
      weapon,
      relic,
      trap,
      ground,
      seed,
      bounce,
      remove,
      add,
      negate,
      suppress,
    ],
    playerOne: {
      clash: [body, safe],
      accessory: [weapon, relic, { card: trap, faceDown: true, setOnTurn: 1 }],
      clashground: [ground],
      hand: [interest, seed, blue],
      resource: resources,
      deck: [blue, blue],
    },
    playerTwo: {
      clash: [body, safe],
      hand: [bounce, remove, add, negate, suppress],
      deck: [blue, blue],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function seeded(g: Spec, id: string) {
  g.playerOne.play(seed, g.state.cards[id]);
  settle(g);
}
function cast(g: Spec, id: string) {
  g.playerOne.play(interest, g.state.cards[id]);
}
const original = { streak: 2, bounty: 1, "test-charge": 3, "custom-marker": 1 };
const doubled = { streak: 4, bounty: 2, "test-charge": 6, "custom-marker": 2 };
it("doubles each counter name independently and adds their current amounts to public logs", () => {
  const g = fixture();
  const card = g.playerOne.at(body, "clash");
  seeded(g, card.instanceId);
  const firstLog = g.state.moveLog.length;
  cast(g, card.instanceId);
  settle(g);
  expect(card.counters).toEqual(doubled);
  const logs = g.state.moveLog.slice(firstLog).filter((e) => e.type === "effect.counters");
  expect(logs).toHaveLength(4);
  expect(logs.every((e) => e.public)).toBe(true);
  expect(logs.map((e) => e.message)).toEqual([
    "2 streak counter(s) put on Body.",
    "1 bounty counter(s) put on Body.",
    "3 test-charge counter(s) put on Body.",
    "1 custom-marker counter(s) put on Body.",
  ]);
  expect(g.playerOne.at(interest, "oblivion")).toBeDefined();
});
it("counter-dependent continuous stats update immediately", () => {
  const g = fixture();
  const card = g.playerOne.at(body, "clash");
  seeded(g, card.instanceId);
  expect(g.playerOne.atk(card)).toBe(4);
  cast(g, card.instanceId);
  settle(g);
  expect(g.playerOne.atk(card)).toBe(6);
  expect(g.playerOne.dfn(card)).toBe(20);
});
for (const kind of ["contender", "weapon", "trap", "ground"] as const)
  it(`can double counters on a non-Relic ${kind}`, () => {
    const g = fixture();
    const card =
      kind === "contender"
        ? g.playerOne.contender()
        : kind === "weapon"
          ? g.playerOne.at(weapon, "accessory")
          : kind === "trap"
            ? g.playerOne.at(trap, "accessory")
            : g.playerOne.at(ground, "clashground");
    seeded(g, card.instanceId);
    cast(g, card.instanceId);
    settle(g);
    expect(card.counters).toEqual(doubled);
    if (kind === "trap") expect(card.faceDown).toBe(true);
  });
it("also doubles counters on an opposing Clash", () => {
  const g = fixture();
  const card = g.playerTwo.at(body, "clash");
  seeded(g, card.instanceId);
  cast(g, card.instanceId);
  settle(g);
  expect(card.counters).toEqual(doubled);
});
it("a zero-counter non-Relic target is legal and gains no invented counters", () => {
  const g = fixture();
  const card = g.playerOne.at(body, "clash");
  cast(g, card.instanceId);
  settle(g);
  expect(card.counters).toEqual({});
  expect(g.playerOne.at(interest, "oblivion")).toBeDefined();
});
it("Relics are illegal even when they carry counters", () => {
  const g = fixture();
  const card = g.playerOne.at(relic, "accessory");
  seeded(g, card.instanceId);
  expect(g.playerOne.playFail(interest, card)).toContain("legal");
  expect(card.counters).toEqual(original);
});
it("opposing Safeguard rejects targeting while friendly Safeguard remains legal", () => {
  const g = fixture();
  expect(g.playerOne.playFail(interest, g.playerTwo.at(safe, "clash"))).toContain("legal");
  const own = g.playerOne.at(safe, "clash");
  seeded(g, own.instanceId);
  cast(g, own.instanceId);
  settle(g);
  expect(own.counters).toEqual(doubled);
});
it("requires an in-play target before payment", () => {
  const g = fixture();
  expect(g.playerOne.playFail(interest)).toContain("legal");
  expect(g.playerOne.playFail(interest, g.playerOne.at(blue, "hand"))).toContain("legal");
  expect(g.playerOne.at(interest, "hand")).toBeDefined();
});
it("doubles counts after a response removes a counter, not the counts at declaration", () => {
  const g = fixture();
  const card = g.playerOne.at(body, "clash");
  seeded(g, card.instanceId);
  cast(g, card.instanceId);
  g.playerTwo.respond(remove, card);
  settle(g);
  expect(card.counters).toEqual({ ...doubled, streak: 2 });
});
it("doubles counts added in a response", () => {
  const g = fixture();
  const card = g.playerOne.at(body, "clash");
  seeded(g, card.instanceId);
  cast(g, card.instanceId);
  g.playerTwo.respond(add, card);
  settle(g);
  expect(card.counters).toEqual({ ...doubled, streak: 6 });
});
it("negation leaves the original counters", () => {
  const g = fixture();
  const card = g.playerOne.at(body, "clash");
  seeded(g, card.instanceId);
  cast(g, card.instanceId);
  g.playerTwo.respond(negate);
  settle(g);
  expect(card.counters).toEqual(original);
});
it("a target leaving play gets no counters on the new hand object", () => {
  const g = fixture();
  const card = g.playerOne.at(body, "clash");
  seeded(g, card.instanceId);
  cast(g, card.instanceId);
  g.playerTwo.respond(bounce, card);
  settle(g);
  expect(g.zone(card)).toBe("hand");
  expect(card.counters).toEqual({});
});
it("suppression of the target's abilities does not prevent counter placement", () => {
  const g = fixture();
  const card = g.playerOne.at(body, "clash");
  seeded(g, card.instanceId);
  cast(g, card.instanceId);
  g.playerTwo.respond(suppress, card);
  settle(g);
  expect(card.counters).toEqual(doubled);
});
it("saved Standby preserves its chosen target and counter values", () => {
  const g = fixture();
  const card = g.playerOne.at(body, "clash");
  seeded(g, card.instanceId);
  cast(g, card.instanceId);
  const resumed = Spec.fromState(structuredClone(g.state));
  settle(resumed);
  expect(resumed.playerOne.at(body, "clash").counters).toEqual(doubled);
});
for (const resources of [
  [blue, blue],
  [blue, red, red],
])
  it("failed total or blue payment leaves the source and counts unchanged", () => {
    const g = fixture(resources);
    const card = g.playerOne.at(body, "clash");
    seeded(g, card.instanceId);
    expect(g.playerOne.playFail(interest, card)).toBeTruthy();
    expect(card.counters).toEqual(original);
    expect(g.playerOne.at(interest, "hand")).toBeDefined();
  });
it("doubled counters persist across turn changes", () => {
  const g = fixture();
  const card = g.playerOne.at(body, "clash");
  seeded(g, card.instanceId);
  cast(g, card.instanceId);
  settle(g);
  g.playerOne.endTurn();
  expect(card.counters).toEqual(doubled);
});
