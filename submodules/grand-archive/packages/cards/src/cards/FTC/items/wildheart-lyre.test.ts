import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { lavasoulTiger } from "../../AMB/allies/lavasoul-tiger.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { songOfNurturing } from "../../DOA/actions/song-of-nurturing.ts";
import { overchargedDroid } from "../../PRD/allies/overcharged-droid.ts";
import { anthemOfVitality } from "../actions/anthem-of-vitality.ts";
import { wildheartLyre } from "./wildheart-lyre.ts";
import { it, expect } from "vitest";

/** @covers 50pcescfpw-a2 */
for (const branch of ["Harmony", "Melody", "no class", "unrelated", "paid by hand"])
  it(`buffs exactly one friendly Animal or Beast when this Lyre pays for a song, ${branch}`, () => {
    const card =
      branch === "Harmony"
        ? anthemOfVitality
        : branch === "unrelated"
          ? overchargedDroid
          : songOfNurturing;
    const { game, p, q, object, pay } = cardScenario(wildheartLyre, {
      matching: branch !== "no class",
      reserve: 4,
      zones: { field: [wildheartLyre, giantTortoise, lavasoulTiger, blitzMage], hand: [card] },
      opponent: { field: [giantTortoise] },
    });
    const source = p.card(wildheartLyre),
      animal = p.card(giantTortoise),
      beast = p.card(lavasoulTiger),
      other = p.card(blitzMage),
      enemy = q.card(giantTortoise);
    const spend = branch !== "paid by hand";
    p.activate(card, {
      reservePayment: spend
        ? [
            { kind: "reservable", objectId: source.objectId },
            ...pay(branch === "unrelated" ? 2 : 1),
          ]
        : pay(2),
      ...(branch === "Harmony" ? { targets: { "target-1": [animal.objectId] } } : {}),
    });
    expect(object(source).states.has("rested")).toBe(spend);
    passEffectsStack(game);
    const chosen = branch === "Harmony" ? beast : branch === "Melody" ? animal : undefined;
    if (chosen) {
      for (const ids of [[enemy.objectId], [other.objectId], [animal.objectId, beast.objectId]])
        expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
      answerDecision(game, "resolve-effect-choice", [chosen.objectId]);
      passEffectsStack(game);
    }
    expect(currentDecision(game)).toBeUndefined();
    for (const target of [animal, beast, other, enemy])
      expect(object(target).counters.buff ?? 0).toBe(chosen === target ? 1 : 0);
  });

it("does not grant a buff when an effect rests the Lyre", () => {
  const rest = entryConditionResponse("rest-lyre", {
    kind: "rest",
    subject: {
      kind: "each",
      collection: { zones: ["field"], filter: { kind: "type", oneOf: ["ITEM"] } },
    },
  });
  const { p, game, object } = cardScenario(wildheartLyre, {
    zones: { field: [wildheartLyre, giantTortoise], hand: [rest] },
  });
  p.activate(rest);
  passEffectsStack(game);
  expect(object(p.card(wildheartLyre)).states.has("rested")).toBe(true);
  expect(currentDecision(game)).toBeUndefined();
  expect(object(p.card(giantTortoise)).counters.buff ?? 0).toBe(0);
});
