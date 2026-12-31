import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcAccessoryCard,
  AcActionCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const trap = getCard("ac-ac5-052");
const green: AcActionCard = {
  id: "bull-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "bull-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["green"],
  health: 30,
  attack: 3,
  defense: 0,
};
const body: AcClashCard = {
  id: "bull-body",
  name: "Body",
  cardType: "clash",
  colors: ["green"],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
};
const fragile: AcClashCard = { ...body, id: "bull-fragile", defense: 5 };
const safe: AcClashCard = { ...body, id: "bull-safe", keywords: ["safeguard"] };
const weapon: AcAccessoryCard = {
  id: "bull-weapon",
  name: "Contender Weapon",
  cardType: "accessory",
  subtype: "contender-weapon",
  colors: ["green"],
  cost: { total: 0 },
  attachCost: {},
};
const ordinary: AcAccessoryCard = {
  ...weapon,
  id: "bull-ordinary",
  name: "Ordinary Weapon",
  subtype: "weapon",
};
const bounce: AcActionCard = {
  ...green,
  id: "bull-bounce",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const detach: AcActionCard = {
  ...bounce,
  id: "bull-detach",
  effects: [
    {
      type: "detach",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        subtypes: ["contender-weapon"],
        chosen: true,
      },
    },
  ],
};
const negate: AcActionCard = { ...bounce, id: "bull-negate", effects: [{ type: "negate" }] };
function fixture(
  equip: "contender" | "none" | "clash" | "enemy" = "contender",
  attacking = body,
  resources = 2,
  setOnTurn = 1,
) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    activePlayer: equip === "enemy" ? "player-one" : "player-two",
    definitions: [green, hero, body, attacking, weapon, ordinary, bounce, detach, negate],
    playerOne: {
      contender: hero,
      clash: [attacking, body],
      accessory: [weapon],
      hand: [green, bounce, detach, negate],
      deck: [green, green],
    },
    playerTwo: {
      contender: hero,
      clash: [body],
      accessory: [weapon, ordinary, { card: trap, faceDown: true, setOnTurn }],
      resource: Array.from({ length: resources }, () => green),
      deck: [green, green],
    },
  });
  if (equip === "enemy") {
    g.playerOne.attach(weapon, g.playerOne.contender());
    settle(g);
  } else {
    if (equip === "contender") g.playerTwo.attach(weapon, g.playerTwo.contender());
    if (equip === "clash") g.playerTwo.attach(ordinary, g.playerTwo.at(body, "clash"));
    settle(g);
    g.playerTwo.endTurn();
    settle(g);
    g.playerOne.turn("skip");
  }
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function attack(g: Spec, definition = body) {
  const attacker = g.playerOne.instances(definition).find((c) => c.zone === "clash")!;
  g.playerOne.attack(attacker, g.playerTwo.contender());
  return attacker;
}
function respond(g: Spec, attacker: ReturnType<typeof attack>) {
  g.playerTwo.respond(trap, attacker);
  settle(g);
}
it("deals exactly five non-clash damage to the declared attacker", () => {
  const g = fixture();
  const attacker = attack(g);
  respond(g, attacker);
  expect(g.playerOne.dfn(attacker)).toBe(5);
  expect(attacker.phaseDamage).toBe(5);
  expect(attacker.clashDamage).toBe(0);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
  expect(g.state.clash?.attackerId).toBe(attacker.instanceId);
});
for (const setup of ["none", "clash", "enemy"] as const)
  it(`rejects activation without the required attached Contender Weapon: ${setup}`, () => {
    const g = fixture(setup);
    const attacker = attack(g);
    const before = structuredClone(g.state);
    expect(g.playerTwo.respondFail(trap, attacker)).toContain("response condition");
    expect(g.state).toEqual(before);
  });
it("does not allow an unattached Contender Weapon to enable activation", () => {
  const g = fixture("none");
  attack(g);
  expect(g.playerTwo.at(weapon, "accessory").attachedTo).toBeUndefined();
  expect(
    g.playerTwo.respondFail(trap, g.playerOne.instances(body).find((c) => c.zone === "clash")!),
  ).toContain("response condition");
});
it("defeats a five-defense attacker and ends its Clash", () => {
  const g = fixture("contender", fragile);
  const attacker = attack(g, fragile);
  respond(g, attacker);
  expect(g.zone(attacker)).toBe("oblivion");
  expect(g.state.clash).toBeNull();
  expect(g.playerTwo.health()).toBe(30);
});
it("rejects a Clash that is not attacking before payment", () => {
  const g = fixture();
  const attacker = attack(g);
  const other = g.playerOne
    .instances(body)
    .find((c) => c.zone === "clash" && c.instanceId !== attacker.instanceId)!;
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(trap, other)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects an attacking Contender", () => {
  const g = fixture();
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(trap, g.playerOne.contender())).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("respects opposing Safeguard", () => {
  const g = fixture("contender", safe);
  const attacker = attack(g, safe);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(trap, attacker)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("rejects activation in the turn it was set", () => {
  const g = fixture("contender", body, 2, 4);
  const attacker = attack(g);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(trap, attacker)).toContain("turn it was set");
  expect(g.state).toEqual(before);
});
it("rejects insufficient green resources before mutation", () => {
  const g = fixture("contender", body, 1);
  const attacker = attack(g);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(trap, attacker)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("checks its activation gate once, even if a response detaches the Weapon", () => {
  const g = fixture();
  const attacker = attack(g);
  g.playerTwo.respond(trap, attacker);
  g.playerOne.respond(detach, g.playerTwo.instances(weapon)[0]!);
  settle(g);
  expect(g.playerOne.dfn(attacker)).toBe(5);
  expect(g.playerTwo.instances(weapon)[0]?.attachedTo).toBeUndefined();
});
it("target loss during a response prevents the damage", () => {
  const g = fixture();
  const attacker = attack(g);
  g.playerTwo.respond(trap, attacker);
  g.playerOne.respond(bounce, attacker);
  settle(g);
  expect(g.zone(attacker)).toBe("hand");
  expect(attacker.phaseDamage).toBe(0);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
});
it("negation prevents the five damage", () => {
  const g = fixture();
  const attacker = attack(g);
  g.playerTwo.respond(trap, attacker);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerOne.dfn(attacker)).toBe(10);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
});
it("resolves the saved activated Trap", () => {
  const g = fixture();
  const attacker = attack(g);
  g.playerTwo.respond(trap, attacker);
  const resumed = Spec.fromState(structuredClone(g.state));
  settle(resumed);
  expect(resumed.playerOne.dfn(resumed.state.cards[attacker.instanceId]!)).toBe(5);
  expect(resumed.playerTwo.at(trap, "oblivion")).toBeDefined();
});
it("cannot answer Counter - Play", () => {
  const g = fixture();
  g.playerOne.play(green);
  const before = structuredClone(g.state);
  expect(
    g.playerTwo.respondFail(trap, g.playerOne.instances(body).find((c) => c.zone === "clash")!),
  ).toContain("can't answer");
  expect(g.state).toEqual(before);
});
