import { expect, it } from "vite-plus/test";
import type { AcAccessoryCard, AcClashCard } from "@tcg/alpha-clash-types";
import { effectiveAttack, effectiveKeywords } from "../state.ts";
import { Spec } from "../testing/index.ts";

it("evaluates static selectors only for the queried card on a wide board", () => {
  const body: AcClashCard = {
    id: "static-work-body",
    name: "Earth fighter",
    cardType: "clash",
    affiliation: "alpha",
    planet: "Earth",
    colors: [],
    cost: { total: 0 },
    attack: 2,
    defense: 8,
  };
  const target = {
    type: "card",
    controller: "friendly",
    zones: ["clash"],
    planets: ["Earth"],
  } as const;
  const source: AcAccessoryCard = {
    id: "static-work-source",
    name: "Earth support",
    cardType: "accessory",
    subtype: "relic",
    colors: [],
    cost: { total: 0 },
    abilities: [
      { kind: "static", text: "+5 attack", statMod: { target, attack: 5 } },
      { kind: "static", text: "Superspeed", grantKeyword: { target, keyword: "superspeed" } },
    ],
  };
  const game = Spec.fromFixture({
    definitions: [body, source],
    playerOne: { clash: Array.from({ length: 40 }, () => body), accessory: [source], hand: [body] },
    playerTwo: { clash: [body] },
  });
  // Count selector work, independent of machine speed. Reading one card must
  // not evaluate planet selectors on every other copy of the same definition.
  let planetReads = 0;
  Object.defineProperty(game.state.definitions[body.id], "planet", {
    configurable: true,
    get: () => {
      planetReads++;
      return "Earth";
    },
  });
  const bodies = Object.values(game.state.cards).filter((card) => card.definitionId === body.id);
  for (const card of bodies) {
    const supported = card.controller === "player-one" && card.zone === "clash";
    expect(effectiveAttack(game.state, card.instanceId)).toBe(supported ? 7 : 2);
    expect(effectiveKeywords(game.state, card.instanceId).includes("superspeed")).toBe(supported);
  }
  expect(planetReads).toBeGreaterThan(0);
  expect(planetReads).toBeLessThanOrEqual(bodies.length * 2);
});
