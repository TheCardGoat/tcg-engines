import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { foragingServant } from "../allies/foraging-servant.ts";
import { productionCrawldroid } from "../../PRD/allies/production-crawldroid.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { reprogram } from "./reprogram.ts";
import { it, expect } from "vitest";

/** @covers o6eanbrfnr-a1 */
for (const mode of ["skip", "ordinary", "automaton", "lethal"])
  it(`replaces temporary power loss with persistent debuff counters only for an Automaton, ${mode}`, () => {
    const { game, p, q, stat, pay, object, activateFor } = cardScenario(reprogram, {
      reserve: 3,
      zones: { field: [giantTortoise], hand: [reprogram], "main-deck": copies(5) },
      opponent: { field: [productionCrawldroid, foragingServant], "main-deck": copies(4) },
    });
    const ordinary = p.card(giantTortoise),
      machine = q.card(productionCrawldroid),
      small = q.card(foragingServant);
    const targets =
      mode === "skip"
        ? []
        : mode === "ordinary"
          ? [ordinary]
          : mode === "lethal"
            ? [small]
            : [machine];
    for (const invalid of [[ordinary, machine], [p.zone("field")[0]!]])
      expect(() =>
        p.activate(reprogram, {
          targets: { "target-1": invalid.map((r) => r.objectId) },
          reservePayment: pay(2),
        }),
      ).toThrow();
    activateFor(reprogram, 2, { targets: { "target-1": targets.map((r) => r.objectId) } });
    passEffectsStack(game);
    const debuffed = mode === "automaton";
    expect(stat(ordinary, "power")).toBe(mode === "ordinary" ? 0 : 1);
    expect(stat(ordinary, "life")).toBe(6);
    expect(stat(machine, "power")).toBe(debuffed ? 1 : 3);
    expect(stat(machine, "life")).toBe(debuffed ? 2 : 4);
    expect(object(machine).counters.debuff ?? 0).toBe(debuffed ? 2 : 0);
    expect(object(small).zone).toBe(mode === "lethal" ? "graveyard" : "field");
    advanceToMain(game, q.id);
    expect(stat(ordinary, "power")).toBe(1);
    expect(stat(machine, "life")).toBe(debuffed ? 2 : 4);
  });
