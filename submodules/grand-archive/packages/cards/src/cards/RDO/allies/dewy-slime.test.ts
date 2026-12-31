import { damageScenario } from "../../../testing/damage-scenario.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { veteranSoldier } from "../../DEMO22/allies/veteran-soldier.ts";
import { dewySlime } from "./dewy-slime.ts";
import { it, expect } from "vitest";

/** @covers NSNozlKKmW-a2 */
for (const mode of ["accept", "decline", "empty"])
  it(`pays only with friendly floating memory, then draws and recovers two, ${mode}`, () => {
    const { game, p, q, activateFor, object } = damageScenario(dewySlime, 4, {
      reserve: 3,
      zones: {
        hand: [dewySlime, veteranSoldier],
        graveyard:
          mode === "empty" ? [giantTortoise] : [veteranSoldier, veteranSoldier, giantTortoise],
        "main-deck": copies(4),
      },
      opponent: { graveyard: [veteranSoldier] },
    });
    const top = p.zone("main-deck")[0]!,
      hero = p.zone("field")[0]!,
      donors = p.cards(veteranSoldier, { zone: "graveyard" });
    activateFor(dewySlime, 2);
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
    expect(object(hero).damage).toBe(mode === "accept" ? 2 : 4);
    expect(p.zone("banishment")).toHaveLength(mode === "accept" ? 1 : 0);
  });
