import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { stormSlime } from "../../P24/allies/storm-slime.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { lorraineArclightSaber } from "./lorraine-arclight-saber.ts";

/** @covers x9sSpjpP3G-a1 */
describe("Lorraine, Arclight Saber — Lineage restriction", () => {
  proveChampionLineage({
    card: lorraineArclightSaber,
    lineageName: "Lorraine",
    level: 3,
    memoryCost: 3,
  });
});

/** @covers x9sSpjpP3G-a2 */
for (const amount of [0, 1, 6, 7])
  it(`puts level plus the chosen number of Arcane cards on Lorraine, chosen=${amount}`, () => {
    const { game, p, q, object } = cardScenario(lorraineArclightSaber, {
      name: "Lorraine",
      lineage: [lineageTestChampion("Lorraine", 1), lineageTestChampion("Lorraine", 2)],
      phase: "materialize",
      zones: {
        "material-deck": [lorraineArclightSaber],
        memory: copies(3),
        banishment: [giantTortoise, ...copies(8, stormSlime)],
      },
      opponent: { banishment: [stormSlime] },
    });
    const hero = p.zone("field")[0]!,
      cards = p.cards(stormSlime).map((c) => c.objectId);
    p.materialize(lorraineArclightSaber);
    passEffectsStack(game);
    expect(object(hero).counters.static).toBe(3);
    for (const invalid of [
      cards,
      [cards[0], cards[0]],
      [p.card(giantTortoise).objectId],
      [q.card(stormSlime).objectId],
    ])
      expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
    answerDecision(game, "resolve-effect-choice", cards.slice(0, amount));
    passEffectsStack(game);
    expect(object(hero).counters.static).toBe(3 + amount);
    expect(p.cards(stormSlime, { zone: "banishment" })).toHaveLength(8);
  });
