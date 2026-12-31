import { copies } from "../../../testing/card-scenario.ts";
import { attackScenario } from "../../../testing/attack-scenario.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { overchargedDroid } from "../allies/overcharged-droid.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { stokedSlice } from "./stoked-slice.ts";
import { it, expect } from "vitest";

/** @covers 6wiHKD52Lw-a1 */
for (const branch of ["accept", "decline", "off-class"])
  it(`banishes exactly two Fire cards for a temporary allied bonus, ${branch}`, () => {
    const { game, p, q, attack, hero, foe, object, stat } = attackScenario(stokedSlice, 2, {
      matching: branch !== "off-class",
      zones: {
        field: [giantTortoise, overchargedDroid],
        graveyard: [blitzMage, blitzMage, blitzMage, giantTortoise],
      },
      opponent: { "main-deck": copies(3), field: [giantTortoise], graveyard: [blitzMage] },
    });
    const one = p.card(giantTortoise, { zone: "field" }),
      two = p.card(overchargedDroid);
    attack();
    passEffectsStack(game);
    const accepted = branch === "accept";
    if (branch !== "off-class") answerDecision(game, "resolve-optional-effect", accepted);
    if (accepted) {
      const ids = p.cards(blitzMage).map((c) => c.objectId),
        bad = p.card(giantTortoise, { zone: "graveyard" }).objectId;
      for (const choice of [[ids[0]], [ids[0], bad], [ids[0], q.card(blitzMage).objectId]])
        expect(() => answerDecision(game, "resolve-effect-choice", choice)).toThrow();
      answerDecision(game, "resolve-effect-choice", ids.slice(0, 2));
    }
    game.resolveCombatWithoutRetaliation();
    expect(p.zone("banishment")).toHaveLength(accepted ? 2 : 0);
    expect(object(foe).damage).toBe(2);
    expect([one, two, q.card(giantTortoise)].map((c) => stat(c, "power"))).toEqual(
      accepted ? [2, 3, 1] : [1, 2, 1],
    );
    expect(stat(hero, "power") ?? 0).toBe(0);
    advanceToMain(game, q.id);
    expect(stat(one, "power")).toBe(1);
  });
