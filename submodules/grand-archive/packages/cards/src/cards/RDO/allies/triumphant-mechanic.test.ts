import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { damageScenario } from "../../../testing/damage-scenario.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { triumphantMechanic } from "./triumphant-mechanic.ts";
import { it, expect } from "vitest";

/** @covers tQTQqCnaZU-a2 */
for (const count of [2, 3, 4])
  it(`counts only the attacker's tokens before recovering, count=${count}`, () => {
    const summon = entryConditionResponse("tokens", {
      kind: "summon",
      controller: "controller",
      object: "Powercell",
      amount: count,
    });
    const { p, q, game, object } = damageScenario(triumphantMechanic, 7, {
      definitions: [powercell],
      zones: { field: [triumphantMechanic], hand: [summon] },
      opponent: { field: [powercell] },
    });
    p.activate(summon);
    passEffectsStack(game);
    expect(p.cards(powercell)).toHaveLength(count);
    p.declareAttack(p.card(triumphantMechanic), q.zone("field")[0]!);
    game.resolveCombatWithoutRetaliation();
    expect(object(p.zone("field")[0]!).damage).toBe(count >= 3 ? 4 : 7);
  });

/** @covers tQTQqCnaZU-a1 */
for (const n of [0, 2, 3, 4])
  it(`draws into memory for three or more friendly tokens, tokens=${n}`, () => {
    const { p, q, game, object, activateFor } = cardScenario(triumphantMechanic, {
      reserve: 4,
      zones: {
        hand: [triumphantMechanic],
        field: [giantTortoise, ...copies(n, powercell)],
        "main-deck": copies(4),
      },
      opponent: { field: copies(3, powercell) },
    });
    const top = p.zone("main-deck")[0]!;
    activateFor(triumphantMechanic, 3);
    passEffectsStack(game);
    expect(object(top).zone).toBe(n >= 3 ? "memory" : "main-deck");
    expect(p.zone("memory")).toHaveLength(n >= 3 ? 4 : 3);
    expect(q.zone("memory")).toHaveLength(0);
  });
