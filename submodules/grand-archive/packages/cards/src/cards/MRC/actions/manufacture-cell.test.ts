import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { powercell } from "../tokens/powercell.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { productionCrawldroid } from "../../PRD/allies/production-crawldroid.ts";
import { manufactureCell } from "./manufacture-cell.ts";
import { it, expect } from "vitest";

/** @covers wz9gv4vm4k-a1 */
for (const automaton of [true, false])
  it(`always summons the rested Powercell and checks for a friendly Automaton on the field, present=${automaton}`, () => {
    const { game, p, object, activateFor } = cardScenario(manufactureCell, {
      reserve: 3,
      definitions: [powercell],
      zones: {
        field: automaton ? [productionCrawldroid] : [blitzMage],
        hand: [manufactureCell],
        "main-deck": [giantTortoise],
      },
      opponent: { field: [productionCrawldroid] },
    });
    const top = p.zone("main-deck")[0]!;
    activateFor(manufactureCell, 2);
    expect(p.cards(powercell)).toHaveLength(0);
    passEffectsStack(game);
    const token = p.card(powercell);
    expect(object(token)).toMatchObject({ isToken: true, controllerId: p.id });
    expect(object(token).states.has("rested")).toBe(true);
    expect(object(top).zone).toBe(automaton ? "hand" : "main-deck");
  });
