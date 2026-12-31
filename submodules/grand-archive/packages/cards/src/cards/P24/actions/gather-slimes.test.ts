import { damageScenario } from "../../../testing/damage-scenario.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { slimeParty } from "../../RDO/actions/slime-party.ts";
import { blueSlime } from "../../DOA/allies/blue-slime.ts";
import { redSlime } from "../../FTC/allies/red-slime.ts";
import { proveClassBonusFastActivation } from "../../../testing/class-bonus-fast-activation.ts";
import { describe, it, expect } from "vitest";
import { gatherSlimes } from "./gather-slimes.ts";

/** @covers 1dfhbt3yna-a1 */
describe("Gather Slimes Fast Activation", () => {
  proveClassBonusFastActivation(gatherSlimes, "none");
});

/** @covers 1dfhbt3yna-a2 */
for (const mode of ["none", "one", "three", "short", "empty"])
  it(`recovers for Slime allies in the revealed cards, takes one and orders only the remainder, ${mode}`, () => {
    const cards =
      mode === "empty"
        ? []
        : mode === "short"
          ? [blitzMage, redSlime]
          : [
              mode === "none" ? blitzMage : redSlime,
              slimeParty,
              giantTortoise,
              ...(mode === "three" ? [blueSlime, redSlime] : copies(2)),
              blueSlime,
              blitzMage,
            ];
    const { p, game, object, activateFor } = damageScenario(gatherSlimes, 7, {
      reserve: 3,
      zones: { hand: [gatherSlimes], "main-deck": cards },
    });
    const top = p.zone("main-deck"),
      shown = top.slice(0, 5),
      eligible = shown.filter((r) =>
        [redSlime.canonicalId, blueSlime.canonicalId].includes(r.definitionId),
      );
    const choice = eligible.at(-1),
      rest = shown.filter((r) => r !== choice).reverse();
    activateFor(gatherSlimes, 2);
    passEffectsStack(game);
    expect(
      game.state.eventHistory.flatMap((e) =>
        e.type === "card-revealed" && e.from === "main-deck" ? [e.objectId] : [],
      ),
    ).toEqual(shown.map((r) => r.objectId));
    expect(object(p.zone("field")[0]!).damage).toBe(7 - eligible.length);
    if (choice) {
      for (const invalid of [
        [],
        ...shown.filter((r) => !eligible.includes(r)).map((r) => [r]),
        ...(top[5] ? [[top[5]]] : []),
        ...(eligible.length > 1 ? [eligible] : []),
      ])
        expect(() =>
          answerDecision(
            game,
            "resolve-effect-choice",
            invalid.map((r) => r.objectId),
          ),
        ).toThrow();
      answerDecision(game, "resolve-effect-choice", [choice.objectId]);
    }
    if (rest.length > 1) {
      expect(() =>
        answerDecision(
          game,
          "resolve-effect-choice",
          rest.slice(1).map((r) => r.objectId),
        ),
      ).toThrow();
      answerDecision(
        game,
        "resolve-effect-choice",
        rest.map((r) => r.objectId),
      );
    }
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    expect(p.zone("main-deck")).toEqual([...top.slice(5), ...rest]);
    if (choice) expect(object(choice).zone).toBe("hand");
  });
