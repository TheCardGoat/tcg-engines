import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const genesis = getCard("ac-ac4-094");
const blue: AcActionCard = {
  id: "plans-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...blue, id: "plans-red", colors: ["red"] };
const selector = { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true } as const;
const kill: AcActionCard = {
  ...blue,
  id: "plans-kill",
  effects: [{ type: "dealDamage", damageType: "non-clash", target: selector, amount: 2 }],
};
const send: AcActionCard = {
  ...blue,
  id: "plans-send",
  effects: [{ type: "sendToOblivion", target: selector }],
};
const bounce: AcActionCard = {
  ...blue,
  id: "plans-bounce",
  effects: [{ type: "returnToHand", target: selector }],
};
const suppress: AcActionCard = {
  ...blue,
  id: "plans-suppress",
  effects: [{ type: "suppressAbilities", target: selector }],
};
const attacker: AcClashCard = {
  id: "plans-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 0 },
  attack: 2,
  defense: 10,
  keywords: ["flight"],
};
function fixture(resources: readonly AcActionCard[] = [blue, blue, blue, blue]) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [blue, red, kill, send, bounce, suppress, attacker],
    playerOne: {
      clash: [genesis, { card: genesis, ready: false }],
      hand: [genesis, kill, send, bounce, suppress],
      resource: resources,
      deck: [blue, blue],
    },
    playerTwo: { clash: [genesis, attacker], hand: [kill], deck: [blue, blue] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it("has the printed cost, stats, and Interception", () => {
  if (genesis.cardType !== "clash") throw new Error("Expected Clash");
  expect(genesis.cost).toEqual({ total: 4, pips: { blue: 2 } });
  expect(genesis.attack).toBe(4);
  expect(genesis.defense).toBe(2);
  expect(genesis.keywords).toContain("interception");
});
it("moves the defeated second instance rather than the first card sharing its name", () => {
  const g = fixture();
  const cards = g
    .instances(genesis)
    .filter((c) => c.controller === "player-one" && c.zone === "clash");
  g.playerOne.play(kill, cards[1]);
  settle(g);
  expect(cards[1]).toMatchObject({ zone: "resource", ready: false });
  expect(cards[0]).toMatchObject({ zone: "clash", ready: true });
  expect(g.playerOne.at(genesis, "hand")).toBeDefined();
  expect(g.playerTwo.at(genesis, "clash")).toBeDefined();
});
it("moves the first defeated instance and preserves its engaged sibling", () => {
  const g = fixture();
  const cards = g
    .instances(genesis)
    .filter((c) => c.controller === "player-one" && c.zone === "clash");
  g.playerOne.play(kill, cards[0]);
  settle(g);
  expect(cards[0]).toMatchObject({ zone: "resource", ready: false });
  expect(cards[1]).toMatchObject({ zone: "clash", ready: false });
});
it("an enemy Genesis enters its own Resource Zone when defeated", () => {
  const g = fixture();
  const target = g.playerTwo.at(genesis, "clash");
  g.playerOne.play(kill, target);
  settle(g);
  expect(target).toMatchObject({ zone: "resource", controller: "player-two", ready: false });
  expect(g.playerOne.at(genesis, "clash")).toBeDefined();
});
it("sending Genesis to Oblivion does not trigger Defeat", () => {
  const g = fixture();
  const target = g.playerOne.at(genesis, "clash");
  g.playerOne.play(send, target);
  settle(g);
  expect(target.zone).toBe("oblivion");
});
it("returning Genesis to hand does not trigger Defeat", () => {
  const g = fixture();
  const target = g.playerOne.at(genesis, "clash");
  g.playerOne.play(bounce, target);
  settle(g);
  expect(target.zone).toBe("hand");
});
it("suppressed Genesis goes to Oblivion after defeat", () => {
  const g = fixture();
  const target = g.playerOne.at(genesis, "clash");
  g.playerOne.play(suppress, target);
  settle(g);
  g.playerOne.play(kill, target);
  settle(g);
  expect(target.zone).toBe("oblivion");
});
it("the resource has no live Interception ability", () => {
  const g = fixture();
  const target = g.playerOne.at(genesis, "clash");
  g.playerOne.play(kill, target);
  settle(g);
  expect(effectiveKeywords(g.state, target.instanceId)).not.toContain("interception");
});
it("saving a pending damage Action retains the correct Genesis instance", () => {
  const g = fixture();
  const target = g
    .instances(genesis)
    .filter((c) => c.controller === "player-one" && c.zone === "clash")[1];
  g.playerOne.play(kill, target);
  const loaded = Spec.fromState(structuredClone(g.state));
  settle(loaded);
  expect(loaded.state.cards[target.instanceId]).toMatchObject({ zone: "resource", ready: false });
  expect(loaded.playerOne.at(genesis, "clash")).toBeDefined();
});
it("Interception permits a ready Genesis to obstruct a Flight attacker", () => {
  const g = fixture();
  const target = g
    .instances(genesis)
    .find((c) => c.controller === "player-one" && c.zone === "clash" && c.ready)!;
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.attack(attacker, g.playerOne.contender());
  g.playerOne.passRound();
  g.playerOne.obstruct([target]);
  expect(g.state.clash?.obstructors).toContain(target.instanceId);
  g.clashToDamage();
  expect(target).toMatchObject({ zone: "resource", ready: false });
});
for (const resources of [
  [blue, blue, blue],
  [blue, red, red, red],
])
  it("rejects failed total or blue payment", () => {
    const g = fixture(resources);
    expect(g.playerOne.playFail(genesis)).toBeTruthy();
  });
it("Bound remains functional in resources while other printed keywords are blank", () => {
  const bound: AcClashCard = {
    ...attacker,
    id: "plans-bound-resource",
    name: "Bound Resource",
    keywords: ["bound", "flight"],
  };
  const g = Spec.fromFixture({
    definitions: [bound],
    phase: { name: "expansion", step: "resource" },
    playerOne: { resource: [bound], hand: [bound] },
  });
  expect(effectiveKeywords(g.state, g.playerOne.at(bound, "resource").instanceId)).toEqual([
    "bound",
  ]);
  expect(
    g.fail({
      type: "deployResource",
      playerId: "player-one",
      cardId: g.playerOne.at(bound, "hand").instanceId,
    }),
  ).toBeTruthy();
});
