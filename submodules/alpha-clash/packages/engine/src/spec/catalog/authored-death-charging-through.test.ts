import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const charging = getCard("ac-sotv-002");
const realDeath = getCard("ac-ac2-001");
const hero: AcContenderCard = {
  id: "charging-hero",
  name: "Hero",
  characterName: "Death",
  cardType: "contender",
  colors: [],
  health: 40,
  attack: 0,
  defense: 0,
};
const death: AcClashCard = {
  id: "charging-probe",
  name: "Death, Probe",
  characterName: "Death",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const fake: AcClashCard = {
  ...death,
  id: "charging-fake",
  name: "Death Impostor",
  characterName: "Moxie",
};
const base: AcActionCard = {
  id: "charging-card",
  name: "Card",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const portal: AcActionCard = {
  ...base,
  id: "charging-portal",
  effects: [{ type: "activatePortal" }],
};
const remove: AcActionCard = {
  ...base,
  id: "charging-remove",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", controller: "friendly", zones: ["clash"], chosen: true },
    },
  ],
};
function fixture() {
  return Spec.fromFixture({
    definitions: [hero, death, fake, base, portal, remove],
    playerOne: {
      contender: realDeath,
      clash: [charging, death, fake],
      hand: [portal, portal, portal, death, remove],
      oblivion: [death],
      resource: [death],
      deck: [base, base, base],
    },
    playerTwo: {
      contender: hero,
      clash: [
        { card: death, ready: false },
        { card: fake, ready: false },
      ],
      hand: [portal],
      deck: [base, base, base],
    },
  });
}
function choose(g: Spec, optionId: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Expected optional choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
}
function stats(g: Spec, count: number) {
  expect(g.playerOne.atk(g.playerOne.at(charging, "clash"))).toBe(3 + count);
  expect(g.playerOne.dfn(g.playerOne.at(charging, "clash"))).toBe(4 + count);
  for (const p of [g.playerOne, g.playerTwo]) {
    expect(p.atk(p.at(death, "clash"))).toBe(1 + count);
    expect(p.dfn(p.at(death, "clash"))).toBe(8 + count);
    expect(p.atk(p.at(fake, "clash"))).toBe(1);
    expect(p.dfn(p.at(fake, "clash"))).toBe(8);
  }
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(1 + count);
  expect(g.playerOne.dfn(g.playerOne.contender())).toBe(count);
  expect(g.playerTwo.atk(g.playerTwo.contender())).toBe(count);
  expect(g.playerTwo.dfn(g.playerTwo.contender())).toBe(count);
}
it("has printed black pips, Exclusive, both executable triggers, and Contender character metadata", () => {
  expect(charging).toMatchObject({
    cost: { total: 4, pips: { black: 2 } },
    attack: 3,
    defense: 4,
    keywords: ["exclusive"],
  });
  expect(charging.abilities?.some((a) => a.kind === "unparsed")).toBe(false);
  expect(realDeath).toMatchObject({ cardType: "contender", characterName: "Death" });
});
it("a Portal activation buffs both players' Death Clash cards and Contenders", () => {
  const g = fixture();
  stats(g, 0);
  g.playerOne.playAndResolve(portal);
  expect(g.state.portalOpen).toBe(true);
  stats(g, 1);
});
it("closing the Portal also triggers and the bonuses accumulate", () => {
  const g = fixture();
  g.playerOne.playAndResolve(portal);
  g.playerOne.playAndResolve(portal);
  expect(g.state.portalOpen).toBe(false);
  stats(g, 2);
});
it("end of turn removes the bonuses while the Portal remains open", () => {
  const g = fixture();
  g.playerOne.playAndResolve(portal);
  g.playerOne.endTurn();
  expect(g.state.portalOpen).toBe(true);
  stats(g, 0);
});
it("opponent-controlled Portal activation triggers the source", () => {
  const g = fixture();
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  g.playerTwo.playAndResolve(portal);
  stats(g, 1);
});
it("Death cards outside play receive no modification", () => {
  const g = fixture();
  g.playerOne.playAndResolve(portal);
  for (const zone of ["hand", "oblivion", "resource"] as const)
    expect(g.playerOne.at(death, zone).temporaryMods).toHaveLength(0);
});
it("later entry does not receive a past Portal bonus", () => {
  const g = fixture();
  g.playerOne.playAndResolve(portal);
  const incoming = g.playerOne.at(death, "hand");
  g.playerOne.playAndResolve(incoming);
  expect(g.playerOne.atk(incoming)).toBe(1);
  expect(g.playerOne.dfn(incoming)).toBe(8);
});
it("a misleading Contender title cannot substitute for character metadata", () => {
  const fakeHero: AcContenderCard = {
    ...hero,
    id: "charging-fake-hero",
    name: "Death, False",
    characterName: "Moxie",
  };
  const g = Spec.fromFixture({
    definitions: [fakeHero, portal],
    playerOne: { contender: fakeHero, clash: [charging], hand: [portal] },
    playerTwo: { contender: fakeHero },
  });
  g.playerOne.playAndResolve(portal);
  expect(g.playerOne.atk(g.playerOne.contender())).toBe(0);
  expect(g.playerTwo.dfn(g.playerTwo.contender())).toBe(0);
});
it("attack declaration has no Challenge choice; damage offers an optional Portal activation", () => {
  const g = fixture();
  g.playerOne.attack(charging, g.playerTwo.contender());
  expect(g.state.pendingChoices).toHaveLength(0);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(37);
  expect(g.state.portalOpen).toBe(false);
  choose(g, "yes");
  expect(g.state.portalOpen).toBe(true);
  stats(g, 1);
});
it("declining Challenge leaves the Portal and stats unchanged", () => {
  const g = fixture();
  g.playerOne.attack(charging, g.playerTwo.contender());
  g.clashToDamage();
  choose(g, "no");
  expect(g.state.portalOpen).toBe(false);
  stats(g, 0);
});
it("a saved Challenge choice preserves the subsequent Portal trigger", () => {
  const g = fixture();
  g.playerOne.attack(charging, g.playerTwo.contender());
  g.clashToDamage();
  const saved = Spec.fromState(structuredClone(g.state));
  choose(saved, "yes");
  stats(saved, 1);
  stats(g, 0);
});
it("a wrong actor cannot activate the Challenge Portal choice", () => {
  const g = fixture();
  g.playerOne.attack(charging, g.playerTwo.contender());
  g.clashToDamage();
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: "yes" }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("damage to a Clash card does not offer Challenge", () => {
  const g = fixture();
  g.playerOne.attack(charging, g.playerTwo.at(fake, "clash"));
  g.clashToDamage();
  expect(g.state.pendingChoices).toHaveLength(0);
  stats(g, 0);
});
