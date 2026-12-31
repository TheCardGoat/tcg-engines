import { expect, it } from "vitest";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "./testing/card-scenario.ts";
import { passEffectsStack, advanceToMain } from "./testing/decisions.ts";
import {
  aerodrift,
  emboldenedCadet,
  cloverTreehouse,
  clubHouse,
  oasisTradingPost,
  threeOfClubs,
  trefoliateAnointment,
  woodlandSquirrels,
} from "./testing/review-set.ts";

for (const branch of ["matching", "other", "champion"]) {
  it(`Aerodrift buffs an unbuffed ally only once and enables both Cadet keywords, ${branch}`, () => {
    const { p, game, object, pay } = cardScenario(aerodrift, {
      matching: branch !== "other",
      reserve: 5,
      zones: { field: [emboldenedCadet], hand: [aerodrift, aerodrift] },
    });
    const cadet = p.card(emboldenedCadet);
    const target = branch === "champion" ? p.zone("field")[0]! : cadet;
    const keys = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(cadet)).map((k) => k.name);
    expect(keys()).not.toContain("taunt");
    expect(keys()).not.toContain("vigor");
    for (const hand of p.cards(aerodrift)) {
      p.execute({
        move: "activate-card",
        cardId: hand.objectId,
        reservePayment: pay(2),
        targets: { "target-1": [target.objectId] },
      });
      passEffectsStack(game);
      expect(object(target).states.has("distant")).toBe(true);
      expect(object(target).counters.buff ?? 0).toBe(Number(branch === "matching"));
      for (const keyword of ["taunt", "vigor"] as const)
        expect(keys().includes(keyword)).toBe(branch === "matching");
    }
  });
}
it("Clover Treehouse draws to memory and protects only your own Suited allies", () => {
  const { p, q, game, object, activateFor } = cardScenario(cloverTreehouse, {
    reserve: 5,
    zones: {
      field: [threeOfClubs, emboldenedCadet],
      hand: [cloverTreehouse],
      "main-deck": copies(5),
    },
    opponent: { field: [threeOfClubs] },
  });
  activateFor(cloverTreehouse, 4);
  passEffectsStack(game);
  expect(p.zone("memory")).toHaveLength(5);
  expect(p.zone("main-deck")).toHaveLength(4);
  const hidden = [
    p.card(threeOfClubs),
    q.card(threeOfClubs),
    p.card(emboldenedCadet),
    p.card(cloverTreehouse),
  ].map((ref) =>
    grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
      (k) => k.name === "stealth",
    ),
  );
  expect(hidden).toEqual([true, false, false, false]);
});

for (const mode of ["mode-1", "mode-2"]) {
  it(`Trefoliate Anointment restricts the target for each mode and Club House spends durability on a buff, ${mode}`, () => {
    const { p, q, game, object, stat, activateFor, pay } = cardScenario(clubHouse, {
      reserve: 7,
      zones: {
        hand: [clubHouse, trefoliateAnointment],
        field: [threeOfClubs, emboldenedCadet],
        "main-deck": copies(8),
      },
      opponent: { field: [oasisTradingPost], "main-deck": copies(8) },
    });
    const ally = p.card(threeOfClubs),
      other = p.card(emboldenedCadet),
      domain = p.card(clubHouse);
    activateFor(clubHouse, 4);
    passEffectsStack(game);
    expect(object(domain).counters.durability).toBe(6);
    const use = (ref: typeof ally) =>
      p.activateAbility(clubHouse, `${clubHouse.canonicalId}-a2`, {
        targets: { "target-1": [ref.objectId] },
      });
    expect(() => use(other)).toThrow();
    use(ally);
    passEffectsStack(game);
    expect(object(domain).counters.durability).toBe(4);
    expect(object(domain).states.has("rested")).toBe(true);
    expect(object(ally).counters.buff).toBe(1);
    const choose = (ref: typeof ally) => ({
      modeIds: [mode],
      targets: { "target-1": [ref.objectId] },
    });
    for (const invalid of [other, q.card(oasisTradingPost), mode === "mode-1" ? domain : ally]) {
      expect(() =>
        p.activate(trefoliateAnointment, { ...choose(invalid), reservePayment: pay(2) }),
      ).toThrow();
    }
    const life = stat(ally, "life");
    if (life === undefined) throw new Error("Three of Clubs must have life");
    activateFor(trefoliateAnointment, 2, choose(mode === "mode-1" ? ally : domain));
    passEffectsStack(game);
    expect(stat(ally, "life")).toBe(life + Number(mode === "mode-1"));
    expect(object(ally).states.has("distant")).toBe(mode === "mode-1");
    expect(object(domain).counters.durability).toBe(mode === "mode-1" ? 4 : 7);
    advanceToMain(game, q.id);
    expect(object(ally).states.has("distant")).toBe(false);
    expect(stat(ally, "life")).toBe(life);
  });
}
