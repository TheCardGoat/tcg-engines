import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const bait = getCard("ac-ac5-037");
const green: AcActionCard = {
  id: "bait-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "bait-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["green"],
  health: 30,
  attack: 0,
  defense: 0,
};
const attacker: AcClashCard = {
  id: "bait-attacker",
  name: "Attacker",
  cardType: "clash",
  colors: ["green"],
  cost: { total: 0 },
  attack: 5,
  defense: 10,
};
const original: AcClashCard = {
  ...attacker,
  id: "bait-original",
  name: "Original",
  attack: 1,
  defense: 3,
};
const replacement: AcClashCard = {
  ...attacker,
  id: "bait-replacement",
  name: "Replacement",
  attack: 2,
  defense: 7,
};
const one: AcClashCard = { ...replacement, id: "bait-one", name: "One" };
const two: AcClashCard = { ...replacement, id: "bait-two", name: "Two" };
const other: AcClashCard = { ...replacement, id: "bait-other", name: "Other" };
const bounce: AcActionCard = {
  ...green,
  id: "bait-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = { ...bounce, id: "bait-negate", effects: [{ type: "negate" }] };
const redirect: AcActionCard = {
  ...bounce,
  id: "bait-redirect",
  effects: [
    {
      type: "replaceDefenders",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
function fixture(
  main = replacement,
  caster = hero,
  resources = 1,
  source = attacker,
  emptyDeck = false,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      green,
      hero,
      caster,
      source,
      original,
      main,
      one,
      two,
      other,
      bounce,
      negate,
      redirect,
    ],
    playerOne: {
      contender: hero,
      clash: [source, other],
      hand: [bait, bounce, negate, redirect],
      resource: [green],
      deck: [green, green],
    },
    playerTwo: {
      contender: caster,
      clash: [{ card: original, ready: false }, main, one, two],
      hand: [bait],
      resource: Array.from({ length: resources }, () => green),
      deck: emptyDeck ? [] : [green, green],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function prepare(g: Spec, obstruct = false, contender = false) {
  g.playerOne.attack(
    g.playerOne.at(attacker, "clash"),
    contender ? g.playerTwo.contender() : g.playerTwo.at(original, "clash"),
  );
  g.playerTwo.passRound();
  if (obstruct) g.playerTwo.obstruct([g.playerTwo.at(one, "clash"), g.playerTwo.at(two, "clash")]);
  else g.playerTwo.passRound();
  g.playerOne.passRound();
  expect(g.state.clash?.step).toBe("defenderBuff");
}
function play(g: Spec, ref = g.playerTwo.at(replacement, "clash")) {
  g.playerTwo.play(bait, ref);
  settle(g);
}

it("costs one green resource as printed", () => {
  if (bait.cardType !== "action") throw new Error("Baiting must be an Action");
  expect(bait.cost).toEqual({ total: 1, pips: { green: 1 } });
});
it.each([false, true])(
  "replaces an unobstructed target (Contender=%s) without engaging the new defender",
  (contender) => {
    const g = fixture();
    prepare(g, false, contender);
    const target = g.playerTwo.at(replacement, "clash");
    play(g);
    expect(g.state.clash?.targetId).toBe(target.instanceId);
    expect(g.state.clash?.obstructors).toEqual([]);
    expect(target.ready).toBe(true);
    expect(g.playerTwo.dfn(target)).toBe(9);
    expect(g.state.deckOrder["player-two"]).toHaveLength(1);
    expect(g.playerTwo.at(bait, "oblivion")).toBeDefined();
    expect(g.state.moveLog.some((e) => e.type === "clash.replaceDefenders")).toBe(true);
    g.clashToDamage();
    settle(g);
    expect(g.playerTwo.at(replacement, "clash")).toBeDefined();
    expect(g.playerTwo.at(original, "clash")).toBeDefined();
    expect(g.playerTwo.health()).toBe(30);
    expect(g.playerTwo.dfn(g.playerTwo.at(replacement, "clash"))).toBe(7);
  },
);
it("replaces all obstructors without another Obstruct declaration", () => {
  const g = fixture();
  prepare(g, true);
  const before = g.state.moveLog.filter((e) => e.type === "clash.obstruct").length;
  play(g);
  expect(g.state.clash?.obstructors).toEqual([]);
  expect(g.state.clash?.targetId).toBe(g.playerTwo.at(replacement, "clash").instanceId);
  expect(g.playerTwo.at(one, "clash").ready).toBe(false);
  expect(g.playerTwo.at(two, "clash").ready).toBe(false);
  expect(g.state.moveLog.filter((e) => e.type === "clash.obstruct")).toHaveLength(before);
  g.clashToDamage();
  settle(g);
  expect(g.playerTwo.at(one, "clash")).toBeDefined();
  expect(g.playerTwo.at(two, "clash")).toBeDefined();
  expect(g.playerTwo.at(original, "clash")).toBeDefined();
});
it("the original target is eligible when obstructors are the defenders", () => {
  const g = fixture();
  prepare(g, true);
  play(g, g.playerTwo.at(original, "clash"));
  expect(g.state.clash?.targetId).toBe(g.playerTwo.at(original, "clash").instanceId);
  expect(g.state.clash?.obstructors).toEqual([]);
  expect(g.playerTwo.dfn(g.playerTwo.at(original, "clash"))).toBe(5);
});
it.each(["original", "obstructor", "enemy", "contender", "color", "payment"])(
  "invalid %s rejects before mutation",
  (reason) => {
    const caster = reason === "color" ? { ...hero, colors: ["black"] as const } : hero;
    const g = fixture(replacement, caster, reason === "payment" ? 0 : 1);
    prepare(g, reason === "obstructor");
    const target =
      reason === "original"
        ? g.playerTwo.at(original, "clash")
        : reason === "obstructor"
          ? g.playerTwo.at(one, "clash")
          : reason === "enemy"
            ? g.playerOne.at(other, "clash")
            : reason === "contender"
              ? g.playerTwo.contender()
              : g.playerTwo.at(replacement, "clash");
    const before = structuredClone(g.state);
    expect(g.playerTwo.playFail(bait, target)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("the attacking card receives +0/+2 and a draw without becoming the defender", () => {
  const g = fixture();
  g.playerOne.attack(g.playerOne.at(attacker, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  const previous = g.state.clash?.targetId;
  g.playerOne.play(bait, g.playerOne.at(attacker, "clash"));
  settle(g);
  expect(g.state.clash?.targetId).toBe(previous);
  expect(g.playerOne.dfn(g.playerOne.at(attacker, "clash"))).toBe(12);
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
});
it("an offensive non-attacker also cannot replace the defending side", () => {
  const g = fixture();
  g.playerOne.attack(g.playerOne.at(attacker, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.play(bait, g.playerOne.at(other, "clash"));
  settle(g);
  expect(g.state.clash?.targetId).toBe(g.playerTwo.contender().instanceId);
  expect(g.playerOne.dfn(g.playerOne.at(other, "clash"))).toBe(9);
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
});
it("a ready grounded card can become defender against Flight", () => {
  const flying: AcClashCard = { ...attacker, keywords: ["flight"] };
  const g = fixture(replacement, hero, 1, flying);
  prepare(g);
  play(g);
  expect(g.state.clash?.targetId).toBe(g.playerTwo.at(replacement, "clash").instanceId);
});
it("cannot-be-attacked effects prevent replacement but keep the bonus and draw", () => {
  const protectedCard: AcClashCard = {
    ...replacement,
    abilities: [
      {
        kind: "static",
        text: "Can't be attacked",
        attackGuard: { target: { type: "self" }, restrictAffiliations: [] },
      },
    ],
  };
  const g = fixture(protectedCard);
  prepare(g);
  play(g);
  expect(g.state.clash?.targetId).toBe(g.playerTwo.at(original, "clash").instanceId);
  expect(g.playerTwo.dfn(g.playerTwo.at(replacement, "clash"))).toBe(9);
  expect(g.state.deckOrder["player-two"]).toHaveLength(1);
});
it("a removed target prevents the whole compound instruction", () => {
  const g = fixture();
  prepare(g);
  g.playerTwo.play(bait, g.playerTwo.at(replacement, "clash"));
  g.playerOne.respond(bounce, g.playerTwo.at(replacement, "clash"));
  settle(g);
  expect(g.playerTwo.at(replacement, "hand")).toBeDefined();
  expect(g.state.deckOrder["player-two"]).toHaveLength(2);
  expect(g.state.clash?.targetId).toBe(g.playerTwo.at(original, "clash").instanceId);
});
it("a target already made defender by a response is invalid on resolution", () => {
  const g = fixture();
  prepare(g);
  g.playerTwo.play(bait, g.playerTwo.at(replacement, "clash"));
  g.playerOne.respond(redirect, g.playerTwo.at(replacement, "clash"));
  settle(g);
  expect(g.playerTwo.dfn(g.playerTwo.at(replacement, "clash"))).toBe(7);
  expect(g.state.deckOrder["player-two"]).toHaveLength(2);
});
it("negation prevents replacement, stats, and draw", () => {
  const g = fixture();
  prepare(g);
  g.playerTwo.play(bait, g.playerTwo.at(replacement, "clash"));
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.dfn(g.playerTwo.at(replacement, "clash"))).toBe(7);
  expect(g.state.deckOrder["player-two"]).toHaveLength(2);
  expect(g.state.clash?.targetId).toBe(g.playerTwo.at(original, "clash").instanceId);
});
it("saved Standby retains the declared replacement", () => {
  const g = fixture();
  prepare(g, true);
  g.playerTwo.play(bait, g.playerTwo.at(replacement, "clash"));
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.state.clash?.targetId).toBe(saved.playerTwo.at(replacement, "clash").instanceId);
  expect(saved.state.clash?.obstructors).toEqual([]);
});
it("the mandatory draw loses with an empty deck after replacement", () => {
  const g = fixture(replacement, hero, 1, attacker, true);
  prepare(g);
  play(g);
  expect(g.state.phase).toMatchObject({ name: "complete", winner: "player-one", reason: "decked" });
});
