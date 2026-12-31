import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcClashgroundCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const trap = getCard("ac-ac5-053");
const green: AcActionCard = {
  id: "grapple-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...green, id: "grapple-red", colors: ["red"] };
const body: AcClashCard = {
  id: "grapple-body",
  name: "Body",
  cardType: "clash",
  colors: ["green"],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
};
const ground: AcClashgroundCard = {
  id: "grapple-ground",
  name: "Ground",
  cardType: "clashground",
  colors: ["green"],
  cost: { total: 2 },
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Draw a card.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const costly: AcClashgroundCard = {
  ...ground,
  id: "grapple-costly",
  name: "Costly",
  cost: { total: 3 },
};
const current: AcClashgroundCard = {
  ...ground,
  id: "grapple-current",
  name: "Current",
  abilities: [],
};
const bounce: AcActionCard = {
  ...green,
  id: "grapple-bounce",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [
    {
      type: "tutor",
      controller: "any",
      target: { type: "card", cardTypes: ["clashground"], zones: ["oblivion"], chosen: true },
      destination: "hand",
    },
  ],
};
const negate: AcActionCard = { ...bounce, id: "grapple-negate", effects: [{ type: "negate" }] };
function fixture(
  existing: "none" | "friendly" | "enemy" | "same" = "none",
  resources = [green, red],
  setOnTurn = 1,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [green, red, body, ground, costly, current, bounce, negate],
    playerOne: {
      clash: [body],
      hand: [green, bounce, negate],
      oblivion: [ground],
      clashground: existing === "enemy" ? [current] : [],
    },
    playerTwo: {
      resource: resources,
      accessory: [{ card: trap, faceDown: true, setOnTurn }],
      oblivion: [ground, costly, body],
      clashground: existing === "friendly" ? [current] : existing === "same" ? [ground] : [],
      hand: [ground],
      deck: [green, green],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function attack(g: Spec) {
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
}
function respond(g: Spec) {
  const card = g.playerTwo.at(ground, "oblivion");
  g.playerTwo.respond(trap, card);
  settle(g);
  return card;
}
it("recovers the declared two-cost Clashground, ready, and fires Enter", () => {
  const g = fixture();
  attack(g);
  const before = g.playerTwo.handCount();
  const card = respond(g);
  expect(g.zone(card)).toBe("clashground");
  expect(card.ready).toBe(true);
  expect(card.controller).toBe("player-two");
  expect(card.enteredPlayOnTurn).toBe(3);
  expect(g.playerTwo.handCount()).toBe(before + 1);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
});
for (const location of ["friendly", "enemy"] as const)
  it(`replaces the ${location} active Clashground`, () => {
    const g = fixture(location);
    const old = (location === "friendly" ? g.playerTwo : g.playerOne).at(current, "clashground");
    attack(g);
    const card = respond(g);
    expect(g.zone(old)).toBe("oblivion");
    expect(
      Object.values(g.state.cards)
        .filter((c) => c.zone === "clashground")
        .map((c) => c.instanceId),
    ).toEqual([card.instanceId]);
  });
it("can put the same named Clashground into play, replacing its prior copy", () => {
  const g = fixture("same");
  const old = g.playerTwo.at(ground, "clashground");
  attack(g);
  const card = respond(g);
  expect(g.zone(old)).toBe("oblivion");
  expect(g.zone(card)).toBe("clashground");
});
for (const where of ["enemy", "hand", "cost", "type"] as const)
  it(`rejects an ineligible declared target: ${where}`, () => {
    const g = fixture();
    attack(g);
    const target =
      where === "enemy"
        ? g.playerOne.at(ground, "oblivion")
        : where === "hand"
          ? g.playerTwo.at(ground, "hand")
          : where === "cost"
            ? g.playerTwo.at(costly, "oblivion")
            : g.playerTwo.at(body, "oblivion");
    const before = structuredClone(g.state);
    expect(g.playerTwo.respondFail(trap, target)).toBeTruthy();
    expect(g.state).toEqual(before);
  });
it("rejects insufficient total resources and absent green pips", () => {
  for (const resources of [[green], [red, red]]) {
    const g = fixture("none", resources);
    attack(g);
    const before = structuredClone(g.state);
    expect(g.playerTwo.respondFail(trap, g.playerTwo.at(ground, "oblivion"))).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
it("cannot activate in the turn it was set", () => {
  const g = fixture("none", [green, red], 3);
  attack(g);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(trap, g.playerTwo.at(ground, "oblivion"))).toContain(
    "turn it was set",
  );
  expect(g.state).toEqual(before);
});
it("a target moved from Oblivion by a response is not recovered", () => {
  const g = fixture("enemy");
  attack(g);
  const card = g.playerTwo.at(ground, "oblivion");
  g.playerTwo.respond(trap, card);
  g.playerOne.respond(bounce, card);
  settle(g);
  expect(g.zone(card)).toBe("hand");
  expect(g.playerOne.at(current, "clashground")).toBeDefined();
});
it("negation leaves the old Clashground and declared card unchanged", () => {
  const g = fixture("enemy");
  attack(g);
  const card = g.playerTwo.at(ground, "oblivion");
  g.playerTwo.respond(trap, card);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.zone(card)).toBe("oblivion");
  expect(g.playerOne.at(current, "clashground")).toBeDefined();
});
it("recovers through a saved activated Trap state", () => {
  const g = fixture("enemy");
  attack(g);
  const card = g.playerTwo.at(ground, "oblivion");
  g.playerTwo.respond(trap, card);
  const resumed = Spec.fromState(structuredClone(g.state));
  settle(resumed);
  expect(resumed.zone(resumed.state.cards[card.instanceId]!)).toBe("clashground");
  expect(resumed.playerOne.at(current, "oblivion")).toBeDefined();
  expect(resumed.playerTwo.handCount()).toBe(2);
});
it("cannot answer a Counter - Play window", () => {
  const g = fixture();
  g.playerOne.play(green);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(trap, g.playerTwo.at(ground, "oblivion"))).toContain(
    "can't answer",
  );
  expect(g.state).toEqual(before);
});
