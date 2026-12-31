import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { ravenousPyre } from "./ravenous-pyre.ts";
import { proveLevelUpDamage } from "../../../testing/level-up-damage.ts";

/** @covers pjdsfqbgit-a2 */
describe("Ravenous Pyre — level-up damage", () =>
  proveLevelUpDamage(ravenousPyre, false, "pjdsfqbgit-a2"));

/** @covers pjdsfqbgit-a1 */
for (const branch of ["drawn", "held", "off-class"])
  it(`draws before choosing which card to discard, ${branch}`, () => {
    const { game, p, q, activateFor, object } = cardScenario(ravenousPyre, {
      matching: branch !== "off-class",
      reserve: 3,
      zones: { hand: [ravenousPyre, giantTortoise], "main-deck": [blitzMage] },
      opponent: { hand: [giantTortoise] },
    });
    const held = p.card(giantTortoise),
      top = p.zone("main-deck")[0]!;
    activateFor(ravenousPyre, 2);
    passEffectsStack(game);
    if (branch !== "off-class") {
      expect(object(top).zone).toBe("hand");
      for (const invalid of [
        [],
        [q.card(giantTortoise).objectId],
        [top.objectId, held.objectId],
        [p.zone("memory")[0]!.objectId],
      ])
        expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
      answerDecision(game, "resolve-effect-choice", [
        branch === "drawn" ? top.objectId : held.objectId,
      ]);
    }
    expect(object(top).zone).toBe(
      branch === "drawn" ? "graveyard" : branch === "held" ? "hand" : "main-deck",
    );
    expect(object(held).zone).toBe(branch === "held" ? "graveyard" : "hand");
  });
