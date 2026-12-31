import { expect, it } from "vite-plus/test";
import { action } from "@tcg/alpha-clash-cards";
import type { AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
const hero: AcContenderCard = {
  id: "safeguard-contender",
  name: "Safeguarded Contender",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
  abilities: [
    {
      kind: "static",
      text: "This Contender has Safeguard",
      grantKeyword: { target: { type: "self" }, keyword: "safeguard" },
    },
  ],
};
const targeted = action({
  id: "safeguard-target",
  name: "Target Contender",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "any", chosen: true },
      amount: 2,
      damageType: "non-clash",
    },
  ],
});
const broadcast = action({
  id: "safeguard-broadcast",
  name: "Each Contender",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "any" },
      amount: 2,
      damageType: "non-clash",
    },
  ],
});
const declared = action({
  id: "safeguard-declared",
  name: "Declared Contender",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [
    {
      type: "gainHealth",
      target: { type: "declared", index: 0, selector: { type: "contender", controller: "any" } },
      controller: "friendly",
      amount: 2,
    },
  ],
});
function setup() {
  return Spec.fromFixture({
    definitions: [hero, targeted, broadcast, declared],
    playerOne: { contender: hero, hand: [targeted, broadcast, declared] },
    playerTwo: { contender: hero },
  });
}
it.each([targeted, declared])("Safeguard rejects opposing $name targets atomically", (card) => {
  const g = setup();
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(card, g.playerTwo.contender())).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Safeguard permits its controller to target their own Contender", () => {
  const g = setup();
  g.playerOne.playAndResolve(targeted, g.playerOne.contender());
  expect(g.playerOne.health()).toBe(28);
  expect(g.playerTwo.health()).toBe(30);
});
it("Safeguard does not prevent untargeted Contender effects", () => {
  const g = setup();
  g.playerOne.playAndResolve(broadcast);
  expect(g.playerOne.health()).toBe(28);
  expect(g.playerTwo.health()).toBe(28);
});
