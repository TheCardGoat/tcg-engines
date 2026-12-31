import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcClashgroundCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const scenery = getCard("ac-ac2-073");
const hero: AcContenderCard = {
  id: "scenery-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "scenery-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 10,
};
const ground: AcClashgroundCard = {
  id: "scenery-ground",
  name: "Ground",
  cardType: "clashground",
  colors: [],
  cost: { total: 0 },
  locationName: "Fixture",
};
const resource: AcActionCard = {
  id: "scenery-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const portal: AcActionCard = {
  ...resource,
  id: "scenery-portal",
  name: "Portal",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "activatePortal" }],
};
const negate: AcActionCard = {
  ...portal,
  id: "scenery-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
function game(open = true, own = true, inPlay = true) {
  return Spec.fromFixture({
    definitions: [hero, body, ground, resource, portal, negate],
    portalOpen: open,
    playerOne: {
      contender: hero,
      clash: [body],
      hand: [portal, negate],
      ...(inPlay && !own ? { clashground: [ground] } : {}),
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      hand: [scenery],
      resource: [resource, resource],
      ...(inPlay && own ? { clashground: [ground] } : {}),
      deck: [resource, resource],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it.each([false, true])(
  "Change of Scenery returns the target to its owner with own ground=%s",
  (own) => {
    const g = game(true, own),
      p = own ? g.playerTwo : g.playerOne,
      target = p.at(ground, "clashground");
    g.playerOne.attack(body, g.playerTwo.contender());
    g.playerTwo.respond(scenery, target);
    settle(g);
    expect(p.zone(target)).toBe("hand");
    expect(target.controller).toBe(p.playerId);
    expect(g.playerTwo.zone(scenery)).toBe("oblivion");
    expect(g.state.clash).not.toBeNull();
    g.clashToDamage();
    expect(g.playerTwo.health()).toBe(28);
  },
);
it("the promo does nothing to the legal target while the Portal is closed", () => {
  const g = game(false);
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.respond(scenery, g.playerTwo.at(ground, "clashground"));
  settle(g);
  expect(g.playerTwo.zone(ground)).toBe("clashground");
  expect(g.playerTwo.zone(scenery)).toBe("oblivion");
});
it("the promo uses Portal state when its response resolves", () => {
  const g = game(false);
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.respond(scenery, g.playerTwo.at(ground, "clashground"));
  g.playerOne.respond(portal);
  settle(g);
  expect(g.state.portalOpen).toBe(true);
  expect(g.playerTwo.zone(ground)).toBe("hand");
});
it("negating the promo preserves the Clashground", () => {
  const g = game();
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.respond(scenery, g.playerTwo.at(ground, "clashground"));
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.zone(ground)).toBe("clashground");
});
it("a copied response retains its declared Clashground target", () => {
  const original = game();
  original.playerOne.attack(body, original.playerTwo.contender());
  original.playerTwo.respond(scenery, original.playerTwo.at(ground, "clashground"));
  const g = Spec.fromState(structuredClone(original.state));
  settle(g);
  expect(g.playerTwo.zone(ground)).toBe("hand");
  expect(original.playerTwo.zone(ground)).toBe("clashground");
});
it("the promo rejects a Clash or Contender target without payment", () => {
  const g = game();
  g.playerOne.attack(body, g.playerTwo.contender());
  const before = structuredClone(g.state);
  for (const target of [g.playerOne.at(body, "clash"), g.playerTwo.contender()]) {
    expect(g.playerTwo.respondFail(scenery, target)).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
it("the promo requires a target even while the Portal is closed", () => {
  const g = game(false, true, false);
  g.playerOne.attack(body, g.playerTwo.contender());
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(scenery)).toBeTruthy();
  expect(g.state).toEqual(before);
});
