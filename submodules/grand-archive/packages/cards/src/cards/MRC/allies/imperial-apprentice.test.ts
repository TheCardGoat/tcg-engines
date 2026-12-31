import { damageScenario } from "../../../testing/damage-scenario.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { aeneanWard } from "../../PRD/actions/aenean-ward.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { veteranSoldier } from "../../DEMO22/allies/veteran-soldier.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { imperialApprentice } from "./imperial-apprentice.ts";

/** @covers u6o6eanbrf-a2 */
describe("Imperial Apprentice — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: imperialApprentice });
});

/** @covers u6o6eanbrf-a1 */
for (const mode of ["accept", "decline", "empty"])
  it(`pays only with friendly floating memory, then draws for the Spell, ${mode}`, () => {
    const { game, p, q, activateFor, object } = damageScenario(imperialApprentice, 4, {
      reserve: 3,
      zones: {
        hand: [veteranSoldier, aeneanWard],
        field: [imperialApprentice],
        graveyard:
          mode === "empty" ? [giantTortoise] : [veteranSoldier, veteranSoldier, giantTortoise],
        "main-deck": copies(4),
      },
      opponent: { graveyard: [veteranSoldier] },
    });
    const top = p.zone("main-deck")[0]!,
      hero = p.zone("field")[0]!,
      donors = p.cards(veteranSoldier, { zone: "graveyard" });
    p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    activateFor(aeneanWard, 1, { targets: { "target-1": [hero.objectId] } });
    passEffectsStack(game);
    if (mode !== "empty") answerDecision(game, "resolve-optional-effect", mode === "accept");
    if (mode === "accept") {
      for (const cards of [
        [],
        [q.card(veteranSoldier)],
        [p.card(giantTortoise)],
        [p.card(veteranSoldier, { zone: "hand" })],
        donors,
      ])
        expect(() =>
          answerDecision(
            game,
            "resolve-effect-choice",
            cards.map((c) => c.objectId),
          ),
        ).toThrow();
      answerDecision(game, "resolve-effect-choice", [donors[1]!.objectId]);
      expect(object(donors[1]!).zone).toBe("banishment");
      expect(object(donors[0]!).zone).toBe("graveyard");
    }
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    expect(object(top).zone).toBe(mode === "accept" ? "hand" : "main-deck");
    expect(object(hero).damage).toBe(4);
    expect(p.zone("banishment")).toHaveLength(mode === "accept" ? 1 : 0);
  });
