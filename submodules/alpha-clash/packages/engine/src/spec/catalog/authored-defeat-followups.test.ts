import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const favorable = getCard("ac-ac2-117"),
  metal = getCard("ac-ac1-112");
const hero: AcContenderCard = {
  id: "follow-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "follow-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 2,
};
const resource: AcActionCard = {
  id: "follow-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
function setup(
  defense = 2,
  protectedCard = false,
  undisputed = false,
  optionalDefeat = false,
  defenseOnDamage = 0,
) {
  const victim: AcClashCard = {
    ...body,
    defense,
    keywords: undisputed ? ["undisputed"] : [],
    abilities: [
      ...(protectedCard
        ? [
            {
              kind: "static",
              text: "No non-clash damage",
              preventDamage: { target: { type: "self" }, damageType: "non-clash" },
            } as const,
          ]
        : []),
      ...(optionalDefeat
        ? [
            {
              kind: "triggered",
              text: "Defeat: You may draw",
              trigger: { event: "defeated" },
              optional: true,
              effects: [{ type: "draw", controller: "friendly", amount: 1 }],
            } as const,
          ]
        : []),
      ...(defenseOnDamage !== 0
        ? [
            {
              kind: "triggered",
              text: "Damage-triggered defense modifier",
              trigger: { event: "dealtNonClashDamage" },
              observer: { controller: "friendly", cardTypes: ["clash"] },
              effects: [
                {
                  type: "modifyStats",
                  target: { type: "eventCard" },
                  attack: 0,
                  defense: defenseOnDamage,
                  duration: "endOfTurn",
                },
              ],
            } as const,
          ]
        : []),
    ],
  };
  return Spec.fromFixture({
    turnNumber: 2,
    definitions: [hero, victim, resource],
    playerOne: {
      contender: hero,
      clash: [victim],
      hand: [favorable],
      resource: [resource, resource, resource],
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      clash: [victim],
      accessory: [{ card: metal, faceDown: true, setOnTurn: 1 }],
      resource: [resource, resource, resource],
      deck: [resource, resource],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function tokens(g: Spec) {
  return Object.values(g.state.cards).filter((card) => card.isToken);
}
function cast(g: Spec) {
  g.playerOne.play(favorable, g.playerTwo.at(body, "clash"));
  settle(g);
}
function counter(g: Spec) {
  const attacker = g.playerOne.at(body, "clash");
  g.playerOne.attack(attacker, g.playerTwo.contender());
  g.playerTwo.respond(metal, attacker);
  settle(g);
}
function choose(g: Spec, optionId: string) {
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("Missing delayed-effect choice");
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
  settle(g);
}
it("Favorable Outcome defeats its target and creates exactly one friendly red Harbinger War Minion", () => {
  const g = setup();
  cast(g);
  expect(g.playerTwo.at(body, "oblivion")).toBeDefined();
  expect(g.playerOne.at(favorable, "oblivion")).toBeDefined();
  expect(tokens(g)).toHaveLength(1);
  const token = tokens(g)[0];
  expect(token.controller).toBe("player-one");
  expect(token.ready).toBe(true);
  expect(g.state.definitions[token.definitionId]).toMatchObject({
    name: "War Minion",
    attack: 1,
    defense: 1,
    colors: ["red"],
    affiliation: "harbinger",
  });
  expect(g.playerOne.attackFail(token, g.playerTwo.contender())).toBeTruthy();
  expect(
    g.state.moveLog.some(
      (entry) => entry.public && entry.message.includes("Created tokens cannot attack this turn"),
    ),
  ).toBe(true);
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
});
it("Favorable Outcome's token can attack on its controller's next turn", () => {
  const g = setup();
  cast(g);
  const token = tokens(g)[0];
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.attack(token, g.playerTwo.contender());
  expect(g.state.clash?.attackerId).toBe(token.instanceId);
});
it.each(["survives", "prevented"] as const)(
  "Favorable Outcome creates no token when its target %s",
  (mode) => {
    const g = setup(mode === "survives" ? 3 : 2, mode === "prevented");
    cast(g);
    expect(g.playerTwo.at(body, "clash")).toBeDefined();
    expect(tokens(g)).toHaveLength(0);
  },
);
it("Favorable Outcome can defeat a friendly Clash and still create a friendly token", () => {
  const g = setup();
  g.playerOne.playAndResolve(favorable, g.playerOne.at(body, "clash"));
  expect(g.playerOne.at(body, "oblivion")).toBeDefined();
  expect(tokens(g)).toHaveLength(1);
  expect(tokens(g)[0].controller).toBe("player-one");
});
it("Favorable Outcome requires a Clash target before paying", () => {
  const g = setup();
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(favorable, g.playerTwo.contender())).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Favorable Outcome defeats the target before its damage-triggered defense increase", () => {
  const g = setup(2, false, false, false, 2);
  cast(g);
  expect(g.playerTwo.at(body, "oblivion")).toBeDefined();
  expect(tokens(g)).toHaveLength(1);
});
it("Favorable Outcome creates no token when another triggered effect causes the defeat", () => {
  const g = setup(4, false, false, false, -2);
  cast(g);
  expect(g.playerTwo.at(body, "oblivion")).toBeDefined();
  expect(tokens(g)).toHaveLength(0);
});
it("Favorable Outcome's delayed follow-up waits for a Defeat choice and survives a saved-state copy", () => {
  const g = setup(2, false, false, true);
  cast(g);
  expect(g.state.pendingChoices[0]?.kind).toBe("option");
  expect(tokens(g)).toHaveLength(0);
  const copy = Spec.fromState(structuredClone(g.state));
  choose(copy, "yes");
  expect(copy.playerTwo.handCount()).toBe(1);
  expect(tokens(copy)).toHaveLength(1);
  expect(copy.playerTwo.at(body, "oblivion")).toBeDefined();
  expect(tokens(g)).toHaveLength(0);
});
it("Favorable Outcome's attack restriction survives a copy", () => {
  const g = setup();
  cast(g);
  const copy = Spec.fromState(structuredClone(g.state));
  expect(copy.playerOne.attackFail(tokens(copy)[0], copy.playerTwo.contender())).toBeTruthy();
});
it.each(["friendly", "opponent"] as const)(
  "Metal Barrage chooses a %s Contender only after defeating the attacker",
  (side) => {
    const g = setup();
    counter(g);
    const choice = g.state.pendingChoices[0];
    expect(choice?.kind).toBe("target");
    expect(choice?.playerId).toBe("player-two");
    expect(g.playerOne.at(body, "oblivion")).toBeDefined();
    expect(g.playerTwo.at(metal, "oblivion")).toBeDefined();
    const recipient = side === "friendly" ? g.playerTwo : g.playerOne;
    choose(g, recipient.contender().instanceId);
    expect(recipient.health()).toBe(28);
  },
);
it.each(["survives", "prevented", "Undisputed"] as const)(
  "Metal Barrage has no delayed damage when the attacker %s",
  (mode) => {
    const g = setup(mode === "survives" ? 3 : 2, mode === "prevented", mode === "Undisputed");
    counter(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.at(body, "clash")).toBeDefined();
    expect(g.playerOne.health()).toBe(30);
    expect(g.playerTwo.health()).toBe(30);
  },
);
it("Metal Barrage rejects a non-attacking Clash target without paying", () => {
  const g = setup();
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(metal, g.playerTwo.at(body, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Metal Barrage's Contender choice rejects the wrong actor and survives a copy", () => {
  const g = setup();
  counter(g);
  const choice = g.state.pendingChoices[0];
  if (!choice) throw new Error("Missing Contender choice");
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: "player-one",
      choiceId: choice.id,
      optionId: g.playerOne.contender().instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
  const copy = Spec.fromState(structuredClone(g.state));
  choose(copy, copy.playerOne.contender().instanceId);
  expect(copy.playerOne.health()).toBe(28);
  expect(g.playerOne.health()).toBe(30);
});
