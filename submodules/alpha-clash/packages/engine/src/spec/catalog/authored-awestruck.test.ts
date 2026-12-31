import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const awestruck = getCard("ac-ac2-044");
const hero: AcContenderCard = {
  id: "awestruck-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "awestruck-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
};
const old: AcClashCard = { ...body, id: "awestruck-old", name: "Existing Clash" };
const resource: AcActionCard = {
  id: "awestruck-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const counter: AcActionCard = {
  ...resource,
  id: "awestruck-counter",
  name: "Counter",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const negate: AcActionCard = {
  ...counter,
  id: "awestruck-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
const portal: AcActionCard = {
  ...counter,
  id: "awestruck-portal",
  name: "Portal",
  effects: [{ type: "activatePortal" }],
};
const ready: AcActionCard = {
  ...resource,
  id: "awestruck-ready",
  name: "Ready",
  effects: [
    {
      type: "ready",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const bounce: AcActionCard = {
  ...resource,
  id: "awestruck-bounce",
  name: "Bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const control: AcActionCard = {
  ...resource,
  id: "awestruck-control",
  name: "Control",
  effects: [
    {
      type: "takeControl",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
function game(open = false) {
  return Spec.fromFixture({
    definitions: [hero, body, old, resource, counter, negate, portal, ready, bounce, control],
    portalOpen: open,
    playerOne: {
      contender: hero,
      clash: [old],
      hand: [body, resource, counter, negate, portal, ready, bounce, control],
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      clash: [{ card: old, ready: false }],
      hand: [awestruck, body],
      resource: [resource, resource, resource],
      deck: [resource, resource],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function respond(g: Spec) {
  g.playerOne.play(body);
  g.playerTwo.respond(awestruck);
  settle(g);
}
it("Awestruck with an open Portal makes the incoming Clash enter engaged", () => {
  const g = game(true);
  respond(g);
  expect(g.playerOne.ready(g.playerOne.at(body, "clash"))).toBe(false);
  expect(g.playerOne.ready(old)).toBe(true);
  g.playerOne.playAndResolve(ready, g.playerOne.at(body, "clash"));
  g.playerOne.attack(body, g.playerTwo.contender());
  expect(g.state.clash?.attackerId).toBe(g.playerOne.at(body, "clash").instanceId);
});
it("Awestruck with a closed Portal blocks both Contender and Clash attacks", () => {
  const g = game();
  respond(g);
  expect(g.playerOne.ready(body)).toBe(true);
  const before = structuredClone(g.state);
  for (const target of [g.playerTwo.contender(), g.playerTwo.at(old, "clash")]) {
    expect(g.playerOne.attackFail(body, target)).toBeTruthy();
    expect(g.state).toEqual(before);
  }
  g.playerOne.attack(old, g.playerTwo.contender());
  expect(g.state.clash?.attackerId).toBe(g.playerOne.at(old, "clash").instanceId);
});
it("Awestruck's closed Portal restriction expires at turn end", () => {
  const g = game();
  respond(g);
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  g.playerOne.passRound();
  g.playerOne.attack(body, g.playerTwo.contender());
  expect(g.state.clash?.attackerId).toBe(g.playerOne.at(body, "clash").instanceId);
});
it("a copied closed-Portal restriction blocks the same incoming Clash", () => {
  const original = game();
  respond(original);
  const g = Spec.fromState(structuredClone(original.state)),
    before = structuredClone(g.state);
  expect(g.playerOne.attackFail(body, g.playerTwo.contender())).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Awestruck tests the Portal when its response resolves", () => {
  const g = game();
  g.playerOne.play(body);
  g.playerTwo.respond(awestruck);
  g.playerOne.respond(portal);
  settle(g);
  expect(g.state.portalOpen).toBe(true);
  expect(g.playerOne.ready(body)).toBe(false);
});
it("negating Awestruck leaves the entering Clash ready and able to attack", () => {
  const g = game();
  g.playerOne.play(body);
  g.playerTwo.respond(awestruck);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerOne.ready(body)).toBe(true);
  g.playerOne.attack(body, g.playerTwo.contender());
});
it("Awestruck rejects an Action response without a state change", () => {
  const g = game();
  g.playerOne.play(resource);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(awestruck)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Awestruck rejects its controller's own Clash play", () => {
  const g = game();
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.play(body);
  g.playerOne.respond(counter);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(awestruck)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("returning and replaying the Clash clears Awestruck's restriction", () => {
  const g = game();
  respond(g);
  g.playerOne.playAndResolve(bounce, g.playerOne.at(body, "clash"));
  g.playerOne.playAndResolve(g.playerOne.at(body, "hand"));
  g.playerOne.attack(body, g.playerTwo.contender());
});
it("Awestruck's attack restriction remembers the responding player's cards after control changes", () => {
  const g = game();
  respond(g);
  g.playerOne.playAndResolve(control, g.playerTwo.at(old, "clash"));
  // The formerly opposing Clash is now friendly. The prohibition is against
  // the protected player's current cards, rather than every card they owned.
  expect(g.playerOne.attackFail(body, g.playerOne.at(old, "clash"))).toContain("own cards");
  expect(g.playerOne.attackFail(body, g.playerTwo.contender())).toContain("prevents");
});
