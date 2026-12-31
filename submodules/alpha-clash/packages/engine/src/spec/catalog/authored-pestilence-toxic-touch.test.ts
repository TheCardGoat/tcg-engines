import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const pestilence = getCard("ac-sotv-013");
const hero: AcContenderCard = {
  id: "toxic-touch-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 40,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "toxic-touch-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 0,
  defense: 8,
};
const green: AcActionCard = {
  id: "toxic-touch-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...green, id: "toxic-touch-red", colors: ["red"] };
const burn: AcActionCard = {
  ...green,
  id: "toxic-touch-burn",
  name: "Burn",
  effects: [
    {
      type: "dealDamage",
      target: { type: "contender", controller: "opponent" },
      amount: 1,
      damageType: "non-clash",
    },
  ],
};
function fixture(opponent: AcContenderCard = hero, obstructReady = false) {
  return Spec.fromFixture({
    definitions: [hero, opponent, body, green, red, burn],
    playerOne: { contender: hero, clash: [pestilence], hand: [burn], deck: [green, green] },
    playerTwo: {
      contender: opponent,
      clash: [{ card: body, ready: obstructReady }],
      deck: [green, green],
    },
  });
}
function counters(g: Spec) {
  return g.playerOne.at(pestilence, "clash").counters.toxic ?? 0;
}
it("has the complete printed ability, green pip, and base stats", () => {
  expect(pestilence).toMatchObject({
    cost: { total: 2, pips: { green: 1 } },
    attack: 1,
    defense: 3,
  });
  expect(pestilence.abilities?.some((a) => a.kind === "unparsed")).toBe(false);
});
it("attack declaration and pre-damage windows do not add a counter", () => {
  const g = fixture();
  g.playerOne.attack(pestilence, g.playerTwo.contender());
  expect(counters(g)).toBe(0);
  g.playerTwo.passRound();
  expect(counters(g)).toBe(0);
  g.playerTwo.passRound();
  expect(counters(g)).toBe(0);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(39);
  expect(counters(g)).toBe(1);
});
it("dealing clash damage to a Clash card does not trigger Challenge", () => {
  const g = fixture();
  g.playerOne.attack(pestilence, g.playerTwo.at(body, "clash"));
  g.clashToDamage();
  expect(counters(g)).toBe(0);
  expect(g.playerTwo.health()).toBe(40);
});
it("an obstructed attack without Contender damage adds no counter", () => {
  const g = fixture(hero, true);
  g.playerOne.attack(pestilence, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.obstruct([body]);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(40);
  expect(counters(g)).toBe(0);
});
it("fully prevented Contender clash damage adds no counter", () => {
  const protectedHero: AcContenderCard = {
    ...hero,
    id: "toxic-touch-protected",
    abilities: [
      {
        kind: "static",
        text: "Prevent clash damage to this Contender.",
        preventDamage: { target: { type: "self" }, damageType: "clash" },
      },
    ],
  };
  const g = fixture(protectedHero);
  g.playerOne.attack(pestilence, g.playerTwo.contender());
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(40);
  expect(counters(g)).toBe(0);
});
it("Contender defense that absorbs all attack adds no counter", () => {
  const g = fixture({ ...hero, id: "toxic-touch-defended", defense: 1 });
  g.playerOne.attack(pestilence, g.playerTwo.contender());
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(40);
  expect(counters(g)).toBe(0);
});
it("non-clash Contender damage does not trigger this card", () => {
  const g = fixture();
  g.playerOne.playAndResolve(burn);
  expect(g.playerTwo.health()).toBe(39);
  expect(counters(g)).toBe(0);
});
it("a saved declared attack adds the counter only when damage resolves", () => {
  const g = fixture();
  g.playerOne.attack(pestilence, g.playerTwo.contender());
  const saved = Spec.fromState(structuredClone(g.state));
  expect(counters(saved)).toBe(0);
  saved.clashToDamage();
  expect(counters(saved)).toBe(1);
  expect(counters(g)).toBe(0);
});
it("only the attacking copy gets the Toxic Counter", () => {
  const g = Spec.fromFixture({
    definitions: [hero, green],
    playerOne: { contender: hero, clash: [pestilence, pestilence], deck: [green, green] },
    playerTwo: { contender: hero },
  });
  const [attacker, other] = g.instances(pestilence);
  g.playerOne.attack(attacker, g.playerTwo.contender());
  g.clashToDamage();
  expect(g.state.cards[attacker.instanceId].counters.toxic).toBe(1);
  expect(g.state.cards[other.instanceId].counters.toxic ?? 0).toBe(0);
});
it.each([true, false])("normal play requires a green resource: available=%s", (hasGreen) => {
  const g = Spec.fromFixture({
    definitions: [hero, green, red],
    playerOne: { contender: hero, hand: [pestilence], resource: [hasGreen ? green : red, red] },
    playerTwo: { contender: hero },
  });
  if (hasGreen) {
    g.playerOne.playAndResolve(pestilence);
    expect(g.playerOne.zone(pestilence)).toBe("clash");
  } else {
    const before = structuredClone(g.state);
    expect(g.playerOne.playFail(pestilence)).toBeTruthy();
    expect(g.state).toEqual(before);
  }
});
