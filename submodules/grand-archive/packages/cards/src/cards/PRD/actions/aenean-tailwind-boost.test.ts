import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blazingDestrier } from "../../RDO/allies/blazing-destrier.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { aeneanTailwindBoost } from "./aenean-tailwind-boost.ts";
import { it, expect } from "vitest";

/** @covers vNrkfKLlt6-a1 */
/** @covers vNrkfKLlt6-a2 */
for (const [level, matching, expired] of [
  [5, true, false],
  [6, true, false],
  [7, true, true],
  [7, true, false],
  [6, false, false],
] as const)
  it(`wakes the named ally and adds four to its next attack only, level=${level}, matching=${matching}, expired=${expired}`, () => {
    const wake = entryConditionResponse("wake-ally", {
      kind: "wake",
      subject: { kind: "each", collection: { player: "controller", zones: ["field"] } },
    });
    const { p, q, game, stat, object, pay } = cardScenario(aeneanTailwindBoost, {
      level,
      matching,
      reserve: 3,
      zones: {
        field: [giantTortoise, blazingDestrier],
        hand: [aeneanTailwindBoost, wake],
        "main-deck": copies(5),
      },
      opponent: { "main-deck": copies(4) },
    });
    const ally = p.card(giantTortoise),
      foe = q.zone("field")[0]!,
      other = p.card(blazingDestrier);
    p.declareAttack(ally, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(ally).states.has("rested")).toBe(true);
    const activate = (target: typeof ally) =>
      p.activate(aeneanTailwindBoost, {
        reservePayment: pay(3),
        targets: { "target-1": [target.objectId] },
      });
    expect(() => activate(foe)).toThrow();
    activate(ally);
    passEffectsStack(game);
    expect(object(ally).states.has("rested")).toBe(false);
    expect(stat(ally, "power")).toBe(1);
    if (expired) advanceToMain(game, p.id, game.state.turn.number);
    p.declareAttack(other, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(3);
    const bonus = matching && level >= 6 && !expired ? 4 : 0;
    p.declareAttack(ally, foe);
    expect(game.state.stack).toHaveLength(0);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(4 + bonus);
    p.activate(wake);
    passEffectsStack(game);
    p.declareAttack(ally, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(5 + bonus);
  });
