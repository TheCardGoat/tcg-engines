import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const critical = getCard("ac-sotv-003");
const hero: AcContenderCard = {
  id: "critical-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 40,
  attack: 0,
  defense: 0,
};
const base: AcActionCard = {
  id: "critical-base",
  name: "Card",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const ambush: AcClashCard = {
  id: "critical-ambush",
  name: "Ambush",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 0,
  defense: 8,
  keywords: ["ambush"],
  counterTags: ["counter-play"],
};
const trap: AcAccessoryCard = {
  id: "critical-trap",
  name: "Trap",
  cardType: "accessory",
  subtype: "trap",
  colors: [],
  cost: { total: 0 },
  counterTags: ["counter-play"],
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
const negate: AcActionCard = {
  ...base,
  id: "critical-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
function fixture(ordinary = false, contender = hero) {
  return Spec.fromFixture({
    definitions: [hero, contender, base, ambush, trap, negate],
    playerOne: {
      contender: hero,
      clash: [critical],
      hand: [base, critical],
      resource: [base, base],
      deck: [base, base],
    },
    playerTwo: {
      contender,
      hand: [negate],
      accessory: [{ card: ordinary ? trap : ambush, faceDown: true, setOnTurn: 1 }],
      deck: [base, base, base],
    },
  });
}
function open(g: Spec, ordinary = false) {
  g.playerOne.play(base);
  g.playerTwo.respond(ordinary ? trap : ambush);
  expect(g.state.responseWindow?.kind).toBe("counter-trap");
}
function settle(g: Spec) {
  for (let n = 0; n < 20 && g.state.responseWindow && !g.state.pendingChoices.length; n++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function resolveCounter(g: Spec) {
  g.playerTwo.passRound();
}
it("has printed two black pips, stats, and an activated Counter-Trap", () => {
  expect(critical).toMatchObject({
    cost: { total: 2, pips: { black: 2 } },
    attack: 1,
    defense: 2,
    counterTags: [],
  });
  expect(critical.abilities?.some((a) => a.kind === "unparsed")).toBe(false);
});
it("explicit Counter-Trap activation loses one health before the Ambush resolves", () => {
  const g = fixture();
  open(g);
  expect(g.playerTwo.health()).toBe(40);
  g.playerOne.activate(g.playerOne.at(critical, "clash"));
  expect(g.playerTwo.health()).toBe(40);
  resolveCounter(g);
  expect(g.playerTwo.health()).toBe(39);
  expect(g.playerTwo.zone(ambush)).toBe("accessory");
  settle(g);
  expect(g.playerTwo.zone(ambush)).toBe("clash");
  expect(g.playerOne.health()).toBe(40);
});
it("passing without declaring the Counter ability loses no health", () => {
  const g = fixture();
  open(g);
  settle(g);
  expect(g.playerTwo.health()).toBe(40);
});
it("an ordinary Trap allows activation but does not cause the conditional health loss", () => {
  const g = fixture(true);
  open(g, true);
  g.playerOne.activate(g.playerOne.at(critical, "clash"));
  settle(g);
  expect(g.playerTwo.health()).toBe(40);
  expect(g.playerTwo.handCount()).toBe(2);
  expect(g.playerTwo.zone(trap)).toBe("oblivion");
});
it("the ability is not a play-from-hand response permission", () => {
  const g = fixture();
  open(g);
  const before = structuredClone(g.state);
  expect(g.playerOne.respondFail(g.playerOne.at(critical, "hand"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("normal play does not run the Counter ability", () => {
  const g = fixture();
  g.playerOne.playAndResolve(g.playerOne.at(critical, "hand"));
  expect(g.playerTwo.health()).toBe(40);
  expect(g.instances(critical).filter((c) => c.zone === "clash")).toHaveLength(2);
});
it("the matching window is required in Primary Phase", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(g.playerOne.at(critical, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a Counter-Play window cannot activate Counter-Trap", () => {
  const g = fixture();
  g.playerOne.play(base);
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(g.playerOne.at(critical, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a Counter-Attack window cannot activate Counter-Trap", () => {
  const g = fixture();
  g.playerOne.attack(critical, g.playerTwo.contender());
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(g.playerOne.at(critical, "clash"))).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("wrong controller input is rejected without mutation", () => {
  const g = fixture();
  open(g);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "activateAbility",
      playerId: "player-two",
      cardId: g.playerOne.at(critical, "clash").instanceId,
      abilityIndex: 0,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a saved counter effect retains the answered Ambush", () => {
  const g = fixture();
  open(g);
  g.playerOne.activate(g.playerOne.at(critical, "clash"));
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerTwo.health()).toBe(39);
  expect(g.playerTwo.health()).toBe(40);
  expect(saved.playerTwo.zone(ambush)).toBe("clash");
});
it("negating the Counter effect prevents health loss without cancelling the Ambush", () => {
  const g = fixture();
  open(g);
  g.playerOne.activate(g.playerOne.at(critical, "clash"));
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerTwo.health()).toBe(40);
  expect(g.playerTwo.zone(ambush)).toBe("clash");
});
it("health loss is not prevented by damage protection", () => {
  const protectedHero: AcContenderCard = {
    ...hero,
    id: "critical-protected",
    abilities: [
      {
        kind: "static",
        text: "Prevent damage",
        preventDamage: { target: { type: "self" }, damageType: "any" },
      },
    ],
  };
  const g = fixture(false, protectedHero);
  open(g);
  g.playerOne.activate(g.playerOne.at(critical, "clash"));
  settle(g);
  expect(g.playerTwo.health()).toBe(39);
});
