import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { exiaSight } from "../../AMB/actions/exia-sight.ts";
import { devilsLifeline } from "./devils-lifeline.ts";
import { it, expect } from "vitest";

/** @covers ZfgRLDRGzJ-a1 */
for (const amount of [0, 3, 7])
  for (const extra of [0, 1])
    it(`scavenges two plus damage dealt, damage=${amount}, beyond limit=${extra}`, () => {
      const { p, game, object } = cardScenario(devilsLifeline, {
        zones: {
          hand: [devilsLifeline],
          "main-deck": [...copies(1 + amount + extra), exiaSight, ...copies(4)],
        },
      });
      const hero = p.zone("field")[0]!,
        match = p.zone("main-deck")[1 + amount + extra]!;
      p.activate(devilsLifeline);
      passEffectsStack(game);
      expect(object(hero).damage).toBe(0);
      for (const wrong of [-1, 8])
        expect(() => answerDecision(game, "resolve-effect-choice", wrong)).toThrow();
      answerDecision(game, "resolve-effect-choice", amount);
      passEffectsStack(game);
      expect(object(hero).damage).toBe(amount);
      expect(object(match).zone).toBe(extra ? "main-deck" : "hand");
    });

it("uses the actual damage after a replacement when setting the Scavenge limit", () => {
  const increase = entryConditionResponse("additional-damage", {
    kind: "replacement",
    event: { name: "damage-dealt" },
    operation: { kind: "modify-amount", operation: "add", amount: 1 },
    duration: { kind: "this-turn" },
  });
  const { game, p, object } = cardScenario(devilsLifeline, {
    zones: {
      hand: [increase, devilsLifeline],
      "main-deck": [...copies(5), exiaSight, ...copies(3)],
    },
  });
  p.activate(increase);
  passEffectsStack(game);
  p.activate(devilsLifeline);
  passEffectsStack(game);
  answerDecision(game, "resolve-effect-choice", 3);
  passEffectsStack(game);
  expect(object(p.zone("field")[0]!).damage).toBe(4);
  expect(p.zone("hand")[0]?.definitionId).toBe(exiaSight.canonicalId);
});
