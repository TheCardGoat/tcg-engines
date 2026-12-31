import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { cielLoyalValet } from "../../DTR/champions/ciel-loyal-valet.ts";
import { servilePossessions } from "./servile-possessions.ts";
import { it, expect } from "vitest";

/** @covers 0d93t7bfwc-a1 */
for (const n of [0, 1, 2, 3, 4, 5, 6])
  it(`gives only the applicable mastery tier to the champion, not an ally, omens=${n}`, () => {
    const grant = entryConditionResponse("designate-ciel-omens", {
      kind: "add-counter",
      counter: "omen",
      amount: 2,
      subject: {
        kind: "each",
        collection: {
          zones: ["banishment"],
          player: "each-player",
          filter: { kind: "element", oneOf: ["WATER"] },
        },
      },
    });
    const { game, p, q, object } = cardScenario(cielLoyalValet, {
      name: "Ciel",
      phase: "materialize",
      definitions: [servilePossessions],
      zones: {
        "material-deck": [cielLoyalValet],
        memory: copies(1),
        banishment: copies(n, giantTortoise),
        field: [trainingSword, giantTortoise],
        hand: [grant],
        "main-deck": copies(5),
      },
      opponent: { banishment: copies(5, giantTortoise) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    p.materialize(cielLoyalValet);
    passEffectsStack(game);
    advanceToMain(game, p.id);
    p.activate(grant);
    passEffectsStack(game);
    expect(game.state.players[p.id]!.mastery?.name).toBe("Servile Possessions");
    const top = p.zone("main-deck")[0]!;
    p.declareAttack(p.card(giantTortoise, { zone: "field" }), foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(1);
    expect(object(top).zone).toBe("main-deck");
    p.declareAttack(hero, foe, { weaponIds: [p.card(trainingSword).objectId] });
    game.resolveCombatWithoutRetaliation();
    const tier = n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0;
    expect(object(foe).damage).toBe(2 + tier);
    expect(object(top).zone).toBe(n >= 5 ? "memory" : "main-deck");
  });
