import { it, expect } from "vite-plus/test";
import { getCard, clashCard, accessory } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords, abilitiesForActivation } from "../state.ts";
import {
  gallery,
  staged,
  red,
  green,
  blue,
  white,
  triggers,
  roundTrip,
  spent,
} from "./nexus-helpers.ts";
const forces = gallery("ac7-113"),
  guard = gallery("ac7-114"),
  fury = gallery("ac7-115"),
  effort = gallery("ac7-206");
const harmonisworn = staged(45);
const dummy = clashCard({
  id: "d",
  name: "Droid",
  colors: [],
  cost: { total: 0 },
  planet: "Synthoria",
  affiliation: "rogue",
  attack: 1,
  defense: 4,
});
const other = clashCard({
  ...dummy,
  id: "s",
  name: "Scout",
  planet: "Earth",
  affiliation: "rogue",
});
const weapon = accessory({
  id: "sword",
  name: "Sword",
  colors: [],
  cost: { total: 0 },
  subtype: "weapon",
  attachCost: { red: 1 },
  abilities: [],
});
const definitions = [...stagedCardData, dummy, other, weapon];
it.each(["now", "expire", "wrong pip"])(
  "AC7-113 discounts only the next Harmonisworn and removes a green pip (%s)",
  (mode) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: {
        hand: [forces, other, harmonisworn, harmonisworn],
        resource: [blue, blue, mode === "wrong pip" ? blue : green],
      },
    });
    const a = g.playerOne;
    a.play(forces);
    triggers(g);
    a.play(other);
    triggers(g);
    if (mode === "expire") {
      g.playerTwo.turn();
      a.turn();
    }
    if (mode !== "now") {
      expect(a.playFail(harmonisworn)).toBeTruthy();
      return;
    }
    a.play(harmonisworn);
    triggers(g);
    expect(a.at(harmonisworn, "clash")).toBeTruthy();
    expect(spent(g)).toHaveLength(3);
    expect(a.playFail(harmonisworn)).toBeTruthy();
  },
);
it.each(["same", "opposite"])(
  "AC7-114 grants another Synthoria Clash a paid Counter on either side (%s)",
  (seat) => {
    const attacking = { clash: seat === "opposite" ? [other, guard] : [other] };
    const defending = {
      clash:
        seat === "same"
          ? [guard, { card: dummy, ready: false }, other]
          : [{ card: dummy, ready: false }, other],
      resource: [red],
    };
    const g = Spec.fromFixture({ definitions, playerOne: attacking, playerTwo: defending });
    const a = g.playerOne,
      b = g.playerTwo;
    for (const instance of [(seat === "same" ? b : a).at(guard, "clash"), b.at(other, "clash")])
      expect(
        abilitiesForActivation(g.state, instance.instanceId).some((e) => e.kind === "activated"),
      ).toBe(false);
    expect(b.activateFail(dummy, 0)).toBeTruthy();
    a.attack(other, b.contender());
    b.activate(dummy, 0);
    triggers(g);
    expect(b.ready(dummy)).toBe(true);
    expect(b.ready(red)).toBe(false);
  },
);
it("AC7-115 Merge 5 requires five different friendly Synthoria cards", () => {
  const payment = [forces, guard, staged(45), staged(46), dummy];
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [...payment, other], hand: [fury] },
    playerTwo: { clash: [dummy] },
  });
  const a = g.playerOne;
  const ids = payment.map((q) => a.at(q, "clash").instanceId);
  for (const replacement of [
    undefined,
    ids[0],
    a.at(other, "clash").instanceId,
    g.playerTwo.at(dummy, "clash").instanceId,
  ]) {
    const alternateCostCardIds = replacement ? [...ids.slice(0, 4), replacement] : ids.slice(0, 4);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: a.hand(fury).instanceId,
        alternateCostCardIds,
      }),
    ).toBeTruthy();
  }
  a.play(fury, undefined, undefined, undefined, payment);
  triggers(g);
  expect(a.zone(fury)).toBe("clash");
  for (const card of payment) expect(a.zone(card)).toBe("oblivion");
});
it("AC7-115 grants a stat bonus to others on both sides and Breakthrough only with a Weapon", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [fury, dummy, other], accessory: [weapon], resource: [red] },
    playerTwo: { clash: [dummy] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  expect(a.dfn(fury)).toBe(6);
  expect(a.atk(fury)).toBe(4);
  expect(a.dfn(dummy)).toBe(5);
  expect(a.dfn(other)).toBe(4);
  expect(b.atk(dummy)).toBe(2);
  const keywords = () => effectiveKeywords(g.state, a.at(dummy, "clash").instanceId);
  expect(keywords()).not.toContain("breakthrough");
  a.attach(weapon, a.at(dummy, "clash"));
  triggers(g);
  expect(keywords()).toContain("breakthrough");
  expect(effectiveKeywords(g.state, b.at(dummy, "clash").instanceId)).not.toContain("breakthrough");
});
it.each([14, 15, 16])(
  "AC7-206 exhausts at attack and assigns defense at the bottom printed threshold (health %i)",
  (health) => {
    const contender = getCard("ac-ac4-001");
    let g = Spec.fromFixture({
      definitions,
      playerOne: { contender, health, hand: [effort], resource: [white], clash: [dummy] },
    });
    g.playerOne.play(effort, dummy);
    triggers(g);
    g = roundTrip(g);
    const a = g.playerOne,
      b = g.playerTwo;
    const before = b.health(),
      active = health <= 15;
    expect(a.dfn(dummy)).toBe(active ? 6 : 4);
    expect(a.atk(dummy)).toBe(1);
    expect(
      effectiveKeywords(g.state, a.at(dummy, "clash").instanceId).includes("breakthrough"),
    ).toBe(active);
    expect(a.at(dummy, "clash").exhausted).toBeFalsy();
    a.attack(dummy, b.contender());
    triggers(g);
    expect(a.at(dummy, "clash").exhausted).toBe(true);
    g.clashToDamage();
    triggers(g);
    expect(b.health()).toBe(before - (active ? 5 : 3));
  },
);
