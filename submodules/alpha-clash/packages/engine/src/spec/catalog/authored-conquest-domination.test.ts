import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../state.ts";
import { Spec } from "../../testing/index.ts";
const domination = getCard("ac-sotv-021");
const hero: AcContenderCard = {
  id: "domination-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 40,
  attack: 0,
  defense: 0,
};
const conquest: AcClashCard = {
  id: "domination-probe",
  name: "Conquest, Probe",
  characterName: "Conquest",
  cardType: "clash",
  colors: ["white"],
  cost: { total: 2, pips: { white: 1 } },
  attack: 1,
  defense: 8,
};
const fake: AcClashCard = {
  ...conquest,
  id: "domination-fake",
  name: "Conquest Impostor",
  characterName: "Moxie",
};
const big: AcClashCard = {
  ...conquest,
  id: "domination-big",
  name: "Conquest, Expensive",
  cost: { total: 4 },
};
const weak: AcClashCard = { ...fake, id: "domination-weak", name: "Weak", attack: 1, defense: 1 };
const resource: AcActionCard = {
  id: "domination-resource",
  name: "White",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const irrelevant: AcActionCard = { ...resource, id: "domination-irrelevant", name: "Unrelated" };
const portal: AcActionCard = {
  ...resource,
  id: "domination-portal",
  effects: [{ type: "activatePortal" }],
};
const weapon: AcAccessoryCard = {
  id: "domination-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["white"],
  cost: { total: 2, pips: { white: 1 } },
  attachCost: {},
};
const contenderWeapon: AcAccessoryCard = {
  ...weapon,
  id: "domination-cw",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
function fixture(resources = 2) {
  return Spec.fromFixture({
    definitions: [
      hero,
      conquest,
      fake,
      big,
      weak,
      resource,
      irrelevant,
      portal,
      weapon,
      contenderWeapon,
    ],
    playerOne: {
      contender: hero,
      clash: [domination],
      resource: Array.from({ length: resources }, () => resource),
      hand: [conquest, fake, big, weapon, contenderWeapon, irrelevant, portal],
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      clash: [{ card: weak, ready: false }],
      hand: [conquest],
      deck: [resource, resource],
    },
  });
}
function keywords(g: Spec) {
  return effectiveKeywords(g.state, g.playerOne.at(domination, "clash").instanceId);
}
function select(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw new Error("Expected selection");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw new Error("Missing " + label);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
}
function victory(g: Spec) {
  g.playerOne.attack(domination, g.playerTwo.at(weak, "clash"));
  g.clashToDamage();
}
function challenge(g: Spec) {
  g.playerOne.attack(domination, g.playerTwo.contender());
  g.clashToDamage();
}
it("has printed costs, Exclusive, and no skipped effects", () => {
  expect(domination).toMatchObject({
    cost: { total: 5, pips: { white: 3 } },
    keywords: ["exclusive"],
  });
  expect(domination.abilities?.some((a) => a.kind === "unparsed")).toBe(false);
});
it("Close Combat follows the Portal's open and closed state", () => {
  const g = fixture();
  expect(keywords(g)).not.toContain("close-combat");
  g.playerOne.playAndResolve(portal);
  expect(keywords(g)).toContain("close-combat");
});
it("Victory offers only an eligible friendly Conquest costing at most three", () => {
  const g = fixture(0);
  victory(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected hand selection");
  expect(c.options.map((o) => o.label)).toEqual(expect.arrayContaining([conquest.name, "Done"]));
  expect(c.options.map((o) => o.label)).not.toContain(fake.name);
  expect(c.options.map((o) => o.label)).not.toContain(big.name);
  expect(c.options.map((o) => o.label)).not.toContain(weapon.name);
  select(g, conquest.name);
  if (g.state.pendingChoices.length) select(g, "Done");
  expect(g.playerOne.zone(conquest)).toBe("clash");
  expect(g.playerOne.at(conquest, "clash").ready).toBe(true);
  expect(g.state.nextReduction["player-one"]).toHaveLength(0);
});
it("declining Victory leaves the eligible card in hand", () => {
  const g = fixture();
  victory(g);
  select(g, "Done");
  expect(g.playerOne.zone(conquest)).toBe("hand");
});
it("a saved Victory selection retains controller and source", () => {
  const g = fixture(0);
  victory(g);
  const saved = Spec.fromState(structuredClone(g.state));
  select(saved, conquest.name);
  if (saved.state.pendingChoices.length) select(saved, "Done");
  expect(saved.playerOne.zone(conquest)).toBe("clash");
  expect(g.playerOne.zone(conquest)).toBe("hand");
});
it("attack declaration alone grants no Challenge reduction", () => {
  const g = fixture();
  g.playerOne.attack(domination, g.playerTwo.contender());
  expect(g.state.nextReduction["player-one"]).toHaveLength(0);
});
it("Victory against a Clash does not grant the Challenge reduction", () => {
  const g = fixture();
  victory(g);
  select(g, "Done");
  expect(g.state.nextReduction["player-one"]).toHaveLength(0);
});
it.each(["clash", "weapon", "contenderWeapon"] as const)(
  "one shared white reduction is consumed by the first eligible %s",
  (first) => {
    const g = fixture();
    challenge(g);
    const firstCard = first === "clash" ? conquest : first === "weapon" ? weapon : contenderWeapon;
    const secondCard = first === "clash" ? weapon : conquest;
    expect(g.state.nextReduction["player-one"]).toHaveLength(1);
    g.playerOne.playAndResolve(firstCard);
    expect(g.state.nextReduction["player-one"]).toHaveLength(0);
    const before = structuredClone(g.state);
    expect(g.playerOne.playFail(secondCard)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("an unrelated play does not consume the reduction", () => {
  const g = fixture(1);
  challenge(g);
  g.playerOne.playAndResolve(irrelevant);
  expect(g.state.nextReduction["player-one"]).toHaveLength(1);
  g.playerOne.playAndResolve(weapon);
  expect(g.playerOne.zone(weapon)).toBe("accessory");
});
it("a misleading Conquest name cannot consume it", () => {
  const g = fixture(1);
  challenge(g);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(fake)).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("an unused reduction expires at end of turn", () => {
  const g = fixture();
  challenge(g);
  g.playerOne.endTurn();
  expect(g.state.nextReduction["player-one"]).toHaveLength(0);
});
it("a saved reduction retains its alternative matching and single use", () => {
  const g = fixture(1);
  challenge(g);
  const saved = Spec.fromState(structuredClone(g.state));
  saved.playerOne.playAndResolve(conquest);
  expect(saved.state.nextReduction["player-one"]).toHaveLength(0);
  expect(g.state.nextReduction["player-one"]).toHaveLength(1);
});
it("a matching card with no white pips consumes the reduction without reducing generic cost", () => {
  const plain: AcClashCard = { ...conquest, id: "domination-plain", cost: { total: 2 } };
  const g = Spec.fromFixture({
    definitions: [hero, plain, resource],
    playerOne: {
      contender: hero,
      clash: [domination],
      hand: [plain],
      resource: [resource, resource],
    },
    playerTwo: { contender: hero },
  });
  challenge(g);
  g.playerOne.playAndResolve(plain);
  expect(g.state.nextReduction["player-one"]).toHaveLength(0);
  expect(Object.values(g.state.cards).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    0,
  );
});
it("a wrong player cannot choose the Victory hand card", () => {
  const g = fixture();
  victory(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "modal") throw new Error("Expected choice");
  const o = c.options.find((o) => o.label === conquest.name);
  if (!o) throw new Error("Missing Conquest");
  const before = structuredClone(g.state);
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: o.id }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
