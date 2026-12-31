import { expect, it } from "vite-plus/test";
import { hawk, action } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../index.ts";
import { alphaClashExpertCandidates } from "../automation/candidates.ts";
import { staged, blue, roundTrip, triggers } from "./nexus-helpers.ts";
const reflect = staged(142),
  loading = staged(134),
  portal = staged(135),
  other = staged(133),
  guard = staged(137),
  am = staged(112),
  morph = staged(114);
const play = action({
  id: "blank",
  name: "Blank",
  colors: [],
  cost: { total: 0 },
  subtype: "basic",
  effects: [],
});
const bounce = action({
  ...play,
  id: "bounce",
  name: "Bounce",
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash", "accessory"], chosen: true } },
  ],
});
const definitions = [...stagedCardData, play, bounce];
function load() {
  return Spec.fromFixture({
    definitions,
    playerOne: { hand: [loading], resource: [blue, blue], accessory: [portal, other] },
    playerTwo: { accessory: [other, portal, guard] },
  });
}
it.each([0, 1, 2])("134 declares equal groups, then returns %i per side", (count) => {
  let g = load();
  const a = g.playerOne,
    b = g.playerTwo;
  const own = [a.at(portal, "accessory"), a.at(other, "accessory")].slice(0, count);
  const theirs = [b.at(other, "accessory"), b.at(portal, "accessory")].slice(0, count);
  const [first, ...rest] = [...own, ...theirs];
  const id = a.hand(loading).instanceId;
  expect(
    alphaClashExpertCandidates(g.state, "player-one").some(
      (c) =>
        c.type === "playCard" &&
        c.cardId === id &&
        Number(!!c.targetId) + (c.targetIds?.length ?? 0) === count * 2,
    ),
  ).toBe(true);
  a.play(loading, first, undefined, rest);
  g = roundTrip(g);
  triggers(g);
  expect(g.playerOne.handCount()).toBe(count);
  expect(g.playerTwo.handCount()).toBe(count);
  expect(g.playerTwo.zone(guard)).toBe("accessory");
});
it("134 refuses odd, repeated, reversed and protected targets before payment", () => {
  const g = load();
  const a = g.playerOne,
    b = g.playerTwo;
  const own = a.at(portal, "accessory"),
    opp = b.at(portal, "accessory");
  expect(a.playFail(loading, own)).toMatch(/same number/);
  expect(a.playFail(loading, opp, undefined, [own])).toMatch(/legal/);
  expect(a.playFail(loading, own, undefined, [own, b.at(other, "accessory"), opp])).toMatch(
    /distinct/,
  );
  expect(a.playFail(loading, own, undefined, [b.at(guard, "accessory")])).toMatch(/legal/);
  expect(a.hand(loading)).toBeDefined();
});
it("134 limits the second group to the actual return count if a friendly target leaves", () => {
  const quick = action({ ...bounce, id: "quick", subtype: "quick", counterTags: ["counter-play"] });
  const g = Spec.fromFixture({
    definitions: [...definitions, quick],
    playerOne: { hand: [loading], resource: [blue, blue], accessory: [portal, other] },
    playerTwo: { hand: [quick], accessory: [other, portal] },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  const victim = a.at(other, "accessory");
  a.play(loading, a.at(portal, "accessory"), undefined, [
    victim,
    b.at(other, "accessory"),
    b.at(portal, "accessory"),
  ]);
  b.respond(quick, victim);
  triggers(g);
  expect(a.handCount()).toBe(2);
  expect(b.handCount()).toBe(1);
  expect(b.zone(other)).toBe("hand");
  expect(b.zone(portal)).toBe("accessory");
});
it.each([true, false])(
  "142 copies printed characteristics, keeps the physical object and expires on leave or end (%s)",
  (leaves) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        hand: [leaves ? bounce : play],
        clash: [{ card: morph, counters: { bounty: 3 }, ready: true }],
      },
      playerTwo: {
        hand: [reflect],
        resource: [blue, blue],
        clash: [{ card: am, ready: false, counters: { scarab: 1 } }, hawk],
      },
    });
    const source = g.playerOne.at(morph, "clash"),
      recipient = g.playerTwo.at(am, "clash"),
      id = recipient.instanceId;
    g.playerOne.play(leaves ? bounce : play, leaves ? recipient : undefined);
    expect(g.playerTwo.respondFail(reflect, recipient)).toMatch(/target/);
    expect(g.playerTwo.respondFail(reflect, source, [recipient])).toMatch(/target/);
    g.playerTwo.respond(reflect, recipient, [source]);
    triggers(g);
    if (!leaves) {
      expect(g.state.cards[id]).toMatchObject({
        definitionId: morph.id,
        ready: false,
        counters: { scarab: 1 },
        definitionBeforeCopy: am.id,
      });
      expect(effectiveKeywords(g.state, id)).toEqual(["exclusive"]);
      expect(g.playerTwo.atk(g.state.cards[id])).toBe(4);
      g = roundTrip(g);
      g.playerOne.endTurn();
      triggers(g);
    }
    expect(g.state.cards[id].definitionId).toBe(am.id);
    expect(g.state.cards[id].definitionBeforeCopy).toBeUndefined();
    expect(g.state.cards[id].zone).toBe(leaves ? "hand" : "clash");
    expect(g.playerOne.at(morph, "clash").counters.bounty).toBe(3);
  },
);
