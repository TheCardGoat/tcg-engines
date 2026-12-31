import { expect, it } from "vite-plus/test";
import { hawk, action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { staged, red, roundTrip, triggers, spent } from "./nexus-helpers.ts";
import { alphaClashExpertCandidates } from "../automation/candidates.ts";
const smack = staged(176),
  city = staged(146);
const cover = clashCard({
  id: "cover",
  name: "Cover",
  cost: { total: 1 },
  colors: [],
  affiliation: "alpha",
  attack: 2,
  defense: 6,
  abilities: [
    {
      kind: "static",
      text: "Prevent damage",
      preventDamage: { target: { type: "self" }, damageType: "non-clash" },
    },
  ],
});
const minor = clashCard({
  id: "minor",
  name: "Minor",
  cost: { total: 1 },
  colors: [],
  affiliation: "alpha",
  attack: 1,
  defense: 2,
});
const miss = clashCard({ ...minor, affiliation: "alpha", id: "miss", name: "Miss" });
const target = { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true } as const;
const strike = action({
  id: "strike",
  name: "Strike",
  cost: { total: 0 },
  colors: [],
  subtype: "basic",
  effects: [{ type: "dealDamage", amount: 2, damageType: "non-clash", target }],
});
const kill = action({
  id: "kill",
  name: "Kill",
  cost: { total: 0 },
  colors: [],
  subtype: "basic",
  effects: [{ type: "defeat", target }],
});
function fixture(conquer = false) {
  return Spec.fromFixture({
    definitions: [...stagedCardData, cover, minor, miss, strike, kill],
    playerOne: {
      hand: [smack, kill, strike, strike],
      resource: [red, red],
      clash: [hawk],
      clashground: conquer ? [city] : [],
    },
    playerTwo: { clash: [cover, { card: minor, ready: false }, miss, hawk] },
  });
}
function proposal(g: Spec, modeIndices: number[], ...targets: string[]) {
  return {
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.hand(smack).instanceId,
    modeIndices,
    targetId: targets[0],
    targetIds: targets.slice(1),
  } as const;
}
it.each([
  [0, 1],
  [1, 0],
])("176 the two targets stay in printed order when %i is announced first", (a, b) => {
  let g = fixture(true);
  const first = g.playerTwo.at(minor, "clash").instanceId,
    second = g.playerTwo.at(cover, "clash").instanceId;
  expect(g.fail(proposal(g, [0], first))).toMatch(/modes/);
  expect(g.fail(proposal(g, [a, b], first))).toMatch(/target/);
  expect(g.fail(proposal(g, [a, b], second, first))).toMatch(/target/);
  expect(spent(g)).toHaveLength(0);
  expect(
    alphaClashExpertCandidates(g.state, "player-one").some(
      (c) =>
        c.type === "playCard" &&
        c.cardId === g.playerOne.hand(smack).instanceId &&
        c.modeIndices?.join() === "0,1" &&
        c.targetId === first &&
        c.targetIds?.[0] === second,
    ),
  ).toBe(true);
  g.run(proposal(g, [a, b], first, second));
  g = roundTrip(g);
  triggers(g);
  expect(g.state.deckOrder["player-two"].at(-1)).toBe(first);
  expect(g.playerTwo.dfn(cover)).toBe(4);
  expect(spent(g)).toHaveLength(2);
});
it("176 the damage loses its target if the earlier mode removed it", () => {
  const g = fixture(true);
  const first = g.playerTwo.at(minor, "clash").instanceId;
  g.run(proposal(g, [0, 1], first, first));
  triggers(g);
  expect(g.state.deckOrder["player-two"].at(-1)).toBe(first);
  expect(g.state.cards[first].phaseDamage).toBe(0);
  expect(g.playerTwo.dfn(cover)).toBe(6);
});
it.each([true, false])(
  "176 damage ignores prevention, remains through the next clash, crosses turns=%s",
  (later) => {
    let g = fixture();
    const victim = g.playerTwo.at(cover, "clash").instanceId;
    expect(g.fail(proposal(g, [1, 2], victim))).toMatch(/mode/);
    g.run(proposal(g, [1], victim));
    triggers(g);
    expect(g.playerTwo.dfn(cover)).toBe(4);
    if (later) {
      g.playerOne.endTurn();
      triggers(g);
      g.playerTwo.pass();
    }
    g = roundTrip(g);
    const attacker = later ? g.playerTwo : g.playerOne;
    attacker.attack(hawk, (later ? g.playerOne : g.playerTwo).contender());
    expect(g.state.cards[victim].phaseDamage).toBe(2);
    g.clashToDamage();
    triggers(g);
    expect(g.playerTwo.dfn(cover)).toBe(6);
  },
);
it("176 the watcher ignores a non-damage defeat, prevention and subsequent defeats", () => {
  let g = fixture();
  g.run(proposal(g, [2]));
  triggers(g);
  g.playerOne.play(kill, g.playerTwo.at(hawk, "clash"));
  triggers(g);
  expect(g.playerOne.handCount()).toBe(2);
  g = roundTrip(g);
  const p = g.playerOne;
  p.play(p.instances(strike).find((c) => c.zone === "hand")!, minor);
  triggers(g);
  expect(p.handCount()).toBe(2);
  expect(g.playerTwo.zone(minor)).toBe("oblivion");
  p.play(p.at(strike, "hand"), miss);
  triggers(g);
  expect(p.handCount()).toBe(1);
  expect(g.playerTwo.zone(miss)).toBe("oblivion");
});
it("176 a lethal second mode precedes the watcher and the watcher expires this turn", () => {
  const g = fixture(true);
  g.run(proposal(g, [2, 1], g.playerTwo.at(minor, "clash").instanceId));
  triggers(g);
  expect(g.playerTwo.zone(minor)).toBe("oblivion");
  expect(g.playerOne.handCount()).toBe(3);
  g.playerOne.play(g.playerOne.instances(strike).find((c) => c.zone === "hand")!, cover);
  triggers(g);
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerTwo.dfn(cover)).toBe(6);
  expect(g.state.nextNonClashDefeat).toHaveLength(1);
  g.playerOne.endTurn();
  triggers(g);
  g.playerTwo.pass();
  expect(g.state.nextNonClashDefeat).toBeUndefined();
});
