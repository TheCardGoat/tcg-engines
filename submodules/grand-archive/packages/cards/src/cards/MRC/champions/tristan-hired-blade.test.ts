import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { tristanHiredBlade } from "./tristan-hired-blade.ts";

/** @covers gt7lh9v221-a1 */
describe("Tristan, Hired Blade — Lineage restriction", () => {
  proveChampionLineage({
    card: tristanHiredBlade,
    lineageName: "Tristan",
    level: 2,
    memoryCost: 2,
  });
});

/** @covers gt7lh9v221-a2 */
for (const count of [1, 2, 3, 4, 5])
  it(`keeps preparation through the level-up and checks both draw thresholds, counters=${count}`, () => {
    const gain = entryConditionResponse("prepare", {
      kind: "add-counter",
      subject: { kind: "champion", player: "controller" },
      counter: "preparation",
      amount: count,
    });
    const { game, p, object } = cardScenario(tristanHiredBlade, {
      name: "Tristan",
      lineage: [lineageTestChampion("Tristan", 1)],
      zones: {
        hand: [gain],
        memory: copies(2),
        "material-deck": [tristanHiredBlade],
        "main-deck": copies(6),
      },
      opponent: { "main-deck": copies(5) },
    });
    const hero = p.zone("field")[0]!;
    p.activate(gain);
    passEffectsStack(game);
    advanceToPhase(game, p.id, "materialize", game.state.turn.number);
    const deck = p.zone("main-deck"),
      draws = count >= 4 ? 2 : count >= 2 ? 1 : 0;
    p.materialize(tristanHiredBlade);
    passEffectsStack(game);
    expect(object(hero).activeDefinitionId).toBe(tristanHiredBlade.canonicalId);
    expect(object(hero).counters.preparation).toBe(count);
    expect(p.zone("main-deck")).toEqual(deck.slice(draws));
    for (const card of deck.slice(0, draws)) expect(object(card).zone).toBe("hand");
  });
