import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { cheshireCatImpishGrin } from "../../P26/allies/cheshire-cat-impish-grin.ts";
import { gatherSlimes } from "./gather-slimes.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { blueSlime } from "../../DOA/allies/blue-slime.ts";
import { redSlime } from "../../FTC/allies/red-slime.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { slimeEruption } from "./slime-eruption.ts";

/** @covers m3zkl7lpvn-a2 */
describe("Slime Eruption — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: slimeEruption });
});

/** @covers m3zkl7lpvn-a1 */
for (const [fire, other] of [
  [-1, 0],
  [0, 0],
  [0, 2],
  [1, 1],
  [3, 0],
  [3, 2],
] as const)
  it(`allows any Fire Slimes and at most two non-Fire Slimes, Fire=${fire}, other=${other}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(slimeEruption, {
      reserve: 2,
      zones: {
        hand: [slimeEruption],
        graveyard: [...copies(3, redSlime), ...copies(3, blueSlime), fireball, gatherSlimes],
        field: [trainingSword],
      },
      opponent: { field: [cheshireCatImpishGrin], graveyard: [redSlime] },
    });
    const reds = p.cards(redSlime),
      blues = p.cards(blueSlime),
      hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      shrouded = q.card(cheshireCatImpishGrin);
    const selected = [...reds.slice(0, Math.max(0, fire)), ...blues.slice(0, other)];
    activateFor(slimeEruption, 1);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", fire >= 0);
    if (fire >= 0) {
      const before = game.state;
      for (const invalid of [
        [p.card(gatherSlimes)],
        [p.card(fireball)],
        [q.card(redSlime)],
        blues,
        [...reds, ...blues],
        [reds[0]!, reds[0]!],
      ])
        expect(() =>
          answerDecision(
            game,
            "resolve-effect-choice",
            invalid.map((r) => r.objectId),
          ),
        ).toThrow();
      expect(game.state).toEqual(before);
      answerDecision(
        game,
        "resolve-effect-choice",
        selected.map((r) => r.objectId),
      );
      for (const [i] of selected.entries()) {
        expect(() =>
          answerDecision(game, "resolve-effect-choice", [p.card(trainingSword).objectId]),
        ).toThrow();
        answerDecision(game, "resolve-effect-choice", [
          (i === 0 ? shrouded : i === 1 ? hero : foe).objectId,
        ]);
      }
    }
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    expect(
      p
        .zone("banishment")
        .map((r) => r.objectId)
        .sort(),
    ).toEqual(selected.map((r) => r.objectId).sort());
    expect(game.markedDamage(shrouded.objectId)).toBe(selected.length ? 1 : 0);
    expect(object(hero).damage).toBe(selected.length >= 2 ? 1 : 0);
    expect(object(foe).damage).toBe(Math.max(0, selected.length - 2));
    expect(game.state.eventHistory.filter((e) => e.type === "damage-marked")).toHaveLength(
      selected.length,
    );
  });
