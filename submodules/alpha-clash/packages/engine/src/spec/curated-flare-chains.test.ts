import { expect, it } from "vite-plus/test";
import { accessory, action, clashCard, getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
const flare = getCard("ac-ks-ac1-107"),
  chains = getCard("ac-ac7-205");
const body = clashCard({
  id: "flare-test-body",
  name: "Body",
  affiliation: "alpha",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
});
const safe = clashCard({
  ...body,
  affiliation: "alpha",
  id: "flare-test-safe",
  name: "Safe",
  keywords: ["safeguard"],
});
function settle(g: Spec) {
  for (let i = 0; i < 50 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it("Flare damages every other in-play Clash without targeting, including opposing Safeguard", () => {
  const g = Spec.fromFixture({
    definitions: [body, safe],
    playerOne: { clash: [flare, body], hand: [body], deck: [body] },
    playerTwo: { clash: [body, safe], hand: [body], deck: [body] },
  });
  g.playerOne.attack(flare, g.playerTwo.contender());
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  for (const p of [g.playerOne, g.playerTwo])
    for (const c of [...p.instances(body), ...p.instances(safe)]) {
      expect(c.phaseDamage).toBe(c.zone === "clash" ? 2 : 0);
      expect(c.clashDamage).toBe(0);
    }
  expect(g.playerOne.at(flare, "clash").phaseDamage).toBe(0);
  expect(g.playerOne.health()).toBe(30);
  expect(g.playerTwo.health()).toBe(25);
});
it("Flare can attack with no other Clash cards and needs no target choice", () => {
  const g = Spec.fromFixture({ playerOne: { clash: [flare] } });
  g.playerOne.attack(flare, g.playerTwo.contender());
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(flare, "clash").phaseDamage).toBe(0);
});
it("Flare's attack defeats fragile Clashes on both sides before obstruction", () => {
  const fragile = clashCard({
    ...body,
    affiliation: "alpha",
    id: "flare-fragile",
    name: "Fragile",
    defense: 2,
  });
  const g = Spec.fromFixture({
    definitions: [fragile],
    playerOne: { clash: [flare, fragile] },
    playerTwo: { clash: [fragile] },
  });
  g.playerOne.attack(flare, g.playerTwo.contender());
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  settle(saved);
  expect(saved.state.pendingChoices).toHaveLength(0);
  expect(saved.playerOne.zone(fragile)).toBe("oblivion");
  expect(saved.playerTwo.zone(fragile)).toBe("oblivion");
  expect(saved.playerOne.zone(flare)).toBe("clash");
});
it.each(["flight", "interception"] as const)(
  "Flare's Flight allows only Flight or Interception obstruction (%s)",
  (keyword) => {
    const blocker = clashCard({
      ...body,
      affiliation: "alpha",
      id: `flare-${keyword}`,
      name: keyword,
      keywords: [keyword],
    });
    const g = Spec.fromFixture({
      definitions: [body, blocker],
      playerOne: { clash: [flare] },
      playerTwo: { clash: [body, blocker] },
    });
    g.playerOne.attack(flare, g.playerTwo.contender());
    settle(g);
    if (g.state.clash?.step === "counter") g.playerTwo.passRound();
    const before = structuredClone(g.state);
    expect(g.playerTwo.obstructFail([body])).toContain("Flight or Interception");
    expect(g.state).toEqual(before);
    g.playerTwo.obstruct([blocker]);
    expect(g.state.clash?.obstructors).toEqual([g.playerTwo.at(blocker, "clash").instanceId]);
  },
);
it("Chains of Dominion rejects its Action during before-damage priority", () => {
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: { accessory: [chains], clash: [body] },
  });
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.passRound();
  g.playerTwo.passRound();
  expect(g.state.clash?.step).toBe("beforeDamage");
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(chains)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Chains of Dominion's paid hand play and extra turn survive JSON continuation", () => {
  const resource = getCard("ac-ac1-051");
  const g = Spec.fromFixture({
    definitions: [body],
    playerOne: {
      hand: [chains],
      resource: Array.from({ length: 8 }, () => resource),
      deck: [body, body],
    },
    playerTwo: { deck: [body, body] },
  });
  g.playerOne.playAndResolve(chains);
  settle(g);
  g.playerOne.activate(chains);
  settle(g);
  expect(g.playerOne.zone(chains)).toBe("banished");
  const saved = Spec.fromState(JSON.parse(JSON.stringify(g.state)));
  saved.playerOne.endTurn();
  settle(saved);
  expect(saved.state.activePlayer).toBe("player-one");
  saved.playerOne.turn("skip");
  saved.playerOne.endTurn();
  settle(saved);
  expect(saved.state.activePlayer).toBe("player-two");
});
it("Chains of Dominion grants no extra turn if its banishment is prevented", () => {
  const guard = accessory({
    id: "chains-guard",
    name: "No banish",
    colors: [],
    cost: { total: 0 },
    subtype: "relic",
    abilities: [
      {
        kind: "static",
        text: "Cannot banish friendly Relics",
        moveGuard: {
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            zones: ["accessory"],
          },
          destinations: ["banished"],
        },
      },
    ],
  });
  const g = Spec.fromFixture({ definitions: [guard], playerOne: { accessory: [chains, guard] } });
  g.playerOne.activate(chains);
  settle(g);
  expect(g.playerOne.zone(chains)).toBe("accessory");
  expect(g.state.extraTurns).toHaveLength(0);
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(chains)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each(["hand", "deck", "oblivion"] as const)(
  "Chains of Dominion cannot be put into play from %s",
  (zone) => {
    const cheat = action({
      id: `chains-cheat-${zone}`,
      name: "Put Relics into play",
      colors: [],
      cost: { total: 0 },
      subtype: "basic",
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "card", controller: "friendly", zones: [zone], cardTypes: ["accessory"] },
          destination: "accessoryZone",
          amount: 1,
        },
      ],
    });
    const g = Spec.fromFixture({
      definitions: [cheat],
      playerOne: {
        hand: [cheat, ...(zone === "hand" ? [chains] : [])],
        deck: zone === "deck" ? [chains] : [],
        oblivion: zone === "oblivion" ? [chains] : [],
      },
    });
    g.playerOne.playAndResolve(cheat);
    settle(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.playerOne.zone(chains)).toBe(zone);
  },
);
