import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { krustallanPatrol } from "./krustallan-patrol.ts";
import { it, expect } from "vitest";

/** @covers 8sugly4wif-a2 */
/** @covers 8sugly4wif-a3 */
for (const damage of [false, true])
  it(`gains a buff and steadfast only upon becoming fostered, recent damage=${damage}`, () => {
    const { game, p, q, object, stat } = cardScenario(krustallanPatrol, {
      firstPlayer: "playerTwo",
      zones: { field: [krustallanPatrol], "main-deck": copies(3) },
      opponent: { field: [galesMare], "main-deck": copies(3) },
    });
    const source = p.card(krustallanPatrol),
      steadfast = () =>
        grandArchiveObjectActiveKeywords(game.program, game.state, object(source)).some(
          (k) => k.name === "steadfast",
        );
    if (damage) {
      q.declareAttack(galesMare, source);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(source.objectId)).toBe(2);
    }
    advanceToPhase(game, p.id, "recollection");
    expect(steadfast()).toBe(false);
    expect(stat(source, "life")).toBe(4);
    passEffectsStack(game);
    expect(object(source).states.has("fostered")).toBe(!damage);
    expect(steadfast()).toBe(!damage);
    expect(object(source).counters.buff ?? 0).toBe(damage ? 0 : 1);
    advanceToPhase(game, p.id, "recollection", game.state.turn.number);
    passEffectsStack(game);
    expect(steadfast()).toBe(true);
    expect(object(source).counters.buff).toBe(1);
    expect(stat(source, "life")).toBe(5);
  });
