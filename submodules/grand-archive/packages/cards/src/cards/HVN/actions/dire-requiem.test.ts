import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { direwolf } from "../tokens/direwolf.ts";
import { describe, it, expect } from "vitest";
import { direRequiem } from "./dire-requiem.ts";

import { proveSummonAction } from "../../../testing/summon-action.ts";

/** @covers ek6gdmh8zh-a1 */
describe("direRequiem", () => {
  proveSummonAction({ card: direRequiem, cost: 2, tokens: [{ card: direwolf, count: 1 }] });
});

/** @covers ek6gdmh8zh-a2 */
for (const mode of ["pay", "decline", "off-class", "no fire"])
  it(`summons a second Direwolf only after banishing a Fire card, ${mode}`, () => {
    const { p, q, game, object, activateFor } = cardScenario(direRequiem, {
      matching: mode !== "off-class",
      reserve: 3,
      definitions: [direwolf],
      zones: {
        hand: [direRequiem],
        graveyard: [giantTortoise, ...copies(mode === "no fire" ? 0 : 2, fireball)],
        "main-deck": copies(5),
      },
      opponent: { graveyard: [fireball], "main-deck": copies(5) },
    });
    const wolves = () => p.cards(direwolf, { zone: "field" }),
      fires = p.cards(fireball);
    activateFor(direRequiem, 2);
    passEffectsStack(game);
    expect(wolves()).toHaveLength(1);
    if (mode === "pay" || mode === "decline")
      answerDecision(game, "resolve-optional-effect", mode === "pay");
    if (mode === "pay") {
      for (const wrong of [[q.card(fireball)], [p.card(giantTortoise)], fires, []])
        expect(() =>
          answerDecision(
            game,
            "resolve-effect-choice",
            wrong.map((r) => r.objectId),
          ),
        ).toThrow();
      answerDecision(game, "resolve-effect-choice", [fires[1]!.objectId]);
    }
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    expect(wolves()).toHaveLength(mode === "pay" ? 2 : 1);
    expect(wolves().every((r) => object(r).isToken)).toBe(true);
    for (const [i, card] of fires.entries())
      expect(object(card).zone).toBe(mode === "pay" && i === 1 ? "banishment" : "graveyard");
    advanceToMain(game, q.id, -1, true);
    expect(wolves()).toHaveLength(0);
  });
