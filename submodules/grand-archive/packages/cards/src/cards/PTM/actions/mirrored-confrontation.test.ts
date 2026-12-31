import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { mirroredConfrontation } from "./mirrored-confrontation.ts";
import { it, expect } from "vitest";

/** @covers zHbIiP3knE-a1 */
for (const chosen of [[], [0], [1], [0, 1]])
  it(`reveals only level three champions and rewards each player independently, chosen=${chosen}`, () => {
    const levelThree = lineageTestChampion("Hero", 3),
      levelTwo = lineageTestChampion("Hero", 2);
    const zones = {
      "material-deck": [levelThree, levelTwo, trainingSword],
      "main-deck": copies(4),
    };
    const { p, q, game, pay, object } = cardScenario(mirroredConfrontation, {
      reserve: 8,
      zones: { ...zones, hand: [mirroredConfrontation, nascentBlast, nascentBlast] },
      opponent: zones,
    });
    const heroes = [p.zone("field")[0]!, q.zone("field")[0]!];
    for (const [index, spell] of p.cards(nascentBlast).entries()) {
      p.activate(spell, {
        targets: { "target-1": [heroes[index]!.objectId] },
        reservePayment: pay(3),
      });
      passEffectsStack(game);
    }
    p.activate(mirroredConfrontation, { reservePayment: pay(2) });
    passEffectsStack(game);
    for (const [index, actor] of [p, q].entries()) {
      const draw = actor.zone("main-deck")[0]!,
        accept = chosen.includes(index),
        eligible = actor.card(levelThree);
      expect(currentDecision(game)?.playerId).toBe(actor.id);
      answerDecision(game, "resolve-optional-effect", accept);
      if (accept && currentDecision(game)?.kind === "resolve-effect-choice") {
        expect(() =>
          answerDecision(game, "resolve-effect-choice", [actor.card(levelTwo).objectId]),
        ).toThrow();
        answerDecision(game, "resolve-effect-choice", [eligible.objectId]);
      }
      passEffectsStack(game);
      expect(object(heroes[index]!).damage).toBe(accept ? 1 : 3);
      expect(object(draw).zone).toBe(accept ? "memory" : "main-deck");
      expect(object(eligible).zone).toBe("material-deck");
      expect(
        game.state.eventHistory.some(
          (event) => event.type === "card-revealed" && event.objectId === eligible.objectId,
        ),
      ).toBe(accept);
    }
  });
